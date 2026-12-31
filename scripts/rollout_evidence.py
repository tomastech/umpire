#!/usr/bin/env python3
"""Read an Umpire integration record and GitHub rollout evidence. No state is written."""

import argparse
from datetime import datetime, timezone
from functools import cached_property
import http.client
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.parse import urlencode


class Pending(Exception):
    """Public reason for an incomplete or contradictory observation."""


def require(condition, reason):
    if not condition:
        raise Pending(reason)


def positive(value):
    return type(value) is int and 0 < value <= 2**53 - 1


def matches(value, pattern):
    return isinstance(value, str) and bool(re.fullmatch(pattern, value))


def timestamp(value):
    require(matches(value, r'\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z'), 'invalid_timestamp')
    return datetime.fromisoformat(value[:-1] + '+00:00')


def unique(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), 'duplicate_json_key')
    return obj


def read_local(path):
    require(isinstance(path, str) and Path(path).is_absolute() and Path(path).is_file(), 'invalid_local_input')
    with open(path, 'rb') as stream:
        data = stream.read(2_000_001)
    require(len(data) <= 2_000_000, 'input_too_large')
    return json.loads(data, object_pairs_hook=unique)


class GitHub:
    def __init__(self):
        self.deadline = time.monotonic() + 25

    @cached_property
    def token(self):
        explicit = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN')
        if explicit:
            return explicit
        try:
            result = subprocess.run(['gh', 'auth', 'token', '--hostname', 'github.com'], timeout=3,
                                    stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                                    env={**os.environ, 'GH_PROMPT_DISABLED': '1'}, check=False)
            if result.returncode == 0:
                return result.stdout.decode('ascii').strip()
        except (OSError, UnicodeError, subprocess.TimeoutExpired):
            pass
        return None

    def get(self, route):
        remaining = self.deadline - time.monotonic()
        require(remaining > 0, 'provider_unavailable')
        headers = {'Accept': 'application/vnd.github+json', 'User-Agent': 'umpire-rollout-observer'}
        if self.token:
            headers['Authorization'] = 'Bearer ' + self.token
        conn = http.client.HTTPSConnection('api.github.com', timeout=min(remaining, 8))
        try:
            conn.request('GET', route, headers=headers)
            response = conn.getresponse()
            require(response.status == 200, 'provider_unavailable')
            data = response.read(1_000_001)
            require(len(data) <= 1_000_000, 'provider_response_too_large')
            return json.loads(data, object_pairs_hook=unique)
        except (OSError, http.client.HTTPException) as error:
            raise Pending('provider_unavailable') from error
        finally:
            conn.close()


def integration(plan, provenance):
    require(plan.get('runFile'), 'integration_missing')
    run = read_local(plan['runFile'])['run']
    delivery = run.get('mainDelivery') or {}
    revision = delivery.get('acceptedRevision')
    repo = plan['repository']
    require(run['repo'] == repo and isinstance(revision, dict) and set(revision) == {'head', 'base', 'criteriaHash'}
            and run['revision'] == revision, 'integration_mismatch')
    target = run.get('targetBranch', 'main')
    require(matches(target, r'[a-zA-Z0-9_][a-zA-Z0-9_./-]{0,199}') and target == delivery.get('targetBranch', 'main'),
            'integration_target_mismatch')
    fetched = delivery.get('fetchedTarget') or (delivery.get('fetchedMain') if target == 'main' else None)
    for value in (revision['head'], revision['base'], delivery['mergeCommit'], fetched):
        require(matches(value, '[a-f0-9]{40}'), 'integration_mismatch')
    require(matches(revision['criteriaHash'], '[a-f0-9]{64}'), 'integration_mismatch')
    url = delivery['parentURL']
    m = re.fullmatch(r'https://github\.com/' + re.escape(repo) + r'/pull/([1-9][0-9]{0,12})', url)
    require(m and delivery['proofSource'] == url, 'integration_mismatch')
    primary = {'number': int(m[1]), 'head': revision['head'], 'groupHead': delivery['mergeCommit']}
    proof = {'acceptedRevision': revision, 'mergeCommit': delivery['mergeCommit'], 'pullRequest': url,
             'fetchedTarget': fetched, 'targetBranch': target}
    candidate = primary
    queue = delivery.get('queue')
    require(bool(run.get('mergeQueue')) == (queue is not None), 'queue_policy_mismatch')
    if queue is not None:
        members = queue['members']
        require(isinstance(members, list) and 1 <= len(members) <= 32 and
                all(set(row) == {'number', 'head', 'groupHead'} and positive(row['number'])
                    and matches(row['head'], '[a-f0-9]{40}') and matches(row['groupHead'], '[a-f0-9]{40}')
                    for row in members), 'invalid_queue_members')
        require(len({row['number'] for row in members}) == len(members) and primary in members
                and queue['groupHead'] == members[-1]['groupHead'] and matches(queue['base'], '[a-f0-9]{40}'),
                'queue_membership_mismatch')
        proof['queue'] = {'base': queue['base'], 'groupHead': queue['groupHead'], 'members': members}
        candidate = members[-1]
    provenance['integration'] = proof
    return primary, candidate, target


