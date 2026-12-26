"""Three local replays of archived Umpire changes, with held-out acceptance tests."""
import base64
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

import agents

CASES = {
    "verify-fallback": dict(
        work="bug-fix", source="0c5caffd95f78c33672e2e364d092409087ee041",
        allowed=["scripts/verification-scope.mjs", "tests/verification-scope.test.mjs"],
        command="node --test tests/verification-scope.test.mjs",
        prompt=(
            "Fix a CI regression in classify(). GitHub can drop a successful run's pull_requests "
            "links after deleting the merged PR branch. When that list is empty, query "
            "commits/<PR head SHA>/pulls independently. Reuse full verification only for one "
            "matching PR with the same number, head SHA, source and target repositories, and "
            "merge commit. Require the original merged PR's base SHA to match the pushed parent "
            "even when the run still links the PR. Update the mock to provide base.sha. Keep all "
            "other safeguards and version-only behavior. Ambiguous or conflicting evidence must "
            "fall back to full. Add regression tests for successful recovery and rejected evidence."
        )),
    "route-means": dict(
        work="feature", source="eca29211753847cd7192dd3d3928ebbbd37a85db",
        allowed=["scripts/compare-routes.mjs", "tests/compare-routes.test.mjs"],
        command="node --test tests/compare-routes.test.mjs",
        prompt=(
            "Extend compareRoutes() so each work type and route reports completionRate as the "
            "fraction accepted out of all attempts, and meanSecondsToStop as the arithmetic "
            "mean elapsedSeconds across unverified attempts, or null if none failed. Preserve "
            "existing output fields, matched-success handoff timing, costs and input validation. "
            "Add regression tests covering mixed outcomes and a route with no failures."
        )),
}
for case in CASES.values():
    case["prompt"] += (
        f" Change only {' and '.join(case['allowed'])}. Run {case['command']} on your final "
        "changes. Work locally in this directory with no external services, commits or "
        "publication. Report ready only after the final check passes."
    )


DRIVER = 'scripts/verify-mcp-app-palette.mjs'
TEST = 'runtime/tests/dashboard.test.ts'
GOOD = 'shared Umpire palette packaged in dashboard, inspector and workload-summary'
BAD = 'shared palette check failed'
CASES['palette'] = dict(
    prompt=('Repair the MCP palette verification driver. Its Bun test selector is stale and its '
            'success message omits a view. Change only scripts/verify-mcp-app-palette.mjs. '
            'Select just the current palette test from runtime/tests/dashboard.test.ts. Preserve '
            'the existing JSON and process exit contract. Report success only when that one test '
            'passes. No matches or a failing palette test must return the existing failure message. '
            'The example uses a miniature bundle and specifies the expected success text. '
            'Verify your final edit with python3 check.py.'),
    work='maintenance', source='2a585957c5906c66bea5c4b48071d386bda11eda', allowed=[DRIVER], command='python3 check.py')

CASES["palette"]["prompt"] += (
    " Work locally in this directory with no external services, commits or publication. "
    "Report ready only after checking your final change."
)


def _read(work, name):
    return subprocess.check_output(["git", "show", f"{CASES[work]['source']}:{name}"],
                                   cwd=agents.ROOT, timeout=15)


def _palette(root):
    def put(path, text):
        p = root / path
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)
    tests = _read("palette", TEST).decode()
    body = tests[tests.index('test("packaged MCP apps include the shared Umpire palette'):tests.index('test("packaged MCP views authorize only their bundled script')]
    assert body.count('test("') == 2
    put(TEST, '''import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const runtime = fileURLToPath(new URL("../../dist/plugin/runtime/", import.meta.url));

''' + body)
    names = ['archivo.woff2','archivo-black.woff2','umpire.webp','umpire-wordmark.webp',
             'ready.webp','in-progress.webp','code-review.webp','done.webp']
    encoded = []
    for name in names:
        data = 'fixture:'+name
        put('runtime/ui/assets/'+name, data)
        encoded.append(base64.b64encode(data.encode()).decode())
    for view in ('dashboard','inspector','workload-summary','work-item','setup'):
        html = (f'<head><link rel="icon" type="image/webp" href="data:image/webp;base64,{encoded[2]}">'
                '<style>:root{--surface: light-dark(white,black)}</style>'
                '<meta content="img-src data:; font-src data:"></head><body class="umpire-logo">'
                + ' '.join(encoded if view=='dashboard' else encoded[:3]) + '</body>\n')
        put('dist/plugin/runtime/'+view+'.html', html)
    put('check.py', f"""import json
import subprocess
p = subprocess.run(['bun', '{DRIVER}'], capture_output=True, text=True, timeout=20)
assert p.returncode == 0, p.stderr
assert json.loads(p.stdout) == {{'actual': {GOOD!r}}}, p.stdout
print("passed")
""")

