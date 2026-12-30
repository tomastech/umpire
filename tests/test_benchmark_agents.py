import contextlib
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "benchmarks/agents.py"
SPEC = importlib.util.spec_from_file_location("benchmark_agents", SCRIPT)
BENCH = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BENCH)
FEATURE_SPEC = importlib.util.spec_from_file_location("benchmark_features", SCRIPT.with_name("features.py"))
FEATURES = importlib.util.module_from_spec(FEATURE_SPEC)
with patch.dict(sys.modules, {"agents": BENCH}):
    FEATURE_SPEC.loader.exec_module(FEATURES)

SOLUTIONS = {
    "feature": "SELECT owner, count(*) FROM tickets WHERE state='open' GROUP BY owner ORDER BY 2 DESC, owner",
    "bug-fix": "SELECT id FROM tickets WHERE state='open' ORDER BY priority DESC, id",
    "maintenance": "SELECT id FROM active_tickets ORDER BY id",
}


def local_turn(root, key="task"):
    def event(kind, **fields):
        return dict(type="item.completed", item=dict(type=kind, **fields))

    def tool(name, args, data):
        return event("mcp_tool_call", server="umpire", tool=name, status="completed",
                     arguments=args, result={"structured_content": {"data": data}})

    project = dict(projectRoot=str(root))
    args = dict(**project, id=key)
    return [
        tool("umpire_capabilities", project, project),
        tool("umpire_show_task", args, dict(id=key, state="open")),
        event("command_execution", command=f"umpire track start {key} --in-place --root {root}",
              exit_code=0, aggregated_output=json.dumps(dict(**args, state="open", ready=True))),
        event("file_change", changes=[{"path": str(root / "queue.sql")}]),
    ]


