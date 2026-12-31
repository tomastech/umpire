#!/usr/bin/env python3
"""Observe GitHub merge groups using read-only provider queries."""

import json
import re
import sys
import time
from urllib.parse import urlencode, urlsplit
from datetime import datetime, timezone

from delivery_proof import Parser, ProofError, REPO, SHA, read_input, require, target_branch
from gh_snapshot import SnapshotError, _run_gh

QUERY = """query($owner:String!,$name:String!,$number:Int!,$ref:String!){
 repository(owner:$owner,name:$name){nameWithOwner ref(qualifiedName:$ref){target{oid}}
 pullRequest(number:$number){number url headRefOid baseRefName state mergeCommit{oid}
 mergeQueueEntry{id enqueuedAt enqueuer{login} mergeQueue{id} headCommit{oid} baseCommit{oid}}
 timelineItems(last:100,itemTypes:[ADDED_TO_MERGE_QUEUE_EVENT,REMOVED_FROM_MERGE_QUEUE_EVENT,MERGED_EVENT]){
 pageInfo{hasPreviousPage} nodes{__typename
 ... on AddedToMergeQueueEvent{id createdAt enqueuer{login} mergeQueue{id}}
 ... on RemovedFromMergeQueueEvent{id createdAt reason beforeCommit{oid} mergeQueue{id}}
 ... on MergedEvent{mergeRefName commit{oid}}}}}}}"""


class Github:
    def __init__(self, repo):
        self.repo = repo
        self.deadline = time.monotonic() + 110

    def raw(self, args):
        remaining = self.deadline - time.monotonic()
        require(remaining > 0, 'observation_timed_out')
        raw, _ = _run_gh(['api', '--hostname', 'github.com', *args], min(25, remaining), 3 * 1024 * 1024)
        return raw

    def read(self, args):
        return json.loads(self.raw(args))

    def landing(self, target, base, terminal):
        # The queue's atomic branch update independently identifies BOTH cohort boundaries.
        endpoint = f'/repos/{self.repo}/activity'
        route = endpoint + '?' + urlencode({'activity_type':'merge_queue_merge', 'ref':'refs/heads/'+target,
                                          'per_page':100, 'time_period':'year', 'direction':'desc'})
        for _ in range(12):
            raw = self.raw(['--method','GET','--include',route]).replace(b'\r\n', b'\n')
            headers, separator, body = raw.partition(b'\n\n')
            require(separator, 'unavailable_activity_headers')
            page = json.loads(body)
            require(isinstance(page, list), 'invalid_activity_response')
            matches = [a for a in page if a.get('activity_type') == 'merge_queue_merge'
                       and a.get('ref') == 'refs/heads/' + target and a.get('before') == base
                       and a.get('after') == terminal and positive(a.get('id'))]
            if len(matches) == 1:
                return matches[0]['id']
            if matches:
                break
            next_link = re.search(r'<([^>]+)>; rel="next"', headers.decode('ascii'))
            if not next_link:
                break
            next_page = urlsplit(next_link[1])
            require(next_page.scheme == 'https' and next_page.netloc == 'api.github.com'
                    and next_page.path.lower() == endpoint.lower(), 'invalid_activity_page')
            route = next_page.path + '?' + next_page.query
        return None

    def member(self, number, target):
        owner, name = self.repo.split('/')
        result = self.read(['graphql', '-f', 'query=' + QUERY, '-f', 'owner=' + owner,
                            '-f', 'name=' + name, '-F', f'number={number}', '-f', 'ref=refs/heads/' + target])
        require(not result.get('errors'), 'incomplete_queue_query')
        return result['data']['repository']

    def get(self, path, jq=None):
        return self.read(['--method', 'GET', f'repos/{self.repo}/{path}', *(['--jq', jq] if jq else [])])


def instant(value):
    timestamp = datetime.fromisoformat(value.replace('Z', '+00:00'))
    require(timestamp.tzinfo is not None, 'missing_provider_timezone')
    return timestamp.astimezone(timezone.utc)


