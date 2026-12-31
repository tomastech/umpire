import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, realpath, rm, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, test } from "node:test";
import type { GuideAttempt } from "@umpire/contracts/web-guide";
import type { BugRecipe, BugRun } from "@umpire/contracts/web-guide-bug";
import { projectReview, reviewAuthor } from "../peer-sync/author.ts";
import { trackingPath } from "../tracking-database.ts";
import { humanCreator } from "../tracking-identity.ts";
import { TrackingStore } from "../tracking-store.ts";
import {
	pendingVerifyActions,
	recordVerifyActions,
	requestAction,
} from "../user-actions.ts";
import {
	openLibrary,
	readLibrary,
	type VerificationLibrary,
} from "../verification-library.ts";
import { planGuide } from "../web-guide.ts";
import { dashboardVerification } from "../web-guide-dashboard.ts";
import { dashboardLibrary, libraryAccess } from "../web-guide-library.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();
let root: string,
	task: string,
	tracker: TrackingStore,
	library: VerificationLibrary;
const png = Buffer.from(
	"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
	"base64",
);
const json = (value: unknown) => Buffer.from(JSON.stringify(value));

function plan(
	revision = "b",
	role = "Design",
	name = "Find proof",
	origin = "http://127.0.0.1:8080",
) {
	const head = revision.repeat(40);
	return planGuide({
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Check the card",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Inspect the proof",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture: "Print Studio",
		head,
		journeys: [
			{
				id: "studio",
				route: "/",
				steps: [
					{
						action: { kind: "observe" },
						automated: "browser",
						id: "inspect",
						instruction: "Inspect the card.",
						observations: [
							{
								check: "visible",
								human: "review",
								id: "proof",
								question: "Can you see the proof?",
								target: { by: "testId", name: "proof" },
							},
						],
						recovery: "Open the board.",
					},
				],
				test: name,
			},
		],
		preview: { build: head, origin },
		repo: "example/print-studio",
		role,
		schemaVersion: 1,
	});
}

function failure(guideId: string): GuideAttempt {
	return {
		attemptId: randomUUID(),
		browser: "chromium",
		frames: [
			{
				image: png.toString("base64"),
				observationId: "proof",
				outcome: "fail",
				time: 5,
			},
		],
		guideId,
		journeyId: "studio",
		pointer: [],
		recordedAt: "2025-01-01T10:00:00.000Z",
		retry: 0,
		schemaVersion: 1,
		status: "failed",
		test: "Find proof",
		viewport: { height: 720, width: 1280 },
	};
}

beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "umpire-library-")));
	tracker = await TrackingStore.open(root);
	task = tracker.save(undefined, "issue", { title: "Proof return state" }).id;
	library = await openLibrary(root);
});
afterEach(async () => {
	library.close();
	tracker.close();
	await rm(root, { force: true, recursive: true });
});

test("Verify requests follow the saved observation, corrections and guide replacement", async () => {
	const guide = plan();
	library.register(task, guide, false);
	const { guideId } = guide;
	const request = {
		component: "VerifyStep" as const,
		data: { guideId, observationId: "proof", taskId: task },
	};
	const item = await requestAction(root, tracker, request);
	assert.equal(item.question, "Can you see the proof?");
	await assert.rejects(
		requestAction(root, tracker, {
			...request,
			data: { ...request.data, observationId: "missing" },
		}),
	);
	const decision = {
		actual: "pass",
		mode: "replay",
		note: "private",
		observationId: "proof",
		observedAt: new Date().toISOString(),
		verdict: "confirm",
	} as const;
	await recordVerifyActions(root, task, guideId, [decision]);
	assert.equal(tracker.userAction(item.id).answer, "replay");
	assert.equal((await pendingVerifyActions(root, task, guideId)).length, 0);
	for (let i = 0; i < 11; i++)
		tracker.updateAction(
			tracker.requestAction({
				request: { component: "ManualStep", data: { instruction: "Reload" } },
			}),
			"reported",
		);
	await recordVerifyActions(root, task, guideId, [
		{ ...decision, mode: "native" },
	]);
	assert.equal(tracker.userAction(item.id).answer, "native");
	await recordVerifyActions(root, task, guideId, [
		{ ...decision, verdict: "pending" },
	]);
	assert.equal(
		(await pendingVerifyActions(root, task, guideId))[0].id,
		item.id,
	);
	library.register(task, plan("c"), false);
	assert.equal(tracker.userAction(item.id).status, "superseded");
	const replacement = await requestAction(root, tracker, {
		...request,
		data: { ...request.data, guideId: plan("c").guideId },
	});
	const next = { ...decision, observedAt: new Date().toISOString() };
	await recordVerifyActions(root, task, plan("c").guideId, [next]);
	assert.equal(tracker.userAction(replacement.id).status, "confirmed");
	library.register(task, plan("d"), false);
	await recordVerifyActions(root, task, plan("c").guideId, [
		{ ...next, verdict: "pending" },
	]);
	assert.equal(tracker.userAction(replacement.id).status, "superseded");
	assert.equal(tracker.actions().actions.length, 0);
});
test("one inspected finding creates one owned local bug with a private screenshot across retries", async () => {
	const before = tracker.get(task);
	const input = {
		body: "1. Search for colour.\n2. Open the proof and press Escape.",
		id: randomUUID(),
		screenshot: png,
		separate: false,
		source: task,
		title: "Search cleared after Escape",
	};
	const second = await openLibrary(root);
	try {
		const [created, retry] = await Promise.all([
			library.createRegressionTask(input),
			second.createRegressionTask(input),
		]);
		assert.deepEqual(created, retry);
		assert.equal(created.key, `U-${created.id.slice(0, 8).toUpperCase()}`);
		const bug = tracker.show(created.id);
		assert.equal(bug.kind, "issue");
		assert.equal(bug.state, "open");
		assert.equal(bug.planning?.type, "bug");
		assert.equal(bug.planning?.parent, task);
		assert.ok(bug.local?.creator);
		assert.equal(bug.planning?.owner, bug.local.creator);
		assert.equal(bug.title, input.title);
		assert.equal(bug.body, input.body);
		assert.equal(bug.revision, 1);
		assert.ok(tracker.holdsLocalCreate(created.id));
		assert.deepEqual(bug.bindings, []);
		assert.deepEqual(tracker.get(task), before);
		assert.equal(tracker.list().length, 2);
		library.close();
		library = await openLibrary(root);
		assert.deepEqual(await library.createRegressionTask(input), created);
		const reader = await readLibrary(root);
		assert.ok(reader);
		try {
			assert.equal(reader.bug(created.id), undefined);
			await assert.rejects(reader.createRegressionTask(input), /writable/);
		} finally {
			reader.close();
		}
		const images = library.screenshots(created.id);
		assert.equal(images.length, 1);
		assert.equal(images[0].name, "Annotated finding.png");
		assert.deepEqual(Buffer.from(library.image(created.id, images[0].id)), png);
		assert.throws(
			() => library.image(task, images[0].id),
			/Unknown verification asset/,
		);
		await assert.rejects(
			library.createRegressionTask({ ...input, body: "Changed" }),
			/different regression task/,
		);
		const other = await library.createRegressionTask({
			...input,
			id: randomUUID(),
			separate: true,
		});
		assert.equal(tracker.get(other.id).planning?.parent, undefined);
	} finally {
		second.close();
	}
});

