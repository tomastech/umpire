"""Time the same offline PR and release decisions in two trusted local checkouts."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import re
from statistics import median
import subprocess
import tempfile
import time

from budgets import require, trend

FIXTURES = ("tests/pr-flow.test.mjs", "tests/release-flow.test.mjs")


def identity(root):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root)

    files = git("ls-files", "-co", "--exclude-standard", "-z").decode().split("\0")
    digest = hashlib.sha256()
    frozen = {}
    for path in sorted(set(files) - {""}):
        file = root / path
        require(not file.is_symlink() and file.is_file(), f"Missing or linked input {path}")
        value = hashlib.sha256(file.read_bytes()).hexdigest()
        digest.update(f"{path}\0{value}\n".encode())
        if path in (*FIXTURES, "bun.lock", "scripts/templates/pr.json", "scripts/templates/release.json"):
            frozen[path] = value
    return dict(revision=git("rev-parse", "HEAD").decode().strip(), sha256=digest.hexdigest(), frozen=frozen)


def passed(tap):
    names = re.findall(r"^ok \d+ - (.+)$", tap, re.MULTILINE)
    counts = dict(re.findall(r"^# (tests|pass|fail|skipped|todo|cancelled) (\d+)$", tap, re.MULTILINE))
    require(names and len(set(names)) == len(names) and counts == {
        "tests": str(len(names)), "pass": str(len(names)), "fail": "0", "skipped": "0", "todo": "0", "cancelled": "0"
    }, "Missing, failed, repeated or skipped decisions")
    return names


def compare(roots, report, trials):
    require(not os.environ.get("GITHUB_ACTIONS"), "Run locally")
    source = {side: identity(root) for side, root in roots.items()}
    require(source["before"]["frozen"] == source["after"]["frozen"], "Different fixtures or lockfile")
    report.update(sources=source, timingSource="local", host=platform.platform(),
                  node=subprocess.check_output(["node", "--version"], text=True).strip(), cases={})
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(PATH=os.environ["PATH"], HOME=tmp, GIT_CONFIG_GLOBAL=os.devnull,
                   GIT_CONFIG_NOSYSTEM="1", GIT_ALLOW_PROTOCOL="file", GIT_TERMINAL_PROMPT="0")
        for fixture in FIXTURES:
            report["cases"][fixture] = data = dict(rounds=[])
            for i in range(3):
                order = list(roots)[::1 if i % 2 == 0 else -1]
                row = dict(order=order)
                data["rounds"].append(row)
                for side in order:
                    row[side] = []
                    for _ in range(trials):
                        attempt = dict(passed=False)
                        row[side].append(attempt)
                        start = time.perf_counter()
                        try:
                            tap = subprocess.check_output(
                                ["node", "--test", "--test-reporter=tap", fixture],
                                cwd=roots[side], env=env, text=True, timeout=90)
                        finally:
                            attempt["totalMs"] = (time.perf_counter() - start) * 1000
                        names = passed(tap)
                        require(names == data.setdefault("tests", names), "Changed test set")
                        attempt["passed"] = True
    require(source == {side: identity(root) for side, root in roots.items()}, "Inputs changed during trial")
    for data in report["cases"].values():
        pairs = [tuple(median(s["totalMs"] for s in r[k]) for k in roots) for r in data["rounds"]]
        pooled = tuple(median(s["totalMs"] for r in data["rounds"] for s in r[k]) for k in roots)
        data["timing"] = trend(pairs, floor=10, pooled=pooled)
    report["complete"] = True


if __name__ == "__main__":
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--trials", type=int, choices=range(1, 101), default=3)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    result = dict(complete=False)
    with args.output.open("x") as stream:
        try:
            compare(dict(before=args.before.resolve(), after=args.after.resolve()), result, args.trials)
        finally:
            json.dump(result, stream, indent=2)
    for name, case in result["cases"].items():
        print(name, case["timing"])
    raise SystemExit(int(any(c["timing"]["status"] == "regression" for c in result["cases"].values())))
