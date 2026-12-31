import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkDecisions, completedChecks } from "../check-decisions.ts";
import { trackingCommand } from "../tracking-cli.ts";
import { verificationCommand } from "../verification-plan.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

const check = {
	artifact: "bundle",
	assertions: ["launch"],
	controls: ["offline"],
	driver: "app-v1",
	environment: "phone",
	fixture: "empty",
	id: "quick",
	inputs: "b".repeat(64),
	resources: ["simulator"],
	revision: "a".repeat(40),
};
const full = { ...check, assertions: ["launch", "pause"], id: "suite" };
const running = {
	...full,
	id: "run1",
	reason: "Confirm launch and pause",
	startedAt: 10,
	status: "running",
};
const passed = { ...running, finishedAt: 60, status: "pass" };
const failed = {
	...passed,
	finishedAt: 95,
	id: "run2",
	startedAt: 65,
	status: "fail",
};
const plan = {
	outcome: "Publish source",
	required: [check],
	runs: [passed],
	startedAt: 0,
	stopWhen: "Source is visible and mandatory checks pass",
};

test("completion waits for outstanding work and conflicting focused results", () => {
	const ready = { ...plan, required: [full] };
	assert.equal(completedChecks(ready), true);
	assert.equal(completedChecks(ready, "b".repeat(40)), false);
	assert.equal(completedChecks(ready, full.revision), true);
	assert.equal(completedChecks({ ...ready, runs: [running] }), false);
	const narrow = { ...failed, assertions: ["pause"] };
	for (const startedAt of [1, 65]) {
		assert.equal(
			completedChecks({ ...ready, runs: [passed, { ...narrow, startedAt }] }),
			false,
		);
	}
	assert.equal(
		completedChecks({
			...ready,
			runs: [narrow, { ...passed, finishedAt: 110, startedAt: 96 }],
		}),
		true,
	);
});

function decide(runs: unknown[], change = {}) {
	return checkDecisions({ ...plan, required: [{ ...check, ...change }], runs })
		.decisions[0];
}

test("known matching checks agree with completion for every history through four attempts", () => {
	let checked = 0;
	function explore(runs: unknown[], last?: string, active = false) {
		const ready = !active && last === "pass";
		assert.equal(decide(runs).action === "reuse", ready);
		assert.equal(completedChecks({ ...plan, runs }, check.revision), ready);
		checked++;
		if (runs.length === 4) return;
		const startedAt = 10 * (runs.length + 1);
		for (const status of [
			"pass",
			"fail",
			"infrastructure",
			"cancelled",
			"running",
			"cancelling",
		]) {
			const pending = status === "running" || status === "cancelling";
			const run = {
				...check,
				finishedAt: pending ? undefined : startedAt + 1,
				id: `attempt-${startedAt}`,
				reason: "test",
				startedAt,
				status,
			};
			explore([...runs, run], status, active || pending);
		}
	}
	explore([]);
	assert.equal(checked, 1555);
});

test("the private plan compares broad and focused checks before dispatch", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "decisions-"));
	t.after(() => rm(dir, { force: true, recursive: true }));
	const path = join(dir, "plan.json");
	await writeFile(
		path,
		JSON.stringify({ ...plan, required: [check, full], runs: [] }),
	);
	const args = ["--decide", path];
	const result = await verificationCommand(args);
	assert("decisions" in result && result.advisory);
	assert.deepEqual(
		result.decisions.map((d) => [d.check, d.action, d.planned]),
		[
			["suite", "run", undefined],
			["quick", "join", "suite"],
		],
	);
	await assert.rejects(verificationCommand([...args, "--validate", "digest"]));
	await assert.rejects(verificationCommand(["--decide", "relative"]));
	assert.throws(() => checkDecisions({ ...plan, runs: [passed, passed] }));
	assert.throws(() =>
		checkDecisions({ ...plan, runs: [{ ...passed, reason: "" }] }),
	);
	assert.throws(() => checkDecisions({ ...plan, stopWhen: "" }));
});

