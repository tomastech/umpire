"""Exercise the production reader against explicit GitHub-shaped provider observations."""

from copy import deepcopy
from datetime import datetime, timezone
import http.client
import importlib.util
import json
from pathlib import Path
from secrets import token_hex
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse

SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'rollout_evidence.py'
SPEC = importlib.util.spec_from_file_location('rollout', SCRIPT)
ROLLOUT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(ROLLOUT)

HEAD, MERGE, PRIOR = 'a' * 40, 'b' * 40, 'c' * 40
NEW, OLD = 'sha256:' + '1' * 64, 'sha256:' + '2' * 64
REPO, TARGET, ARTIFACT = 'octo/service', 'production-eu', 'ghcr.io/octo/service'
PR = 'https://github.com/octo/service/pull/15'
NOW = datetime(2026, 11, 26, 12, 30, tzinfo=timezone.utc)


def t(minute):
    return f'2026-11-26T12:{minute:02d}:00Z'


def check(ident, sha, name, app, data, finished, conclusion='success'):
    return {'id': ident, 'head_sha': sha, 'name': name, 'app': {'id': app}, 'status': 'completed',
            'conclusion': conclusion, 'completed_at': t(finished), 'output': {
                'summary': json.dumps({'schemaVersion': 1, 'artifact': ARTIFACT, **data})}}


def health(ident, dep, sha, digest, start, end, failures=0, **extra):
    sample = {'deploymentId': dep, 'environment': TARGET, 'signal': 'http-errors', 'digest': digest,
              'samples': 10, 'failures': failures, 'windowStart': t(start), 'windowEnd': t(end), **extra}
    return check(ident, sha, 'eu-canary', 200, sample, end + 1, 'failure' if failures else 'success')


class RolloutTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / 'plan.json'
        self.run_file = Path(tmp.name) / 'run.json'
        rev = {'head': HEAD, 'base': PRIOR, 'criteriaHash': 'a' * 64}
        self.run = {'repo': REPO, 'revision': rev, 'mainDelivery': {'acceptedRevision': deepcopy(rev),
                    'parentURL': PR, 'proofSource': PR, 'mergeCommit': MERGE, 'fetchedMain': MERGE}}
        self.plan = {'schemaVersion': 1, 'repository': REPO, 'environment': TARGET, 'artifact': ARTIFACT,
                     'deploymentId': 7, 'runFile': str(self.run_file),
                     'build': {'appId': 100, 'name': 'build-provenance'},
                     'health': {'appId': 200, 'name': 'eu-canary', 'signal': 'http-errors',
                                'minSamples': 10, 'minWindowSeconds': 120, 'maxAgeSeconds': 900,
                                'maxErrorBasisPoints': 0}}
        self.pr = {'merged': True, 'html_url': PR, 'base': {'ref': 'main', 'repo': {'full_name': REPO}},
                   'head': {'sha': HEAD}, 'merge_commit_sha': MERGE}
        self.build = check(31, MERGE, 'build-provenance', 100, {'digest': NEW}, 10)
        self.candidate = health(32, 7, MERGE, NEW, 16, 18)
        self.prior = health(30, 5, PRIOR, OLD, 6, 8)
        self.restored = health(33, 9, PRIOR, OLD, 23, 26, recoveredFromDeploymentId=7)
        self.current = 7
        self.tasks = {5: 'deploy', 7: 'deploy', 9: 'deploy'}
        self.status = {5: [('success', 9)], 7: [('success', 20)], 9: [('success', 28)]}
        self.calls = []

    def get(self, route):
        self.calls.append(route)
        url = urlparse(route)
        path = url.path.removeprefix('/repos/' + REPO + '/')
        query = parse_qs(url.query)
        if path == 'pulls/15':
            return self.pr
        if path == 'deployments':
            self.assertEqual(query['environment'], [TARGET])
            self.assertEqual(query['per_page'], ['1'])
            self.assertNotIn('task', query)
            ident = self.current
            return [{'id': ident, 'environment': TARGET, 'task': self.tasks[ident], 'created_at': t({5: 3, 7: 15, 9: 22}[ident])}]
        if path.startswith('deployments/'):
            ident = int(path.split('/')[1])
            if path.endswith('/statuses'):
                return [{'id': i + 1, 'state': state, 'environment': TARGET,
                         'created_at': t(minute)} for i, (state, minute) in enumerate(self.status[ident])]
            return {'id': ident, 'environment': TARGET, 'task': self.tasks[ident], 'created_at': t({5: 3, 7: 15, 9: 22}[ident]),
                    'sha': MERGE if ident == 7 else PRIOR}
        if path == 'check-runs/30':
            return self.prior
        if path.startswith('commits/') and path.endswith('/check-runs'):
            self.assertEqual(query['filter'], ['latest'])
            if query['check_name'] == ['build-provenance']:
                record = self.build
            else:
                record = self.candidate if path.split('/')[1] == MERGE else self.restored
            return {'check_runs': [record], 'total_count': 1}
        self.fail('Unexpected provider route: ' + path)

    def result(self, fetch=None):
        self.run_file.write_text(json.dumps({'run': self.run}))
        self.path.write_text(json.dumps(self.plan))
        before = self.run_file.read_bytes()
        result = ROLLOUT.evaluate(str(self.path), fetch or self.get, NOW)
        self.assertEqual(self.run_file.read_bytes(), before)
        self.assertTrue(result['readOnly'])
        return result

    def set_detail(self, record, **fields):
        data = json.loads(record['output']['summary'])
        data.update(fields)
        record['output']['summary'] = json.dumps(data)

    def fail_canary(self, stopped=True):
        self.candidate = health(32, 7, MERGE, NEW, 16, 18, failures=3, **({'stoppedAt': t(19)} if stopped else {}))
        self.status[7] = [('failure', 20)]

    def rollback(self):
        self.fail_canary()
        self.current = 9
        self.plan['recovery'] = {'priorDeploymentId': 5, 'priorHealthCheckId': 30, 'deploymentId': 9}
        self.status[7].insert(0, ('inactive', 28))
        self.status[5].insert(0, ('inactive', 20))

    def test_native_healthy_receipt_binds_squash_build_and_target(self):
        result = self.result()
        self.assertEqual((result['state'], result['reason']), ('verified', 'candidate_healthy'))
        p = result['provenance']
        self.assertEqual((p['integration']['acceptedRevision']['head'], p['deploymentRevision']), (HEAD, MERGE))
        self.assertEqual(p['candidateHealth']['digest'], p['build']['digest'])
        self.assertEqual((p['candidateHealth']['samples'], p['candidateHealth']['passed']), (10, True))

    def test_deployment_success_without_integration_or_checks_is_pending(self):
        del self.plan['runFile']
        result = self.result()
        self.assertEqual((result['state'], result['reason']), ('pending', 'integration_missing'))
        self.assertEqual(result['provenance']['deploymentState'], 'success')

    def test_missing_digest_wrong_artifact_or_target_stays_pending(self):
        original = deepcopy(self.candidate)
        for field in ({'digest': OLD}, {'digest': None}, {'artifact': 'other'}, {'environment': 'staging'},
                      {'deploymentId': 9}, {'signal': 'other'}):
            with self.subTest(field=field):
                self.candidate = deepcopy(original)
                self.set_detail(self.candidate, **field)
                self.assertEqual(self.result()['state'], 'pending')

    def test_wrong_source_identity_superseded_or_weakened_health_is_pending(self):
        original = deepcopy(self.candidate)
        for field in ({'samples': 0}, {'failures': 3}, {'windowStart': t(17)},
                      {'windowStart': t(6), 'windowEnd': t(8)}, {'windowEnd': t(31)}, {'stoppedAt': t(19)}):
            with self.subTest(field=field):
                self.candidate = deepcopy(original)
                self.set_detail(self.candidate, **field)
                self.assertEqual(self.result()['state'], 'pending')
        self.candidate = original
        self.plan['health']['maxAgeSeconds'] = 2
        self.assertEqual(self.result()['reason'], 'stale_health')
        self.plan['health']['maxAgeSeconds'] = 900
        self.current = 9
        self.assertEqual(self.result()['reason'], 'superseded_deployment')

    def test_failed_and_then_stopped_are_independently_observed(self):
        self.fail_canary(stopped=False)
        self.assertEqual(self.result()['reason'], 'candidate_unhealthy')
        self.fail_canary()
        result = self.result()
        self.assertEqual((result['state'], result['reason']), ('failed', 'rollout_stopped'))
        self.assertTrue(result['provenance']['candidateHealth']['stoppedAt'])

    def test_injected_canary_failures_restore_the_previous_healthy_digest(self):
        self.rollback()
        result = self.result()
        self.assertEqual(result['state'], 'recovered')
        p = result['provenance']
        self.assertFalse(p['candidateHealth']['passed'])
        self.assertEqual((p['recoveryHealth']['digest'], p['priorHealth']['digest']), (OLD, OLD))
        self.assertEqual(p['integration']['mergeCommit'], MERGE)

    def test_recovery_rechecks_historical_check_and_deployment(self):
        self.rollback()
        for target in ('check-runs/30', 'deployments/5/statuses?per_page=20'):
            with self.subTest(target=target):
                self.calls.clear()
                def raced(route):
                    repeated = route in self.calls
                    value = self.get(route)
                    if route.endswith(target) and repeated:
                        if target.startswith('check-runs'):
                            return health(30, 5, PRIOR, OLD, 6, 8, failures=1)
                        return [{**value[-1], 'state': 'failure'}]
                    return value
                self.assertEqual(self.result(raced)['state'], 'pending')

    def test_rollback_requires_prior_healthy_digest_exact_link_and_order(self):
        self.rollback()
        self.set_detail(self.restored, digest=NEW)
        self.assertEqual(self.result()['reason'], 'rollback_digest_or_link_mismatch')
        self.set_detail(self.restored, digest=OLD, recoveredFromDeploymentId=99)
        self.assertEqual(self.result()['reason'], 'rollback_digest_or_link_mismatch')
        self.set_detail(self.restored, recoveredFromDeploymentId=7)
        self.set_detail(self.candidate, stoppedAt=t(30))
        self.assertEqual(self.result()['state'], 'pending')

    def test_pending_when_pr_receipt_or_publishers_do_not_match(self):
        self.run['revision']['criteriaHash'] = 'b' * 64
        self.assertEqual(self.result()['reason'], 'integration_mismatch')
        self.run['revision']['criteriaHash'] = 'a' * 64
        self.pr['head']['sha'] = PRIOR
        self.assertEqual(self.result()['reason'], 'pull_request_mismatch')
        self.pr['head']['sha'] = HEAD
        self.candidate['app']['id'] = 201
        self.assertEqual(self.result()['reason'], 'check_identity_or_state_mismatch')
        self.plan['health']['appId'] = 100
        self.candidate['app']['id'] = 100
        self.assertEqual(self.result()['state'], 'verified')
        self.plan['health']['name'] = self.plan['build']['name']
        self.assertEqual(self.result()['reason'], 'distinct_checks_required')

    def test_direct_delivery_to_trunk_uses_recorded_target_and_legacy_main_cannot_substitute(self):
        self.run['targetBranch'] = 'trunk'
        delivery = self.run['mainDelivery']
        delivery['targetBranch'] = 'trunk'
        delivery['fetchedTarget'] = delivery.pop('fetchedMain')
        self.pr['base']['ref'] = 'trunk'
        result = self.result()
        self.assertEqual(result['state'], 'verified')
        self.assertEqual(result['provenance']['integration']['targetBranch'], 'trunk')
        self.pr['base']['ref'] = 'main'
        self.assertEqual(self.result()['reason'], 'pull_request_mismatch')
        self.pr['base']['ref'] = 'trunk'
        delivery['fetchedMain'] = delivery.pop('fetchedTarget')
        self.assertEqual(self.result()['reason'], 'integration_mismatch')

    def test_queue_candidate_is_terminal_group_not_primary_merge_and_requires_primary_membership(self):
        group, feature = 'e' * 40, 'f' * 40
        member = {'number': 20, 'head': feature, 'groupHead': group}
        primary = {'number': 15, 'head': HEAD, 'groupHead': MERGE}
        terminal_pr = deepcopy(self.pr)
        terminal_pr.update({'html_url': PR.replace('/15', '/20'), 'head': {'sha': feature}, 'merge_commit_sha': group})
        self.run['mergeQueue'] = {'enqueuer': 'queue', 'workflows': [50]}
        self.run['mainDelivery'].update({'fetchedTarget': group, 'fetchedMain': group, 'queue': {
            'base': PRIOR, 'members': [primary, member], 'groupHead': group, 'checks': [
                {'workflow': 50, 'run': 601, 'attempt': 1, 'url': 'https://github.com/octo/service/actions/runs/601'}
            ]}})
        self.build['head_sha'] = group
        self.candidate['head_sha'] = group

        def queued(route):
            if route.endswith('/pulls/20'):
                return terminal_pr
            if route.endswith('/deployments/7'):
                return {**self.get(route), 'sha': group}
            return self.get(route.replace(group, MERGE))

        result = self.result(queued)
        self.assertEqual(result['state'], 'verified')
        self.assertEqual(result['provenance']['integration']['mergeCommit'], MERGE)
        self.assertEqual(result['provenance']['integration']['queue']['groupHead'], group)
        self.assertEqual(result['provenance']['deploymentRevision'], group)
        terminal_pr['head']['sha'] = PRIOR
        self.assertEqual(self.result(queued)['reason'], 'pull_request_mismatch')
        self.run['mainDelivery']['queue']['members'][0] = {**primary, 'head': PRIOR}
        self.assertEqual(self.result(queued)['reason'], 'queue_membership_mismatch')

    def test_authenticated_gh_context_is_used_once_and_secret_is_absent_from_failures(self):
        with patch.dict(ROLLOUT.os.environ, {}, clear=True), patch.object(ROLLOUT.subprocess, 'run') as gh, \
                patch.object(http.client, 'HTTPSConnection') as connect:
            marker = token_hex(20)
            gh.return_value = subprocess.CompletedProcess([], 0, f'{marker}\n'.encode())
            conn = connect.return_value
            conn.getresponse.return_value.status = 404
            provider = ROLLOUT.GitHub()
            for _ in range(2):
                with self.assertRaisesRegex(ROLLOUT.Pending, '^provider_unavailable$'):
                    provider.get('/repos/octo/service/deployments/7')
            gh.assert_called_once()
            self.assertEqual(gh.call_args.args[0], ['gh', 'auth', 'token', '--hostname', 'github.com'])
            self.assertEqual(conn.request.call_args.kwargs['headers']['Authorization'], f'Bearer {marker}')

    def test_unavailable_and_replaced_deployment_remain_pending(self):
        def unavailable(route):
            if '/commits/' in route:
                raise ROLLOUT.Pending('provider_unavailable')
            return self.get(route)
        result = self.result(unavailable)
        self.assertEqual(result['state'], 'pending')
        self.assertEqual(result['provenance']['integration']['mergeCommit'], MERGE)
        def raced(route):
            if 'deployments?' in route and route in self.calls:
                self.current = 9
            return self.get(route)
        self.assertEqual(self.result(raced)['reason'], 'deployment_changed_during_observation')

    def test_new_attempt_on_same_deployment_invalidates_candidate_and_recovery_health(self):
        self.status[7] = [('success', 29), ('in_progress', 27), ('failure', 25), ('success', 20)]
        self.assertEqual(self.result()['reason'], 'health_predates_latest_attempt')
        self.rollback()
        self.status[9] = [('success', 30), ('in_progress', 29), ('failure', 28)]
        self.assertEqual(self.result()['reason'], 'health_predates_latest_attempt')

    def test_project_release_task_excludes_migrations_and_supports_distinct_rollback_task(self):
        self.tasks[7] = 'database-migration'
        self.assertEqual(self.result()['reason'], 'deployment_task_mismatch')
        self.tasks[7] = 'deploy'
        self.rollback()
        self.tasks[9] = 'restore-store'
        self.plan['recovery']['task'] = 'restore-store'
        self.assertEqual(self.result()['state'], 'recovered')
        self.tasks[9] = 'database-migration'
        self.assertNotEqual(self.result()['state'], 'recovered')

    def test_unlisted_newer_rollback_or_unknown_task_supersedes_healthy_candidate(self):
        self.current = 9
        for task in ('restore-store', 'database-migration'):
            with self.subTest(task=task):
                self.tasks[9] = task
                self.assertEqual(self.result()['reason'], 'superseded_deployment')

    def test_new_build_or_health_attempt_during_observation_is_pending(self):
        for changed_check in ('build-provenance', 'eu-canary', 'recovery'):
            with self.subTest(changed=changed_check):
                if changed_check == 'recovery':
                    self.rollback()
                visits = {}
                def replaced(route):
                    data = deepcopy(self.get(route))
                    if 'check-runs?' in route:
                        name = parse_qs(urlparse(route).query)['check_name'][0]
                        if changed_check == 'recovery':
                            match = PRIOR in route and name == 'eu-canary'
                        else:
                            match = name == changed_check
                        visits[route] = visits.get(route, 0) + 1
                        if match and visits[route] >= 2:
                            data['check_runs'][0]['status'] = 'in_progress'
                    return data
                self.assertEqual(self.result(replaced)['state'], 'pending')

    def test_cli_arguments_and_missing_evidence(self):
        result = subprocess.run([sys.executable, str(SCRIPT), '--plan', str(self.path)], capture_output=True, check=True)
        self.assertEqual(json.loads(result.stdout)['state'], 'pending')

    def test_live_transport_uses_a_read_only_fixed_host_and_redacts_failures(self):
        with patch.dict(ROLLOUT.os.environ, {'GH_TOKEN': token_hex(20)}), patch.object(http.client, 'HTTPSConnection') as connect:
            conn = connect.return_value
            conn.getresponse.return_value.status = 403
            with self.assertRaisesRegex(ROLLOUT.Pending, '^provider_unavailable$'):
                ROLLOUT.GitHub().get('/repos/octo/service/deployments/7')
            self.assertEqual(connect.call_args.args, ('api.github.com',))
            self.assertEqual(conn.request.call_args.args, ('GET', '/repos/octo/service/deployments/7'))
            conn.close.assert_called_once()


if __name__ == '__main__':
    unittest.main()
