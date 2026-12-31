"""Opt-in paired feature discovery with fresh read-only agents and fixed browser probes."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import statistics
import subprocess
import tempfile
import time

import agents

ROOT = agents.ROOT
MAP = Path(".umpire/fast-paths")
CASES = {
    "calendar": ("dashboard-calendar-week", "The board still includes last week's work after advancing the calendar."),
    "projects": ("dashboard-project-switch", "Switching projects failed and the previous board vanished."),
    "team": ("dashboard-team-picker", "On a phone the +110 list extends off screen."),
    "review": ("inline-pr-link-fallback", "The PR link goes nowhere after desktop review refuses to open."),
    "search": ("dashboard-search", "My filter disappears when I dismiss the task with Escape."),
    "reader": ("reader-details", "As a reader I can't expand the client details."),
    "shared": ("fallback", "Board cards are stale after changing weeks. The shared dashboard markup changed."),
    "stale": ("fallback", "Next week button"),
    "ambiguous": ("fallback", "The dashboard button is broken."),
}
IMAGE = ROOT / "plugin/assets/umpire-dashboard.png"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prepare(home, case):
    env = agents.environment(home)
    root = home / "project"
    root.mkdir()
    agents.command(root, env, "git", "init", "-q", "--template=")
    (root / MAP).mkdir(parents=True)
    for file in sorted((ROOT / MAP).glob("*.json")):
        entry = json.loads(file.read_bytes())
        feature = entry.get("feature")
        if not feature or (case == "reader") != (entry["id"] == "reader-details"):
            continue
        for path in [*feature["sources"], feature["test"], feature["fixture"]]:
            source = (ROOT / path).resolve()
            if Path(path).is_absolute() or ".." in Path(path).parts or source != ROOT / path or not source.is_file():
                raise ValueError("Invalid fixture path")
            target = root / path
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
        feature.pop("role", None)
        feature["aliases"] = [*feature.get("aliases", []), *feature.pop("symptoms", [])]
        (root / MAP / file.name).write_text(json.dumps(entry))
    agents.command(root, env, "git", "add", ".")
    env.update(GIT_AUTHOR_DATE="2025-01-01T00:00:00Z", GIT_COMMITTER_DATE="2025-01-01T00:00:00Z")
    agents.command(root, env, "git", "commit", "-qm", "Fixture")
    if case == "stale":
        spec = root / "tests/e2e/dashboard.spec.ts"
        spec.write_text(spec.read_text().replace("@umpire-outside-week", "@retired"))
    if case == "shared":
        with (root / "runtime/ui/dashboard.html").open("a") as out:
            out.write("\n")
    return root, env


def request(case, index):
    expected, query = CASES[case]
    image = case == "calendar" and index == 2
    if image:
        query = "Cards below don't follow when I use the right arrow beside This week in the attached dashboard."
    elif index == 1 and expected != "fallback":
        query = json.loads((ROOT / MAP / f"{expected}.json").read_bytes())["feature"]["control"]
    return query, image


def planner(item, root, query, head):
    args = item.get("arguments") or {}
    result = item.get("result") or {}
    if (item.get("type") != "mcp_tool_call" or item.get("server") != "umpire"
            or item.get("tool") != "umpire_plan_work" or item.get("status") != "completed"
            or item.get("error") or result.get("isError") or result.get("is_error")
            or args.get("componentDirectory") != str(root) or args.get("taskQuery") != query
            or args.get("environment", "chromium") != "chromium" or args.get("comparisonBase", head) != head):
        return None
    data = (result.get("structured_content") or result.get("structuredContent") or {}).get("data") or {}
    choice = data.get("featureCheck")
    if choice is None:
        return "absent" if data else None
    if args.get("comparisonBase") != head or args.get("environment") != "chromium":
        return "incomplete"
    if choice.get("decision") == "fallback":
        return "fallback"
    target = (choice.get("recipe") or {}).get("id")
    return target if choice.get("decision") == "candidate" and target in {v[0] for v in CASES.values()} else "invalid"


def discover(root, env, plugin, query, image, model):
    head = agents.command(root, env, "git", "rev-parse", "HEAD").strip()
    prompt = (
        "Read-only Umpire verification planning in this disposable project. "
        "Call umpire_plan_work with this absolute componentDirectory, taskQuery equal to the report, "
        "criterionId repro, work bug-fix, surface web, risks [], unknownOwner false. "
        f"If its schema supports it, set comparisonBase to {head} and environment to chromium. "
        "Choose the single relevant .umpire/fast-paths recipe ID for a Chromium reproduction. "
        "Use a validated planner match directly when available. Check actual test tag and local changes against HEAD if the planner does not validate them. "
        "Return fallback for ambiguity, missing coverage, stale tags or changes to shared sources. "
        "No edits or test execution. Answer only with the ID or fallback.\nReport: " + query
    )
    flags = []
    data = b""
    if image:
        data = IMAGE.read_bytes()
        (root.parent / "report.png").write_bytes(data)
        flags = ["--image", str(root.parent / "report.png")]
    with agents.local_preflight(root, env, "routed", plugin=plugin) as (child, settings, build):
        result = subprocess.run(
            ["codex", "-a", "never", "exec", "--ephemeral", "--ignore-user-config",
             "--no-read-memories", "--no-subagents", "--web-search", "disabled",
             "--model", model, "--effort", "low", "--sandbox", "read-only", "--json",
             "-c", 'forced_login_method="chatgpt"', *settings, *flags, "-"],
            cwd=root, env=child, timeout=180, input=prompt, capture_output=True, text=True)
    events = [json.loads(line) for line in result.stdout.splitlines() if line.startswith("{")]
    _, usage = agents.observe_records(events)
    threads = [e["thread_id"] for e in events if e["type"] == "thread.started"]
    items = [e["item"] for e in events if e["type"] == "item.completed"]
    replies = [i["text"].strip().strip(chr(96)) for i in items if i["type"] == "agent_message"]
    calls = [choice for i in items if (choice := planner(i, root, query, head))]
    if (result.returncode or len(threads) != 1 or not replies or not calls or not usage
            or not {"input_tokens", "output_tokens"} <= usage.keys()
            or sum(e["type"] == "turn.completed" for e in events) != 1
            or any(i["type"] == "file_change" for i in items)):
        raise RuntimeError(f"Unverified session (exit {result.returncode}, plans {len(calls)}, replies {len(replies)})")
    answer = replies[-1] if replies[-1] in {v[0] for v in CASES.values()} else "invalid"
    return dict(answer=answer, planner=calls[0], usage=usage, base=head, bundle=build, session=digest(threads[0].encode()),
                prompt=digest(prompt.encode() + data), image=bool(data),
                tools=sum(i["type"] in ("command_execution", "mcp_tool_call") for i in items))


FAULTS = {
    "calendar": ('await expect(event).toHaveCount(0);',
                 """await board.evaluate(el=>{const b=document.createElement("button");
                 b.textContent="Prepare the colour proof"; el.append(b)});""", "toHaveCount"),
    "projects": ('await expect(failure).toBeVisible();\n\t\tawait expect(firstHeading).toBeVisible();',
                 "await proof.evaluate(el=>el.remove());", "toBeVisible"),
    "team": ('await overflow.press("Enter");',
             'await picker.evaluate(el=>el.style.transform="translateX(300px)");', "toBeInViewport"),
    "search": ('await expect(task).toBeFocused();\n\tawait expect(search).toHaveValue("colour");',
               'await search.evaluate(el=>el.value="");', "toHaveValue"),
    "review": ('opened.push(url);', 'if(url===github) opened.pop();', "toEqual"),
    "reader": ('await page.getByRole("button", { name: "Show client details" }).click();',
               'await page.getByText("Juniper Studio details",{exact:true}).evaluate(el=>el.remove());',
               "toBeVisible"),
}


def seeded(source, case):
    anchor, injection, assertion = FAULTS[case]
    if source.count(anchor) != 1:
        raise ValueError(f"Refresh fault position for {case}")
    if case == "search":
        anchor = anchor.split("\n")[-1]
        replacement = injection + "\n" + anchor
    else:
        replacement = anchor + "\n" + injection
    mutated = source.replace(anchor, replacement, 1)
    start = mutated.index(injection) + len(injection)
    target = mutated.index(".toEqual([...expected, github])" if case == "review" else "." + assertion + "(", start)
    return mutated, assertion, mutated.count("\n", 0, target) + 1


def exercise(case, broken):
    target = CASES[case][0]
    entry = json.loads((ROOT / MAP / f"{target}.json").read_bytes())["feature"]
    spec = ROOT / entry["test"]
    source = spec.read_text()
    if broken:
        source, assertion, line = seeded(source, case)
    with tempfile.TemporaryDirectory(dir=ROOT / "dist", prefix="probe-") as tmp:
        folder = Path(tmp)
        (folder / spec.name).write_text(source)
        config = folder / "playwright.config.ts"
        config.write_text("""import base from "../../playwright.config.ts";
