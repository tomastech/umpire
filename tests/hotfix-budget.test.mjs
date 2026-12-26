import assert from "node:assert/strict";
import { test } from "node:test";
import { measure } from "../scripts/hotfix-budget.mjs";

const head = "a".repeat(40);
const base = "b".repeat(40);
const repo = { full_name: process.env.GITHUB_REPOSITORY || "tomastech/umpire" };

function fixture({ release, run, job, parents, changes, version } = {}) {
	const successful = { conclusion: "success", head_sha: base, run_attempt: 1 };
	function query(path) {
		if (path === "releases/tags/v1.2.5")
			return {
				draft: false,
				prerelease: false,
				published_at: "2026-12-26T14:05:00Z",
				tag_name: "v1.2.5",
				target_commitish: head,
				...release,
			};
		if (path === "actions/runs/42/jobs")
			return {
				jobs: [
					{
						...successful,
						completed_at: "2026-12-26T14:00:00Z",
						name: "verify",
						steps: [{ conclusion: "success", name: `Verified main ${base}` }],
						...job,
					},
				],
				total_count: 1,
			};
		assert.equal(
			path,
			`actions/workflows/verify.yml/runs?event=push&head_sha=${base}&per_page=2`,
		);
		return {
			total_count: 1,
			workflow_runs: [
				{
					...successful,
					event: "push",
					head_branch: "main",
					head_repository: repo,
					id: 42,
					path: ".github/workflows/verify.yml",
					repository: repo,
					status: "completed",
					...run,
				},
			],
		};
	}
	return measure("v1.2.5", query, (cmd, ...args) => {
		if (cmd === "rev-list") return parents ?? `${head} ${base}`;
		if (cmd === "diff")
			return args.includes("--summary") ? "" : (changes ?? "M\tpackage.json\n");
		if (cmd === "show")
			return `{\n\t"version": "${args[0].startsWith(base) ? "1.2.4" : (version ?? "1.2.5")}"\n}`;
		assert.deepEqual(
			[cmd, ...args],
			["merge-base", "--is-ancestor", head, "refs/remotes/origin/main"],
		);
	});
}

test("the verified main to published patch budget includes exactly five minutes", () => {
	const pass = fixture();
	assert.equal(pass.seconds, 300);
	assert.equal(pass.withinBudget, true);
	assert.equal(
		fixture({ release: { published_at: "2026-12-26T14:05:01Z" } }).withinBudget,
		false,
	);
});

test("incomplete or conflicting delivery evidence cannot meet the budget", () => {
	for (const item of [
		{ release: { draft: true } },
		{ release: { target_commitish: base } },
		{ parents: `${head} ${base} ${head}` },
		{ changes: "M\tpackage.json\nM\tREADME.md\n" },
		{ version: "1.3.0" },
		{ run: { head_branch: "topic" } },
		{ run: { run_attempt: 2 } },
		{ job: { steps: [] } },
		{ job: { head_sha: head } },
		{ job: { completed_at: undefined } },
		{ job: { completed_at: "2026-12-26T14:06:00Z" } },
	])
		assert.equal(fixture(item), undefined);
});
