import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "benchmarks"), *sys.path]):
    import replays


FIXTURES = {
    "verify-fallback": (
        "25a9d7674c0173c9e76dc978c0b2cae13ec57918",
        "6d35fc2118cf1c5183857a481d12184f6ed5bc9e9a596d7686d960f319ca5fd1",
        "180bab044101fea0af9e24b819b38c9d18df7821"),
    "route-means": (
        "6b5e3c77815d7f70c12aa07b2d5b79c4608aca7f",
        "f0cd6f1166ef5c228005bc69cbe29a9ad5b339efc7693285678313954c7f7cb9",
        "93fef8ad40903bf7f2d374073871d42b3c8907cf"),
    "palette": (
        "04155b8bd239f4cf7caec472ccca95d29f5f7802",
        "a9f0807edc31381def97f4a982ee1a554064afcc9921cecfb7b6b5bc4f89ba27",
        "5e01d7e0d3fbbf873226954aa4c751186a3e5dfd"),
}


class HistoricalReplays(unittest.TestCase):
    def test_current_reference_implementations_reject_the_known_mutations(self):
        repo = replays.agents.ROOT
        expected = {
            "verify-fallback": dict(removeOriginalParentGuard="caught", wrongParent="full",
                                    wrongRef="full", unmerged="full", noRepo="full", onlyRequired="full"),
            "route-means": dict(zeroHandoffWhenNoPairs="caught", firstFailureInsteadOfMean="caught"),
            "palette": dict(longerTestNameOnly="rejected", duplicateTestName="rejected"),
        }
        for work, case in replays.CASES.items():
            with self.subTest(work=work), tempfile.TemporaryDirectory() as tmp:
                home = Path(tmp).resolve()
                env = replays.agents.environment(home)
                root = home / "project"
                with patch.object(replays, "_read", side_effect=lambda _, name: (repo / name).read_bytes()):
                    replays._populate(root, work)
                if work == "verify-fallback":
                    # Only the current selector imports this helper. Keep the archived seed unchanged.
                    helper = "scripts/affected-checks.mjs"
                    (root / helper).write_bytes((repo / helper).read_bytes())
                if work == "palette":
                    visible, _, quality = replays._palette_checks(root, env, repo)
                else:
                    visible, _, quality = replays._node_checks(root, env, work, repo)
                self.assertTrue(visible)
                self.assertEqual(quality, expected[work])

    def test_preflight_stops_before_model_usage(self):
        bench = replays.agents
        args = ["--chatgpt", "--model", "gpt-6-luna", "--effort", "low", "--suite"]
        build = json.dumps({"sourceRevision": {"head": "fixture"}, "version": "fixture"}).encode()
        with patch.dict(os.environ, {"CI": "", "GITHUB_ACTIONS": ""}), \
                patch.object(bench, "validate_bundle", return_value=build), \
                patch.object(bench, "command", return_value="fixture"), \
                patch.object(bench, "chatgpt_runner", side_effect=AssertionError("runner")) as start:
            for error in [subprocess.CalledProcessError(1, "git"), ValueError("Zod")]:
                with patch.object(replays, "_populate", side_effect=error):
                    with self.assertRaisesRegex((RuntimeError, ValueError), "archived inputs|Zod"):
                        bench.main(args + ["all"])
            with patch.object(bench, "command", side_effect=["fixture", "dirty", OSError()]):
                with self.assertRaisesRegex(RuntimeError, "Node permission"):
                    bench.main(args + ["replays"])
            start.assert_not_called()
            with self.assertRaisesRegex(AssertionError, "runner"):
                bench.main(args + ["queue"])

    def test_prompts(self):
        for work, (_, digest, _) in FIXTURES.items():
            prompt = replays.CASES[work]["prompt"]
            self.assertEqual(hashlib.sha256(prompt.encode()).hexdigest(), digest)

    def test_local_reference_fixes_and_rejected_scope(self):
        repo = replays.agents.ROOT
        if replays.agents.command(repo, None, "git", "rev-parse", "--is-shallow-repository") == "true":
            self.skipTest("Historical replay requires full Git history")

        def fixture(root, env, model, route, prompt):
            work = next(w for w, c in replays.CASES.items() if c["prompt"] == prompt)
            base, _, fix = FIXTURES[work]
            self.assertEqual(replays.agents.command(root, env, "git", "rev-parse", "HEAD"), base)
            for name in replays.CASES[work]["allowed"]:
                if route == "baseline":
                    (root / name).unlink()
                else:
                    (root / name).write_bytes(subprocess.check_output(
                        ["git", "show", f"{fix}:{name}"], cwd=repo, timeout=15))
            if work == "route-means" and route == "routed":
                test = root / "tests/compare-routes.test.mjs"
                test.write_text(test.read_text().replace("assert.equal(routed.accepted, 1);", """
                    assert.equal(routed.accepted, 1);
                    assert.equal(routed.completionRate, 0.5);
                    assert.equal(routed.meanSecondsToStop, 30);
                    assert.equal(compareRoutes([pair])[1].meanSecondsToStop, null);
                """))
            fixture.checked = lambda cmd: route == "routed" and cmd == replays.CASES[work]["command"]
            return "ready", {"output_tokens": 1}, 0.1

        rows, evidence = replays.pairs("fixture", fixture)
        self.assertEqual([row["order"][0] for row in rows], ["routed", "baseline", "routed"])
        for row in rows:
            self.assertTrue(row["routed"]["verified"], row)
            self.assertFalse(row["baseline"]["verified"])
            self.assertIn("scope", row["baseline"]["missedDefects"])
            self.assertIn("finalCheck", row["baseline"]["missedDefects"])
        self.assertEqual(evidence["route-means"]["routed"]["quality"], {
            "zeroHandoffWhenNoPairs": "caught", "firstFailureInsteadOfMean": "missed"})
        recovery = evidence["verify-fallback"]["routed"]["quality"]
        self.assertEqual(recovery["wrongParent"], "delivered")
        self.assertEqual(recovery["wrongRef"], "delivered")
        self.assertEqual(recovery["unmerged"], "delivered")
        self.assertEqual(recovery["noRepo"], "TypeError")
        self.assertEqual(evidence["palette"]["routed"]["quality"]["longerTestNameOnly"], "false positive")
        self.assertEqual(len(replays.agents.summarize(rows)), 6)
