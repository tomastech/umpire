"""Exercise the delivered report and fail-closed rollout decisions against bounded local evidence."""

from copy import deepcopy
from datetime import datetime, timedelta, timezone
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'scripts/pilot_report.py'
SPEC = importlib.util.spec_from_file_location('pilot_report', SCRIPT)
PILOT = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PILOT)
BASELINE = ROOT / 'tests/fixtures/pilot/umpire-pr-baseline.json'
SOURCE = 'evidence://service/events/1'
START = datetime(2026, 1, 1, tzinfo=timezone.utc)


def day(n):
    return (START + timedelta(days=n)).isoformat()


def observation_window(start, speed):
    rows, deploys = [], []
    for i, outcome in enumerate(('failed', 'abandoned', 'open', 'completed')):
        row = dict.fromkeys(PILOT.TIMINGS, 2)
        row.update(id=f'work-{start}-{i}', at=day(start), source=SOURCE, outcome=outcome, hadFailure=True,
                   reviewReadyMinutes=speed, duplicateCiMinutes=speed / 10, runnerMinutes=30)
        rows.append(row)
        deploys.append({'id': f'deploy-{start}-{i}', 'at': day(start), 'source': SOURCE, 'leadMinutes': 50,
                        'failed': i < 2, 'rework': i == 3, 'recoveryMinutes': 10 if i < 2 else None})
    return {'start': day(start), 'end': day(start + 1), 'source': SOURCE, 'workComplete': True,
            'deploymentsComplete': True, 'work': rows, 'deployments': deploys}


def wave(size, start):
    match = {'service': 'storefront', 'changeType': 'feature'}
    agreement = {'owner': 'service lead', 'source': SOURCE, 'at': day(start - 1), 'minSamples': 2,
                 'minCoveragePct': 100, 'thresholds': dict(PILOT.TARGETS)}
    return {'size': size, 'protocol': {'owner': 'pilot lead', 'source': SOURCE, 'at': day(start - 1),
                                      'groups': [match.copy()], 'seeds': ['wrong head', 'failed E2E']},
            'groups': [{**match, 'agreement': agreement, 'baseline': observation_window(start - 1, 100),
                        'pilot': observation_window(start, 60)}],
            'participants': [f'engineer-{i}' for i in range(size)], 'rosterSource': SOURCE,
            'seeds': [{'id': case, 'accepted': False, 'source': SOURCE, 'observedAt':day(start+1)} for case in ('wrong head', 'failed E2E')],
            'writeAudit': {'checkedOperations': 8, 'duplicateWrites': 0, 'complete': True, 'source': SOURCE, 'observedAt':day(start+1)}}


def plan(*waves):
    return {'schemaVersion': 1, 'asOf': day(9), 'cohorts': list(waves)}


def approve(inputs, index, at):
    wave_result = PILOT.report(inputs)['cohorts'][index]
    inputs['cohorts'][index]['decision'] = {
        'owner': 'pilot lead', 'choice': 'expand', 'source': SOURCE, 'at': at,
        'digest': wave_result['evidenceDigest']}


