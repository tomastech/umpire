from pathlib import Path
import sys
import unittest
from unittest.mock import patch

with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "benchmarks"), *sys.path]):
    import budgets
    import delivery
    import runtime


def report(label):
    usage = dict(input_tokens=8, cached_input_tokens=5, output_tokens=2)
    result = dict(usage=usage, verified=True, status="ready", elapsedSeconds=5, missedDefects=[])
    routes = ["baseline", "routed"]
    pair = dict(id="route-means", model="test", checks="v1", base="seed", tools="codex",
                baseline=result.copy(), routed=result.copy(), order=routes)
    sessions = [dict(route=route, session=label + route, promptHash="prompt", bundleDigest=label,
                     registered=route == "routed", capability=route == "routed", **result) for route in routes]
    evidence = dict(visible=True, finalCheck=True, scope=True, checks=dict.fromkeys(budgets.REPLAY_CHECKS["route-means"], True),
                    quality={"guard": "caught"})
    return dict(login="ChatGPT", effort="low", sessions=sessions, suiteVersion=1, bundleDigest=label,
                pairs=[pair], evidence={"route-means": dict.fromkeys(routes, evidence)})


class Budgets(unittest.TestCase):
    def test_delivery_decisions_require_unique_complete_passes(self):
        tap = "ok 1 - first\nok 2 - second\n# tests 2\n# pass 2\n# fail 0\n# cancelled 0\n# skipped 0\n# todo 0\n"
        self.assertEqual(delivery.passed(tap), ["first", "second"])
        for invalid in ("", tap.replace("second", "first"), tap.replace("ok 2", "not ok 2"),
                        tap.replace("skipped 0", "skipped 1"), tap.replace("cancelled 0", "cancelled 1")):
            with self.assertRaisesRegex(ValueError, "decisions"):
                delivery.passed(invalid)

    def test_sustained_slowdown_requires_independent_matched_rounds(self):
        hit, noise = (100, 110), (50, 58)
        self.assertEqual(budgets.trend([hit, hit])["status"], "insufficient")
        self.assertEqual(budgets.trend([hit, noise, hit], 10)["status"], "regression")
        self.assertEqual(budgets.trend([noise, hit, noise], 10)["status"], "inconclusive")
        fast = (100, 90)
        self.assertEqual(budgets.trend([fast, noise, fast], 10)["status"], "improvement")
        self.assertEqual(budgets.trend([fast, fast, noise], 10, (100, 99))["status"], "inconclusive")
        with self.assertRaises(ValueError):
            budgets.trend([(1, float("nan"))])

    def test_runtime_requires_alternating_order_and_equal_trials(self):
        def row(order):
            sample = dict(testMs=56, totalMs=100)
            return dict(order=order, before=[sample], after=[dict(testMs=56, totalMs=111)])
        rounds = [row(["before", "after"]), row(["after", "before"]), row(["before", "after"])]
        files = dict.fromkeys(budgets.FILES + budgets.FIXTURES, "f" * 64)
        versions = dict.fromkeys(("before", "after"), dict(files=files))
        traces = dict.fromkeys(("before", "after"), dict(calls={"push": 1}, summedGitMs={"push": 12}))
        cases = dict.fromkeys(budgets.CASES, dict(rounds=rounds, traces=traces))
        data = dict(versions=versions, cases=cases, timingSource="local", complete=True, rounds=3, trials=1)
        self.assertEqual(budgets.runtime(data)["delivery-proof/totalMs"]["status"], "regression")
        for source in (None, "github-actions"):
            with self.assertRaisesRegex(ValueError, "local timing"):
                budgets.runtime(dict(data, timingSource=source))
        with patch.dict(traces, clear=True), self.assertRaisesRegex(ValueError, "traces"):
            budgets.runtime(data)
        with patch.dict(rounds[0]["before"][0], testMs=True), self.assertRaisesRegex(ValueError, "timing"):
            budgets.runtime(data)
        rounds[1]["order"].reverse()
        with self.assertRaisesRegex(ValueError, "alternating"):
            budgets.runtime(data)
        rounds[1]["before"].clear()
        with self.assertRaisesRegex(ValueError, "trial counts"):
            budgets.runtime(data)
        files.clear()
        with self.assertRaisesRegex(ValueError, "fixture inputs"):
            budgets.runtime(data)

    def test_failed_attempt_retains_completed_trials_and_never_grades(self):
        data = dict(complete=False)
        def trial(directory, name, env):
            if directory.name == "after":
                raise RuntimeError("seeded fault")
            return dict(totalMs=12, testMs=10)
        with patch.object(runtime, "snapshot", return_value={}), patch.object(runtime, "trace", lambda *_: {}), \
                patch.object(runtime, "measure", trial), self.assertRaisesRegex(RuntimeError, "seeded fault"):
            runtime.compare("a", "b", 3, 1, data)
        self.assertEqual(data["failure"]["side"], "after")
        self.assertEqual(data["failure"]["round"], 1)
        self.assertEqual(data["failure"]["trial"], 1)
        self.assertGreater(data["failure"]["elapsedMs"], 0)
        self.assertEqual(data["cases"]["delivery-proof"]["rounds"][0]["before"][0]["totalMs"], 12)
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            budgets.runtime(data)

    def test_a_faster_result_cannot_mask_a_lost_guard_or_check(self):
        old, new = report("a"), report("b")
        self.assertEqual(budgets.compare([(old, new)])[1]["route-means/uncachedPlusOutput"]["rounds"], 1)
        new["pairs"][0]["routed"]["elapsedSeconds"] = new["sessions"][1]["elapsedSeconds"] = 1
        candidate = new["evidence"]["route-means"]["routed"]
        candidate["quality"]["guard"] = "missed"
        self.assertEqual(budgets.compare([(old, new)]), (["route-means/guard"], {}))
        candidate["checks"].clear()
        with self.assertRaisesRegex(ValueError, "Missing replay checks"):
            budgets.compare([(old, new)])

    def test_unmatched_inputs_or_repeated_sessions_do_not_count(self):
        old = report("a")
        for field in ("tools", "base", "model", "checks"):
            new = report("b")
            new["pairs"][0][field] = "changed"
            with self.assertRaises(ValueError):
                budgets.compare([(old, new)])
        with self.assertRaises(ValueError):
            budgets.compare([(old, old)])
        new = report("b")
        new["sessions"][1]["promptHash"] = "different"
        with self.assertRaises(ValueError):
            budgets.compare([(old, new)])
        new = report("b")
        new["sessions"][1]["status"] = "incomplete"
        with self.assertRaisesRegex(ValueError, "Conflicting session status"):
            budgets.compare([(old, new)])
        new = report("b")
        new["pairs"][0]["baseline"]["verified"] = False
        self.assertEqual(budgets.compare([(old, new)]), (["route-means/unverified-control"], {}))
        new["evidence"].clear()
        with self.assertRaisesRegex(ValueError, "Missing task evidence"):
            budgets.compare([(old, new)])

    def test_all_routed_skill_repeats_must_pass(self):
        def skill(label, runs):
            rows = [dict(session=f"{label}-{i}-{route}", route=route, case="example", promptHash="same",
                         bundleDigest=label, passed=True, failures={}, score=1)
                    for i in range(runs) for route in ("baseline", "routed")]
            return dict(results=rows, model="test", effort="low", runs=runs)
        old, new = skill("a", 1), skill("b", 2)
        new["results"][-1]["passed"] = False
        self.assertEqual(budgets.compare([(old, new)]), (["example"], {}))
        new["results"].pop()
        with self.assertRaises(ValueError):
            budgets.compare([(old, new)])
