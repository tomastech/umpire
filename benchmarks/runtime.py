"""Alternate trusted local revisions on the same delivery fixtures."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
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
    "delivery-proof": ["accepted_tree", "changed_tree"],
    "delivery-contended-claim": ["contended_claim"],
}
# The budget grader matches these stable roles across revisions. Preserve every
# individual path and digest in sources, including the shared Bun modules.
FILES = ["helperManifest", "runtime/publication.ts"]
FIXTURES = ["benchmarks/runtime.py"]
ENTRIES = ["claim", "delivery_proof", "gh_snapshot", "migrate_claims"]
BUN_FILES = [f"scripts/{name}.mjs" for name in ENTRIES + ["claim-store", "snapshot-common", "json"]]
PYTHON_FILES = [f"scripts/{name}.py" for name in ENTRIES]


def snapshot(directory, ref):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT)

    revision = None if ref == "WORKTREE" else git(
        "rev-parse", "--verify", "--end-of-options", ref + "^{commit}").decode().strip()
    paths = (set(git("ls-tree", "-r", "--name-only", revision, "scripts").decode().splitlines())
             if revision else {str(path.relative_to(ROOT)) for path in (ROOT / "scripts").iterdir()})
    bun = not revision or bool(paths.intersection(BUN_FILES))
    helpers = BUN_FILES if bun else PYTHON_FILES
    if missing := set(helpers) - paths:
        raise ValueError(f"Incomplete helper suite: {sorted(missing)}")
    sources = {}
    for name in [*helpers, "runtime/publication.ts", *FIXTURES]:
        path = directory / name
        path.parent.mkdir(parents=True, exist_ok=True)
        data = git("show", revision + ":" + name) if revision and name not in FIXTURES else (ROOT / name).read_bytes()
        path.write_bytes(data)
        sources[name] = hashlib.sha256(data).hexdigest()
    manifest = json.dumps({name: sources[name] for name in helpers}, sort_keys=True).encode()
    files = {name: sources[name] for name in ["runtime/publication.ts", *FIXTURES]}
    files["helperManifest"] = hashlib.sha256(manifest).hexdigest()
    return dict(revision=revision, runtime="bun" if bun else "python", files=files, sources=sources)


class Fixture(unittest.TestCase):
    helper_runtime = "bun"

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="umpire-benchmark-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        self.env = dict(PATH=os.environ["PATH"], HOME=str(self.root), GIT_ALLOW_PROTOCOL="file",
                        GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1", GIT_OPTIONAL_LOCKS="0",
                        GIT_TERMINAL_PROMPT="0", UMPIRE_CLAIM_RETENTION_DAYS="7")
        for key in ("TRACE_FILE", "REAL_GIT"):
            if key in os.environ:
                self.env[key] = os.environ[key]
        self.scripts = Path.cwd() / "scripts"
        self.bun = self.helper_runtime == "bun"
        if self._testMethodName == "contended_claim":
            self.prepare_claims()
        elif self._testMethodName != "named_issue":
            self.prepare_proof()

    def command(self, cwd, *args, data=None, code=0):
        result = subprocess.run(args, cwd=cwd, env=self.env, input=data, text=True, capture_output=True, timeout=30)
        if code is not None:
            self.assertEqual(result.returncode, code, result.stderr)
        return result

    def git(self, cwd, *args, data=None):
        return self.command(cwd, "git", *args, data=data).stdout.strip()

    def cli(self, cwd, helper, *args, code=0):
        prefix = (["bun", "--no-env-file", self.scripts / (helper + ".mjs")] if self.bun else
                  [sys.executable, "-E", "-B", self.scripts / (helper + ".py")])
        return self.command(cwd, *prefix, *args, code=code)

    def author(self, repo):
        self.git(repo, "config", "user.name", "Fixture Author")
        self.git(repo, "config", "user.email", "fixture@example.invalid")

    def prepare_claims(self):
        remote = self.root / "remote.git"
        self.git(self.root, "init", "--bare", remote)
        self.git(remote, "config", "receive.hideRefs", "refs/heads/umpire/claims")
        self.clones = [self.root / name for name in ("a", "b")]
        for clone in self.clones:
            self.git(self.root, "clone", remote, clone)
            self.author(clone)
        repo = self.clones[0]
        self.git(repo, "checkout", "-b", "main")
        self.git(repo, "commit", "--allow-empty", "-m", "chore: seed main")
        self.git(repo, "push", "origin", "main")
        self.main = self.git(remote, "rev-parse", "refs/heads/main")
        marker = dict(version=1, repository="example/repo", ruleset_id=123,
                      prefix="refs/notes/umpire/claims/", legacy_prefix="refs/heads/umpire/claims/")
        blob = self.git(repo, "hash-object", "-w", "--stdin", data=json.dumps(marker))
        tree = self.git(repo, "mktree", data=f"100644 blob {blob}\tstorage.json\n")
        head = self.git(repo, "commit-tree", tree, "-m", "chore: prepare claims")
        self.git(repo, "push", "--atomic", "origin", head + ":refs/notes/umpire/storage")

    def tearDown(self):
        if self._testMethodName == "contended_claim":
            self.assertEqual(self.main, self.git(self.root / "remote.git", "rev-parse", "refs/heads/main"))

    def contended_claim(self):
        def batch(clone, name, action, run, pairs):
            request, receipt = self.root / (name + "-request.json"), self.root / (name + "-receipt.json")
            request.write_text(json.dumps(dict(action=action, run=run, project="owner/1", scope=["libs/example"],
                                               claims=[dict(resource=k, expect=v) for k, v in pairs])))
            return self.cli(clone, "claim", "batch", "--remote", "origin", "--request", request,
                            "--receipt", receipt, code=None), receipt

        def readback(receipt, code=0):
            return self.cli(self.clones[0], "claim", "batch-readback", "--remote", "origin",
                            "--receipt", receipt, code=code)

        with ThreadPoolExecutor(max_workers=2) as pool:
            attempts = [pool.submit(batch, clone, f"attempt-{i}", "acquire", f"run-{i}",
                                    [("issue-123", None), (f"area-{i}", None)]) for i, clone in enumerate(self.clones)]
            results = [job.result() for job in attempts]
        self.assertEqual(sorted(row.returncode for row, _ in results), [0, 1])
        loser = next(row for row, _ in results if row.returncode)
        self.assertIn(json.loads(loser.stderr)["error"], (
            "Claim occupied, even if expired; coordinate release or explicit recovery",
            "git push failed; outcome may be uncertain, read back before retrying"))
        result, receipt = next(pair for pair in results if not pair[0].returncode)
        self.assertEqual(receipt.stat().st_mode & 0o777, 0o600)
        acquired = json.loads(result.stdout)
        self.assertEqual(acquired, json.loads(readback(receipt).stdout))
        winner = acquired["claims"][0]["run"]
        records = json.loads(self.cli(self.clones[0], "claim", "list", "--remote", "origin").stdout)
        self.assertEqual({row["resource"] for row in records}, {"issue-123", "area-" + winner[-1]})
        self.assertTrue(all(row["run"] == winner for row in records))
        for action in ("renew", "release"):
            pairs = [(row["resource"], row["token"]) for row in records]
            result, current = batch(self.clones[0], action, action, winner, pairs)
            self.assertEqual(result.returncode, 0, result.stderr)
            response = json.loads(result.stdout)
            records = response["claims"]
            self.assertEqual(len(records), 2)
            if action == "renew":
                self.assertFalse(response["leaseGap"])
                delayed = json.loads(current.read_text())
                delayed["changes"][0]["priorExpiry"] = "2000-01-01T00:00:00Z"
                probe = self.root / "delayed.json"
                probe.write_text(json.dumps(delayed))
                self.assertTrue(json.loads(readback(probe).stdout)["leaseGap"])
        self.assertTrue(all(row["state"] == "released" for row in records))
        self.assertIn("unconfirmed", readback(receipt, 1).stderr)

    def prepare_proof(self):
        repo = self.root / "repo with spaces"
        repo.mkdir()
        self.repo = repo
        self.git(repo, "init", "--initial-branch=main")
        self.author(repo)
        self.git(repo, "remote", "add", "origin", "https://github.com/example/project.git")
        (repo / "README.md").write_text("Public fixture base.\n")
        self.git(repo, "add", "README.md")
        self.git(repo, "commit", "-m", "base")
        base = self.git(repo, "rev-parse", "HEAD")
        self.git(repo, "checkout", "-b", "delivery")
        (repo / "app.py").write_text("ENABLED = True\n")
        self.git(repo, "add", "app.py")
        self.git(repo, "commit", "-m", "accepted child")
        self.head = self.git(repo, "rev-parse", "HEAD")
        tree = self.git(repo, "rev-parse", "HEAD^{tree}")
        self.git(repo, "checkout", "main")
        self.git(repo, "merge", "--squash", "delivery")
        self.git(repo, "commit", "-m", "squashed parent")
        self.merged = self.git(repo, "rev-parse", "HEAD")
        self.git(repo, "update-ref", "refs/remotes/origin/main", self.merged)
        self.packet = dict(schemaVersion=1, repo="example/project", prNumber=42,
                           baseBranch="main", acceptedHead=self.head, acceptedBase=base, acceptedTree=tree)

    def proof(self, code=0):
        observation = dict(number=42, url="https://github.com/example/project/pull/42", state="MERGED",
                           headRefOid=self.head, baseRefName="main", mergeCommit=dict(oid=self.merged),
                           mergedAt="2026-11-10T12:00:00Z")
        packet, pr = self.root / "accepted.json", self.root / "pr.json"
        packet.write_text(json.dumps(self.packet))
        pr.write_text(json.dumps(observation))
        # Audit the Git child process from outside either implementation.
        wrapper = self.root / "git"
        wrapper.write_text("""#!/bin/sh
