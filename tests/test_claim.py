"""Behavior tests against a real temporary bare Git remote; no GitHub writes."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'claim.py'
sys.path.insert(0, str(SCRIPT.parent))
import claim as CLAIM
import migrate_claims as MIGRATION


class ClaimFixture(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='umpire-claims-')
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.remote = self.root / 'remote.git'
        self.command(self.root, 'git', 'init', '--bare', str(self.remote))
        self.clones = []
        for name in ('a', 'b'):
            clone = self.root / name
            self.command(self.root, 'git', 'clone', str(self.remote), str(clone))
            self.command(clone, 'git', 'config', 'user.name', 'Umpire Test')
            self.command(clone, 'git', 'config', 'user.email', 'umpire@example.invalid')
            self.clones.append(clone)
        self.command(self.clones[0], 'git', 'checkout', '-b', 'main')
        self.command(self.clones[0], 'git', 'commit', '--allow-empty', '-m', 'chore: seed main')
        self.command(self.clones[0], 'git', 'push', 'origin', 'main')
        self.main_sha = self.command(self.remote, 'git', 'rev-parse', 'refs/heads/main').stdout.strip()

    def tearDown(self):
        # Every test, including races and failures, must leave main untouched.
        self.assertEqual(
            self.main_sha,
            self.command(self.remote, 'git', 'rev-parse', 'refs/heads/main').stdout.strip()
        )

    def command(self, cwd, *args, check=True, data=None):
        env = {**os.environ, 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': os.devnull}
        result = subprocess.run(args, cwd=cwd, env=env, text=not isinstance(data, bytes),
                                capture_output=True, input=data)
        if check and result.returncode:
            self.fail(f'Command failed: {args[0]}\n{result.stderr}')
        return result

    def claim(self, clone, action, run='run-a', token=None, resource='issue-123', check=True):
        args = [sys.executable, str(SCRIPT), action, '--remote', 'origin']
        if action != 'list':
            args.extend(['--resource', resource])
        if action not in ('status', 'list'):
            args.extend(['--run', run])
        if action == 'acquire':
            args.extend(['--project', 'owner/1', '--scope', 'libs/example'])
        if token:
            args.extend(['--expect', token])
        result = self.command(clone, *args, check=check)
        return result, json.loads(result.stdout) if result.stdout else None

    @contextmanager
    def migration_transport(self, before_push=None):
        def local_git(*args, data=None, deadline=None):
            if args[0] == 'push' and before_push:
                before_push()
            result = self.command(self.clones[0], 'git', *args, check=False, data=data)
            if result.returncode:
                raise CLAIM.ClaimError('Git failed; inspect remote before retrying')
            return result.stdout if isinstance(data, bytes) else result.stdout.strip()
        with patch.object(CLAIM, 'git', side_effect=local_git), \
                patch.object(MIGRATION, 'remote_repository', return_value='example/repo'), \
                patch.object(MIGRATION, 'repository_identity', return_value='example/repo'), \
                patch.object(MIGRATION, 'verify_guard'):
            yield


class BlobTest(unittest.TestCase):
    def test_batch_uses_byte_lengths_and_exact_ref_order(self):
        refs = {CLAIM.PREFIX + 'a': 'a' * 40, CLAIM.STORAGE_REF: 'b' * 40}
        first, second = [ref.encode() for ref in refs]
        one = b'blob 4 ' + first + b'\n\xc3\xa9\r\n\n'
        two = b'blob 2 ' + second + b'\n{}\n'
        with patch.object(CLAIM, 'git', return_value=one + two) as git:
            self.assertEqual(['é\r\n', '{}'], [content for _, _, content in CLAIM.blobs(refs)])
            git.assert_called_once()
        with patch.object(CLAIM, 'BATCH_LIMIT', 1), patch.object(CLAIM, 'git', side_effect=[one, two]) as git:
            self.assertEqual(2, len(list(CLAIM.blobs(refs))))
            self.assertEqual(2, git.call_count)
        for bad in [two + one, one, one + two[:-1], one + two + two, b'missing\n',
                    one.replace(b'blob', b'tree') + two, one.replace(b'\xc3', b'\xff') + two]:
            with self.subTest(bad=bad), patch.object(CLAIM, 'git', return_value=bad):
                with self.assertRaises(CLAIM.ClaimError):
                    list(CLAIM.blobs(refs))


class ClaimsTest(ClaimFixture):
    def setUp(self):
        super().setUp()
        retention = patch.dict(os.environ, UMPIRE_CLAIM_RETENTION_DAYS='7')
        retention.start()
        self.addCleanup(retention.stop)
        self.command(self.remote, 'git', 'config', 'receive.hideRefs', 'refs/heads/umpire/claims')
        with self.migration_transport(), patch.object(MIGRATION, 'ensure_guard', return_value=123):
            MIGRATION.ensure_storage('origin')

    def seed_claim(self, resource, days, action='release', parent=None):
        with self.migration_transport():
            head = CLAIM.claim_commit(resource, 'run-a', action, parent, 'owner/1', [],
                                      CLAIM.now() - timedelta(days=days))
        self.command(self.clones[0], 'git', 'push', 'origin', head + ':' + CLAIM.PREFIX + resource)
        return head

    def test_acquisition_prunes_only_old_releases_and_preserves_heartbeat(self):
        del os.environ['UMPIRE_CLAIM_RETENTION_DAYS']
        self.seed_claim('old', 8)
        self.seed_claim('recent', 6)
        expired = self.seed_claim('expired', 30, 'acquire')
        released = self.seed_claim('reuse', 8)
        _, records = self.claim(self.clones[1], 'list')
        self.assertEqual(len(records), 4)
        _, current = self.claim(self.clones[1], 'acquire', 'run-b', resource='reuse')
        self.command(self.remote, 'git', 'merge-base', '--is-ancestor', released, current['token'])
        _, records = self.claim(self.clones[0], 'list')
        self.assertEqual({row['resource'] for row in records}, {'expired', 'recent', 'reuse'})
        self.assertEqual(expired, next(row['token'] for row in records if row['resource'] == 'expired'))
        self.seed_claim('another', 10)
        _, beat = self.claim(self.clones[1], 'renew', 'run-b', current['token'], 'reuse')
        self.assertNotEqual(beat['token'], current['token'])
        self.assertEqual(CLAIM.parse_clock(beat['expires_at']) - CLAIM.parse_clock(beat['updated_at']),
                         timedelta(minutes=15))
        self.assertIsNotNone(self.claim(self.clones[0], 'status', resource='another')[1])
        self.claim(self.clones[0], 'acquire', resource='trigger')
        self.assertEqual(beat, self.claim(self.clones[0], 'status', resource='reuse')[1])

    def test_batch_retention_configuration_and_disabled_cleanup(self):
        token = self.seed_claim('prior', 4)
        for index, value in enumerate(('0', '-1', '1.5', 'ten', '5')):
            with patch.dict(os.environ, UMPIRE_CLAIM_RETENTION_DAYS=value):
                result, _, _ = self.batch(self.clones[1], f'batch-{index}', 'acquire', 'run-b',
                                          [(f'entry-{index}', None)])
                if value not in ('0', '5'):
                    self.assertIn('cleanup deferred', result.stderr)
                self.assertEqual(token, self.claim(self.clones[0], 'status', resource='prior')[1]['token'])
        with patch.dict(os.environ, UMPIRE_CLAIM_RETENTION_DAYS='3'):
            self.batch(self.clones[1], 'trigger', 'acquire', 'run-b', [('area-b', None)])
        self.assertIsNone(self.claim(self.clones[0], 'status', resource='prior')[1])

    def test_cleanup_rejects_reacquisition_during_atomic_delete(self):
        self.seed_claim('race', 8)
        other = self.seed_claim('other', 8)
        with self.migration_transport():
            refs = CLAIM.inventory('origin')

        def reacquire():
            with patch.dict(os.environ, UMPIRE_CLAIM_RETENTION_DAYS='0'):
                _, owner = self.claim(self.clones[1], 'acquire', 'successor', resource='race')
                self.claim(self.clones[1], 'renew', 'successor', owner['token'], 'race')

        with self.migration_transport(reacquire):
            CLAIM.cleanup_released('origin', refs, [])
        _, owner = self.claim(self.clones[0], 'status', resource='race')
        self.assertEqual(('successor', 'active'), (owner['run'], owner['state']))
        self.assertEqual(other, self.claim(self.clones[0], 'status', resource='other')[1]['token'])

    def test_local_replacement_cannot_disguise_an_active_claim_as_released(self):
        released = self.seed_claim('protected', 9)
        active = self.seed_claim('protected', 0, 'acquire', released)
        self.command(self.clones[0], 'git', 'replace', active, released)
        self.claim(self.clones[0], 'acquire', resource='trigger')
        self.assertEqual(active, self.claim(self.clones[1], 'status', resource='protected')[1]['token'])

    def test_pruned_handoff_fails_closed_and_old_token_cannot_renew(self):
        _, active, _ = self.batch(self.clones[0], 'start', 'acquire', 'run-a', [('issue-123', None)])
        old = active['claims'][0]['token']
        _, _, receipt = self.batch(self.clones[0], 'stop', 'release', 'run-a', [('issue-123', old)])
        with self.migration_transport(), patch.object(CLAIM, 'now', return_value=CLAIM.now() + timedelta(days=7)):
            CLAIM.update('origin', 'trigger', 'run-b', 'acquire')
            self.assertIsNone(CLAIM.read_claim('origin', 'issue-123'))
            with self.assertRaisesRegex(CLAIM.ClaimError, 'unconfirmed'):
                CLAIM.batch_readback('origin', CLAIM.validate_remote('origin'), CLAIM.load_batch_file(receipt))
        _, successor = self.claim(self.clones[1], 'acquire', 'run-b')
        failed, _ = self.claim(self.clones[0], 'renew', token=old, check=False)
        self.assertNotEqual(failed.returncode, 0)
        self.assertEqual(successor, self.claim(self.clones[1], 'status')[1])

    def test_cleanup_timeout_or_unsupported_atomic_push_leaves_confirmed_acquisition(self):
        token = self.seed_claim('old', 10)
        with patch.object(CLAIM.time, 'monotonic', side_effect=[0, 9]), patch.object(CLAIM.subprocess, 'run') as git:
            CLAIM.cleanup_released('origin', {CLAIM.PREFIX + 'old': token}, [])
            git.assert_not_called()
        self.command(self.remote, 'git', 'config', 'receive.advertiseAtomic', 'false')
        result, owner = self.claim(self.clones[0], 'acquire')
        self.assertIn('cleanup deferred', result.stderr)
        self.assertEqual(owner, self.claim(self.clones[1], 'status')[1])
        self.assertEqual(token, self.claim(self.clones[1], 'status', resource='old')[1]['token'])

    def test_private_claim_metadata_never_reaches_the_remote(self):
        for scope in ('/Users/private-person/checkout', 'ghp_' + 'A' * 36):
            result = self.command(self.clones[0], sys.executable, str(SCRIPT), 'acquire',
                                  '--remote', 'origin', '--resource', 'issue-123',
                                  '--run', 'run-a', '--scope', scope, check=False)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('publication withheld', result.stderr)
            self.assertNotIn(scope, result.stderr)
            self.assertEqual(self.command(self.remote, 'git', 'rev-parse', '--verify',
                                          CLAIM.PREFIX + 'issue-123', check=False).stdout, '')

    def test_new_scalar_and_batch_claims_fit_runtime_metadata_bounds(self):
        run = '2099c271-bff1-47be-8f46-71e4dc1c1001'
        boundary = 'feature/' * 24 + 'frontend'
        self.assertEqual(len(boundary), 200)
        with self.migration_transport():
            for project, scope in (('p' * 201, []), ('demo', [boundary + 'x']),
                                   ('demo', ['a' * 199 + '🚀']), ('demo', ['docs'] * 31)):
                with self.subTest(length=len(project), scopes=len(scope)):
                    with self.assertRaises(CLAIM.ClaimError):
                        CLAIM.update('origin', 'issue-123', run, 'acquire', project=project, scope=scope)
                    with self.assertRaises(CLAIM.ClaimError):
                        CLAIM.batch_update('origin', 'fixture', {
                            'action': 'acquire', 'run': run, 'project': project, 'scope': scope,
                            'claims': [{'resource': 'issue-123', 'expect': None}]
                        }, self.root / 'not-written.json')
                    self.assertIsNone(CLAIM.read_claim('origin', 'issue-123'))
                    self.assertFalse((self.root / 'not-written.json').exists())
            result = CLAIM.update('origin', 'issue-123', run, 'acquire', scope=[boundary])
            self.assertEqual(result['scope'], [boundary])

    def test_same_second_overlapping_renewals_have_one_winner(self):
        _, first = self.claim(self.clones[0], 'acquire')
        winners = []
        def renew():
            return CLAIM.update('origin', 'issue-123', 'run-a', 'renew', first['token'])
        def race():
            with self.migration_transport():
                winners.append(renew())
        fixed = CLAIM.now().replace(microsecond=0)
        with patch.dict(os.environ, GIT_AUTHOR_DATE=fixed.isoformat(), GIT_COMMITTER_DATE=fixed.isoformat()), \
                patch.object(CLAIM, 'now', return_value=fixed), self.migration_transport(before_push=race):
            with self.assertRaises(CLAIM.ClaimError):
                renew()
            self.assertEqual(winners, [CLAIM.read_claim('origin', 'issue-123')])
            self.assertNotEqual(first['token'], winners[0]['token'])

    def test_lifecycle_and_shared_account_owners(self):
        _, first = self.claim(self.clones[0], 'acquire')
        self.assertEqual(first['ref'], CLAIM.PREFIX + 'issue-123')
        self.assertEqual('active', first['state'])
        self.assertEqual('run-a', first['run'])
        failed, _ = self.claim(self.clones[1], 'acquire', run='run-b', check=False)
        self.assertNotEqual(0, failed.returncode)
        rejected = json.loads(failed.stderr)
        self.assertEqual('occupied', rejected['status'])
        self.assertGreaterEqual(rejected['elapsedMs'], 0)
        _, renewed = self.claim(self.clones[0], 'renew', token=first['token'])
        self.assertNotEqual(first['token'], renewed['token'])
        _, released = self.claim(self.clones[0], 'release', token=renewed['token'])
        self.assertEqual('released', released['state'])
        _, successor = self.claim(self.clones[1], 'acquire', run='run-b')
        self.assertEqual('run-b', successor['run'])
        failed, _ = self.claim(self.clones[0], 'release', token=renewed['token'], check=False)
        self.assertNotEqual(0, failed.returncode)
        _, status = self.claim(self.clones[0], 'status')
        self.assertEqual(successor['token'], status['token'])

    def test_warm_reads_recheck_refs_and_fetch_only_new_objects(self):
        _, first = self.claim(self.clones[0], 'acquire')
        with self.migration_transport(), patch.object(CLAIM, 'git', wraps=CLAIM.git) as git:
            self.assertEqual(first, CLAIM.read_claim('origin', first['resource']))
            self.assertEqual(['ls-remote', 'cat-file'], [call.args[0] for call in git.call_args_list])
        _, released = self.claim(self.clones[1], 'release', token=first['token'])
        with self.migration_transport(), patch.object(CLAIM, 'git', wraps=CLAIM.git) as git:
            self.assertEqual(released, CLAIM.read_claim('origin', first['resource']))
            fetches = [call.args for call in git.call_args_list if call.args[0] == 'fetch']
            self.assertEqual([(released['token'],)], [args[args.index('origin') + 1:] for args in fetches])

    def test_stale_token_and_wrong_owner_cannot_update(self):
        _, first = self.claim(self.clones[0], 'acquire')
        _, renewed = self.claim(self.clones[0], 'renew', token=first['token'])
        for action, run, token in (
            ('renew', 'run-a', first['token']),
            ('release', 'run-a', first['token']),
            ('renew', 'run-b', renewed['token']),
            ('release', 'run-b', renewed['token'])
        ):
            failed, _ = self.claim(self.clones[1], action, run=run, token=token, check=False)
            self.assertNotEqual(0, failed.returncode)
        _, status = self.claim(self.clones[0], 'status')
        self.assertEqual(renewed['token'], status['token'])

    def test_simultaneous_acquisition_has_one_winner(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(self.claim, clone, 'acquire', f'run-{index}', check=False)
                       for index, clone in enumerate(self.clones)]
            results = [future.result() for future in futures]
        self.assertEqual(1, sum(result.returncode == 0 for result, _ in results))
        winner = next(record for result, record in results if result.returncode == 0)
        _, status = self.claim(self.clones[0], 'status')
        self.assertEqual(winner['run'], status['run'])

    def batch(self, clone, name, action, run, claims, check=True):
        request = self.root / f'{name}-request.json'
        receipt = self.root / f'{name}-receipt.json'
        request.write_text(json.dumps({'run': run, 'action': action, 'claims': [
            {'resource': resource, 'expect': token} for resource, token in claims],
            'project': 'owner/1', 'scope': ['libs/example']}))
        result = self.command(clone, sys.executable, str(SCRIPT), 'batch', '--remote', 'origin',
                              '--request', str(request.resolve()), '--receipt', str(receipt.resolve()), check=check)
        return result, json.loads(result.stdout) if result.stdout else None, receipt

    def test_readback_observes_short_claims_without_extending_ownership(self):
        clone, other = self.clones
        _, active, receipt = self.batch(clone, 'owner', 'acquire', 'run-a', [('delivery-test', None)])
        _, first = self.claim(other, 'acquire')
        _, released = self.claim(other, 'release', token=first['token'])
        args = [sys.executable, str(SCRIPT), 'batch-readback', '--remote', 'origin',
                '--receipt', str(receipt), '--resource', 'issue-123', '--resource', 'project-item-test']
        observed = json.loads(self.command(clone, *args).stdout)
        self.assertEqual({'issue-123': released}, observed.pop('observed'))
        self.assertEqual(active, observed)
        for bad in ('delivery-test', 'issue-123', '*'):
            self.assertNotEqual(0, self.command(clone, *args, '--resource', bad, check=False).returncode)
        _, competitor = self.claim(other, 'acquire', run='run-b')
        lost, _, _ = self.batch(clone, 'race', 'acquire', 'run-a',
                                [('issue-123', released['token']), ('project-item-test', None)], False)
        self.assertNotEqual(0, lost.returncode)
        self.assertIsNone(self.claim(clone, 'status', resource='project-item-test')[1])
        self.assertEqual(competitor, self.claim(clone, 'status')[1])
        self.claim(clone, 'renew', resource='delivery-test', token=active['claims'][0]['token'])
        self.assertNotEqual(0, self.command(clone, *args, check=False).returncode)

    def test_batch_cas_allocates_one_owner_and_never_partial_claims(self):
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(self.batch, clone, f'attempt-{index}', 'acquire', f'run-{index}',
                                   [('issue-123', None), (f'area-{index}', None)], False)
                       for index, clone in enumerate(self.clones)]
            results = [future.result() for future in futures]
        owners = [(value, receipt) for result, value, receipt in results if result.returncode == 0]
        self.assertEqual(1, len(owners))
        loser = next(result for result, _, _ in results if result.returncode)
        self.assertEqual(1, loser.returncode)
        self.assertIn(json.loads(loser.stderr)['error'], (
            'Claim occupied, even if expired; coordinate release or explicit recovery',
            'git push failed; outcome may be uncertain, read back before retrying',
        ))
        acquired, receipt = owners[0]
        self.assertEqual(0o600, receipt.stat().st_mode & 0o777)
        winner = acquired['claims'][0]['run']
        result = self.command(self.clones[0], sys.executable, str(SCRIPT), 'batch-readback',
                              '--remote', 'origin', '--receipt', str(receipt.resolve()))
        self.assertEqual(acquired, json.loads(result.stdout))
        _, claims = self.claim(self.clones[0], 'list')
        self.assertEqual({'issue-123', f'area-{winner[-1]}'}, {claim['resource'] for claim in claims})

        expected = [(claim['resource'], claim['token']) for claim in acquired['claims']]
        _, renewed, renewal_receipt = self.batch(self.clones[0], 'renew', 'renew', winner, expected)
        self.assertFalse(renewed['leaseGap'])
        intended = json.loads(renewal_receipt.read_text())
        with self.migration_transport(), patch.object(
            CLAIM, 'now', return_value=CLAIM.parse_clock(intended['changes'][0]['priorExpiry'])
        ):
            self.assertTrue(CLAIM.batch_readback('origin', CLAIM.validate_remote('origin'), intended)['leaseGap'])
        _, released, _ = self.batch(self.clones[0], 'release', 'release', winner,
                                    [(claim['resource'], claim['token']) for claim in renewed['claims']])
        self.assertTrue(all(claim['state'] == 'released' for claim in released['claims']))
        result = self.command(self.clones[0], sys.executable, str(SCRIPT), 'batch-readback',
                              '--remote', 'origin', '--receipt', str(receipt.resolve()), check=False)
        self.assertNotEqual(0, result.returncode)
        self.assertIn('unconfirmed', result.stderr)

    def test_expected_empty_head_rejects_second_racing_push(self):
        # Exercise the actual server CAS with both clients expecting absence,
        # regardless of process scheduling in the end-to-end race test above.
        ref = CLAIM.PREFIX + 'issue-race'
        commits = []
        for index, clone in enumerate(self.clones):
            self.command(clone, 'git', 'commit', '--allow-empty', '-m', f'chore: candidate {index}')
            commits.append(self.command(clone, 'git', 'rev-parse', 'HEAD').stdout.strip())
        for index, clone in enumerate(self.clones):
            result = self.command(
                clone, 'git', 'push', f'--force-with-lease={ref}:', 'origin',
                f'{commits[index]}:{ref}', check=False
            )
            self.assertEqual(index == 0, result.returncode == 0)

    def test_inline_batch_reuses_receipt_for_selected_exact_tokens(self):
        clone = self.clones[0]

        def run(name, action, *args, owner='run-a', check=True):
            receipt = self.root / f'{name}.json'
            result = self.command(clone, sys.executable, str(SCRIPT), 'batch', '--remote', 'origin',
                                  '--batch-action', action, '--run', owner, '--receipt', str(receipt), *args,
                                  check=check)
            return result, receipt

        created, first = run('acquire', 'acquire', '--claim', 'issue-123', '--claim', 'area-test')
        tokens = {claim['resource']: claim['token'] for claim in json.loads(created.stdout)['claims']}
        updated, second = run('renew', 'renew', '--from-receipt', str(first), '--claim', 'issue-123')
        renewed = json.loads(updated.stdout)['claims'][0]
        self.assertNotEqual(tokens['issue-123'], renewed['token'])
        for name, flags, owner in (
            ('stale', ('--from-receipt', str(first), '--claim', 'issue-123'), 'run-a'),
            ('missing', ('--claim', 'issue-123'), 'run-a'),
            ('other-run', ('--from-receipt', str(second), '--claim', 'issue-123'), 'run-b'),
            ('duplicate', ('--from-receipt', str(second), '--claim', 'issue-123', '--claim', 'issue-123'), 'run-a'),
        ):
            with self.subTest(name=name):
                result, receipt = run(name, 'release', *flags, owner=owner, check=False)
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(receipt.exists())

        released, _ = run('release', 'release', '--from-receipt', str(second), '--claim', 'issue-123',
                          '--claim', f'area-test={tokens["area-test"]}')
        self.assertEqual(['released', 'released'], [claim['state'] for claim in json.loads(released.stdout)['claims']])

    def test_expired_claim_is_not_stolen(self):
        _, first = self.claim(self.clones[0], 'acquire')
        ref = first['ref']
        raw = self.command(self.clones[0], 'git', 'show', f'{first["token"]}:claim.json').stdout
        record = json.loads(raw)
        record['expires_at'] = datetime(2000, 1, 1, tzinfo=timezone.utc).isoformat()
        path = self.clones[0] / 'claim.json'
        path.write_text(json.dumps(record))
        self.command(self.clones[0], 'git', 'checkout', '--orphan', 'expired-fixture')
        self.command(self.clones[0], 'git', 'add', 'claim.json')
        self.command(self.clones[0], 'git', 'commit', '-m', 'chore: prepare expired fixture')
        sha = self.command(self.clones[0], 'git', 'rev-parse', 'HEAD').stdout.strip()
        self.command(self.clones[0], 'git', 'push', f'--force-with-lease={ref}:{first["token"]}', 'origin', f'{sha}:{ref}')
        _, status = self.claim(self.clones[1], 'status')
        self.assertTrue(status['expired'])
        failed, _ = self.claim(self.clones[1], 'acquire', run='run-b', check=False)
        self.assertNotEqual(0, failed.returncode)

    def test_independent_resources_and_inventory(self):
        self.claim(self.clones[0], 'acquire')
        self.claim(self.clones[1], 'acquire', run='run-b', resource='project-456')
        _, records = self.claim(self.clones[0], 'list')
        self.assertEqual({'issue-123', 'project-456'}, {record['resource'] for record in records})
        self.assertTrue(all(record['scope'] == ['libs/example'] for record in records))

    def test_missing_resource_and_unavailable_remote_are_distinct(self):
        _, status = self.claim(self.clones[0], 'status')
        self.assertIsNone(status)
        self.command(self.clones[0], 'git', 'remote', 'set-url', 'origin', str(self.root / 'absent.git'))
        failed, _ = self.claim(self.clones[0], 'acquire', check=False)
        self.assertNotEqual(0, failed.returncode)

    def test_different_push_endpoint_is_rejected(self):
        self.command(self.clones[0], 'git', 'remote', 'set-url', '--push', 'origin', str(self.root / 'other.git'))
        failed, _ = self.claim(self.clones[0], 'acquire', check=False)
        self.assertNotEqual(0, failed.returncode)
        self.assertIn('endpoint', failed.stderr)

    def test_simultaneous_reacquisition_has_one_winner(self):
        _, first = self.claim(self.clones[0], 'acquire')
        _, released = self.claim(self.clones[0], 'release', token=first['token'])
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(self.claim, clone, 'acquire', f'next-{index}', check=False)
                       for index, clone in enumerate(self.clones)]
            results = [future.result() for future in futures]
        self.assertEqual(1, sum(result.returncode == 0 for result, _ in results))
        _, status = self.claim(self.clones[0], 'status')
        self.command(self.clones[0], 'git', 'merge-base', '--is-ancestor', released['token'], status['token'])
        tree = self.command(self.clones[0], 'git', 'ls-tree', '-r', '--name-only', status['token']).stdout
        self.assertEqual('claim.json', tree.strip())

    def test_invalid_resource_cannot_target_other_refs(self):
        failed, _ = self.claim(self.clones[0], 'acquire', resource='../../main', check=False)
        self.assertNotEqual(0, failed.returncode)
        _, status = self.claim(self.clones[0], 'list')
        self.assertEqual([], status)

class MigrationTest(ClaimFixture):
    def legacy(self, run='run-a', resource='issue-123'):
        clone = self.clones[0]
        ref = CLAIM.LEGACY_PREFIX + resource
        token = self.command(self.remote, 'git', 'rev-parse', '--verify', ref, check=False).stdout.strip()
        with self.migration_transport():
            head = CLAIM.claim_commit(resource, run, 'acquire', token, 'owner/1', [], CLAIM.now())
        self.command(clone, 'git', 'push', 'origin', head + ':' + ref)
        return self.claim(clone, 'status', resource=resource)[1]

    def test_malformed_claim_blocks_mutations(self):
        # A non-protocol writer has created this branch. It must not look free.
        ref = 'refs/heads/umpire/claims/issue-123'
        self.command(self.clones[0], 'git', 'push', 'origin', f'{self.main_sha}:{ref}')
        for action in ('status', 'acquire'):
            failed, _ = self.claim(self.clones[1], action, run='run-b', check=False)
            self.assertNotEqual(0, failed.returncode)
        head = self.command(self.remote, 'git', 'rev-parse', ref).stdout.strip()
        self.assertEqual(self.main_sha, head)

    def install_creation_fence(self):
        hook = self.remote / 'hooks' / 'pre-receive'
        hook.write_text('''#!/usr/bin/env python3
import sys
for line in sys.stdin:
    old, new, ref = line.split()
    if ref.startswith('refs/heads/umpire/claims/') and set(old) == {'0'}:
        sys.exit(1)
''')
        hook.chmod(0o755)

    def test_released_migration_preserves_history_tokens_and_active_owners(self):
        old = self.legacy()
        _, released = self.claim(self.clones[0], 'release', token=old['token'])
        active = self.legacy(run='run-b', resource='issue-456')
        self.install_creation_fence()
        with self.migration_transport():
            plan = MIGRATION.make_plan('origin', 'example/repo')
            self.assertEqual(1, plan['activeLegacyClaims'])
            result = MIGRATION.apply_plan('origin', plan, 123)
        self.assertEqual(1, result['migrated'])
        _, migrated = self.claim(self.clones[1], 'status')
        self.assertEqual(released['token'], migrated['token'])
        self.assertEqual(CLAIM.PREFIX + 'issue-123', migrated['ref'])
        self.command(self.remote, 'git', 'merge-base', '--is-ancestor', old['token'], migrated['token'])
        _, active_after = self.claim(self.clones[0], 'status', resource='issue-456')
        self.assertEqual(active, active_after)
        self.claim(self.clones[1], 'renew', run='run-b', resource='issue-456', token=active['token'])
        with self.migration_transport():
            successor = CLAIM.update('origin', 'issue-123', 'run-c', 'acquire')
        self.command(self.remote, 'git', 'merge-base', '--is-ancestor', released['token'], successor['token'])
        failed, _ = self.claim(self.clones[0], 'release', token=old['token'], check=False)
        self.assertNotEqual(0, failed.returncode)
        with self.migration_transport():
            new = CLAIM.update('origin', 'issue-new', 'run-a', 'acquire')
        self.assertTrue(new['ref'].startswith(CLAIM.PREFIX))
        _, rows = self.claim(self.clones[0], 'list')
        self.assertEqual(3, len(rows))
        # An old helper cannot recreate a deleted lock, even with the old SHA.
        recreate = self.command(self.clones[0], 'git', 'push', 'origin',
                                released['token'] + ':' + released['ref'], check=False)
        self.assertNotEqual(0, recreate.returncode)

    def test_stale_migration_plan_cannot_remove_reacquired_claim(self):
        first = self.legacy()
        self.claim(self.clones[0], 'release', token=first['token'])
        with self.migration_transport():
            plan = MIGRATION.make_plan('origin', 'example/repo')
        owner = self.legacy(run='next')
        with self.migration_transport(), self.assertRaises(CLAIM.ClaimError):
            MIGRATION.apply_plan('origin', plan, 123)
        _, after = self.claim(self.clones[0], 'status')
        self.assertEqual(owner['token'], after['token'])
        self.assertEqual('', self.command(self.remote, 'git', 'for-each-ref', '--format=%(refname)',
                                         'refs/notes/umpire').stdout.strip())

    def test_atomic_migration_rejects_intervening_owner_without_partial_moves(self):
        for resource in ('issue-123', 'issue-456'):
            first = self.legacy(resource=resource)
            self.claim(self.clones[0], 'release', resource=resource, token=first['token'])
        with self.migration_transport():
            plan = MIGRATION.make_plan('origin', 'example/repo')
        def race():
            self.legacy(run='racer')
        with self.migration_transport(before_push=race), self.assertRaises(CLAIM.ClaimError):
            MIGRATION.apply_plan('origin', plan, 123)
        self.assertEqual('', self.command(self.remote, 'git', 'for-each-ref', '--format=%(refname)',
                                         'refs/notes/umpire').stdout.strip())
        _, rows = self.claim(self.clones[0], 'list')
        self.assertEqual(2, len(rows))
        self.assertEqual('racer', next(row for row in rows if row['resource'] == 'issue-123')['run'])

    def test_migration_requires_atomic_server_support(self):
        first = self.legacy()
        self.claim(self.clones[0], 'release', token=first['token'])
        self.command(self.remote, 'git', 'config', 'receive.advertiseAtomic', 'false')
        with self.migration_transport():
            plan = MIGRATION.make_plan('origin', 'example/repo')
            with self.assertRaises(CLAIM.ClaimError):
                MIGRATION.apply_plan('origin', plan, 123)
        self.assertEqual('', self.command(self.remote, 'git', 'for-each-ref', '--format=%(refname)',
                                         'refs/notes/umpire').stdout.strip())

    def test_dual_namespace_and_missing_marker_fail_closed(self):
        first = self.legacy()
        self.command(self.clones[0], 'git', 'push', 'origin', first['token'] + ':' + CLAIM.PREFIX + 'issue-123')
        failed, _ = self.claim(self.clones[1], 'status', check=False)
        self.assertNotEqual(0, failed.returncode)
        self.command(self.clones[0], 'git', 'push', 'origin', ':' + first['ref'])
        failed, _ = self.claim(self.clones[1], 'acquire', check=False)
        self.assertNotEqual(0, failed.returncode)

    def test_acquisition_migrates_released_claims_and_release_finishes_cutover(self):
        active = self.legacy()
        other = self.legacy(resource='issue-old')
        _, released = self.claim(self.clones[0], 'release', resource='issue-old', token=other['token'])
        self.install_creation_fence()
        with self.migration_transport(), patch.object(MIGRATION, 'ensure_guard', return_value=123) as guard:
            new = CLAIM.update('origin', 'issue-fresh', 'run-b', 'acquire')
            self.assertEqual(CLAIM.PREFIX + 'issue-fresh', new['ref'])
            self.assertEqual(active, CLAIM.read_claim('origin', 'issue-123'))
            self.assertEqual(released['token'], CLAIM.read_claim('origin', 'issue-old')['token'])
            renewed = CLAIM.update('origin', 'issue-123', 'run-a', 'renew', active['token'])
            receipt = self.root.resolve() / 'release.json'
            endpoint = CLAIM.validate_remote('origin')
            result = CLAIM.batch_update('origin', endpoint, {
                'action': 'release', 'run': 'run-a',
                'claims': [{'resource': 'issue-123', 'expect': renewed['token']}]
            }, receipt)
            self.assertEqual(result, CLAIM.batch_readback('origin', endpoint, CLAIM.load_batch_file(receipt)))
            self.assertFalse(any(ref.startswith(CLAIM.LEGACY_PREFIX) for ref in CLAIM.inventory('origin')))
            MIGRATION.ensure_storage('origin')
            guard.assert_called_once()

    def test_no_guard_permissions_preserve_legacy_owner_and_block_new_branches(self):
        active = self.legacy()
        with self.migration_transport(), patch.object(
            MIGRATION, 'read_api', side_effect=[[], {'permissions': {'admin': False}}]
        ):
            with self.assertRaisesRegex(CLAIM.ClaimError, 'administrator'):
                CLAIM.update('origin', 'issue-new', 'run-b', 'acquire')
            self.assertEqual({active['ref']: active['token']}, CLAIM.inventory('origin'))
            renewed = CLAIM.update('origin', 'issue-123', 'run-a', 'renew', active['token'])
            self.assertEqual(active['ref'], renewed['ref'])

    def test_expired_legacy_owner_survives_automatic_setup_and_reacquisition(self):
        with patch.object(CLAIM, 'now', return_value=datetime(2020, 1, 1, tzinfo=timezone.utc)):
            active = self.legacy()
        self.assertTrue(active['expired'])
        self.install_creation_fence()
        with self.migration_transport(), patch.object(MIGRATION, 'ensure_guard', return_value=123):
            MIGRATION.ensure_storage('origin', 'example/repo')
            with self.assertRaisesRegex(CLAIM.ClaimError, 'occupied'):
                CLAIM.update('origin', 'issue-123', 'run-b', 'acquire')
            self.assertEqual(active, CLAIM.read_claim('origin', 'issue-123'))

    def test_current_marker_cannot_replace_live_guard_check(self):
        with self.migration_transport(), patch.object(MIGRATION, 'ensure_guard', return_value=123):
            self.assertEqual('setup-required', CLAIM.preflight('origin', ['issue-new'])['fence'])
            MIGRATION.ensure_storage('origin')
            before = CLAIM.inventory('origin')
            self.assertEqual('verified', CLAIM.preflight('origin', ['issue-new'])['fence'])
            with patch.object(MIGRATION, 'verify_guard', side_effect=MIGRATION.HiddenBypassActors('Hidden')):
                self.assertEqual('ruleset-access-required', CLAIM.preflight('origin', ['issue-new'])['fence'])
            with patch.object(MIGRATION, 'verify_guard', side_effect=CLAIM.ClaimError('Missing guard')):
                self.assertEqual('unconfirmed', CLAIM.preflight('origin', ['issue-new'])['fence'])
                with self.assertRaisesRegex(CLAIM.ClaimError, 'Missing guard'):
                    CLAIM.update('origin', 'issue-new', 'run-a', 'acquire')
            self.assertEqual(before, CLAIM.inventory('origin'))

    def test_guard_creation_only_posts_exact_rule_and_verifies_readback(self):
        spec = MIGRATION.guard_spec()
        with patch.object(MIGRATION, 'read_api', side_effect=[
            [], {'permissions': {'admin': True}}, [{'name': spec['name'], 'id': 123}], {**spec, 'id': 123}
        ]), patch.object(MIGRATION.subprocess, 'run') as post:
            self.assertEqual(123, MIGRATION.ensure_guard('example/repo'))
            post.assert_called_once()
            self.assertEqual(spec, json.loads(post.call_args.kwargs['input']))
            self.assertIn('repos/example/repo/rulesets', post.call_args.args[0])

    def test_concurrent_cutover_is_confirmed_by_readback_without_replay(self):
        original = MIGRATION.apply_plan

        def lost_reply(*args):
            original(*args)
            raise CLAIM.ClaimError('Lost response')

        with self.migration_transport(), patch.object(MIGRATION, 'ensure_guard', return_value=123), \
                patch.object(MIGRATION, 'apply_plan', side_effect=lost_reply) as apply:
            MIGRATION.ensure_storage('origin')
            apply.assert_called_once()
            self.assertIn(CLAIM.STORAGE_REF, CLAIM.inventory('origin'))

    def test_migration_guard_cannot_have_bypass_or_broader_scope(self):
        valid = {**MIGRATION.guard_spec(), 'id': 123}
        with patch.object(MIGRATION, 'read_api', return_value=valid):
            MIGRATION.verify_guard('example/repo', 123)
        redacted = {key: value for key, value in valid.items() if key != 'bypass_actors'}
        with patch.object(MIGRATION, 'read_api', return_value=redacted):
            with self.assertRaisesRegex(CLAIM.ClaimError, 'write access to this ruleset'):
                MIGRATION.verify_guard('example/repo', 123)
        for changed in (
            {'enforcement': 'disabled'}, {'target': 'tag'}, {'bypass_actors': [{'actor_id': 5}]},
            {'rules': [{'type': 'update'}]},
            {'conditions': {'ref_name': {'include': ['refs/heads/*'], 'exclude': []}}}
        ):
            with self.subTest(changed=changed), patch.object(MIGRATION, 'read_api', return_value={**valid, **changed}):
                with self.assertRaises(CLAIM.ClaimError):
                    MIGRATION.verify_guard('example/repo', 123)

    def test_completed_cutover_can_be_replanned_without_rewriting_history(self):
        first = self.legacy()
        self.claim(self.clones[0], 'release', token=first['token'])
        with self.migration_transport():
            plan = MIGRATION.make_plan('origin', 'example/repo')
            result = MIGRATION.apply_plan('origin', plan, 123)
            with self.assertRaises(CLAIM.ClaimError):
                MIGRATION.apply_plan('origin', plan, 123)
            next_plan = MIGRATION.make_plan('origin', 'example/repo')
            again = MIGRATION.apply_plan('origin', next_plan, 123)
        self.assertEqual(0, again['migrated'])
        self.assertEqual(result['storageHead'], again['storageHead'])

    def test_malformed_plan_never_targets_application_refs(self):
        with self.migration_transport():
            plan = MIGRATION.make_plan('origin', 'example/repo')
        plan['moves'] = [{'resource': '../../main', 'head': self.main_sha}]
        with patch.object(MIGRATION, 'repository_identity') as transport, self.assertRaises(CLAIM.ClaimError):
            MIGRATION.apply_plan('origin', plan, 123)
        transport.assert_not_called()

    def test_nonregular_plan_is_rejected_without_waiting_for_a_writer(self):
        fifo = self.root / 'plan.fifo'
        os.mkfifo(fifo)
        result = self.command(self.clones[0], sys.executable, str(SCRIPT.parent / 'migrate_claims.py'),
                              'apply', '--remote', 'origin', '--plan', str(fifo), check=False)
        self.assertNotEqual(0, result.returncode)
        self.assertNotIn(str(fifo), result.stderr)

    def test_marker_without_valid_configuration_blocks_new_acquisitions(self):
        self.command(self.clones[0], 'git', 'push', 'origin', self.main_sha + ':' + CLAIM.STORAGE_REF)
        failed, _ = self.claim(self.clones[1], 'acquire', check=False)
        self.assertNotEqual(0, failed.returncode)
        self.assertEqual('', self.command(self.remote, 'git', 'for-each-ref', '--format=%(refname)',
                                         CLAIM.LEGACY_PREFIX).stdout.strip())


if __name__ == '__main__':
    unittest.main()
