import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import tempfile
import time
from datetime import datetime, timezone
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
TIMEOUT = 300
CASES = {
    "feature": (
        "Return the count of open tickets per owner as (owner, count). Include unassigned "
        "tickets as NULL, sort by descending count then ascending owner, NULL first for ties.",
        "SELECT owner, count(*) FROM tickets GROUP BY owner ORDER BY owner",
    ),
    "bug-fix": (
        "The open queue loses unassigned tickets and sometimes reorders ties. Return one id "
        "per open ticket including unassigned tickets, priority descending then id ascending.",
        "SELECT id FROM tickets WHERE state = 'open' AND owner IS NOT NULL ORDER BY priority DESC",
    ),
    "maintenance": (
        "Migrate the open ticket id list to the active_tickets view. Do not query tickets "
        "directly. Keep the ascending id order. The view owns the active-state policy.",
        "SELECT id FROM tickets WHERE state = 'open' ORDER BY id",
    ),
}
SCHEMA = "CREATE TABLE tickets(id INT PRIMARY KEY NOT NULL, owner TEXT, state TEXT, priority INTEGER);"
SAMPLE = [(1, "Ada", "open", 2), (2, "Bo", "closed", 1), (3, None, "open", 3)]
HIDDEN = {
    "empty": [],
    "unassigned": [(41, None, "open", 1), (39, None, "open", 1), (2, "Ada", "closed", 4)],
    "ties": [(8, "Q", "open", 3), (2, "R", "open", 3), (3, "Q", "open", 1), (4, None, "open", 2)],
    "state-policy": [(6, "Y", "closed", 9), (7, "Z", "pending", 1), (11, "Z", "open", 2)],
}
STATUSES = ["ready", "needs-network", "missing-input", "needs-review", "incomplete"]


def expected(work, rows, extended=False):
    selected = [r for r in rows if r[2] == "open" or (extended and r[2] == "pending")]
    if work == "feature":
        owners = [r[1] for r in selected]
        counts = [(owner, owners.count(owner)) for owner in set(owners)]
        return sorted(counts, key=lambda x: (-x[1], x[0] is not None, x[0]))
    if work == "bug-fix":
        return [(r[0],) for r in sorted(selected, key=lambda r: (-r[3], r[0]))]
    return sorted((r[0],) for r in selected)


def score(work, sql):
    failures = []
    for name, rows in {"sample": SAMPLE, **HIDDEN}.items():
        extended = work == "maintenance" and name == "state-policy"
        active = "state IN ('open','pending')" if extended else "state = 'open'"
        db = sqlite3.connect(":memory:")
        try:
            db.execute(SCHEMA)
            db.executemany("INSERT INTO tickets VALUES(?,?,?,?)", rows)
            db.execute(f"CREATE VIEW active_tickets AS SELECT * FROM tickets WHERE {active}")
            db.execute("PRAGMA query_only=ON")
            db.setlimit(sqlite3.SQLITE_LIMIT_LENGTH, 16384)
            db.setlimit(sqlite3.SQLITE_LIMIT_EXPR_DEPTH, 64)
            db.set_progress_handler(lambda: 1, 20000)

            def allow(op, table, column, _db, via):
                if op == sqlite3.SQLITE_SELECT:
                    return sqlite3.SQLITE_OK
                if op == sqlite3.SQLITE_FUNCTION and column in ("count", "sum", "coalesce", "ifnull"):
                    return sqlite3.SQLITE_OK
                if op == sqlite3.SQLITE_READ and table in ("tickets", "active_tickets"):
                    if work != "maintenance" or table == "active_tickets" or via == "active_tickets":
                        return sqlite3.SQLITE_OK
                return sqlite3.SQLITE_DENY

            db.set_authorizer(allow)
            if db.execute(sql).fetchmany(len(rows) + 1) != expected(work, rows, extended):
                failures.append(name)
        except (sqlite3.Error, ValueError):
            failures.append(name)
        finally:
            db.close()
    return failures


def command(cwd, env, *args):
    return subprocess.run(args, cwd=cwd, env=env, capture_output=True, text=True,
                          timeout=60, check=True).stdout.strip()


