"""Refresh only the release measurements in the root README. No model calls."""
from datetime import datetime
import hashlib
import json
import math
import os
from pathlib import Path
import re
import statistics
import subprocess

REPO = "tomastech/umpire"
URL = f"https://github.com/{REPO}"
START = "<!-- benchmarks:start -->"
END = "<!-- benchmarks:end -->"
LABELS = {
    "intake-local-task": "Create and list a local task",
    "intake-named-issue": "Look up a GitHub issue by number",
    "delivery-proof": "Verify a squash merge",
    "delivery-contended-claim": "Resolve competing claims",
}
ENVIRONMENT = {"arch", "bun", "cpu", "git", "parallelism", "platform", "python", "systemRelease"}


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def api(path):
    return json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}/{path}"]))


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def asset(release, name):
    item, = [a for a in release["assets"] if a["name"] == name]
    require(item["state"] == "uploaded" and type(item["id"]) is int, f"Incomplete {name}")
    data = subprocess.check_output(["gh", "api", f"repos/{REPO}/releases/assets/{item['id']}",
                                    "-H", "Accept: application/octet-stream"])
    require("sha256:" + hashlib.sha256(data).hexdigest() == item["digest"], f"Wrong digest for {name}")
    return data, datetime.fromisoformat(item["created_at"])


def validate(report, version, revision, manifest):
    source = {"head": revision, "tree": git("rev-parse", revision + "^{tree}")}
    require(report["mode"] == "release" and report["reportVersion"] == 1 and report["passed"] is True
            and report["checkout"] == {"version": version, "revision": revision, "dirty": False}
            and report["sourceRevision"] == source, "Not a clean, passing report for this release")
    for key in ("package", "timings", "workflows", "assistance", "concurrency"):
        require(report["checks"][key] == "pass", f"Missing check: {key}")
    require(report["checks"].get("skillGraders", "pass") == "pass", "Failed skill checks")
    build = json.loads(manifest)
    require(report["bundleDigest"] == hashlib.sha256(manifest).hexdigest()
            and build["sourceRevision"] == source and build["version"] == version
            and build["hooks"] is False, "Release package and report disagree")
    count = report["repeat"]
    require(type(count) is int and count >= 20 and type(report["suiteVersion"]) is int
            and set(report["environment"]) == ENVIRONMENT and all(report["environment"].values()),
            "Insufficient timing evidence")
    for key in LABELS:
        row = report["results"][key]
        samples = sorted(row["samplesMs"])
        require(len(samples) == count and all(type(x) in (float, int) and math.isfinite(x) and x > 0
                                              for x in samples), f"Invalid trials for {key}")
        require(math.isclose(statistics.median(samples), row["medianMs"], rel_tol=1e-12)
                and samples[math.ceil(0.95 * count) - 1] == row["p95Ms"], f"Incorrect summary for {key}")


def evidence(release, runs):
    tag = release["tag_name"]
    require(re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", tag)
            and not release["draft"] and not release["prerelease"], "Expected a stable release")
    version = tag[1:]
    revision = git("rev-parse", "--verify", f"refs/tags/{tag}^{{commit}}")
    git("merge-base", "--is-ancestor", revision, "HEAD")
    filename = f"umpire-benchmarks-{version}.json"
    data, uploaded = asset(release, filename)
    report = json.loads(data)
    archive, _ = asset(release, f"umpire-{version}.tgz")
    manifest = subprocess.check_output(["tar", "-xzOf", "-", "package/build.json"], input=archive)
    validate(report, version, revision, manifest)
    started = datetime.fromisoformat(report["startedAt"])
    finished = datetime.fromisoformat(report["finishedAt"])
    # Older reports predate the run ID. Require an unambiguous successful run at the tag.
    def source(run):
        manual = run["event"] == "workflow_dispatch" and run["head_branch"] == "main"
        if run["path"] == ".github/workflows/release.yml":
            return manual
        return (run["path"] == ".github/workflows/release-benchmarks.yml"
                and "releaseRunId" in report and datetime.fromisoformat(release["published_at"]) <= started
                and (manual or (run["event"] == "release" and run["head_sha"] == revision)))

    matches = [r for r in runs if source(r)
               and r["conclusion"] == "success" and type(r["id"]) is int
               and (str(r["id"]) == report["releaseRunId"] if "releaseRunId" in report
                    else r["head_sha"] == revision)
               and datetime.fromisoformat(r["created_at"]) <= started <= finished
               and finished.replace(microsecond=0) <= uploaded <= datetime.fromisoformat(r["updated_at"])]
    require(len(matches) == 1, f"Expected exactly one successful release run for {tag}")
    # A recovery run can be dispatched from a later main commit.
    git("merge-base", "--is-ancestor", revision, matches[0]["head_sha"])
    link = f"[{tag}]({URL}/actions/runs/{matches[0]['id']}) ([JSON]({URL}/releases/download/{tag}/{filename}))"
    return report, link


