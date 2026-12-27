import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chmod, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { GuideSession } from "@umpire/contracts/web-guide";
import { historyRequest } from "@umpire/contracts/web-guide-history";
import { planGuide } from "../web-guide.ts";
import { reviewHistory } from "../web-guide-history.ts";
import { createReviewers } from "../web-guide-reviewers.ts";
import { writePrivate } from "../web-guide-session.ts";

function plan(head = "b".repeat(40)) {
	return planGuide({
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Close drawer",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Check focus",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture: "Proof",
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
								target: { by: "testId", name: "proof" },
							},
						],
						recovery: "Reopen the proof",
					},
				],
				test: "task detail",
			},
		],
		preview: { build: head, origin: "http://127.0.0.1:8080" },
		repo: "example/studio",
		role: "Design",
		schemaVersion: 1,
	});
}
const guide = plan();

function decision(verdict: "reject" | "confirm" = "confirm"): GuideSession {
	const at = new Date().toISOString();
	return {
		approval:
			verdict === "confirm"
				? {
						approvedAt: at,
						attemptId: randomUUID(),
						checkedAt: at,
						guideId: guide.guideId,
					}
				: undefined,
		decisions: [
			{
				actual: "unverified",
				attemptId: undefined,
				mode: "native",
				note: "private draft",
				observationId: "focus",
				observedAt: at,
				verdict,
			},
		],
		generation: 2,
		guideId: guide.guideId,
		position: 1,
	};
}

async function setup() {
	const dir = await realpath(await mkdtemp(join(tmpdir(), "reviewers-")));
	const file = join(dir, "credentials.json");
	const reviewers = ["First", "Second", "Third"].map((name) => ({
		name,
		token: randomUUID(),
	}));
	await writePrivate(file, { required: 2, reviewers });
	return { dir, file, reviewers };
}

test("private clips expire, respect sharing, and cannot overwrite a completed finding", async () => {
	const { dir } = await setup();
	try {
		const owner = await (await createReviewers(guide, dir)).resolve();
		const history = reviewHistory(guide, owner.file, dir, { days: 1, mib: 1 });
		const id = randomUUID();
		const clip = {
			complete: true,
			duration: 12200,
			id,
			interactions: [],
			journeyId: "proof",
			marks: [
				{
					id: randomUUID(),
					kind: "flag",
					note: "Check focus",
					observationId: "focus",
					time: 12000,
				},
			],
			viewport: { height: 800, width: 320 },
		};
		const request = historyRequest.parse({ action: "capture", clip });
		assert.deepEqual(await history.handle(request), { saved: true });
		await assert.rejects(history.handle(request));
		await assert.rejects(history.handle({ action: "clip", id }, []));
		assert.deepEqual(await history.handle({ action: "clip", id }, [id]), clip);
		const large = historyRequest.parse({
			action: "capture",
			clip: {
				...clip,
				events: [
					{ data: {}, timestamp: 0, type: 4 },
					{ data: { text: "x".repeat(1024 * 1024) }, timestamp: 0, type: 2 },
					{ data: { source: 0 }, timestamp: 200, type: 3 },
				],
				id: randomUUID(),
			},
		});
		assert.deepEqual(await history.handle(large), { full: true });
		const data = await history.prune();
		data.clips[0].created -= 2 * 86400000;
		await writePrivate(`${owner.file}.history`, data);
		await assert.rejects(history.handle({ action: "clip", id }));
		assert.deepEqual((await history.prune()).clips, []);
	} finally {
		await rm(dir, { force: true, recursive: true });
	}
});

