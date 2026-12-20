import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkDecisions } from "../check-decisions.ts";
import { verificationCommand } from "../verification-plan.ts";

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

function decide(runs: unknown[], change = {}) {
	return checkDecisions({ ...plan, required: [{ ...check, ...change }], runs })
		.decisions[0];
}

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