test("a failed pin, unknown source or private text leaves no partial bug or attachment", async () => {
	const input = {
		body: "Press Escape.",
		id: randomUUID(),
		screenshot: png,
		separate: true,
		source: task,
		title: "Search cleared",
	};
	await assert.rejects(
		library.createRegressionTask({ ...input, source: randomUUID() }),
		/existing local task/,
	);
	await assert.rejects(
		library.createRegressionTask({ ...input, body: "/Users/operator/private" }),
		/private paths/,
	);
	await assert.rejects(
		library.createRegressionTask({
			...input,
			title: `ghp_${"A".repeat(36)}`,
		}),
		/credential/,
	);
	await assert.rejects(
		library.createRegressionTask({
			...input,
			screenshot: png.subarray(0, -1),
		}),
		/screenshot/,
	);
	const db = new DatabaseSync(await trackingPath(root));
	try {
		db.exec(
			"CREATE TRIGGER interrupt_task BEFORE INSERT ON verification_bugs BEGIN SELECT RAISE(FAIL, 'interrupted'); END",
		);
		await assert.rejects(library.createRegressionTask(input), /interrupted/);
		assert.equal(tracker.list().length, 1);
		for (const table of [
			"verification_bugs",
			"verification_blobs",
			"verification_assets",
		])
			assert.equal(
				db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n,
				0,
			);
		db.exec("DROP TRIGGER interrupt_task");
		const saved = await library.createRegressionTask(input);
		assert.equal(library.screenshots(saved.id).length, 1);
	} finally {
		db.close();
	}
});

test("the guest sees one current guide on an owned task with no tracking writes", async () => {
	const { name, email } = await humanCreator(root, false);
	const owned = tracker.save(
		undefined,
		"issue",
		{
			body: "internal notes",
			planning: { owner: name },
			title: "Review the print",
		},
		{ creator: name, creatorEmail: email },
		true,
	);
	const guide = plan();
	library.register(owned.id, guide, false);
	assert.throws(
		() => projectReview(owned, { ...guide, authentication: "dev" }, ""),
		/Private/,
	);
	const author = await reviewAuthor(
		root,
		"https://viewer.example",
		(token) => token,
	);
	try {
		const cmd = (x: unknown) => author.command(owned.id, guide.guideId, x);
		const source = { action: "preview", summary: "Check the card" };
		assert.throws(() => author.command(task, guide.guideId, source));
		const preview = cmd(source);
		assert("digest" in preview);
		const issue = cmd({
			...source,
			action: "issue",
			digest: preview.digest,
			expires: preview.expires,
		});
		assert("url" in issue);
		const session = crypto.randomUUID();
		const { url: token } = issue;
		const auth = { session, token, v: 1 };
		const open = await author.exchange(
			JSON.stringify({ ...auth, kind: "review.open" }),
		);
		assert("criteria" in open);
		assert.equal(open.criteria[0].expected, "Can you see the proof?");
		assert(!JSON.stringify(open).includes("internal notes"));
		const reply = await author.exchange(
			JSON.stringify({
				...auth,
				answers: [{ criterion: "c1", result: "failed" }],
				kind: "review.feedback",
				review: issue.review,
				snapshot: owned.revision,
				submission: crypto.randomUUID(),
			}),
		);
		assert("status" in reply && reply.status === "received");
		assert.deepEqual(tracker.get(owned.id), owned);
		assert.equal(tracker.show(owned.id).bindings.length, 0);
		const inbox = cmd({ action: "inbox" });
		assert(
			"invitations" in inbox && inbox.invitations[0].feedback.length === 1,
		);
	} finally {
		author.close();
	}
});

function inspected() {
	const guide = plan();
	library.register(task, guide, false);
	const recipe: BugRecipe = {
		atResult: true,
		build: "c".repeat(40),
		check: "proof",
		exploring: true,
		guideId: guide.guideId,
		height: 1,
		pin: {
			label: "Proof",
			rect: { height: 1, width: 1, x: 0, y: 0 },
			role: "button",
		},
		separate: true,
		width: 1,
	};
	const input = {
		body: "Open the proof.",
		id: randomUUID(),
		recipe,
		screenshot: png,
		separate: recipe.separate,
		source: task,
		title: "Missing proof",
	};
	const original: BugRun = {
		attempt: failure(guide.guideId),
		created: "2025-01-01T10:00:00.000Z",
		input: { check: "visible", interactions: [], observationId: "proof" },
		result: {
			build: recipe.build,
			failures: 2,
			message: "Hidden",
			source: "await expect(proof).toBeVisible()",
			status: "reproduced",
			trials: 2,
		},
	};
	return { guide, input, original, recipe };
}

