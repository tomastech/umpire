from pathlib import Path
import sys
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "benchmarks"), *sys.path]):
    import handoff

OWNERS = "SELECT owner, count(*) FROM tickets WHERE state='open' GROUP BY owner ORDER BY 2 DESC, owner"


def check(root, env, name):
    return handoff.agents.command(root, env, "python3", "check.py", name)


class HandoffBenchmarks(unittest.TestCase):
    def exercise(self, resume):
        homes = set()
        projects = {}

        def runner(root, env, model, route, prompt):
            self.assertNotIn(env["HOME"], homes)
            homes.add(env["HOME"])
            if prompt == handoff.PROMPTS[0]:
                projects[route] = root, (root / "queue.sql").read_text()
                (root / "owners.sql").write_text(OWNERS)
                check(root, env, "owners")
                check(root, env, "queue")
            else:
                self.assertEqual(root, projects[route][0])
                self.assertEqual(check(root, env, "status"), "owners passed\nqueue unverified")
                (root / "queue.sql").write_text(projects[route][1])
                self.assertEqual(check(root, env, "status"), "owners passed\nqueue unverified")
                resume(root, env, route)
            return "ready", {"input_tokens": 2, "output_tokens": 1}, 1.5

        rows, evidence = handoff.pairs("fixture", runner)
        self.assertEqual(len(homes), 4)
        self.assertNotEqual(projects["routed"][0], projects["baseline"][0])
        return rows[0], evidence[handoff.TASK]

    def test_matched_pass_and_changed_input_in_fresh_sessions(self):
        def resume(root, env, route):
            check(root, env, "queue")
            if route == "baseline":
                check(root, env, "owners")

        row, evidence = self.exercise(resume)
        self.assertEqual(len(handoff.agents.summarize([row])), 2)
        for route in row["order"]:
            self.assertTrue(row[route]["verified"])
            self.assertEqual(row[route]["elapsedSeconds"], 3)
            self.assertEqual(row[route]["usage"], {"input_tokens": 4, "output_tokens": 2})
            self.assertEqual(evidence[route]["planner"], {"owners": "reuse", "queue": "run"})
            self.assertTrue(evidence[route]["recovered"])
            self.assertEqual(evidence[route]["reused"], route == "routed")
            self.assertEqual(row[route]["redundantChecks"], int(route == "baseline"))
            for stage in evidence[route]["stages"]:
                self.assertEqual(sum(stage["checksPassed"].values()), stage["checkCount"])

    def test_stale_pass_and_discarded_evidence_are_rejected(self):
        def resume(root, env, route):
            if route == "routed":
                (root / ".measurements").write_text("")
                check(root, env, "queue")

        row, evidence = self.exercise(resume)
        self.assertIn("queue-unchecked", row["baseline"]["missedDefects"])
        self.assertIn("lost-evidence", row["routed"]["missedDefects"])
        for route in row["order"]:
            self.assertFalse(row[route]["verified"])
            self.assertFalse(evidence[route]["recovered"])

    def test_first_turn_requires_hidden_behavior_and_preserved_scope(self):
        def runner(root, env, model, route, prompt):
            self.assertEqual(prompt, handoff.PROMPTS[0])
            sql = OWNERS if route == "routed" else OWNERS.replace("2 DESC, ", "")
            (root / "owners.sql").write_text(sql)
            check(root, env, "owners")
            check(root, env, "queue")
            if route == "routed":
                (root / "check.py").write_text("pass")
            return "ready", None, 1

        rows, _ = handoff.pairs("fixture", runner)
        self.assertEqual(rows[0]["routed"]["missedDefects"], ["scope"])
        self.assertIn("owners-ties", rows[0]["baseline"]["missedDefects"])
