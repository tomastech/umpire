"""Run the adoption checks selected by the project verification recipe."""
import json
from pathlib import Path
import sys
import unittest

root = Path(__file__).resolve().parents[1]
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
checks, expected = scenarios[sys.argv[1]]
suite = unittest.defaultTestLoader.loadTestsFromNames(checks)
result = unittest.TextTestRunner(stream=sys.stderr).run(suite)
print(json.dumps({'actual': expected if result.wasSuccessful() else 'adoption control failed'}))