test("two named approvals require separate private codes, fresh passes and complete blinded decisions", async () => {
	const { dir, file, reviewers } = await setup();
	try {
		const service = await createReviewers(guide, dir, file);
		await assert.rejects(service.resolve(), /private reviewer code/);
		await assert.rejects(
			service.resolve(randomUUID()),
			/private reviewer code/,
		);
		await assert.rejects(service.independent(), /own code/);
		const [first, second, third] = await Promise.all(
			reviewers.map((r) => service.resolve(r.token)),
		);
		assert.notEqual(first.file, second.file);
		const choice = decision();
		await writePrivate(first.file, choice);
		const one = await service.submit(first, choice, true, ["clip"]);
		await assert.rejects(service.resolve(first.id));
		assert.equal(one.approved, false);
		assert.equal(one.approvals, 1);
		assert.doesNotMatch(JSON.stringify(one), /private draft/);
		assert(!JSON.stringify(one).includes(reviewers[0].token));
		await assert.rejects(
			service.submit(first, choice, false),
			/already submitted/,
		);
		assert.deepEqual((await service.summary(second)).reviews, []);
		assert.equal((await service.summary(second)).approvals, 0);
		await assert.rejects(service.sharedFile(second, first.id));
		await writePrivate(second.file, choice);
		await assert.rejects(
			service.submit(second, choice, false),
			/independently/,
		);
		const another = decision();
		await writePrivate(second.file, another);
		const two = await service.submit(second, another, false, ["unshared"]);
		assert.equal(two.approved, true);
		assert.equal(two.approvals, 2);
		assert.deepEqual(await service.sharedFile(second, first.id), {
			evidence: ["clip"],
			file: first.file,
		});
		await assert.rejects(service.sharedFile(first, second.id));
		assert.doesNotMatch(JSON.stringify(two), /unshared/);
		const rejection = decision("reject");
		await writePrivate(third.file, rejection);
		const disagreement = await service.submit(third, rejection, false);
		assert.equal(disagreement.approved, false);
		assert.equal(disagreement.reviews.length, 3);
		assert.equal((await service.summary(first)).approved, false);
		assert.equal(
			(await service.summary(first)).reviews.find((r) => r.id === third.id)
				?.decisions[0]?.verdict,
			"reject",
		);
		assert.equal(
			(await (await createReviewers(guide, dir, file)).summary(first))
				.submitted,
			true,
		);
		const changed = await createReviewers(plan("c".repeat(40)), dir, file);
		assert.equal(
			(await changed.summary(await changed.resolve(reviewers[0].token)))
				.submitted,
			false,
		);
	} finally {
		await rm(dir, { force: true, recursive: true });
	}
});

test("local reruns never count as distinct authenticated approvals or reveal prior reviews early", async () => {
	const { dir } = await setup();
	try {
		const local = await createReviewers(guide, dir);
		const owner = await local.resolve();
		assert.equal(owner.file, join(dir, `${guide.guideId}.json`));
		const token = await local.independent();
		const other = await (await createReviewers(guide, dir)).resolve(token);
		assert.notEqual(other.file, owner.file);
		await assert.rejects(local.resolve(randomUUID()));
		for (const person of [owner, other]) {
			const state = decision();
			await writePrivate(person.file, state);
			assert.deepEqual((await local.summary(person)).reviews, []);
			const summary = await local.submit(person, state, false);
			assert.equal(summary.approvals, 0);
			assert.equal(summary.approved, false);
		}
		assert.equal((await local.summary(owner)).reviews.length, 2);
	} finally {
		await rm(dir, { force: true, recursive: true });
	}
});

test("stale, replay-only, unapproved and modified states cannot be submitted", async () => {
	const { dir } = await setup();
	try {
		const local = await createReviewers(guide, dir);
		const owner = await local.resolve();
		const state = decision();
		const expired = new Date(Date.now() - 8 * 86400000).toISOString();
		assert(state.approval);
		for (const bad of [
			{ ...state, approval: undefined },
			{ ...state, approval: { ...state.approval, checkedAt: expired } },
			{ ...state, decisions: [{ ...state.decisions[0], observedAt: expired }] },
			{
				...state,
				decisions: [{ ...state.decisions[0], mode: "replay" as const }],
			},
			{ ...state, guideId: "c".repeat(64) },
			{ ...state, decisions: [] },
		]) {
			await writePrivate(owner.file, bad);
			await assert.rejects(local.submit(owner, bad, false));
		}
		await assert.rejects(local.submit(owner, state, false));
	} finally {
		await rm(dir, { force: true, recursive: true });
	}
});
test("private credentials cannot repeat or have impossible thresholds", async () => {
	const { dir, file, reviewers } = await setup();
	try {
		if (process.platform !== "win32") {
			await chmod(file, 0o644);
			await assert.rejects(createReviewers(guide, dir, file), /0600/);
		}
		for (const invalid of [
			{ required: 4, reviewers },
			{
				required: 2,
				reviewers: [reviewers[0], { ...reviewers[1], name: "FIRST" }],
			},
			{
				required: 2,
				reviewers: [
					reviewers[0],
					{ ...reviewers[1], token: reviewers[0].token },
				],
			},
			{
				required: 1,
				reviewers: [{ name: "New", token: randomUUID().slice(0, 8) }],
			},
		]) {
			await writeFile(file, JSON.stringify(invalid));
			await chmod(file, 0o600);
			await assert.rejects(createReviewers(guide, dir, file), /credentials/);
		}
	} finally {
		await rm(dir, { force: true, recursive: true });
	}
});
