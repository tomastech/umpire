import argparse
from contextlib import contextmanager
from functools import cache
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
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
    return observe_records([json.loads(line) for line in events.splitlines()])


def observe_records(records):
    used = False
    usage = None
    for event in records:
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


def unwrap(text):
    text = text.strip()
    for _ in range(2):
        try:
            parts = shlex.split(text)
        except ValueError:
            return None
        if (len(parts) != 3 or parts[1] not in ("-c", "-lc") or
                Path(parts[0]).name not in ("bash", "sh", "zsh", "lean-ctx")):
            break
        text = parts[2].strip()
    return text


def task_receipt(root, item):
    if item.get("exit_code") != 0:
        return None
    command = unwrap(item.get("command", ""))
    if not command or re.search(r"[;&|<>\n`]|\$\(", command):
        return None
    try:
        parts = shlex.split(command)
        receipt = json.loads(item.get("aggregated_output") or "")
    except ValueError:
        return None
    if not isinstance(receipt, dict) or receipt.get("projectRoot") != str(root):
        return None
    if parts and Path(parts[0]).name == "umpire":
        parts = parts[1:]
    elif len(parts) >= 2 and Path(parts[0]).name == "bun" and parts[1].endswith("/runtime/cli.js"):
        parts = parts[2:]
    else:
        return None
    key = receipt.get("id")
    if len(parts) < 3 or parts[0] != "track" or not key or parts[2] != key:
        return None
    if parts[1] == "start" and receipt.get("ready") is True and receipt.get("state") == "open":
        return "start", key
    if parts[1] == "finish" and receipt.get("state") == "closed":
        return "finish", key


def workflow_events(root, records):
    for event in records:
        item = event.get("item") or {}
        kind = item.get("type")
        if event.get("type") in ("turn.started", "turn.completed"):
            yield "turn", None
        if kind == "file_change" and event.get("type") in ("item.started", "item.completed"):
            paths = [root / change["path"] for change in item.get("changes", [])]
            if not paths or any(path.resolve().is_relative_to(root) for path in paths):
                yield "edit", None
        if event.get("type") != "item.completed":
            continue
        if kind == "command_execution":
            if receipt := task_receipt(root, item):
                yield receipt
        if kind != "mcp_tool_call" or item.get("server") != "umpire":
            continue
        result = item.get("result") or {}
        if item.get("status") != "completed" or item.get("error") or result.get("isError"):
            continue
        data = (result.get("structured_content") or result.get("structuredContent") or {}).get("data") or {}
        args = item.get("arguments") or {}
        if item.get("tool") == "umpire_capabilities" and data.get("projectRoot") == str(root):
            yield "access", None
        if item.get("tool") != "umpire_show_task" or args.get("projectRoot") != str(root):
            continue
        requested = {ref.get("id") for ref in args.get("items", [args])}
        for card in data.get("items", [data]):
            if card.get("id") and card["id"] in requested and card.get("state") in ("open", "closed"):
                yield card["state"], card["id"]


def implementation_trace(root, records):
    shown, closing = set(), set()
    pending = set()
    started = None
    edited = connected = False
    for action, key in workflow_events(root, records):
        if action == "access":
            connected = True
        elif action == "turn":
            if closing:
                return False
            started = None
            pending.clear()
        elif action == "open" and connected:
            shown.add(key)
            started = None
            pending.add(key)
        elif action == "start":
            if key not in shown or pending and key not in pending:
                return False
            started = key
            pending.clear()
        elif action == "edit":
            if not started:
                return False
            edited = True
        elif action == "finish":
            if key not in shown:
                return False
            closing.add(key)
            shown.remove(key)
            if started == key:
                started = None
        elif action == "closed":
            closing.discard(key)
    return edited and not closing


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
                   "with this project root to confirm the installed plugin before editing. "
                   "Leave the task open for operator acceptance after local checks.")
    child_env = env.copy()
    child_env["CODEX_API_KEY"] = key
    status, records, seconds = execute(root, child_env, model, prompt, [])
    used, usage = observe_records(records)
    if status in STATUSES and (used != (route == "routed") or usage is None or
                               (route == "routed" and status == "ready" and not implementation_trace(root, records))):
        return "route-mismatch", usage, seconds
    return status, usage, seconds