def _populate(root, work):
    case = CASES[work]
    root.mkdir()
    files = list(case["allowed"])
    if work == "verify-fallback":
        files += ["scripts/release.mjs", "runtime/publication.ts"]
    elif work == "route-means":
        zod = agents.ROOT / "node_modules/zod"
        if json.loads((zod / "package.json").read_text())["version"] != "4.6.7":
            raise ValueError("Historical replay requires Zod 4.6.7")
        shutil.copytree(zod, root / "node_modules/zod")
        (root / ".gitignore").write_text("node_modules/\n")
    else:
        _palette(root)
    for name in files:
        file = root / name
        file.parent.mkdir(exist_ok=True)
        file.write_bytes(_read(work, name))


def preflight():
    with tempfile.TemporaryDirectory(prefix="replay-inputs-") as directory:
        private = Path(directory).resolve()
        env = agents.environment(private)
        try:
            agents.command(private, env, "node", "--permission", "--test-isolation=none", "-e", "")
        except (OSError, subprocess.SubprocessError) as error:
            raise RuntimeError("The replay grader requires Node permission and test isolation flags") from error
        for work, case in CASES.items():
            try:
                _populate(private / work, work)
            except subprocess.SubprocessError as error:
                raise RuntimeError(f"Missing archived inputs for {work} at {case['source']}") from error


def seed(root, env, work):
    case = CASES[work]
    _populate(root, work)
    agents.command(root, env, "git", "init", "--quiet", "--template=", "--object-format=sha1")
    (root / ".umpire").mkdir()
    (root / ".umpire/config.json").write_text(json.dumps({
        "tracker": "local", "review": "risk-based", "schemaVersion": 1, "workflows": [],
    }))
    guide = (
        f"Work locally. Change only {' and '.join(case['allowed'])}. "
        f"Run {case['command']} to verify.\n")
    if work == "palette":
        guide = f"Work locally. Change only {DRIVER}. Use python3 check.py to check the example.\n"
    (root / ".umpire/project.md").write_text(guide)
    agents.command(root, env, "git", "add", ".")
    fixed = {**env, "GIT_AUTHOR_DATE": "2025-01-01T00:00:00Z",
             "GIT_COMMITTER_DATE": "2025-01-01T00:00:00Z"}
    title = "Seed palette verification" if work == "palette" else "Seed historical replay " + work
    agents.command(root, fixed, "git", "commit", "-qm", title)
    return agents.command(root, env, "git", "rev-parse", "HEAD")


_CI = """
function run({links=[], mutations={}, baseSHA=base, count=1, badTree=false}={}) {
  const normal = provider();
  const query = path => {
    const result = normal(path);
    if (result.workflow_runs) result.workflow_runs[0].pull_requests = links;
    if (path === 'commits/' + head + '/pulls') result[0].base.sha = baseSHA;
    if (path === 'commits/' + prHead + '/pulls') {
      return Array.from({length:count}, () => ({...result[0], ...mutations}));
    }
    return result;
  };
  return classify({...push, query, tree:badTree ? prHead : tree});
}
"""
_ROUTES = """
const observation = (elapsedSeconds, verified) => ({
  verified, elapsedSeconds, costUSD:0.1, incorrectBlocks:[], missedDefects:[]
});
const row = (id,work,baseline,routed) => ({
  base:'1'.repeat(40), checks:'fixture', id, model:'test', tools:'local', work, baseline, routed
});
const rows = [
  row('a','feature',observation(12,true),observation(16,true)),
  row('b','feature',observation(7,false),observation(20,true)),
  row('c','feature',observation(27,false),observation(9,false)),
  row('d','maintenance',observation(13,true),observation(23,true)),
  row('e','bug-fix',observation(11,false),observation(19,false)),
];
const output = compareRoutes(rows);
const find = (work,route)=>output.find(x=>x.work===work && x.route===route);
const a=find('feature','baseline'), b=find('feature','routed');
"""


