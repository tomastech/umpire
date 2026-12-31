import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
	awaitRerun,
	requireMergeable,
	template,
	watch,
} from "../scripts/pr-flow.mjs";
import {
	classify,
	gates,
	optIn,
	refresh,
	postRun as refreshHosted,
	repo,
} from "../scripts/umpire-checks.mjs";

const postRun = (event, read, write) =>
	refreshHosted(event, read, write, () => false);

import example from "../scripts/templates/pr.json" with { type: "json" };

const c = template({ ...example, checks: {}, local: ["links"] });
test("the affected recipe uses the plan's pinned comparison base", () => {
	const selected = template({ ...example, local: ["affected"] });
	assert.deepEqual(selected.flow.recipes.affected, [
		"Affected checks",
		"bun",
		"scripts/affected-checks.mjs",
		example.base,
		"--run",
	]);
});
function job(label, conclusion = "SUCCESS") {
	const [workflow, name] = label.split(" / ");
	return {
		checkSuite: {
			app: { slug: "github-actions" },
			workflowRun: {
				databaseId: 24,
				event: "pull_request",
				workflow: { name: workflow },
			},
		},
		conclusion,
		isRequired: false,
		name,
		status: conclusion ? "COMPLETED" : "IN_PROGRESS",
	};
}
const all = gates.map((k) => job(k));
function body(plan) {
	return (
		plan.body +
		"\n<!-- umpire:verification:start -->\n## Verification\n\nHead " +
		String.fromCharCode(96) +
		plan.head +
		String.fromCharCode(96) +
		" · base " +
		String.fromCharCode(96) +
		plan.base +
		String.fromCharCode(96) +
		"\n\n| Check | Status | Result |\n| --- | --- | --- |\n| Documentation links | Pass | Command passed |\n<!-- umpire:verification:end -->"
	);
}
const pr = {
	baseRefName: "main",
	baseRefOid: c.base,
	body: body(c),
	checks: all,
	headRefName: c.branch,
	headRefOid: c.head,
	headRepository: { nameWithOwner: repo },
	isDraft: false,
	mergeable: "MERGEABLE",
	mergeStateStatus: "CLEAN",
	number: 46,
	reviewDecision: null,
	reviewThreads: { nodes: [], totalCount: 0 },
	state: "OPEN",
	title: c.title,
};
const event = {
	repository: { full_name: repo },
	workflow_run: {
		event: "pull_request",
		head_repository: { full_name: repo },
		head_sha: c.head,
		id: 24,
		pull_requests: [{ number: 46 }],
	},
};

test("a new attempt waits for replaced failed jobs and never repeats the POST", async () => {
	const old = { ...job(gates[0], "FAILURE"), databaseId: 4 };
	const before = { ...pr, checks: [old] };
	const run = { head_sha: c.head, id: 24, run_attempt: 1 };
	let polls = 0;
	const replacement = await awaitRerun(
		c,
		run,
		before,
		() => {
			polls++;
			return {
				attempt: { ...run, run_attempt: polls === 1 ? 1 : 2 },
				pr:
					polls < 3
						? before
						: { ...pr, checks: [{ ...job(gates[0]), databaseId: 6 }] },
			};
		},
		() => {},
		async () => {},
	);
	assert.equal(polls, 3);
	assert.equal(replacement.checks[0].databaseId, 6);
	assert.equal(
		refreshHosted(
			event,
			() => pr,
			() => assert.fail("claim conflict"),
			() => true,
		),
		"claimed",
	);
});

test("ready waits for a delayed post-action table even after checks pass", async () => {
	let observations = 0;
	const steps = [];
	await watch(c, () => pr, {
		report: (step) => steps.push(step),
		settled: () => ++observations === 2,
		sleep: async () => {},
	});
	assert.equal(observations, 2);
	assert.deepEqual(steps, ["checks", "awaiting-summary"]);
});

