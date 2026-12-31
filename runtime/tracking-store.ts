import { createHash, randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import type { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { sha } from "@umpire/contracts/contracts";
import {
	archiveEntry,
	type archiveFilters,
	archivePageSize,
	type FormalResult,
	formalResult,
} from "@umpire/contracts/dashboard-model";
import {
	moveDestination,
	planningSchema,
	workloadStage,
} from "@umpire/contracts/tracking-plan";
import {
	type ActionList,
	type ActionRecord,
	actionRecord,
	isPending,
} from "@umpire/contracts/widgets";
import { z } from "zod";
import { completedChecks } from "./check-decisions.ts";
import {
	TrackingError,
	trackingDatabase,
	trackingSource,
} from "./tracking-database.ts";

export { TrackingError, trackingSource };

export const itemId = z.uuid();
export const itemKind = z.enum(["issue", "milestone", "pull_request"]);
const branch = z
	.string()
	.trim()
	.min(1)
	.max(255)
	.regex(/^[^\s\p{Cc}]+$/u);
export const pullRequest = z.strictObject({
	base: branch,
	draft: z.boolean().optional(),
	head: branch,
	merged: z.boolean().optional(),
});
export const sessionReference = z
	.string()
	.regex(/^(codex|claude|agent):[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/);
const localContext = z.strictObject({
	assigneeIdentity: z.string().min(1).max(330).nullable().optional(),
	creator: z.string().trim().min(1).max(160).optional(),
	creatorEmail: z.string().trim().min(1).max(320).optional(),
	sessions: z.array(sessionReference).optional(),
});
export const draft = z.strictObject({
	body: z
		.string()
		.max(24_000)
		.transform((value) => value.replace(/\r\n?/g, "\n")),
	milestone: itemId.nullable(),
	planning: planningSchema.optional(),
	pullRequest: pullRequest.optional(),
	state: z.enum(["open", "closed"]),
	title: z.string().trim().min(1).max(160),
});
const item = draft.extend({ id: itemId, kind: itemKind });
export type Item = z.infer<typeof item>;
const storedItem = item.extend({ local: localContext.optional() });
type StoredItem = z.infer<typeof storedItem> & { revision: number };
type LocalContext = z.infer<typeof localContext>;
export type TrackingActor = { name: string; email?: string };
type DeliveryCheckout = {
	run: string;
	branch: string;
	repo: string;
	targetBranch: string;
	clean: boolean;
	head: string;
};
const activityEntry = z.object({
	action: z.string().min(1).max(100),
	at: z.iso.datetime(),
});
export type Draft = z.infer<typeof draft>;
export const snapshot = draft
	.omit({ planning: true, pullRequest: true })
	.extend({
		assignees: z.array(z.string()).max(20).optional(),
		body: z.string().max(64_000),
		draft: z.boolean().optional(),
		dueDate: z.iso.date().nullable().optional(),
		github: z
			.strictObject({
				itemId: z.number().int().positive(),
				repositoryId: z.number().int().positive(),
			})
			.optional(),
		labels: z.array(z.string()).max(100).optional(),
		merged: z.boolean().optional(),
		mergedHead: sha.optional(),
		milestone: z.string().nullable(),
		providerStatus: z.string().min(1).max(160).nullable().optional(),
		providerType: z.string().min(1).max(160).optional(),
	});
export type Snapshot = z.infer<typeof snapshot>;
const binding = z.strictObject({
	defaultAssignee: z.string().min(1).max(160).optional(),
	external: z.boolean().optional(),
	key: z.string().nullable(),
	pending: z.boolean(),
	review: z
		.strictObject({
			fields: z.array(z.string().max(100)).max(32),
			kind: z.enum(["conflict", "flagged"]),
			remote: snapshot,
			revision: z.number().int().nonnegative(),
			token: z.uuid(),
		})
		.optional(),
	revision: z.number().int().nonnegative().optional(),
	snapshot,
});
type Binding = z.infer<typeof binding>;
const providerFields = snapshot.pick({
	mergedHead: true,
	providerStatus: true,
	providerType: true,
});
const providerMetadata = z.object({
	github: snapshot.shape.github,
	review: providerFields.optional(),
	snapshot: providerFields,
});
const digestBinding = (value: string) =>
	createHash("sha256").update(value).digest("hex");

function read<T>(schema: z.ZodType<T>, row: Record<string, unknown>): T {
	return schema.parse(JSON.parse(String(row.value)));
}

function actorIdentity(actor: TrackingActor) {
	return actor.email
		? `git:${actor.email.toLowerCase()}`
		: `local:${actor.name}`;
}

function assigneeIdentity(item: z.infer<typeof storedItem>) {
	const owner = item.planning?.owner;
	const local = item.local;
	return local?.assigneeIdentity === undefined &&
		owner &&
		owner === local?.creator
		? actorIdentity({ email: local.creatorEmail, name: owner })
		: local?.assigneeIdentity;
}

function access(item: z.infer<typeof storedItem>, actor: TrackingActor) {
	const owner = item.planning?.owner;
	const canEdit = Boolean(
		owner && assigneeIdentity(item) === actorIdentity(actor),
	);
	return { canClaim: !owner || canEdit, canEdit };
}

function requireActor(item: StoredItem, actor: TrackingActor, claim = false) {
	if (
		item.kind !== "milestone" &&
		!access(item, actor)[claim ? "canClaim" : "canEdit"]
	)
		throw new TrackingError(
			"Claim this task as its operator before changing it.",
		);
}

export class TrackingStore {
	private constructor(private db: DatabaseSync) {}
	static async open(root: string) {
		const { primary } = await trackingSource(root);
		const db = await trackingDatabase(primary, "create");
		if (!db) throw new TrackingError("Could not open local tracking database.");
		return new TrackingStore(db);
	}
	static async openReadOnly(primary: string) {
		const db = await trackingDatabase(primary, "read");
		return db ? new TrackingStore(db) : null;
	}
	static async openExisting(primary: string) {
		const db = await trackingDatabase(primary, "edit");
		return db ? new TrackingStore(db) : null;
	}

	close() {
		this.db.close();
	}

	private transaction<T>(operation: () => T) {
		this.db.exec("BEGIN IMMEDIATE");
		try {
			const result = operation();
			this.db.exec("COMMIT");
			return result;
		} catch (error) {
			this.db.exec("ROLLBACK");
			throw error;
		}
	}

	private hasTable(name: string) {
		return !!this.db
			.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = ?")
			.get(name);
	}

	actions(): ActionList {
		if (!this.hasTable("user_actions")) return { actions: [], recent: [] };
		const list = (pending: number, limit: number) =>
			this.db
				.prepare(
					"SELECT value FROM user_actions WHERE pending=? ORDER BY updated DESC, rowid DESC LIMIT ?",
				)
				.all(pending, limit)
				.map((row) => actionRecord.parse(JSON.parse(String(row.value))));
		return { actions: list(1, 100), recent: list(0, 10) };
	}

	userAction(id: string) {
		const row = this.db
			.prepare("SELECT value FROM user_actions WHERE id=?")
			.get(id);
		if (!row) throw new TrackingError("Refresh the request.");
		return actionRecord.parse(JSON.parse(String(row.value)));
	}

	verifyActions(task: string, guide: string) {
		if (!this.hasTable("user_actions")) return [];
		return this.db
			.prepare(`SELECT value FROM user_actions WHERE json_extract(value,'$.request.component')='VerifyStep'
			AND json_extract(value,'$.request.data.taskId')=? AND json_extract(value,'$.request.data.guideId')=?`)
			.all(task, guide)
			.map((row) => actionRecord.parse(JSON.parse(String(row.value))));
	}

	static replaceGuide(
		db: DatabaseSync,
		task: string,
		series: string,
		guide: string,
	) {
		const store = new TrackingStore(db);
		if (!store.hasTable("user_actions")) return;
		const rows = db
			.prepare(`SELECT a.value FROM user_actions a JOIN verification_guides g
			ON g.guide=json_extract(a.value,'$.request.data.guideId')
			WHERE g.item=? AND g.series=? AND g.guide<>? AND json_extract(a.value,'$.status')<>'superseded'`)
			.all(task, series, guide);
		for (const row of rows) {
			const action = actionRecord.parse(JSON.parse(String(row.value)));
			store.updateAction(action, "superseded", action.answer);
		}
	}

	requestAction(
		input: Pick<ActionRecord, "request" | "repo" | "head" | "question">,
	) {
		return this.transaction(() => {
			this.db.exec(
				"CREATE TABLE IF NOT EXISTS user_actions(id TEXT PRIMARY KEY, identity TEXT UNIQUE NOT NULL, revision INTEGER NOT NULL, pending INTEGER NOT NULL, updated TEXT NOT NULL, value TEXT NOT NULL)",
			);
			const now = new Date().toISOString();
			const action = actionRecord.parse({
				...input,
				createdAt: now,
				id: randomUUID(),
				revision: 1,
				status: "pending",
				updatedAt: now,
			});
			const { request } = action;
			if (
				request.component === "VerifyStep" &&
				!this.db
					.prepare(`SELECT 1 FROM verification_guides g WHERE g.item=? AND g.guide=?
				AND NOT EXISTS (SELECT 1 FROM verification_guides newer WHERE newer.item=g.item AND newer.series=g.series AND newer.seq>g.seq)`)
					.get(request.data.taskId, request.data.guideId)
			)
				throw new TrackingError("Choose the latest guide for this task.");
			const identity =
				request.component === "DeploymentReview"
					? [request.data.runId, request.data.attempt, request.data.environment]
					: request;
			const key = createHash("sha256")
				.update(JSON.stringify([identity, action.repo, action.head]))
				.digest("hex");
			const previous = this.db
				.prepare("SELECT id FROM user_actions WHERE identity=?")
				.get(key);
			if (previous) return this.userAction(String(previous.id));
			if (
				action.request.data.taskId &&
				this.get(action.request.data.taskId).kind !== "issue"
			)
				throw new TrackingError("Choose a local task.");
			if (this.actions().actions.length >= 100)
				throw new TrackingError("Resolve an open request first.");
			this.db
				.prepare("INSERT INTO user_actions VALUES (?,?,1,1,?,?)")
				.run(action.id, key, now, JSON.stringify(action));
			return action;
		});
	}

	updateAction(
		action: ActionRecord,
		status: ActionRecord["status"],
		answer?: string,
	) {
		const next = actionRecord.parse({
			...action,
			answer,
			revision: action.revision + 1,
			status,
			updatedAt: new Date().toISOString(),
		});
		const result = this.db
			.prepare(
				"UPDATE user_actions SET identity=CASE WHEN ? THEN id ELSE identity END,revision=?,pending=?,updated=?,value=? WHERE id=? AND revision=?",
			)
			.run(
				Number(
					!isPending(next) &&
						next.request.component !== "DeploymentReview" &&
						next.request.component !== "VerifyStep",
				),
				next.revision,
				Number(isPending(next)),
				next.updatedAt,
				JSON.stringify(next),
				action.id,
				action.revision,
			);
		if (!result.changes)
			throw new TrackingError("This request changed. Refresh first.");
		return next;
	}

	formalResults(id: string) {
		if (!this.hasTable("formal_results")) return [];
		return this.db
			.prepare(
				"SELECT value FROM formal_results WHERE item = ? ORDER BY target, origin LIMIT 8",
			)
			.all(id)
			.map((row) => read(formalResult, row));
	}

	formalInput(
		id: string,
		actor: TrackingActor,
		target: string,
		origin: string,
		path: string,
	) {
		requireActor(this.stored(id), actor);
		const result = this.formalResults(id).find(
			(item) => item.target === target && item.origin === origin,
		);
		const i = result?.sources.findIndex((source) => source.path === path) ?? -1;
		if (!result || i < 0)
			throw new TrackingError("No matching proof snapshot.");
		const row = this.db
			.prepare(
				"SELECT inputs FROM formal_results WHERE item=? AND target=? AND origin=?",
			)
			.get(id, target, origin);
		const source = z.string().parse(JSON.parse(String(row?.inputs))[i]);
		if (
			createHash("sha256").update(source).digest("hex") !==
			result.sources[i].digest
		)
			throw new TrackingError("The proof snapshot has changed.");
		return { path, source };
	}

	saveFormalResult(
		id: string,
		actor: TrackingActor,
		result: FormalResult,
		inputs: string[],
	) {
		return this.transaction(() => {
			const current = this.stored(id);
			requireActor(current, actor);
			if (current.kind !== "issue")
				throw new TrackingError("Select a local task for formal verification.");
			const value = formalResult.parse(result);
			this.db.exec(
				"CREATE TABLE IF NOT EXISTS formal_results (item TEXT, target TEXT, origin TEXT, value TEXT NOT NULL, inputs TEXT NOT NULL, PRIMARY KEY (item, target, origin))",
			);
			this.db
				.prepare("INSERT OR REPLACE INTO formal_results VALUES (?, ?, ?, ?, ?)")
				.run(
					id,
					value.target,
					value.origin,
					JSON.stringify(value),
					JSON.stringify(inputs),
				);
		});
	}

	private itemQuery() {
		const revision = this.hasTable("item_activity")
			? "COALESCE((SELECT MAX(revision) FROM item_activity WHERE item = items.id), 0)"
			: "0";
		return `SELECT value, ${revision} AS revision FROM items`;
	}

	private stored(id: string): StoredItem {
		const row = this.db.prepare(`${this.itemQuery()} WHERE id = ?`).get(id);
		if (!row) throw new TrackingError("Unknown local item.");
		return { ...read(storedItem, row), revision: Number(row.revision) };
	}

	get(id: string) {
		const { local: _private, ...entry } = this.stored(id);
		return entry;
	}

	access(id: string, actor: TrackingActor) {
		return access(this.stored(id), actor);
	}

	private matchesBranch(
		id: string,
		checkout: { branch: string; repo: string },
	) {
		const name = checkout.branch.split("/").at(-1)?.toLowerCase();
		if (name?.startsWith(`u-${id.slice(0, 8)}-`)) return true;
		return this.details(id).bindings.some(({ target, key, pending }) => {
			if (!key || pending) return false;
			if (target.toLowerCase() === `github:${checkout.repo.toLowerCase()}`)
				return name?.startsWith(`gh-${key}-`);
			return (
				target.startsWith("jira:") && name?.startsWith(`${key.toLowerCase()}-`)
			);
		});
	}

	private sharesCheckout(
		task: StoredItem,
		actor: TrackingActor,
		session: string,
		checkout: DeliveryCheckout,
	) {
		const id = task.planning?.parent;
		if (!id) return false;
		const parent = this.stored(id);
		return (
			parent.state === "open" &&
			access(parent, actor).canEdit &&
			!!this.db
				.prepare(
					"SELECT 1 FROM task_work WHERE item=? AND session=? AND run=? AND branch=?",
				)
				.get(id, session, checkout.run, checkout.branch)
		);
	}

	private checkDelivery(checkout: DeliveryCheckout, requireMerge: boolean) {
		const pulls = this.db
			.prepare(
				"SELECT value FROM items WHERE json_extract(value,'$.kind')='pull_request' AND json_extract(value,'$.pullRequest.head')=?",
			)
			.all(checkout.branch)
			.map((row) => read(storedItem, row));
		if (pulls.some((p) => p.state === "open"))
			throw new TrackingError(
				"Resolve open pull requests before completing delivery.",
			);
		if (!requireMerge) return;
		const confirmed = pulls.some((p) => {
			if (
				!p.pullRequest?.merged ||
				p.pullRequest.base !== checkout.targetBranch
			)
				return false;
			const link = this.binding(p.id, `github:${checkout.repo}`);
			return (
				link?.key &&
				!link.pending &&
				!link.review &&
				link.revision === this.get(p.id).revision &&
				link.snapshot.merged &&
				link.snapshot.state === "closed" &&
				link.snapshot.mergedHead === checkout.head
			);
		});
		if (!checkout.clean || !confirmed)
			throw new TrackingError(
				"Verify delivery of the clean checkout and sync the merged pull request before completion.",
			);
	}

	implementation(
		id: string,
		actor: TrackingActor,
		session: string,
		checkout: DeliveryCheckout | undefined,
		requireMerge: boolean,
		finishRevision?: number,
	) {
		return this.transaction(() => {
			const task = this.stored(id);
			this.requireIdle(id);
			requireActor(task, actor);
			if (
				task.kind !== "issue" ||
				task.state !== "open" ||
				!task.local?.sessions?.includes(session)
			)
				throw new TrackingError(
					"Select an open task linked to the implementing chat. Use track edit --local-only --session to attach it.",
				);
			const run = checkout?.run ?? "";
			const head = checkout?.branch ?? "";
			this.db.exec(
				"CREATE TABLE IF NOT EXISTS task_work (item TEXT PRIMARY KEY, session TEXT NOT NULL, run TEXT NOT NULL, branch TEXT NOT NULL, needs_merge INTEGER NOT NULL)",
			);
			const saved = this.db
				.prepare("SELECT * FROM task_work WHERE item=?")
				.get(id);
			if (
				saved &&
				(saved.run || finishRevision !== undefined) &&
				(saved.run !== run || saved.branch !== head)
			)
				throw new TrackingError("Resume the original task checkout and run.");
			if (
				checkout &&
				!this.matchesBranch(id, checkout) &&
				!this.sharesCheckout(task, actor, session, checkout)
			)
				throw new TrackingError(
					"Select the recorded branch for this task or start its parent in the same chat and checkout.",
				);
			if (finishRevision === undefined) {
				if (requireMerge && !checkout)
					throw new TrackingError(
						"A merge requires a recorded delivery checkout.",
					);
				this.db
					.prepare(
						"INSERT INTO task_work VALUES (?,?,?,?,?) ON CONFLICT(item) DO UPDATE SET session=excluded.session, run=excluded.run, branch=excluded.branch, needs_merge=max(needs_merge,excluded.needs_merge)",
					)
					.run(id, session, run, head, Number(requireMerge));
				return this.get(id);
			}
			if (saved?.session !== session || task.revision !== finishRevision)
				throw new TrackingError(
					"Start this task and review its current revision before completion.",
				);
			const plan = this.verificationPlan(id, actor);
			if (
				plan.changed ||
				(plan.value && !completedChecks(plan.value, checkout?.head))
			)
				throw new TrackingError(
					"Resolve the changed or incomplete verification plan before completion.",
				);
			const pending = this.db
				.prepare(
					"SELECT 1 FROM items WHERE json_extract(value,'$.planning.parent')=? AND json_extract(value,'$.state')='open' LIMIT 1",
				)
				.get(id);
			if (
				pending ||
				task.planning?.stage === "blocked" ||
				task.planning?.blockedBy?.some((key) => this.get(key).state === "open")
			)
				throw new TrackingError(
					"Resolve open child tasks and blockers before completion.",
				);
			if (checkout) this.checkDelivery(checkout, !!saved.needs_merge);
			this.db.prepare("DELETE FROM task_work WHERE item=?").run(id);
			return this.write(task, task.kind, { state: "closed" });
		});
	}

	verificationPlan(id: string, actor: TrackingActor) {
		const item = this.stored(id);
		if (item.kind !== "issue") throw new TrackingError("Select a local task.");
		requireActor(item, actor);
		const row = this.hasTable("task_verification")
			? this.db
					.prepare(
						"SELECT generation, contract, value FROM task_verification WHERE item = ?",
					)
					.get(id)
			: undefined;
		const contract = digestBinding(
			JSON.stringify([item.title, item.body, item.planning?.criteria]),
		);
		return {
			changed: !!row && row.contract !== contract,
			contract,
			generation: Number(row?.generation ?? 0),
			revision: item.revision,
			value: row ? (JSON.parse(String(row.value)) as unknown) : null,
		};
	}

	saveVerificationPlan(
		id: string,
		actor: TrackingActor,
		generation: number,
		revision: number,
		plan: unknown,
	) {
		const value = JSON.stringify(plan);
		if (Buffer.byteLength(value) > 512 * 1024)
			throw new TrackingError("Verification plan exceeds 512 KiB.");
		return this.transaction(() => {
			const current = this.verificationPlan(id, actor);
			if (generation !== current.generation || revision !== current.revision)
				throw new TrackingError(
					"Task or verification plan changed. Reload it before saving.",
				);
			this.db.exec(
				"CREATE TABLE IF NOT EXISTS task_verification (item TEXT PRIMARY KEY, generation INTEGER NOT NULL, contract TEXT NOT NULL, value TEXT NOT NULL)",
			);
			this.db
				.prepare("INSERT OR REPLACE INTO task_verification VALUES (?, ?, ?, ?)")
				.run(id, generation + 1, current.contract, value);
			return generation + 1;
		});
	}
	syncAuthority(id: string, actor: TrackingActor, provider: "github" | "jira") {
		const current = this.stored(id);
		if (current.kind === "milestone" || access(current, actor).canEdit)
			return "owned";
		if (
			!current.planning?.owner &&
			current.local?.assigneeIdentity === actorIdentity(actor) &&
			current.planning?.assignments?.github === null &&
			current.planning?.assignments?.jira === null
		)
			return "released";
		if (
			current.planning?.owner &&
			!assigneeIdentity(current) &&
			typeof current.planning.assignments?.[provider] === "string"
		)
			return "observed";
		throw new TrackingError(
			"Claim this task as its operator before syncing it.",
		);
	}
	show(id: string) {
		const entry = this.stored(id);
		const active =
			this.hasTable("task_work") &&
			this.db
				.prepare(
					"SELECT session, run, branch, needs_merge FROM task_work WHERE item=?",
				)
				.get(id);
		if (active)
			return {
				...entry,
				bindings: this.bindings(id, -1, entry.revision),
				local: {
					...entry.local,
					implementation: {
						branch: active.branch || null,
						requireMerge: !!active.needs_merge,
						run: active.run || null,
						session: active.session,
					},
				},
			};
		return { ...entry, bindings: this.bindings(id, -1, entry.revision) };
	}

	history(id: string, before = Number.MAX_SAFE_INTEGER) {
		this.get(id);
		if (!this.hasTable("item_activity")) return [];
		const versions = this.hasTable("item_versions");
		const columns = versions
			? "v.value AS after, p.value AS before"
			: "NULL AS after,NULL AS before";
		const joins = versions
			? "LEFT JOIN item_versions v ON v.item=a.item AND v.revision=a.revision LEFT JOIN item_versions p ON p.item=a.item AND p.revision=a.revision-1"
			: "";
		return this.db
			.prepare(
				`SELECT a.at,a.action,a.revision,${columns} FROM item_activity a ${joins} WHERE a.item=? AND a.revision<? ORDER BY a.revision DESC LIMIT 50`,
			)
			.all(id, before)
			.map((row) => {
				const previous = row.before
					? storedItem.parse(JSON.parse(String(row.before)))
					: null;
				const next = row.after
					? storedItem.parse(JSON.parse(String(row.after)))
					: null;
				const fields =
					next && (previous || row.action === "Created")
						? [
								...new Set([
									...Object.keys(previous ?? {}),
									...Object.keys(next),
								]),
							].filter(
								(key) =>
									!isDeepStrictEqual(
										previous?.[key as keyof typeof next],
										next[key as keyof typeof next],
									),
							)
						: null;
				return {
					...activityEntry.parse(row),
					after: next,
					before: previous,
					fields,
					revision: Number(row.revision),
				};
			});
	}

	existingManagement(
		id: string,
		target: string,
		key: string,
		actor: TrackingActor,
	) {
		if (!this.hasTable("managed_external_items")) return;
		const row = this.db
			.prepare(
				"SELECT claim_requested FROM managed_external_items WHERE item=? AND target=? AND remote_key=? AND operator=?",
			)
			.get(id, target, key, actorIdentity(actor));
		if (row) return row.claim_requested ? "claim" : "manage";
	}

	allowExisting(id: string, target: string, key: string, actor: TrackingActor) {
		this.db.exec(
			"CREATE TABLE IF NOT EXISTS managed_external_items (item TEXT NOT NULL, target TEXT NOT NULL COLLATE NOCASE, remote_key TEXT NOT NULL, operator TEXT NOT NULL, claim_requested INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(item, target, remote_key, operator))",
		);
		this.db
			.prepare(
				"INSERT OR IGNORE INTO managed_external_items (item,target,remote_key,operator) VALUES (?,?,?,?)",
			)
			.run(id, target, key, actorIdentity(actor));
	}

	stopManaging(id: string, target: string, key: string, actor: TrackingActor) {
		if (this.hasTable("managed_external_items"))
			this.db
				.prepare(
					"DELETE FROM managed_external_items WHERE item=? AND target=? AND remote_key=? AND operator=?",
				)
				.run(id, target, key, actorIdentity(actor));
	}

	holdsLocalCreate(id: string) {
		return (
			this.hasTable("held_local_creates") &&
			!!this.db.prepare("SELECT 1 FROM held_local_creates WHERE item=?").get(id)
		);
	}

	syncProblem(id: string, target: string) {
		if (!this.hasTable("sync_problems")) return;
		const row = this.db
			.prepare("SELECT message FROM sync_problems WHERE item=? AND target=?")
			.get(id, target);
		return row ? String(row.message) : undefined;
	}

	setSyncProblem(id: string, target: string, message?: string) {
		if (!message) {
			if (this.syncProblem(id, target))
				this.db
					.prepare("DELETE FROM sync_problems WHERE item=? AND target=?")
					.run(id, target);
			return;
		}
		this.db.exec(
			"CREATE TABLE IF NOT EXISTS sync_problems (item TEXT NOT NULL, target TEXT NOT NULL, message TEXT NOT NULL, PRIMARY KEY(item,target))",
		);
		this.db
			.prepare("INSERT OR REPLACE INTO sync_problems VALUES (?,?,?)")
			.run(id, target, message);
	}

	byRemote(kind: Item["kind"], target: string, key: string) {
		const row = this.db
			.prepare(
				"SELECT i.id FROM bindings b JOIN items i ON i.id=b.item WHERE b.target=? COLLATE NOCASE AND json_extract(b.value,'$.key')=? AND json_extract(i.value,'$.kind')=?",
			)
			.get(target, key, kind);
		return row ? this.get(String(row.id)) : undefined;
	}

	activity(id: string) {
		if (!this.hasTable("item_activity")) return [];
		return this.db
			.prepare(
				"SELECT at, action FROM item_activity WHERE item = ? ORDER BY revision DESC LIMIT 50",
			)
			.all(id)
			.map((row) => activityEntry.parse(row));
	}

	workloadStamp() {
		const file = this.db.prepare("PRAGMA database_list").get()?.file;
		if (typeof file !== "string" || !file) return;
		try {
			const info = statSync(file, { bigint: true });
			if (
				statSync(`${file}-wal`, { throwIfNoEntry: false }) ||
				statSync(`${file}-journal`, { throwIfNoEntry: false })
			)
				return;
			return [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs].join(
				":",
			);
		} catch {
			return;
		}
	}

	count() {
		return Number(this.db.prepare("SELECT count(*) AS n FROM items").get()?.n);
	}

	*taskCandidates(
		filter?:
			| { prefix: string; kind?: Item["kind"] }
			| {
					provider: "github" | "jira";
					key: string;
					target?: string;
					kind?: Item["kind"];
			  }
			| { relatedTo: string[]; links: string[] },
	) {
		const conditions = ["json_extract(value,'$.kind') != 'milestone'"];
		const values: string[] = [];
		if (filter && "kind" in filter && filter.kind) {
			conditions.push("json_extract(value,'$.kind') = ?");
			values.push(filter.kind);
		}
		if (filter && "prefix" in filter) {
			conditions.push("id GLOB ?");
			values.push(`${filter.prefix}*`);
		} else if (filter && "provider" in filter) {
			conditions.push(`EXISTS (SELECT 1 FROM bindings b WHERE b.item=items.id
				AND b.target ${filter.target ? "=" : "LIKE"} ?
				AND json_extract(b.value,'$.key')=? COLLATE NOCASE)`);
			values.push(filter.target ?? `${filter.provider}:%`, filter.key);
		} else if (filter) {
			conditions.push(`(id IN (SELECT value FROM json_each(?))
				OR json_extract(value,'$.planning.parent') IN (SELECT value FROM json_each(?))
				OR EXISTS (SELECT 1 FROM json_each(items.value,'$.planning.blockedBy') b
					WHERE b.value IN (SELECT value FROM json_each(?))))`);
			const ids = JSON.stringify(filter.relatedTo);
			values.push(JSON.stringify(filter.links), ids, ids);
		}
		const rows = this.db.prepare(
			`${this.itemQuery()} WHERE ${conditions.join(" AND ")} ORDER BY rowid DESC`,
		);
		for (const row of rows.iterate(...values)) {
			const { local: _private, ...entry } = read(storedItem, row);
			yield { ...entry, revision: Number(row.revision) };
		}
	}

	archivePage(
		after?: z.infer<typeof archiveEntry>,
		filters: z.infer<typeof archiveFilters> = {},
	) {
		const conditions = [
			"json_extract(value, '$.state') = 'closed'",
			"json_extract(value, '$.kind') != 'milestone'",
		];
		const parameters: (string | null)[] = [];
		if (filters.owner !== undefined) {
			conditions.push("json_extract(value, '$.planning.owner') IS ?");
			parameters.push(filters.owner);
		}
		if (filters.milestone !== undefined) {
			conditions.push("json_extract(value, '$.milestone') IS ?");
			parameters.push(filters.milestone);
		}
		if (filters.query) {
			const query = filters.query.toLowerCase();
			this.db.function("archive_matches", { deterministic: true }, (text) =>
				Number(typeof text === "string" && text.toLowerCase().includes(query)),
			);
			conditions.push(`(archive_matches(json_extract(value,'$.title'))
				OR archive_matches(json_extract(value,'$.planning.owner'))
				OR EXISTS (SELECT 1 FROM json_each(items.value,'$.planning.labels') l WHERE archive_matches(l.value))
				OR archive_matches((CASE json_extract(value,'$.kind') WHEN 'issue' THEN 'U-' ELSE 'PR-' END) || substr(id,1,8))
				OR EXISTS (SELECT 1 FROM bindings b WHERE b.item=items.id AND
					archive_matches((CASE WHEN b.target LIKE 'github:%' THEN '#' ELSE '' END) || json_extract(b.value,'$.key'))))`);
		}
		const createdClosed = this.hasTable("item_versions")
			? `OR (a.action = 'Created' AND EXISTS (SELECT 1 FROM item_versions v
				WHERE v.item = a.item AND v.revision = a.revision AND json_extract(v.value, '$.state') = 'closed'))`
			: "";
		const completed = this.hasTable("item_activity")
			? `(SELECT a.at FROM item_activity a WHERE a.item = items.id
				AND (a.action LIKE 'Moved from % to done' ${createdClosed})
				ORDER BY a.revision DESC LIMIT 1)`
			: "NULL";
		const rows = this.db
			.prepare(`
			WITH done AS MATERIALIZED (
				SELECT id, ${completed} AS completedAt FROM items
				WHERE ${conditions.join(" AND ")}
			)
			SELECT id, completedAt FROM done
			${after ? "WHERE (COALESCE(completedAt, ''), id) < (?, ?)" : ""}
			ORDER BY COALESCE(completedAt, '') DESC, id DESC LIMIT ?`)
			.all(
				...parameters,
				...(after ? [after.completedAt ?? "", after.id] : []),
				archivePageSize + 1,
			);
		return {
			entries: rows
				.slice(0, archivePageSize)
				.map((row) => archiveEntry.parse(row)),
			hasMore: rows.length > archivePageSize,
		};
	}

	summaryEntries() {
		const completed = this.hasTable("item_activity")
			? "(SELECT a.at FROM item_activity a WHERE a.item = items.id AND a.action LIKE 'Moved from % to done' ORDER BY a.revision DESC LIMIT 1)"
			: "NULL";
		return this.db
			.prepare(
				`SELECT value, ${completed} AS completed FROM items WHERE json_extract(value, '$.kind') != 'milestone' ORDER BY rowid`,
			)
			.all()
			.map((row) => {
				const item = read(storedItem, row);
				const closed = item.state === "closed";
				return {
					completedAt:
						closed && typeof row.completed === "string" ? row.completed : null,
					dueDate: item.planning?.dueDate ?? null,
					id: item.id,
					owner: item.planning?.owner ?? null,
					reference: `${item.kind === "issue" ? "U" : "PR"}-${item.id.slice(0, 8).toUpperCase()}`,
					status: workloadStage(item, item.planning?.stage),
					title: item.title,
				};
			});
	}

	details(id: string, limit = -1, destination?: string) {
		const entry = this.get(id);
		return {
			...entry,
			bindings: this.bindings(id, limit, entry.revision, destination),
		};
	}

	private bindings(
		id: string,
		limit: number,
		revision: number,
		destination?: string,
	) {
		return this.db
			.prepare(
				"SELECT target, value FROM bindings WHERE item = ? ORDER BY (target = ? COLLATE NOCASE) DESC, target LIMIT ?",
			)
			.all(id, destination ?? null, limit)
			.map((value) => {
				const saved = read(binding, value);
				const status =
					saved.review?.kind ??
					(saved.pending
						? "pending"
						: saved.revision === revision
							? "synced"
							: "modified");
				return {
					key: saved.key,
					pending: saved.pending,
					status,
					target: String(value.target),
				};
			});
	}

	list(limit = -1, offset = 0, session?: string, actor?: TrackingActor) {
		const filter = session
			? "WHERE EXISTS (SELECT 1 FROM json_each(items.value, '$.local.sessions') AS chat WHERE chat.value = ?)"
			: "";
		return this.db
			.prepare(`${this.itemQuery()} ${filter} ORDER BY rowid LIMIT ? OFFSET ?`)
			.all(...(session ? [session] : []), limit, offset)
			.map((row) => {
				const stored = read(storedItem, row);
				const { local: _private, ...entry } = stored;
				return {
					...entry,
					...(actor && access(stored, actor)),
					bindings: this.bindings(
						entry.id,
						limit < 0 ? -1 : 8,
						Number(row.revision),
					),
					revision: Number(row.revision),
				};
			});
	}

	private checkRelationships(entry: Item, previous?: Item) {
		const { blockedBy = [], parent, type } = entry.planning ?? {};
		if (entry.kind === "milestone" && (parent || type))
			throw new TrackingError("Issue type and parent apply to issues.");
		if (entry.kind === "milestone" && entry.planning?.storyPoints !== undefined)
			throw new TrackingError("Story points apply to issues.");
		if (!parent && !blockedBy.length) return;
		if (
			previous &&
			previous.planning?.parent === parent &&
			isDeepStrictEqual(previous.planning?.blockedBy ?? [], blockedBy)
		)
			return;
		if (parent && this.get(parent).kind !== "issue")
			throw new TrackingError("A parent must be an issue.");
		for (const id of blockedBy) this.get(id);
		// Finish waits for children and blockers. A new parent will wait for this item.
		const required = this.db
			.prepare(`
			WITH RECURSIVE other AS (SELECT id, value FROM items WHERE id <> ?),
			waits(source, target) AS (
				SELECT json_extract(value, '$.planning.parent'), id FROM other
				WHERE json_extract(value, '$.planning.parent') IS NOT NULL
				UNION ALL
				SELECT i.id, b.value FROM other i, json_each(i.value, '$.planning.blockedBy') b
			), required(id) AS (
				SELECT value FROM json_each(?)
				UNION SELECT id FROM other WHERE json_extract(value, '$.planning.parent') = ?
				UNION SELECT target FROM waits JOIN required ON source = required.id
				LIMIT 5001
			)
			SELECT id FROM required
		`)
			.all(entry.id, JSON.stringify(blockedBy), entry.id);
		if (
			parent === entry.id ||
			required.some(({ id }) => id === entry.id || id === parent)
		)
			throw new TrackingError("Planning relationships form a cycle.");
		if (required.length > 5000)
			throw new TrackingError("Planning relationship limit exceeded.");
	}

	static createLocalInTransaction(
		db: DatabaseSync,
		kind: Item["kind"] | undefined,
		fields: Partial<Draft>,
		context?: LocalContext,
	) {
		if (!db.isTransaction)
			throw new TrackingError("Local creation needs an active transaction.");
		const item = new TrackingStore(db).write(undefined, kind, fields, context);
		TrackingStore.holdCreate(db, item.id);
		return item;
	}

	private static holdCreate(db: DatabaseSync, id: string) {
		db.exec(
			"CREATE TABLE IF NOT EXISTS held_local_creates (item TEXT PRIMARY KEY)",
		);
		db.prepare("INSERT OR IGNORE INTO held_local_creates VALUES (?)").run(id);
	}

	save(
		id: string | undefined,
		kind: Item["kind"] | undefined,
		fields: Partial<Draft>,
		context?: LocalContext,
		localOnly = false,
	) {
		return this.transaction(() => {
			if (!id && localOnly)
				return TrackingStore.createLocalInTransaction(
					this.db,
					kind,
					fields,
					context,
				);
			if (id) this.requireIdle(id);
			return this.write(
				id ? this.stored(id) : undefined,
				kind,
				fields,
				context,
			);
		});
	}

	saveIfRevision(
		id: string,
		revision: number,
		fields: Partial<Draft>,
		context?: LocalContext,
		actor?: TrackingActor,
	) {
		return this.transaction(() => {
			const current = this.stored(id);
			this.requireIdle(id);
			if (current.revision !== revision)
				throw new TrackingError(
					"This item changed. Review the current revision before syncing.",
				);
			if (actor && current.kind !== "milestone") {
				requireActor(current, actor);
				const planning = fields.planning;
				if (!planning)
					return this.write(current, current.kind, fields, context);
				const { owner, assignments } = current.planning ?? {};
				if (
					(planning.owner !== undefined && planning.owner !== owner) ||
					(planning.assignments !== undefined &&
						!isDeepStrictEqual(planning.assignments, assignments))
				)
					throw new TrackingError(
						"Use the assignment controls to claim or unassign a task.",
					);
				fields = { ...fields, planning: { ...planning, assignments, owner } };
			}
			return this.write(current, current.kind, fields, context);
		});
	}

	reconcile(
		id: string,
		revision: number,
		fields: Partial<Draft>,
		actor: TrackingActor,
		assignment?: "self" | "observed",
	) {
		return this.transaction(() => {
			const current = this.stored(id);
			if (current.revision !== revision)
				throw new TrackingError(
					"Local record changed while syncing. Retry sync.",
				);
			requireActor(current, actor);
			return this.write(
				current,
				current.kind,
				fields,
				assignment && {
					assigneeIdentity: assignment === "self" ? actorIdentity(actor) : null,
				},
			);
		});
	}

	adoptProviderAssignment(
		id: string,
		revision: number,
		actor: TrackingActor,
		provider: "github" | "jira",
		account: string,
	) {
		return this.transaction(() => {
			const current = this.stored(id);
			if (
				current.revision !== revision ||
				this.syncAuthority(id, actor, provider) !== "observed" ||
				current.planning?.assignments?.[provider] !== account
			)
				throw new TrackingError(
					"Review the current task and provider assignment before adopting it.",
				);
			return this.write(
				current,
				current.kind,
				{ planning: { ...current.planning, owner: actor.name } },
				{ assigneeIdentity: actorIdentity(actor) },
			);
		});
	}

	move(
		id: string,
		expectedRevision: number,
		destination: z.infer<typeof moveDestination>,
		actor?: TrackingActor,
	) {
		moveDestination.parse(destination);
		return this.transaction(() => {
			const current = this.stored(id);
			this.requireIdle(id);
			if (current.kind === "milestone")
				throw new TrackingError(
					"Only issues and pull requests can move between board statuses.",
				);
			if (current.revision !== expectedRevision)
				throw new TrackingError(
					"This item changed. Refresh the dashboard and try again.",
				);
			if (actor) requireActor(current, actor);
			const fields: Partial<Draft> =
				destination === "done"
					? { state: "closed" }
					: {
							planning: { ...current.planning, stage: destination },
							state: "open",
						};
			return this.write(current, current.kind, fields);
		});
	}

	assign(
		id: string,
		expectedRevision: number,
		owner: string | null,
		actor: TrackingActor,
	) {
		return this.transaction(() => {
			const current = this.stored(id);
			this.requireIdle(id);
			if (current.kind === "milestone" || current.revision !== expectedRevision)
				throw new TrackingError(
					"Refresh the issue before changing its assignee.",
				);
			const {
				owner: previous,
				assignments: _accounts,
				...planning
			} = current.planning ?? {};
			if (owner !== null && owner !== actor.name)
				throw new TrackingError(
					"Assign a task to yourself or leave it unassigned.",
				);
			requireActor(current, actor, owner !== null);
			if (this.hasTable("managed_external_items"))
				this.db
					.prepare(
						"UPDATE managed_external_items SET claim_requested = (operator = ? AND ? = 1) WHERE item=?",
					)
					.run(actorIdentity(actor), owner === null ? 0 : 1, id);
			if (owner !== null && previous === owner) return this.get(id);
			return this.write(
				current,
				current.kind,
				{
					planning:
						owner === null
							? { ...planning, assignments: { github: null, jira: null } }
							: { ...planning, owner },
				},
				{ assigneeIdentity: actorIdentity(actor) },
			);
		});
	}

	schedule(
		id: string,
		expectedRevision: number,
		dueDate: string | null,
		actor?: TrackingActor,
	) {
		return this.transaction(() => {
			const current = this.stored(id);
			this.requireIdle(id);
			if (current.kind === "milestone" || current.revision !== expectedRevision)
				throw new TrackingError(
					"Refresh the issue before changing its due date.",
				);
			if (actor) requireActor(current, actor);
			if (current.planning?.dueDate === dueDate) return this.get(id);
			return this.write(current, current.kind, {
				planning: { ...current.planning, dueDate },
			});
		});
	}

	private write(
		previous: StoredItem | undefined,
		kind: Item["kind"] | undefined,
		fields: Partial<Draft>,
		context?: LocalContext,
	) {
		const { revision, ...value } = previous ?? {
			body: "",
			id: randomUUID(),
			kind,
			milestone: null,
			revision: 0,
			state: "open",
		};
		if (
			fields.state === "closed" &&
			previous?.state === "open" &&
			this.hasTable("task_work") &&
			this.db.prepare("SELECT 1 FROM task_work WHERE item=?").get(previous.id)
		)
			throw new TrackingError("Use track finish for an active implementation.");
		const local = previous?.local ?? {};
		const sessions = [
			...new Set([...(local.sessions ?? []), ...(context?.sessions ?? [])]),
		];
		const creator = previous ? local.creator : context?.creator;
		const creatorEmail = previous ? local.creatorEmail : context?.creatorEmail;
		const assigneeIdentity =
			context?.assigneeIdentity === undefined
				? local.assigneeIdentity
				: context.assigneeIdentity;
		const next = storedItem.parse({
			...value,
			...fields,
			...((creator ||
				assigneeIdentity !== undefined ||
				sessions.length > 0) && {
				local: {
					...(assigneeIdentity !== undefined && { assigneeIdentity }),
					...(creator && { creator }),
					...(creatorEmail && { creatorEmail }),
					...(sessions.length > 0 && { sessions }),
				},
			}),
		});
		if ((next.kind === "pull_request") !== Boolean(next.pullRequest))
			throw new TrackingError("Pull requests require base and head branches.");
		if (next.pullRequest?.merged && next.state !== "closed")
			throw new TrackingError("A merged pull request must be closed.");
		if (next.pullRequest?.merged && next.pullRequest.draft)
			throw new TrackingError("A merged pull request cannot be a draft.");
		const serialized = JSON.stringify(next);
		const prior = JSON.stringify(value);
		if (previous && serialized === prior) return this.get(next.id);
		if (
			next.milestone &&
			(next.kind === "milestone" ||
				this.get(next.milestone).kind !== "milestone")
		)
			throw new TrackingError(
				"Only issues and pull requests can link to a local milestone.",
			);
		this.checkRelationships(next, previous);
		this.db
			.prepare(
				"INSERT INTO items VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET value = excluded.value",
			)
			.run(next.id, serialized);
		const stage = (entry: Item) => workloadStage(entry, entry.planning?.stage);
		let action = "Created";
		if (previous) {
			action =
				stage(previous) === stage(next)
					? "Updated"
					: `Moved from ${stage(previous)} to ${stage(next)}`;
		}
		this.db
			.prepare(
				"INSERT INTO item_activity (item, revision, at, action) VALUES (?, ?, ?, ?)",
			)
			.run(next.id, revision + 1, new Date().toISOString(), action);
		if (previous)
			this.db
				.prepare(
					"INSERT OR IGNORE INTO item_versions (item,revision,value) VALUES (?,?,?)",
				)
				.run(next.id, revision, prior);
		this.db
			.prepare("INSERT INTO item_versions (item,revision,value) VALUES (?,?,?)")
			.run(next.id, revision + 1, serialized);
		const { local: _private, ...publicItem } = next;
		return { ...publicItem, revision: revision + 1 };
	}

	binding(id: string, target: string) {
		const row = this.db
			.prepare(
				"SELECT value FROM bindings WHERE item = ? AND target = ? COLLATE NOCASE",
			)
			.get(id, target);
		if (!row) return;
		const saved = read(binding, row);
		if (this.hasTable("provider_snapshot_metadata")) {
			const meta = this.db
				.prepare(
					"SELECT value FROM provider_snapshot_metadata WHERE item=? AND target=? AND binding_hash=?",
				)
				.get(id, target, digestBinding(String(row.value)));
			if (meta) {
				const fields = read(providerMetadata, meta);
				Object.assign(saved.snapshot, fields.snapshot);
				if (saved.review) Object.assign(saved.review.remote, fields.review);
				if (fields.github) {
					saved.snapshot.github = fields.github;
					if (saved.review) saved.review.remote.github = fields.github;
				}
			}
		}
		return saved;
	}

	hasRichJiraDescription(id: string, target: string, key: string) {
		return (
			!!this.db
				.prepare(
					"SELECT 1 FROM sqlite_schema WHERE name = 'jira_rich_descriptions' AND type = 'table'",
				)
				.get() &&
			!!this.db
				.prepare(
					"SELECT 1 FROM jira_rich_descriptions WHERE item = ? AND target = ? AND remote_key = ?",
				)
				.get(id, target, key)
		);
	}

	record(
		id: string,
		target: string,
		value: Binding,
		manageAs?: TrackingActor,
		{
			richJira = false,
			verifiedBody,
		}: { richJira?: boolean; verifiedBody?: string } = {},
	) {
		this.transaction(() => {
			const existing =
				value.key && this.byRemote(this.get(id).kind, target, value.key);
			if (existing && existing.id !== id)
				throw new TrackingError(
					"This remote item is already linked to another local record." +
						(target.startsWith("github:") && existing.kind !== "milestone"
							? ` Inspect it with track reconcile ${existing.id} --repo ${target.slice(7)} --key ${value.key} --root ABS.`
							: ""),
				);
			// Earlier clients require the original strict binding shape. Tie the extra observations to those exact bytes.
			const persisted = binding.parse(value);
			if (verifiedBody !== undefined) {
				// The draft and its first binding must advance together, including on a failed insert.
				const current = this.stored(id);
				if (
					!manageAs ||
					!target.startsWith("github:") ||
					!persisted.external ||
					!persisted.key ||
					persisted.review ||
					persisted.pending ||
					persisted.snapshot.body !== verifiedBody ||
					current.revision !== persisted.revision ||
					current.kind !== "pull_request" ||
					!current.pullRequest?.draft ||
					current.state !== "open" ||
					this.bindings(id, 1, current.revision).length
				)
					throw new TrackingError(
						"Refresh the unbound draft before recording verified screenshots.",
					);
				requireActor(current, manageAs);
				persisted.revision = this.write(current, current.kind, {
					body: verifiedBody,
				}).revision;
			}
			const github =
				persisted.snapshot.github ?? persisted.review?.remote.github;
			const splitProvider = (snapshot: Snapshot) => {
				const fields = providerFields.parse({
					mergedHead: snapshot.mergedHead,
					providerStatus: snapshot.providerStatus,
					providerType: snapshot.providerType,
				});
				delete snapshot.github;
				delete snapshot.mergedHead;
				delete snapshot.providerStatus;
				delete snapshot.providerType;
				return fields;
			};
			const metadata = {
				snapshot: splitProvider(persisted.snapshot),
				...(persisted.review && {
					review: splitProvider(persisted.review.remote),
				}),
			};
			const serialized = JSON.stringify(persisted);
			if (
				github ||
				Object.values(metadata).some(
					(fields) =>
						fields.mergedHead !== undefined ||
						fields.providerStatus !== undefined ||
						fields.providerType !== undefined,
				)
			) {
				this.db.exec(
					"CREATE TABLE IF NOT EXISTS provider_snapshot_metadata (item TEXT NOT NULL, target TEXT COLLATE NOCASE NOT NULL, binding_hash TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(item,target))",
				);
				this.db
					.prepare(
						"INSERT OR REPLACE INTO provider_snapshot_metadata VALUES (?,?,?,?)",
					)
					.run(
						id,
						target,
						digestBinding(serialized),
						JSON.stringify({ ...metadata, github }),
					);
			} else if (this.hasTable("provider_snapshot_metadata")) {
				this.db
					.prepare(
						"DELETE FROM provider_snapshot_metadata WHERE item=? AND target=?",
					)
					.run(id, target);
			}
			this.db
				.prepare(
					"INSERT INTO bindings VALUES (?, ?, ?) ON CONFLICT(item, target) DO UPDATE SET value = excluded.value",
				)
				.run(id, target, serialized);
			if (manageAs && value.external && value.key)
				this.allowExisting(id, target, value.key, manageAs);
			if (
				!value.review &&
				value.key &&
				this.hasTable("managed_external_items") &&
				value.snapshot.assignees?.length
			)
				this.db
					.prepare(
						"UPDATE managed_external_items SET claim_requested=0 WHERE item=? AND target=? AND remote_key=?",
					)
					.run(id, target, value.key);
			if (richJira && value.key) {
				// Older dashboards validate the binding JSON strictly. Keep the wire-format version alongside it.
				this.db.exec(
					"CREATE TABLE IF NOT EXISTS jira_rich_descriptions (item TEXT NOT NULL, target TEXT COLLATE NOCASE NOT NULL, remote_key TEXT NOT NULL, PRIMARY KEY(item,target))",
				);
				this.db
					.prepare(
						"INSERT OR REPLACE INTO jira_rich_descriptions VALUES (?,?,?)",
					)
					.run(id, target, value.key);
			}
		});
	}

	archiveGithubBinding(
		id: string,
		target: string,
		expected: Binding,
		actor: TrackingActor,
	) {
		this.transaction(() => {
			const item = this.stored(id);
			requireActor(item, actor);
			if (
				!target.startsWith("github:") ||
				item.kind === "milestone" ||
				item.state !== "closed" ||
				!expected.key ||
				expected.pending ||
				expected.review ||
				!isDeepStrictEqual(expected, this.binding(id, target))
			)
				throw new TrackingError(
					"Select an unchanged, closed GitHub binding without a pending sync or review.",
				);
			this.db.exec(
				"CREATE TABLE IF NOT EXISTS archived_github_bindings (item TEXT NOT NULL, target TEXT NOT NULL, revision INTEGER NOT NULL, value TEXT NOT NULL)",
			);
			this.db
				.prepare("INSERT INTO archived_github_bindings VALUES (?,?,?,?)")
				.run(id, target, item.revision, JSON.stringify(expected));
			TrackingStore.holdCreate(this.db, id);
			this.setSyncProblem(id, target);
			this.db
				.prepare(
					"DELETE FROM bindings WHERE item=? AND target=? COLLATE NOCASE",
				)
				.run(id, target);
			if (this.hasTable("provider_snapshot_metadata"))
				this.db
					.prepare(
						"DELETE FROM provider_snapshot_metadata WHERE item=? AND target=?",
					)
					.run(id, target);
			if (this.hasTable("managed_external_items"))
				this.db
					.prepare(
						"DELETE FROM managed_external_items WHERE item=? AND target=?",
					)
					.run(id, target);
		});
	}

	private requireIdle(id: string) {
		for (const row of this.db
			.prepare("SELECT pid FROM sync_locks WHERE item = ?")
			.all(id)) {
			try {
				process.kill(Number(row.pid), 0);
				throw new TrackingError(
					"This item is already syncing. Try again after sync.",
				);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
			}
		}
	}

	lock(id: string, target: string) {
		this.transaction(() => {
			this.requireIdle(id);
			this.db
				.prepare(
					"INSERT INTO sync_locks VALUES (?, ?, ?) ON CONFLICT(item, target) DO UPDATE SET pid = excluded.pid",
				)
				.run(id, target, process.pid);
		});
		return () =>
			this.db
				.prepare(
					"DELETE FROM sync_locks WHERE item = ? AND target = ? COLLATE NOCASE AND pid = ?",
				)
				.run(id, target, process.pid);
	}
}
