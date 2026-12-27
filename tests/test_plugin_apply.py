import importlib.util
import json
from pathlib import Path
import unittest
from unittest.mock import call, patch


spec = importlib.util.spec_from_file_location(
    'plugin_candidate', Path(__file__).resolve().parents[1] / 'scripts/check-plugin-candidate.py')
candidate = importlib.util.module_from_spec(spec)
spec.loader.exec_module(candidate)


class PluginApplyTest(unittest.TestCase):
    def test_claude_apply_requires_the_local_build_catalog(self):
        entries = [{'name': 'umpire', 'installLocation': str(candidate.ROOT)}]
        with (patch.object(candidate.shutil, 'which', return_value='claude'),
              patch.object(candidate, 'run', return_value=json.dumps(entries)) as run):
            with self.assertRaisesRegex(SystemExit, 'register the local build'):
                candidate.require_local_marketplace('claude')
            entries[0]['installLocation'] = str(candidate.ROOT / 'dist')
            run.return_value = json.dumps(entries)
            candidate.require_local_marketplace('claude')

    def test_apply_stops_before_build_when_second_marketplace_points_elsewhere(self):
        codex = {'marketplaces': [{'name': 'umpire', 'root': str(candidate.ROOT)}]}
        claude = [{'name': 'umpire', 'installLocation': str(candidate.ROOT / 'other')}]
        with (patch.object(candidate.shutil, 'which', return_value='host-cli'),
              patch.object(candidate, 'run', side_effect=map(json.dumps, (codex, claude))) as run,
              patch.object(candidate.subprocess, 'run') as build):
            with self.assertRaisesRegex(SystemExit, 'claude: run from the checkout registered'):
                candidate.main(['--apply'])
        self.assertEqual(run.call_args_list, [
            call('codex', 'plugin', 'marketplace', 'list', '--json'),
            call('claude', 'plugin', 'marketplace', 'list', '--json'),
        ])
        build.assert_not_called()

    def test_prefers_local_checkout_over_git_snapshot_and_pins_installation(self):
        rows = [{'name': 'umpire', 'root': 'snapshot', 'marketplaceSource': {'sourceType': 'git'}},
                {'name': 'umpire', 'root': str(candidate.ROOT), 'marketplaceSource': {'sourceType': 'local'}}]
        expected = {'bundleDigest': 'expected'}
        with (patch.object(candidate.shutil, 'which', return_value='codex'),
              patch.object(candidate, 'run', side_effect=[json.dumps({'marketplaces': rows}), json.dumps(expected)]) as run):
            candidate.require_local_marketplace('codex')
            self.assertEqual(candidate.install('codex', expected), expected)
            self.assertEqual(run.call_args.args[-1], '--install-local')

    def test_legacy_and_conflicting_catalogs_stop_before_install(self):
        for entries, error in [([{'name': 'umpire-local'}], 'migrate'),
                               ([{'name': 'umpire', 'root': path} for path in ('one', 'two')], 'conflicting')]:
            with (patch.object(candidate.shutil, 'which', return_value='claude'),
                  patch.object(candidate, 'run', return_value=json.dumps(entries)),
                  self.assertRaisesRegex(SystemExit, error)):
                candidate.require_local_marketplace('claude')

    def test_claude_stale_cached_version_fails_even_with_current_folder(self):
        with (patch.object(candidate, 'claude_installation', return_value={'scope':'user','version':'0.1.0'}),
              patch.object(candidate, 'run') as run,
              self.assertRaisesRegex(SystemExit, 'cached version')):
            candidate.install('claude', {'pluginVersion':'0.2.0'})
        run.assert_called_once_with('claude','plugin','update',candidate.PLUGIN,'--scope','user','--json')

    def test_apply_builds_once_and_shares_the_expected_bundle(self):
        expected = {'bundleDigest': 'build-digest', 'pluginVersion': '1.0.0'}
        with (patch.object(candidate, 'require_local_marketplace') as marketplace,
              patch.object(candidate, 'claude_installation'),
              patch.object(candidate.subprocess, 'run') as build,
              patch.object(candidate, 'read_bundle', return_value=expected) as bundle,
              patch.object(candidate, 'install', return_value=expected) as install,
              patch('builtins.print')):
            candidate.main(['--apply'])
        self.assertEqual(marketplace.call_args_list, [call('codex'), call('claude')])
        build.assert_called_once_with(['bun', 'run', 'build'], cwd=candidate.ROOT, check=True)
        bundle.assert_called_once_with(candidate.BUNDLE)
        self.assertEqual(install.call_args_list, [call('codex', expected), call('claude', expected)])