[ "$GIT_NO_LAZY_FETCH:$GIT_NO_REPLACE_OBJECTS:$GIT_OPTIONAL_LOCKS:$GIT_ALLOW_PROTOCOL" = "1:1:0:" ] || exit 1
for arg in "$@"; do case "$arg" in fetch|push|checkout|update-ref|gh) exit 1;; esac; done
exec "$PROOF_GIT" "$@"
""")
        wrapper.chmod(0o700)
        saved = self.env
        self.env = dict(saved, PATH=str(self.root) + os.pathsep + saved["PATH"],
                        PROOF_GIT=shutil.which("git", path=saved["PATH"]))
        try:
            result = self.cli(self.root, "delivery_proof", "--repo-dir", self.repo, "--remote", "origin",
                              "--accepted", packet, "--pr-json", pr, code=code)
        finally:
            self.env = saved
        if code:
            return json.loads(result.stderr)
        proof = json.loads(result.stdout)
        for key, path in [("accepted", packet), ("pullRequest", pr)]:
            self.assertEqual(proof["inputSha256"][key], hashlib.sha256(path.read_bytes()).hexdigest())
        return proof

    def accepted_tree(self):
        self.command(self.repo, "git", "merge-base", "--is-ancestor", self.head, self.merged, code=1)
        refs = ["for-each-ref", "--format=%(refname) %(objectname)"]
        before = self.git(self.repo, *refs)
        result = self.proof()
        self.assertTrue(result["deliveryTreeVerified"] and result["readOnly"])
        self.assertEqual(result["observedFetchedMain"], self.merged)
        self.assertEqual(result["acceptedPacket"], self.packet)
        self.assertEqual(self.git(self.repo, "diff", "--name-only", self.packet["acceptedBase"], self.merged), "app.py")
        self.assertEqual(before, self.git(self.repo, *refs))
        self.assertIn("HITL acceptance", result["notice"])
        self.assertNotIn("Done", result)

    def changed_tree(self):
        (self.repo / "app.py").write_text("ENABLED = False\n")
        self.git(self.repo, "add", "app.py")
        self.git(self.repo, "commit", "-m", "changed behavior")
        self.merged = self.git(self.repo, "rev-parse", "HEAD")
        self.git(self.repo, "update-ref", "refs/remotes/origin/main", self.merged)
        self.assertEqual(self.proof(1)["error"], "merged_tree_mismatch")

    def named_issue(self):
        def connection(nodes, total=None):
            return dict(nodes=nodes, totalCount=len(nodes) if total is None else total,
                        pageInfo=dict(hasNextPage=False, endCursor=None))

        project = dict(__typename="ProjectV2", id="PVT_example", number=1, title="Example",
                       url="https://github.com/users/example/projects/1", closed=False,
                       owner=dict(__typename="User", login="example"),
                       repositories=connection([dict(nameWithOwner="example/repo")]))
        value = dict(__typename="ProjectV2ItemFieldSingleSelectValue", name="Ready", optionId="ready",
                     field=dict(id="status", name="Status"))
        membership = dict(id="item-7", isArchived=False, project=project, fieldValues=connection([value]))
        issue = dict(__typename="Issue", id="content-7", title="Example 7", databaseId=6613517129,
                     number=7, url="https://github.com/example/repo/issues/7", state="OPEN",
                     repository=dict(nameWithOwner="example/repo", defaultBranchRef=dict(name="main")),
                     labels=connection([dict(name="example")]), parent=None, milestone=None, stateReason=None,
                     projectItems=connection([membership]))
        for key in ("comments", "blockedBy", "closedByPullRequestsReferences", "timelineItems", "assignees"):
            issue[key] = connection([])
        gh = self.root / "gh"
        gh.write_text("""#!/bin/sh
