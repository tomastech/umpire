import { createHash } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { isAsyncFunction, isPromise } from "node:util/types";
import { nextFriday } from "@umpire/contracts/calendar";
import { sha } from "@umpire/contracts/contracts";
import type {
	AssetKind,
	LibraryAsset,
	LibraryEntry,
	LibraryResult,
} from "@umpire/contracts/verification-library";
import {
	checkpoints,
	type GuideAttempt,
	guideAttempt,
	guideInput,
	type WebGuide,
	webGuide,
} from "@umpire/contracts/web-guide";
import {
	type BugRecipe,
	type BugRecord,
	bugRecipe,
	bugRecord,
} from "@umpire/contracts/web-guide-bug";
import { clip, regressionRecord } from "@umpire/contracts/web-guide-history";
import { requiresPublicationReview } from "./publication.ts";
import { fingerprint } from "./store.ts";
import {
	TrackingError,
	trackingDatabase,
	trackingSource,
} from "./tracking-database.ts";
import { humanCreator } from "./tracking-identity.ts";
import { draft, itemId, TrackingStore } from "./tracking-store.ts";

export type {
	AssetKind,
	LibraryAsset,
	LibraryEntry,
	LibraryResult,
} from "@umpire/contracts/verification-library";
export type VerificationLibrary = Awaited<ReturnType<typeof openLibrary>>;
const bugLimit = 32 * 1024 * 1024;
const annotation = "Annotated finding.png";

const schema = `
CREATE TABLE IF NOT EXISTS verification_guides (
	seq INTEGER PRIMARY KEY,
	guide TEXT UNIQUE NOT NULL,
	item TEXT NOT NULL REFERENCES items(id),
	series TEXT NOT NULL,
	fixture TEXT NOT NULL,
	head TEXT NOT NULL,
	prerelease INTEGER NOT NULL CHECK(prerelease IN (0, 1)),
	created TEXT NOT NULL,
	value TEXT NOT NULL,
	UNIQUE(item, guide)
);
CREATE INDEX IF NOT EXISTS verification_versions ON verification_guides(item, series, seq DESC);

CREATE TABLE IF NOT EXISTS verification_blobs (
	digest TEXT PRIMARY KEY NOT NULL,
	data BLOB NOT NULL CHECK(typeof(data) = 'blob' AND length(data) BETWEEN 1 AND 16777216)
);
CREATE TABLE IF NOT EXISTS verification_assets (
	id TEXT PRIMARY KEY NOT NULL,
	item TEXT NOT NULL REFERENCES items(id),
	guide TEXT,
	kind TEXT NOT NULL CHECK(kind IN ('attempt','screenshot','finding','session','regression','evidence')),
	name TEXT NOT NULL,
	digest TEXT NOT NULL REFERENCES verification_blobs(digest),
	size INTEGER NOT NULL,
	created TEXT NOT NULL,
	CHECK(guide IS NOT NULL OR kind = 'screenshot'),
	FOREIGN KEY(item, guide) REFERENCES verification_guides(item, guide)
);
CREATE INDEX IF NOT EXISTS verification_assets_guide ON verification_assets(guide, created);
CREATE INDEX IF NOT EXISTS verification_assets_item ON verification_assets(item, kind, created);
CREATE INDEX IF NOT EXISTS verification_assets_digest ON verification_assets(digest);

CREATE TABLE IF NOT EXISTS verification_bugs (
	finding TEXT PRIMARY KEY NOT NULL,
	source TEXT NOT NULL REFERENCES items(id),
	item TEXT UNIQUE NOT NULL REFERENCES items(id),
	binding TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS verification_bug_records (
	item TEXT PRIMARY KEY NOT NULL REFERENCES verification_bugs(item),
	value TEXT NOT NULL CHECK(length(CAST(value AS BLOB)) BETWEEN 1 AND ${bugLimit}),
	binding TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS verification_results (
	seq INTEGER PRIMARY KEY,
	guide TEXT NOT NULL REFERENCES verification_guides(guide),
	build TEXT NOT NULL,
	outcome TEXT NOT NULL CHECK(outcome IN ('passed','failed','blocked')),
	message TEXT NOT NULL,
	scope TEXT NOT NULL DEFAULT 'suite' CHECK(scope IN ('background','suite')),
	created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS verification_runs ON verification_results(guide, seq DESC);
CREATE TABLE IF NOT EXISTS verification_failures (
	run INTEGER PRIMARY KEY REFERENCES verification_results(seq),
	guide TEXT NOT NULL REFERENCES verification_guides(guide),
	digest TEXT NOT NULL REFERENCES verification_blobs(digest),
	binding TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS verification_failures_digest ON verification_failures(digest);
CREATE TABLE IF NOT EXISTS verification_failed_checks (
	run INTEGER PRIMARY KEY REFERENCES verification_results(seq),
	observation TEXT NOT NULL,
	binding TEXT NOT NULL
);
`;

