import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDecisions, checkPlan } from "../check-decisions.ts";

function replay(planned: boolean) {
	const common = {
		artifact: "bundle",
		controls: ["offline"],
		driver: "app-v1",
		environment: "phone",
		fixture: "empty",
		resources: [],
		revision: "a".repeat(40),
	};
	let plan = checkPlan.parse({
		outcome: "Validate a repaired build",
		required: [
			{
				...common,
				assertions: ["format"],
				id: "lint",
				inputs: "b".repeat(64),
				neededBy: 0,
			},
		],
		runs: [],
		startedAt: 0,
		stopWhen: "All checks pass",
	});
	const lint = plan.required[0];
	let elapsed = 0;
	let prompts = 0;
	for (const inputs of ["c".repeat(64), "d".repeat(64)]) {
		if (!plan.constraints?.length) {
			prompts++;
			plan.constraints = ["Test offline"];
		}
		const smoke = {
			...lint,
			assertions: ["launch"],
			id: "smoke",
			inputs,
			neededBy: 2,
			step: 1,
		};
		const suite = {
			...smoke,
			assertions: ["launch", "pause"],
			id: "suite",
			step: 2,
		};
		plan.required = [lint, smoke, suite];
		const { decisions } = checkDecisions(plan);
		for (const [check, ms] of [
			[lint, 5],
			[smoke, 10],
			[suite, 40],
		] as const) {
			if (
				planned &&
				!decisions.some((d) => d.check === check.id && d.action === "run")
			)
				continue;
			const broken =
				check.assertions.includes("pause") && inputs.startsWith("c");
			plan.runs.push({
				...common,
				assertions: check.assertions,
				defects: broken ? ["pause-bug"] : [],
				exact: true,
				finishedAt: elapsed + ms,
				id: `${check.id}-${elapsed}`,
				inputs: check.inputs,
				reason: "Check selected build",
				startedAt: elapsed,
				status: broken ? "fail" : "pass",
			});
			elapsed += ms;
		}
		const { metrics } = checkDecisions(plan);
		assert.deepEqual(
			metrics.missingRequired,
			inputs.startsWith("c") ? ["suite", "smoke"] : [],
		);
		plan = checkPlan.parse({
			...plan,
			constraints: planned ? plan.constraints : undefined,
		});
	}
	const { metrics } = checkDecisions({ ...plan, achievedAt: elapsed });
	assert.equal(metrics.defectsCaught, 1);
	assert.deepEqual(metrics.missedDefects, []);
	return {
		duplicate: metrics.duplicateRunnerMs,
		elapsed: metrics.elapsedMs,
		feedback: plan.runs[0].finishedAt,
		found: plan.runs.find((r) => r.defects.length)?.finishedAt,
		prompts,
	};
}

test("a rolling plan catches the same defect sooner and preserves early feedback across a simulated handoff", () => {
	assert.deepEqual(replay(false), {
		duplicate: 5,
		elapsed: 110,
		feedback: 5,
		found: 55,
		prompts: 2,
	});
	assert.deepEqual(replay(true), {
		duplicate: 0,
		elapsed: 85,
		feedback: 5,
		found: 45,
		prompts: 1,
	});
});