class AgentBenchmarks(unittest.TestCase):
    def test_multi_turn_requires_task_and_card_before_source_and_again_at_close(self):
        root = Path("/fixture")
        access, card, start, edit = local_turn(root)
        _, second, resume, _ = local_turn(root, "independent")
        finish = dict(type="item.completed", item=dict(type="command_execution", exit_code=0,
                      command="umpire track finish task --in-place --root /fixture",
                      aggregated_output=json.dumps(dict(id="task", projectRoot=str(root), state="closed"))))
        done = json.loads(json.dumps(card))
        done["item"]["result"]["structured_content"]["data"]["state"] = "closed"
        failed = dict(card, item={**card["item"], "status": "failed"})
        trace = [access, card, start, edit, start, edit, finish, done, second, resume, edit]
        self.assertTrue(BENCH.implementation_trace(root, trace))
        self.assertFalse(BENCH.implementation_trace(root, trace[:7] + [{"type": "turn.completed"}] + trace[7:]))
        for index in (0, 1, 2, 7, 8, 9):
            self.assertFalse(BENCH.implementation_trace(root, trace[:index]+trace[index+1:]), index)
        for events in ([access, edit], [access, start, card, edit], [access, failed, start, edit],
                       [access, second, start, edit], [access, card, start, finish, edit, done],
                       [access, card, dict(edit, type="item.started"), start, edit]):
            self.assertFalse(BENCH.implementation_trace(root, events))
        self.assertFalse(BENCH.implementation_trace(Path("/wrong"), trace))

    def test_follow_up_cannot_borrow_the_first_task_or_a_printed_receipt(self):
        root = Path("/fixture")
        first = local_turn(root)
        _, second, start, edit = local_turn(root, "independent")
        followup = first + [{"type": "turn.completed"}, {"type": "turn.started"}]
        self.assertTrue(BENCH.implementation_trace(root, followup + first[2:]))
        self.assertTrue(BENCH.implementation_trace(root, followup + [second, start, edit]))
        for prefix in (first, followup):
            self.assertFalse(BENCH.implementation_trace(root, prefix + [second, edit]))
            self.assertFalse(BENCH.implementation_trace(root, prefix + [second, first[2], edit]))
        self.assertFalse(BENCH.implementation_trace(root, followup + [edit]))
        for command in ("cat receipt", "umpire track start task", "umpire track start independent; echo ok"):
            fake = dict(start, item={**start["item"], "command": command})
            self.assertFalse(BENCH.implementation_trace(root, followup + [second, fake, edit]))
        wrapped = dict(start, item={**start["item"], "command":
                       "/bin/zsh -lc 'bun /plugin/runtime/cli.js track start independent --root /fixture --in-place'"})
        self.assertTrue(BENCH.implementation_trace(root, followup + [second, wrapped, edit]))


    def test_bad_tokenizer_stops_before_login_or_inference(self):
        with patch.dict(os.environ, {"UMPIRE_BENCHMARK_TOKENIZER": "unknown", "CI": "", "GITHUB_ACTIONS": ""}):
            with self.assertRaisesRegex(ValueError, "tokenizer"):
                with BENCH.local_preflight(Path("/fixture"), {}, "routed"):
                    self.fail("Unexpected turn")

    def test_chatgpt_is_explicit_local_only_and_requires_chatgpt_login(self):
        opts = ["--chatgpt", "--model", "gpt-6-luna", "--effort", "low"]
        with contextlib.redirect_stderr(io.StringIO()), patch.dict(os.environ, {}, clear=True):
            for args in (["--chatgpt"], opts[1:], ["--suite", "handoff"]):
                with self.assertRaises(SystemExit):
                    BENCH.main(args)
            for name in ("CI", "GITHUB_ACTIONS"):
                with patch.dict(os.environ, {name: "true"}), self.assertRaises(SystemExit):
                    BENCH.main(opts)
        with tempfile.TemporaryDirectory() as d:
            home = Path(d).resolve()
            env = BENCH.environment(home)
            with patch.dict(os.environ, {"CODEX_HOME": str(home), "CI": "", "GITHUB_ACTIONS": ""}), \
                 patch.object(BENCH.shutil, "which", return_value="/tool"), \
                 patch.object(BENCH.subprocess, "run") as login:
                login.return_value = BENCH.subprocess.CompletedProcess([], 0, "", "Logged in using an API key")
                with self.assertRaisesRegex(RuntimeError, "codex login"):
                    BENCH.chatgpt_runner()(home, env, "fixture", "baseline", "task")
                self.assertFalse((home / "plugins").exists())

    def test_local_plugin_is_pinned_and_login_config_is_untouched(self):
        with tempfile.TemporaryDirectory() as d:
            home = Path(d).resolve()
            env = BENCH.environment(home)
            env.update(dict.fromkeys(("CODEX_API_KEY", "OPENAI_API_KEY"), "fixture"))
            profile = home / "profile"
            installed = profile / "plugins/cache/umpire/umpire/1.2.3/runtime/server.js"
            installed.parent.mkdir(parents=True)
            installed.write_text("installed")
            config = profile / "config.toml"
            config.write_text("untouched")
            catalog = home / ".agents/plugins/marketplace.json"
            catalog.parent.mkdir(parents=True)
            catalog.write_text(json.dumps({"name": "umpire", "plugins": [{"source": {}}]}))
            package = home / "dist/plugin"
            (package / "runtime").mkdir(parents=True)
            (package / "runtime/server.js").write_text("candidate")
            files = {"runtime/server.js": hashlib.sha256(b"candidate").hexdigest()}
            (package / "build.json").write_text(json.dumps(dict(version="1.2.3", hooks=False, files=files)))

            def discover(root, child, *args):
                self.assertFalse(any("KEY" in name for name in child))
                self.assertIn("plugins.umpire@umpire.enabled=false", args)
                self.assertEqual(child["CODEX_HOME"], str(profile))
                staged, = (profile / "plugins/cache").glob("umpire-bench-*/umpire/1.2.3/runtime/server.js")
                self.assertEqual(staged.read_text(), "candidate")
                return json.dumps([dict(name="umpire", enabled=True, transport=dict(args=[str(staged)]))])

            with patch.dict(os.environ, {"CODEX_HOME": str(profile), "CI": "", "GITHUB_ACTIONS": ""}), \
                 patch.object(BENCH, "ROOT", home), patch.object(BENCH.shutil, "which", return_value="/tool"), \
                 patch.object(BENCH, "command", discover), patch.object(BENCH.subprocess, "run") as login:
                login.return_value = BENCH.subprocess.CompletedProcess([], 0, "", "Logged in using ChatGPT")
                with BENCH.local_preflight(home, env, "routed"):
                    pass
                with self.assertRaisesRegex(RuntimeError, "expected benchmark plugin"):
                    with BENCH.local_preflight(home, env, "baseline"):
                        self.fail("An enabled plugin leaked into the control")
            self.assertEqual(installed.read_text(), "installed")
            self.assertEqual(config.read_text(), "untouched")
            self.assertEqual(list((profile / "plugins/cache").iterdir()), [profile / "plugins/cache/umpire"])

    def test_reference_usage_counts_unique_matching_lines_without_private_text(self):
        source = "skills/umpire/SKILL.md"
        common = "Shared fixture content that cannot identify a document"
        unique = "This exact line identifies one document only."
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            path = root / source
            path.parent.mkdir(parents=True)
            path.write_text(common + "\n" + unique)
            (path.parent / "references").mkdir()
            (path.parent / "references/other.md").write_text(common)
            def event(code):
                return dict(type="item.completed", item=dict(type="command_execution", exit_code=code,
                            command="cat private", aggregated_output=f"{common}\n{unique}\nprivate"))
            with patch.dict(os.environ, {"UMPIRE_BENCHMARK_TOKENIZER": ""}):
                usage = BENCH.reference_usage([event(0), event(1), event(0)], root)
            self.assertEqual(usage["sources"], {source: dict(reads=2, matchedBytes=len(unique)*2,
                                                           repeatedBytes=len(unique), estimatedTokens=None)})
            self.assertNotIn("private", json.dumps(usage))
            self.assertEqual(usage["additionalSources"], [])

    def test_local_proof_checks_fresh_threads_project_and_final_command(self):
        root = Path("/fixture")
        proofs = []
        runner = BENCH.chatgpt_runner(proof=proofs.append)
        data = dict(projectRoot=str(root), workflows=[], writesEnabled=False, tracker="local")
        capability = dict(type="mcp_tool_call", server="umpire", tool="umpire_capabilities",
                          status="completed", arguments={"accessOnly": True},
                          result={"structured_content": {"data": data}})
        check = dict(type="command_execution", command="/bin/zsh -lc 'python3 check.py'", exit_code=0)

        def execute(cwd, env, model, prompt, args):
            self.assertEqual(args[args.index("--effort") + 1], "low")
            self.assertIn("--ignore-user-config", args)
            self.assertIn('forced_login_method="chatgpt"', args)
            self.assertTrue(any("accessOnly: true" in arg for arg in args))
            return "ready", [
                {"type": "thread.started", "thread_id": prompt},
                {"type": "item.completed", "item": capability},
                *local_turn(root)[1:3],
                {"type": "item.completed", "item": {**check, "exit_code": 1}},
                {"type": "item.completed", "item": {**check, "exit_code": 1}},
                {"type": "item.completed", "item": {"type": "file_change"}},
                {"type": "item.completed", "item": check},
                *([{"type": "item.completed", "item": {"type": "file_change"}}] if prompt == "later" else []),
                {"type": "turn.completed", "usage": {"input_tokens": 2, "output_tokens": 3}},
            ], 1

        def preflight(*args):
            return contextlib.nullcontext(({}, [], "digest"))

        with patch.object(BENCH, "local_preflight", preflight), patch.object(BENCH, "execute", execute):
            for prompt, status in [("private", "ready"), ("private", "route-mismatch"), ("later", "ready")]:
                self.assertEqual(runner(root, {}, "fixture", "routed", prompt)[0], status)
                self.assertEqual(runner.checked("python3 check.py"), prompt != "later")
                self.assertEqual(runner.checks("python3 check.py"), dict(attempts=3, failures=2,
                    retriesAfterObservedEdit=1, finalCheck=prompt != "later"))
            for i, (text, expected) in enumerate([
                ("/bin/zsh -lc 'lean-ctx -c \"python3 check.py\"'", True),
                ("python3 check.py; true", False),
                ("echo 'not checking; python3 check.py'", False),
                ("python3 check.py && touch edited", False),
            ]):
                check["command"] = text
                runner(root, {}, "fixture", "routed", f"command-{i}")
                self.assertEqual(runner.checked("python3 check.py"), expected)
            data["projectRoot"] = "/wrong"
            check["command"] = "/bin/zsh -lc 'echo python3 check.py'"
            self.assertEqual(runner(root, {}, "fixture", "routed", "wrong")[0], "route-mismatch")
            self.assertFalse(runner.checked("python3 check.py"))
        self.assertNotIn("private", json.dumps(proofs))
        self.assertNotIn(str(root), json.dumps(proofs))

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
        for event in json.loads(os.environ["FIXTURE_TRACE"]):
            print(json.dumps(event))
    print(json.dumps({"type":"turn.completed","usage":{"output_tokens":5}}))