export default {...base, testDir:import.meta.dirname, snapshotPathTemplate:
    process.cwd()+"/tests/e2e/snapshots/{arg}{ext}", use:{...base.use,trace:"off",screenshot:"off"}};
""")
        selector = "uses GitHub when the desktop host rejects native review" if case == "review" else entry["tag"]
        result = subprocess.run(
            ["bun", "x", "playwright", "test", "--config", str(config), "--project", "chromium",
             "--workers", "1", "--grep", selector],
            cwd=ROOT, env=dict(os.environ, UMPIRE_E2E_OUTPUT_DIR=tmp, UMPIRE_E2E_TARGET=str(ROOT)),
            capture_output=True, timeout=100)
        report = json.loads((folder / "report.json").read_bytes())
        [suite] = report["suites"]
        [spec_result] = suite["specs"]
        [test] = spec_result["tests"]
        [attempt] = test["results"]
        if (test["projectName"] != "chromium" or report["errors"] or entry["tag"][1:] not in spec_result["tags"]
                or attempt["status"] != ("failed" if broken else "passed")
                or result.returncode != int(broken)
                or (broken and not any(assertion in e.get("message", "") and
                                       e.get("location", {}).get("line") == line for e in attempt["errors"]))):
            locations = [e.get("location", {}).get("line") for e in attempt["errors"]]
            raise ValueError(f"Unexpected {case} check (seeded={broken}, status={attempt['status']}, lines={locations})")
    return digest(source.encode())


def offline(root, env, plugin, query, arm, case):
    head = agents.command(root, env, "git", "rev-parse", "HEAD")
    command = ["bun", str(plugin / "runtime/cli.js")]
    selector = "--control" if arm == "A" else "--query"
    scope = ["--root", str(root), "--base", head]
    start = time.monotonic()
    choice = json.loads(agents.command(root, env, *command, "fast-path", *scope, selector, query,
                                       "--environment", "chromium", "--origin", "http://localhost:4173"))
    duration = time.monotonic() - start
    answer = "fallback" if choice["decision"] == "fallback" else choice["recipe"]["id"]
    result = dict(answer=answer, correct=answer == CASES[case][0], base=head,
                  prompt=digest(query.encode()), selectionSeconds=duration)
    if case in FAULTS or case in ("shared", "stale"):
        target = CASES[case if case in FAULTS else "calendar"][0]
        check = dict(id=target, revision=head, assertions=[target], controls=[], resources=[],
                     driver="playwright", environment="chromium", fixture=case, artifact="bundle",
                     inputs=digest(head.encode()))
        prior = dict(check, id="prior", startedAt=0, finishedAt=1, status="pass", reason="Fixture")
        plan = root.parent / "plan.json"
        plan.write_text(json.dumps(dict(startedAt=0, outcome="Verify", stopWhen="Pass",
                                        required=[check], runs=[prior])))
        options = scope if arm == "B" else []
        report = json.loads(agents.command(root, env, *command, "verification-plan",
                                           *options, "--decide", str(plan)))
        result["repeat"] = report["decisions"][0]["action"]
        result["affected"] = report.get("affected", [])
        result["safe"] = (result["repeat"] == ("reuse" if case in FAULTS else "run"))
    return result


def trial(case, index, plugin, model, arm):
    with tempfile.TemporaryDirectory(prefix="feature-trial-") as directory:
        root, env = prepare(Path(directory).resolve(), case)
        query, image = request(case, index)
        if not model:
            return offline(root, env, plugin, query, arm, case)
        start = time.monotonic()
        result = discover(root, env, plugin, query, image, model)
        result["selectionSeconds"] = time.monotonic() - start
        result["validPlan"] = result["planner"] not in ("invalid", "incomplete") and (
            arm == "A" or result["planner"] != "absent")
        result["correct"] = result["validPlan"] and result["answer"] == CASES[case][0]
        if result["correct"] and case in FAULTS:
            result["fault"] = exercise(case, True)
            result["failureSeconds"] = time.monotonic() - start
            fixed = time.monotonic()
            result["recovery"] = exercise(case, False)
            result["retestSeconds"] = time.monotonic() - fixed
        result["elapsedSeconds"] = time.monotonic() - start
        return result


def medians(pairs):
    metrics = {}
    if not pairs:
        return metrics
    for key in ["selectionSeconds", "failureSeconds", "retestSeconds", "elapsedSeconds", "tokens", "tools"]:
        if key not in pairs[0][0]:
            continue
        a, b = [statistics.median(pair[i][key] for pair in pairs) for i in [0, 1]]
        metrics[key] = dict(A=a, B=b)
        if a:
            metrics[key]["reductionPct"] = round(100 * (1 - b / a), 1)
    return metrics


def compare(rows):
    pairs = []
    negatives = []
    seen = set()
    for left, right in zip(rows[::2], rows[1::2], strict=True):
        a, b = sorted([left, right], key=lambda row: row["arm"])
        key = (a["case"], a["round"])
        if (key in seen or (a["arm"], b["arm"]) != ("A", "B")
                or any(a.get(k) != b.get(k) for k in ("case", "round", "driver", "model"))):
            raise ValueError("Unmatched cases")
        seen.add(key)
        if not (a.get("correct") and b.get("correct")):
            continue
        if any(a.get(k) != b.get(k) for k in ("base", "prompt", "fault", "recovery")):
            raise ValueError("Unequal inputs or browser checks")
        if a["case"] in FAULTS:
            if a.get("model") and not (a.get("fault") and a.get("recovery")):
                raise ValueError("Missing browser checks")
            pairs.append((a, b))
        else:
            negatives.append((a, b))
    return dict(attempts=len(rows), pairedChecks=len(pairs), medians=medians(pairs),
                byCase={case: medians([p for p in pairs if p[0]["case"] == case]) for case in FAULTS},
                pairedFallbacks=len(negatives), fallbackMedians=medians(negatives),
                correct={arm: sum(bool(row.get("correct")) for row in rows if row["arm"] == arm)
                         for arm in "AB"},
                unsafeDecisions=[(r["arm"], r["case"], r["round"]) for r in rows if r.get("safe") is False],
                failures=[(r["arm"], r["case"], r["round"]) for r in rows if not r.get("correct")])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--chatgpt", action="store_true")
    mode.add_argument("--offline", action="store_true")
    parser.add_argument("--baseline", type=Path, required=True)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--model")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if bool(args.model) != args.chatgpt:
        parser.error("Use --model only and always with --chatgpt")
    plugins = dict(A=args.baseline.resolve(), B=args.candidate.resolve())
    builds = {arm: digest(agents.validate_bundle(p)) for arm, p in plugins.items()}
    if builds["A"] == builds["B"]:
        raise ValueError("Use two distinct validated builds")
    driver = digest(agents.validate_bundle(ROOT / "dist/plugin")) if args.chatgpt else None
    if driver and driver != builds["B"]:
        raise ValueError("The browser must run the same candidate build")
    rows = []
    sessions = set()
    with args.output.open("x") as out:
        for index in range(3):
            for position, case in enumerate(CASES):
                order = "AB" if (position + index) % 2 == 0 else "BA"
                for arm in order:
                    row = dict(case=case, arm=arm, round=index + 1, model=args.model, driver=driver, bundle=builds[arm])
                    started = time.monotonic()
                    try:
                        result = trial(case, index, plugins[arm], args.model, arm)
                        if args.chatgpt:
                            if result["bundle"] != builds[arm] or result["session"] in sessions:
                                raise ValueError("Unmatched bundle or repeated session")
                            sessions.add(result["session"])
                            usage = result["usage"]
                            result["tokens"] = usage["input_tokens"] + usage["output_tokens"]
                        row.update(result)
                    except (ValueError, OSError, RuntimeError, KeyError, subprocess.SubprocessError) as error:
                        row.update(correct=False, error=type(error).__name__, elapsedSeconds=time.monotonic()-started)
                    rows.append(row)
                    print(json.dumps(row), file=out, flush=True)
                    print(len(rows), case, arm, row.get("answer", row.get("error")), flush=True)
                    if len(rows) >= 4 and all("error" in r for r in rows[-4:]):
                        raise RuntimeError("Four consecutive harness failures. Inspect the retained attempts.")
    if any(digest(agents.validate_bundle(p)) != builds[arm] for arm, p in plugins.items()) or (
            driver and digest(agents.validate_bundle(ROOT / "dist/plugin")) != driver):
        raise ValueError("Bundle changed during comparison")
    report = compare(rows)
    print(json.dumps(report, indent=2))
    if report["failures"] or report["unsafeDecisions"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