test("look ahead across steps without deferring early feedback or accepting a scheduled result", () => {
	const later = { ...full, step: 3 };
	const future = checkDecisions({
		...plan,
		required: [check, later],
		runs: [],
	});
	assert.equal(future.decisions[1].planned, "suite");
	assert.deepEqual(future.metrics.missingRequired, ["suite", "quick"]);
	const urgent = checkDecisions({
		...plan,
		required: [later, { ...check, neededBy: 1 }],
		runs: [],
	});
	assert.equal(urgent.decisions[0].check, "quick");
	assert.equal(urgent.decisions[0].action, "run");
	const tied = checkDecisions({
		...plan,
		required: [
			check,
			{
				...later,
				assertions: check.assertions,
				controls: ["offline", "restore"],
			},
		],
		runs: [],
	});
	assert.equal(tied.decisions[1].planned, "suite");
	assert.equal(decide([{ ...passed, status: "cancelled" }]).action, "run");
	assert.equal(decide([failed]).action, "block");
});

test("task plans survive handoff, protect completed attempts and reject concurrent saves", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-handoff-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const task = await trackingCommand([
		"create",
		"issue",
		"--local-only",
		"--root",
		root,
		"--title",
		"Handoff",
	]);
	assert(task && typeof task === "object" && "id" in task);
	const args = ["--root", root, "--task", String(task.id)];
	const path = join(root, "plan.json");
	const save = async (generation: number, update: object) => {
		await writeFile(path, JSON.stringify({ ...plan, ...update }));
		return verificationCommand([
			...args,
			"--generation",
			String(generation),
			"--decide",
			path,
		]);
	};
	const initial = await save(0, {
		constraints: ["Wait for sign-off"],
		runs: [running],
	});
	assert("decisions" in initial && initial.decisions[0].action === "join");
	await assert.rejects(save(0, {}), /generation/);
	const approved = await save(1, {});
	assert("decisions" in approved && approved.decisions[0].action === "reuse");
	const other = await verificationCommand(args);
	assert("plan" in other && other.plan);
	assert.deepEqual(other.plan.constraints, ["Wait for sign-off"]);
	assert.equal(other.plan.runs[0].status, "pass");
	await assert.rejects(
		save(2, { runs: [{ ...passed, status: "fail" }] }),
		/replace/,
	);
	const changed = await save(2, {
		required: [
			check,
			{ ...full, id: "new", inputs: "e".repeat(64), resources: [] },
		],
		runs: [],
	});
	assert("decisions" in changed);
	assert.deepEqual(changed.metrics.missingRequired, ["new"]);
	await trackingCommand([
		"edit",
		String(task.id),
		"--root",
		root,
		"--local-only",
		"--title",
		"New requirements",
	]);
	const invalid = await save(3, { runs: [] });
	assert("decisions" in invalid && invalid.decisions[0].action === "run");
	assert(
		!JSON.stringify(await trackingCommand(["list", "--root", root])).includes(
			"Wait for sign-off",
		),
	);
});

test("reuse preserves provenance and requires complete matching coverage", () => {
	assert.equal(decide([passed]).action, "reuse");
	const revision = "f".repeat(40);
	for (const change of [
		{ revision },
		{ inputs: "c".repeat(64) },
		{ inputs: null },
		{ controls: ["recovery"] },
		{ driver: "app-v2" },
		{ fixture: "other" },
		{ artifact: "source" },
		{ environment: "tablet" },
		{ assertions: ["restart"] },
		{ freshAfter: 30 },
	])
		assert.equal(decide([passed], change).action, "run");
	const reuse = decide([passed], { exact: false, revision });
	assert.equal(reuse.action, "reuse");
	assert.equal(reuse.revision, check.revision);
	assert.equal(reuse.finishedAt, passed.finishedAt);
	assert.equal(decide([], { unavailable: "No tablet" }).action, "block");
});