def confirm_pr(get, repo, member, target):
    number = member['number']
    url = f'https://github.com/{repo}/pull/{number}'
    pr = get(f'pulls/{number}')
    require(pr['merged'] is True and pr['html_url'] == url and pr['base']['ref'] == target
            and pr['base']['repo']['full_name'] == repo and pr['head']['sha'] == member['head']
            and pr['merge_commit_sha'] == member['groupHead'], 'pull_request_mismatch')


def deployment(get, ident, env, task):
    require(positive(ident), 'invalid_deployment')
    path = f'deployments/{ident}'
    value = get(path)
    require(positive(value['id']) and value['id'] == ident and value['environment'] == env and matches(value['sha'], '[a-f0-9]{40}'),
            'deployment_mismatch')
    require(value.get('task') == task, 'deployment_task_mismatch')
    statuses = get(path + '/statuses?per_page=20')
    require(isinstance(statuses, list) and statuses, 'deployment_status_missing')
    require(all(positive(s.get('id')) and s.get('environment') == env for s in statuses), 'status_environment_mismatch')
    return value, statuses


def check_config(spec):
    require(isinstance(spec, dict) and positive(spec.get('appId'))
            and matches(spec.get('name'), r'[\w .:/()-]{1,100}'), 'invalid_check_configuration')


def check(get, spec, sha, historic_id=None):
    if historic_id is None:
        query = urlencode({'app_id': spec['appId'], 'check_name': spec['name'], 'filter': 'latest', 'per_page': 2})
        page = get(f'commits/{sha}/check-runs?{query}')
        require(page['total_count'] == 1 and len(page['check_runs']) == 1, 'current_check_missing_or_ambiguous')
        value = page['check_runs'][0]
    else:
        require(positive(historic_id), 'invalid_historical_check')
        value = get(f'check-runs/{historic_id}')
        require(value['id'] == historic_id, 'historical_check_mismatch')
    require(positive(value['id']) and value['name'] == spec['name'] and value['app']['id'] == spec['appId']
            and value['head_sha'] == sha and value['status'] == 'completed', 'check_identity_or_state_mismatch')
    summary = json.loads(value['output']['summary'], object_pairs_hook=unique)
    require(isinstance(summary, dict) and type(summary.get('schemaVersion')) is int and summary['schemaVersion'] == 1,
            'invalid_check_summary')
    return value, summary


def health(get, spec, artifact, dep, now, *, current, historic_id=None):
    record, data = check(get, spec, dep['sha'], historic_id)
    require(data['artifact'] == artifact and matches(data['digest'], 'sha256:[a-f0-9]{64}')
            and data['environment'] == dep['environment'] and positive(data['deploymentId']) and data['deploymentId'] == dep['id']
            and data['signal'] == spec['signal'], 'health_target_mismatch')
    start, end, completed = (timestamp(x) for x in (data['windowStart'], data['windowEnd'], record['completed_at']))
    require(timestamp(dep['created_at']) <= start < end <= completed <= now, 'invalid_health_window')
    require((end-start).total_seconds() >= spec['minWindowSeconds'], 'insufficient_health_window')
    if current:
        require((now-end).total_seconds() <= spec['maxAgeSeconds'], 'stale_health')
    n, failures = data['samples'], data['failures']
    require(positive(n) and n >= spec['minSamples'] and type(failures) is int and 0 <= failures <= n,
            'insufficient_health_samples')
    passed = 10_000 * failures <= spec['maxErrorBasisPoints'] * n
    require(record['conclusion'] == ('success' if passed else 'failure'), 'health_conclusion_mismatch')
    stopped = data.get('stoppedAt')
    if stopped is not None:
        require(not passed and end <= timestamp(stopped) <= completed, 'invalid_stop_evidence')
    result = {key: data[key] for key in ('digest', 'deploymentId', 'signal', 'samples', 'failures', 'windowStart', 'windowEnd')}
    result.update({'appId': spec['appId'], 'checkId': record['id'], 'passed': passed, 'stoppedAt': stopped})
    return result, data