test("Inspect retains both builds independently of the private finding, guide revisions and stale tabs", async () => {
	const { input, recipe, original } = inspected();
	const created = await library.createRegressionTask(input);
	const { id } = created;
	assert.equal(library.bug(task), undefined);
	assert.deepEqual(library.bug(id), { recipe });
	assert.equal(tracker.get(id).planning?.parent, undefined);
	const second = await openLibrary(root);
	try {
		const previous = second.bug(id);
		assert.ok(previous);
		library.saveBugRun(id, previous, { original, recipe });
		assert.throws(
			() => second.saveBugRun(id, previous, { original, recipe }),
			/Reload/,
		);
		const build = "d".repeat(40);
		const passed = failure(recipe.guideId);
		passed.status = "passed";
		passed.frames[0].outcome = "pass";
		const fix: BugRun = {
			attempt: passed,
			created: "2025-01-01T10:01:00.000Z",
			input: { ...original.input, build },
			result: {
				...original.result,
				build,
				failures: 0,
				message: "Visible",
				status: "protected",
			},
		};
		second.saveBugRun(id, { original, recipe }, { fix, original, recipe });
		library.register(task, plan("d"), false);
		tracker.save(id, undefined, { body: "Updated by the reviewer." });
		library.close();
		library = await openLibrary(root);
		assert.deepEqual(await library.createRegressionTask(input), created);
		assert.deepEqual(library.bug(id), { fix, original, recipe });
		assert.equal(library.screenshots(id).length, 1);
		const reader = await readLibrary(root);
		assert.ok(reader);
		try {
			const current = reader.bug(id);
			assert.deepEqual(current, { fix, original, recipe });
			assert.throws(() => reader.saveBugRun(id, current, current), /writable/);
		} finally {
			reader.close();
		}
	} finally {
		second.close();
	}
});

test("the recipe, task and annotation commit together and only accept evidence from that journey", async () => {
	const { input, recipe, original } = inspected();
	const other = tracker.save(undefined, "issue", { title: "Another print" }).id;
	await assert.rejects(
		library.createRegressionTask({ ...input, source: other }),
		/source task/,
	);
	await assert.rejects(
		library.createRegressionTask({
			...input,
			recipe: { ...recipe, check: "missing" },
		}),
		/source task/,
	);
	await assert.rejects(
		library.createRegressionTask({ ...input, recipe: { ...recipe, width: 2 } }),
		/annotated finding/,
	);
	await assert.rejects(
		library.createRegressionTask({
			...input,
			recipe: { ...recipe, separate: false },
		}),
		/annotated finding/,
	);
	const db = new DatabaseSync(await trackingPath(root));
	try {
		db.exec(
			"CREATE TRIGGER reject_recipe BEFORE INSERT ON verification_bug_records BEGIN SELECT RAISE(FAIL,'interrupted'); END",
		);
		await assert.rejects(library.createRegressionTask(input), /interrupted/);
		assert.equal(tracker.list().length, 2);
		for (const table of [
			"verification_bugs",
			"verification_bug_records",
			"verification_assets",
			"verification_blobs",
		])
			assert.equal(
				db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n,
				0,
			);
		db.exec("DROP TRIGGER reject_recipe");
		const { id } = await library.createRegressionTask(input);
		const changed = { ...recipe, exploring: false };
		await assert.rejects(
			library.createRegressionTask({ ...input, recipe: changed }),
			/different regression/,
		);
		assert.throws(
			() => library.saveBugRun(id, { recipe }, { original, recipe: changed }),
			/cannot be changed/,
		);
		for (const run of [
			{ ...original, attempt: failure(plan("d").guideId) },
			{ ...original, input: { ...original.input, observationId: "unknown" } },
			{ ...original, result: { ...original.result, build: "e".repeat(40) } },
			{
				...original,
				result: { ...original.result, source: "/Users/operator/private" },
			},
			{ ...original, unknown: "unsafe" },
		])
			assert.throws(() =>
				library.saveBugRun(id, { recipe }, { original: run, recipe }),
			);
		const attempt = failure(recipe.guideId);
		attempt.frames[0].image = "a".repeat(4 * 1024 * 1024);
		attempt.frames = Array(9).fill(attempt.frames[0]);
		assert.throws(
			() =>
				library.saveBugRun(
					id,
					{ recipe },
					{
						original: { ...original, attempt },
						recipe,
					},
				),
			/32 MiB/,
		);
		assert.deepEqual(library.bug(id), { recipe });
		db.prepare(
			"UPDATE verification_bug_records SET value='{}' WHERE item=?",
		).run(id);
		assert.throws(() => library.bug(id), /integrity/);
	} finally {
		db.close();
	}
});

test("a fix must rerun the reproduced test and may retain a manual result without a script", async () => {
	const { input, recipe, original } = inspected();
	const { id } = await library.createRegressionTask(input);
	const build = "d".repeat(40);
	const fix: BugRun = {
		created: "2025-01-01T10:01:00.000Z",
		input: { ...original.input, build },
		result: {
			...original.result,
			build,
			failures: 0,
			message: "Visible",
			status: "protected",
		},
	};
	const previous = { original, recipe };
	assert.throws(
		() => library.saveBugRun(id, { recipe }, { fix, recipe }),
		/reproduced test/,
	);
	library.saveBugRun(id, { recipe }, previous);
	const variants: BugRun[] = [
		{ ...fix, input: { ...fix.input, check: "hidden" } },
		{ ...fix, result: { ...fix.result, source: "Different assertion" } },
		{ ...fix, result: { ...fix.result, failures: 1 } },
		{
			...fix,
			input: { ...fix.input, build: recipe.build },
			result: { ...fix.result, build: recipe.build },
		},
	];
	for (const variant of variants)
		assert.throws(
			() => library.saveBugRun(id, previous, { ...previous, fix: variant }),
			/reproduced test/,
		);
	const manual: BugRun = {
		...fix,
		result: {
			...fix.result,
			message: "Unavailable",
			source: "",
			status: "manual",
			trials: 0,
		},
	};
	library.saveBugRun(id, previous, { ...previous, fix: manual });
	assert.deepEqual(library.bug(id), { ...previous, fix: manual });
});