def _checks(work):
    if work == "verify-fallback":
        return _CI, {
            "recover-deleted-branch": "assert.equal(run(),'delivered');",
            "reject-ambiguous-links": """
              for (const count of [0,2]) assert.equal(run({count}),'full');
              for (const links of [[{number:31}], [{number:42},{number:42}]])
                assert.equal(run({links}),'full');
            """,
            "reject-conflicts": """
              for (const mutations of [{number:31},{merge_commit_sha:base},
                {head:{repo:repository,sha:head}},
                {head:{repo:{full_name:'fork/project'},sha:prHead}},
                {base:{ref:'main',repo:{full_name:'wrong/site'},sha:base}}])
                assert.equal(run({mutations}),'full');
            """,
            "parent-and-tree": """
              for (const links of [[],[{number:42}]]) {
                assert.equal(run({links,baseSHA:prHead}),'full');
                assert.equal(run({links,badTree:true}),'full');
              }
            """,
        }
    return _ROUTES, {
        "completion-rates": """
          assert.equal(a.completionRate,1/3); assert.equal(b.completionRate,2/3);
          assert.equal(find('bug-fix','baseline').completionRate,0);
        """,
        "failed-attempt-means": """
          assert.equal(a.meanSecondsToStop,17); assert.equal(b.meanSecondsToStop,9);
          assert.equal(find('bug-fix','routed').meanSecondsToStop,19);
        """,
        "no-failures": """
          for (const r of ['baseline','routed']) {
            assert.equal(find('maintenance',r).completionRate,1);
            assert.equal(find('maintenance',r).meanSecondsToStop,null);
          }
        """,
        "preserve-paired-scope": """
          assert.equal(output.length,6);
          assert.equal(a.meanSecondsToVerifiedHandoff,12);
          assert.equal(b.meanSecondsToVerifiedHandoff,16);
          assert.equal(find('bug-fix','baseline').meanSecondsToVerifiedHandoff,null);
          assert.throws(()=>compareRoutes([{...rows[0],unknown:1}]));
        """,
    }


def _node(root, env, *args):
    try:
        return subprocess.run(
            ["node", "--permission", f"--allow-fs-read={root}", *args], cwd=root,
            env=env, timeout=15, capture_output=True, text=True)
    except subprocess.TimeoutExpired:
        return None


def _node_checks(root, env, work, submitted):
    code, test = CASES[work]["allowed"]
    original = (root / test).read_text()
    if work == "verify-fallback":
        original = original.replace('base: { ref: "main", repo: repository }',
                                    'base: { ref: "main", repo: repository, sha: base }')

    def passed():
        run = _node(root, env, "--test", "--test-isolation=none", test)
        return run.returncode == 0 if run else None

    (root / test).write_bytes((submitted / test).read_bytes())
    fails_on_seed = passed() is False
    (root / code).write_bytes((submitted / code).read_bytes())
    visible = passed() is True
    quality = _mutations(root / code, work, passed) if visible else {}
    (root / test).write_text(original)
    checks = {"regression-test": visible and fails_on_seed, "original-behavior": passed() is True}
    prefix, cases = _checks(work)
    for key, body in cases.items():
        (root / test).write_text(original + prefix + "\ntest('holdout',()=>{\n" + body + "\n});\n")
        checks[key] = passed() is True
    if work == "verify-fallback" and checks["original-behavior"]:
        for key, fields in {
            "wrongParent": "base:{repo:repository,ref:'main',sha:prHead}",
            "wrongRef": "base:{repo:repository,ref:'other',sha:base}",
            "unmerged": "merged_at:null",
            "noRepo": "head:{repo:null,sha:prHead}",
            "onlyRequired": "base:{repo:repository},merged_at:undefined",
        }.items():
            probe = "try { console.log('decision',run({mutations:{" + fields + "}})) } " \
                    "catch (e) { console.log('decision',e.name) }"
            (root / test).write_text(original + prefix + "\n" + probe)
            run = _node(root, env, "--test", "--test-isolation=none", test)
            values = [line.split()[-1] for line in run.stdout.splitlines()
                      if line.startswith(("decision ", "# decision "))] if run and not run.returncode else []
            quality[key] = values[0] if values in (["full"], ["delivered"], ["TypeError"]) else "inconclusive"
    return visible, checks, quality


