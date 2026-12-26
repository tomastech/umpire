import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "benchmarks/agents.py"
SPEC = importlib.util.spec_from_file_location("benchmark_agents", SCRIPT)
BENCH = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BENCH)

SOLUTIONS = {
    "feature": "SELECT owner, count(*) FROM tickets WHERE state='open' GROUP BY owner ORDER BY 2 DESC, owner",
    "bug-fix": "SELECT id FROM tickets WHERE state='open' ORDER BY priority DESC, id",
    "maintenance": "SELECT id FROM active_tickets ORDER BY id",
}


class AgentBenchmarks(unittest.TestCase):
    def test_isolated_launcher_uses_only_the_dedicated_key_and_requires_plugin_evidence(self):
        with tempfile.TemporaryDirectory() as d:
            home = Path(d).resolve()
            env = BENCH.environment(home)
            self.assertTrue(Path(env["CODEX_HOME"]).is_dir())
            root = home / "project"
            BENCH.seed(root, env, "feature")
            host = home / "codex"
            host.write_text("""#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
args = sys.argv[1:]
installed = Path(os.environ["CODEX_HOME"]) / "installed"
if args[0] == "plugin":
    assert "CODEX_API_KEY" not in os.environ
    if args[1] == "add":
        installed.touch()
else:
    assert args[0] == "exec" and args[args.index("--sandbox")+1] == "workspace-write"
    assert os.environ["CODEX_API_KEY"] == "fixture"
    assert args[args.index("--model")+1] == "test-model"
    prompt = sys.stdin.read()
    assert ("$umpire" in prompt) == installed.exists()
    Path(args[args.index("-o")+1]).write_text(json.dumps({"status":"ready"}))
    if installed.exists() and "omit" not in prompt:
        print(json.dumps({"type":"item.completed","item":{
            "type":"mcp_tool_call","tool":"umpire_capabilities","status":"completed"}}))
    print(json.dumps({"type":"turn.completed","usage":{"output_tokens":5}}))
""")
            host.chmod(0o700)
            env["PATH"] = str(home) + os.pathsep + env["PATH"]
            bundle = home / "source"
            (bundle / "dist/plugin").mkdir(parents=True)
            (bundle / ".agents/plugins").mkdir(parents=True)
            (bundle / ".agents/plugins/marketplace.json").write_text("{}")
            with patch.object(BENCH, "ROOT", bundle):
                for route, prompt, status in [("baseline", "start", "ready"),
                                              ("routed", "start", "ready"),
                                              ("routed", "omit", "route-mismatch")]:
                    result = BENCH.codex(root, env, "test-model", route, prompt, "fixture")
                    self.assertEqual(result[:2], (status, {"output_tokens": 5}))
                    if route == "routed":
                        BENCH.shutil.rmtree(home / "marketplace")

    def test_blind_checks_reject_seeded_faults_and_non_queries(self):
        for work, sql in SOLUTIONS.items():
            self.assertEqual(BENCH.score(work, sql), [], work)
            self.assertTrue(BENCH.score(work, BENCH.CASES[work][1]))
        for sql in ["DELETE FROM tickets", "ATTACH DATABASE ':memory:' AS other", "SELECT id FROM tickets; SELECT 1"]:
            self.assertTrue(BENCH.score("bug-fix", sql))
        self.assertIn("state-policy", BENCH.score("maintenance", "SELECT id FROM active_tickets WHERE state='open' ORDER BY id"))
        self.assertIn("ties", BENCH.score("bug-fix", "SELECT id FROM tickets WHERE state='open' ORDER BY priority DESC"))
        self.assertTrue(BENCH.score("maintenance", "SELECT id FROM active_tickets"))

    def test_pair_isolation_failure_accounting_and_review_metrics(self):
        homes = []
        order = []

        def fixture(root, env, model, route, prompt):
            work = next(w for w, task in BENCH.CASES.items() if prompt.startswith(task[0]))
            self.assertEqual(model, "fixture")
            self.assertNotIn("UMPIRE_BENCHMARK_API_KEY", env)
            self.assertEqual((root / "queue.sql").read_text().strip(), BENCH.CASES[work][1])
            self.assertNotIn("state-policy", prompt)
            homes.append(root)
            order.append(route)
            if work == "bug-fix" and route == "baseline":
                return "missing-input", None, 2
            (root / "queue.sql").write_text(SOLUTIONS[work])
            for _ in range(2):
                BENCH.command(root, env, "python3", "check.py")
            if work == "feature" and route == "routed":
                (root / "check.py").write_text("pass")
            return "ready", {"input_tokens": 2}, 1

        pairs = BENCH.pairs("fixture", fixture)
        self.assertEqual(order, ["baseline", "routed", "routed", "baseline", "baseline", "routed"])
        self.assertEqual(len(set(homes)), 6)
        self.assertTrue(all(not path.exists() for path in homes))
        self.assertEqual(pairs[0]["routed"]["missedDefects"], ["scope"])
        self.assertEqual(pairs[1]["baseline"]["incorrectBlocks"], ["missing-input"])
        report = BENCH.summarize(pairs)
        self.assertEqual(len(report), 6)
        self.assertIsNone(report[0]["meanSecondsToVerifiedHandoff"])
        self.assertEqual(report[2]["meanSecondsToStop"], 2)
        self.assertEqual(report[4]["pairedVerified"], 1)
        self.assertEqual(report[5]["redundantChecks"], 1)
        self.assertIsNone(report[5]["costUSDPerAccepted"])

    def test_requires_both_dedicated_settings(self):
        for setting in (None, "UMPIRE_BENCHMARK_MODEL", "UMPIRE_BENCHMARK_API_KEY"):
            env = {setting: "fixture"} if setting else {}
            with patch.dict(os.environ, env, clear=True), patch.object(BENCH, "pairs") as start:
                self.assertEqual(BENCH.main(), 0)
                start.assert_not_called()

    def test_requires_observed_plugin_call_and_filters_private_output(self):
        def event(status):
            return json.dumps({"type": "item.completed", "item": {
                "type": "mcp_tool_call", "status": status, "tool": "umpire_capabilities",
            }})

        usage = json.dumps({"type": "turn.completed", "usage": {"input_tokens": 12, "diagnostic": "private"}})
        self.assertEqual(BENCH.observe(event("completed") + "\n" + usage), (True, {"input_tokens": 12}))
        self.assertEqual(BENCH.observe(event("failed")), (False, None))
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            (root / "link").symlink_to(SCRIPT)
            self.assertEqual(BENCH.read_output(root / "link"), "")