def execute(root, env, model, prompt, options):
    private = Path(env["HOME"])
    schema = private / "status.json"
    schema.write_text(json.dumps({
        "type": "object", "properties": {"status": {"type": "string", "enum": STATUSES}},
        "additionalProperties": False, "required": ["status"],
    }))
    result = private / "answer.json"
    args = ["codex", *(["-a", "never"] if options else []), "exec", *options,
            "--ephemeral", "--json", "--no-read-memories", "--no-subagents",
            "--web-search", "disabled", "--sandbox", "workspace-write", "--model", model,
            "-c", 'shell_environment_policy.exclude=["*KEY*","*TOKEN*","*SECRET*"]',
            "--output-schema", str(schema), "-o", str(result), "-"]
    start = time.monotonic()
    with subprocess.Popen(args, cwd=root, env=env,
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          text=True, start_new_session=True) as process:
        try:
            events, _ = process.communicate(prompt, timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait()
            return "timeout", [], time.monotonic() - start
    seconds = time.monotonic() - start
    if process.returncode:
        return "host-error", [], seconds
    status = json.loads(result.read_text())["status"]
    if status not in STATUSES:
        raise ValueError("Invalid handoff status")
    return status, [json.loads(line) for line in events.splitlines()], seconds


def validate_bundle(plugin):
    build = (plugin / "build.json").read_bytes()
    metadata = json.loads(build)
    if metadata["hooks"] or not metadata["files"]:
        raise ValueError("Build the standard plugin")
    if {str(p.relative_to(plugin)) for p in plugin.rglob("*") if not p.is_dir()} != set(metadata["files"]) | {"build.json"}:
        raise ValueError("Unexpected plugin files")
    for name, digest in metadata["files"].items():
        file = plugin / name
        if file.resolve() != file or not file.is_relative_to(plugin) or hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            raise ValueError("Unexpected plugin content")
    return build


@cache
def tokenizer(name):
    if not name:
        return None
    if name != "o200k_base":
        raise ValueError("Unsupported benchmark tokenizer")
    import tiktoken
    return tiktoken.get_encoding(name)


@contextmanager
def local_preflight(root, env, route, *, plugin=None):
    if os.environ.get("CI") or os.environ.get("GITHUB_ACTIONS"):
        raise RuntimeError("ChatGPT sign-in is only available for explicit local runs")
    if route not in ("baseline", "routed"):
        raise ValueError("Invalid benchmark route")
    tokenizer(os.environ.get("UMPIRE_BENCHMARK_TOKENIZER"))
    profile = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex").resolve()
    child = {k: v for k, v in env.items() if k in (
        "HOME", "PATH", "TMPDIR", "UMPIRE_TRACKING_HOME", "UMPIRE_DATA_DIR",
        "GIT_AUTHOR_NAME", "GIT_COMMITTER_NAME", "GIT_AUTHOR_EMAIL", "GIT_COMMITTER_EMAIL",
    )}
    child.update(CODEX_HOME=str(profile), GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1",
                 GIT_ALLOW_PROTOCOL="file", LANG="en_US.UTF-8", TERM="dumb", NO_COLOR="1", TZ="UTC")
    for name in ("codex", "node", "python3", "bun", "git"):
        if not shutil.which(name, path=child["PATH"]):
            raise RuntimeError(f"Missing benchmark executable on PATH: {name}")
    auth = subprocess.run(["codex", "login", "status"], cwd=root, env=child,
                          capture_output=True, text=True, timeout=15)
    if auth.returncode or "Logged in using ChatGPT" not in auth.stdout + auth.stderr:
        raise RuntimeError("Run codex login with ChatGPT before using --chatgpt")

    plugin = plugin or ROOT / "dist/plugin"
    build = validate_bundle(plugin)
    version = json.loads(build)["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Invalid plugin version")
    cache = profile / "plugins/cache"
    cache.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="umpire-bench-", dir=cache) as tmp:
        catalog = Path(tmp)
        staged = catalog / "umpire" / version
        shutil.copytree(plugin, staged, symlinks=True)
        if validate_bundle(staged) != build:
            raise RuntimeError("Benchmark bundle changed while staging")
        market = json.loads((ROOT / ".agents/plugins/marketplace.json").read_text())
        market["name"] = catalog.name
        market["plugins"][0]["source"]["path"] = "./umpire/" + version
        index = catalog / ".agents/plugins/marketplace.json"
        index.parent.mkdir(parents=True)
        index.write_text(json.dumps(market))
        routed = route == "routed"
        settings = ["-c", "plugins.umpire@umpire.enabled=false",
                    "-c", f'marketplaces.{catalog.name}={{source_type="local",source={json.dumps(tmp)}}}',
                    "-c", f"plugins.umpire@{catalog.name}.enabled={str(routed).lower()}"]
        servers = json.loads(command(root, child, "codex", "mcp", "list", "--json", *settings))
        active = [s for s in servers if s["name"] == "umpire" and s["enabled"]]
        if len(active) != int(routed) or (active and
                active[0]["transport"]["args"] != [str(staged / "runtime/server.js")]):
            raise RuntimeError("Codex did not select the expected benchmark plugin")
        yield child, settings, hashlib.sha256(build).hexdigest()