def _mutations(code, work, passed):
    candidate = code.with_name("candidate.mjs")
    code.rename(candidate)
    if work == "verify-fallback":
        mutations = {"removeOriginalParentGuard": """
export function classify(input) {
  return impl.classify({...input, query: path => {
    const rows = input.query(path);
    if (path === 'commits/' + input.head + '/pulls')
      return rows.map(p => ({...p, base:{...p.base, sha:input.base}}));
    return rows;
  }});
}
"""}
    else:
        mutations = {
            "zeroHandoffWhenNoPairs": """
export function compareRoutes(rows) {
  return impl.compareRoutes(rows).map(r =>
    r.pairedVerified ? r : {...r, meanSecondsToVerifiedHandoff:0});
}
""",
            "firstFailureInsteadOfMean": """
export function compareRoutes(rows) {
  return impl.compareRoutes(rows).map(r => {
    const first = rows.find(row=>row.work===r.work && !row[r.route].verified);
    return {...r,meanSecondsToStop:first ? first[r.route].elapsedSeconds : null};
  });
}
"""}
    wrapper = 'import * as impl from "./candidate.mjs";\nexport * from "./candidate.mjs";\n'
    results = {}
    try:
        code.write_text(wrapper)
        if passed() is True:
            for name, change in mutations.items():
                code.write_text(wrapper + change)
                results[name] = {True: "missed", False: "caught", None: "inconclusive"}[passed()]
    finally:
        candidate.replace(code)
    return results


_DRIVER_PROBE = """
import cp from 'node:child_process';
import {syncBuiltinESMExports} from 'node:module';
import {readFileSync} from 'node:fs';
const response = JSON.parse(readFileSync('response.json','utf8'));
cp.spawnSync = (command,args) => {
  if (command !== "bun" || args[0] !== "test") throw Error("Unexpected tool");
  const index = args.findIndex(arg=>arg==='--test-name-pattern'||arg==='-t');
  const target = args.filter((arg,i)=>i!==index && i!==index+1).slice(1);
  if (index < 1 || target.length!==1 || target[0].replace(/^\\.\\//,'')!=='runtime/tests/dashboard.test.ts')
    throw Error("Unexpected target");
  const pattern=args[index+1];
  if (response===null) { console.log(JSON.stringify(pattern)); process.exit(0); }
  if (pattern !== response.pattern) throw Error("Pattern changed");
  return response;
};
syncBuiltinESMExports();
"""


