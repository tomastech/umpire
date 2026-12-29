"""Offline saved-PR proof against disposable Git histories; no network or gh calls."""

from contextlib import redirect_stderr, redirect_stdout
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
from secrets import token_hex
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import urlunsplit


SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'delivery_proof.py'
SPEC = importlib.util.spec_from_file_location('umpire_delivery_proof', SCRIPT)
PROOF = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROOF)


class DeliveryProofTest(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='umpire-delivery-proof-')
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name)
        self.repo = self.directory / 'repo with spaces'
        self.repo.mkdir()
        self.environment = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
        self.environment.update({'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': os.devnull,
                                 'GIT_TERMINAL_PROMPT': '0', 'GIT_ALLOW_PROTOCOL': ''})
        self.git('init', '--initial-branch=main')
        self.git('config', 'user.name', 'Fixture Author')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('remote', 'add', 'origin', 'https://github.com/example/project.git')
        (self.repo / 'README.md').write_text('Public fixture base.\n')
        self.git('add', 'README.md')
        self.git('commit', '-m', 'base')
        self.base = self.git('rev-parse', 'HEAD')
        self.git('checkout', '-b', 'delivery')
        (self.repo / 'app.py').write_text('ENABLED = True\n')
        self.git('add', 'app.py')
        self.git('commit', '-m', 'accepted child')
        self.head = self.git('rev-parse', 'HEAD')
        self.tree = self.git('rev-parse', 'HEAD^{tree}')
        self.git('checkout', 'main')
        self.git('merge', '--squash', 'delivery')
        self.git('commit', '-m', 'squashed parent')
        self.merged = self.git('rev-parse', 'HEAD')
        self.git('update-ref', 'refs/remotes/origin/main', self.merged)
        self.packet = {'schemaVersion': 1, 'repo': 'example/project', 'prNumber': 42,
                       'baseBranch': 'main', 'acceptedHead': self.head, 'acceptedBase': self.base,
                       'acceptedTree': self.tree}
        self.observation = {'number': 42, 'url': 'https://github.com/example/project/pull/42',
                            'state': 'MERGED', 'headRefOid': self.head, 'baseRefName': 'main',
                            'mergeCommit': {'oid': self.merged}, 'mergedAt': '2026-11-10T12:00:00Z'}
        self.packet_file = self.directory / 'accepted.json'
        self.pr_file = self.directory / 'pr.json'

    def git(self, *args):
        result = subprocess.run(['git', '-c', f'core.hooksPath={os.devnull}', *args], cwd=self.repo,
                                env=self.environment, input=None, stdout=subprocess.PIPE,
                                stderr=subprocess.PIPE, timeout=5, check=True, shell=False)
        return result.stdout.decode().strip()

    def prove(self, packet=None, observation=None, *, preflight=False):
        self.packet_file.write_text(json.dumps(self.packet if packet is None else packet))
        self.pr_file.write_text(json.dumps(self.observation if observation is None else observation))
        return PROOF.prove_delivery(str(self.repo), 'origin', str(self.pr_file), str(self.packet_file),
                                    preflight=preflight)

    def rejected(self, packet=None, observation=None):
        with self.assertRaises(PROOF.ProofError):
            self.prove(packet, observation)

    def test_code_only_squash_delivery_proves_accepted_tree(self):
        ancestry = subprocess.run(['git', 'merge-base', '--is-ancestor', self.head, self.merged],
                                  cwd=self.repo, env=self.environment, capture_output=True, timeout=5)
        self.assertEqual(1, ancestry.returncode)
        refs_before = self.git('for-each-ref', '--format=%(refname) %(objectname)')
        launch = PROOF.subprocess.Popen
        with patch.object(PROOF.subprocess, 'Popen', wraps=launch) as calls:
            result = self.prove()
        self.assertTrue(result['deliveryTreeVerified'])
        self.assertTrue(result['readOnly'])
        self.assertEqual(self.merged, result['observedFetchedMain'])
        self.assertEqual(self.packet, result['acceptedPacket'])
        self.assertEqual('app.py', self.git('diff', '--name-only', self.base, self.merged))
        self.assertEqual(hashlib.sha256(self.packet_file.read_bytes()).hexdigest(), result['inputSha256']['accepted'])
        self.assertEqual(hashlib.sha256(self.pr_file.read_bytes()).hexdigest(), result['inputSha256']['pullRequest'])
        self.assertEqual(refs_before, self.git('for-each-ref', '--format=%(refname) %(objectname)'))
        self.assertIn('HITL acceptance', result['notice'])
        self.assertNotIn('Done', result)
        for call in calls.call_args_list:
            command, options = call.args[0], call.kwargs
            self.assertEqual('git', command[0])
            self.assertFalse(options['shell'])
            self.assertEqual(subprocess.DEVNULL, options['stdin'])
            self.assertFalse({'fetch', 'push', 'checkout', 'update-ref', 'gh'} & set(command))
            self.assertEqual('1', options['env']['GIT_NO_LAZY_FETCH'])
            self.assertEqual('1', options['env']['GIT_NO_REPLACE_OBJECTS'])
            self.assertEqual('0', options['env']['GIT_OPTIONAL_LOCKS'])
            self.assertEqual('', options['env']['GIT_ALLOW_PROTOCOL'])

    def test_target_tip_skips_only_redundant_merge_checks(self):
        with patch.object(PROOF.subprocess, 'Popen', wraps=subprocess.Popen) as calls:
            self.prove()
        commands = [call.args[0] for call in calls.call_args_list]
        self.assertNotIn(['cat-file', '-t', self.merged], [args[-3:] for args in commands])
        ancestry = [args[-2:] for args in commands if 'merge-base' in args]
        self.assertEqual([[self.base, self.head], [self.base, self.merged]], ancestry)

    def test_preflight_checks_open_head_base_and_fetched_main(self):
        open_pr = {**self.observation, 'state': 'OPEN', 'baseRefOid': self.base}
        self.git('update-ref', 'refs/remotes/origin/main', self.base)
        result = self.prove(observation=open_pr, preflight=True)
        self.assertTrue(result['preflightTargetVerified'])
        self.assertNotIn('deliveryTreeVerified', result)
        self.rejected(observation=open_pr)
        with self.assertRaisesRegex(PROOF.ProofError, 'accepted_head_mismatch'):
            self.prove(observation={**open_pr, 'headRefOid': self.base}, preflight=True)
        with self.assertRaisesRegex(PROOF.ProofError, 'accepted_base_changed'):
            self.prove(observation={**open_pr, 'baseRefOid': self.merged}, preflight=True)
        self.git('update-ref', 'refs/remotes/origin/main', self.merged)
        with self.assertRaisesRegex(PROOF.ProofError, 'accepted_base_changed'):
            self.prove(observation=open_pr, preflight=True)
        self.assertTrue(self.prove(preflight=True)['deliveryTreeVerified'])

    def test_protected_policy_requires_clean_reviewed_head_and_unambiguous_success(self):
        check = {'__typename':'CheckRun', 'name':'risk and verification', 'status':'COMPLETED', 'conclusion':'SUCCESS'}
        open_pr = {**self.observation, 'state':'OPEN', 'baseRefOid':self.base, 'isDraft':False,
                   'reviewDecision':'APPROVED', 'mergeStateStatus':'CLEAN', 'statusCheckRollup':[check]}
        self.git('update-ref', 'refs/remotes/origin/main', self.base)
        self.packet_file.write_text(json.dumps(self.packet))

        def run(changes):
            self.pr_file.write_text(json.dumps({**open_pr, **changes}))
            return PROOF.prove_delivery(str(self.repo), 'origin', str(self.pr_file), str(self.packet_file),
                                        preflight=True, policy_checks=[check['name']])

        self.assertEqual(run({})['passedPolicyChecks'], [check['name']])
        for changes in ({'isDraft':True}, {'reviewDecision':'REVIEW_REQUIRED'}, {'mergeStateStatus':'BLOCKED'},
                        {'headRefOid':self.base}, {'statusCheckRollup':[]}, {'statusCheckRollup':[check,check]},
                        {'statusCheckRollup':[{**check,'conclusion':'SKIPPED'}]}):
            with self.subTest(changes=changes), self.assertRaises(PROOF.ProofError):
                run(changes)

    def test_selected_trunk_is_independent_of_default_and_pr(self):
        target = 'release/trunk'
        self.git('update-ref', f'refs/remotes/origin/{target}', self.merged)
        self.git('update-ref', 'refs/remotes/origin/main', self.base)
        packet = {**self.packet, 'baseBranch': target}
        observed = {**self.observation, 'baseRefName': target}
        result = self.prove(packet, observed)
        self.assertEqual(self.merged, result['observedFetchedTarget'])
        self.assertNotIn('observedFetchedMain', result)
        self.rejected(packet, self.observation)
        for invalid in ['HEAD', 'refs/heads/main', 'a..b', 'release/.hidden', 'x.lock', 'x@{0}']:
            self.rejected({**packet, 'baseBranch': invalid}, {**observed, 'baseRefName': invalid})

    def test_live_preflight_uses_selected_ref_instead_of_stale_local_target(self):
        check = {'__typename': 'CheckRun', 'name': 'verify', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'}
        target = 'release/trunk'
        packet = {**self.packet, 'baseBranch': target}
        self.packet_file.write_text(json.dumps(packet))
        open_pr = {**self.observation, 'state': 'OPEN', 'baseRefName': target, 'baseRefOid': self.base,
                   'isDraft': False, 'reviewDecision': '', 'mergeStateStatus': 'CLEAN', 'statusCheckRollup': [check]}
        ref = {'ref': f'refs/heads/{target}', 'object': {'type': 'commit', 'sha': self.base}}

        def verify(pr, observed_ref):
            with patch.object(PROOF, 'github_observation', side_effect=[(pr, 'a'*64), (observed_ref, 'b'*64)]) as read:
                result = PROOF.prove_live_delivery(str(self.repo), 'origin', str(self.packet_file),
                                                   preflight=True, policy_checks=['verify'])
            self.assertEqual(('pr', 'view', '42', '--repo', 'github.com/example/project'), read.call_args_list[0].args[:5])
            self.assertEqual(f'repos/example/project/git/ref/heads/{target}', read.call_args.args[-1])
            return result

        result = verify(open_pr, ref)
        self.assertTrue(result['preflightTargetVerified'])
        self.assertEqual(self.base, result['observedFetchedTarget'])
        self.assertEqual(['verify'], result['passedPolicyChecks'])
        self.assertEqual('b'*64, result['inputSha256']['targetRef'])
        self.assertFalse(result['fetchedTargetObject'])
        for pr, observed_ref, error in (
            ({**open_pr, 'headRefOid': self.base}, ref, 'accepted_head_mismatch'),
            (open_pr, {**ref, 'object': {**ref['object'], 'sha': self.merged}}, 'accepted_base_changed'),
            (open_pr, {**ref, 'ref': 'refs/heads/release/trunk-old'}, 'invalid_target_observation'),
            ({**open_pr, 'statusCheckRollup': []}, ref, 'missing_policy_check'),
            ({**open_pr, 'statusCheckRollup': [check, check]}, ref, 'ambiguous_policy_check'),
            ({**open_pr, 'statusCheckRollup': [{**check, 'conclusion': 'FAILURE'}]}, ref, 'policy_check_not_passed'),
            ({**open_pr, 'statusCheckRollup': [check]*100}, ref, 'unbounded_policy_check_rollup'),
        ):
            with self.subTest(error=error), self.assertRaisesRegex(PROOF.ProofError, error):
                verify(pr, observed_ref)

    def test_live_merge_proof_uses_external_observation_without_updating_refs(self):
        self.packet_file.write_text(json.dumps(self.packet))
        self.git('update-ref', 'refs/remotes/origin/main', self.base)
        ref = {'ref': 'refs/heads/main', 'object': {'type': 'commit', 'sha': self.merged}}
        with patch.object(PROOF, 'github_observation', side_effect=[(self.observation, 'a'*64), (ref, 'b'*64)]):
            result = PROOF.prove_live_delivery(str(self.repo), 'origin', str(self.packet_file))
        self.assertTrue(result['deliveryTreeVerified'])
        self.assertEqual(self.merged, result['observedFetchedTarget'])
        self.assertEqual(self.base, self.git('rev-parse', 'refs/remotes/origin/main'))

        mismatched = {**self.observation, 'mergeCommit': {'oid': self.base}}
        with patch.object(PROOF, 'github_observation', side_effect=[(mismatched, 'a'*64), (ref, 'b'*64)]):
            with self.assertRaisesRegex(PROOF.ProofError, 'merged_tree_mismatch'):
                PROOF.prove_live_delivery(str(self.repo), 'origin', str(self.packet_file))

    def test_wait_uses_one_watcher_and_then_requires_the_same_head(self):
        self.packet_file.write_text(json.dumps(self.packet))
        self.git('update-ref', 'refs/remotes/origin/main', self.base)
        check = {'__typename': 'CheckRun', 'name': 'verify', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'}
        ready = {**self.observation, 'state': 'OPEN', 'baseRefOid': self.base, 'isDraft': False, 'reviewDecision': '',
                 'mergeStateStatus': 'CLEAN', 'statusCheckRollup': [check]}
        pending = {**ready, 'mergeStateStatus': 'BLOCKED',
                   'statusCheckRollup': [{**check, 'status': 'IN_PROGRESS', 'conclusion': None}]}
        ref = {'ref': 'refs/heads/main', 'object': {'type': 'commit', 'sha': self.base}}

        def verify(after, final=True):
            observations = [(pending, 'a'*64), (ref, 'b'*64), (after, 'c'*64)]
            if final:
                observations.extend([(after, 'd'*64), (ref, 'e'*64)])
            with patch.object(PROOF, 'github_observation', side_effect=observations), \
                    patch.object(PROOF, 'time', wraps=PROOF.time) as clock:
                clock.sleep.return_value = None
                try:
                    return PROOF.wait_for_preflight(str(self.repo), 'origin', str(self.packet_file), ['verify'], 10)
                finally:
                    clock.sleep.assert_called_once()

        red_optional = {**check, 'name': 'optional', 'conclusion': 'FAILURE'}
        result = verify({**ready, 'statusCheckRollup': [check, red_optional]})
        self.assertTrue(result['preflightTargetVerified'])
        self.assertEqual(['verify'], result['passedPolicyChecks'])
        self.assertGreaterEqual(result['ciWaitSeconds'], 0)
        with self.assertRaisesRegex(PROOF.ProofError, 'accepted_head_mismatch'):
            verify({**ready, 'headRefOid': self.base}, final=False)
        with self.assertRaisesRegex(PROOF.ProofError, 'policy_check_not_passed'):
            verify({**ready, 'statusCheckRollup': [{**check, 'conclusion': 'FAILURE'}]}, final=False)

    def test_cli_rejects_policy_flags_in_post_merge_phase_before_provider_read(self):
        with redirect_stderr(io.StringIO()) as output, patch.object(PROOF, 'github_observation') as read:
            code = PROOF.main(['--repo-dir', str(self.repo), '--remote', 'origin', '--live',
                               '--accepted', str(self.packet_file), '--policy-check', 'verify'])
        self.assertEqual(1, code)
        self.assertEqual('policy_requires_open_preflight', json.loads(output.getvalue())['error'])
        read.assert_not_called()

    def test_terminal_check_failure_takes_priority_over_pending_checks(self):
        slow = {'__typename': 'CheckRun', 'name': 'slow', 'status': 'IN_PROGRESS'}
        failed = {'__typename': 'CheckRun', 'name': 'failed', 'status': 'COMPLETED', 'conclusion': 'FAILURE'}
        statuses = {'statusCheckRollup': [slow, failed]}
        for selected in (['slow', 'failed'], ['failed', 'slow'], ['not-yet-reported', 'failed']):
            with self.subTest(selected=selected), self.assertRaisesRegex(PROOF.ProofError, 'policy_check_not_passed'):
                PROOF.verify_check_results(statuses, selected)

    def test_later_main_commits_do_not_require_latest_tree_equality(self):
        (self.repo / 'later.txt').write_text('Unrelated later delivery.\n')
        self.git('add', 'later.txt')
        self.git('commit', '-m', 'later main')
        latest = self.git('rev-parse', 'HEAD')
        self.git('update-ref', 'refs/remotes/origin/main', latest)
        self.assertNotEqual(self.tree, self.git('rev-parse', 'HEAD^{tree}'))
        self.assertEqual(latest, self.prove()['observedFetchedMain'])

    def test_child_only_closed_unmerged_wrong_identity_or_head_cannot_prove_main(self):
        for changes in ({'state': 'CLOSED'}, {'state': 'OPEN'}, {'baseRefName': 'delivery'},
                        {'url': 'https://github.com/other/project/pull/42'}, {'number': 43},
                        {'number': True}, {'headRefOid': self.base}, {'mergeCommit': None},
                        {'mergeCommit': {'oid': 'missing'}}, {'mergedAt': None},
                        {'mergedAt': '2026-99-10T12:00:00Z'}):
            with self.subTest(changes=changes):
                self.rejected(observation={**self.observation, **changes})
        extra = {**self.observation, 'body': 'Unneeded private observation is not echoed.'}
        self.assertNotIn('body', self.prove(observation=extra)['savedPullRequest'])

    def test_bad_packet_fields_and_noncanonical_json_fail_closed(self):
        for changes in ({'schemaVersion': True}, {'schemaVersion': 2}, {'repo': 'https://github.com/example/project'},
                        {'baseBranch': 'delivery'}, {'acceptedHead': '0' * 40}, {'acceptedTree': self.base},
                        {'acceptedBase': 'F' * 40}, {'unknown': []}):
            with self.subTest(changes=changes):
                self.rejected(packet={**self.packet, **changes})
        self.packet_file.write_text('{"schemaVersion":1,"schemaVersion":1}')
        with self.assertRaisesRegex(PROOF.ProofError, 'ambiguous_json'):
            PROOF.read_input(str(self.packet_file))
        self.packet_file.write_bytes(b'x' * (PROOF.INPUT_LIMIT + 1))
        with self.assertRaisesRegex(PROOF.ProofError, 'input_limit'):
            PROOF.read_input(str(self.packet_file))

    def test_unrelated_base_absent_objects_and_merge_outside_fetched_main_fail(self):
        unrelated = self.git('commit-tree', self.tree, '-m', 'unrelated root')
        self.rejected(packet={**self.packet, 'acceptedBase': unrelated})
        sibling = self.git('commit-tree', self.tree, '-p', self.base, '-m', 'unmerged sibling')
        self.rejected(observation={**self.observation, 'mergeCommit': {'oid': sibling}})
        self.rejected(observation={**self.observation, 'mergeCommit': {'oid': 'f' * 40}})
        self.git('update-ref', '-d', 'refs/remotes/origin/main')
        self.rejected()

    def test_changed_merged_tree_is_rejected(self):
        (self.repo / 'app.py').write_text('ENABLED = False\n')
        self.git('add', 'app.py')
        self.git('commit', '-m', 'changed behavior')
        changed = self.git('rev-parse', 'HEAD')
        self.git('update-ref', 'refs/remotes/origin/main', changed)
        with self.assertRaisesRegex(PROOF.ProofError, '^merged_tree_mismatch$'):
            self.prove(observation={**self.observation, 'mergeCommit': {'oid': changed}})

    def test_remote_must_be_one_identical_credential_free_github_endpoint(self):
        endpoint = urlunsplit(('https', f'fixture:{token_hex(12)}@github.com', '/example/project.git', '', ''))
        for url in (endpoint,
                    'https://github.com/other/project.git', 'https://github.example/example/project.git',
                    '/tmp/local-other.git'):
            self.git('remote', 'set-url', 'origin', url)
            self.rejected()
        for url in ('git@github.com:example/project.git', 'ssh://git@github.com/example/project.git'):
            self.git('remote', 'set-url', 'origin', url)
            self.assertTrue(self.prove()['deliveryTreeVerified'])
        self.git('remote', 'set-url', '--push', 'origin', 'https://github.com/other/project.git')
        self.rejected()
        self.git('config', '--unset-all', 'remote.origin.pushurl')
        self.git('config', '--add', 'remote.origin.url', 'https://github.com/example/project.git')
        self.rejected()

    def test_cli_failures_never_echo_git_diagnostics_or_input_paths(self):
        self.prove()
        output, error = io.StringIO(), io.StringIO()
        marker = token_hex(12)
        endpoint = urlunsplit(('https', f'{marker}@github.com', '/example/project', '', ''))
        self.git('remote', 'set-url', 'origin', endpoint)
        with redirect_stdout(output), redirect_stderr(error):
            code = PROOF.main(['--repo-dir', str(self.repo), '--remote', 'origin',
                               '--pr-json', str(self.pr_file), '--accepted', str(self.packet_file)])
        self.assertEqual(1, code)
        self.assertEqual('', output.getvalue())
        self.assertEqual({'error': 'remote_identity_mismatch', 'deliveryTreeVerified': False, 'readOnly': True},
                         json.loads(error.getvalue()))
        self.assertNotIn(marker, error.getvalue())
        self.assertNotIn(str(self.directory), error.getvalue())


class FakeProcess:
    def __init__(self, output=b'', error=b'', timeout=False):
        self.stdout, self.stderr = io.BytesIO(output), io.BytesIO(error)
        self.timeout, self.killed, self.returncode = timeout, False, None

    def wait(self, timeout):
        if self.timeout and not self.killed:
            raise subprocess.TimeoutExpired('git', timeout)
        self.returncode = -9 if self.killed else 0
        return self.returncode

    def poll(self):
        return self.returncode

    def kill(self):
        self.killed = True


class GitBoundaryTest(unittest.TestCase):
    def test_timeout_overflow_and_private_stderr_are_bounded_and_reaped(self):
        for process, reason in ((FakeProcess(timeout=True), 'git_timeout'),
                                (FakeProcess(error=b'secret' * PROOF.OUTPUT_LIMIT), 'git_output_limit')):
            with self.subTest(reason=reason), patch.object(PROOF.subprocess, 'Popen', return_value=process):
                with self.assertRaisesRegex(PROOF.ProofError, reason):
                    PROOF.GitReader('/unused').read('rev-parse', 'HEAD')
                self.assertTrue(process.killed)
                self.assertIsNotNone(process.returncode)
                self.assertTrue(process.stdout.closed)
                self.assertTrue(process.stderr.closed)
        with patch.object(PROOF.subprocess, 'Popen', side_effect=OSError('secret local path')):
            with self.assertRaisesRegex(PROOF.ProofError, '^git_unavailable$'):
                PROOF.GitReader('/unused').read('rev-parse', 'HEAD')

    def test_git_environment_overrides_cannot_redirect_repository_or_configuration(self):
        process = FakeProcess(output=b'fact\n')
        with patch.dict(os.environ, {'GIT_DIR': '/private', 'GIT_CONFIG_COUNT': '1', 'GIT_TRACE': '/private'}):
            reader = PROOF.GitReader('/unused')
        with patch.object(PROOF.subprocess, 'Popen', return_value=process) as launch:
            self.assertEqual('fact', reader.read('rev-parse', 'HEAD'))
        environment = launch.call_args.kwargs['env']
        self.assertNotIn('GIT_DIR', environment)
        self.assertNotIn('GIT_CONFIG_COUNT', environment)
        self.assertNotIn('GIT_TRACE', environment)
        self.assertEqual(os.devnull, environment['GIT_CONFIG_GLOBAL'])


if __name__ == '__main__':
    unittest.main()
