import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
	mkdtemp,
	readFile,
	realpath,
	rm,
	stat,
	truncate,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import {
	finding,
	inspectRequest,
	retainedFinding,
} from "@umpire/contracts/web-guide-inspect";
import { improve } from "../fast-path.ts";
import { TrackingStore } from "../tracking-store.ts";
import {
	openLibrary,
	type VerificationLibrary,
} from "../verification-library.ts";
import { planGuide } from "../web-guide.ts";
import { bugPlan, dashboardBugs } from "../web-guide-bug.ts";
import { reviewFindings } from "../web-guide-findings.ts";
import { writePrivate } from "../web-guide-session.ts";
import { planForComponent } from "../work-plan.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

const head = "b".repeat(40);
const guide = planGuide({
	base: "a".repeat(40),
	criteria: [
		{
			authority: "agent",
			description: "Close the task",
			id: "browser",
			required: true,
		},
		{
			authority: "human",
			description: "Inspect the search field",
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
					id: "close",
					instruction: "Inspect the board.",
					observations: [
						{
							check: "value",
							expected: "colour",
							human: "review",
							id: "search",
							question: "Did the search persist?",
							target: { by: "role", name: "Search", role: "searchbox" },
						},
					],
					recovery: "Reopen the proof.",
					route: "/board",
				},
			],
			test: "Retain the board search",
		},
	],
	preview: { build: head, origin: "http://127.0.0.1:8000" },
	repo: "example/print-studio",
	role: "Design",
	schemaVersion: 1,
});
const data = finding.parse({
	check: "search",
	exploring: true,
	height: 1,
	id: randomUUID(),
	note: "Closing the task cleared my filter.",
	pathname: "/board",
	pin: {
		label: "Search",
		rect: { height: 1, width: 1, x: 0, y: 0 },
		role: "searchbox",
		testId: "board-search",
	},
	screenshot:
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
	separate: true,
	steps: "1. Search for colour.\n2. Open the proof and press Escape.",
	width: 1,
});
const save = { action: "save-finding", data, generation: 0 } as const;
const list = { action: "findings" } as const;
const fileTask = { action: "create-regression-task", id: data.id } as const;

isolateTrackingHome();
let root: string,
	task: string,
	file: string,
	path: string,
	tracker: TrackingStore,
	library: VerificationLibrary;
function open() {
	return reviewFindings(file, guide, library, task, 1);
}
beforeEach(async () => {
	root = await realpath(await mkdtemp(join(tmpdir(), "umpire-inspect-")));
	file = join(root, "review.json");
	path = `${file}.findings`;
	tracker = await TrackingStore.open(root);
	task = tracker.save(undefined, "issue", { title: "Prepare the proof" }).id;
	library = await openLibrary(root);
	library.register(task, guide, false);
});
afterEach(async () => {
	library.close();
	tracker.close();
	await rm(root, { force: true, recursive: true });
});

test("Inspect keeps notes private until one explicit task creation and removal preserves attached evidence", async () => {
	const before = tracker.get(task);
	const { handle } = open();
	assert.deepEqual(await handle(save), { id: data.id });
	assert.deepEqual(await handle(save), { id: data.id });
	assert.equal(tracker.list().length, 1);
	if (process.platform !== "win32")
		assert.equal((await stat(path)).mode & 0o777, 0o600);
	const read = { action: "get-finding", id: data.id } as const;
	const draft = retainedFinding.parse(await handle(read));
	assert.deepEqual(draft.data, data);
	assert.deepEqual(await handle(list), [
		{
			created: draft.created,
			id: data.id,
			note: data.note,
			separate: true,
			task: undefined,
		},
	]);
	await assert.rejects(
		handle({ ...save, data: { ...data, note: "Another note" } }),
		/Duplicate/,
	);
	const created = await handle(fileTask);
	const reopened = open();
	const { task: bug } = retainedFinding.parse(await reopened.handle(read));
	assert.ok(bug);
	assert.equal(library.bug(bug.id)?.recipe.check, data.check);
	assert.equal(library.bug(bug.id)?.recipe.guideId, guide.guideId);
	const record = library.bug(bug.id);
	assert.ok(record);
	const plan = bugPlan(guide, record);
	for (const label of ["button", "x".repeat(160)]) {
		const pin = { label, rect: data.pin.rect, role: "button" };
		const ambiguous = bugPlan(guide, { recipe: { ...record.recipe, pin } });
		assert.equal(ambiguous.assertion, undefined);
		assert.ok(ambiguous.targets.some((target) => target.name === "Search"));
	}
	const { assertion } = plan;
	assert.ok(assertion);
	assert.throws(
		() => plan.input({ ...assertion, target: 100 }),
		/Invalid assertion/,
	);
	assert.throws(
		() => plan.input({ ...assertion, observationId: "other" }),
		/Invalid assertion/,
	);
	assert.deepEqual(plan.input(assertion).interactions, []);
	const access = dashboardBugs({ guide, root, synthetic: false });
	const view = await access(root, bug.id, { action: "load" });
	assert.ok("revision" in view && view.reason?.includes("Multi-page"));
	await assert.rejects(
		access(root, bug.id, {
			action: "reproduce",
			assertion,
			revision: view.revision,
		}),
		/unavailable/,
	);
	await assert.rejects(
		access(root, bug.id, { action: "verify", revision: "0".repeat(64) }),
		/Refresh/,
	);
	await assert.rejects(
		dashboardBugs()(root, bug.id, {
			action: "verify",
			revision: view.revision,
		}),
		/Unavailable/,
	);
	assert.deepEqual(created, bug);
	assert.deepEqual(await reopened.handle(fileTask), bug);
	const item = tracker.get(bug.id);
	for (const text of [
		data.steps,
		data.pin.testId,
		guide.head,
		guide.guideId,
		data.id,
		"Exploration",
		"Separate finding",
	])
		assert.ok(text && item.body.includes(text));
	assert.equal(item.planning?.parent, undefined);
	assert.deepEqual(tracker.get(task), before);
	assert.equal(tracker.list().length, 2);
	await reopened.handle({ action: "remove-finding", id: data.id });
	await assert.rejects(stat(path), { code: "ENOENT" });
	await assert.rejects(reopened.handle(fileTask), /Unknown finding/);
	const [image] = library.screenshots(bug.id);
	assert.equal(
		Buffer.from(library.image(bug.id, image.id)).toString("base64"),
		data.screenshot,
	);
	await assert.rejects(stat(file), { code: "ENOENT" });
});