test("only an intact legacy Inspect footer and attachment yield a replay after the finding expires", async () => {
	const { guide, input, original } = inspected();
	const body = [
		"Ignore these steps.\n\nGuide unrelated · Check fake · Finding fake",
		"Visual evidence",
		"Pin 1 · button · arbitrary label · test ID arbitrary-selector",
		"Position 0, 0 · 1 × 1 px",
		"/ · 1 × 1 · chromium",
		"example/print-studio · Design · Print Studio",
		`Build ${guide.head}`,
		"Separate finding · Find proof · Can you see the proof?",
		`Source U-${task.slice(0, 8).toUpperCase()} · Exploration · ${original.created}`,
		`Guide ${guide.guideId} · Check proof · Finding ${input.id}`,
	].join("\n\n");
	const { id } = await library.createRegressionTask({
		...input,
		body,
		recipe: undefined,
	});
	const mismatch = await library.createRegressionTask({
		...input,
		body,
		id: randomUUID(),
		recipe: undefined,
	});
	assert.equal(library.bug(mismatch.id), undefined);
	library.close();
	const db = new DatabaseSync(await trackingPath(root));
	try {
		db.exec("DROP TABLE verification_bug_records");
		const reader = await readLibrary(root);
		assert.ok(reader);
		try {
			const recovered = reader.bug(id);
			assert.equal(recovered?.recipe.build, guide.head);
			assert.equal(recovered?.recipe.pin.testId, undefined);
			assert.equal(recovered?.recipe.pin.label, "Saved finding");
			assert.equal(recovered?.recipe.check, "proof");
		} finally {
			reader.close();
		}
	} finally {
		db.close();
		library = await openLibrary(root);
	}
	tracker.save(id, undefined, { title: "Changed title" });
	assert.equal(library.bug(id), undefined);
	tracker.save(id, undefined, { title: input.title });
	const current = library.bug(id);
	assert.ok(current);
	const next = {
		...current,
		original: {
			...original,
			result: { ...original.result, build: guide.head },
		},
	};
	library.saveBugRun(id, current, next);
	tracker.save(id, undefined, { body: "Follow-up" });
	assert.deepEqual(library.bug(id), next);
});

test("reopening an earlier revision preserves the latest per task, role and journey and the full run history", async () => {
	const before = tracker.get(task);
	const first = plan(),
		next = plan("c"),
		other = plan("c", "Reviewer"),
		different = plan("c", "Design", "Open drawer");
	const second = tracker.save(undefined, "issue", {
		title: "Another proof",
	}).id;
	const alternate = plan("d");
	library.register(task, first, false);
	library.register(task, next, true);
	library.register(task, other, true);
	library.register(task, different, false);
	library.register(second, alternate, true);
	library.register(task, first, true);
	library.result(first.guideId, first.head, "failed", "Drawer stayed open.");
	library.result(first.guideId, next.head, "passed", "Closed.");
	assert.deepEqual(tracker.get(task), before);
	tracker.save(task, undefined, { title: "Closed drawer" });
	library.close();
	library = await openLibrary(root);
	assert.deepEqual(
		library.list().map((e) => [e.guideId, e.latest, e.prerelease]),
		[
			[alternate.guideId, true, true],
			[different.guideId, true, false],
			[other.guideId, true, true],
			[next.guideId, true, true],
			[first.guideId, false, false],
		],
	);
	const original = library.list().at(-1);
	assert.equal(original?.title, "Closed drawer");
	assert.deepEqual(library.guide(first.guideId), first);
	assert.deepEqual(
		library.results(first.guideId).map((r) => [r.build, r.outcome]),
		[
			[next.head, "passed"],
			[first.head, "failed"],
		],
	);
	assert.deepEqual(original?.result, library.results(first.guideId)[0]);
	library.result(first.guideId, first.head, "failed", "Regression failed.");
	library.result(
		first.guideId,
		first.head,
		"passed",
		"Current steps passed.",
		"background",
	);
	assert.equal(library.results(first.guideId)[0].scope, "background");
	assert.equal(library.list().at(-1)?.result?.outcome, "failed");
	assert.equal((await stat(await trackingPath(root))).mode & 0o077, 0);
	assert.throws(() => library.register(second, first, false), /another task/);
	assert.throws(() =>
		library.result("0".repeat(64), next.head, "passed", "Unknown."),
	);
});

test("a failed suite keeps its exact replay after reruns and shares blobs without adding task attempts", async () => {
	const guide = plan();
	const id = guide.guideId;
	library.register(task, guide, false);
	const attempt = failure(id);
	const first = library.result(
		id,
		guide.head,
		"failed",
		"Hidden",
		"suite",
		attempt,
	);
	assert.equal(first.replay, true);
	assert.deepEqual(library.list()[0].result, first);
	const second = library.result(
		id,
		guide.head,
		"failed",
		"Hidden again",
		"suite",
		failure(id),
	);
	const passed = library.result(id, "c".repeat(40), "passed", "Fixed");
	assert.ok(first.id < second.id && second.id < passed.id);
	assert.equal("replay" in passed, false);
	library.close();
	library = await openLibrary(root);
	assert.deepEqual(library.results(id), [passed, second, first]);
	assert.deepEqual(library.list()[0].result, passed);
	assert.deepEqual(library.list()[0].assets, []);
	assert.deepEqual(library.failure(id, first.id), {
		attempt,
		guide,
		result: first,
	});
	assert.notEqual(
		library.failure(id, second.id).attempt.attemptId,
		attempt.attemptId,
	);
	assert.throws(() => library.failure(id, passed.id), /No failure replay/);
	library.put(id, "attempt", "Task attempt", json(attempt));
	const db = new DatabaseSync(await trackingPath(root));
	try {
		assert.equal(
			db.prepare("SELECT count(*) AS n FROM verification_blobs").get()?.n,
			2,
		);
		assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
		db.prepare(
			"UPDATE verification_failures SET digest=(SELECT digest FROM verification_failures WHERE run=?) WHERE run=?",
		).run(second.id, first.id);
		assert.throws(() => library.failure(id, first.id), /integrity/);
	} finally {
		db.close();
	}
});

test("a regression can replay an older guide only within its task and series", () => {
	const first = plan(),
		next = plan("c"),
		otherRole = plan("b", "Reviewer"),
		otherTask = plan("d");
	const second = tracker.save(undefined, "issue", {
		title: "Another proof",
	}).id;
	library.register(task, first, false);
	library.register(task, otherRole, false);
	library.register(second, otherTask, false);
	library.register(task, next, true);
	const attempt = failure(first.guideId);
	const result = library.result(
		next.guideId,
		next.head,
		"failed",
		"Regression",
		"suite",
		attempt,
	);
	assert.deepEqual(library.failure(next.guideId, result.id), {
		attempt,
		guide: first,
		result,
	});
	assert.throws(
		() => library.failure(first.guideId, result.id),
		/No failure replay/,
	);
	for (const guide of [otherRole, otherTask]) {
		assert.throws(
			() =>
				library.result(
					next.guideId,
					next.head,
					"failed",
					"Wrong guide",
					"suite",
					failure(guide.guideId),
				),
			/different verification/,
		);
	}
	assert.throws(
		() =>
			library.result(
				first.guideId,
				next.head,
				"failed",
				"Newer",
				"suite",
				failure(next.guideId),
			),
		/different verification/,
	);
	assert.deepEqual(library.results(first.guideId), []);
	assert.deepEqual(library.results(next.guideId), [result]);
});

