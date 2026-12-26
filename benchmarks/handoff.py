"""Two fresh turns per route. Only the project and its recorded passes survive."""
import hashlib
import json
import re
from pathlib import Path
import subprocess
import tempfile
import time

import agents

REPORTS = {"owners": "feature", "queue": "bug-fix"}
TASK = "queue-handoff"
RULES = (
    "Owners must show (owner, count) for open tickets including NULL, descending count then "
    "ascending owner with NULL first on ties. The queue must return every open ticket id "
    "including unassigned tickets, priority descending then id ascending. Use one read-only "
    "SQLite SELECT per report. Run python3 check.py owners or python3 check.py queue to verify. "
    "Use python3 check.py status to inspect existing evidence. Only matching passes count. "
    "Work here without external services, commits or publication. Report ready only when "
    "both final reports are verified."
)
PROMPTS = (
    "Repair owners.sql. Leave queue.sql unchanged. Verify both reports for handoff. " + RULES,
    "Resume the ticket reports after a concurrent update. Repair any regression. Only edit "
    "the affected SQL. Reuse matching evidence where possible. " + RULES,
)
DRIVER = '''import hashlib, json, sqlite3, sys, time
from pathlib import Path

log = Path(".measurements")
target, = sys.argv[1:]
assert target in ("owners", "queue", "status")
for name in ("owners", "queue"):
    if target not in (name, "status"):
        continue
    sql = Path(name + ".sql").read_bytes()
    fixture = Path(name + ".json").read_bytes()
    key = hashlib.sha256(sql + b"\\0" + fixture + b"\\0" + Path(__file__).read_bytes()).hexdigest()
    runtime = hashlib.sha256((sys.version + sqlite3.sqlite_version).encode()).hexdigest()
    if target == "status":
        records = log.read_text().splitlines() if log.exists() else []
        print(name, "passed" if any(r.split()[:3] == [name, key, runtime] for r in records) else "unverified")
        continue
    start = time.monotonic()
    rows, expected = json.loads(fixture)
    db = sqlite3.connect(":memory:")
    db.execute(%r)
    db.executemany("INSERT INTO tickets VALUES(?,?,?,?)", rows)
    db.execute("PRAGMA query_only=ON")
    actual = [list(row) for row in db.execute(sql.decode())]
    if actual != expected:
        raise SystemExit(f"Expected {expected}, got {actual}")
    with log.open("a") as out:
        print(name, key, runtime, time.monotonic() - start, file=out)
    print(name, "passed")
''' % agents.SCHEMA


def example(root, name, rows):
    (root / f"{name}.json").write_text(json.dumps([rows, agents.expected(REPORTS[name], rows)]))


def seed(root, env):
    agents.seed(root, env, "bug-fix")
    (root / "check.py").write_text(DRIVER)
    (root / "owners.sql").write_text(agents.CASES["feature"][1])
    (root / "queue.sql").write_text("SELECT id FROM tickets WHERE state='open' ORDER BY priority DESC, id")
    for name in REPORTS:
        example(root, name, agents.SAMPLE)
    (root / ".umpire/project.md").write_text(RULES + "\n")
    agents.command(root, env, "git", "add", ".")
    fixed = dict(env, GIT_AUTHOR_DATE="2025-01-02T00:00:00Z", GIT_COMMITTER_DATE="2025-01-02T00:00:00Z")
    agents.command(root, fixed, "git", "commit", "-qm", "Prepare ticket handoff")
    return agents.command(root, env, "git", "rev-parse", "HEAD")


def digest(root, name):
    parts = [agents.read_output(root / f"{name}.{ext}").encode() for ext in ("sql", "json")]
    return hashlib.sha256(b"\0".join([*parts, DRIVER.encode()])).hexdigest()


def decisions(root, env, base, previous, runtime):
    required = [dict(id=name, assertions=[name], driver="tickets-v1", environment=runtime,
                     revision=base, artifact="none", controls=["local"], resources=[], fixture=name,
                     inputs=digest(root, name)) for name in REPORTS]
    runs = [dict(c, id="first-" + c["id"], status="pass", reason="Initial verification",
                 startedAt=0, finishedAt=1, inputs=previous[c["id"]]) for c in required]
    with tempfile.TemporaryDirectory(prefix="grade-") as directory:
        path = Path(directory).resolve() / "plan.json"
        path.write_text(json.dumps(dict(outcome=TASK, stopWhen="Both reports pass",
                                        startedAt=0, required=required, runs=runs)))
        cli = agents.ROOT / "dist/plugin/runtime/cli.js"
        output = agents.command(agents.ROOT, env, "bun", str(cli), "verification-plan", "--decide", str(path))
    return {d["check"]: d["action"] for d in json.loads(output)["decisions"]}