""")
            host.chmod(0o700)
            env["PATH"] = str(home) + os.pathsep + env["PATH"]
            env["FIXTURE_TRACE"] = json.dumps(local_turn(root))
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
class FeatureBenchmarks(unittest.TestCase):
    def test_only_complete_matched_probes_contribute_timings(self):
        row = dict(case="reader", round=1, correct=True, arm="A", model="fixture",
                   base="abc", prompt="same", fault="seeded", recovery="clean", selectionSeconds=10)
        pair = [row, dict(row, arm="B", selectionSeconds=5)]
        miss = [dict(r, round=2, correct=r["arm"] == "A", selectionSeconds=1) for r in pair]
        report = FEATURES.compare(pair + miss)
        self.assertEqual(report["pairedChecks"], 1)
        self.assertEqual(report["medians"]["selectionSeconds"]["reductionPct"], 50)
        self.assertEqual(report["failures"], [("B", "reader", 2)])
        for change in (dict(recovery="different"), dict(prompt="other"), dict(driver="changed"),
                       dict(fault=None), dict(arm="A")):
            with self.assertRaises(ValueError):
                FEATURES.compare([row, dict(pair[1], **change)])
        with self.assertRaises(ValueError):
            FEATURES.compare(pair + pair)

    def test_planner_needs_the_requested_project_report_and_revision(self):
        args = dict(componentDirectory="/project", taskQuery="report", comparisonBase="head", environment="chromium")
        data = dict(featureCheck=dict(decision="candidate", recipe=dict(id="reader-details")))
        call = dict(type="mcp_tool_call", server="umpire", tool="umpire_plan_work", status="completed",
                    arguments=args, result={"structured_content": {"data": data}})
        def observe(item):
            return FEATURES.planner(item, Path("/project"), "report", "head")
        self.assertEqual(observe(call), "reader-details")
        self.assertIsNone(observe(dict(call, server="other")))
        for key in ("comparisonBase", "environment"):
            missing = dict(args)
            del missing[key]
            self.assertEqual(observe(dict(call, arguments=missing)), "incomplete")
        for key in args:
            self.assertIsNone(observe(dict(call, arguments=dict(args, **{key: "wrong"}))))

    def test_faults_have_specific_native_assertions(self):
        for case in FEATURES.FAULTS:
            target = FEATURES.CASES[case][0]
            entry = json.loads((FEATURES.ROOT / FEATURES.MAP / f"{target}.json").read_bytes())
            source = (FEATURES.ROOT / entry["feature"]["test"]).read_text()
            mutation, assertion, line = FEATURES.seeded(source, case)
            self.assertNotEqual(source, mutation)
            self.assertIn(assertion, mutation.splitlines()[line - 1])
            with self.assertRaises(ValueError):
                FEATURES.seeded(source + source, case)
