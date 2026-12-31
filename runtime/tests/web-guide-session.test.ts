import assert from "node:assert/strict";
import { mkdtemp, realpath, rm, stat, truncate } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { planGuide } from "../web-guide.ts";
import { parseReview } from "../web-guide-feedback.ts";
import { createReviewers } from "../web-guide-reviewers.ts";
import {
	readReviewState,
	serveGuide,
	writePrivate,
} from "../web-guide-session.ts";

function plan(origin: string, head: string) {
	return planGuide({
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Close the proof",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Check the board",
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
						instruction: "Inspect the board after closing the proof.",
						observations: [
							{
								check: "focused",
								human: "review",
								id: "focus",
								question: "Did focus return?",
								target: { by: "role", name: "Proof", role: "button" },
							},
							{
								check: "value",
								expected: "colour",
								human: "review",
								id: "search",
								question: "Is colour still in search?",
								target: { by: "role", name: "Search", role: "searchbox" },
							},
						],
						recovery: "Reopen the proof.",
					},
				],
				test: "Proof details",
			},
		],
		preview: { build: head, origin },
		repo: "example/studio",
		role: "Design",
		schemaVersion: 1,
	});
}

const load = { action: "load" };
const inspect = (id: string) => ({ action: "inspect", id, result: true });
const confirm = (id: string, generation: number) => ({
	action: "decide",
	generation,
	id,
	mode: "live",
	note: "",
	verdict: "confirm",
});
const draft = { action: "draft", format: "text", generation: 2, omit: false };

async function reviewClient(url: string) {
	const html = await (await fetch(url)).text();
	const token = html.match(/name="umpire-review-token" content="([^"]+)"/)?.[1];
	assert(token);
	const endpoint = new URL("/review", url);
	return async (
		body: object,
		status = 200,
		headers: Record<string, string> = {},
	) => {
		const result = await fetch(endpoint, {
			body: JSON.stringify(body),
			headers: {
				"content-type": "application/json",
				origin: endpoint.origin,
				"x-umpire-review": token,
				...headers,
			},
			method: "POST",
		});
		assert.equal(result.status, status, JSON.stringify(body));
		if (status === 200) return result.json();
	};
}

