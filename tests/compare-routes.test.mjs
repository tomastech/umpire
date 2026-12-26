import assert from "node:assert/strict";
import { test } from "node:test";
import { compareRoutes } from "../scripts/compare-routes.mjs";

test("paired delivery comparisons include failed attempts and do not estimate missing costs", () => {
	const observation = {
		costUSD: 0.1,
		elapsedSeconds: 30,
		incorrectBlocks: [],
		missedDefects: [],
		verified: true,
	};
	const pair = {
		base: "a".repeat(40),
		baseline: observation,
		checks: "held-out",
		id: "a",
		model: "fixture",
		routed: observation,
		tools: "fixture",
		work: "feature",
	};
	const failed = {
		...pair,
		id: "b",
		routed: {
			...observation,
			costUSD: null,
			missedDefects: ["direct-route"],
			verified: false,
		},
	};
	const [, routed] = compareRoutes([pair, failed]);
	assert.equal(routed.accepted, 1);
	assert.equal(routed.pairedVerified, 1);
	assert.equal(routed.missedDefects, 1);
	assert.equal(routed.costUSDPerAccepted, null);
	assert.equal(routed.meanSecondsToVerifiedHandoff, 30);
	assert.equal(routed.completionRate, 0.5);
	assert.equal(compareRoutes([pair])[1].meanSecondsToStop, null);
	const failures = [7, 27].map((elapsedSeconds) => ({
		...failed,
		id: `failed-${elapsedSeconds}`,
		routed: { ...failed.routed, elapsedSeconds },
	}));
	const [control, mixed] = compareRoutes([pair, ...failures]);
	assert.equal(control.meanSecondsToStop, null);
	assert.equal(mixed.meanSecondsToStop, 17);
	assert.equal(mixed.meanSecondsToVerifiedHandoff, 30);
	assert.throws(() => compareRoutes([pair, pair]));
	assert.equal(compareRoutes([failed])[1].meanSecondsToVerifiedHandoff, null);
});