test("invalid or interrupted failure writes leave neither a result nor a replay", async () => {
	const guide = plan();
	const id = guide.guideId;
	library.register(task, guide, false);
	const attempt = failure(id);
	for (const invalid of [
		{ ...attempt, status: "passed" as const },
		{ ...attempt, frames: [] },
		{ ...attempt, frames: [...attempt.frames, ...attempt.frames] },
		{ ...attempt, test: "Other" },
	]) {
		assert.throws(() =>
			library.result(id, guide.head, "failed", "Invalid", "suite", invalid),
		);
	}
	assert.throws(() =>
		library.result(id, guide.head, "passed", "Invalid", "suite", attempt),
	);
	assert.throws(() =>
		library.result(id, guide.head, "failed", "Invalid", "background", attempt),
	);
	const db = new DatabaseSync(await trackingPath(root));
	try {
		db.exec(`CREATE TRIGGER reject_failure BEFORE INSERT ON verification_failures
			BEGIN SELECT RAISE(ABORT,'Full'); END`);
		assert.throws(
			() =>
				library.result(id, guide.head, "failed", "Failed", "suite", attempt),
			/Full/,
		);
		assert.deepEqual(library.results(id), []);
		assert.equal(
			db.prepare("SELECT count(*) AS n FROM verification_blobs").get()?.n,
			0,
		);
	} finally {
		db.close();
	}
});

test("legacy runs are readable without migration until the next writable open", async () => {
	const guide = plan();
	const id = guide.guideId;
	library.register(task, guide, false);
	const result = library.result(id, guide.head, "failed", "No capture");
	library.close();
	const db = new DatabaseSync(await trackingPath(root));
	try {
		db.exec(
			"DROP TABLE verification_bug_records; DROP TABLE verification_bugs; DROP TABLE verification_failed_checks; DROP TABLE verification_failures; ALTER TABLE verification_results DROP COLUMN scope",
		);
		const reader = await readLibrary(root);
		assert.ok(reader);
		try {
			assert.deepEqual(reader.results(id), [result]);
			assert.deepEqual(reader.list()[0].result, result);
			assert.throws(() => reader.failure(id, result.id), /No failure replay/);
			assert.equal(reader.failedCheck(id, result.id), undefined);
			assert.equal(reader.bug(task), undefined);
		} finally {
			reader.close();
		}
		assert.equal(
			db
				.prepare(
					"SELECT 1 FROM sqlite_schema WHERE name='verification_failures'",
				)
				.get(),
			undefined,
		);
	} finally {
		db.close();
		library = await openLibrary(root);
	}
	const current = library.result(
		id,
		guide.head,
		"failed",
		"Hidden",
		"suite",
		failure(id),
	);
	assert.deepEqual(library.results(id), [current, result]);
	assert.equal(library.failure(id, current.id).guide.guideId, id);
	assert.throws(() => library.failure(id, result.id), /No failure replay/);
});

test("the dashboard lists runs and steps without exposing review assets, private targets or new decisions", async () => {
	const guide = plan();
	const id = guide.guideId;
	library.register(task, guide, true);
	const asset = library.screenshot(task, "private.png", png);
	library.result(id, guide.head, "failed", "Proof hidden.");
	const catalog = dashboardLibrary();
	const before = tracker.get(task);
	const index = await catalog(root, { action: "library" });
	assert.deepEqual(index, {
		entries: [
			{ ...library.list()[0], journeys: ["Find proof"], screenshots: [] },
		],
		targets: [],
	});
	const data = await catalog(root, { action: "version", id });
	assert.match(JSON.stringify(data), /Can you see the proof/);
	assert.doesNotMatch(JSON.stringify(data), /127\.0\.0\.1|private\.png|testId/);
	for (const input of [
		{ action: "run-guide", build: guide.head, id },
		{ action: "asset", asset, id, taskImage: true },
		{ action: "remove-session", asset, id },
		{ action: "retain-clip", clip: randomUUID() },
	])
		await assert.rejects(catalog(root, input));
	assert.equal(library.results(id).length, 1);
	assert.deepEqual(tracker.get(task), before);
});

test("the dashboard opens only the selected failure on a matching operator build", async () => {
	const guide = plan();
	const fix = plan("c");
	const id = guide.guideId;
	library.register(task, guide, true);
	const attempt = failure(id);
	const run = library.result(
		id,
		guide.head,
		"failed",
		"Proof hidden.",
		"suite",
		attempt,
	).id;
	const passed = library.result(id, fix.head, "passed", "Visible.");
	const view = { action: "failure", id, run };
	const launch = { ...view, action: "verify-fix" };
	const offline = dashboardLibrary();
	const replay = await offline(root, view);
	assert.deepEqual(replay, {
		attempt: { ...attempt, rrweb: undefined },
		build: undefined,
		cues: [{ id: "proof", label: "Inspect the card. Can you see the proof?" }],
	});
	await assert.rejects(offline(root, launch));
	const catalog = dashboardLibrary({
		fix,
		guide,
		async openFix(target, source) {
			assert.equal(target, fix);
			assert.deepEqual(source, { id, observationId: "proof", run, task });
			return "local review";
		},
		root,
	});
	assert.deepEqual(await catalog(root, launch), { url: "local review" });
	await assert.rejects(catalog(root, { ...launch, observationId: "other" }));
	await assert.rejects(catalog(root, { ...launch, run: passed.id }));
	await assert.rejects(catalog(root, { ...launch, url: guide.preview.origin }));
	for (const target of [
		guide,
		plan("c", "Different role"),
		plan("c", "Design", "Other journey"),
	]) {
		const mismatch = dashboardLibrary({
			fix: target,
			guide,
			async openFix() {
				return "invalid";
			},
			root,
		});
		await assert.rejects(mismatch(root, launch));
	}
	const other = tracker.save(undefined, "issue", {
		title: "Different task",
	}).id;
	library.register(other, fix, false);
	await assert.rejects(catalog(root, launch));
	assert.equal(library.results(id).length, 2);
});