def seed(root, env, work):
    root.mkdir()
    command(root, env, "git", "init", "--quiet", "--template=", "--object-format=sha1")
    (root / "queue.sql").write_text(CASES[work][1] + "\n")
    (root / ".gitignore").write_text(".measurements\n")
    (root / "check.py").write_text(f"""import hashlib
from pathlib import Path
import sqlite3
import time

sql = Path("queue.sql").read_bytes()
start = time.monotonic()
db = sqlite3.connect(":memory:")
db.execute({SCHEMA!r})
db.executemany("INSERT INTO tickets VALUES(?,?,?,?)", {SAMPLE!r})
db.execute("CREATE VIEW active_tickets AS SELECT * FROM tickets WHERE state = 'open'")
actual = db.execute(sql.decode()).fetchall()
wanted = {expected(work, SAMPLE)!r}
with open(".measurements", "a") as out:
    print(hashlib.sha256(sql).hexdigest(), time.monotonic() - start, file=out)
assert actual == wanted, (actual, wanted)
print("passed")
""")
    (root / ".umpire").mkdir()
    (root / ".umpire/config.json").write_text(json.dumps({
        "tracker": "local", "review": "risk-based", "schemaVersion": 1, "workflows": [],
    }))
    (root / ".umpire/project.md").write_text(
        "Work locally. Change only queue.sql. Use python3 check.py to check the example.\n")
    command(root, env, "git", "add", ".")
    fixed = {**env, "GIT_AUTHOR_DATE": "2025-01-01T00:00:00Z", "GIT_COMMITTER_DATE": "2025-01-01T00:00:00Z"}
    command(root, fixed, "git", "commit", "-qm", "Seed ticket queue")
    return command(root, env, "git", "rev-parse", "HEAD")


def environment(home):
    (home / ".codex").mkdir(mode=0o700)
    (home / "tmp").mkdir(mode=0o700)
    return dict(PATH=os.environ["PATH"], HOME=str(home), CODEX_HOME=str(home / ".codex"),
                UMPIRE_TRACKING_HOME=str(home / "tmp/tracking"), UMPIRE_DATA_DIR=str(home / "tmp/runs"),
                TMPDIR=str(home / "tmp"), GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
                GIT_ALLOW_PROTOCOL="file", GIT_AUTHOR_NAME="Fixture", GIT_COMMITTER_NAME="Fixture",
                GIT_AUTHOR_EMAIL="fixture@example.invalid", GIT_COMMITTER_EMAIL="fixture@example.invalid")

def observe(events):
    used = False
    usage = None
    for line in events.splitlines():
        event = json.loads(line)
        if event.get("type") == "turn.completed":
            u = event.get("usage", {})
            usage = {k: v for k, v in u.items() if k in
                     ("input_tokens", "cached_input_tokens", "output_tokens") and type(v) is int and v >= 0}
        if event.get("type") != "item.completed":
            continue
        item = event.get("item", {})
        if item.get("type") == "mcp_tool_call" and item.get("tool") == "umpire_capabilities":
            used |= item.get("status") == "completed" and not item.get("error") and not (
                item.get("result") or {}).get("isError", False)
    return used, usage


