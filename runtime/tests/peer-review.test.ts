import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { reviewResponseLimit } from "../peer-sync/limits.ts";
import { ReviewLedger, type ReviewSource } from "../peer-sync/review.ts";

test("the full multilingual guest response must fit a volunteer frame before invitation", (t) => {
	const f = fixture();
	t.after(() => f.close());
	const content = {
		...f.source.content,
		criteria: Array.from({ length: 30 }, (_, i) => ({
			criterion: `c${i + 1}`,
			expected: "界".repeat(480),
		})),
		summary: "",
	};
	const body = {
		...content,
		expires: f.preview.expires,
		review: "0".repeat(36),
	};
	const spare = reviewResponseLimit - Buffer.byteLength(JSON.stringify(body));
	assert(spare >= 0 && spare < 800);
	content.summary = "x".repeat(spare);
	assert.doesNotThrow(() => f.db.preview({ ...f.source, content }, f.origin));
	content.summary += "é";
	assert.throws(() => f.db.preview({ ...f.source, content }, f.origin));
});

function fixture() {
	const dir = mkdtempSync(join(tmpdir(), "review-"));
	const path = join(dir, "inbox.sqlite");
	let time = Date.now();
	let db = new ReviewLedger(path, () => time);
	let rev = 3;
	const current = async () => rev;
	const source: ReviewSource = {
		content: {
			build: "a".repeat(40),
			criteria: [
				{ criterion: "c1", expected: "Does the filter stay selected?" },
			],
			snapshot: rev,
			summary: "Colour filters",
			title: "Search",
		},
		guideId: "b".repeat(64),
		task: randomUUID(),
	};
	const origin = "https://viewer.example";
	const preview = db.preview(source, origin);
	const { token, review } = db.issue(
		source,
		origin,
		preview.expires,
		preview.digest,
	);
	const auth = { session: randomUUID(), token, v: 1 };
	const open = { ...auth, kind: "review.open" };
	const reply = {
		...auth,
		answers: [{ criterion: "c1", result: "blocked" }],
		kind: "review.feedback",
		review,
		snapshot: rev,
		submission: randomUUID(),
	};
	return {
		close() {
			db.close();
			rmSync(dir, { force: true, recursive: true });
		},
		current,
		get db() {
			return db;
		},
		expire: () => {
			time += 86400000;
		},
		open,
		origin,
		path,
		preview,
		reply,
		restart() {
			db.close();
			db = new ReviewLedger(path, () => time);
		},
		send: (req: unknown) => db.exchange(JSON.stringify(req), current),
		source,
		stale: () => {
			rev++;
		},
	};
}
test("a guest receipt survives restart, duplicate submission and a superseding revision", async (t) => {
	const f = fixture();
	t.after(() => f.close());
	await assert.rejects(f.send(f.reply));
	const snapshot = await f.send(f.open);
	assert.deepEqual(snapshot, {
		...f.source.content,
		expires: f.preview.expires,
		review: f.reply.review,
	});
	const receipt = await f.send(f.reply);
	f.restart();
	assert.deepEqual(await f.send(f.reply), receipt);
	assert(!readFileSync(f.path).includes(f.open.token));
	assert(!readFileSync(f.path).includes(f.open.session));
	await assert.rejects(f.send({ ...f.reply, submission: randomUUID() }));
	await assert.rejects(
		f.send({ ...f.reply, answers: [{ criterion: "c1", result: "passed" }] }),
	);
	f.stale();
	assert.deepEqual(await f.send(f.reply), { ...receipt, status: "historical" });
	const inbox = f.db.inbox(f.source.task, f.source.guideId, 4);
	assert.equal(inbox.invitations[0].feedback.length, 1);
	assert.equal(inbox.invitations[0].feedback[0].status, "historical");
	assert.deepEqual(f.db.inbox(randomUUID(), f.source.guideId), {
		invitations: [],
	});
});
test("one concurrent redemption wins and revocation also stops in-flight exchanges", async (t) => {
	const f = fixture();
	t.after(() => f.close());
	const outcomes = await Promise.allSettled([
		f.send(f.open),
		f.send({ ...f.open, session: randomUUID() }),
	]);
	assert.deepEqual(
		outcomes.map((o) => o.status),
		["fulfilled", "rejected"],
	);
	await assert.rejects(
		f.db.exchange(JSON.stringify(f.reply), async () => {
			f.db.revoke(f.source.task, f.source.guideId, f.reply.review);
			return 3;
		}),
	);
	await assert.rejects(f.send(f.open));
});
test("private data, wrong bindings, oversized frames, approval fields and invalid verdicts are refused", async (t) => {
	const f = fixture();
	t.after(() => f.close());
	const { content } = f.source;
	for (const summary of [
		`password: ${randomUUID()}`,
		"/home/private/file",
		"https://secret.example",
		"\u0000bad",
	]) {
		assert.throws(() =>
			f.db.preview({ ...f.source, content: { ...content, summary } }, f.origin),
		);
	}
	assert.throws(() =>
		f.db.issue(
			{ ...f.source, content: { ...content, title: "changed" } },
			f.origin,
			f.preview.expires,
			f.preview.digest,
		),
	);
	await assert.rejects(
		f.db.exchange(
			JSON.stringify(f.open).replace('"v":1', '"v":2,"v":1'),
			f.current,
		),
	);
	await assert.rejects(f.db.exchange("a".repeat(8193), f.current));
	await f.send(f.open);
	for (const changes of [
		{ approved: true },
		{ session: randomUUID() },
		{ snapshot: 9 },
		{ review: randomUUID() },
		{ v: 9 },
		{ kind: "approve" },
		{ answers: [...f.reply.answers, ...f.reply.answers] },
		{ answers: [{ criterion: "c1", result: "approve" }] },
		{ answers: [{ criterion: "c2", result: "passed" }] },
	]) {
		await assert.rejects(f.send({ ...f.reply, ...changes }));
	}
	f.expire();
	await assert.rejects(f.send(f.reply));
});