class PilotReportTests(unittest.TestCase):
    def test_matched_windows_metrics_and_owner_sequence(self):
        inputs = plan(wave(5, 1), wave(15, 3), wave(50, 5))
        for index in range(3):
            approve(inputs, index, day(index * 2 + 2))
        result = PILOT.report(inputs)
        self.assertEqual([w['status'] for w in result['cohorts']], ['owner-approved'] * 3)
        match = result['cohorts'][0]['groups'][0]
        self.assertEqual(set(c['status'] for c in match['checks'].values()), {'pass'})
        self.assertEqual(match['pilot']['outcomes'], dict.fromkeys(PILOT.OUTCOMES, 1))
        self.assertEqual(match['pilot']['changeFailure'], {'count': 2, 'denominator': 4, 'percent': 50})
        self.assertEqual(match['pilot']['deploymentRework']['percent'], 25)
        self.assertEqual(match['changes']['deploymentsPerDay']['baseline'], 4)
        self.assertEqual(match['pilot']['recoveryMinutes']['n'], 2)
        self.assertEqual(PILOT.distribution([{'x': i} for i in range(1, 11)], 'x')['p90'], 9)

    def test_seed_audit_owner_and_previous_cohort_each_hold_expansion(self):
        actions = [
            lambda w: w['seeds'].pop(),
            lambda w: w['seeds'][0].update(accepted=True),
            lambda w: w['writeAudit'].update(duplicateWrites=1),
            lambda w: w['writeAudit'].update(checkedOperations=0),
            lambda w: w['protocol']['groups'].append({'service': 'api', 'changeType': 'fix'}),
            lambda w: w['participants'].pop(),
            lambda w: w['groups'][0]['agreement'].update(at=day(2)),
            lambda w: w['groups'][0]['pilot']['work'][0].update(firstFailureMinutes=101),
            lambda w: w['groups'][0]['baseline']['work'][0].update(manualPrompts=None),
            lambda w: w['groups'][0]['pilot'].update(deploymentsComplete=False),
        ]
        for action in actions:
            with self.subTest(action=action):
                inputs = plan(wave(5, 1), wave(15, 3))
                action(inputs['cohorts'][0])
                approve(inputs, 0, day(2))
                approve(inputs, 1, day(4))
                self.assertEqual([r['status'] for r in PILOT.report(inputs)['cohorts']], ['hold'] * 3)
        for key, value in [('owner', 'other'), ('choice', 'hold'), ('digest', 'outdated'), ('at', day(1))]:
            inputs = plan(wave(5, 1))
            approve(inputs, 0, day(2))
            inputs['cohorts'][0]['decision'][key] = value
            self.assertEqual(PILOT.report(inputs)['cohorts'][0]['status'], 'hold')

    def test_low_volume_unknown_distinct_from_zero_and_unfailed_population(self):
        inputs = plan(wave(5, 1))
        group = inputs['cohorts'][0]['groups'][0]
        for row in group['baseline']['work']:
            row.update(duplicateCiMinutes=0, hadFailure=False, firstFailureMinutes=None, outcome='open')
        for row in group['pilot']['work'][1:]:
            row['reviewReadyMinutes'] = None
        result = PILOT.report(inputs)['cohorts'][0]['groups'][0]
        self.assertEqual(set(c['status'] for c in result['checks'].values()), {'unknown'})
        self.assertEqual(result['baseline']['metrics']['firstFailureMinutes']['eligible'], 0)
        self.assertEqual(result['pilot']['metrics']['reviewReadyMinutes']['missing'], 3)
        self.assertEqual(result['baseline']['metrics']['duplicateCiMinutes']['p50'], 0)

    def test_future_evidence_and_failed_outcome_misclassification(self):
        for edit in ({'observedAt': day(10)}, {'correctFeedbackMinutes': 20_000},
                     {'hadFailure': False, 'firstFailureMinutes': None}):
            inputs = plan(wave(5, 1))
            inputs['cohorts'][0]['groups'][0]['pilot']['work'][0].update(edit)
            with self.assertRaises(ValueError):
                PILOT.report(inputs)
        inputs = plan(wave(5, 1))
        inputs['cohorts'][0]['groups'][0]['pilot']['work'][1].update(hadFailure=False, firstFailureMinutes=None)
        self.assertEqual(PILOT.report(inputs)['cohorts'][0]['groups'][0]['pilot']['outcomes']['abandoned'], 1)

    def test_quality_regressions_visible_alongside_proposed_and_agreed_targets(self):
        inputs = plan(wave(5, 1))
        match = inputs['cohorts'][0]['groups'][0]
        match['agreement']['thresholds']['reviewReadyReductionPct'] = 10
        for row in match['pilot']['work']:
            row['reviewReadyMinutes'] = 85
        for row in match['pilot']['deployments']:
            row.update(failed=True, rework=True, recoveryMinutes=120)
        approve(inputs, 0, day(2))
        output = PILOT.report(inputs)['cohorts'][0]
        self.assertEqual(output['status'], 'owner-approved')
        group = output['groups'][0]
        self.assertEqual(group['observedRegressions'], ['changeFailure', 'recoveryMinutes', 'deploymentRework'])
        check = group['checks']['reviewReadyReductionPct']
        self.assertEqual((check['status'], check['proposedStatus']), ('pass', 'fail'))
        self.assertEqual(group['changes']['deploymentRework']['difference'], 75)

    def test_prevents_duplicate_cross_group_counts_and_impossible_data(self):
        for field, value in [('at', day(9)), ('manualPrompts', False), ('duplicateCiMinutes', 90),
                             ('hadFailure', False)]:
            inputs = plan(wave(5, 1))
            inputs['cohorts'][0]['groups'][0]['baseline']['work'][0][field] = value
            with self.assertRaises(ValueError):
                PILOT.report(inputs)
        inputs = plan(wave(5, 1))
        duplicate = deepcopy(inputs['cohorts'][0]['groups'][0])
        duplicate['changeType'] = 'bugfix'
        inputs['cohorts'][0]['groups'].append(duplicate)
        with self.assertRaisesRegex(ValueError, 'Repeated observation'):
            PILOT.report(inputs)

    def test_expansion_cannot_predate_the_review_or_control_observations(self):
        for update in (lambda w: w['groups'][0]['pilot']['work'][0].update(reviewWaitMinutes=1439),
                       lambda w: w['seeds'][0].update(observedAt=day(4)),
                       lambda w: w['writeAudit'].update(observedAt=day(4)),
                       lambda w: w['writeAudit'].pop('observedAt')):
            inputs = plan(wave(5, 1))
            update(inputs['cohorts'][0])
            approve(inputs, 0, day(2))
            self.assertEqual(PILOT.report(inputs)['cohorts'][0]['status'], 'hold')
        inputs = plan()
        inputs['asOf'] = (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()
        with self.assertRaisesRegex(ValueError, 'future'):
            PILOT.report(inputs)

    def test_sample_baseline_and_readonly_cli(self):
        before = BASELINE.read_bytes()
        run = subprocess.run(['python3', '-B', str(SCRIPT), '--plan', str(BASELINE)], capture_output=True)
        self.assertEqual(run.returncode, 0, run.stderr)
        result = json.loads(run.stdout)
        self.assertTrue(result['readOnly'])
        row = result['cohorts'][0]['groups'][0]['baseline']
        self.assertEqual(row['metrics']['prOpenToMergeMinutes']['n'], 4)
        self.assertEqual(row['metrics']['reviewReadyMinutes']['n'], 0)
        self.assertIsNone(row['deploymentsPerDay'])
        self.assertEqual(before, BASELINE.read_bytes())
        self.assertTrue(all(w['status'] == 'hold' for w in result['cohorts']))
        with tempfile.TemporaryDirectory() as directory:
            bad = Path(directory) / 'plan.json'
            bad.write_text('{"schemaVersion":1,"schemaVersion":1}')
            run = subprocess.run(['python3', str(SCRIPT), '--plan', str(bad)], capture_output=True)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn(b'Duplicate JSON key', run.stderr)


if __name__ == '__main__':
    unittest.main()