def positive(value):
    return type(value) is int and 0 < value <= 2**53 - 1


def observe(plan, api):
    repo, target, base = plan['repo'], target_branch(plan['targetBranch']), plan['base']
    members, workflows = plan['members'], plan['workflows']
    primary, enqueuer = plan['primary'], plan['enqueuer']
    require(REPO.fullmatch(repo) and SHA.fullmatch(base) and positive(primary)
            and isinstance(enqueuer, str) and re.fullmatch(r'[A-Za-z0-9-]{1,39}(?:\[bot\])?', enqueuer)
            and isinstance(workflows, list) and 0 < len(workflows) <= 20 and all(map(positive, workflows))
            and len(set(workflows)) == len(workflows), 'invalid_queue_policy')
    require(isinstance(members, list) and 0 < len(members) <= 32
            and all(isinstance(m, dict) and set(m) == {'number', 'head', 'groupHead'}
                    and positive(m['number']) and SHA.fullmatch(m['head']) and SHA.fullmatch(m['groupHead']) for m in members)
            and primary in [m['number'] for m in members]
            and all(len({m[k] for m in members}) == len(members) for k in ('number', 'groupHead')), 'invalid_members')
    terminal = members[-1]['groupHead']
    report = {'readOnly': True, 'repo': repo, 'targetBranch': target, 'base': base, 'groupHead': terminal,
              'members': [], 'checks': [], 'state': 'pending'}
    def pending(reason):
        return {**report, 'reason': reason}
    previous = base
    queue = None
    first_tip = None
    starts, removals = [], []
    for member in members:
        number, head, stage = member['number'], member['head'], member['groupHead']
        row = api.member(number, target)
        pr = row['pullRequest']
        tip = row['ref']['target']['oid']
        if first_tip is None:
            first_tip = tip
        url = f'https://github.com/{repo}/pull/{number}'
        if (row['nameWithOwner'] != repo or first_tip != tip or pr['number'] != number or pr['url'] != url
                or pr['headRefOid'] != head or pr['baseRefName'] != target):
            return pending('member_or_target_changed')
        commit = api.get(f'git/commits/{stage}')
        parents = [p['sha'] for p in commit['parents']]
        # GitHub generates both one-parent squash and two-parent merge groups.
        if commit['sha'] != stage or parents not in ([previous], [previous, head]):
            return pending('group_chain_changed')
        entry = pr.get('mergeQueueEntry')
        if entry and pr['state'] == 'OPEN':
            if entry['headCommit']['oid'] != stage or entry['baseCommit']['oid'] != previous or tip != base:
                return pending('replacement_group_required')
            enqueue, queue_id, state = entry, entry['mergeQueue']['id'], 'queued'
            starts.append(instant(entry['enqueuedAt']))
        else:
            timeline = pr['timelineItems']
            if timeline['pageInfo']['hasPreviousPage']:
                return pending('incomplete_timeline')
            added, matches, landed_ref = None, [], None
            for event in timeline['nodes']:
                kind = event['__typename']
                if kind == 'AddedToMergeQueueEvent':
                    added = event
                elif kind == 'RemovedFromMergeQueueEvent':
                    if (event.get('beforeCommit') or {}).get('oid') == stage:
                        matches.append((added, event))
                    added = None
                elif kind == 'MergedEvent' and (event.get('commit') or {}).get('oid') == stage:
                    landed_ref = event.get('mergeRefName')
            if len(matches) != 1 or not matches[0][0]:
                return pending('membership_unobserved')
            enqueue, removed = matches[0]
            queue_id = removed['mergeQueue']['id']
            if removed['reason'] != 'merged':
                return {**report, 'state': 'failed' if removed['reason'] == 'failed_checks' else 'pending',
                        'reason': 'group_removed', 'removal': removed['reason'], 'member': number}
            if (pr['state'] != 'MERGED' or (pr.get('mergeCommit') or {}).get('oid') != stage
                    or landed_ref != target or enqueue['mergeQueue']['id'] != queue_id):
                return pending('landed_membership_unverified')
            starts.append(instant(enqueue['createdAt']))
            removals.append(instant(removed['createdAt']))
            state = 'landed'
        actor = (enqueue.get('enqueuer') or {}).get('login')
        if (not actor or not queue_id or (queue and queue != queue_id)
                or (number == primary and actor.casefold() != enqueuer.casefold())):
            return pending('queue_or_enqueuer_changed')
        queue, previous = queue_id, stage
        report['members'].append({**member, 'state': state, 'url': url, 'enqueueId': enqueue['id'], 'enqueuer': actor})
    if removals and max(starts) > min(removals):
        return pending('members_landed_in_different_batches')
    observations = {}
    for workflow in workflows:
        path = f'actions/workflows/{workflow}/runs?event=merge_group&head_sha={terminal}&per_page=2'
        data = api.get(path)
        if data['total_count'] != 1 or len(data['workflow_runs']) != 1:
            return pending('missing_or_ambiguous_group_run')
        run = data['workflow_runs'][0]
        if (run['event'] != 'merge_group' or run['head_sha'] != terminal or run['workflow_id'] != workflow
                or run['repository']['full_name'] != repo or run['head_repository']['full_name'] != repo
                or not positive(run['id']) or not positive(run['run_attempt'])
                or not run['head_branch'].startswith(f'gh-readonly-queue/{target}/')):
            return pending('wrong_group_check')
        report['checks'].append({'workflow': workflow, 'run': run['id'], 'attempt': run['run_attempt'],
                                 'conclusion': run['conclusion'], 'url': f"https://github.com/{repo}/actions/runs/{run['id']}"})
        if run['status'] != 'completed':
            return pending('checks_in_progress')
        if run['conclusion'] != 'success':
            return {**report, 'state': 'failed', 'reason': 'group_check_failed'}
        started, completed = instant(run['created_at']), instant(run['updated_at'])
        if not max(starts) <= started <= completed or (removals and completed > min(removals)):
            return pending('checks_outside_shared_queue_window')
        observations[path] = data
    # A retry may replace an earlier success while the other workflows are read.
    if any(api.get(path) != initial for path, initial in observations.items()):
        return pending('group_checks_changed')
    states = {m['state'] for m in report['members']}
    if states == {'landed'}:
        activity = api.landing(target, base, terminal)
        if not activity:
            return pending('atomic_queue_landing_unobserved')
        compare = api.get(f'compare/{terminal}...{first_tip}?per_page=1',
                          '{status,base:.merge_base_commit.sha}')
        if compare['base'] == terminal and compare['status'] in ('ahead', 'identical'):
            return {**report, 'state': 'landed', 'fetchedTarget': first_tip, 'queueId': queue, 'activityId':activity}
        return pending('landing_outside_selected_target')
    if states == {'queued'}:
        # Queue entries are mutable during CI reads. Re-read their identities before returning an observation.
        for m in report['members']:
            row = api.member(m['number'], target)
            pr = row['pullRequest']
            live = pr.get('mergeQueueEntry') or {}
            if (row['ref']['target']['oid'] != first_tip or pr['headRefOid'] != m['head']
                    or live.get('id') != m['enqueueId'] or (live.get('headCommit') or {}).get('oid') != m['groupHead']):
                return pending('replacement_group_required')
        return {**report, 'state': 'tested', 'queueId': queue}
    return pending('partial_landing')


def main():
    parser = Parser(description=__doc__)
    parser.add_argument('--plan', required=True)
    try:
        plan, _ = read_input(parser.parse_args().plan)
        require(isinstance(plan.get('repo'), str) and REPO.fullmatch(plan['repo']), 'invalid_repository')
        result = observe(plan, Github(plan['repo']))
    except (KeyError, TypeError, ValueError, AttributeError, SnapshotError, ProofError):
        result = {'state': 'pending', 'readOnly': True, 'reason': 'invalid_plan_or_unavailable_provider'}
    print(json.dumps(result))


if __name__ == '__main__':
    main()
