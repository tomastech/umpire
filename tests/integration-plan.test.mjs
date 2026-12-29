import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	integrationPlan,
	scheduleLookahead,
} from "../runtime/delivery/integration-plan.mjs";
import { main } from "../scripts/pr-flow.mjs";

test("lookahead requires two preflight plans and spare capacity", async () => {
	for (const args of [
		["plan", "--lookahead"],
		["plan", "--preflight", "--lookahead"],
		["plan", "next", "--preflight", "--lookahead", "--apply"],
	])
		await assert.rejects(main(args), /PR helper/);
	const ready = {
		checks: ["PENDING"],
		isDraft: false,
		mergeable: "MERGEABLE",
		number: 8,
		state: "OPEN",
	};
	for (const queued of [1, undefined, -1])
		assert.equal(scheduleLookahead([ready, ready], queued).status, "deferred");
	for (const change of [
		{ state: "CLOSED" },
		{ isDraft: true },
		{ reviewDecision: "CHANGES_REQUESTED" },
		{ checks: ["FAILURE", "SUCCESS"] },
		{ checks: [] },
		{ mergeable: "CONFLICTING" },
	])
		assert.equal(
			scheduleLookahead([{ ...ready, ...change }, ready], 0).status,
			"deferred",
		);
});

test("predict exact squash trees without writing refs, indexes or objects to the checkout", (t) => {
	const old = process.cwd();
	const root = mkdtempSync(join(tmpdir(), "umpire-preview-"));
	t.after(() => {
		process.chdir(old);
		rmSync(root, { force: true, recursive: true });
	});
	process.chdir(root);
	const git = (...args) =>
		execFileSync("git", args, { encoding: "utf8" }).trimEnd();
	git("init", "-q", "--template=", "--initial-branch=main");
	git("config", "user.name", "Fixture");
	git("config", "user.email", "fixture@example.invalid");
	writeFileSync("shared", "first\ntwo\nthree\nfour\nfive\nlast\n");
	const manifest = (first, last) =>
		`{"name":"fixture","scripts":{\n${first}\n\n\n\n\n\n\n${last}\n}}\n`;
	writeFileSync("package.json", manifest("", ""));
	git("add", ".");
	git("commit", "-qm", "Base");
	const base = git("rev-parse", "HEAD");
	const branch = (name, path, content) => {
		git("checkout", "-qb", name, base);
		writeFileSync(path, content);
		git("add", ".");
		git("commit", "-qm", name);
		return { base, branch: name, flow, head: git("rev-parse", "HEAD") };
	};
	let pulls;
	let queued = 0;
	const flow = {
		api: (path) => {
			assert.equal(path, "actions/runs?status=queued&per_page=1");
			return { total_count: queued };
		},
		baseBranch: "main",
		repo: "acme/repo",
	};
	const a = branch(
		"change-start",
		"shared",
		"new\ntwo\nthree\nfour\nfive\nlast\n",
	);
	const b = branch(
		"change-end",
		"shared",
		"first\ntwo\nthree\nfour\nfive\nend\n",
	);
	const c = branch("independent", "third", "third\n");
	const bad = branch("conflict", "shared", "incompatible\n");
	const broken = branch("whitespace", "bad", "trailing \n");
	const first = branch(
		"add-test",
		"package.json",
		manifest('"test":"test"', ""),
	);
	const last = branch(
		"add-start",
		"package.json",
		manifest("", '"start":"start"'),
	);
	const asPull = ({ head, branch }, i) => ({
		baseRefOid: base,
		commits: {
			nodes: [
				{ commit: { oid: head, statusCheckRollup: { state: "SUCCESS" } } },
			],
		},
		headRefName: branch,
		headRefOid: head,
		headRepository: { nameWithOwner: flow.repo },
		isDraft: false,
		mergeable: "MERGEABLE",
		number: i + 1,
		state: "OPEN",
	});
	const snapshot = (revision = base, totalCount = pulls.length) =>
		JSON.stringify({
			data: {
				repository: {
					nameWithOwner: flow.repo,
					pullRequests: { nodes: pulls, totalCount },
					ref: { target: { oid: revision } },
				},
			},
		});
	const request = (endpoint, ...args) => {
		assert.equal(endpoint, "graphql");
		assert.ok(args.includes("ref=refs/heads/main"));
		return snapshot();
	};
	const run = (plans, extra = {}) => {
		pulls = plans.map(asPull);
		pulls.push({
			...asPull(c, 50),
			files: { nodes: [{ path: "shared" }, { path: "other" }], totalCount: 51 },
			headRepository: { nameWithOwner: "other/repo" },
		});
		return integrationPlan(plans, base, {
			lookahead: true,
			prerequisites: true,
			request,
			...extra,
		});
	};
	git("checkout", "-q", "main");
	const observed = () =>
		["show-ref", "count-objects", "status"].map((key) => git(key));
	const before = observed();
	const result = run([a, b, c]);
	assert.equal(result.status, "predicted");
	assert.deepEqual(result.outside, [51]);
	assert.deepEqual(result.outsidePaths, [
		{ incomplete: true, number: 51, overlap: ["shared"] },
	]);
	assert.deepEqual(
		result.candidates.map((row) => row.overlap),
		[[], ["shared"], []],
	);
	assert.deepEqual(result.lookahead, {
		checks: { "git diff --check": "passed" },
		number: 2,
		status: "passed",
		tree: result.candidates[1].tree,
	});
	assert.deepEqual(observed(), before);
	const conflict = run([a, bad, c]);
	assert.equal(conflict.status, "conflict");
	assert.deepEqual(conflict.conflicts, ["shared"]);
	assert.equal(conflict.candidates.length, 1);
	assert.equal(run([a, broken]).lookahead.status, "failed");
	for (const plan of [first, last])
		assert.equal(
			run([a, plan]).lookahead.checks["package.json syntax"],
			"passed",
		);
	const combined = run([first, last]);
	assert.equal(combined.status, "predicted");
	assert.equal(combined.lookahead.status, "failed");
	assert.deepEqual(combined.lookahead.checks, {
		"git diff --check": "passed",
		"package.json syntax": "failed",
	});
	let reads = 0;
	assert.equal(
		run([a, b], { request: () => snapshot(reads++ === 0 ? base : c.head) })
			.status,
		"invalidated",
	);
	assert.equal(reads, 2);
	reads = 0;
	assert.equal(
		run([a, b, c], {
			request: () => {
				if (reads++) pulls.splice(2, 1);
				return snapshot();
			},
		}).status,
		"invalidated",
	);
	reads = 0;
	assert.equal(
		run([a, b], {
			request: () => {
				if (reads++) pulls[1].headRefOid = c.head;
				return snapshot();
			},
		}).status,
		"invalidated",
	);
	assert.equal(
		run([a, b], { request: () => snapshot(base, 101) }).status,
		"unavailable",
	);
	assert.equal(run([a, { ...b, base: a.head }]).status, "stale");
	assert.equal(run([a, { ...b, head: "0".repeat(40) }]).status, "unavailable");
	assert.equal(run([a, a]).status, "invalid-order");
	queued = 2;
	assert.equal(run([a, b]).lookahead.reason, "queue");
	queued = 0;
	assert.equal(
		run([a, b], {
			request: () => {
				pulls[0].potentialMergeCommit = {
					statusCheckRollup: { state: "FAILURE" },
				};
				return snapshot();
			},
		}).lookahead.reason,
		"pr",
	);
	pulls[0].headRefOid = c.head;
	assert.equal(
		integrationPlan([a, b], base, { prerequisites: true, request }).status,
		"stale",
	);
	for (const [i, p] of [a, b, c].entries()) {
		git("merge", "--quiet", "--squash", p.head);
		assert.equal(git("write-tree"), result.candidates[i].tree);
		git("commit", "-qm", "squash");
	}
});