test("a full review with maximum escaped notes can be saved, reopened and submitted", async () => {
	const directory = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-large-review-")),
	);
	const { guideId, revision, manual, ...input } = plan(
		"http://127.0.0.1:8080",
		"b".repeat(40),
	);
	const journey = input.journeys[0];
	const step = journey.steps[0];
	const ids = Array.from({ length: 400 }, (_, i) =>
		`check-${i}`.padEnd(128, "x"),
	);
	journey.steps = Array.from({ length: 40 }, (_, i) => ({
		...step,
		id: `step-${i}`,
		observations: ids
			.slice(i * 10, i * 10 + 10)
			.map((id) => ({ ...step.observations[0], id })),
	}));
	const guide = planGuide(input);
	const note = "\u0000".repeat(800);
	const { server, url } = await serveGuide(
		guide,
		{ attempts: [], directory, native: true },
		"<head></head>",
	);
	try {
		const reviewers = await createReviewers(guide, directory);
		const user = await reviewers.resolve();
		await writePrivate(user.file, {
			decisions: ids.slice(0, 399).map((observationId) => ({
				actual: "unverified",
				mode: "native",
				note,
				observationId,
				observedAt: new Date().toISOString(),
				verdict: "reject",
			})),
			generation: 399,
			guideId: guide.guideId,
			position: 399,
		});
		const post = await reviewClient(url);
		const saved = await post({
			action: "decide",
			generation: 399,
			id: ids[399],
			mode: "native",
			note,
			verdict: "reject",
		});
		assert.equal(saved.decisions.length, 400);
		assert.ok((await stat(user.file)).size > 1024 * 1024);
		await assert.rejects(
			writePrivate(user.file, saved, 1024 * 1024),
			/saved state limit/,
		);
		assert.deepEqual((await post(load)).state, saved);
		assert.equal((await reviewers.submit(user, saved, false)).submitted, true);
		await truncate(user.file, 2 * 1024 * 1024 + 1);
		await assert.rejects(readReviewState(user.file), /bounded regular file/);
	} finally {
		server.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("native confirmation expiring during build readback cannot produce a saved approval", {
	skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1",
}, async () => {
	const directory = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-approval-")),
	);
	const now = Date.now;
	const head = "c".repeat(40);
	const deadline = now() + 60000;
	let expire = false;
	const preview = createServer((_, response) => {
		if (expire) Date.now = () => deadline;
		response.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": head,
		});
		response.end('<input type="search" aria-label="Search" value="colour">');
	});
	await new Promise<void>((resolve) => preview.listen(0, "127.0.0.1", resolve));
	const address = preview.address();
	assert(address && typeof address !== "string");
	const { guideId, revision, manual, ...input } = plan(
		`http://127.0.0.1:${address.port}`,
		head,
	);
	input.journeys[0].steps[0].observations.shift();
	const guide = planGuide(input);
	const { server, url } = await serveGuide(
		guide,
		{ attempts: [], background: process.cwd(), directory, native: true },
		"<head></head>",
	);
	try {
		const path = join(directory, `${guide.guideId}.json`);
		await writePrivate(path, {
			decisions: [
				{
					actual: "unverified",
					mode: "native",
					note: "",
					observationId: "search",
					observedAt: new Date(deadline - 7 * 86400000).toISOString(),
					verdict: "confirm",
				},
			],
			generation: 1,
			guideId: guide.guideId,
			position: 1,
		});
		const post = await reviewClient(url);
		let { background } = await post(load);
		while (background.status === "running") {
			await new Promise((resolve) => setTimeout(resolve, 25));
			background = await post({ action: "background" });
		}
		assert.equal(background.status, "passed", background.message);
		Date.now = () => deadline - 1;
		expire = true;
		await post({ action: "approve", generation: 1 }, 400);
		assert.equal(Date.now(), deadline);
		assert.equal((await readReviewState(path)).approval, undefined);
		assert.equal((await post(load)).state.decisions[0].verdict, "pending");
	} finally {
		Date.now = now;
		preview.close();
		server.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("live review binds inspection and decisions to the current session, generation and revision", async () => {
	const directory = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-live-review-")),
	);
	let head = "b".repeat(40);
	let value: string | undefined = "";
	const preview = createServer((_, response) => {
		response.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": head,
		});
		response.end(
			`<!doctype html><button>Proof</button>${value === undefined ? "" : `<input type="search" aria-label="Search" value="${value}">`}`,
		);
	});
	await new Promise<void>((resolve) => preview.listen(0, "127.0.0.1", resolve));
	const address = preview.address();
	assert(address && typeof address !== "string");
	const origin = `http://127.0.0.1:${address.port}`;
	async function open() {
		const guide = plan(origin, head);
		const { server, url, page } = await serveGuide(
			guide,
			{
				attempts: [join(directory, "deleted.json")],
				directory,
				live: { build: head, headless: true, origin, root: process.cwd() },
			},
			'<head></head><iframe name="umpire-preview" sandbox="allow-scripts allow-same-origin allow-forms" referrerpolicy="no-referrer"></iframe>',
		);
		assert.ok(page);
		await page.goto(url);
		assert.equal(page.context().pages().length, 1);
		return {
			close: () =>
				new Promise<void>((resolve) => server.close(() => resolve())),
			guide,
			post: await reviewClient(url),
			proof: page.frameLocator("iframe").getByRole("button", { name: "Proof" }),
		};
	}
	let session: Awaited<ReturnType<typeof open>> | undefined;
	try {
		session = await open();
		const { post, guide } = session;
		await post(load, 403, { origin: "https://other.invalid" });
		await post(load, 403, { "x-umpire-review": "wrong" });
		const initial = await post(load);
		assert.equal(initial.missing, 1);
		assert.deepEqual(initial.recordings, []);
		await post(confirm("focus", 0), 400);
		await post({ ...inspect("focus"), result: false });
		await session.proof.click();
		await post(confirm("focus", 0), 400);
		assert.equal((await post(inspect("focus"))).status, "ready");
		await post({ action: "hide" });
		await post(confirm("focus", 0), 400);
		await post(inspect("focus"));
		const other = await open();
		try {
			await other.post(load);
			assert.equal((await post(confirm("focus", 0))).generation, 1);
			await other.post({ ...confirm("focus", 0), verdict: "reject" }, 400);
			assert.equal((await other.post(load)).state.generation, 1);
		} finally {
			await other.close();
		}
		await post(confirm("focus", 0), 400);
		assert.equal((await post(inspect("search"))).status, "mismatch");
		await post(confirm("search", 1), 400);
		const state = await post({
			...confirm("search", 1),
			note: "Search cleared.",
			verdict: "reject",
		});
		await post({ ...draft, generation: 1 }, 400);
		const mixed = await post(draft);
		assert.match(mixed, /^Request changes/);
		assert.deepEqual(parseReview(guide, mixed).decisions, state.decisions);
		assert.equal(state.decisions[1].actual, "mismatch");
		await session.close();

		value = undefined;
		session = await open();
		assert.deepEqual((await session.post(load)).state, state);
		assert.equal((await session.post(inspect("search"))).status, "missing");
		await session.post(confirm("search", 2), 400);
		assert.equal(await session.post(draft), mixed);
		await session.close();

		value = "colour";
		head = "c".repeat(40);
		session = await open();
		const fresh = await session.post(load);
		assert.notEqual(fresh.guide.guideId, guide.guideId);
		assert.deepEqual(fresh.state.decisions, []);
		assert.equal(fresh.state.generation, 0);
		const corrected = session.guide;
		assert.throws(() => parseReview(corrected, mixed));
		await session.post({ ...inspect("focus"), result: false });
		await session.proof.click();
		for (const [generation, id] of ["focus", "search"].entries()) {
			assert.equal((await session.post(inspect(id))).status, "ready");
			await session.post(confirm(id, generation));
		}
		const approved = await session.post(draft);
		assert.match(approved, /^Approve ·/);
		assert.doesNotMatch(approved, /Search cleared/);
		assert.equal(parseReview(session.guide, approved).decisions.length, 2);
	} finally {
		await session?.close();
		preview.close();
		await rm(directory, { force: true, recursive: true });
	}
});
