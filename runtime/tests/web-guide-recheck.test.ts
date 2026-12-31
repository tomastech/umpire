import assert from "node:assert/strict";
import { test } from "node:test";
import type { GuideSession } from "@umpire/contracts/web-guide";
import { planGuide } from "../web-guide.ts";
import { recheck } from "../web-guide-recheck.ts";

const search = { by: "role", name: "Search", role: "searchbox" };
const proof = { by: "role", name: "Prepare the colour proof", role: "button" };
const step = { automated: "e2e", recovery: "Reopen the board." };
const visible = {
	check: "visible",
	human: "review",
	question: "Can you see the proof?",
	target: proof,
};
const input = {
	base: "a".repeat(40),
	criteria: [
		{
			authority: "agent",
			description: "Exercise search",
			id: "e2e",
			required: true,
			verification: { expected: "pass", recipe: "search" },
		},
		{
			authority: "human",
			description: "Inspect search after Escape",
			id: "review",
			required: true,
		},
		{
			authority: "agent",
			description: "Exercise navigation",
			id: "navigate",
			required: true,
		},
		{
			authority: "human",
			description: "Inspect navigation",
			id: "links",
			required: true,
		},
		{
			authority: "agent",
			description: "Obtain independent review",
			id: "independent",
			independentReview: { producer: "author" },
			required: true,
		},
	],
	environment: "chromium",
	fixture: "Print Studio",
	journeys: [
		{
			id: "board",
			route: "/dashboard",
			steps: [
				{
					...step,
					action: { kind: "fill", target: search, value: "colour" },
					id: "filter",
					instruction: "Enter colour",
					observations: [{ ...visible, id: "card" }],
				},
				{
					...step,
					action: { kind: "click", target: proof },
					id: "open",
					instruction: "Open proof",
					observations: [
						{
							...visible,
							id: "details",
							target: { by: "role", name: "Proof", role: "dialog" },
						},
					],
				},
				{
					...step,
					action: { key: "Escape", kind: "press" },
					id: "close",
					instruction: "Press Escape",
					observations: [
						{ ...visible, check: "focused", id: "focus" },
						{
							...visible,
							check: "value",
							expected: "colour",
							id: "search",
							question: "Is colour still in search?",
							target: search,
						},
					],
				},
			],
			test: "retain search",
		},
		{
			id: "navigation",
			route: "/home",
			steps: [
				{
					...step,
					action: {
						kind: "click",
						target: { by: "role", name: "Help", role: "link" },
					},
					automated: "navigate",
					id: "help",
					instruction: "Open Help",
					observations: [
						{
							...visible,
							human: "links",
							id: "heading",
							target: { by: "role", name: "Help", role: "heading" },
						},
					],
					route: "/help",
				},
			],
			test: "open help",
		},
	],
	pullRequest: 3,
	repo: "example/studio",
	role: "Design",
	schemaVersion: 1,
};
function plan(revision: string, changes: Partial<typeof input> = {}) {
	const head = revision.repeat(40);
	return planGuide({
		...input,
		...changes,
		head,
		preview: { build: head, origin: "https://preview.example.com" },
	});
}
const old = plan("b");
const fixed = plan("c");
const rejected: GuideSession["decisions"][number] = {
	actual: "pass",
	attemptId: "4eb4c2b9-6599-407a-b309-d4bf53e58b39",
	mode: "replay",
	note: "Search cleared after Escape.",
	observationId: "search",
	observedAt: "2026-01-02T03:04:05.000Z",
	verdict: "reject",
};

test("a scoped retention fix reopens search with its reproduction path and no inherited decisions", () => {
	const decisions: GuideSession["decisions"] = [
		{ ...rejected, note: "", observationId: "focus", verdict: "confirm" },
		rejected,
	];
	const plan = recheck(old, fixed, decisions, "board");
	assert.equal(plan.scope, "focused");
	assert.equal(plan.start, "search");
	assert.deepEqual(
		plan.rerun.map((run) => run.journey),
		["board"],
	);
	assert.deepEqual(plan.previous.decisions, decisions);
	assert.notEqual(plan.current.guideId, plan.previous.guideId);
	assert.equal(plan.findings.length, 1);
	const [finding] = plan.findings;
	assert.equal(finding.attemptId, rejected.attemptId);
	assert.equal(finding.note, rejected.note);
	assert.equal(finding.human, "review");
	assert.equal(finding.automated, "e2e");
	assert.deepEqual(
		finding.reproduce.map((step) => step.id),
		["filter", "open", "close"],
	);
	assert.deepEqual(finding.observation.target, search);
	assert.match(finding.followUp, /Design/);
	assert.equal(plan.status, "pending");
	assert.ok(
		plan.rerun[0].steps
			.flatMap((s) => s.observations)
			.every((o) => o.status === "pending"),
	);
	assert.ok(plan.required.every((c) => c.status === "pending"));
	assert.equal(
		plan.required.find((c) => c.id === "e2e")?.verification?.recipe,
		"search",
	);
	assert.equal(
		plan.required.find((c) => c.id === "independent")?.independentReview
			?.producer,
		"author",
	);
	assert.equal(plan.required.find((c) => c.id === "links")?.authority, "human");
});

test("shared navigation broadens the retest even when the caller supplied a specific journey", () => {
	const journeys = structuredClone(input.journeys);
	assert.ok("route" in journeys[1].steps[0]);
	for (const route of [
		"/dashboard",
		"/./dashboard",
		"/help/%2e%2e/dashboard",
	]) {
		journeys[1].steps[0].route = route;
		const result = recheck(
			plan("b", { journeys }),
			plan("c", { journeys }),
			[rejected],
			"board",
		);
		assert.equal(result.scope, "full");
		assert.deepEqual(
			result.rerun.map((run) => run.journey),
			["board", "navigation"],
		);
		assert.match(
			result.reasons.join(" "),
			/navigation shares route \/dashboard/,
		);
		assert.equal(result.findings[0].consumers?.[0].journey, "navigation");
	}
});

test("unreported, stale or broader impact cannot narrow coverage or transfer a decision", () => {
	for (const next of [
		plan("c", { fixture: "Print Studio 2" }),
		plan("c", { environment: "firefox" }),
		plan("c", {
			criteria: input.criteria.map((c) => ({ ...c, description: "Changed" })),
		}),
		plan("c", { journeys: input.journeys.slice(1) }),
	]) {
		const result = recheck(old, next, [rejected], "board");
		assert.equal(result.scope, "full");
		assert.ok(result.reasons.length);
		assert.equal(result.status, "pending");
	}
	const changed = structuredClone(input.journeys);
	changed[0].steps[2].observations[1].target.name = "Other";
	const stale = recheck(
		old,
		plan("c", { journeys: changed }),
		[rejected],
		"board",
	);
	assert.equal(stale.start, undefined);
	assert.match(stale.findings[0].followUp, /Map the original/);
	assert.equal(recheck(old, fixed, [rejected]).scope, "full");
	assert.equal(
		recheck(
			old,
			fixed,
			[rejected, { ...rejected, observationId: "heading" }],
			"board",
		).scope,
		"full",
	);
	assert.throws(() => recheck(old, old, [rejected]), /new head/);
	assert.throws(
		() => recheck(old, plan("c", { pullRequest: 4 }), [rejected]),
		/same repository/,
	);
	assert.throws(
		() => recheck(old, fixed, [{ ...rejected, observationId: "unknown" }]),
		/unknown/,
	);
});
