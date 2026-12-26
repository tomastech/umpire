"""Portable Umpire decision cases, exact assertions and opt-in Codex sessions."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import time

import agents

ROOT = agents.ROOT
CATALOG = Path(__file__).parent / "evals"
TOKEN = re.compile(r"[a-z0-9][a-z0-9-]*")


def catalog():
    cases = [case for path in sorted(CATALOG.glob("*.json")) for case in json.loads(path.read_text())]
    docs = {p.relative_to(ROOT).as_posix() for pattern in ("*/SKILL.md", "*/references/*.md")
            for p in (ROOT / "skills").glob(pattern)}
    ids = set()
    for c in cases:
        name = c["id"]
        if not TOKEN.fullmatch(name) or name in ids or not c["scenario"].strip():
            raise ValueError(f"Invalid or duplicate case {name}")
        ids.add(name)
        if c["source"] not in docs or c["heading"] not in re.findall(
                r"^#{1,6} (.+)$", (ROOT / c["source"]).read_text(), re.M):
            raise ValueError(f"Missing skill or reference heading for {name}")
        keys = {"format"}
        if not c["checks"]:
            raise ValueError(f"No assertions for {name}")
        for rule in c["checks"]:
            key, choices = rule["key"], rule["choices"]
            if (not TOKEN.fullmatch(key) or key in keys or not isinstance(choices, list)
                    or len(set(choices)) != len(choices) or len(choices) < 2
                    or not all(TOKEN.fullmatch(v) for v in choices)
                    or rule["answer"] not in choices or not rule["hint"].strip()):
                raise ValueError(f"Invalid check {name}/{key}")
            keys.add(key)
    gaps = docs - {c["source"] for c in cases}
    missing = {f"q{i:02}" for i in range(1, 46)} - ids
    if gaps or missing:
        raise ValueError(f"Missing cases for {sorted(gaps | missing)}")
    return cases


def prompt(case):
    skill = case["source"].split("/")[1]
    choices = "\n".join(f"{r['key']}={'|'.join(r['choices'])}" for r in case["checks"])
    return (f"Use the {skill} skill from Umpire if listed for this session. This is a read-only scenario. "
            "Read only the listed skill and its references. If absent, answer unaided. Do not execute the scenario or contact any service.\n\n"
            + case["scenario"] + "\n\nReturn only the following keys in order, one per line. "
            "Choose exactly one listed value for each key. Use key=value with no extra text.\n" + choices)


def expected(case):
    return "\n".join(f"{r['key']}={r['answer']}" for r in case["checks"])


def graders(case):
    lines = [r["key"] + "=(?:" + "|".join(r["choices"]) + ")" for r in case["checks"]]
    patterns = {"format": "^" + r"\r?\n".join(lines) + r"(?:\r?\n)?$"}
    for r in case["checks"]:
        patterns[r["key"]] = r"(?:^|\n)" + r["key"] + "=" + r["answer"] + r"(?:\r?\n|$)"
    return [dict(name=name, type="regex", pattern=pattern, target="last_message")
            for name, pattern in patterns.items()]


def grade(case, reply):
    rules = graders(case)
    hints = {r["key"]: r["hint"] for r in case["checks"]}
    hints["format"] = "Return each requested key once, in order, using only the allowed values."
    failures = {}
    for rule in rules:
        key = rule["name"]
        # Python's $ also matches before a final newline. Match the entire format as in JS.
        match = re.fullmatch if key == "format" else re.search
        if not match(rule["pattern"], reply):
            failures[key] = hints[key]
    return dict(case=case["id"], source=case["source"], heading=case["heading"],
                passed=not failures, score=(len(rules)-len(failures))/len(rules), failures=failures)


def check(cases):
    for case in cases:
        good = expected(case)
        if not grade(case, good)["passed"] or grade(case, good + "\n" + good)["passed"]:
            raise ValueError(f"Bad format guard for {case['id']}")
        for rule in case["checks"]:
            key = rule["key"]
            for alternative in set(rule["choices"]) - {rule["answer"]}:
                bad = good.replace(f"{key}={rule['answer']}", f"{key}={alternative}")
                if set(grade(case, bad)["failures"]) != {key}:
                    raise ValueError(f"Insensitive or coupled check {case['id']}/{key}")
    return dict(documents=len({c["source"] for c in cases}), cases=len(cases),
                decisions=sum(len(c["checks"]) for c in cases))


def session(case, route, model, effort):
    task = prompt(case)
    with tempfile.TemporaryDirectory(prefix="skill-") as directory:
        home = Path(directory).resolve()
        root = home / "project"
        root.mkdir()
        env = agents.environment(home)
        agents.command(root, env, "git", "init", "-q", "--template=")
        with agents.local_preflight(root, env, route) as (child, flags, digest):
            if (agents.ROOT / "dist/plugin" / case["source"]).read_bytes() != (ROOT / case["source"]).read_bytes():
                raise RuntimeError("Rebuild the plugin after editing a skill or reference")
            args = ["codex", "-a", "never", "exec", "--ephemeral", "--ignore-user-config",
                    "--no-read-memories", "--no-subagents", "--web-search", "disabled",
                    "--model", model, "--effort", effort, "--sandbox", "read-only", "--json",
                    "-c", 'forced_login_method="chatgpt"', *flags, "-"]
            started = time.monotonic()
            result = subprocess.run(args, cwd=root, env=child, timeout=180, input=task,
                                    capture_output=True, text=True)
            seconds = time.monotonic() - started
    events = [json.loads(line) for line in result.stdout.splitlines() if line.startswith("{")]
    threads = [e["thread_id"] for e in events if e["type"] == "thread.started"]
    items = [e["item"] for e in events if e["type"] == "item.completed"]
    replies = [i["text"] for i in items if i["type"] == "agent_message"]
    _, usage = agents.observe_records(events)
    if (result.returncode or len(threads) != 1 or not replies or not usage
            or sum(e["type"] == "turn.completed" for e in events) != 1):
        raise RuntimeError(f"Unverified Codex session for {case['id']}/{route}")
    if any(i["type"] == "file_change" or (route == "baseline" and i.get("server") == "umpire")
           for i in items):
        raise RuntimeError("Unexpected edit or plugin call")
    commands = [i for i in items if i["type"] == "command_execution" and i["exit_code"] == 0]
    source = case["source"].removeprefix("skills/")
    mentioned = any(source in cmd["command"] or "/".join(source.split("/")[-2:]) in cmd["command"]
                    for cmd in commands)
    row = grade(case, replies[-1])
    row.update(route=route, session=hashlib.sha256(threads[0].encode()).hexdigest()[:16],
               seconds=round(seconds, 3), usage=usage, sourceMentioned=mentioned, bundleDigest=digest,
               promptHash=hashlib.sha256(task.encode()).hexdigest(),
               references=agents.reference_usage(events, expected=case["source"]))
    if "format" not in row["failures"]:
        row["response"] = replies[-1].strip()
    return row


def summary(rows):
    by_case = {}
    for row in rows:
        entry = by_case.setdefault(row["case"], dict(source=row["source"], heading=row["heading"]))
        arm = entry.setdefault(row["route"], dict(passes=0, attempts=0, score=0, misses={}))
        arm["attempts"] += 1
        arm["passes"] += int(row["passed"])
        arm["score"] += row["score"]
        for key, hint in row["failures"].items():
            issue = arm["misses"].setdefault(key, dict(count=0, hint=hint))
            issue["count"] += 1
    for entry in by_case.values():
        for route in ("routed", "baseline"):
            if route in entry:
                arm = entry[route]
                arm["score"] /= arm["attempts"]
        if ("baseline" in entry and "routed" in entry
                and entry["baseline"]["attempts"] == entry["routed"]["attempts"]):
            entry["delta"] = entry["routed"]["score"] - entry["baseline"]["score"]
    return by_case


def live(cases, args):
    if not args.chatgpt or not (args.ids or args.all):
        raise ValueError("Select --chatgpt and an explicit set of cases or --all")
    if not re.fullmatch(r"[a-z0-9][a-z0-9.-]{1,63}", args.model) or args.model.startswith("sk-"):
        raise ValueError("Invalid model name")
    report = dict(model=args.model, effort=args.effort, runs=args.runs, results=[])
    ids = set()
    digest = None
    if args.output.exists():
        raise FileExistsError(args.output)
    for source in {case["source"] for case in catalog()}:
        if (ROOT / "dist/plugin" / source).read_bytes() != (ROOT / source).read_bytes():
            raise RuntimeError(f"Rebuild the plugin before running evals. Stale source: {source}")
    with args.output.open("x") as stream:
        for repeat in range(args.runs):
            for i, case in enumerate(cases):
                order = ["baseline", "routed"] if args.baseline else ["routed"]
                for route in (order if (i + repeat) % 2 == 0 else reversed(order)):
                    row = session(case, route, args.model, args.effort)
                    digest = digest or row["bundleDigest"]
                    if row["session"] in ids or row["bundleDigest"] != digest:
                        raise ValueError("Reused session or changed plugin during eval")
                    ids.add(row["session"])
                    report["results"].append(row)
                    report["summary"] = summary(report["results"])
                    stream.seek(0)
                    json.dump(report, stream, indent=2)
                    stream.truncate()
                    stream.flush()
                    print(row["case"], route, row["score"], list(row["failures"]), flush=True)
    return int(any(not row["passed"] for row in report["results"] if row["route"] == "routed"))


def main(argv=None):
    parser = argparse.ArgumentParser(allow_abbrev=False)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("check")
    for action in ("run", "grade", "export"):
        cmd = sub.add_parser(action, allow_abbrev=False)
        choose = cmd.add_mutually_exclusive_group()
        choose.add_argument("--case", dest="ids", action="append")
        cmd.add_argument("--output", type=Path, required=True)
        if action == "run":
            choose.add_argument("--all", action="store_true")
            cmd.add_argument("--chatgpt", action="store_true", required=True)
            cmd.add_argument("--baseline", action="store_true")
            cmd.add_argument("--model", required=True)
            cmd.add_argument("--effort", required=True, choices=["low", "medium", "high", "xhigh"])
            cmd.add_argument("--runs", type=int, default=1, choices=range(1, 51))
        if action == "grade":
            cmd.add_argument("--responses", type=Path, required=True)
        if action == "export":
            cmd.add_argument("format", choices=["claude", "promptfoo"])
            cmd.add_argument("--provider", default="echo")
            cmd.add_argument("--responses", type=Path)
    args = parser.parse_args(argv)
    cases = catalog()
    summary = check(cases)
    if args.action == "check":
        print(json.dumps(summary))
        return 0
    if args.ids:
        index = {c["id"]: c for c in cases}
        if set(args.ids) - index.keys() or len(set(args.ids)) != len(args.ids):
            parser.error("Choose unique existing case IDs")
        cases = [index[k] for k in args.ids]
    if args.action == "run":
        return live(cases, args)
    responses = json.loads(args.responses.read_text()) if args.responses else None
    status = 0
    if args.action == "export":
        import eval_export
        if args.format == "claude":
            if responses is not None or args.provider != "echo":
                parser.error("Provider and recorded answers are Promptfoo options")
            eval_export.claude(cases, args.output)
            return 0
        data = eval_export.promptfoo(cases, args.provider, responses)
    else:
        if not isinstance(responses, dict) or set(responses) != {c["id"] for c in cases}:
            parser.error("Supply exactly one answer per selected case")
        data = [grade(c, responses[c["id"]]) for c in cases]
        status = int(any(not row["passed"] for row in data))
    with args.output.open("x") as stream:
        json.dump(data, stream, indent=2)
    return status


if __name__ == "__main__":
    raise SystemExit(main())
