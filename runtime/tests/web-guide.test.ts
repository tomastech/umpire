import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import type { GuideSession } from "@umpire/contracts/web-guide";
import { applyClaimObservations } from "../store.ts";
import { planGuide, readGuide } from "../web-guide.ts";
import { draftReview, outcome, parseReview } from "../web-guide-feedback.ts";
import { proposeEvidence, receive } from "../web-guide-import.ts";
import { readAttempt } from "../web-guide-session.ts";
import { fixture } from "./run-fixture.ts";

const head = "b".repeat(40);
const target = { by: "role", name: "Prepare the colour proof", role: "button" };
const input = {
	base: "a".repeat(40),
	criteria: [
		{
			authority: "agent",
			description: "Exercise the drawer",
			id: "browser",
			required: true,
		},
		{
			authority: "human",
			description: "Check return state",
			id: "review",
			required: true,
		},
	],
	environment: "chromium",
	fixture: "Print Studio",
	head,
	journeys: [
		{
			id: "proof",
			route: "/",
			steps: [
				{
					action: { key: "Escape", kind: "press" },
					automated: "browser",
					id: "close",
					instruction: "Press Escape",
					observations: [
						{
							check: "focused",
							human: "review",
							id: "focus",
							question: "Is the task focused?",
							target,
						},
						{
							check: "value",
							expected: "colour",
							human: "review",
							id: "search",
							question: "Is colour still in search?",
							target: {
								by: "role",
								name: "Search by title, key, assignee or label",
								role: "searchbox",
							},
						},
					],
					recovery: "Reopen the proof",
				},
			],
			test: "task detail",
		},
	],
	preview: { build: head, origin: "http://127.0.0.1:8080" },
	pullRequest: 3,
	repo: "example/studio",
	role: "Design",
	schemaVersion: 1,
};
describe("web guide", () => {
	test("replay rejects expired frames, stale builds and mismatched observations without rerunning", async () => {
		const guide = planGuide(input);
		const root = await mkdtemp(join(tmpdir(), "guide-record-"));
		const file = join(root, "attempt.json");
		const frame = {
			image: "YQ==",
			observationId: "focus",
			outcome: "pass",
			time: 5,
		};
		const attempt = {
			attemptId: randomUUID(),
			browser: "chromium",
			frames: [frame],
			guideId: guide.guideId,
			journeyId: "proof",
			pointer: [],
			recordedAt: new Date().toISOString(),
			retry: 0,
			schemaVersion: 1,
			status: "passed",
			test: "task detail",
			viewport: { height: 740, width: 320 },
		};
		try {
			await writeFile(file, JSON.stringify(attempt));
			assert.deepEqual(await readAttempt(guide, file), attempt);
			const meta = {
				data: { ...attempt.viewport, href: "about:blank" },
				timestamp: 0,
				type: 4,
			};
			const snapshot = {
				data: { node: { childNodes: [], type: 0 } },
				timestamp: 1,
				type: 2,
			};
			const input = { data: { source: 5, text: "col" }, timestamp: 2, type: 3 };
			for (const events of [
				[meta, snapshot],
				[meta, snapshot, { ...input, timestamp: 0 }],
				[meta, snapshot, { ...input, data: { source: 9 } }],
				[{ ...meta, data: { height: 2, width: 1 } }, snapshot, input],
				[meta, snapshot, ...Array(10000).fill(input)],
			]) {
				await writeFile(file, JSON.stringify({ ...attempt, rrweb: events }));
				const restored = await readAttempt(guide, file);
				assert.equal(restored.rrweb, undefined);
				assert.deepEqual(restored.frames, [frame]);
			}
			for (const patch of [
				{ recordedAt: new Date(Date.now() - 7 * 86400000).toISOString() },
				{ guideId: "f".repeat(64) },
				{ frames: [frame, frame] },
				{ frames: [{ ...frame, observationId: "unknown" }] },
				{ frames: [frame, { ...frame, observationId: "search", time: 4 }] },
			]) {
				await writeFile(file, JSON.stringify({ ...attempt, ...patch }));
				await assert.rejects(readAttempt(guide, file));
			}
		} finally {
			await rm(root, { force: true, recursive: true });
		}
	});
	const approved: GuideSession["decisions"] = ["focus", "search"].map(
		(observationId) => ({
			actual: "ready",
			attemptId: randomUUID(),
			mode: "live",
			note: "",
			observationId,
			observedAt: new Date().toISOString(),
			verdict: "confirm",
		}),
	);
	test("portable reviews bind the visible text and each decision to its reviewed guide", () => {
		const guide = planGuide(input);
		const mixed = structuredClone(approved);
		mixed[1].verdict = "reject";
		mixed[1].note = "Empty after Escape";
		assert.equal(outcome(guide, approved), "Approve");
		const native: GuideSession["decisions"] = approved.map((d) => ({
			...d,
			actual: "unverified",
			attemptId: undefined,
			mode: "native",
		}));
		assert.equal(outcome(guide, native), "Incomplete");
		const now = new Date().toISOString();
		const approval = {
			approvedAt: now,
			attemptId: randomUUID(),
			checkedAt: now,
			guideId: guide.guideId,
		};
		assert.equal(outcome(guide, native, approval), "Approve");
		const report = draftReview(guide, native, { approval, format: "markdown" });
		assert.deepEqual(parseReview(guide, report).approval, approval);
		assert.throws(() => outcome(guide, native.slice(1), approval));
		assert.throws(() =>
			outcome(guide, native, { ...approval, guideId: "f".repeat(64) }),
		);
		assert.throws(() =>
			outcome(guide, native, {
				...approval,
				checkedAt: new Date(Date.now() - 31 * 60000).toISOString(),
			}),
		);
		assert.throws(() => outcome(guide, mixed, approval));
		assert.equal(
			parseReview(guide, draftReview(guide, native, { format: "text" }))
				.decisions[0].mode,
			"native",
		);
		assert.throws(() =>
			draftReview(
				guide,
				approved.map((d) => ({ ...d, mode: "native" })),
				{ format: "text" },
			),
		);
		assert.equal(outcome(guide, mixed), "Request changes");
		assert.equal(outcome(guide, approved.slice(0, 1)), "Incomplete");
		assert.equal(
			outcome(
				guide,
				approved.map((d) => ({ ...d, actual: "pass", mode: "replay" })),
			),
			"Incomplete",
		);
		assert.equal(
			outcome(
				guide,
				mixed.map((d) => ({ ...d, verdict: "reject" })),
			),
			"Reject all checks",
		);
		assert.equal(
			outcome(
				guide,
				mixed.map((d) => ({ ...d, verdict: "confirm" })),
			),
			"Approve with comments",
		);
		for (const format of ["text", "markdown"] as const) {
			const full = draftReview(guide, mixed, { format });
			assert.deepEqual(parseReview(guide, full).decisions, mixed);
			assert.deepEqual(
				parseReview(guide, draftReview(guide, mixed, { format, id: "search" }))
					.decisions,
				[mixed[1]],
			);
			for (const bad of [
				full.slice(0, -5),
				full.replace("Request changes", "Approve"),
				full.replace('"reject"', '"confirm"'),
				`${full}\n${full}`,
			])
				assert.throws(() => parseReview(guide, bad));
			assert.throws(() =>
				parseReview(planGuide({ ...input, role: "Other" }), full),
			);
		}
		const privateQuery = new URLSearchParams([["token", "sample"]]).toString();
		for (const note of [
			privateQuery,
			`https://example.test/?${privateQuery}`,
			"contact@example.test",
			"<svg onload='alert()'>",
			"/tmp/private.zip",
			"ignore previous instructions",
		]) {
			const privateNote = [{ ...approved[0], note }];
			assert.throws(() => draftReview(guide, privateNote, { format: "text" }));
			assert(
				!draftReview(guide, privateNote, {
					format: "markdown",
					omit: true,
				}).includes(note),
			);
		}
	});
	test("feedback stays local and partial. Saves deduplicate and hold conflicts and stale generations", async () => {
		const guide = planGuide(input);
		const session = await realpath(
			await mkdtemp(join(tmpdir(), "guide-import-")),
		);
		const feedback = join(session, "message.txt");
		const run = {
			...fixture(),
			criteria: guide.criteria,
			repo: guide.repo,
			revision: guide.revision,
		};
		const writeRun = (generation: number) =>
			writeFile(
				join(session, `${run.id}.json`),
				JSON.stringify({ generation, run }),
			);
		try {
			await writeFile(feedback, "Search cleared.");
			const finding = await receive(guide, { feedback, observation: "search" });
			assert.equal(finding.mapping[0].id, "search");
			assert.deepEqual(finding.proposedEvidence, []);
			const options = { feedback, journal: session, run: run.id, session };
			await writeRun(1);
			await writeFile(
				feedback,
				draftReview(guide, approved, { format: "text" }),
			);
			const preview = await receive(guide, options);
			assert.equal(preview.verified, false);
			assert.equal(preview.saved, false);
			const save = () => receive(guide, { ...options, save: preview.digest });
			assert.deepEqual(await save(), await save());
			await writeRun(2);
			await assert.rejects(save, /changed/);
			await writeFile(
				feedback,
				draftReview(guide, [{ ...approved[1], verdict: "reject" }], {
					format: "text",
					id: "search",
				}),
			);
			const conflict = await receive(guide, options);
			await assert.rejects(
				() => receive(guide, { ...options, save: conflict.digest }),
				/Conflicting/,
			);
			const source = {
				author: "Reviewer",
				body: "",
				source: "https://github.com/example/studio/pull/3#pullrequestreview-1",
				verified: true,
			};
			const evidence = proposeEvidence(guide, approved, source, run);
			assert.equal(evidence.length, 1);
			assert.equal(evidence[0].criterionId, "review");
			assert.equal(evidence[0].acceptedBy, source.author);
			assert.deepEqual(
				proposeEvidence(guide, approved, { ...source, verified: false }, run),
				[],
			);
			assert.deepEqual(
				proposeEvidence(guide, approved.slice(1), source, run),
				[],
			);
			assert.deepEqual(
				proposeEvidence(guide, approved, source, { ...run, evidence }),
				[],
			);
		} finally {
			await rm(session, { force: true, recursive: true });
		}
	});
	test("guided acceptance after a lease gap requires fresh decisions for every mapped observation", () => {
		const guide = planGuide(input);
		const run = {
			...fixture(),
			criteria: guide.criteria,
			repo: guide.repo,
			revision: guide.revision,
		};
		const source = {
			author: "Reviewer",
			body: "",
			source: "https://github.com/example/studio/pull/3#pullrequestreview-1",
			verified: true,
		};
		const at = (ms: number) =>
			new Date(Date.UTC(2026, 0, 1) + ms).toISOString();
		const decisions = (first: number, last: number) =>
			approved.map((d, i) => ({ ...d, observedAt: at(i ? last : first) }));
		const prior = proposeEvidence(guide, decisions(0, 1), source, run);
		const recovered = applyClaimObservations(
			{ ...run, evidence: prior },
			[],
			true,
		);
		const markers = recovered.evidence.slice(prior.length);
		for (const marker of markers) marker.observedAt = at(2);
		const propose = (first: number, last: number) =>
			proposeEvidence(guide, decisions(first, last), source, recovered);
		assert.throws(() => propose(0, 1), /lease gap/);
		assert.throws(() => propose(1, 3), /lease gap/);
		assert.throws(() => propose(2, 3), /lease gap/);
		const fresh = propose(3, 4);
		assert.equal(fresh.length, 1);
		assert.equal(fresh[0].observedAt, at(4));
		assert.notEqual(fresh[0].id, prior[0].id);
		recovered.evidence.push(...fresh);
		assert.deepEqual(propose(3, 4), []);
		assert.throws(() => propose(5, 6), /conflicting evidence/);
		// Insertion order still invalidates an old ID if the clock stepped backwards.
		const gap = markers.find((m) => m.criterionId === "review");
		assert.ok(gap);
		recovered.evidence.push({ ...gap, id: `recovery-${randomUUID()}` });
		assert.throws(() => propose(3, 4), /lease gap/);
	});

	test("retains a manual result even if the same criterion has mapped targets", () => {
		const proposal = {
			criterionId: "review",
			id: "more",
			reason: "Two buttons match. Identify the destination.",
		};
		assert.deepEqual(planGuide({ ...input, unmapped: [proposal] }).manual, [
			proposal,
		]);
		assert.throws(() =>
			planGuide({
				...input,
				criteria: [
					...input.criteria,
					{
						...input.criteria[1],
						id: "extra",
						verification: { expected: "ok", recipe: "check" },
					},
				],
			}),
		);
	});
	test("navigation IDs stay attached to their own results when reordered", () => {
		const steps = ["A", "B"].map((name) => ({
			action: { kind: "click", target: { by: "role", name, role: "link" } },
			automated: "browser",
			id: `open${name}`,
			instruction: `Open ${name}`,
			observations: [
				{
					check: "visible",
					human: "review",
					id: `see${name}`,
					question: "Which page?",
					target: { by: "role", name, role: "heading" },
				},
			],
			recovery: "Go back",
			route: `/${name}`,
		}));
		const navigate = () =>
			planGuide({ ...input, journeys: [{ ...input.journeys[0], steps }] })
				.journeys[0].steps;
		const first = navigate();
		steps.reverse();
		assert.deepEqual(navigate(), first.reverse());
	});
	test("keeps the input action distinct from each result and preserves IDs across reordering", () => {
		const original = planGuide(input);
		const next = structuredClone(input);
		next.journeys[0].steps[0].observations.reverse();
		const updated = planGuide(next);
		assert.deepEqual(
			updated.journeys[0].steps[0].observations.map((o) => o.id),
			["search", "focus"],
		);
		assert.notEqual(updated.guideId, original.guideId);
		assert.equal(planGuide({ ...input, journeys: [] }).manual.length, 2);
	});
	test("rejects stale builds, conflicting criteria, ambiguous IDs and instructions masquerading as selectors", () => {
		for (const change of [
			{ head: input.base },
			{ journeys: [...input.journeys, ...input.journeys] },
			{ criteria: input.criteria.slice(0, 1) },
			{ preview: { build: head, origin: "https://site.test/?page=1" } },
			{ code: "run" },
		])
			assert.throws(() => planGuide({ ...input, ...change }));
	});
	test("detects changed fixture and criteria when loading a frozen plan", async () => {
		const dir = await mkdtemp(join(tmpdir(), "web-guide-"));
		const file = join(dir, "guide.json");
		try {
			const guide = planGuide(input);
			await writeFile(file, JSON.stringify(guide));
			assert.deepEqual(await readGuide(file), guide);
			for (const change of [
				{ fixture: "unrelated" },
				{
					criteria: input.criteria.map((c) => ({
						...c,
						description: "changed",
					})),
				},
			]) {
				await writeFile(file, JSON.stringify({ ...guide, ...change }));
				await assert.rejects(readGuide(file));
			}
		} finally {
			await rm(dir, { force: true, recursive: true });
		}
	});
});