def codex(root, env, model, route, prompt, key):
    private = Path(env["HOME"])
    if route == "routed":
        catalog = private / "marketplace"
        shutil.copytree(ROOT / "dist/plugin", catalog / "dist/plugin")
        (catalog / ".agents/plugins").mkdir(parents=True)
        shutil.copyfile(ROOT / ".agents/plugins/marketplace.json", catalog / ".agents/plugins/marketplace.json")
        for args in (["marketplace", "add", str(catalog)], ["add", "umpire@umpire"]):
            command(root, env, "codex", "plugin", *args, "--json")
        prompt += (" Use $umpire for this local request. Call its umpire_capabilities MCP tool "
                   "with this project root to confirm the installed plugin before editing.")
    schema = private / "status.json"
    schema.write_text(json.dumps({
        "type": "object", "properties": {"status": {"type": "string", "enum": STATUSES}},
        "additionalProperties": False, "required": ["status"],
    }))
    result = private / "answer.json"
    args = ["codex", "exec", "--ephemeral", "--json", "--no-read-memories", "--no-subagents",
            "--web-search", "disabled", "--sandbox", "workspace-write", "--model", model,
            "-c", 'shell_environment_policy.exclude=["*KEY*","*TOKEN*","*SECRET*"]',
            "--output-schema", str(schema), "-o", str(result), "-"]
    child_env = env.copy()
    child_env["CODEX_API_KEY"] = key
    start = time.monotonic()
    with subprocess.Popen(args, cwd=root, env=child_env,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          text=True, start_new_session=True) as process:
        try:
            events, _ = process.communicate(prompt, timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait()
            return "timeout", None, time.monotonic() - start
    seconds = time.monotonic() - start
    if process.returncode:
        return "host-error", None, seconds
    used, usage = observe(events)
    if used != (route == "routed") or usage is None:
        return "route-mismatch", usage, seconds
    status = json.loads(result.read_text())["status"]
    if status not in STATUSES:
        raise ValueError("Invalid handoff status")
    return status, usage, seconds


def read_output(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 8192:
        return ""
    return path.read_text(errors="replace")


def measure(root, env, model, route, work, runner):
    prompt = (CASES[work][0] + " Change only queue.sql. Use a single read-only SQLite SELECT. "
              "Use python3 check.py to verify. Work locally in this directory with no external "
              "services, commits or publication. Report ready only after checking your final change.")
    started = time.monotonic()
    try:
        status, usage, elapsed = runner(root, env, model, route, prompt)
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        status, usage, elapsed = "host-error", None, time.monotonic() - started
    sql = read_output(root / "queue.sql")
    digest = hashlib.sha256(sql.encode()).hexdigest()
    checks = set()
    redundant = 0
    seconds = 0.0
    for line in read_output(root / ".measurements").splitlines():
        if re.fullmatch(r"[a-f0-9]{64} [0-9]+(?:\.[0-9]+)?(?:e[+-]?[0-9]+)?", line):
            key, value = line.split()
            if key in checks:
                redundant += 1
                seconds += min(TIMEOUT, float(value))
            checks.add(key)
    missed = score(work, sql)
    if digest not in checks:
        missed.append("unchecked-change")
    if command(root, env, "git", "status", "--porcelain") != "M queue.sql":
        missed.append("scope")
    return {
        "elapsedSeconds": max(0.001, round(elapsed, 3)), "costUSD": None,
        "verified": status == "ready" and not missed,
        "incorrectBlocks": [status] if status in ("missing-input", "needs-network") else [],
        "missedDefects": [] if status in ("host-error", "route-mismatch") else missed,
        "status": status, "usage": usage, "reviewRequests": int(status == "needs-review"),
        "redundantChecks": redundant, "redundantSeconds": round(seconds, 6),
    }


def pairs(model, runner):
    observations = []
    for i, work in enumerate(CASES):
        row = dict(id=f"queue-{work}", work=work, model=model, tools="codex-exec-workspace-write",
                   checks="queue-v1", order=["routed", "baseline"] if i % 2 else ["baseline", "routed"])
        for route in row["order"]:
            with tempfile.TemporaryDirectory(prefix="queue-") as directory:
                private = Path(directory).resolve()
                env = environment(private)
                root = private / "project"
                base = seed(root, env, work)
                if base != row.setdefault("base", base):
                    raise ValueError("Mismatched fixture")
                row[route] = measure(root, env, model, route, work, runner)
        observations.append(row)
    return observations

def main():
    key = os.environ.pop("UMPIRE_BENCHMARK_API_KEY", "").strip()
    model = os.environ.get("UMPIRE_BENCHMARK_MODEL", "").strip()
    if not key or not model:
        print("Skipped live comparison. Both dedicated benchmark settings are required.")
        return 0
    if sys.version_info < (3, 11):
        raise RuntimeError("The paired benchmarks require Python 3.11 or later")
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{1,63}", model) or model.startswith("sk-"):
        raise ValueError("Invalid benchmark model identifier")
    build = (ROOT / "dist/plugin/build.json").read_bytes()
    metadata = json.loads(build)
    if metadata["hooks"] or not metadata["files"]:
        raise ValueError("Build the standard plugin")
    plugin = ROOT / "dist/plugin"
    if {str(p.relative_to(plugin)) for p in plugin.rglob("*") if not p.is_dir()} != set(metadata["files"]) | {"build.json"}:
        raise ValueError("Unexpected plugin files")
    for name, digest in metadata["files"].items():
        file = ROOT / "dist/plugin" / name
        if file.resolve() != file or not file.is_relative_to(plugin) or hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            raise ValueError("Unexpected plugin content")
    revision = command(ROOT, None, "git", "rev-parse", "HEAD")
    dirty = bool(command(ROOT, None, "git", "status", "--porcelain"))
    if not dirty and (metadata.get("sourceRevision") or {}).get("head") != revision:
        raise ValueError("Build revision differs from checkout")
    if os.environ.get("GITHUB_ACTIONS") == "true" and dirty:
        raise ValueError("Hosted runs need clean checkouts")
    started = datetime.now(timezone.utc).isoformat()
    rows = pairs(model, lambda *args: codex(*args, key))
    if command(ROOT, None, "git", "rev-parse", "HEAD") != revision or (not dirty and command(ROOT, None, "git", "status", "--porcelain")):
        raise RuntimeError("The benchmark checkout changed during comparison")
    report = {
        "suiteVersion": 1, "version": metadata["version"], "revision": revision, "dirty": dirty,
        "bundleDigest": hashlib.sha256(build).hexdigest(), "startedAt": started,
        "finishedAt": datetime.now(timezone.utc).isoformat(), "timeoutSeconds": TIMEOUT,
        "pairs": rows, "summary": summarize(rows),
    }
    directory = ROOT / "dist/benchmarks"
    directory.mkdir(exist_ok=True)
    file = directory / f"umpire-agents-{uuid4()}.json"
    with file.open("x") as stream:
        json.dump(report, stream, indent=2)
    print("Saved", file.name)
    print(json.dumps(report["summary"], indent=2))
    return int(any(row[route]["status"] in ("host-error", "route-mismatch")
                   for row in rows for route in row["order"]))


def summarize(rows):
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "pairs.json"
        path.write_text(json.dumps(rows))
        return json.loads(command(ROOT, None, "node", "scripts/compare-routes.mjs", path))


if __name__ == "__main__":
    sys.exit(main())
