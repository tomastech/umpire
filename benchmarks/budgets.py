"""Grade matched local reports. Never pool unrelated tasks into repeated trials."""
import argparse
from collections import defaultdict
import json
import math
from pathlib import Path
import re
from statistics import median

from runtime import CASES, FILES, FIXTURES

REPLAY_CHECKS = {
    "verify-fallback": {"regression-test", "original-behavior", "recover-deleted-branch",
                        "reject-ambiguous-links", "reject-conflicts", "parent-and-tree"},
    "route-means": {"regression-test", "original-behavior", "completion-rates",
                    "failed-attempt-means", "no-failures", "preserve-paired-scope"},
    "palette": {"zero_matches", "broken_palette", "ignore_unrelated_failure"},
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def trend(pairs, floor=0, pooled=None):
    require(pairs and all(type(v) in (float, int) and math.isfinite(v) and v > 0
                          for pair in pairs for v in pair), "Invalid measurement")
    changes = [(b - a) / a for a, b in pairs]
    hits = sum(diff >= 0.1 and b - a >= floor for diff, (a, b) in zip(changes, pairs))
    wins = sum(diff <= -0.1 and a - b >= floor for diff, (a, b) in zip(changes, pairs))
    a, b = pooled or (median(values) for values in zip(*pairs))
    status = "inconclusive"
    if len(pairs) < 3:
        status = "insufficient"
    elif hits * 2 > len(pairs) and (b - a) / a >= 0.1 and b - a >= floor:
        status = "regression"
    elif wins * 2 > len(pairs) and (a - b) / a >= 0.1 and a - b >= floor:
        status = "improvement"
    return dict(status=status, breaches=hits, wins=wins, rounds=len(pairs), beforeMedian=a, afterMedian=b,
                medianChangePct=round(median(changes) * 100, 2))


def runtime(report):
    require(report.get("complete") is True and "failure" not in report, "Incomplete benchmark")
    require(report.get("timingSource") == "local", "Require local timing evidence")
    a, b = report["versions"]["before"]["files"], report["versions"]["after"]["files"]
    require(a.keys() == b.keys() == set(FILES + FIXTURES) and all(a[k] == b[k] for k in FIXTURES)
            and all(re.fullmatch(r"[a-f0-9]{64}", v) for files in (a, b) for v in files.values()),
            "Mismatched fixture inputs")
    require(report["cases"].keys() == CASES.keys() and
            {len(v["rounds"]) for v in report["cases"].values()} == {report["rounds"]}, "Missing fixture or round")
    results = {}
    for case, data in report["cases"].items():
        traces = data.get("traces", {})
        require(traces.keys() == {"before", "after"} and all(
            t["calls"] and t["calls"].keys() == t["summedGitMs"].keys()
            and all(type(n) is int and n > 0 for n in t["calls"].values())
            and all(type(n) in (float, int) and math.isfinite(n) and n >= 0 for n in t["summedGitMs"].values())
            for t in traces.values()), "Missing or invalid Git traces")
        rounds = data["rounds"]
        sizes = {len(row[k]) for row in rounds for k in ("before", "after")}
        require(sizes == {report["trials"]} and min(sizes) > 0, "Inconsistent trial counts")
        for i, row in enumerate(rounds):
            require(row["order"] == (["after", "before"] if i % 2 else ["before", "after"]),
                    "Expected alternating rounds")
            for sample in row["before"] + row["after"]:
                require(all(type(sample[k]) in (float, int) and math.isfinite(sample[k]) and sample[k] > 0
                            for k in ("testMs", "totalMs"))
                        and sample["testMs"] <= sample["totalMs"], "Invalid fixture timing")
        for field in ("totalMs", "testMs"):
            pairs = [(median(s[field] for s in r["before"]), median(s[field] for s in r["after"]))
                     for r in rounds]
            pooled = tuple(median(s[field] for r in rounds for s in r[key]) for key in ("before", "after"))
            results[f"{case}/{field}"] = trend(pairs, floor=10, pooled=pooled)
    return results


def validate_sessions(rows, seen):
    require(rows and rows[0]["bundleDigest"] and len({r["bundleDigest"] for r in rows}) == 1,
            "Missing or mixed plugin builds")
    for row in rows:
        key = row["session"]
        require(key and key not in seen and row["promptHash"], "Missing or repeated session")
        seen.add(key)


def quality(pair, evidence):
    work = pair["id"]
    routed = pair["routed"]
    passed = set()
    if routed["verified"] is True and routed["status"] == "ready" and not routed["missedDefects"]:
        passed.add("verified")
    if work in evidence:
        detail = evidence[work]["routed"]
        if work == "queue-handoff":
            for key in ("recovered", "reused"):
                if detail[key]:
                    passed.add(key)
            for i, stage in enumerate(detail["stages"]):
                if (stage["verified"] and stage["checkCount"] == 10
                        and stage["checksPassed"] == {"queue": 5, "owners": 5}):
                    passed.add(f"stage-{i}-{stage['checkCount']}")
        else:
            passed.update(k for k in ("scope", "visible", "finalCheck") if detail[k])
            passed.update(k for k, ok in detail["checks"].items() if ok is True)
            passed.update(k for k, v in detail["quality"].items() if v in ("caught", "full", "rejected"))
    return passed


def agent_rows(report, seen):
    rows = report["sessions"]
    validate_sessions(rows, seen)
    require(report["login"] == "ChatGPT" and all(r["bundleDigest"] == report["bundleDigest"]
            for r in rows), "Unverified local run")
    offset = 0
    tasks = {}
    for pair in report["pairs"]:
        work = pair["id"]
        require(work not in tasks and sorted(pair["order"]) == ["baseline", "routed"], "Invalid pair")
        stages = 2 if work == "queue-handoff" else 1
        left, right = rows[offset:offset+stages], rows[offset+stages:offset+2*stages]
        offset += 2 * stages
        require(len(right) == stages and [r["promptHash"] for r in left] == [r["promptHash"] for r in right],
                "Missing stage or unmatched prompts")
        for route, group in zip(pair["order"], (left, right)):
            require(all(r["route"] == route and r["registered"] == r["capability"] == (route == "routed")
                        for r in group), "Invalid route evidence")
            require(all(r["status"] not in ("host-error", "route-mismatch") for r in group),
                    "Unverified session")
            require(pair[route]["status"] == group[-1]["status"], "Conflicting session status")
            if work in REPLAY_CHECKS or work == "queue-handoff":
                require(work in report["evidence"] and route in report["evidence"][work],
                        "Missing task evidence")
                detail = report["evidence"][work][route]
                if work == "queue-handoff":
                    require([s["status"] for s in detail["stages"]] == [s["status"] for s in group],
                            "Conflicting handoff stages")
                elif pair[route]["verified"]:
                    require(detail["visible"] and detail["finalCheck"] and detail["scope"]
                            and detail["checks"].keys() == REPLAY_CHECKS[work]
                            and all(v is True for v in detail["checks"].values()), "Missing replay checks")
            require(all(pair[route]["usage"][k] == sum(s["usage"][k] for s in group)
                        for k in ("input_tokens", "cached_input_tokens", "output_tokens"))
                    and abs(sum(s["elapsedSeconds"] for s in group) - pair[route]["elapsedSeconds"]) < 0.002,
                    "Session measurements differ from pair")
        key = (report["suiteVersion"], report["effort"], pair["model"], pair["base"], pair["tools"],
               pair["checks"], tuple(r["promptHash"] for r in left))
        control = pair["baseline"]
        valid = control["verified"] and control["status"] == "ready" and not control["missedDefects"]
        tasks[work] = (key, quality(pair, report["evidence"]), pair["routed"], valid)
    require(tasks and offset == len(rows), "Unexpected sessions")
    return tasks


def metrics(row):
    u = row["usage"]
    total = u["input_tokens"] + u["output_tokens"]
    require(0 <= u["cached_input_tokens"] <= u["input_tokens"], "Invalid cached usage")
    return dict(seconds=row["elapsedSeconds"], totalTokens=total, uncachedPlusOutput=total-u["cached_input_tokens"])


def skills(before, after, seen):
    def group(report):
        validate_sessions(report["results"], seen)
        groups = defaultdict(list)
        for row in report["results"]:
            groups[row["case"]].append(row)
        keys = set()
        failures = set()
        for case, rows in groups.items():
            require(len({r["promptHash"] for r in rows}) == 1 and
                    sorted(r["route"] for r in rows) == sorted(["baseline", "routed"] * report["runs"]),
                    "Missing or mismatched skill pair")
            keys.add((case, rows[0]["promptHash"], report["model"], report["effort"]))
            for row in rows:
                if row["route"] == "routed" and (not row["passed"] or row["failures"] or row["score"] != 1):
                    failures.add(case)
        return keys, failures
    old, _ = group(before)
    new, failed = group(after)
    require(old == new, "Incompatible skill evaluations")
    return failed


def compare(pairs):
    seen, losses, measurements, tasks = set(), set(), defaultdict(list), {}
    for before, after in pairs:
        if "results" in before:
            losses.update(skills(before, after, seen))
            continue
        old, new = agent_rows(before, seen), agent_rows(after, seen)
        require(old.keys() == new.keys(), "Different task sets")
        for name, (key, passed, row, control) in new.items():
            prior, previous, baseline, prior_control = old[name]
            signature = (key, before["bundleDigest"], after["bundleDigest"])
            require(key == prior and signature == tasks.setdefault(name, signature), "Incompatible task inputs")
            lost = (previous | {"verified"}) - passed
            losses.update(f"{name}/{check}" for check in lost)
            if not control:
                losses.add(f"{name}/unverified-control")
            if lost or "verified" not in previous or not prior_control or not control:
                continue
            first = metrics(baseline)
            for metric, value in metrics(row).items():
                measurements[f"{name}/{metric}"].append((first[metric], value))
    return sorted(losses), {name: trend(values) for name, values in measurements.items()}


def main():
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument("--runtime", type=Path)
    parser.add_argument("--pair", nargs=2, action="append", type=Path, default=[])
    args = parser.parse_args()
    if not args.runtime and not args.pair:
        parser.error("Provide a runtime report or matched before and after reports")
    losses, timings = compare([(json.loads(a.read_text()), json.loads(b.read_text())) for a, b in args.pair])
    if args.runtime:
        timings.update(runtime(json.loads(args.runtime.read_text())))
    print(json.dumps(dict(qualityFailures=losses, measurements=timings), indent=2))
    return int(bool(losses) or any(row["status"] == "regression" for row in timings.values()))


if __name__ == "__main__":
    raise SystemExit(main())
