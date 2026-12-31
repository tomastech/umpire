"""Exercise naming and removal against real disposable Git worktrees."""

from argparse import Namespace
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
from secrets import token_hex
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import worktree_cleanup as cleanup


class WorktreeCleanupTest(unittest.TestCase):
    def setUp(self):
        fixture = TemporaryDirectory(prefix='umpire-worktree-cleanup-')
        self.addCleanup(fixture.cleanup)
        self.root = Path(fixture.name).resolve()
        self.repo = self.root / 'repository'
        self.path = self.root / 'worktree with spaces'
        self.repo.mkdir()
        self.git('init', '-b', 'main')
        self.git('config', 'user.name', 'Fixture Author')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.git('remote', 'add', 'origin', 'https://github.com/example/cleanup.git')
        (self.repo / '.gitignore').write_text('generated/\nevidence/\n')
        self.git('add', '.gitignore')
        self.git('commit', '-m', 'base')
        self.base = self.git('rev-parse', 'HEAD')
        self.git('update-ref', 'refs/remotes/origin/main', self.base)
        environment = patch.dict(os.environ, UMPIRE_CLEANUP_CLONE_TOKEN=token_hex(20))
        environment.start()
        self.addCleanup(environment.stop)
        self.guard = {'run': 'fixture', 'resource': cleanup.clone_claim(self.repo / '.git'),
                      'state': 'active', 'token': os.getenv('UMPIRE_CLEANUP_CLONE_TOKEN'),
                      'expires_at': (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()}

    def git(self, *args, cwd=None):
        env = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
        return subprocess.check_output(
            ['git', '-c', f'core.hooksPath={os.devnull}', *args], cwd=cwd or self.repo,
            env={**env, 'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1'},
            stderr=subprocess.DEVNULL, text=True, timeout=10,
        ).strip()

    def bun(self, action, *options):
        helper = Path.cwd() / 'scripts' / 'worktree_cleanup.mjs'
        for executable in ('git', 'bun'):
            if not (self.root / executable).exists():
                (self.root / executable).symlink_to(shutil.which(executable))
        env = {'HOME': str(self.root), 'PATH': str(self.root),
               'UMPIRE_CLEANUP_CLONE_TOKEN': self.guard['token']}
        return json.loads(subprocess.check_output(
            ['bun', '--no-env-file', helper, action, '--root', self.repo, *options],
            cwd=self.root, env=env, timeout=30,
        ))

    def start(self, workflow='intake', enabled=True, disposable=(), branch='fixture/delivery', target='main', run='fixture'):
        result = cleanup.run(Namespace(
            action='start', root=str(self.repo), run=run, path=str(self.path),
            branch=branch, repo='example/cleanup', remote='origin',
            base=self.base, target_branch=target, workflow=workflow, cleanup_on_complete=enabled,
            disposable_ignored=disposable,
        ))
        self.assertEqual(result['cleanupOnComplete'], enabled)
        return result

    def test_resume_keeps_exact_checkout_and_original_base_after_target_moves(self):
        created = self.start(enabled=False)
        self.assertFalse(created['resumed'])
        self.git('commit', '--allow-empty', '-m', 'new target')
        self.git('update-ref', 'refs/remotes/origin/main', self.git('rev-parse', 'HEAD'))
        self.assertEqual(self.start(enabled=False), {**created, 'resumed': True})
        with self.assertRaisesRegex(cleanup.ProofError, 'run_already_has_worktree'):
            self.start(enabled=True)
        self.git('switch', '--detach', cwd=self.path)
        with self.assertRaisesRegex(cleanup.ProofError, 'git_read_failed'):
            self.start(enabled=False)

    def test_start_uses_only_the_selected_target(self):
        self.git('update-ref', 'refs/remotes/origin/release/trunk', self.base)
        self.git('update-ref', '-d', 'refs/remotes/origin/main')
        self.start(target='release/trunk')
        self.assertEqual(self.base, self.git('rev-parse', 'HEAD', cwd=self.path))

    def test_ticket_name_for_new_worktree(self):
        options = {'action': 'name', 'type': 'feat', 'description': 'Implement / Dashboard!'}
        for ticket, prefix in (
            ('gh-41', 'gh-41'),
            ('UMP_2-123', 'ump_2-123'),
            ('7C4A2BF1-56B7-42D0-88C1-7A5D114925E7', 'u-7c4a2bf1'),
        ):
            with self.subTest(ticket=ticket):
                name = f'{prefix}-feat-implement-dashboard'
                self.assertEqual(cleanup.run(Namespace(ticket=ticket, **options)),
                                 {'branch': name, 'directory': name})
                self.assertEqual(self.git('check-ref-format', '--branch', name), name)

        name = cleanup.run(Namespace(ticket='gh-41', **options))
        self.path = self.root / name['directory']
        self.start(branch=name['branch'])
        self.assertEqual(self.git('branch', '--show-current', cwd=self.path), name['directory'])
        with patch.object(cleanup, 'claims_snapshot', return_value={'claims': []}):
            self.assertEqual(self.close()['branch'], f"refs/heads/{name['branch']}")

        with self.assertRaisesRegex(cleanup.ProofError, 'invalid_ticket_key'):
            cleanup.run(Namespace(ticket='../bad-41', **options))
        with self.assertRaisesRegex(cleanup.ProofError, 'empty_short_description'):
            cleanup.run(Namespace(action='name', ticket='gh-41', type='feat', description='!!!'))
        with self.assertRaisesRegex(cleanup.ProofError, 'worktree_name_too_long'):
            cleanup.run(Namespace(action='name', ticket='gh-41', type='feat', description='a' * 190))

    def close(self, **options):
        args = dict(action='cleanup', root=str(self.repo), run='fixture', path=[], apply=False,
                    dry_run=False, complete=True, quiescent=True, accepted=None, operator_run=None)
        return cleanup.run(Namespace(**{**args, **options}))

    def write_ignored(self, directory):
        target = self.path / directory
        target.mkdir()
        (target / 'data').write_text('fixture data')

    @patch.object(cleanup, 'claims_snapshot')
    def test_intake_preview_removal_and_retry_keep_branch(self, claims):
        released = {'run': 'fixture', 'resource': 'intake', 'state': 'released'}
        claims.side_effect = [{'claims': [released]}, {'claims': [released, self.guard]}]
        self.start(disposable=['generated'])
        self.write_ignored('generated')
        records = self.repo / '.git' / 'umpire-worktrees'
        before = self.git('worktree', 'list', '--porcelain')
        self.assertEqual(self.close(quiescent=False)['reasons'], ['completion_and_quiescence_required'])
        self.assertEqual(self.close()['status'], 'eligible')
        self.assertEqual(self.git('worktree', 'list', '--porcelain'), before)
        self.assertEqual({entry.name for entry in records.iterdir()}, {'fixture.json', 'lock'})
        self.assertEqual(self.close(apply=True)['status'], 'removed')
        self.assertFalse(self.path.exists())
        self.assertNotIn(str(self.path), self.git('worktree', 'list', '--porcelain'))
        self.assertEqual(self.git('rev-parse', 'fixture/delivery'), self.base)
        self.assertEqual(self.close(apply=True)['status'], 'already_absent')
        self.assertEqual(claims.call_count, 2)

    @patch.object(cleanup, 'claims_snapshot')
    def test_unknown_ignored_changes_and_git_lock_protect_worktree(self, claims):
        self.start()
        self.write_ignored('evidence')
        (self.path / 'untracked').write_text('local work')
        result = self.close(apply=True)
        self.assertEqual(result['reasons'], ['ignored_files', 'worktree_has_changes'])
        self.assertEqual(result['retainedIgnored'], ['evidence/'])
        self.git('worktree', 'lock', str(self.path))
        self.assertIn('locked_missing_bare_or_detached', self.close(apply=True)['reasons'])
        self.assertTrue(self.path.is_dir())
        claims.assert_not_called()

    def test_distinct_tasks_with_the_same_short_name_cannot_share_a_checkout(self):
        names = [cleanup.run(Namespace(action='name', ticket='abcd1234-0000-4000-8000-' + suffix,
                                       type='fix', description='Imports'))
                 for suffix in ('000000000001', '000000000002')]
        self.assertEqual(names[0], names[1])
        self.path = self.root / names[0]['directory']
        self.start(branch=names[0]['branch'])
        with self.assertRaisesRegex(cleanup.ProofError, 'worktree_path_in_use'):
            self.start(branch=names[1]['branch'], run='different')
        self.assertTrue(self.start(branch=names[0]['branch'])['resumed'])

    def test_tracked_files_hidden_from_git_status_block_removal(self):
        self.start(workflow='delivery')
        args = Namespace(action='check', root=str(self.repo), path=str(self.path), run='fixture')
        self.assertTrue(cleanup.run(args)['clean'])
        self.git('update-index', '--assume-unchanged', '.gitignore', cwd=self.path)
        with (self.path / '.gitignore').open('a') as stream:
            stream.write('# local change\n')
        self.assertEqual(self.git('status', '--porcelain', cwd=self.path), '')
        self.assertFalse(cleanup.run(args)['clean'])
        self.assertEqual(self.close(apply=True)['reasons'], ['tracked_file_inspection_incomplete'])
        self.assertTrue(self.path.is_dir())

    def test_nested_checkout_under_disposable_output_blocks_removal(self):
        self.start(disposable=['generated'])
        self.write_ignored('generated')
        child = self.path / 'generated' / 'another checkout'
        self.git('worktree', 'add', '-b', 'another-checkout', str(child), self.base)
        self.assertEqual(self.close(apply=True)['reasons'], ['nested_worktree'])
        self.assertTrue(child.is_dir())

    @patch.object(cleanup, 'claims_snapshot')
    def test_nested_repository_or_mount_keeps_disposable_output(self, claims):
        claims.return_value = {'claims': [{'run': 'fixture', 'resource': 'intake', 'state': 'released'},
                                          self.guard]}
        self.start(disposable=['generated'])
        self.write_ignored('generated')
        generated = self.path / 'generated'
        with patch.object(os.path, 'ismount', side_effect=lambda path: Path(path) == generated):
            self.assertEqual(self.close(apply=True)['reasons'], ['mounted_worktree_path'])
        self.git('init', '-b', 'main', cwd=generated)
        (generated / '.git').rename(generated / '.GIT')
        self.assertEqual(self.close(apply=True)['reasons'], ['nested_git_checkout'])
        self.assertTrue(generated.is_dir())

    @patch.object(cleanup, 'claims_snapshot')
    def test_expired_lease_and_changed_intake_head_keep_worktree(self, claims):
        expired = {'run': 'fixture', 'resource': 'intake', 'state': 'active', 'expired': True}
        claims.return_value = {'claims': [expired, self.guard]}
        self.start()
        self.assertEqual(self.close(apply=True)['reasons'], ['active_or_expired_claim'])
        self.git('commit', '--allow-empty', '-m', 'unpublished', cwd=self.path)
        self.assertEqual(self.close(apply=True)['reasons'], ['intake_head_changed'])
        self.assertTrue(self.path.is_dir())
        claims.assert_called_once()

    @patch.object(cleanup, 'claims_snapshot', return_value={
        'claims': [{'run': 'fixture', 'resource': 'intake', 'state': 'released'}],
    })
    def test_apply_requires_the_worktrees_live_clone_claim(self, _claims):
        self.start()
        self.assertEqual(self.close(apply=True)['reasons'], ['live_clone_claim_required'])
        self.assertTrue(self.path.is_dir())

    def test_legacy_and_opt_out_worktrees_are_ineligible(self):
        legacy = self.root / 'legacy'
        self.git('worktree', 'add', '-b', 'legacy', str(legacy), self.base)
        display = self.close(run=None, dry_run=True, complete=False, quiescent=False)
        self.assertEqual(display['worktrees'][0]['reasons'], ['no_creation_record'])
        self.assertEqual(self.bun('cleanup', '--dry-run'), display)
        self.assertFalse((self.repo / '.git' / 'umpire-worktrees').exists())
        self.start(enabled=False)
        blocked = self.close(apply=True)
        self.assertEqual(blocked['reasons'], ['cleanup_not_enabled'])
        self.assertEqual(self.bun('cleanup', '--run', 'fixture', '--complete', '--quiescent', '--apply'), blocked)
        self.assertTrue(legacy.is_dir())
        self.assertTrue(self.path.is_dir())

    def test_bun_respects_python_lock_and_enrollment_before_removal(self):
        import fcntl

        created = self.start()
        args = ['start', '--run', 'fixture', '--path', self.path, '--branch', 'fixture/delivery',
                '--repo', 'example/cleanup', '--remote', 'origin', '--base', self.base,
                '--workflow', 'intake', '--cleanup-on-complete']
        with (self.repo / '.git' / 'umpire-worktrees' / 'lock').open('r+') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.assertEqual(self.bun(*args)['reasons'], ['worktree_operation_in_progress'])
        self.assertEqual(self.bun(*args), {**created, 'resumed': True})

        def claim(resource, state, token):
            row = {'version': 1, 'run': 'fixture', 'resource': resource, 'state': state,
                   'project': 'fixture', 'scope': [], 'updated_at': datetime.now(timezone.utc).isoformat(),
                   'expires_at': self.guard['expires_at']}
            blob = {'__typename': 'Blob', 'text': json.dumps(row), 'isBinary': False, 'isTruncated': False}
            target = {'__typename': 'Commit', 'oid': token,
                      'tree': {'entries': [{'name': 'claim.json', 'object': blob}]}}
            return {'name': resource, 'target': target}

        nodes = [claim('intake', 'released', token_hex(20)),
                 claim(self.guard['resource'], 'active', self.guard['token'])]
        (self.root / 'claims.json').write_text(json.dumps(nodes))
        gh = self.root / 'gh'
        gh.write_text("""#!/usr/bin/env bun
const notes = process.argv.includes("prefix=refs/notes/umpire/claims/");
const nodes = notes ? await Bun.file("claims.json").json() : [];
const refs = {nodes, totalCount: nodes.length, pageInfo: {hasNextPage: false}};
console.log(JSON.stringify({data: {repository: {nameWithOwner: "example/cleanup", refs}}}));
""")
        gh.chmod(0o700)
        result = self.bun('cleanup', '--run', 'fixture', '--complete', '--quiescent', '--apply')
        self.assertEqual(result['status'], 'removed', result)
        self.assertFalse(self.path.exists())
        self.assertEqual(self.git('rev-parse', 'fixture/delivery'), self.base)

    def test_delivery_requires_merged_main_with_exact_head_and_tree(self):
        self.start(workflow='delivery')
        self.assertEqual(self.close(apply=True)['reasons'], ['accepted_delivery_packet_required'])
        (self.path / 'change').write_text('accepted')
        self.git('add', 'change', cwd=self.path)
        self.git('commit', '-m', 'accepted', cwd=self.path)
        head = self.git('rev-parse', 'HEAD', cwd=self.path)
        tree = self.git('rev-parse', 'HEAD^{tree}', cwd=self.path)
        self.git('merge', '--squash', 'fixture/delivery')
        self.git('commit', '-m', 'delivered')
        merge = self.git('rev-parse', 'HEAD')
        self.assertNotEqual(head, merge)
        self.git('update-ref', 'refs/remotes/origin/main', merge)
        packet = self.root / 'accepted.json'
        packet.write_text(json.dumps({
            'schemaVersion': 1, 'repo': 'example/cleanup', 'prNumber': 42, 'baseBranch': 'main',
            'acceptedHead': head, 'acceptedBase': self.base, 'acceptedTree': tree,
        }))
        claim = 'delivery-' + hashlib.sha256(b'fixture/delivery').hexdigest()
        observed = {
            'number': 42, 'url': 'https://github.com/example/cleanup/pull/42',
            'state': 'OPEN', 'headRefOid': head, 'headRefName': 'fixture/delivery',
            'baseRefName': 'main', 'mergeCommit': {'oid': merge},
            'mergedAt': '2026-11-24T12:00:00Z', 'isCrossRepository': False,
        }
        with patch.object(cleanup, '_run_gh') as gh, patch.object(cleanup, 'claims_snapshot', return_value={
            'claims': [{'run': 'receiver', 'resource': claim, 'state': 'released'},
                       {**self.guard, 'run': 'receiver'}],
        }):
            gh.return_value = (json.dumps(observed).encode(), 0)
            self.assertEqual(self.close(apply=True, accepted=str(packet))['reasons'], ['not_merged_to_main'])
            observed['state'] = 'MERGED'
            gh.return_value = (json.dumps(observed).encode(), 0)
            self.assertEqual(self.close(apply=True, accepted=str(packet))['reasons'], ['live_clone_claim_required'])
            self.assertEqual(self.close(apply=True, accepted=str(packet), operator_run='receiver')['status'],
                             'removed')
        self.assertEqual(self.git('rev-parse', 'fixture/delivery'), head)


if __name__ == '__main__':
    scenarios = {
        'delivery': (unittest.defaultTestLoader.loadTestsFromTestCase(WorktreeCleanupTest),
                     'worktree cleanup verified'),
        'legacy': (unittest.TestSuite([WorktreeCleanupTest('test_legacy_and_opt_out_worktrees_are_ineligible')]),
                   'legacy worktrees retained'),
    }
    suite, observation = scenarios[sys.argv[1]]
    count = suite.countTestCases()
    result = unittest.TextTestRunner().run(suite)
    passed = (result.testsRun == count > 0 and result.wasSuccessful()
              and not result.skipped and not result.expectedFailures)
    print(json.dumps({'actual': observation if passed else 'cleanup check failed'}))