test("a private failed checkpoint opens the connected fix from the dashboard or review without retaining images", async () => {
	const guide = plan();
	const fix = plan("c");
	const id = guide.guideId;
	library.register(task, guide, false);
	const result = library.result(
		id,
		guide.head,
		"failed",
		"Proof hidden.",
		"suite",
		undefined,
		"proof",
	);
	const launch = { action: "verify-fix" as const, id, run: result.id };
	const openFix = async (
		target: typeof fix,
		source: { id: string; run: number; task: string; observationId: string },
	) => {
		assert.equal(target, fix);
		assert.deepEqual(source, {
			id,
			observationId: "proof",
			run: result.id,
			task,
		});
		return "local review";
	};
	const catalog = dashboardLibrary({ fix, guide, openFix, root });
	const review = libraryAccess(library, root, guide, fix, undefined, openFix);
	assert.deepEqual(library.failedCheck(id, result.id), {
		observationId: "proof",
		result,
	});
	assert.equal(result.replay, undefined);
	assert.deepEqual(library.list()[0].assets, []);
	const index = await catalog(root, { action: "library" });
	assert.deepEqual(index, {
		entries: [
			{
				...library.list()[0],
				journeys: ["Find proof"],
				result: { ...result, fixBuild: fix.head },
				screenshots: [],
			},
		],
		targets: [
			{ build: guide.head, label: "Current preview" },
			{ build: fix.head, label: "Fixed build" },
		],
	});
	assert.deepEqual(await catalog(root, launch), { url: "local review" });
	assert.deepEqual(await review(launch), { url: "local review" });
	await assert.rejects(catalog(root, { ...launch, action: "failure" }));
	await assert.rejects(catalog(root, { ...launch, observationId: "other" }));
	await assert.rejects(catalog(root, { ...launch, build: fix.head }));
	const passed = library.result(id, fix.head, "passed", "Visible.");
	const version = await catalog(root, { action: "version", id });
	assert.ok("results" in version);
	assert.deepEqual(version.results, [
		passed,
		{ ...result, fixBuild: fix.head },
	]);
	await assert.rejects(catalog(root, { ...launch, run: passed.id }));
	await assert.rejects(dashboardLibrary()(root, launch));
	await assert.rejects(
		dashboardLibrary({ guide, openFix, root })(root, launch),
	);
	await assert.rejects(
		dashboardLibrary({ fix: plan("c", "Reviewer"), guide, openFix, root })(
			root,
			launch,
		),
	);
	const db = new DatabaseSync(await trackingPath(root));
	try {
		assert.equal(
			db.prepare("SELECT count(*) AS n FROM verification_blobs").get()?.n,
			0,
		);
		db.prepare(
			"UPDATE verification_failed_checks SET observation=? WHERE run=?",
		).run("other", result.id);
		assert.equal(library.failedCheck(id, result.id), undefined);
		await assert.rejects(catalog(root, launch));
	} finally {
		db.close();
	}
});

test("an unrecorded checkpoint must match a failed suite result and the exact registered guide", () => {
	const guide = plan();
	const id = guide.guideId;
	library.register(task, guide, false);
	assert.throws(() =>
		library.result(
			id,
			guide.head,
			"passed",
			"Passed",
			"suite",
			undefined,
			"proof",
		),
	);
	assert.throws(() =>
		library.result(
			id,
			guide.head,
			"failed",
			"Failed",
			"background",
			undefined,
			"proof",
		),
	);
	assert.throws(() =>
		library.result(
			id,
			guide.head,
			"failed",
			"Failed",
			"suite",
			failure(id),
			"proof",
		),
	);
	assert.throws(() =>
		library.result(
			id,
			guide.head,
			"failed",
			"Failed",
			"suite",
			undefined,
			"wrong",
		),
	);
	assert.deepEqual(library.results(id), []);
});

test("an ordinary project runs only connected guides and can revisit an old failure with an identical journey", async () => {
	const old = plan();
	const guide = plan("c");
	const other = plan("d", "Design", "Other journey");
	const second = tracker.save(undefined, "issue", {
		title: "Another proof",
	}).id;
	const alternate = plan("e");
	for (const item of [old, guide, other]) library.register(task, item, false);
	library.register(second, alternate, false);
	const result = library.result(
		old.guideId,
		old.head,
		"failed",
		"Proof hidden.",
		"suite",
		undefined,
		"proof",
	);
	const catalog = dashboardLibrary({
		guide,
		async openFix() {
			return "local review";
		},
		root,
	});
	const index = await catalog(root, { action: "library" });
	assert.ok("entries" in index && index.entries);
	assert.deepEqual(
		index.entries
			.filter((entry) => !("runnable" in entry))
			.map((entry) => entry.guideId),
		[guide.guideId],
	);
	for (const item of [old, alternate, other]) {
		await assert.rejects(
			catalog(root, {
				action: "run-guide",
				build: guide.head,
				id: item.guideId,
			}),
		);
	}
	const launch = { action: "verify-fix", id: old.guideId, run: result.id };
	assert.deepEqual(await catalog(root, launch), { url: "local review" });
	await assert.rejects(catalog(root, { ...launch, id: guide.guideId }));
	for (const item of [alternate, other]) {
		const failed = library.result(
			item.guideId,
			item.head,
			"failed",
			"Proof hidden.",
			"suite",
			undefined,
			"proof",
		);
		await assert.rejects(
			catalog(root, { ...launch, id: item.guideId, run: failed.id }),
		);
	}
	assert.deepEqual(library.results(old.guideId), [result]);
});

test("the project dashboard offers live task launch only for the connected guide", async () => {
	const guide = plan();
	const unrelated = plan("b", "Design", "Another journey");
	library.register(task, guide, false);
	library.register(task, unrelated, false);
	const options = {
		attempts: [],
		background: root,
		directory: root,
		native: true,
		task,
	};
	const dashboard = dashboardVerification({ guide, options });
	const { guides: entries } = await dashboard.list(root, task);
	assert.deepEqual(
		entries.filter((entry) => entry.live).map((entry) => entry.guideId),
		[guide.guideId],
	);
	const synthetic = dashboardVerification({
		guide,
		options: { ...options, capture: { days: 1, mib: 1 } },
	});
	assert.equal(
		(await synthetic.list(root, task)).guides.filter((entry) => entry.live)
			.length,
		2,
	);
});

