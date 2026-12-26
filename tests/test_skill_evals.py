from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "benchmarks"), *sys.path]):
    import skill_evals as ev


class SkillEvals(unittest.TestCase):
    def test_coverage_and_near_misses(self):
        cases = ev.catalog()
        self.assertGreaterEqual(ev.check(cases)["decisions"], len(cases))
        for c in cases:
            self.assertNotIn(c["source"], ev.prompt(c))
            answer = ev.expected(c)
            self.assertTrue(ev.grade(c, answer.replace("\n", "\r\n"))["passed"])
            for bad in ("", answer + "\nextra", answer + "\n" + answer):
                self.assertIn("format", ev.grade(c, bad)["failures"])

    def test_summary_preserves_disagreement_and_unmatched_arms(self):
        case = next(c for c in ev.catalog() if c["id"] == "q11")
        response = ev.expected(case)
        good = dict(ev.grade(case, response), route="routed")
        bad = dict(ev.grade(case, response.replace("16px", "12px", 1)), route="baseline")
        result = ev.summary([good, bad])["q11"]
        self.assertGreater(result["delta"], 0)
        self.assertEqual(result["baseline"]["misses"]["above-and-between-periods"]["count"], 1)
        self.assertNotIn("delta", ev.summary([good, bad, good])["q11"])

    def test_live_requires_explicit_scope_and_never_replaces_output(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(ev, "session") as session:
            out = Path(tmp) / "reports.json"
            args = ["run", "--chatgpt", "--model", "gpt-6-luna", "--effort", "low", "--output", str(out)]
            with self.assertRaises(ValueError):
                ev.main(args)
            out.write_text("existing")
            with self.assertRaises(FileExistsError):
                ev.main(args + ["--case", "q11"])
            session.assert_not_called()
            self.assertEqual(out.read_text(), "existing")

    def test_stale_skill_blocks_reference_case_before_any_usage(self):
        cases = ev.catalog()
        with tempfile.TemporaryDirectory() as tmp, patch.object(ev, "session") as session:
            root = Path(tmp)
            for case in cases:
                for base in (root, root / "dist/plugin"):
                    path = base / case["source"]
                    path.parent.mkdir(parents=True, exist_ok=True)
                    path.write_text("current")
            (root / "dist/plugin/skills/umpire/SKILL.md").write_text("stale")
            out = root / "report.json"
            with patch.object(ev, "ROOT", root), patch.object(ev, "catalog", return_value=cases):
                with self.assertRaisesRegex(RuntimeError, "Stale source"):
                    ev.main(["run", "--chatgpt", "--model", "fixture", "--effort", "low",
                             "--case", "q43", "--output", str(out)])
            session.assert_not_called()
            self.assertFalse(out.exists())
