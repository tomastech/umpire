import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreAssistance } from "../benchmarks/model.mjs";
import { compareTimings } from "../benchmarks/run.mjs";
import { failedWorkflow } from "../benchmarks/workflows.mjs";

test("failed workflow timings distinguish execution and outcome failures without exposing provider output", () => {
	for (const [code, reason] of [
		[1, "command-failed"],
		["ETIMEDOUT", "timeout"],
		["ERR_ASSERTION", "outcome-mismatch"],
		[undefined, "fixture-error"],
	]) {
		assert.deepEqual(
			failedWorkflow({ code, stderr: "private diagnostic" }, 112.6),
			{
				elapsedMs: 113,
				passed: false,
				reason,
			},
		);
	}
});

test("timing deltas require clean, matched runs and at least 20 samples for p95", () => {
	const run = (repeat, duration = 2) => ({
		checkout: { dirty: false },
		environment: { cpu: "test" },
		repeat,
		results: {
			scenario: {
				medianMs: duration,
				p95Ms: duration,
				samplesMs: Array(repeat).fill(duration),
				trialsPerSecond: 1000 / duration,
			},
		},
		timingSource: "local",
	});
	const current = run(20, 4);
	const comparison = compareTimings(current, run(20));
	assert.deepEqual(comparison.deltaPercent.scenario, {
		medianMs: 100,
		p95Ms: 100,
		trialsPerSecond: -50,
	});
	assert.equal(
		compareTimings(run(10), run(10)).deltaPercent.scenario.p95Ms,
		null,
	);
	for (const baseline of [
		run(10),
		{ ...current, environment: { cpu: "other" } },
		{ ...current, checkout: { dirty: true } },
		{ ...current, timingSource: "github-actions" },
		{ ...current, timingSource: undefined },
	]) {
		const result = compareTimings(current, baseline);
		assert.equal(result.deltaPercent, null);
		assert.equal(result.reasons.length, 1);
		assert.equal(compareTimings(baseline, current).deltaPercent, null);
	}
});

test("assistance preserves direction, polarity, review and the verified revision", () => {
	const inverted = (request) => ({
		...request,
		executor: "rules",
		requiresReview: true,
		suggestion:
			request.operation === "failure"
				? { summary: "The report returned 8 rows. Expected 3 rows." }
				: {
						criterion: "Reload resets the selected theme.",
						title: "Persist the theme.",
					},
	});
	const scored = scoreAssistance("rules", false, inverted);
	assert.deepEqual(
		scored.results.slice(-2).map((r) => r.status),
		["miss", "miss"],
	);
	const changed = scoreAssistance("rules", false, (request) => ({
		...inverted(request),
		head: "a".repeat(40),
	}));
	assert.equal(changed.results.at(-1).status, "invalid");
	const unchecked = scoreAssistance("rules", true, (request) => ({
		...inverted(request),
		requiresReview: false,
	}));
	assert.ok(unchecked.results.every((r) => r.status === "invalid"));
	const offline = scoreAssistance("local", true, () => null);
	assert.ok(offline.results.every((r) => r.status === "unavailable"));
	assert.equal(offline.duplicates.precision, null);
});

test("challenge results count both kinds of duplicate error and classification misses", () => {
	const result = scoreAssistance("rules", true, ({ operation, text }) => ({
		executor: "rules",
		operation,
		requiresReview: true,
		suggestion:
			operation === "duplicates"
				? { ids: text.startsWith("Export") ? ["A"] : [] }
				: { type: "task" },
	}));
	assert.deepEqual(result.byType.task, { matched: 1, total: 1 });
	assert.deepEqual(result.byType.bug, { matched: 0, total: 1 });
	assert.deepEqual(result.duplicates, {
		falseNegatives: 1,
		falsePositives: 1,
		precision: 0.5,
		recall: 0.5,
		truePositives: 1,
	});
});