test("strict templates and check policies keep the project's verify and audit gates", () => {
	assert.ok(c.body.includes(`/${c.head}/docs/releases/`));
	for (const fields of [
		{ apply: true },
		{ reviewed: "a".repeat(64) },
		{ local: ["custom"] },
		{ body: [optIn] },
		{ body: ["<!-- local-record:another -->"] },
		{ body: ["<!-- umpire-tracking:another -->"] },
		{ checks: { optional: [gates[0]] } },
		{ checks: { optional: ["test"], required: ["test"] } },
	])
		assert.throws(() => template({ ...example, ...fields }));
	assert.equal(classify([]).filter((r) => r.blocking).length, 6);
	for (const name of ["Verify / runtime", "Verify / browser-2"]) {
		const check = (status) =>
			classify([...all, job(name, status)]).find((r) => r.key === name);
		assert.equal(check("SKIPPED").blocking, false);
		assert.equal(check("FAILURE").blocking, true);
		assert.equal(check(null).blocking, true);
		assert.equal(check("SUCCESS").job, undefined);
		assert.throws(
			() => classify([{ context: name, state: "SUCCESS" }]),
			/producer/,
		);
	}
	assert.throws(() => classify([...all, all[0]]), /Ambiguous/);
	assert.throws(
		() => classify([{ context: "Verify / verify", state: "SUCCESS" }]),
		/producer/,
	);
	const status = (result, policy = {}, isRequired = false) =>
		classify(
			[...all, { context: "extra", isRequired, state: result }],
			policy,
		).find((r) => r.key === "extra");
	assert.equal(status("PENDING", { optional: ["extra"] }).blocking, false);
	assert.equal(status("ERROR", { optional: ["extra"] }, true).blocking, true);
	assert.equal(status("PENDING", { allowFailure: ["extra"] }).blocking, true);
	assert.equal(status("ERROR", { allowFailure: ["extra"] }).blocking, false);
	assert.equal(status("CANCELLED", { allowFailure: ["extra"] }).blocking, true);
	assert.equal(status("SKIPPED").blocking, true);
	assert.equal(
		classify([...all, job("Verify / formal", "SKIPPED")]).some(
			(r) => r.blocking,
		),
		false,
	);
	assert.equal(
		classify([...all, job("Verify / formal", "FAILURE")]).some(
			(r) => r.blocking,
		),
		true,
	);
});

test("watch prints changes, waits for missing gates, stops at failure or drift and resumes", async () => {
	const reports = [];
	const steps = [[], [job(gates[0], null)], all];
	let now = 0;
	const settings = {
		now: () => now,
		report: (_, data) => reports.push(data),
		sleep: async (ms) => {
			now += ms;
		},
	};
	await watch(c, () => ({ ...pr, checks: steps.shift() }), settings);
	assert.equal(reports[1].changed.length, 1);
	assert.equal(reports[2].remaining, 0);
	await assert.rejects(
		watch(c, () => ({ ...pr, headRefOid: "0".repeat(40) }), settings),
		/changed/,
	);
	await assert.rejects(
		watch(c, () => ({ ...pr, checks: [job(gates[0], "FAILURE")] }), settings),
		/failed/,
	);
	await assert.rejects(
		watch({ ...c, timeoutSeconds: 7 }, () => ({ ...pr, checks: [] }), settings),
		/pending/,
	);
	assert.equal((await watch(c, () => pr, settings)).rows.length, 6);
});

test("watch reuses the initial read and reports only changed runs and dropped checks", async () => {
	const extra = { context: "extra", state: "SUCCESS" };
	const first = job(gates[0], null);
	const retry = job(gates[0], null);
	retry.checkSuite.workflowRun.databaseId++;
	const reads = [[extra, first], [retry], all];
	const reports = [];
	await watch(c, () => ({ ...pr, checks: reads.shift() }), {
		initial: { ...pr, checks: [first, extra] },
		report: (_, data) => reports.push(data),
		sleep: async () => {},
	});
	assert.equal(reports.length, 3);
	assert.deepEqual(
		reports[1].changed.map((row) => row.run),
		[25],
	);
	assert.deepEqual(reports[1].removed, ["extra"]);
	assert.equal(reports[2].remaining, 0);
});

