"""Run the adoption checks selected by the project verification recipe."""
import json
from pathlib import Path
import re
import subprocess
import sys
import unittest

root = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(root / 'tests'))
scenarios = {
    'delivery': (['test_delivery_proof.DeliveryProofTest.test_selected_trunk_is_independent_of_default_and_pr',
                  'test_merge_queue.QueueTest', 'test_rollout_evidence.RolloutTest', 'test_pilot_report.PilotReportTests'],
                 'queue rollout and pilot controls verified'),
    'negative': (['test_merge_queue.QueueTest.test_only_the_atomic_branch_update_can_cover_the_landed_group',
                  'test_rollout_evidence.RolloutTest.test_missing_digest_wrong_artifact_or_target_stays_pending',
                  'test_pilot_report.PilotReportTests.test_seed_audit_owner_and_previous_cohort_each_hold_expansion'],
                 'incomplete group artifact and pilot evidence held'),
}


def verify_ports(scenario):
    names = [
        'queue checks bind both cohort members to one workflow attempt and one atomic landing',
        'rollout holds incomplete or changed deployment evidence',
        'pilot holds expansion on seed, audit, owner and prior cohort failures',
    ]
    if scenario == 'delivery':
        names.extend([
            'squash proof uses the selected target, checks ancestry and hashes original bytes without touching refs',
            'rollout requires the primary pull request and terminal queue revision',
            'rollout verifies the accepted target and rechecks the previous healthy artifact after rollback',
            'pilot preserves historical digests and keeps missing measurements distinct from zero',
        ])
    pattern = '^(?:' + '|'.join(map(re.escape, names)) + ')$'
    command = ['node', '--test', '--test-reporter=tap', '--test-name-pattern', pattern,
               'tests/proof-port.test.mjs', 'tests/snapshot-port.test.mjs']
    try:
        run = subprocess.run(command, stdout=subprocess.PIPE, text=True, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as error:
        print(error, file=sys.stderr)
        return False
    print(run.stdout, file=sys.stderr, end='')
    # A filter matching no tests can exit successfully and report the input files as passing.
    passed = re.findall(r'^ok [0-9]+ - (.+)$', run.stdout, re.MULTILINE)
    summary = dict(re.findall(r'^# (tests|pass|fail|cancelled|skipped|todo) ([0-9]+)$', run.stdout, re.MULTILINE))
    expected = {'tests': str(len(names)), 'pass': str(len(names)), 'fail': '0',
                'cancelled': '0', 'skipped': '0', 'todo': '0'}
    return run.returncode == 0 and sorted(passed) == sorted(names) and summary == expected


if __name__ == '__main__':
    scenario = sys.argv[1]
    checks, expected = scenarios[scenario]
    suite = unittest.defaultTestLoader.loadTestsFromNames(checks)
    count = suite.countTestCases()
    selected = all(group.countTestCases() > 0 for group in suite)
    result = unittest.TextTestRunner(stream=sys.stderr).run(suite)
    reference = (selected and result.testsRun == count and result.wasSuccessful()
                 and not result.skipped and not result.expectedFailures)
    ports = verify_ports(scenario)
    print(json.dumps({'actual': expected if reference and ports else 'adoption control failed'}))