def reference_usage(records, plugin=None, expected="skills/umpire/SKILL.md"):
    plugin = plugin or ROOT / "dist/plugin"
    owners = {}
    for pattern in ("*/SKILL.md", "*/references/*.md"):
        for path in (plugin / "skills").glob(pattern):
            name = path.relative_to(plugin).as_posix()
            for line in path.read_text().splitlines():
                if len(line) >= 32 and owners.setdefault(line, name) != name:
                    owners[line] = None
    encoder = tokenizer(os.environ.get("UMPIRE_BENCHMARK_TOKENIZER"))
    sources = {}
    seen = set()
    for event in records:
        item = event.get("item") or {}
        if (event.get("type") != "item.completed" or item.get("type") != "command_execution"
                or item.get("exit_code") != 0):
            continue
        found = set()
        for line in (item.get("aggregated_output") or "").splitlines():
            name = owners.get(line)
            if not name:
                continue
            row = sources.setdefault(name, dict(reads=0, matchedBytes=0, repeatedBytes=0,
                                                estimatedTokens=0 if encoder else None))
            row["reads"] += int(name not in found)
            found.add(name)
            size = len(line.encode())
            row["matchedBytes"] += size
            if line in seen:
                row["repeatedBytes"] += size
            seen.add(line)
            if encoder:
                row["estimatedTokens"] += len(encoder.encode_ordinary(line))
    return dict(sources=sources, tokenizer=encoder.name if encoder else None,
                additionalSources=sorted(set(sources) - {expected}))


def chatgpt_runner(effort="low", proof=None, observer=None):
    seen = set()
    commands = []
    edits = 0

    def checks(command):
        attempts = [(code, edit) for text, code, edit in commands if text == command]
        return dict(attempts=len(attempts), failures=sum(code != 0 for code, _ in attempts),
                    retriesAfterObservedEdit=sum(a != b for (_, a), (_, b) in zip(attempts, attempts[1:])),
                    finalCheck=bool(commands and commands[-1] == (command, 0, edits)))

    def run(root, env, model, route, prompt):
        nonlocal edits
        commands.clear()
        edits = 0
        routed = route == "routed"
        preflight = time.monotonic()
        with local_preflight(root, env, route) as (child, settings, digest):
            preflight_ms = (time.monotonic() - preflight) * 1000
            options = ["--ignore-user-config", "--effort", effort,
                       "-c", 'forced_login_method="chatgpt"', *settings]
            if routed:
                options += ["-c", 'developer_instructions="Use $umpire for this local request. '
                            'Call its umpire_capabilities MCP tool with this projectRoot and '
                            'accessOnly: true to confirm the installed plugin before editing. '
                            'Leave the task open for operator acceptance. Run any required final check last."']
            started = datetime.now(timezone.utc).isoformat()
            status, records, seconds = execute(root, child, model, prompt, options)
            finished = datetime.now(timezone.utc).isoformat()

        sessions = [e.get("thread_id") for e in records if e.get("type") == "thread.started"]
        session = hashlib.sha256(sessions[0].encode()).hexdigest()[:16] if len(sessions) == 1 and sessions[0] else None
        used, usage = observe_records(records)
        valid = session and session not in seen and sum(e.get("type") == "turn.completed" for e in records) == 1
        seen.add(session)
        valid = valid and usage and {"input_tokens", "output_tokens"} <= usage.keys()
        connected = False
        count = 0
        for event in records:
            if event.get("type") != "item.completed":
                continue
            item = event["item"]
            if item["type"] == "file_change":
                edits += 1
                if routed and not connected:
                    valid = False
            if item["type"] == "command_execution":
                count += 1
                commands.append((unwrap(item["command"]), item["exit_code"], edits))
            if item["type"] != "mcp_tool_call" or item.get("server") != "umpire":
                continue
            if not routed:
                valid = False
            if item.get("tool") == "umpire_capabilities":
                data = (((item.get("result") or {}).get("structured_content") or {}).get("data") or {})
                connected |= (item.get("status") == "completed" and not item.get("error")
                              and (item.get("arguments") or {}).get("accessOnly") is True
                              and data.get("projectRoot") == str(root) and "prerequisites" not in data
                              and data.get("writesEnabled") is False and data.get("tracker") == "local"
                              and data.get("workflows") == [])
        if routed and status == "ready":
            valid = valid and implementation_trace(root, records)
        if status in STATUSES and (not valid or used != routed or connected != routed):
            status = "route-mismatch"
        if proof:
            proof(dict(session=session, route=route, capability=connected, registered=routed,
                       startedAt=started, finishedAt=finished, elapsedSeconds=round(seconds, 3),
                       promptHash=hashlib.sha256(prompt.encode()).hexdigest(), bundleDigest=digest,
                       commands=count, usage=usage, status=status, references=reference_usage(records),
                       preflightMs=round(preflight_ms, 3)))
        if observer:
            observer(root, records)
        return status, usage, seconds

    run.checks = checks
    run.checked = lambda command: checks(command)["finalCheck"]
    return run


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