def status_at(statuses, expected, now, window_start, cutoff=None):
    # A retry can reuse a deployment ID. Require a sample from the latest observed attempt.
    dated = [(timestamp(row['created_at']), row['state']) for row in statuses]
    require(dated[0][0] <= now and all(a[0] >= b[0] for a, b in zip(dated, dated[1:])), 'invalid_status_order')
    require(len(dated) < 20 or dated[-1][0] < window_start, 'status_window_incomplete')
    selected = [(date, state) for date, state in dated if cutoff is None or date <= cutoff]
    require(selected and selected[0][1] in expected, 'deployment_status_unconfirmed')
    require(all(state in expected for date, state in selected if date >= window_start),
            'health_predates_latest_attempt')


def latest_deployment(get, env):
    # An unrecognized task can change the same destination, including a rollback absent from the plan.
    rows = get('deployments?' + urlencode({'environment': env, 'per_page': 1}))
    require(isinstance(rows, list) and len(rows) == 1 and rows[0]['environment'] == env
            and positive(rows[0]['id']), 'current_deployment_unknown')
    return rows[0]['id']


def observe(plan, fetch, now, provenance):
    require(type(plan.get('schemaVersion')) is int and plan['schemaVersion'] == 1, 'invalid_plan_version')
    repo, env = plan['repository'], plan['environment']
    require(matches(repo, r'[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9][A-Za-z0-9._-]{0,99}')
            and matches(env, r'[\w .:/()-]{1,100}'), 'invalid_target')
    get = lambda path: fetch(f'/repos/{repo}/{path}')
    saved = integration(plan, provenance) if plan.get('runFile') else None
    ident = plan['deploymentId']
    task = plan.get('task', 'deploy')
    recovery_task = plan.get('recovery', {}).get('task', task)
    tasks = (task, recovery_task)
    require(all(matches(t, r'[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}') for t in tasks), 'invalid_deployment_task')
    candidate, statuses = deployment(get, ident, env, task)
    provenance.update({'repository': repo, 'environment': env, 'deploymentId': ident,
                       'deploymentURL': f'https://api.github.com/repos/{repo}/deployments/{ident}',
                       'deploymentState': statuses[0]['state'], 'deploymentRevision': candidate['sha'], 'task': task})
    require(saved, 'integration_missing')
    primary, terminal, target = saved
    confirm_pr(get, repo, primary, target)
    if terminal != primary:
        confirm_pr(get, repo, terminal, target)
    revision = terminal['groupHead']
    require(revision == candidate['sha'], 'deployment_revision_mismatch')

    build, signal, artifact = plan['build'], plan['health'], plan['artifact']
    check_config(build)
    check_config(signal)
    require((build['appId'], build['name']) != (signal['appId'], signal['name']), 'distinct_checks_required')
    require(matches(artifact, r'[a-zA-Z0-9][a-zA-Z0-9./_:-]{0,199}')
            and matches(signal['signal'], r'[\w.:-]{1,100}'), 'invalid_artifact_or_signal')
    require(all(positive(signal[k]) for k in ('minSamples', 'minWindowSeconds', 'maxAgeSeconds'))
            and type(signal['maxErrorBasisPoints']) is int and 0 <= signal['maxErrorBasisPoints'] < 10_000,
            'invalid_health_policy')
    record, built = check(get, build, revision)
    require(record['conclusion'] == 'success' and built['artifact'] == artifact
            and matches(built['digest'], 'sha256:[a-f0-9]{64}'), 'build_provenance_mismatch')
    require(timestamp(record['completed_at']) <= now, 'invalid_build_time')
    provenance['build'] = {'checkId': record['id'], 'appId': build['appId'], 'artifact': artifact, 'digest': built['digest']}

    latest_id = latest_deployment(get, env)
    provenance['currentDeploymentId'] = latest_id
    is_current = latest_id == ident
    receipt, candidate_detail = health(get, signal, artifact, candidate, now, current=is_current)
    require(receipt['checkId'] != record['id'], 'distinct_checks_required')
    require(receipt['digest'] == built['digest'], 'deployed_digest_mismatch')
    provenance['candidateHealth'] = receipt
    require(timestamp(record['completed_at']) <= timestamp(receipt['windowStart']), 'build_after_health_window')

    started = timestamp(receipt['windowStart'])
    if receipt['passed']:
        require(is_current, 'superseded_deployment')
        status_at(statuses, {'success'}, now, started)
        state, reason = 'verified', 'candidate_healthy'
    elif is_current:
        status_at(statuses, {'error', 'failure'}, now, started)
        state, reason = 'failed', 'rollout_stopped' if receipt['stoppedAt'] else 'candidate_unhealthy'
    else:
        require(receipt['stoppedAt'] and 'recovery' in plan, 'recovery_unconfirmed')
        recovery = plan['recovery']
        require(latest_id == recovery['deploymentId'] and recovery['priorDeploymentId'] not in (ident, latest_id),
                'recovery_identity_mismatch')
        restored, restored_status = deployment(get, latest_id, env, recovery_task)
        stopped, restored_at = timestamp(receipt['stoppedAt']), timestamp(restored['created_at'])
        require(stopped <= restored_at, 'recovery_before_stop')
        status_at(statuses, {'error', 'failure'}, now, started, restored_at)
        prior, prior_status = deployment(get, recovery['priorDeploymentId'], env, task)
        previous, previous_detail = health(get, signal, artifact, prior, now, current=False,
                                           historic_id=recovery['priorHealthCheckId'])
        require(previous['passed'] and timestamp(previous['windowEnd']) <= timestamp(candidate['created_at']),
                'prior_health_unconfirmed')
        status_at(prior_status, {'success'}, now, timestamp(previous['windowStart']), timestamp(candidate['created_at']))
        current, detail = health(get, signal, artifact, restored, now, current=True)
        require(current['passed'] and current['digest'] == previous['digest'] != receipt['digest']
                and detail.get('recoveredFromDeploymentId') == ident, 'rollback_digest_or_link_mismatch')
        status_at(restored_status, {'success'}, now, timestamp(current['windowStart']))
        provenance.update({'recoveryHealth': current, 'priorHealth': previous})
        state, reason = 'recovered', 'prior_healthy_artifact_restored'
    # These provider reads are not atomic. Refuse changes to the facts observed during this read.
    require(check(get, build, revision) == (record, built), 'build_changed_during_observation')
    require(health(get, signal, artifact, candidate, now, current=is_current) == (receipt, candidate_detail),
            'health_changed_during_observation')
    if not is_current:
        require(health(get, signal, artifact, prior, now, current=False, historic_id=recovery['priorHealthCheckId'])
                == (previous, previous_detail), 'health_changed_during_observation')
        require(deployment(get, recovery['priorDeploymentId'], env, task) == (prior, prior_status),
                'status_changed_during_observation')
        require(health(get, signal, artifact, restored, now, current=True) == (current, detail),
                'health_changed_during_observation')
        require(deployment(get, latest_id, env, recovery_task) == (restored, restored_status),
                'status_changed_during_observation')
    require(deployment(get, ident, env, task) == (candidate, statuses), 'status_changed_during_observation')
    require(latest_deployment(get, env) == latest_id, 'deployment_changed_during_observation')
    return state, reason


def evaluate(path, fetch=None, now=None):
    now = now or datetime.now(timezone.utc)
    provenance = {}
    try:
        state, reason = observe(read_local(path), fetch or GitHub().get, now, provenance)
    except Pending as error:
        state, reason = 'pending', str(error)
    except (KeyError, IndexError, AttributeError, TypeError, ValueError, OSError, RecursionError):
        state, reason = 'pending', 'missing_or_malformed_evidence'
    return {'schemaVersion': 1, 'readOnly': True, 'state': state, 'reason': reason,
            'observedAt': now.isoformat().replace('+00:00', 'Z'), 'provenance': provenance}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', required=True)
    print(json.dumps(evaluate(parser.parse_args().plan), sort_keys=True))