test("a later or simultaneous cancellation prevents both reuse and completion in either order", () => {
	for (const startedAt of [passed.startedAt, passed.finishedAt + 1]) {
		const cancelled = { ...failed, startedAt, status: "cancelled" };
		for (const runs of [
			[passed, cancelled],
			[cancelled, passed],
		]) {
			assert.equal(decide(runs).action, "run");
			assert.equal(completedChecks({ ...plan, runs }), false);
		}
	}
	assert.equal(decide([passed], { unavailable: "Offline" }).action, "block");
	const earlier = {
		...failed,
		finishedAt: 5,
		startedAt: 1,
		status: "cancelled",
	};
	assert.equal(decide([earlier, passed]).action, "reuse");
	assert.equal(completedChecks({ ...plan, runs: [earlier, passed] }), true);
});

test("simultaneous duplicate attempts count once regardless of input order", () => {
	const other = { ...passed, finishedAt: 50, id: "run2" };
	for (const runs of [
		[passed, other],
		[other, passed],
	]) {
		assert.equal(
			checkDecisions({ ...plan, runs }).metrics.duplicateRunnerMs,
			40,
		);
	}
});

test("join equivalent work, hold resources through cancellation and invalidate changed inputs", () => {
	assert.equal(decide([running]).action, "join");
	assert.equal(decide([{ ...running, status: "cancelling" }]).action, "block");
	assert.equal(decide([running], { inputs: "e".repeat(64) }).action, "block");
	assert.equal(
		decide([running], { inputs: "e".repeat(64), resources: [] }).action,
		"run",
	);
	assert.equal(decide([running], { environment: "tablet" }).action, "block");
	assert.equal(
		decide([running], { environment: "tablet", resources: ["tablet"] }).action,
		"run",
	);
});

test("keep failures, block ambiguous attempts and allow one corrected infrastructure retry", () => {
	const retry = {
		correction: "Restarted unavailable runner",
		failure: failed.id,
	};
	assert.equal(decide([failed, passed]).action, "block");
	assert.equal(decide([failed, passed], { retry }).action, "block");
	assert.equal(
		decide([passed, { ...failed, startedAt: passed.startedAt }]).action,
		"block",
	);
	const infra = { ...failed, status: "infrastructure" };
	assert.equal(decide([passed, infra]).action, "block");
	assert.equal(decide([passed, infra], { retry }).retryOf, failed.id);
	const again = { ...infra, finishedAt: 115, id: "run3", startedAt: 100 };
	assert.equal(decide([passed, { ...failed, startedAt: 5 }]).action, "block");
	assert.equal(
		decide([infra, { ...again, status: "cancelled" }], { retry }).action,
		"block",
	);
	assert.equal(
		decide([infra, { ...passed, status: "fail" }], { retry }).action,
		"block",
	);
	assert.equal(decide([infra], { driver: "other", retry }).action, "block");
	assert.equal(
		decide([infra], { assertions: ["launch", "save"], retry }).action,
		"block",
	);
	assert.equal(
		decide([infra, again], { retry: { ...retry, failure: again.id } }).action,
		"block",
	);
	const result = checkDecisions({
		...plan,
		runs: [
			infra,
			{ ...again, reason: retry.correction, retry, status: "pass" },
			{ ...passed, finishedAt: 130, freshAfter: 120, startedAt: 121 },
		],
	});
	assert.equal(result.decisions[0].action, "reuse");
	assert.deepEqual(result.failures, [failed.id]);
	assert.equal(result.metrics.retries, 1);
});

test("replay uses only earlier observations and counts runner time separately from elapsed time", () => {
	const result = checkDecisions({
		...plan,
		achievedAt: 130,
		runs: [
			passed,
			{ ...failed, defects: ["pause-bug"] },
			{ ...passed, finishedAt: 50, id: "overlap", startedAt: 20 },
		],
	});
	assert.deepEqual(result.metrics, {
		defectsCaught: 1,
		duplicateRunnerMs: 60,
		elapsedMs: 130,
		missedDefects: ["pause-bug"],
		missingRequired: ["quick"],
		retries: 0,
	});
});
