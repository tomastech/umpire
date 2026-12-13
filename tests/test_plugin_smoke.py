import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from plugin_smoke import verify_bundle


class ArtifactVerificationTest(unittest.TestCase):
    def test_rejects_a_changed_file_at_the_same_version(self):
        with TemporaryDirectory() as directory:
            bundle = Path(directory) / 'bundle'
            installed = Path(directory) / 'installed'
            contents = b'expected skill'
            index = {
                'files': {'SKILL.md': hashlib.sha256(contents).hexdigest()},
                'referenceChecks': {'source': {'links': 1}, 'bundle': {'links': 1}},
                'sourceRevision': {'head': 'a' * 40, 'tree': 'b' * 40},
                'version': '0.11.1',
            }
            for root in (bundle, installed):
                root.mkdir()
                (root / 'build.json').write_text(json.dumps(index))
                (root / 'SKILL.md').write_bytes(contents)
            with patch('plugin_smoke.BUNDLE', bundle):
                receipt = verify_bundle(installed)
                self.assertEqual(index['sourceRevision'], receipt['sourceRevision'])
                self.assertEqual(index['version'], receipt['pluginVersion'])
                extra = installed / 'stale-hook'
                extra.write_text('older hook')
                with self.assertRaisesRegex(ValueError, 'inventory differs'):
                    verify_bundle(installed)
                extra.unlink()
                extra.symlink_to(bundle / 'SKILL.md')
                with self.assertRaisesRegex(ValueError, 'Unexpected link'):
                    verify_bundle(installed)
                extra.unlink()
                (installed / 'SKILL.md').write_bytes(b'older skill')
                with self.assertRaisesRegex(ValueError, 'Installed file differs'):
                    verify_bundle(installed)
