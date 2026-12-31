from contextlib import redirect_stdout
import io
from pathlib import Path
import runpy
import unittest


timing = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'scripts' / 'time-codeql.py'))


class CodeQLTimingTest(unittest.TestCase):
    def test_require_successful_invocation_even_without_alerts(self):
        for entries in (None, [], [{}], [{'executionSuccessful': False}]):
            with self.assertRaises(ValueError):
                timing['findings']({'invocations': entries, 'results': []})
        self.assertEqual([], timing['findings']({'invocations': [{'executionSuccessful': True}], 'results': []}))

    def test_alert_identity_is_independent_of_runner_file_order(self):
        artifact = {'uri': 'source.ts', 'index': 1}
        result = {'ruleId': 'example', 'message': {'text': 'finding'},
                  'locations': [{'physicalLocation': {'artifactLocation': artifact}}]}
        before = timing['fingerprint'](result)
        artifact['index'] = 7
        self.assertEqual(before, timing['fingerprint'](result))
        artifact['uri'] = 'another.ts'
        self.assertNotEqual(before, timing['fingerprint'](result))

    def test_partition_and_comparison_require_the_complete_suite(self):
        queries = ['c', 'a', 'b']
        samples = {
            k: {'identity': 'same', 'queries': timing['query_group'](queries, k),
                'alerts': [] if k == 'odd' else ['finding'], 'seconds': seconds}
            for k, seconds in [('full', 15), ('even', 9), ('odd', 6)]
        }
        with redirect_stdout(io.StringIO()) as output:
            timing['compare'](samples)
        self.assertIn('parallel scans 9s', output.getvalue())
        for change in ({'identity': 'other'}, {'queries': []}, {'queries': ['a']}, {'alerts': ['extra']}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                timing['compare']({**samples, 'odd': {**samples['odd'], **change}})
        with self.assertRaises(ValueError):
            timing['query_group'](['a', 'a'], 'full')