test("slow check reads do not delay due heartbeats until after the next poll", async () => {
	let now = 0;
	const beats = [];
	await watch(
		{ ...c, pollSeconds: 119, timeoutSeconds: 600 },
		() => {
			now += 40_000;
			return { ...pr, checks: now < 300_000 ? [] : all };
		},
		{
			heartbeat: () => beats.push(now),
			now: () => now,
			report: () => {},
			sleep: async (ms) => {
				now += ms;
			},
		},
	);
	assert.deepEqual(beats, [40_000, 159_000, 199_000, 318_000]);
});

test("wait-all keeps reporting other gates after a failure and still exits blocked", async () => {
	const failure = job(gates[0], "FAILURE");
	const steps = [[failure], [failure, ...all.slice(1)]];
	const events = [];
	await assert.rejects(
		watch(c, () => ({ ...pr, checks: steps.shift() }), {
			now: () => 0,
			report: (_, event) => events.push(event),
			sleep: async () => {},
			waitAll: true,
		}),
		/failed/,
	);
	assert.equal(steps.length, 0);
	assert.equal(events.at(-1).remaining, 1);
	assert.equal(events.at(-1).changed.length, gates.length - 1);
});

test("post-action refresh changes only recognized CI rows and preserves the illustrated PR and tracker", () => {
	const suffix = `\n\n<!-- local-record:${c.run} -->`;
	const initial = pr.body + suffix;
	let live = {
		...pr,
		body: initial,
		checks: [job(gates[0], null), { context: "external", state: "SUCCESS" }],
	};
	const write = (number, body) => {
		assert.equal(number, 46);
		live = { ...live, body };
	};
	assert.equal(
		postRun(event, () => live, write),
		"updated",
	);
	assert.ok(live.body.includes("| CI · plan | Pending |"));
	assert.ok(!live.body.includes("external"));
	live.checks = all;
	assert.equal(
		postRun(event, () => live, write),
		"updated",
	);
	assert.ok(live.body.includes("| CI · plan | Pass |"));
	assert.equal(
		postRun(event, () => live, write),
		"unchanged",
	);
	assert.equal(refresh(live.body, pr, []), initial);
	assert.throws(
		() =>
			refresh(
				live.body.replace("GitHub Actions succeeded", "manual note"),
				pr,
				[],
			),
		/Unrecognized/,
	);
	assert.throws(() => refresh(initial + optIn, pr, []), /ambiguous/);
	assert.throws(
		() => refresh(initial, { ...pr, baseRefOid: c.head }, []),
		/stale/,
	);
});

test("publisher rejects forks, replaced heads, unowned rows and concurrent edits", () => {
	const fail = () => assert.fail("no update expected");
	for (const change of [
		{ event: "push" },
		{ head_sha: c.base },
		{ head_repository: { full_name: "fork/test" } },
		{ id: 23 },
		{ pull_requests: [] },
	]) {
		postRun(
			{ ...event, workflow_run: { ...event.workflow_run, ...change } },
			() => pr,
			fail,
		);
	}
	postRun(event, () => ({ ...pr, body: "ordinary PR" }), fail);
	let count = 0;
	assert.throws(
		() =>
			postRun(
				event,
				() => (count++ ? { ...pr, body: `${pr.body} human edit` } : pr),
				fail,
			),
		/changed/,
	);
	const workflow = readFileSync(
		".github/workflows/pr-verification.yml",
		"utf8",
	);
	assert.match(workflow, /ref: \${{ github\.sha }}/);
	assert.doesNotMatch(
		workflow,
		/pull_request_target|download-artifact|secrets\.|contents: write/,
	);
});

test("merge refuses stale evidence, drafts, conflicts, failed gates and pending reviews", () => {
	const live = { ...pr, body: refresh(pr.body, pr, classify(all)) };
	requireMergeable(live, c, live);
	requireMergeable({ ...live, reviewDecision: "APPROVED" }, c, live);
	for (const change of [
		{ body: pr.body },
		{ isDraft: true },
		{ reviewDecision: "REVIEW_REQUIRED" },
		{ reviewDecision: "CHANGES_REQUESTED" },
		{ reviewThreads: { nodes: [{ isResolved: false }], totalCount: 1 } },
		{ mergeStateStatus: "BLOCKED" },
		{ mergeable: "CONFLICTING" },
		{ checks: [] },
	]) {
		assert.throws(() => requireMergeable({ ...live, ...change }, c, live));
	}
});
