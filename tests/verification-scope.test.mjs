import assert from "node:assert/strict";
import { test } from "node:test";
import { classify, versionChange } from "../scripts/verification-scope.mjs";

const base = "1".repeat(40),
	head = "2".repeat(40),
	prHead = "3".repeat(40),
	tree = "4".repeat(40);
const repo = "example/site",
	repository = { full_name: repo };
const push = { base, event: "push", head, parents: [base], prHead, repo, tree };

function provider({
	event = "pull_request",
	revision = prHead,
	conclusion = "success",
	attempt = 1,
	marker = `Full verification ${base} ${prHead} ${tree}`,
} = {}) {
	const run = {
		conclusion,
		event,
		head_branch: "main",
		head_repository: repository,
		head_sha: revision,
		id: 1,
		path: ".github/workflows/verify.yml",
		pull_requests: [{ number: 42 }],
		repository,
		run_attempt: attempt,
		status: "completed",
	};
	return (path) => {
		if (path.endsWith("/pulls"))
			return [
				{
					base: { ref: "main", repo: repository, sha: base },
					head: { repo: repository, sha: prHead },
					merge_commit_sha: head,
					merged_at: "today",
					number: 42,
				},
			];
		if (path.endsWith("/jobs"))
			return {
				jobs: [
					{ ...run, name: "verify", steps: [{ conclusion, name: marker }] },
				],
				total_count: 1,
			};
		return { total_count: 1, workflow_runs: [run] };
	};
}

test("squash reuse requires the same verified PR, parent and tree", () => {
	assert.equal(classify({ ...push, query: provider() }), "delivered");
	for (const changes of [
		{ tree: head },
		{ parents: [base, prHead] },
		{ query: provider({ attempt: 2 }) },
		{ query: provider({ conclusion: "failure" }) },
		{ query: provider({ marker: "other" }) },
		{ query: provider({ revision: base }) },
	]) {
		assert.equal(classify({ ...push, query: provider(), ...changes }), "full");
	}
});

test("linked runs cannot override a conflicting original parent", () => {
	const original = provider();
	const query = (path) => {
		const result = original(path);
		if (path === `commits/${head}/pulls`) result[0].base.sha = prHead;
		return result;
	};
	assert.equal(classify({ ...push, query }), "full");
});

test("deleted branch requires independent association with exactly the same merged PR", () => {
	const original = provider();
	const query = (path) => {
		const result = original(path);
		if (result.workflow_runs) result.workflow_runs[0].pull_requests = [];
		return result;
	};
	assert.equal(classify({ ...push, query }), "delivered");
	const [pr] = original("pulls/42/pulls");
	for (const matches of [
		null,
		[],
		[null],
		[pr, pr],
		[{ ...pr, number: 43 }],
		[{ ...pr, merge_commit_sha: base }],
		[{ ...pr, merged_at: null }],
		[{ ...pr, base: { ...pr.base, ref: "other" } }],
		[{ ...pr, base: { ...pr.base, sha: prHead } }],
		[{ ...pr, base: { ...pr.base, repo: null } }],
		[{ ...pr, head: { ...pr.head, repo: null } }],
		[{ ...pr, head: { ...pr.head, sha: head } }],
	]) {
		assert.equal(
			classify({
				...push,
				query: (path) =>
					path === `commits/${prHead}/pulls` ? matches : query(path),
			}),
			"full",
		);
	}
});

test("only an exact release increment over a verified base uses focused checks", () => {
	const before = '\t"version": "1.1.4"';
	const json = (field) => `{\n${field}\n}`;
	const after = json(before.replace("1.1.4", "1.2.0"));
	assert.equal(versionChange(json(before), after), "minor");
	assert.equal(versionChange(json(before), `${after} `), undefined);
	const query = provider({
		event: "push",
		marker: `Verified main ${base}`,
		revision: base,
	});
	const release = { ...push, query, version: "minor" };
	assert.equal(classify(release), "minor");
	assert.equal(
		classify({ ...release, event: "pull_request", parents: [base, prHead] }),
		"minor",
	);
	assert.equal(classify({ ...release, query: provider() }), "full");
	assert.equal(classify({ ...release, parents: [prHead] }), "full");
});