function transaction<T>(db: DatabaseSync, write: () => T) {
	const nested = db.isTransaction;
	db.exec(nested ? "SAVEPOINT verification" : "BEGIN IMMEDIATE");
	try {
		const value = write();
		if (isPromise(value))
			throw new TrackingError("Library writes must be synchronous.");
		db.exec(nested ? "RELEASE verification" : "COMMIT");
		return value;
	} catch (error) {
		if (db.isTransaction)
			db.exec(
				nested ? "ROLLBACK TO verification; RELEASE verification" : "ROLLBACK",
			);
		throw error;
	}
}

export function planGuide(input: unknown): WebGuide {
	const parsed = guideInput.safeParse(input);
	if (!parsed.success)
		throw new TrackingError(
			"Invalid web guide. Check revision, criteria, unique checkpoint IDs and targets.",
		);
	const plan = parsed.data;
	const covered = new Set(
		plan.journeys.flatMap((j) =>
			j.steps.flatMap((s) => [
				s.automated,
				...s.observations.map((o) => o.human),
			]),
		),
	);
	return {
		...plan,
		guideId: fingerprint(plan),
		manual: [
			...(plan.unmapped ?? []),
			...plan.criteria
				.filter(
					(c) =>
						!covered.has(c.id) &&
						!plan.unmapped?.some((p) => p.criterionId === c.id),
				)
				.map((c) => ({
					criterionId: c.id,
					reason:
						"Proposed manual check. Supply a mapped journey and a unique visible target.",
				})),
		],
		revision: {
			base: plan.base,
			criteriaHash: fingerprint(plan.criteria),
			head: plan.head,
		},
	};
}

function validateGuide(value: unknown): WebGuide {
	const parsed = webGuide.parse(value);
	const { guideId, revision, manual, ...input } = parsed;
	const plan = planGuide(input);
	if (!isDeepStrictEqual(parsed, plan))
		throw new TrackingError("This guide no longer matches its revision.");
	return plan;
}

function series({ repo, role, fixture, environment, journeys }: WebGuide) {
	return fingerprint([
		repo,
		role,
		fixture,
		environment,
		journeys.map(({ id, test }) => [id, test]).sort(),
	]);
}

export function safeText(value: string) {
	if (
		/(?:\/(?:Users|home|private\/(?:tmp|var)|tmp|var\/folders)\/|[a-z]:[\\/]+Users[\\/]+|file:\/\/|~\/)/i.test(
			value,
		)
	)
		throw new TrackingError(
			"Remove private paths before retaining verification data.",
		);
	if (
		/https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\]):\d+\/[a-f0-9]{64}\b/i.test(
			value,
		) ||
		/["'](?:authorization|cookie|set-cookie|storageState)["']\s*:/i.test(value)
	)
		throw new TrackingError(
			"Remove private review links and authentication data.",
		);
	requiresPublicationReview(value);
}

function checkAsset(
	guide: WebGuide | undefined,
	kind: AssetKind,
	name: string,
	data: Buffer,
) {
	if (
		!name.trim() ||
		name.length > 255 ||
		/[\p{Cc}\\/]/u.test(name) ||
		name === "." ||
		name === ".."
	)
		throw new TrackingError("Use a short asset name without a path.");
	safeText(name);
	if (kind === "screenshot") {
		if (
			!data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
			!data.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) &&
			!(
				data.toString("ascii", 0, 4) === "RIFF" &&
				data.toString("ascii", 8, 12) === "WEBP"
			)
		)
			throw new TrackingError("Use a PNG, JPEG or WebP screenshot.");
		return;
	}
	const text = new TextDecoder("utf-8", { fatal: true }).decode(data);
	if (kind === "attempt") {
		const raw = JSON.parse(text);
		const attempt = guideAttempt.parse(raw);
		const journey = guide?.journeys.find((j) => j.id === attempt.journeyId);
		const observations = new Set(
			journey?.steps.flatMap((s) => s.observations.map((o) => o.id)),
		);
		if (
			attempt.guideId !== guide?.guideId ||
			journey?.test !== attempt.test ||
			attempt.frames.some((f) => !observations.delete(f.observationId)) ||
			(raw.rrweb !== undefined && !attempt.rrweb)
		)
			throw new TrackingError("The attempt does not match this guide.");
		safeText(JSON.stringify({ ...attempt, frames: undefined }));
		return attempt;
	} else {
		if (kind === "session") {
			const session = clip.parse(JSON.parse(text));
			const journey = guide?.journeys.find((j) => j.id === session.journeyId);
			const observations = new Set(
				journey?.steps.flatMap((s) => s.observations.map((o) => o.id)),
			);
			if (
				!session.complete ||
				session.marks.some((m) => !observations.has(m.observationId))
			)
				throw new TrackingError("The session does not match this guide.");
		}
		if (kind === "finding") {
			const { input } = regressionRecord.parse(JSON.parse(text));
			if (
				!guide?.journeys.some((j) =>
					j.steps.some((s) =>
						s.observations.some((o) => o.id === input.observationId),
					),
				)
			)
				throw new TrackingError("The finding does not match this guide.");
		}
		safeText(text);
	}
}

