"""Alternate trusted local revisions on the same delivery fixtures."""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import statistics
import subprocess
import sys
import tempfile
import time
import unittest

ROOT = Path(__file__).resolve().parents[1]
CASES = {
    "delivery-proof": [
        "test_delivery_proof.DeliveryProofTest.test_code_only_squash_delivery_proves_accepted_tree",
        "test_delivery_proof.DeliveryProofTest.test_changed_merged_tree_is_rejected",
    ],
    "delivery-contended-claim": [
        "test_claim.ClaimsTest.test_batch_cas_allocates_one_owner_and_never_partial_claims",
    ],
}
FILES = ["scripts/claim.py", "scripts/delivery_proof.py", "scripts/gh_snapshot.py",
         "scripts/migrate_claims.py", "runtime/publication.ts"]
FIXTURES = ["tests/test_claim.py", "tests/test_delivery_proof.py"]


def snapshot(directory, ref):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT)

    revision = None if ref == "WORKTREE" else git(
        "rev-parse", "--verify", "--end-of-options", ref + "^{commit}").decode().strip()
    hashes = {}
    for name in FILES + FIXTURES:
        path = directory / name
        path.parent.mkdir(parents=True, exist_ok=True)
        data = git("show", revision + ":" + name) if revision and name in FILES else (ROOT / name).read_bytes()
        path.write_bytes(data)
        hashes[name] = hashlib.sha256(data).hexdigest()
    return dict(revision=revision, files=hashes)


def exercise(name):
    sys.path.insert(0, str(Path.cwd() / "tests"))
    suite = unittest.defaultTestLoader.loadTestsFromNames(CASES[name])
    start = time.perf_counter_ns()
    body = 0

    def timed(method):
        def run():
            nonlocal body
            begin = time.perf_counter_ns()
            method()
            body += time.perf_counter_ns() - begin
        return run

    for group in suite:
        for test in group:
            method = test.id().rsplit(".", 1)[1]
            setattr(test, method, timed(getattr(test, method)))
    result = unittest.TextTestRunner().run(suite)
    if not result.wasSuccessful() or result.skipped or result.testsRun != len(CASES[name]):
        raise SystemExit(1)
    print(json.dumps(dict(start=start, finish=time.perf_counter_ns(), body=body)))


def measure(directory, name, env):
    begin = time.perf_counter_ns()
    output = subprocess.check_output([sys.executable, "-E", "-B", __file__, "--exercise", name],
                                     cwd=directory, env=env, stderr=subprocess.PIPE, timeout=90)
    end = time.perf_counter_ns()
    data = json.loads(output)
    return dict(totalMs=(end - begin) / 1e6, startupMs=(data["start"] - begin) / 1e6,
                testMs=data["body"] / 1e6, fixtureMs=(data["finish"] - data["start"] - data["body"]) / 1e6,
                shutdownMs=(end - data["finish"]) / 1e6)


def trace(directory, name, env):
    with tempfile.TemporaryDirectory() as tmp:
        log = Path(tmp).resolve() / "events"
        wrapper = log.with_name("git")
        wrapper.write_text('#!/bin/sh\nexport GIT_TRACE2_EVENT="$TRACE_FILE"\nexec "$REAL_GIT" "$@"\n')
        wrapper.chmod(0o700)
        measure(directory, name, dict(env, PATH=tmp + os.pathsep + env["PATH"],
                                      TRACE_FILE=str(log), REAL_GIT=shutil.which("git")))
        names, counts, elapsed = {}, Counter(), Counter()
        for line in log.read_text().splitlines():
            event = json.loads(line)
            sid = event["sid"]
            if "/" in sid:
                continue
            if event["event"] == "cmd_name":
                names[sid] = event["name"]
            if event["event"] == "exit":
                key = names.get(sid, "unknown")
                counts[key] += 1
                elapsed[key] += event["t_abs"] * 1000
        if not counts:
            raise ValueError("Missing Git Trace2 events")
        return dict(calls=counts, summedGitMs=elapsed)


def compare(before, after, rounds, trials, report):
    env = dict(PATH=os.environ["PATH"], GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_GLOBAL=os.devnull,
               GIT_CONFIG_NOSYSTEM="1", GIT_OPTIONAL_LOCKS="0", GIT_TERMINAL_PROMPT="0")
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        env["HOME"] = str(root)
        versions = {key: snapshot(root / key, ref) for key, ref in [("before", before), ("after", after)]}
        report.update(versions=versions, python=platform.python_version(), system=platform.platform(),
                      timingSource="github-actions" if os.environ.get("GITHUB_ACTIONS") else "local",
                      git=subprocess.check_output(["git", "--version"], text=True).strip(),
                      bun=subprocess.check_output(["bun", "--version"], text=True).strip(), cases={})
        def attempt(run, side, n, trial):
            start = time.monotonic()
            try:
                return run(root / side, name, env)
            except BaseException as error:
                report["failure"] = dict(case=name, side=side, round=n, trial=trial,
                                         stage=run.__name__, error=type(error).__name__,
                                         elapsedMs=(time.monotonic() - start) * 1000)
                raise

        for name in CASES:
            report["cases"][name] = data = dict(traces={}, rounds=[])
            for key in versions:
                data["traces"][key] = attempt(trace, key, 0, 0)
            for n in range(rounds):
                order = list(versions)[::1 if n % 2 == 0 else -1]
                row = dict(order=order)
                data["rounds"].append(row)
                for key in order:
                    row[key] = []
                    for trial in range(trials):
                        row[key].append(attempt(measure, key, n + 1, trial + 1))
                print(name, n + 1, {k: round(statistics.median(r["totalMs"] for r in row[k]))
                                    for k in versions}, flush=True)
        report["complete"] = True


if __name__ == "__main__":
    if sys.argv[1:2] == ["--exercise"]:
        exercise(sys.argv[2])
    else:
        parser = argparse.ArgumentParser(allow_abbrev=False)
        parser.add_argument("before")
        parser.add_argument("after")
        parser.add_argument("--rounds", type=int, choices=range(1, 11), default=3)
        parser.add_argument("--trials", type=int, choices=range(1, 101), default=10)
        parser.add_argument("--output", type=Path, required=True)
        args = parser.parse_args()
        with args.output.open("x") as stream:
            report = dict(complete=False, rounds=args.rounds, trials=args.trials)
            try:
                compare(args.before, args.after, args.rounds, args.trials, report)
            finally:
                json.dump(report, stream, indent=2)
