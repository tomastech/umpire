import { createHash, randomBytes, randomUUID } from "node:crypto";
import { closeSync, constants, fstatSync, openSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { reviewResponseLimit } from "./limits.ts";

const digest = (value: string) =>
	createHash("sha256").update(value).digest("hex");
const hex = z.string().regex(/^[0-9a-f]{64}$/);
const tokenAndSession = { session: z.uuid(), token: hex, v: z.literal(1) };
const answer = z.strictObject({
	criterion: z.string().regex(/^c[1-9]\d?$/),
	result: z.enum(["passed", "failed", "blocked", "uncertain"]),
});
const request = z.discriminatedUnion("kind", [
	z.strictObject({ ...tokenAndSession, kind: z.literal("review.open") }),
	z.strictObject({
		...tokenAndSession,
		answers: z.array(answer).min(1).max(64),
		kind: z.literal("review.feedback"),
		review: z.uuid(),
		snapshot: z.number().int().positive(),
		submission: z.uuid(),
	}),
]);
const safeText = (size: number) =>
	z
		.string()
		.trim()
		.max(size)
		.refine(
			(value) =>
				!/[\p{Cc}\p{Cf}]|(?:^|\s)(?:https?:\/\/|file:|\/(?:Users|home|private|var|etc|tmp)\/|[a-z]:\\)|(?:github_pat_|gh[pousr]_|sk-[A-Za-z0-9_-]{16}|AKIA[A-Z0-9]{16}|-----BEGIN |(?:password|bearer|api[_-]?key|secret|token)[\s:=]+[^\s]{5})/iu.test(
					value,
				),
		);
const snapshot = z.strictObject({
	build: z.string().regex(/^[a-f0-9]{40,64}$/),
	criteria: z
		.array(
			z.strictObject({
				criterion: z.string().regex(/^c[1-9]\d?$/),
				expected: safeText(500).refine(Boolean),
			}),
		)
		.min(1)
		.max(64),
	snapshot: z.number().int().positive(),
	summary: safeText(800),
	title: safeText(200).refine(Boolean),
});
export type ReviewSnapshot = z.infer<typeof snapshot>;
export type ReviewSource = {
	task: string;
	guideId: string;
	content: ReviewSnapshot;
};
export const authorRequest = z.discriminatedUnion("action", [
	z.strictObject({ action: z.literal("preview"), summary: safeText(800) }),
	z.strictObject({
		action: z.literal("issue"),
		digest: hex,
		expires: z.iso.datetime(),
		summary: safeText(800),
	}),
	z.strictObject({ action: z.literal("inbox") }),
	z.strictObject({ action: z.literal("revoke"), review: z.uuid() }),
]);

function denied(): never {
	throw new Error(
		"Review unavailable. Check the invitation and revision with the author.",
	);
}
const maxLifetime = 24 * 60 * 60 * 1000;
const record = z.object({
	body: z.string(),
	expires: z.number(),
	guide: hex,
	id: z.uuid(),
	revoked: z.number(),
	session: hex.nullable(),
	task: z.uuid(),
	tokenHash: hex,
});
function plain(body: string) {
	const content = snapshot.parse(JSON.parse(body));
	if (Buffer.byteLength(JSON.stringify(content)) > 48 * 1024) denied();
	return content;
}
function previewValue(source: ReviewSource, origin: string, expires: string) {
	const content = plain(JSON.stringify(source.content));
	// Reserve the complete response, including the fixed-width UUID, before claiming a guest.
	if (
		Buffer.byteLength(
			JSON.stringify({ ...content, expires, review: "0".repeat(36) }),
		) > reviewResponseLimit
	)
		denied();
	const fingerprint = digest(
		JSON.stringify([source.task, source.guideId, content, origin, expires]),
	);
	return { ...content, digest: fingerprint, expires, origin };
}

/** This private ledger has no task write, tool execution, provider or evidence API. */
export class ReviewLedger {
	private readonly db: DatabaseSync;
	constructor(
		path: string,
		private readonly now: () => number = Date.now,
		private readonly audience = "",
		readOnly = false,
	) {
		const fd = openSync(
			path,
			(readOnly ? constants.O_RDONLY : constants.O_RDWR | constants.O_CREAT) |
				constants.O_NOFOLLOW |
				constants.O_NONBLOCK,
			0o600,
		);
		try {
			const st = fstatSync(fd);
			if (
				!st.isFile() ||
				st.nlink !== 1 ||
				(process.getuid &&
					(st.uid !== process.getuid() || (st.mode & 0o077) !== 0))
			)
				denied();
		} finally {
			closeSync(fd);
		}
		const db = new DatabaseSync(path, { readOnly });
		this.db = db;
		if (readOnly) return;
		db.exec(
			"PRAGMA busy_timeout=2000; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA secure_delete=ON;",
		);
		db.exec(
			"CREATE TABLE IF NOT EXISTS reviews(id TEXT PRIMARY KEY, task TEXT NOT NULL, guide TEXT NOT NULL, body TEXT NOT NULL, expires INTEGER NOT NULL, tokenHash TEXT UNIQUE NOT NULL, session TEXT, revoked INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS replies(review TEXT PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE, submission TEXT NOT NULL, hash TEXT NOT NULL, answers TEXT NOT NULL, receipt TEXT NOT NULL, status TEXT NOT NULL);",
		);
		this.purge();
	}
	close() {
		this.db.close();
	}
	private purge() {
		this.db
			.prepare("DELETE FROM reviews WHERE expires < ?")
			.run(this.now() - 30 * maxLifetime);
	}
	private transaction<T>(fn: () => T) {
		this.db.exec("BEGIN IMMEDIATE");
		try {
			const result = fn();
			this.db.exec("COMMIT");
			return result;
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
	}
	preview(source: ReviewSource, origin: string) {
		return previewValue(
			source,
			origin,
			new Date(this.now() + maxLifetime).toISOString(),
		);
	}
	issue(
		source: ReviewSource,
		origin: string,
		expires: string,
		expected: string,
	) {
		const until = Date.parse(expires);
		if (
			!Number.isFinite(until) ||
			until <= this.now() ||
			until > this.now() + maxLifetime ||
			previewValue(source, origin, expires).digest !== expected
		)
			denied();
		const token = randomBytes(32).toString("hex"),
			review = randomUUID();
		this.transaction(() => {
			this.purge();
			if (
				Number(this.db.prepare("SELECT count(*) AS n FROM reviews").get()?.n) >=
				512
			)
				denied();
			this.db
				.prepare(
					"INSERT INTO reviews(id,task,guide,body,expires,tokenHash) VALUES(?,?,?,?,?,?)",
				)
				.run(
					review,
					z.uuid().parse(source.task),
					hex.parse(source.guideId),
					JSON.stringify(snapshot.parse(source.content)),
					until,
					digest(this.audience + token),
				);
		});
		return { expires, review, token };
	}
	revoke(task: string, guide: string, id: string) {
		const changed = this.db
			.prepare("UPDATE reviews SET revoked=1 WHERE task=? AND guide=? AND id=?")
			.run(task, guide, id);
		if (!changed.changes) denied();
		return { revoked: true };
	}
	revokeAll() {
		this.db.exec("UPDATE reviews SET revoked=1 WHERE revoked=0");
	}
	inbox(task: string, guide: string, currentRevision?: number) {
		const rows = this.db
			.prepare(
				"SELECT r.*,p.receipt,p.status,p.answers FROM reviews r LEFT JOIN replies p ON p.review=r.id WHERE r.task=? AND r.guide=? ORDER BY r.rowid DESC",
			)
			.all(task, guide);
		return {
			invitations: rows.map((row) => {
				const r = record.parse(row),
					content = plain(r.body);
				const answers = row.answers
					? z.array(answer).parse(JSON.parse(String(row.answers)))
					: [];
				return {
					expires: new Date(r.expires).toISOString(),
					feedback: row.receipt
						? [
								{
									answers: answers.map((a) => ({
										expected: content.criteria.find(
											(c) => c.criterion === a.criterion,
										)?.expected,
										result: a.result,
									})),
									receipt: String(row.receipt),
									status:
										currentRevision === content.snapshot
											? String(row.status)
											: "historical",
								},
							]
						: [],
					review: r.id,
					revoked: !!r.revoked,
					snapshot: content.snapshot,
				};
			}),
		};
	}
	async exchange(
		raw: string,
		current: (task: string, guide: string) => Promise<number | null>,
	) {
		if (Buffer.byteLength(raw) > 8192) denied();
		const input: unknown = JSON.parse(raw);
		// One canonical encoding rejects duplicate keys, including escaped duplicates.
		if (JSON.stringify(input) !== raw) denied();
		const req = request.parse(input),
			tokenHash = digest(this.audience + req.token),
			session = digest(req.session);
		const active = () => {
			const parsed = record.safeParse(
				this.db
					.prepare("SELECT * FROM reviews WHERE tokenHash=?")
					.get(tokenHash),
			);
			if (
				!parsed.success ||
				parsed.data.revoked ||
				parsed.data.expires <= this.now() ||
				(parsed.data.session && parsed.data.session !== session)
			)
				denied();
			return parsed.data;
		};
		const before = active();
		const revision = await current(before.task, before.guide);
		if (revision === null) denied();
		return this.transaction(() => {
			const r = active(),
				content = plain(r.body),
				stale = revision !== content.snapshot;
			if (req.kind === "review.open") {
				if (stale && !r.session) denied();
				if (!r.session)
					this.db
						.prepare("UPDATE reviews SET session=? WHERE id=?")
						.run(session, r.id);
				return {
					...content,
					expires: new Date(r.expires).toISOString(),
					review: r.id,
				};
			}
			if (
				!r.session ||
				req.review !== r.id ||
				req.snapshot !== content.snapshot
			)
				denied();
			const ids = new Set(req.answers.map((a) => a.criterion));
			if (
				ids.size !== req.answers.length ||
				ids.size !== content.criteria.length ||
				req.answers.some(
					(a) => !content.criteria.some((c) => c.criterion === a.criterion),
				)
			)
				denied();
			const hash = digest(raw);
			const old = this.db
				.prepare("SELECT * FROM replies WHERE review=?")
				.get(r.id);
			if (old) {
				if (old.submission !== req.submission || old.hash !== hash) denied();
				return {
					receipt: String(old.receipt),
					status: stale ? "historical" : String(old.status),
				};
			}
			const receipt = randomUUID(),
				status = stale ? "historical" : "received";
			this.db
				.prepare("INSERT INTO replies VALUES(?,?,?,?,?,?)")
				.run(
					r.id,
					req.submission,
					hash,
					JSON.stringify(req.answers),
					receipt,
					status,
				);
			return { receipt, status };
		});
	}
}