def main(argv=()):
    parser = argparse.ArgumentParser(description="Run matched Codex sessions against the local Umpire build.")
    parser.add_argument("--chatgpt", action="store_true", help="Use the local Codex ChatGPT login")
    parser.add_argument("--model")
    parser.add_argument("--effort", choices=["low", "medium", "high", "xhigh"])
    parser.add_argument("--suite", choices=["queue", "replays", "handoff", "all"])
    options = parser.parse_args(argv)
    if not options.chatgpt and (options.model or options.effort or options.suite):
        parser.error("--model, --effort and --suite require --chatgpt")
    if options.chatgpt:
        if os.environ.get("CI") or os.environ.get("GITHUB_ACTIONS"):
            parser.error("--chatgpt is local only")
        if not options.model or not options.effort:
            parser.error("--chatgpt requires --model and --effort")
    key = os.environ.pop("UMPIRE_BENCHMARK_API_KEY", "").strip()
    model = options.model or os.environ.get("UMPIRE_BENCHMARK_MODEL", "").strip()
    if not options.chatgpt and (not key or not model):
        print("Skipped live comparison. Both dedicated benchmark settings are required.")
        return 0
    if sys.version_info < (3, 11):
        raise RuntimeError("The paired benchmarks require Python 3.11 or later")
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{1,63}", model) or model.startswith("sk-"):
        raise ValueError("Invalid benchmark model identifier")
    build = validate_bundle(ROOT / "dist/plugin")
    metadata = json.loads(build)
    revision = command(ROOT, None, "git", "rev-parse", "HEAD")
    dirty = bool(command(ROOT, None, "git", "status", "--porcelain"))
    if not dirty and (metadata.get("sourceRevision") or {}).get("head") != revision:
        raise ValueError("Build revision differs from checkout")
    if os.environ.get("GITHUB_ACTIONS") == "true" and dirty:
        raise ValueError("Hosted runs need clean checkouts")
    started = datetime.now(timezone.utc).isoformat()
    local = {}
    if options.chatgpt:
        suite = options.suite or "queue"
        if suite in ("replays", "all"):
            import replays
            replays.preflight()
        local = dict(login="ChatGPT", effort=options.effort, suite=suite, sessions=[], evidence={})
        runner = chatgpt_runner(options.effort, local["sessions"].append)
        rows = pairs(model, runner) if suite in ("queue", "all") else []
        for name in ("replays", "handoff"):
            if suite in (name, "all"):
                more, evidence = __import__(name).pairs(model, runner)
                rows.extend(more)
                local["evidence"].update(evidence)
        if any(s["bundleDigest"] != hashlib.sha256(build).hexdigest() for s in local["sessions"]):
            raise RuntimeError("The benchmark bundle changed during comparison")
    else:
        rows = pairs(model, lambda *args: codex(*args, key))
    if command(ROOT, None, "git", "rev-parse", "HEAD") != revision or (not dirty and command(ROOT, None, "git", "status", "--porcelain")):
        raise RuntimeError("The benchmark checkout changed during comparison")
    report = {
        "suiteVersion": 1, "version": metadata["version"], "revision": revision, "dirty": dirty,
        "bundleDigest": hashlib.sha256(build).hexdigest(), "startedAt": started,
        "finishedAt": datetime.now(timezone.utc).isoformat(), "timeoutSeconds": TIMEOUT,
        "pairs": rows, "summary": summarize(rows), **local,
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
    sys.exit(main(sys.argv[1:]))