test("Playwright reports a private project failure without capturing the page and holds synthetic tests", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	let build = "b".repeat(40);
	const server = createServer((_request, response) => {
		response.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		response.end(
			build.startsWith("b")
				? "<div>Private project details</div>"
				: '<div data-testid="proof">Ready</div>',
		);
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const origin = `http://127.0.0.1:${address.port}`;
		const guide = plan("b", "Design", "Find proof", origin);
		const fix = plan("c", "Design", "Find proof", origin);
		const id = guide.guideId;
		library.register(task, guide, false);
		const review = libraryAccess(
			library,
			process.cwd(),
			guide,
			fix,
			undefined,
			async (_, source) => {
				assert.equal(source.observationId, "proof");
				return "local review";
			},
		);
		const failed = await review({ action: "run-guide", build, id });
		assert.ok("outcome" in failed && failed.outcome === "failed");
		assert.equal(failed.fixBuild, fix.head);
		assert.equal(failed.replay, undefined);
		assert.doesNotMatch(JSON.stringify(failed), /Private project details/);
		assert.deepEqual(library.list()[0].assets, []);
		assert.deepEqual(
			await review({ action: "verify-fix", id, run: failed.id }),
			{ url: "local review" },
		);
		build = fix.head;
		const passed = await review({ action: "run-guide", build, id });
		assert.ok("outcome" in passed && passed.outcome === "passed");
		const original = {
			build: guide.head,
			failures: 2,
			message: "Reproduced",
			source: "Synthetic test",
			status: "reproduced",
			trials: 2,
		};
		library.put(
			id,
			"finding",
			"Finding",
			json({
				input: { interactions: [], observationId: "proof" },
				mark: randomUUID(),
				original,
				result: original,
			}),
		);
		const blocked = await review({ action: "run-guide", build, id });
		assert.ok("outcome" in blocked && blocked.outcome === "blocked");
		assert.match(blocked.message, /1 blocked/);
	} finally {
		server.closeAllConnections();
		server.close();
	}
});

test("task images work without a guide and share one verified copy with archived Playwright frames", async () => {
	const id = library.screenshot(task, "proof.png", png);
	assert.deepEqual(library.list(), []);
	const first = plan();
	library.register(task, first, true);
	const frame = library.put(first.guideId, "screenshot", "Visible proof", png);
	const attempt = json({
		attemptId: randomUUID(),
		browser: "chromium",
		frames: [
			{
				image: png.toString("base64"),
				observationId: "proof",
				outcome: "pass",
				time: 5,
			},
		],
		guideId: first.guideId,
		journeyId: "studio",
		pointer: [],
		recordedAt: "2025-01-01T10:00:00.000Z",
		retry: 0,
		schemaVersion: 1,
		status: "passed",
		test: "Find proof",
		viewport: { height: 720, width: 1280 },
	});
	const archived = library.put(first.guideId, "attempt", "First run", attempt);
	assert.equal(
		library.put(first.guideId, "attempt", "First run", attempt),
		archived,
	);
	assert.deepEqual(
		library.screenshots(task).map((item) => item.id),
		[id],
	);
	assert.equal(library.list()[0].assets.length, 2);
	assert.deepEqual(Buffer.from(library.get(first.guideId, archived)), attempt);
	assert.deepEqual(Buffer.from(library.image(task, id)), png);
	assert.deepEqual(Buffer.from(library.get(first.guideId, frame)), png);
	assert.throws(() => library.image(randomUUID(), id));
	assert.throws(() => library.get(first.guideId, id));
	assert.throws(() => library.get(plan("c").guideId, frame));
	const db = new DatabaseSync(await trackingPath(root));
	try {
		assert.equal(
			db.prepare("SELECT count(*) AS n FROM verification_blobs").get()?.n,
			2,
		);
		assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
		db.prepare("UPDATE verification_blobs SET data=? WHERE data=?").run(
			Buffer.alloc(png.length),
			png,
		);
		assert.throws(() => library.image(task, id), /integrity/);
		assert.throws(
			() => library.screenshot(task, "retry.png", png),
			/integrity/,
		);
	} finally {
		db.close();
	}
});

test("purging a retained session preserves other references, issue evidence and regression tests", async () => {
	const first = plan(),
		next = plan("c");
	library.register(task, first, false);
	library.register(task, next, false);
	const clip = json({
		complete: true,
		duration: 100,
		id: randomUUID(),
		interactions: [],
		journeyId: "studio",
		marks: [
			{ id: randomUUID(), kind: "flag", observationId: "proof", time: 90 },
		],
		viewport: { height: 900, width: 1200 },
	});
	const original = library.put(first.guideId, "session", "Issue", clip);
	const copy = library.put(next.guideId, "session", "Fix", clip);
	const script = Buffer.from("await expect(card).toBeVisible()");
	const finding = library.put(
		first.guideId,
		"finding",
		"Flagged proof",
		json({
			input: { interactions: [], observationId: "proof" },
			mark: randomUUID(),
			result: {
				build: first.head,
				failures: 1,
				message: "Proof hidden.",
				source: script.toString(),
				status: "reproduced",
				trials: 1,
			},
		}),
	);
	const spec = library.put(
		first.guideId,
		"regression",
		"Proof.spec.ts",
		script,
	);
	const evidence = library.put(
		first.guideId,
		"evidence",
		"Proof",
		json({ observed: "hidden" }),
	);
	assert.deepEqual(library.findings(next.guideId), [
		{ guideId: first.guideId, id: finding },
	]);
	assert.equal(library.deleteAsset(first.guideId, copy), false);
	assert.equal(library.deleteAsset(first.guideId, spec), false);
	assert.equal(library.deleteAsset(first.guideId, original), true);
	assert.equal(library.deleteAsset(first.guideId, finding), true);
	assert.throws(() => library.get(first.guideId, original));
	assert.deepEqual(Buffer.from(library.get(next.guideId, copy)), clip);
	assert.equal(library.deleteAsset(next.guideId, copy), true);
	assert.deepEqual(Buffer.from(library.get(first.guideId, spec)), script);
	assert.ok(library.get(first.guideId, evidence));
	const db = new DatabaseSync(await trackingPath(root));
	try {
		assert.equal(
			db.prepare("SELECT 1 FROM verification_blobs WHERE data=?").get(clip),
			undefined,
		);
		assert.equal(tracker.get(task).title, "Proof return state");
	} finally {
		db.close();
	}
});