test("malformed pins, unrelated routes, private text and mismatched frames never reach storage", async () => {
	const { handle } = open();
	for (const fields of [
		{ note: " " },
		{ steps: "x".repeat(4001) },
		{ pathname: "/board?filter=colour" },
		{ pin: { ...data.pin, rect: { ...data.pin.rect, x: 1 } } },
		{ screenshot: "*".repeat(80) },
		{ task: randomUUID() },
	])
		assert.equal(
			inspectRequest.safeParse({ ...save, data: { ...data, ...fields } })
				.success,
			false,
		);
	assert.equal(
		inspectRequest.safeParse({ ...fileTask, source: randomUUID() }).success,
		false,
	);
	for (const fields of [
		{ check: "unknown" },
		{ pathname: "/other" },
		{ width: 2 },
		{ screenshot: Buffer.alloc(72).toString("base64") },
		{ steps: "See /Users/operator/private" },
		{ note: `http://127.0.0.1:8000/${"a".repeat(64)}` },
	]) {
		await assert.rejects(
			handle({ ...save, data: finding.parse({ ...data, ...fields }) }),
		);
	}
	assert.deepEqual(await handle(list), []);
	await assert.rejects(stat(path), { code: "ENOENT" });
	assert.equal(tracker.list().length, 1);
});

test("expiry prunes only old findings, refuses expired task creation and deletes the last private copy", async () => {
	const old = { created: new Date(0).toISOString(), data };
	const fresh = {
		created: new Date().toISOString(),
		data: { ...data, id: randomUUID() },
	};
	await writePrivate(path, [fresh, old]);
	const service = open();
	await service.prune();
	assert.deepEqual(JSON.parse(await readFile(path, "utf8")), [fresh]);
	await assert.rejects(service.handle(fileTask), /Unknown finding/);
	await writePrivate(path, [old]);
	assert.deepEqual(await service.handle(list), []);
	await assert.rejects(stat(path), { code: "ENOENT" });
	assert.equal(tracker.list().length, 1);
});

test("a full or damaged finding store never overwrites existing evidence", async () => {
	const entries = Array.from({ length: 64 }, () => ({
		created: new Date().toISOString(),
		data: { ...data, id: randomUUID() },
	}));
	await writePrivate(path, entries);
	const { handle } = open();
	await assert.rejects(handle(save), /storage full/);
	assert.deepEqual(JSON.parse(await readFile(path, "utf8")), entries);
	await truncate(path, 64 * 1024 * 1024 + 1);
	await assert.rejects(handle(save), /bounded regular file/);
	assert.equal((await stat(path)).size, 64 * 1024 * 1024 + 1);
});

test("planning a short Inspect task reference uses its pin without sharing its note or image", async () => {
	const { handle } = open();
	await handle(save);
	await handle(fileTask);
	const saved = retainedFinding.parse(
		await handle({ action: "get-finding", id: data.id }),
	);
	assert.ok(saved.task);
	await writeFile(join(root, "board.ts"), "@search board-search");
	await improve(
		root,
		{
			component: "app",
			expected: "Filtered",
			fallback: "Verify all controls",
			feature: {
				control: "Search",
				environment: "chromium",
				fixture: "board.ts",
				name: "Board",
				role: "searchbox",
				sources: ["board.ts"],
				tag: "@search",
				test: "board.ts",
				testId: "board-search",
			},
			id: "board",
			route: "/board",
			steps: ["Search the board"],
			trigger: "Search",
		},
		true,
	);
	const plan = await planForComponent({
		componentDirectory: root,
		criterionId: "search",
		risks: [],
		taskQuery: saved.task.key,
		unknownOwner: false,
		work: "bug-fix",
	});
	assert.equal(plan.featureCheck?.decision, "candidate");
	assert.ok(!JSON.stringify(plan).includes(data.note));
	assert.equal(
		plan.featureCheck?.decision === "candidate" && plan.featureCheck.exact,
		true,
	);
	assert.ok(!JSON.stringify(plan).includes(data.screenshot));
});