def render(entries):
    current, previous = (r for r, _ in entries[:2])
    version = current["checkout"]["version"]
    lines = []
    if all(r["workflows"]["verification"].items() >= {
            "passed": True, "requests": 3, "childStarts": 1, "changedInputRan": True}.items()
           for r, _ in entries):
        lines.append("In each release below, **three matching verification requests shared one check**. "
                     "Changing an input triggered a fresh check.")
    if all(r["concurrency"]["gitExchangesFor12RenewalsOf3Claims"] == {"atomic": 60, "scalar": 180}
           for r, _ in entries):
        lines.append("Batching renewals for three claims cut Git exchanges **from 180 to 60** over 12 rounds.")
    details = []
    if all(current[k] == previous[k] for k in ("suiteVersion", "environment", "repeat")):
        old = previous["checkout"]["version"]
        for key, label in LABELS.items():
            a, b = [r["results"][key] for r in (previous, current)]
            change = 100 * (b["medianMs"] / a["medianMs"] - 1)
            if abs(change) < 5 or abs(b["medianMs"] - a["medianMs"]) < 10:
                continue
            direction = "down" if change < 0 else "up"
            details.append(f"- {label} — median **{direction} {abs(change):.0f}%** "
                           f"({a['medianMs']:,.0f} → {b['medianMs']:,.0f} ms), "
                           f"p95 {a['p95Ms']:,.0f} → {b['p95Ms']:,.0f} ms.")
        heading = f"**v{old} → v{version}** · {current['repeat']} offline trials per test and release"
        if not details:
            heading += ". No median changed by both 5% and 10 ms."
    else:
        heading = f"v{version} used a different suite, environment or trial count. Timings are not comparable."
    sources = " · ".join(link for _, link in entries)
    return "\n\n".join(filter(None, [" ".join(lines), heading, "\n".join(details),
                                     sources + " · [Benchmark methodology](benchmarks/README.md)"]))


def update(text, section):
    require(text.count(START) == text.count(END) == 1, "Missing or duplicate benchmark markers")
    before, _, rest = text.partition(START)
    old, end, after = rest.partition(END)
    require(end and before.endswith("## Benchmarks\n\n") and "\n## " not in old,
            "Unsafe benchmark marker boundaries")
    return before + START + "\n\n" + section + "\n\n" + END + after


def measured_releases(releases):
    measured = []
    for release in releases:
        if release["draft"] or release["prerelease"]:
            continue
        version = release["tag_name"].removeprefix("v")
        # Only an absent report is optional. Validate every selected upload in evidence().
        if any(a["name"] == f"umpire-benchmarks-{version}.json" for a in release["assets"]):
            measured.append(release)
    require(len(measured) >= 2, "Two measured releases are required")
    return sorted(measured, key=lambda r: r["published_at"], reverse=True)[:3]


def main():
    stable = measured_releases(api("releases?per_page=100"))
    if os.getenv("PUBLISHED_TAG") and os.environ["PUBLISHED_TAG"] != stable[0]["tag_name"]:
        print("Skipping superseded release.")
        return
    runs = [run for workflow in ("release.yml", "release-benchmarks.yml")
            for run in api(f"actions/workflows/{workflow}/runs?status=success&per_page=100")["workflow_runs"]]
    entries = [evidence(r, runs) for r in stable]
    path = Path("README.md")
    text = path.read_text()
    result = update(text, render(entries))
    if result != text:
        path.write_text(result)


if __name__ == "__main__":
    main()
