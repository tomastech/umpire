import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
		suiteVersion: 3,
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
		{ ...current, suiteVersion: 2 },
		{ ...current, timingSource: "github-actions" },
		{ ...current, timingSource: undefined },
	]) {
		const result = compareTimings(current, baseline);
		assert.equal(result.deltaPercent, null);
		assert.equal(result.reasons.length, 1);
		assert.equal(compareTimings(baseline, current).deltaPercent, null);
	}
});

test("offline timings require the production Bun helpers even with Python sources present", (t) => {
	const root = mkdtempSync(join(tmpdir(), "umpire-timing-check-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	writeFileSync(
		join(root, "bun"),
		'#!/bin/sh\necho "$2" > "$0.called"\nexit 42\n',
		{ mode: 0o700 },
	);
	for (const [scenario, helper] of [
		["delivery-contended-claim", "claim"],
		["delivery-proof", "delivery_proof"],
		["intake-named-issue", "gh_snapshot"],
	]) {
		const result = spawnSync(
			"python3",
			["-E", "-B", "benchmarks/runtime.py", "--exercise", scenario],
			{
				encoding: "utf8",
				env: { HOME: root, PATH: `${root}:${process.env.PATH}` },
				timeout: 30000,
			},
		);
		assert.equal(result.status, 1, result.stderr);
		assert.ok(
			readFileSync(join(root, "bun.called"), "utf8")
				.trim()
				.endsWith(`/scripts/${helper}.mjs`),
		);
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