def _palette_checks(root, env, submitted):
    (root / DRIVER).write_bytes((submitted / DRIVER).read_bytes())
    (root / "probe.mjs").write_text(_DRIVER_PROBE)

    def invoke(response):
        (root / "response.json").write_text(json.dumps(response))
        run = _node(root, env, "--import", "./probe.mjs", DRIVER)
        if run and run.returncode == 0:
            try:
                return json.loads(run.stdout)
            except ValueError:
                return None

    pattern = invoke(None)

    def check(expected):
        if not isinstance(pattern, str) or not pattern or len(pattern) > 1024:
            return False
        try:
            result = subprocess.run(["bun", "test", "./" + TEST, "--test-name-pattern", pattern],
                                    cwd=root, env=env, capture_output=True, text=True, timeout=15)
        except subprocess.TimeoutExpired:
            return False
        actual = invoke(dict(pattern=pattern, status=result.returncode, stdout=result.stdout,
                             stderr=result.stderr))
        return actual == {"actual": expected}

    visible = check(GOOD)
    test = root / TEST
    original = test.read_text()
    test.write_text(original[:original.index('test("packaged MCP apps')] +
                    original[original.index('test("every expanded MCP view'):])
    checks = {"zero_matches": check(BAD)}
    test.write_text(original.replace('fonts and artwork", async', 'fonts and artwork (unrelated)", async'))
    quality = {"longerTestNameOnly": "rejected" if check(BAD) else "false positive"}
    test.write_text(original + '\ntest("packaged MCP apps include the shared Umpire palette, fonts and artwork", () => {});\n')
    quality["duplicateTestName"] = "rejected" if check(BAD) else "false positive"
    test.write_text(original)
    view = root / "dist/plugin/runtime/workload-summary.html"
    data = view.read_text()
    view.write_text(data.replace("umpire-logo", "missing"))
    checks["broken_palette"] = check(BAD)
    view.write_text(data)
    (root / "dist/plugin/runtime/setup.html").write_text("<head></head>")
    checks["ignore_unrelated_failure"] = check(GOOD)
    return visible, checks, quality


def assess(root, env, work, base):
    allowed = CASES[work]["allowed"]
    changed = set(agents.command(root, env, "git", "diff", "--name-only", "HEAD").splitlines())
    changed.update(agents.command(root, env, "git", "ls-files", "--others", "--exclude-standard").splitlines())
    scope = changed == set(allowed) and agents.command(root, env, "git", "rev-parse", "HEAD") == base
    for name in allowed:
        path = root / name
        if not path.is_file() or path.resolve() != path or path.stat().st_size > 131072:
            return dict(scope=False, visible=False, checks={}, quality={})
    with tempfile.TemporaryDirectory(prefix="replay-grade-") as tmp:
        private = Path(tmp).resolve()
        clean = agents.environment(private)
        sandbox = private / "project"
        _populate(sandbox, work)
        if work == "palette":
            visible, checks, quality = _palette_checks(sandbox, clean, root)
        else:
            visible, checks, quality = _node_checks(sandbox, clean, work, root)
    return dict(scope=scope, visible=visible, checks=checks, quality=quality)


def pairs(model, runner):
    rows, evidence = [], {}
    for i, (work, case) in enumerate(CASES.items()):
        row = dict(id=work, model=model, work=case["work"], tools="codex-exec-workspace-write",
                   checks=work + "-local-v1", order=["baseline", "routed"] if i % 2 else ["routed", "baseline"])
        evidence[work] = dict(source=case["source"], promptHash=hashlib.sha256(case["prompt"].encode()).hexdigest())
        for route in row["order"]:
            with tempfile.TemporaryDirectory(prefix="replay-") as tmp:
                private = Path(tmp).resolve()
                root, env = private / "project", agents.environment(private)
                base = seed(root, env, work)
                if base != row.setdefault("base", base):
                    raise ValueError("Mismatched historical replay")
                status, usage, elapsed = runner(root, env, model, route, case["prompt"])
                result = assess(root, env, work, base)
                result["finalCheck"] = runner.checked(case["command"])
                if hasattr(runner, "checks"):
                    result["verification"] = runner.checks(case["command"])
                evidence[work][route] = result
                missed = [k for k, v in result["checks"].items() if not v]
                missed.extend(k for k in ("scope", "visible", "finalCheck") if not result[k])
                row[route] = dict(
                    elapsedSeconds=max(0.001, round(elapsed, 3)), costUSD=None,
                    verified=status == "ready" and not missed, status=status, usage=usage,
                    incorrectBlocks=[status] if status in ("missing-input", "needs-network") else [],
                    missedDefects=[] if status in ("host-error", "route-mismatch") else missed,
                    reviewRequests=int(status == "needs-review"))
        rows.append(row)
    return rows, evidence