[ "$1 $2 $3 $4" = "api graphql --hostname github.com" ] || exit 1
cat response.json
""")
        gh.chmod(0o700)
        self.env["PATH"] = str(self.root) + os.pathsep + self.env["PATH"]

        def probe(row, auto=False, code=0):
            (self.root / "response.json").write_text(json.dumps(dict(data=dict(resource=row))))
            result = self.cli(self.root, "gh_snapshot", "named-target", "--repo", "example/repo",
                              "--number", "7", "--target-type", "issue", "--project-url", project["url"],
                              *(["--auto-pick"] if auto else []), code=code)
            return json.loads(result.stderr if code else result.stdout)

        result = probe(issue)
        self.assertEqual(result["route"], "inspect-issue")
        self.assertEqual(result["issueClaim"], "issue-6613517129")
        self.assertEqual(result["membership"]["id"], "item-7")
        self.assertEqual(probe(issue, True, 1)["error"], "explicit_issue_selection_required")
        issue.update(viewerDidAuthor=True, author=dict(login="operator"))
        probe(issue, True)
        for invalid in [dict(comments=connection([], 1)), dict(projectItems=connection([])),
                        dict(projectItems=connection([dict(membership, isArchived=True)]))]:
            self.assertFalse(probe(dict(issue, **invalid), code=1)["complete"])


def exercise(name):
    methods = ["named_issue"] if name == "intake-named-issue" else CASES[name]
    suite = unittest.TestSuite(Fixture(method) for method in methods)
    start = time.perf_counter_ns()
    body = 0

    def timed(method):
        def run():
            nonlocal body
            begin = time.perf_counter_ns()
            method()
            body += time.perf_counter_ns() - begin
        return run

    for test, method in zip(suite, methods):
        setattr(test, method, timed(getattr(test, method)))
    result = unittest.TextTestRunner().run(suite)
    if not result.wasSuccessful() or result.skipped or result.testsRun != len(methods):
        raise SystemExit(1)
    print(json.dumps(dict(start=start, finish=time.perf_counter_ns(), body=body)))


def measure(directory, name, env):
    begin = time.perf_counter_ns()
    output = subprocess.check_output([sys.executable, "-E", "-B", "benchmarks/runtime.py", "--snapshot", name],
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
        report.update(suiteVersion=3, versions=versions, python=platform.python_version(), system=platform.platform(),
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
    if sys.argv[1:2] in (["--exercise"], ["--snapshot"]):
        if sys.argv[1] == "--snapshot" and not (ROOT / "scripts/claim.mjs").is_file():
            Fixture.helper_runtime = "python"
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