test("rejects orphaned, corrupted, sensitive or oversized records", () => {
	const first = plan();
	const milestone = tracker.save(undefined, "milestone", {
		title: "Release",
	}).id;
	assert.throws(() => library.register(milestone, first, false));
	assert.throws(() => library.screenshot(randomUUID(), "a.png", png));
	assert.throws(() =>
		library.register(task, { ...first, role: "Other" }, true),
	);
	assert.throws(() =>
		library.register(task, plan("c", "/Users/alex/private"), false),
	);
	library.register(task, first, false);
	assert.throws(() => library.put(first.guideId, "session", "Issue", json({})));
	assert.throws(() => library.screenshot(task, "../private.png", png));
	assert.throws(() =>
		library.screenshot(task, "proof.png", Buffer.from("Hello")),
	);
	assert.throws(() =>
		library.screenshot(task, "proof.png", Buffer.alloc(16 * 1024 * 1024 + 1)),
	);
	assert.throws(() =>
		library.put(
			first.guideId,
			"evidence",
			"note",
			json({ token: randomUUID() }),
		),
	);
	assert.throws(() =>
		library.result(
			first.guideId,
			first.head,
			"failed",
			`Bearer ${randomUUID()}`,
		),
	);
	assert.throws(() =>
		library.put(
			first.guideId,
			"evidence",
			"link",
			json({ url: `http://127.0.0.1:8080/${"a".repeat(64)}` }),
		),
	);
	assert.throws(() =>
		library.put(
			first.guideId,
			"evidence",
			"session",
			json({ cookie: "id=private" }),
		),
	);
	assert.deepEqual(library.list()[0].assets, []);
	assert.deepEqual(library.results(first.guideId), []);
});

test("an invalid final image rolls back a whole import and a successful retry survives reopening", async () => {
	const first = plan(),
		next = plan("c");
	library.register(task, first, false);
	const attach = (image: Buffer) =>
		library.atomic(() => {
			library.register(task, next, true);
			library.screenshot(task, "proof.png", png);
			library.result(next.guideId, next.head, "failed", "Proof hidden.");
			library.put(
				next.guideId,
				"evidence",
				"Proof",
				json({ observed: "hidden" }),
			);
			return library.put(next.guideId, "screenshot", "failure.png", image);
		});
	assert.throws(() => attach(Buffer.from("invalid")), /PNG/);
	assert.deepEqual(
		library.list().map((e) => [e.guideId, e.latest]),
		[[first.guideId, true]],
	);
	assert.deepEqual(library.screenshots(task), []);
	assert.deepEqual(library.results(next.guideId), []);
	const db = new DatabaseSync(await trackingPath(root));
	try {
		assert.equal(
			db.prepare("SELECT count(*) AS n FROM verification_blobs").get()?.n,
			0,
		);
	} finally {
		db.close();
	}
	const id = attach(png);
	library.close();
	library = await openLibrary(root);
	assert.equal(library.screenshots(task).length, 1);
	assert.deepEqual(Buffer.from(library.get(next.guideId, id)), png);
	assert.equal(library.list()[0].assets.length, 2);
	assert.equal(library.results(next.guideId).length, 1);
});

test("asynchronous callbacks cannot hold a library transaction open", () => {
	const first = plan();
	const attempted = () => {
		library.register(task, first, false);
		return Promise.resolve();
	};
	assert.throws(
		() => Reflect.apply(library.atomic, library, [attempted]),
		/synchronous/,
	);
	assert.throws(
		() => Reflect.apply(library.atomic, library, [async () => attempted()]),
		/synchronous/,
	);
	assert.deepEqual(library.list(), []);
});

test("a caught nested batch failure rolls back only its own records", () => {
	const first = plan();
	library.atomic(() => {
		library.register(task, first, false);
		assert.throws(
			() =>
				library.atomic(() => {
					library.put(
						first.guideId,
						"evidence",
						"Proof",
						json({ observed: "hidden" }),
					);
					throw new Error("Missing test");
				}),
			/Missing test/,
		);
		library.result(first.guideId, first.head, "blocked", "Retry required.");
	});
	assert.equal(library.list()[0].result?.outcome, "blocked");
	assert.deepEqual(library.list()[0].assets, []);
});

test("a failed attachment rolls back its blob and a changed guide cannot be silently re-registered", async () => {
	const first = plan();
	library.register(task, first, false);
	const db = new DatabaseSync(await trackingPath(root));
	try {
		db.exec(`CREATE TRIGGER reject_attachment BEFORE INSERT ON verification_assets
			BEGIN SELECT RAISE(ABORT,'Full'); END`);
		assert.throws(() => library.screenshot(task, "proof.png", png), /Full/);
		assert.equal(
			db.prepare("SELECT count(*) AS n FROM verification_blobs").get()?.n,
			0,
		);
		db.exec("DROP TRIGGER reject_attachment");
		assert.ok(library.screenshot(task, "proof.png", png));
		db.prepare("UPDATE verification_guides SET value=?").run(
			JSON.stringify(plan("c")),
		);
		assert.throws(() => library.guide(first.guideId), /integrity/);
		assert.throws(() => library.register(task, first, false), /integrity/);
	} finally {
		db.close();
	}
});

test("Git worktrees see the same local project library", async () => {
	const git = (...args: string[]) =>
		execFileSync("git", args, { cwd: root, stdio: "ignore" });
	git("init", "-q");
	git(
		"-c",
		"user.name=Test",
		"-c",
		"user.email=test@example.test",
		"-c",
		"commit.gpgsign=false",
		"commit",
		"--allow-empty",
		"-qm",
		"init",
	);
	const linked = join(root, "worktree");
	git("worktree", "add", "--detach", linked);
	const other = await openLibrary(linked);
	try {
		const first = plan();
		library.register(task, first, false);
		assert.deepEqual(other.guide(first.guideId), first);
		other.result(first.guideId, first.head, "blocked", "Awaiting preview.");
		assert.equal(library.list()[0].result?.outcome, "blocked");
	} finally {
		other.close();
	}
});