function asset(row: Record<string, unknown>): LibraryAsset {
	return {
		bytes: Number(row.size),
		id: String(row.id),
		kind: row.kind as AssetKind,
		name: String(row.name),
		recordedAt: String(row.assetCreated),
	};
}

function run(row: Record<string, unknown>): LibraryResult {
	return {
		build: String(row.build),
		id: Number(row.runId),
		message: String(row.message),
		outcome: row.outcome as LibraryResult["outcome"],
		recordedAt: String(row.runCreated),
		...(row.replay ? { replay: true } : {}),
		scope: row.scope === "background" ? "background" : "suite",
	};
}

const digest = (data: Uint8Array) =>
	createHash("sha256").update(data).digest("hex");
const now = () => new Date().toISOString();

export async function readLibrary(root: string) {
	const { primary } = await trackingSource(root);
	const db = await trackingDatabase(primary, "read");
	if (!db) return;
	try {
		if (
			db
				.prepare(
					"SELECT 1 FROM sqlite_schema WHERE type='table' AND name='verification_guides'",
				)
				.get()
		)
			return library(db);
	} catch (e) {
		db.close();
		throw e;
	}
	db.close();
}
export async function openLibrary(root: string) {
	const source = await trackingSource(root);
	const db = await trackingDatabase(source.primary, "create");
	if (!db) throw new TrackingError("Could not open the project tracker.");
	try {
		db.exec(
			"PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON; PRAGMA temp_store=MEMORY",
		);
		transaction(db, () => {
			db.exec(schema);
			if (
				!db
					.prepare(
						"SELECT 1 FROM pragma_table_info('verification_results') WHERE name='scope'",
					)
					.get()
			)
				db.exec(
					"ALTER TABLE verification_results ADD COLUMN scope TEXT NOT NULL DEFAULT 'suite' CHECK(scope IN ('background','suite'))",
				);
		});
		return library(db, source);
	} catch (error) {
		db.close();
		throw error;
	}
}