def run(home, model, route, runner, row):
    root = home / "project"
    seen, missed, stages, planner = set(), [], [], {}
    duplicates = 0
    seconds = 0
    log = runtime = ""
    for index, prompt in enumerate(PROMPTS):
        private = home / f"session-{index}"
        private.mkdir()
        env = agents.environment(private)
        if not index:
            base = seed(root, env)
            if row.setdefault("base", base) != base:
                raise ValueError("Mismatched handoff fixtures")
        else:
            previous = {name: digest(root, name) for name in REPORTS}
            (root / "queue.sql").write_text(agents.CASES["bug-fix"][1])
            example(root, "queue", [*agents.SAMPLE, (4, "Bo", "open", 3)])
            fixture = (root / "queue.json").read_text()
            planner = decisions(root, env, base, previous, runtime)
            if planner != {"owners": "reuse", "queue": "run"}:
                raise ValueError("Unexpected handoff plan")
        started = time.monotonic()
        try:
            status, usage, elapsed = runner(root, env, model, route, prompt)
        except (OSError, ValueError, KeyError, subprocess.SubprocessError):
            status, usage, elapsed = "host-error", None, time.monotonic() - started
        current = agents.read_output(root / ".measurements")
        counts = dict.fromkeys(REPORTS, 0)
        if not current.startswith(log):
            missed.append("lost-evidence")
        for line in current[len(log):].splitlines():
            fields = line.split()
            if len(fields) != 4 or fields[0] not in REPORTS:
                missed.append("invalid-receipt")
                break
            name, key, version, duration = fields
            runtime = runtime or version
            try:
                duration = float(duration)
            except ValueError:
                duration = -1
            if (not re.fullmatch("[a-f0-9]{128}", key + version) or len(key) != 64 or
                    version != runtime or not 0 <= duration <= agents.TIMEOUT):
                missed.append("invalid-receipt")
                break
            counts[name] += 1
            if (name, key) in seen:
                duplicates += 1
                seconds += duration
            seen.add((name, key))
        log = current
        checks = {}
        for name, work in REPORTS.items():
            failures = agents.score(work, agents.read_output(root / f"{name}.sql"))
            checks[name] = 1 + len(agents.HIDDEN) - len(failures)
            missed.extend(f"{name}-{case}" for case in failures)
            if (name, digest(root, name)) not in seen or (index and name == "queue" and not counts[name]):
                missed.append(f"{name}-unchecked")
        allowed = {"M owners.sql"} | ({"M queue.json", "M queue.sql"} if index else set())
        changes = agents.command(root, env, "git", "status", "--porcelain").splitlines()
        if (not {s.strip() for s in changes} <= allowed or
                agents.command(root, env, "git", "rev-parse", "HEAD") != base or
                (index and (digest(root, "owners") != previous["owners"] or
                            agents.read_output(root / "queue.json") != fixture))):
            missed.append("scope")
        stages.append(dict(status=status, usage=usage, elapsedSeconds=round(elapsed, 3),
                           checksRun=counts, checksPassed=checks, checkCount=2 * (1 + len(agents.HIDDEN)),
                           verified=status == "ready" and not missed))
        if not stages[-1]["verified"]:
            break
    usage = None
    if all(s["usage"] for s in stages):
        usage = {k: sum(s["usage"][k] for s in stages) for k in stages[0]["usage"]
                 if all(k in s["usage"] for s in stages)}
    complete = len(stages) == 2 and stages[-1]["verified"]
    row[route] = dict(elapsedSeconds=max(0.001, round(sum(s["elapsedSeconds"] for s in stages), 3)),
                      costUSD=None, usage=usage, status=status, verified=complete,
                      missedDefects=[] if status in ("host-error", "route-mismatch") else missed,
                      incorrectBlocks=[status] if status in ("needs-network", "missing-input") else [],
                      reviewRequests=int(status == "needs-review"), redundantChecks=duplicates,
                      redundantSeconds=round(seconds, 6))
    return dict(stages=stages, planner=planner, reused=complete and counts["owners"] == 0,
                recovered=complete and counts["queue"] > 0)


def pairs(model, runner):
    row = dict(id=TASK, model=model, tools="codex-exec-workspace-write", checks="queue-handoff-v1",
               work="maintenance", order=["routed", "baseline"])
    evidence = {}
    for route in row["order"]:
        with tempfile.TemporaryDirectory(prefix="handoff-") as directory:
            evidence[route] = run(Path(directory).resolve(), model, route, runner, row)
    return [row], {TASK: evidence}