function library(
	db: DatabaseSync,
	project?: Awaited<ReturnType<typeof trackingSource>>,
) {
	const bugTables = new Set(
		db
			.prepare(
				"SELECT name FROM sqlite_schema WHERE type='table' AND name IN ('verification_bugs','verification_bug_records')",
			)
			.all()
			.map((row) => row.name),
	);
	const failedChecks = db
		.prepare(
			"SELECT 1 FROM sqlite_schema WHERE type='table' AND name='verification_failed_checks'",
		)
		.get();
	const failures = db
		.prepare(
			"SELECT 1 FROM sqlite_schema WHERE type='table' AND name='verification_failures'",
		)
		.get();
	const scoped = db
		.prepare(
			"SELECT 1 FROM pragma_table_info('verification_results') WHERE name='scope'",
		)
		.get();
	const resultFields = `r.seq AS runId,r.build,r.outcome,r.message,r.created AS runCreated,
		${scoped ? "r.scope" : "'suite' AS scope"},
		${failures ? "EXISTS (SELECT 1 FROM verification_failures WHERE run=r.seq)" : "0"} AS replay`;

	function requireTask(task: string) {
		if (
			!db
				.prepare(
					"SELECT 1 FROM items WHERE id = ? AND json_extract(value, '$.kind') = 'issue'",
				)
				.get(task)
		)
			throw new TrackingError("Select an existing local task.");
	}
	function register(task: string, input: WebGuide, prerelease: boolean) {
		const plan = validateGuide(input);
		const value = JSON.stringify(plan);
		if (Buffer.byteLength(value) > 1024 * 1024)
			throw new TrackingError("Split guides larger than 1 MiB.");
		safeText(value);
		transaction(db, () => {
			requireTask(task);
			const previous = db
				.prepare("SELECT item,value FROM verification_guides WHERE guide=?")
				.get(plan.guideId);
			if (previous) {
				if (previous.item !== task)
					throw new TrackingError("The guide already belongs to another task.");
				if (previous.value !== value)
					throw new TrackingError("Guide integrity check failed.");
				return;
			}
			db.prepare(`INSERT INTO verification_guides(guide,item,series,fixture,head,prerelease,created,value)
				VALUES(?,?,?,?,?,?,?,?)`).run(
				plan.guideId,
				task,
				series(plan),
				plan.fixture,
				plan.head,
				Number(prerelease),
				now(),
				value,
			);
			TrackingStore.replaceGuide(db, task, series(plan), plan.guideId);
		});
	}

	function load(guideId: string) {
		const row = db
			.prepare("SELECT seq,item,value FROM verification_guides WHERE guide=?")
			.get(guideId);
		if (!row) throw new TrackingError("Unknown verification guide.");
		const guide = validateGuide(JSON.parse(String(row.value)));
		if (guide.guideId !== guideId)
			throw new TrackingError("Guide integrity check failed.");
		return { guide, seq: Number(row.seq), task: String(row.item) };
	}

	function checkedFailure(guideId: string, sourceId: string, data: Buffer) {
		const source = load(sourceId);
		if (guideId !== sourceId) {
			const current = load(guideId);
			if (
				source.task !== current.task ||
				source.seq > current.seq ||
				series(source.guide) !== series(current.guide)
			)
				throw new TrackingError(
					"The failed run belongs to a different verification.",
				);
		}
		const attempt = checkAsset(source.guide, "attempt", "Failed run", data);
		if (
			attempt?.status !== "failed" ||
			attempt.frames.filter((frame) => frame.outcome === "fail").length !== 1
		)
			throw new TrackingError(
				"Expected a failed attempt with one failed checkpoint.",
			);
		return { attempt, guide: source.guide };
	}

	function saveBlob(hash: string, data: Buffer) {
		const { changes } = db
			.prepare(
				"INSERT INTO verification_blobs(digest,data) VALUES(?,?) ON CONFLICT(digest) DO NOTHING",
			)
			.run(hash, data);
		if (
			!changes &&
			!db
				.prepare("SELECT 1 FROM verification_blobs WHERE digest=? AND data=?")
				.get(hash, data)
		)
			throw new TrackingError("Asset integrity check failed.");
	}

	function save(
		task: string,
		guide: WebGuide | undefined,
		kind: AssetKind,
		name: string,
		bytes: Uint8Array,
	) {
		if (!bytes.byteLength || bytes.byteLength > 16 * 1024 * 1024)
			throw new TrackingError("Use a nonempty asset no larger than 16 MiB.");
		const data = Buffer.from(bytes);
		checkAsset(guide, kind, name, data);
		const hash = digest(data);
		const guideId = guide?.guideId ?? null;
		const id = fingerprint([task, guideId, kind, name, hash]);
		return transaction(db, () => {
			requireTask(task);
			saveBlob(hash, data);
			db.prepare(`INSERT INTO verification_assets(id,item,guide,kind,name,digest,size,created)
				VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`).run(
				id,
				task,
				guideId,
				kind,
				name,
				hash,
				data.length,
				now(),
			);
			return id;
		});
	}

	function read(id: string, owner: string, image: boolean) {
		const row = db
			.prepare(`SELECT a.item,a.guide,a.kind,a.name,a.digest,a.size,b.data FROM verification_assets a
			JOIN verification_blobs b ON b.digest=a.digest
			WHERE a.id=? AND ${image ? "a.item=? AND a.guide IS NULL AND a.kind='screenshot'" : "a.guide=?"}`)
			.get(id, owner);
		if (!row) throw new TrackingError("Unknown verification asset.");
		const data = row.data;
		if (
			!(data instanceof Uint8Array) ||
			data.byteLength !== row.size ||
			digest(data) !== row.digest ||
			fingerprint([row.item, row.guide, row.kind, row.name, row.digest]) !== id
		)
			throw new TrackingError("Asset integrity check failed.");
		return data;
	}

	function legacyBug(
		task: string,
		source: string,
		finding: string,
		binding: string,
	): BugRecord | undefined {
		const row = db
			.prepare(`SELECT json_extract(i.value,'$.title') AS title,
			json_extract(i.value,'$.body') AS body,a.id,a.digest
			FROM items i JOIN verification_assets a ON a.item=i.id
			WHERE i.id=? AND a.guide IS NULL AND a.kind='screenshot' AND a.name=?
			ORDER BY a.rowid LIMIT 1`)
			.get(task, annotation);
		if (!row || typeof row.body !== "string") return;
		const [position, size, context, build, detail, origin, identity] = row.body
			.split("\n\n")
			.slice(-7);
		const refs =
			/^Guide ([a-f0-9]{64}) · Check ([\w.-]+) · Finding ([\da-f-]+)$/i.exec(
				identity,
			);
		const from =
			/^Source U-([A-F0-9]{8}) · (Exploration|Guided review) · \S+$/.exec(
				origin,
			);
		const box = /^Position (\d+), (\d+) · (\d+) × (\d+) px$/.exec(position);
		if (
			!refs ||
			refs[3].toLowerCase() !== finding ||
			!from ||
			from[1] !== source.slice(0, 8).toUpperCase() ||
			!box
		)
			return;
		const separate = detail.startsWith("Separate finding · ");
		if (binding !== fingerprint([row.title, row.body, separate, row.digest]))
			return;
		const [, guideId, check] = refs;
		if (
			!db
				.prepare("SELECT 1 FROM verification_guides WHERE item=? AND guide=?")
				.get(source, guideId)
		)
			return;
		const { guide } = load(guideId);
		const point = checkpoints(guide).find(
			({ observation }) => observation.id === check,
		);
		if (
			!point ||
			build !== `Build ${guide.head}` ||
			context !== `${guide.repo} · ${guide.role} · ${guide.fixture}` ||
			detail !==
				`${separate ? "Separate finding" : "Related check"} · ${point.journey.test} · ${point.observation.question}`
		)
			return;
		const png = Buffer.from(read(String(row.id), task, true));
		if (png.length < 24) return;
		const width = png.readUInt32BE(16),
			height = png.readUInt32BE(20);
		if (!size.endsWith(` · ${width} × ${height} · ${guide.environment}`))
			return;
		const [, x, y, w, h] = box.map(Number);
		const recipe = bugRecipe.safeParse({
			atResult: true,
			build: guide.head,
			check,
			exploring: from[2] === "Exploration",
			guideId,
			height,
			pin: {
				label: "Saved finding",
				rect: {
					height: Math.min(height - y, Math.max(h, 1)),
					width: Math.min(width - x, Math.max(w, 1)),
					x,
					y,
				},
				role: "element",
			},
			separate,
			width,
		});
		if (recipe.success) return { recipe: recipe.data };
	}

	function checkedBug(source: string, raw: BugRecord) {
		const record = bugRecord.parse(raw);
		const { recipe, original, fix } = record;
		const { guide, task } = load(recipe.guideId);
		const journey = checkpoints(guide).find(
			({ observation }) => observation.id === recipe.check,
		)?.journey;
		if (task !== source || !journey)
			throw new TrackingError(
				"This finding does not match the source task and check.",
			);
		if (
			original &&
			(original.result.build !== recipe.build ||
				original.result.status === "protected")
		)
			throw new TrackingError(
				"Reproduce the issue on the recorded build first.",
			);
		if (fix) {
			const proof = original?.result;
			if (
				!original ||
				!proof ||
				proof.status !== "reproduced" ||
				proof.trials < 2 ||
				proof.failures !== proof.trials ||
				!proof.source ||
				!fix.input.build ||
				fix.input.build === recipe.build ||
				JSON.stringify({ ...fix.input, build: undefined }) !==
					JSON.stringify({ ...original.input, build: undefined }) ||
				(fix.result.source !== proof.source &&
					!(fix.result.status === "manual" && !fix.result.source)) ||
				(fix.result.status === "protected" &&
					(fix.result.trials < 2 || fix.result.failures))
			)
				throw new TrackingError(
					"Run the same reproduced test on a distinct fix build.",
				);
		}
		const observations = new Set(
			journey.steps.flatMap((s) => s.observations.map((o) => o.id)),
		);
		let bytes = 0;
		for (const run of [original, fix]) {
			if (!run) continue;
			const { attempt, input, result } = run;
			for (const frame of attempt?.frames ?? []) bytes += frame.image.length;
			if (bytes > bugLimit)
				throw new TrackingError(
					"Keep Inspect replay data within 32 MiB per task.",
				);
			if (
				!observations.has(input.observationId) ||
				result.build !== (input.build ?? recipe.build) ||
				(attempt &&
					(attempt.guideId !== recipe.guideId ||
						attempt.journeyId !== journey.id ||
						attempt.test !== journey.test ||
						attempt.frames.some(
							(frame) => !observations.has(frame.observationId),
						) ||
						attempt.frames.at(-1)?.observationId !== input.observationId))
			)
				throw new TrackingError(
					"This run does not match the recorded verification.",
				);
		}
		if (
			raw.original?.attempt?.rrweb !== undefined ||
			raw.fix?.attempt?.rrweb !== undefined
		)
			throw new TrackingError(
				"Keep session recordings out of Inspect replays.",
			);
		safeText(
			JSON.stringify(record, (key, value) =>
				key === "image" ? undefined : value,
			),
		);
		return record;
	}

	function bug(task: string) {
		if (!bugTables.has("verification_bugs")) return;
		const link = db
			.prepare(
				"SELECT source,finding,binding FROM verification_bugs WHERE item=?",
			)
			.get(task);
		if (!link) return;
		const source = String(link.source);
		const row =
			bugTables.has("verification_bug_records") &&
			db
				.prepare(
					`SELECT CASE WHEN length(CAST(value AS BLOB)) <= ${bugLimit} THEN value END AS value,binding
						FROM verification_bug_records WHERE item=?`,
				)
				.get(task);
		if (!row) {
			const record = legacyBug(
				task,
				source,
				String(link.finding),
				String(link.binding),
			);
			if (record) return { record, source };
			return;
		}
		if (
			typeof row.value !== "string" ||
			fingerprint([task, source, row.value]) !== row.binding
		)
			throw new TrackingError("Inspect replay integrity check failed.");
		return { record: checkedBug(source, JSON.parse(row.value)), source };
	}

	function storeBug(task: string, source: string, next: BugRecord) {
		const value = JSON.stringify(checkedBug(source, next));
		if (Buffer.byteLength(value) > bugLimit)
			throw new TrackingError(
				"Keep Inspect replay data within 32 MiB per task.",
			);
		db.prepare(`INSERT INTO verification_bug_records(item,value,binding) VALUES(?,?,?)
			ON CONFLICT(item) DO UPDATE SET value=excluded.value,binding=excluded.binding`).run(
			task,
			value,
			fingerprint([task, source, value]),
		);
	}

	function list(task?: string): LibraryEntry[] {
		const rows = db
			.prepare(`SELECT g.guide,g.item,g.fixture,g.head,g.prerelease,g.created,
			json_extract(i.value,'$.title') AS title,
			NOT EXISTS (SELECT 1 FROM verification_guides n WHERE n.item=g.item AND n.series=g.series AND n.seq>g.seq) AS latest,
			a.id,a.kind,a.name,a.size,a.created AS assetCreated,
			${resultFields}
			FROM verification_guides g JOIN items i ON i.id=g.item
			LEFT JOIN verification_assets a ON a.guide=g.guide
			LEFT JOIN verification_results r ON r.seq=(
				SELECT seq FROM verification_results WHERE guide=g.guide ORDER BY ${scoped ? "scope DESC," : ""}seq DESC LIMIT 1
			) WHERE (? IS NULL OR g.item=?) ORDER BY g.seq DESC,a.created,a.rowid`)
			.all(task ?? null, task ?? null);
		const entries: LibraryEntry[] = [];
		for (const row of rows) {
			let entry = entries.at(-1);
			if (!entry || entry.guideId !== row.guide) {
				entry = {
					assets: [],
					fixture: String(row.fixture),
					guideId: String(row.guide),
					head: String(row.head),
					latest: Boolean(row.latest),
					prerelease: Boolean(row.prerelease),
					recordedAt: String(row.created),
					task: String(row.item),
					title: String(row.title),
					...(row.outcome ? { result: run(row) } : {}),
				};
				entries.push(entry);
			}
			if (row.id) entry.assets.push(asset(row));
		}
		return entries;
	}

	return {
		atomic<T>(write: () => T extends PromiseLike<unknown> ? never : T) {
			if (isAsyncFunction(write))
				throw new TrackingError("Library writes must be synchronous.");
			return transaction(db, write);
		},
		bug(task: string) {
			return bug(task)?.record;
		},
		close() {
			db.close();
		},
		async createRegressionTask(input: {
			id: string;
			source: string;
			title: string;
			body: string;
			screenshot: Uint8Array;
			separate: boolean;
			recipe?: BugRecipe;
		}) {
			if (!project) throw new TrackingError("Open a writable task library.");
			const finding = itemId.parse(input.id).toLowerCase();
			const source = itemId.parse(input.source);
			const title = draft.shape.title.parse(input.title);
			const body = draft.shape.body.parse(input.body);
			const { separate, screenshot } = input;
			if (!body.trim() || typeof separate !== "boolean")
				throw new TrackingError(
					"Describe this finding and choose its relation to the check.",
				);
			if (
				!(screenshot instanceof Uint8Array) ||
				screenshot.byteLength > 16 * 1024 * 1024 ||
				!Buffer.from(screenshot.subarray(0, 16)).equals(
					Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"),
				) ||
				!Buffer.from(screenshot.subarray(-12)).equals(
					Buffer.from("0000000049454e44ae426082", "hex"),
				)
			)
				throw new TrackingError(
					"Use the annotated PNG screenshot from Inspect.",
				);
			safeText(title);
			safeText(body);
			const recipe =
				input.recipe === undefined ? undefined : bugRecipe.parse(input.recipe);
			if (recipe) {
				const png = Buffer.from(screenshot.subarray(0, 24));
				if (
					recipe.separate !== separate ||
					png.readUInt32BE(16) !== recipe.width ||
					png.readUInt32BE(20) !== recipe.height
				)
					throw new TrackingError(
						"The replay must match the annotated finding.",
					);
			}
			const owner = await humanCreator(project.primary, project.git);
			const binding = fingerprint([
				title,
				body,
				separate,
				digest(screenshot),
				...(recipe ? [recipe] : []),
			]);
			const id = transaction(db, () => {
				requireTask(source);
				const existing = db
					.prepare(
						"SELECT source,item,binding FROM verification_bugs WHERE finding=?",
					)
					.get(finding);
				if (existing) {
					if (existing.source !== source || existing.binding !== binding)
						throw new TrackingError(
							"This finding already has a different regression task.",
						);
					return String(existing.item);
				}
				const issue = TrackingStore.createLocalInTransaction(
					db,
					"issue",
					{
						body,
						planning: {
							dueDate: nextFriday(),
							owner: owner.name,
							type: "bug",
							...(!separate && { parent: source }),
						},
						title,
					},
					{ creator: owner.name, creatorEmail: owner.email },
				);
				save(issue.id, undefined, "screenshot", annotation, screenshot);
				db.prepare(
					"INSERT INTO verification_bugs(finding,source,item,binding) VALUES(?,?,?,?)",
				).run(finding, source, issue.id, binding);
				if (recipe) storeBug(issue.id, source, { recipe });
				return issue.id;
			});
			return { id, key: `U-${id.slice(0, 8).toUpperCase()}` };
		},
		deleteAsset(guideId: string, id: string) {
			return transaction(db, () => {
				const row = db
					.prepare(
						"DELETE FROM verification_assets WHERE guide=? AND id=? AND kind IN ('session','finding') RETURNING digest",
					)
					.get(guideId, id);
				if (!row) return false;
				db.prepare(
					`DELETE FROM verification_blobs WHERE digest=?
					AND NOT EXISTS (SELECT 1 FROM verification_assets WHERE digest=?)
					AND NOT EXISTS (SELECT 1 FROM verification_failures WHERE digest=?)`,
				).run(row.digest, row.digest, row.digest);
				return true;
			});
		},
		failedCheck(guideId: string, resultId: number) {
			if (!failedChecks || !scoped || !Number.isSafeInteger(resultId)) return;
			const row = db
				.prepare(`SELECT ${resultFields},f.observation,f.binding
					FROM verification_results r
					JOIN verification_failed_checks f ON f.run=r.seq
					WHERE r.guide=? AND r.seq=? AND r.scope='suite' AND r.outcome='failed'`)
				.get(guideId, resultId);
			if (
				!row ||
				row.replay ||
				typeof row.observation !== "string" ||
				fingerprint([resultId, guideId, row.build, row.observation]) !==
					row.binding
			)
				return;
			return { observationId: row.observation, result: run(row) };
		},
		failure(guideId: string, resultId: number) {
			const row =
				failures &&
				Number.isSafeInteger(resultId) &&
				db
					.prepare(`SELECT ${resultFields},f.guide,f.digest,f.binding,b.data
					FROM verification_results r
					JOIN verification_failures f ON f.run=r.seq
					JOIN verification_blobs b ON b.digest=f.digest
					WHERE r.guide=? AND r.seq=? AND r.scope='suite' AND r.outcome='failed'`)
					.get(guideId, resultId);
			if (!row) throw new TrackingError("No failure replay for this run.");
			if (
				!(row.data instanceof Uint8Array) ||
				digest(row.data) !== row.digest ||
				fingerprint([resultId, guideId, row.build, row.digest]) !== row.binding
			)
				throw new TrackingError("Failure replay integrity check failed.");
			return {
				...checkedFailure(guideId, String(row.guide), Buffer.from(row.data)),
				result: run(row),
			};
		},
		findings(guideId: string) {
			return db
				.prepare(`SELECT a.guide, a.id FROM verification_guides current
			JOIN verification_guides version ON version.item=current.item AND version.series=current.series AND version.seq<=current.seq
			JOIN verification_assets a ON a.guide=version.guide AND a.kind='finding'
			WHERE current.guide=? ORDER BY version.seq DESC,a.rowid DESC`)
				.all(guideId)
				.map((row) => ({ guideId: String(row.guide), id: String(row.id) }));
		},
		get(guideId: string, id: string) {
			return read(id, guideId, false);
		},
		guide(guideId: string) {
			return load(guideId).guide;
		},
		image(task: string, id: string) {
			return read(id, task, true);
		},
		list,
		put(guideId: string, kind: AssetKind, name: string, bytes: Uint8Array) {
			const { task, guide } = load(guideId);
			return save(task, guide, kind, name, bytes);
		},
		register,
		result(
			guideId: string,
			build: string,
			outcome: LibraryResult["outcome"],
			message: string,
			scope: LibraryResult["scope"] = "suite",
			attempt?: GuideAttempt,
			failedObservationId?: string,
		): LibraryResult {
			sha.parse(build);
			if (message.length > 4000)
				throw new TrackingError("Use a shorter result summary.");
			safeText(message);
			return transaction(db, () => {
				const recordedAt = now();
				const { lastInsertRowid } = db
					.prepare(
						"INSERT INTO verification_results(guide,build,outcome,message,created,scope) VALUES(?,?,?,?,?,?)",
					)
					.run(guideId, build, outcome, message, recordedAt, scope);
				const id = Number(lastInsertRowid);
				const result: LibraryResult = {
					build,
					id,
					message,
					outcome,
					recordedAt,
					scope,
				};
				if (failedObservationId !== undefined) {
					if (
						attempt !== undefined ||
						scope !== "suite" ||
						outcome !== "failed" ||
						!checkpoints(load(guideId).guide).some(
							({ observation }) => observation.id === failedObservationId,
						)
					)
						throw new TrackingError(
							"Select a failed checkpoint from this guide.",
						);
					db.prepare(
						"INSERT INTO verification_failed_checks(run,observation,binding) VALUES(?,?,?)",
					).run(
						id,
						failedObservationId,
						fingerprint([id, guideId, build, failedObservationId]),
					);
				} else if (attempt !== undefined) {
					if (scope !== "suite" || outcome !== "failed")
						throw new TrackingError(
							"Only failed suite runs can retain a replay.",
						);
					const data = Buffer.from(JSON.stringify(attempt));
					if (data.length > 16 * 1024 * 1024)
						throw new TrackingError("Use a replay no larger than 16 MiB.");
					checkedFailure(guideId, attempt.guideId, data);
					const hash = digest(data);
					saveBlob(hash, data);
					db.prepare(
						"INSERT INTO verification_failures(run,guide,digest,binding) VALUES(?,?,?,?)",
					).run(
						id,
						attempt.guideId,
						hash,
						fingerprint([id, guideId, build, hash]),
					);
					result.replay = true;
				}
				return result;
			});
		},
		results(guideId: string) {
			return db
				.prepare(
					`SELECT ${resultFields} FROM verification_results r WHERE r.guide=? ORDER BY r.seq DESC`,
				)
				.all(guideId)
				.map(run);
		},
		saveBugRun(task: string, previous: BugRecord, next: BugRecord) {
			if (!project) throw new TrackingError("Open a writable task library.");
			transaction(db, () => {
				const current = bug(task);
				if (!current || !isDeepStrictEqual(previous, current.record))
					throw new TrackingError(
						"This regression changed. Reload the task and try again.",
					);
				if (!isDeepStrictEqual(next.recipe, current.record.recipe))
					throw new TrackingError(
						"The original Inspect recipe cannot be changed.",
					);
				storeBug(task, current.source, next);
			});
		},
		screenshot(task: string, name: string, bytes: Uint8Array) {
			return save(task, undefined, "screenshot", name, bytes);
		},
		screenshots(task: string) {
			return db
				.prepare(
					"SELECT id,kind,name,size,created AS assetCreated FROM verification_assets WHERE item=? AND guide IS NULL AND kind='screenshot' ORDER BY created,rowid",
				)
				.all(task)
				.map(asset);
		},
		task(guideId: string) {
			const row = db
				.prepare("SELECT item FROM verification_guides WHERE guide=?")
				.get(guideId);
			return row && String(row.item);
		},
	};
}
