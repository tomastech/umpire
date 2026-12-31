import {
	lstat,
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import {
	type AgentResult,
	type Assignment,
	claimSchema,
	collect,
	dispatch,
	identifier,
	type Operation,
	operationPayloadSchema,
	queueMembers,
	type Run,
	runSchema,
	sameRevision,
	sha,
} from "@umpire/contracts/contracts";
import {
	checkFreshness,
	inspectorSchema,
	redactInspector,
} from "@umpire/contracts/inspector-model";
import { githubProjectPattern } from "@umpire/contracts/tracking-target";
import { z } from "zod";
import {
	acceptancePhase,
	assignmentBlockers,
	criterionObservations,
	type Delegation,
	diagnose,
	transition,
} from "./gates.ts";
import { matchesGitHubRemote } from "./github-remote.ts";
import { prerequisiteTools } from "./prerequisites.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { gitRoot, workflowSteps } from "./project-config.ts";
import { Readiness } from "./readiness.ts";
import { checkoutSource, deliverySource } from "./readiness-source.ts";
import type { ReadinessReport, Role } from "./readiness-view.ts";
import { fingerprint, RunStore, runScopeURL } from "./store.ts";
import { receiptBlockers, verificationEvidence } from "./verification.ts";
import { projectAccess } from "./workflow-access.ts";
import { durableSpecialist } from "./workflow-executor.ts";

type Payload = z.infer<typeof operationPayloadSchema>;
type Context = { directory: string; remote: string };
const object = z.record(z.string(), z.unknown());
// Older scalar helpers wrote longer metadata. Bound readback without changing new claim limits.
const helperClaim = claimSchema
	.pick({ resource: true, state: true, token: true })
	.strip()
	.extend({
		expires_at: z.iso.datetime(),
		project: z.string().max(4096),
		run: z.uuid(),
		scope: z.array(z.string().max(4096)).max(100),
		updated_at: z.iso.datetime(),
		version: z.literal(1),
	})
	.refine(
		({ project, scope }) =>
			Buffer.byteLength(JSON.stringify({ project, scope })) <= 64 * 1024,
		"Claim metadata exceeds 64 KiB",
	);
const claimBatchResult = z.strictObject({
	batchId: z.uuid(),
	claims: z.array(helperClaim).min(1).max(100),
	leaseGap: z.boolean(),
});
const snapshotSchema = z.object({
	complete: z.literal(true),
	fields: z.array(object).optional(),
	identity: z.union([
		z.string(),
		z.object({ id: identifier, url: z.string() }),
	]),
	items: z.array(object).optional(),
	kind: z.enum(["claims", "project"]),
	observedAt: z.iso.datetime({ offset: true }),
	readOnly: z.literal(true),
	schemaVersion: z.literal(1),
});
const claimSnapshot = ({
	expires_at: expiresAt,
	run: runId,
	state,
	token,
}: z.infer<typeof helperClaim>) => ({ expiresAt, runId, state, token });
const normalizedClaim = (v: z.infer<typeof helperClaim>) => ({
	...claimSnapshot(v),
	resource: v.resource,
});
function projectNumber(url: string) {
	const match = githubProjectPattern.exec(url);
	if (!match) throw new Error("Canonical GitHub project URL required");
	return { number: match[2], owner: match[1] };
}

function selectedProject(run: Run) {
	if (run.projectURL === null)
		throw new Error("Repository-only delivery has no GitHub Project.");
	return run.projectURL;
}

function checkWorkflow(
	run: Run,
	{ tracker, workflows }: Awaited<ReturnType<typeof projectAccess>>,
) {
	if ((tracker === "local" || tracker === "jira") && run.projectURL !== null)
		throw new Error(
			"Local and Jira trackers support repository-only delivery.",
		);
	if (
		workflows &&
		!workflowSteps(run.workflow ?? "delivery").every((step) =>
			workflows.includes(step),
		)
	)
		throw new Error("The requested workflow is disabled for this project.");
}

class ChangedCheckout extends Error {
	constructor(
		message: string,
		readonly head: string,
	) {
		super(message);
	}
}

export class Runtime {
	readonly store = new RunStore();
	private contexts = new Map<string, Context>();
	private active = new Set<Promise<unknown>>();
	private shutdown = new AbortController();
	private processes = 0;
	private mutating = false;
	private stateDirectory = "";
	private readiness?: Readiness;
	constructor(
		readonly helpers: string,
		readonly writesEnabled = false,
	) {}
	async initialize(directory: string, recoverOwner?: string) {
		if (!isAbsolute(directory))
			throw new Error("Explicit absolute state directory required");
		await this.store.initialize(directory, recoverOwner);
		this.stateDirectory = await realpath(directory);
		this.readiness = new Readiness(join(this.stateDirectory, "readiness"));
		await mkdir(join(this.stateDirectory, "contexts"), {
			mode: 0o700,
			recursive: true,
		});
		const receipts = join(this.stateDirectory, "claim-receipts");
		await mkdir(receipts, { mode: 0o700, recursive: true });
		if (!(await lstat(receipts)).isDirectory())
			throw new Error("Claim receipt directory must be a local directory");
	}
	async task<T>(work: () => Promise<T>): Promise<T> {
		if (this.shutdown.signal.aborted) throw new Error("Runtime is closing");
		const pending = work();
		this.active.add(pending);
		try {
			return await pending;
		} finally {
			this.active.delete(pending);
		}
	}
	async close() {
		this.shutdown.abort();
		this.readiness?.interrupt();
		await Promise.allSettled([...this.active]);
		await this.readiness?.close();
		await this.store.close();
	}
	async withProcessSlot<T>(
		work: (signal: AbortSignal) => Promise<T>,
		signal?: AbortSignal,
	) {
		if (this.processes >= 4) throw new Error("Subprocess capacity reached");
		this.processes++;
		try {
			return await work(
				AbortSignal.any([this.shutdown.signal, ...(signal ? [signal] : [])]),
			);
		} finally {
			this.processes--;
		}
	}
	private async process(
		exe: string,
		args: string[],
		cwd: string,
		signal?: AbortSignal,
		stdin?: string,
		timeoutMs = 120000,
	) {
		return this.withProcessSlot(
			(abort) =>
				runProcess(exe, args, { cwd, signal: abort, stdin, timeoutMs }),
			signal,
		);
	}
	private async helper(
		name: string,
		args: string[],
		context: Context,
		signal?: AbortSignal,
	): Promise<unknown> {
		if (
			![
				"claim.mjs",
				"gh_snapshot.mjs",
				"project_update_plan.mjs",
				"delivery_proof.mjs",
				"merge_queue.mjs",
			].includes(name)
		) {
			throw new Error("Unknown helper");
		}
		return JSON.parse(
			await this.process(
				"bun",
				["--no-env-file", join(this.helpers, name), ...args],
				context.directory,
				signal,
			),
		);
	}
	private async withInputs<T>(
		inputs: Record<string, unknown>,
		work: (root: string) => Promise<T>,
	) {
		const root = await realpath(await mkdtemp(join(tmpdir(), "umpire-input-")));
		try {
			for (const [name, value] of Object.entries(inputs)) {
				identifier.parse(name);
				const data = JSON.stringify(value);
				if (Buffer.byteLength(data) > 8 * 1024 * 1024)
					throw new Error("Input capacity exceeded");
				await writeFile(join(root, `${name}.json`), data, {
					flag: "wx",
					mode: 0o600,
				});
			}
			return await work(root);
		} finally {
			await rm(root, { force: true, recursive: true });
		}
	}
	private context(id: string) {
		const context = this.contexts.get(id);
		if (!context)
			throw new Error("Open the repository context after server startup");
		return context;
	}
	private async contextBinding(id: string) {
		const binding = join(
			this.stateDirectory,
			"contexts",
			`${z.uuid().parse(id)}.json`,
		);
		try {
			const info = await lstat(binding);
			if (!info.isFile() || info.isSymbolicLink() || info.size > 8192)
				throw new Error("Invalid context binding");
			return z
				.strictObject({ directory: z.string(), remote: identifier })
				.parse(JSON.parse(await readFile(binding, "utf8")));
		} catch (error) {
			if (error instanceof Error && "code" in error && error.code === "ENOENT")
				return null;
			throw error;
		}
	}
	private async restoreClaimContext(run: Run, signal?: AbortSignal) {
		const active = this.contexts.get(run.id);
		if (active) return active;
		const recorded = await this.contextBinding(run.id);
		if (!recorded) throw new Error("Recorded worktree binding required");
		await this.verifySource(run, recorded, signal, "heartbeat");
		this.contexts.set(run.id, recorded);
		return recorded;
	}
	async verifySource(
		run: Run,
		context = this.context(run.id),
		signal?: AbortSignal,
		mode: "frozen" | "heartbeat" = "frozen",
	) {
		const marker = await lstat(join(context.directory, ".git"));
		if (!marker.isFile() || marker.isSymbolicLink())
			throw new Error("Linked isolated worktree required");
		const git = (...args: string[]) =>
			this.process("git", args, context.directory, signal);
		const top = await this.withProcessSlot(
			(abort) => gitRoot(context.directory, abort),
			signal,
		);
		if (top !== context.directory)
			throw new Error("Repository context mismatch");
		const fetch = await git("remote", "get-url", "--all", context.remote);
		const push = await git(
			"remote",
			"get-url",
			"--push",
			"--all",
			context.remote,
		);
		if (!matchesGitHubRemote(run.repo, fetch, push)) {
			throw new Error("Remote identity mismatch");
		}
		const checkoutHead = await git("rev-parse", "HEAD");
		if (mode === "frozen" && checkoutHead !== run.revision.head)
			throw new ChangedCheckout(
				`checkout HEAD changed to ${checkoutHead.slice(0, 12)}`,
				checkoutHead,
			);
		if (checkoutHead.length !== run.revision.base.length)
			throw new Error(
				"Use a full base commit in the checkout's Git object format.",
			);
		await git("cat-file", "-e", `${run.revision.base}^{commit}`);
		await git("merge-base", "--is-ancestor", run.revision.base, "HEAD");
		await git("merge-base", "--is-ancestor", run.deliveryBranch, "HEAD");
		if (
			["main", run.targetBranch ?? "main"].includes(
				await git("branch", "--show-current"),
			)
		)
			throw new Error("Isolated run branch required");
		if (mode === "frozen" && (await git("status", "--porcelain")))
			throw new ChangedCheckout(
				"worktree has edits after the recorded revision",
				checkoutHead,
			);
	}
	async open(
		run: Run,
		directory: string,
		remote: string,
		generation: number | null,
		signal?: AbortSignal,
	) {
		if (this.mutating)
			throw new Error("Mutation in progress; preserve its receipt");
		run = runSchema.parse(run);
		if (!isAbsolute(directory))
			throw new Error("Explicit absolute repository directory required");
		identifier.parse(remote);
		if (run.projectURL !== null) projectNumber(run.projectURL);
		const context = { directory: await realpath(directory), remote };
		await this.verifySource(run, context, signal);
		const access = await projectAccess(context.directory, this.writesEnabled);
		checkWorkflow(run, access);
		const previous = await this.contextBinding(run.id);
		if (
			previous &&
			(previous.directory !== context.directory || previous.remote !== remote)
		)
			throw new Error("Recorded worktree binding changed");
		if (generation === null) {
			if (access.workflows && !run.workflow)
				throw new Error("Select the workflow requested for this run.");
			if (run.phase !== "preparing" && run.phase !== "blocked")
				throw new Error("New runs begin in preparation");
			if (run.evidence.some((e) => e.receipt))
				throw new Error(
					"Import verified receipts through the verification tool",
				);
			if (run.mainDelivery)
				throw new Error("Main delivery must come from verified reconciliation");
			if (fingerprint(run.criteria) !== run.revision.criteriaHash)
				throw new Error("Criteria fingerprint mismatch");
			await this.store.write(run, null);
		} else {
			const current = await this.store.read(run.id);
			if (
				run.evidence.some(
					(e) =>
						e.receipt &&
						!current.run.evidence.some(
							(old) => old.id === e.id && fingerprint(old) === fingerprint(e),
						),
				)
			)
				throw new Error(
					"Import verified receipts through the verification tool",
				);
			if (
				!sameRevision(current.run.revision, run.revision) &&
				current.delegations.some(
					(entry) =>
						entry.assignment.access === "write" &&
						!entry.result &&
						sameRevision(entry.assignment.revision, current.run.revision),
				)
			)
				throw new Error(
					"Account for the current writer before changing the source freeze",
				);
			if (current.run.phase !== run.phase)
				throw new Error("Use the gated phase transition tool");
			if (current.generation !== generation)
				throw new Error("State generation changed");
			if ((current.run.targetBranch ?? "main") !== (run.targetBranch ?? "main"))
				throw new Error("Integration branch is immutable.");
			if (current.run.workflow !== run.workflow)
				throw new Error("Run workflow is immutable.");
			if (
				JSON.stringify(current.run.mergeQueue) !==
				JSON.stringify(run.mergeQueue)
			)
				throw new Error("Merge queue policy is immutable.");
			if (current.run.deliveryMode !== run.deliveryMode)
				throw new Error("Run delivery mode is immutable.");
			for (const field of [
				"repo",
				"projectURL",
				"scope",
				"deliveryBranch",
				"authority",
			] as const) {
				if (fingerprint(current.run[field]) !== fingerprint(run[field]))
					throw new Error("Run scope/authority is immutable");
			}
			if (
				JSON.stringify(current.run.mainDelivery) !==
				JSON.stringify(run.mainDelivery)
			) {
				throw new Error("Main delivery must come from verified reconciliation");
			}
			if (fingerprint(run.criteria) !== run.revision.criteriaHash)
				throw new Error("Criteria fingerprint mismatch");
			await this.store.write(run, generation);
			await this.store.recover(run.id);
		}
		if (!previous) {
			await writeFile(
				join(this.stateDirectory, "contexts", `${run.id}.json`),
				JSON.stringify(context),
				{
					flag: "wx",
					mode: 0o600,
				},
			);
		}
		this.contexts.set(run.id, context);
		return this.store.read(run.id);
	}
	async recordVerification(
		id: string,
		generation: number,
		receiptId: string,
		signal?: AbortSignal,
	) {
		if (this.mutating) throw new Error("Wait for the current mutation");
		const doc = await this.store.read(id);
		await this.verifySource(doc.run, undefined, signal);
		const evidence = await verificationEvidence(
			this.stateDirectory,
			this.context(id).directory,
			doc.run,
			receiptId,
		);
		const previous = doc.run.evidence.find((e) => e.id === receiptId);
		if (previous) {
			if (previous.receipt?.digest !== evidence.receipt.digest)
				throw new Error("Conflicting receipt");
			return { evidence: previous, generation: doc.generation };
		}
		const run = runSchema.parse({
			...doc.run,
			evidence: [...doc.run.evidence, evidence],
		});
		if (generation !== doc.generation)
			throw new Error("State generation changed");
		const next = await this.store.write(run, generation);
		return { evidence, generation: next.generation };
	}
	async access(root: string) {
		const access = await projectAccess(root, this.writesEnabled);
		return {
			...access,
			schemaVersion: 1,
			...(access.tracker === "local" && !access.workflows?.length
				? {
						localChecks:
							"writesEnabled covers Umpire workflows only. Use workspace tools for authorized local edits. Read named files together once. On resume, check status first. Reuse matching passes, leave unaffected files untouched and recheck changed inputs. Preserve assertions and verify the final edit.",
					}
				: {}),
		};
	}
	async capabilities(root?: string) {
		const results: Record<string, boolean> = {};
		for (const [name, probe] of Object.entries(prerequisiteTools)) {
			try {
				const [executable, ...args] = probe.command;
				const output = await this.process(
					executable,
					args,
					tmpdir(),
					undefined,
					undefined,
					10000,
				);
				results[name] = !("accepts" in probe) || probe.accepts(output);
			} catch {
				results[name] = false;
			}
		}
		return {
			prerequisites: results,
			schemaVersion: 1,
			...(root
				? await projectAccess(root, this.writesEnabled)
				: { writesEnabled: this.writesEnabled }),
			hostCapabilities:
				"Supply observed native tool capabilities in the run; no client support is inferred.",
			notice:
				"No credential files or raw authentication diagnostics are returned.",
		};
	}
	async snapshot(id: string, kind: "claims" | "project", signal?: AbortSignal) {
		const { run } = await this.store.read(id);
		const context = this.context(id);
		let args = ["claims", "--repo", run.repo];
		if (kind === "project") {
			const p = projectNumber(selectedProject(run));
			const project = object.parse(
				JSON.parse(
					await this.process(
						"gh",
						[
							"project",
							"view",
							p.number,
							"--owner",
							p.owner,
							"--format",
							"json",
						],
						context.directory,
						signal,
					),
				),
			);
			args = ["project", "--id", identifier.parse(project.id)];
		}
		const raw = await this.helper("gh_snapshot.mjs", args, context, signal);
		snapshotSchema.parse(raw);
		return raw;
	}
	private async claimStatus(
		context: Context,
		resource: string,
		signal?: AbortSignal,
	) {
		const raw = await this.helper(
			"claim.mjs",
			["status", "--remote", context.remote, "--resource", resource],
			context,
			signal,
		);
		if (raw === null) return null;
		return this.validateClaim(resource, raw);
	}
	private validateClaim(resource: string, raw: unknown) {
		const claim = helperClaim.parse(raw);
		if (
			claim.resource !== resource ||
			Date.parse(claim.updated_at) > Date.now() ||
			Date.parse(claim.expires_at) < Date.parse(claim.updated_at) ||
			claim.scope.some(
				(v) => v.startsWith("/") || v.includes("://") || v.includes(".."),
			)
		) {
			throw new Error("Invalid claim observation");
		}
		return claim;
	}
	private async claimStatuses(
		context: Context,
		resources: string[],
		signal?: AbortSignal,
	) {
		if (resources.length === 1) {
			const resource = resources[0];
			const claim = await this.claimStatus(context, resource, signal);
			return new Map(claim ? [[resource, claim]] : []);
		}
		const raw = object.parse(
			await this.helper(
				"claim.mjs",
				[
					"batch-status",
					"--remote",
					context.remote,
					...resources.flatMap((resource) => ["--resource", resource]),
				],
				context,
				signal,
			),
		);
		return new Map(
			Object.entries(raw).map(([key, value]) => {
				if (!resources.includes(key))
					throw new Error("Unexpected claim observation");
				return [key, this.validateClaim(key, value)] as const;
			}),
		);
	}
	private async liveOwnership(run: Run, signal?: AbortSignal) {
		const context = this.context(run.id);
		const claims = await this.claimStatuses(
			context,
			run.requiredClaims,
			signal,
		);
		const expiries: number[] = [];
		for (const resource of run.requiredClaims) {
			const expected = run.claims.find((c) => c.resource === resource);
			const actual = claims.get(resource);
			if (
				!expected ||
				!actual ||
				actual.state !== "active" ||
				actual.run !== run.id ||
				actual.token !== expected.token ||
				Date.parse(actual.expires_at) <= Date.now()
			) {
				throw new Error("Current ownership required");
			}
			expiries.push(Date.parse(actual.expires_at));
		}
		const dispatchBefore = Math.min(...expiries) - 30000;
		if (dispatchBefore <= Date.now()) {
			throw new Error("Renew ownership before bounded dispatch");
		}
		return dispatchBefore;
	}
	private async verifyOperationSource(
		run: Run,
		payload: Payload,
		signal?: AbortSignal,
	) {
		// Check the helper's acquisition contract again for previously prepared receipts.
		if (
			payload.kind !== "project-update" &&
			payload.action === "acquire" &&
			(runScopeURL(run).length > 200 ||
				payload.scopes.some(
					(scope) =>
						scope.startsWith("\\") ||
						scope.includes("\0") ||
						/[\uD800-\uDFFF]/u.test(scope),
				))
		)
			throw new Error("Invalid claim acquisition metadata");
		const heartbeat =
			payload.kind !== "project-update" && payload.action === "renew";
		if (heartbeat && !this.contexts.has(run.id)) {
			await this.restoreClaimContext(run, signal);
			return;
		}
		await this.verifySource(
			run,
			undefined,
			signal,
			heartbeat ? "heartbeat" : "frozen",
		);
	}
	async prepare(
		id: string,
		generation: number,
		operationId: string,
		payload: Payload,
		signal?: AbortSignal,
	) {
		if (this.mutating)
			throw new Error("Mutation in progress; preserve its receipt");
		const existing = await this.store.read(id);
		const { run } = existing;
		payload = operationPayloadSchema.parse(payload);
		const duplicate = existing.operations.find((v) => v.id === operationId);
		if (duplicate) {
			if (duplicate.payloadHash !== fingerprint(payload))
				throw new Error("Conflicting operation identity");
			return existing;
		}
		await this.verifyOperationSource(run, payload, signal);
		if (
			payload.kind === "claim" &&
			(payload.remote !== this.context(id).remote ||
				!run.requiredClaims.includes(payload.resource) ||
				(payload.action === "acquire"
					? payload.expect !== null
					: payload.expect === null))
		) {
			throw new Error(
				"Claim is outside declared resources or expected-token contract",
			);
		}
		if (payload.kind === "project-update") {
			selectedProject(run);
			if (payload.fromOptionId === payload.toOptionId)
				throw new Error(
					"Already-matching values are planner no-ops, not executable operations",
				);
		}
		if (
			payload.kind === "claim-batch" &&
			(payload.remote !== this.context(id).remote ||
				payload.claims.some(
					(claim) =>
						!run.requiredClaims.includes(claim.resource) ||
						(payload.action !== "acquire" && claim.expect === null),
				))
		)
			throw new Error(
				"Claim batch is outside declared resources or expected-token contract",
			);
		const before =
			payload.kind === "claim"
				? await this.claimStatus(this.context(id), payload.resource, signal)
				: null;
		const expected =
			payload.kind === "claim"
				? JSON.stringify(before ? claimSnapshot(before) : null)
				: payload.kind === "claim-batch"
					? "Exact current claim tokens and atomic push required"
					: "Exact current project binding required";
		const operation: Operation = {
			attempts: 0,
			expected,
			id: operationId,
			kind: payload.kind,
			payload,
			payloadHash: fingerprint(payload),
			revision: run.revision,
			runId: id,
			schemaVersion: 1,
			status: "prepared",
			updatedAt: new Date().toISOString(),
		};
		return this.store.prepare(id, generation, operation);
	}
	private async projectBinding(
		run: Run,
		payload: Extract<Payload, { kind: "project-update" }>,
		signal?: AbortSignal,
	) {
		return z
			.strictObject({ optionId: identifier.nullable() })
			.parse(
				await this.helper(
					"gh_snapshot.mjs",
					[
						"project-binding",
						`--project-id=${payload.projectId}`,
						`--item-id=${payload.itemId}`,
						`--field-id=${payload.fieldId}`,
						`--project-url=${selectedProject(run)}`,
						`--content-url=${payload.contentURL}`,
						`--repo=${run.repo}`,
						`--field-name=${payload.fieldName}`,
						`--option-name=${payload.optionName}`,
						`--option-id=${payload.toOptionId}`,
					],
					this.context(run.id),
					signal,
				),
			);
	}
	async execute(
		id: string,
		generation: number,
		operationId: string,
		signal?: AbortSignal,
	) {
		signal = AbortSignal.any([
			AbortSignal.timeout(180000),
			...(signal ? [signal] : []),
		]);
		if (this.mutating) throw new Error("Another mutation is active");
		this.mutating = true;
		let started = false;
		try {
			const bound = this.contexts.get(id) ?? (await this.contextBinding(id));
			if (!bound) throw new Error("Recorded worktree binding required");
			const access = await projectAccess(bound.directory, this.writesEnabled);
			if (!access.writesEnabled)
				throw new Error(
					"Run project setup to enable the selected GitHub workflows.",
				);
			let doc = await this.store.read(id);
			checkWorkflow(doc.run, access);
			const op = doc.operations.find((v) => v.id === operationId);
			if (doc.generation !== generation)
				throw new Error("State generation changed");
			if (op?.status !== "prepared")
				throw new Error("Operation is not prepared; read back before retry");
			if (op.payload.kind !== "project-update" && op.payload.action === "renew")
				await this.restoreClaimContext(doc.run, signal);
			if (
				doc.operations.some(
					(v) =>
						v.id !== operationId && ["running", "uncertain"].includes(v.status),
				)
			) {
				throw new Error("Resolve dispatched operations before another write");
			}
			const payload = op.payload;
			await this.verifyOperationSource(doc.run, payload, signal);
			const context = this.context(id);
			let dispatchBefore = 0;
			if (payload.kind === "claim") {
				const current = await this.claimStatus(
					context,
					payload.resource,
					signal,
				);
				if (payload.action === "acquire") {
					if (current?.state === "active")
						throw new Error("Claim occupied, including expired ownership");
				} else if (
					!current ||
					current.run !== id ||
					current.token !== payload.expect ||
					current.state !== "active"
				) {
					throw new Error("Claim owner/token changed");
				}
			} else if (payload.kind === "project-update") {
				await this.liveOwnership(doc.run, signal);
				const issue = new RegExp(
					`^https://github[.]com/${doc.run.repo.replace(/[.]/g, "[.]")}/issues/([1-9][0-9]*)$`,
				).exec(payload.contentURL);
				if (!issue)
					throw new Error(
						"Executable project updates require a canonical issue",
					);
				const target = object.parse(
					JSON.parse(
						await this.process(
							"gh",
							["api", `repos/${doc.run.repo}/issues/${issue[1]}`],
							context.directory,
							signal,
						),
					),
				);
				const issueResource = `issue-${z.number().int().positive().parse(target.id)}`;
				if (!doc.run.requiredClaims.includes(issueResource))
					throw new Error("Target issue is not owned");
				if (
					!(await this.acceptanceGate(doc.run, doc.delegations, "reconciling"))
						.ready
				)
					throw new Error("Acceptance gate is incomplete");
				if (
					!doc.run.mainDelivery ||
					!sameRevision(doc.run.mainDelivery.acceptedRevision, doc.run.revision)
				) {
					throw new Error(
						"Project-field execution is a post-main reconciliation operation",
					);
				}
				const binding = await this.projectBinding(doc.run, payload, signal);
				if (binding.optionId !== payload.fromOptionId)
					throw new Error("Project value changed");
				await this.verifySource(doc.run, undefined, signal);
				dispatchBefore = await this.liveOwnership(doc.run, signal);
			}
			doc = await this.store.operation(id, doc.generation, op.id, "running");
			started = true;
			if (payload.kind === "claim") {
				const args = [
					payload.action,
					"--remote",
					context.remote,
					"--resource",
					payload.resource,
					"--run",
					id,
				];
				if (payload.expect) args.push("--expect", payload.expect);
				if (payload.action === "acquire") {
					args.push("--project", runScopeURL(doc.run));
					for (const scope of payload.scopes) args.push(`--scope=${scope}`);
				}
				await this.helper("claim.mjs", args, context, signal);
			} else if (payload.kind === "claim-batch") {
				const { action, claims, scopes } = payload;
				const receipt = this.claimReceipt(id, op.id);
				const readback = await this.withInputs(
					{
						request: {
							action,
							claims,
							run: id,
							...(action === "acquire" && {
								project: runScopeURL(doc.run),
								scope: scopes,
							}),
						},
					},
					(root) =>
						this.helper(
							"claim.mjs",
							[
								"batch",
								"--remote",
								context.remote,
								"--request",
								join(root, "request.json"),
								"--receipt",
								receipt,
							],
							context,
							signal,
						),
				);
				return await this.recordClaimBatch(doc, op, readback);
			} else {
				// The journal write can consume the remaining dispatch window.
				if (Date.now() >= dispatchBefore) {
					await this.store.operation(id, doc.generation, op.id, "failed");
					throw new Error("Renew ownership before bounded dispatch");
				}
				await this.process(
					"gh",
					[
						"project",
						"item-edit",
						"--id",
						payload.itemId,
						"--project-id",
						payload.projectId,
						"--field-id",
						payload.fieldId,
						"--single-select-option-id",
						payload.toOptionId,
					],
					context.directory,
					signal,
					undefined,
					10000,
				);
			}
			return await this.readback(id, op.id, signal, true);
		} catch (error) {
			if (started) {
				const current = await this.store.read(id);
				const op = current.operations.find((v) => v.id === operationId);
				if (op?.status === "running") {
					const rejectedBeforeDispatch =
						op.payload.kind === "claim-batch" &&
						error instanceof ProcessFailure &&
						error.reason === "exit" &&
						(await this.claimReceiptMissing(id, op.id));
					await this.store.operation(
						id,
						current.generation,
						operationId,
						rejectedBeforeDispatch ? "failed" : "uncertain",
						rejectedBeforeDispatch
							? {
									batchId: null,
									claims: [],
									kind: "claim-batch",
									leaseGap: false,
									observedAt: new Date().toISOString(),
								}
							: undefined,
					);
				}
			}
			throw error;
		} finally {
			this.mutating = false;
		}
	}
	private claimReceipt(runId: string, operationId: string) {
		return join(
			this.stateDirectory,
			"claim-receipts",
			`${z.uuid().parse(runId)}--${z.uuid().parse(operationId)}.json`,
		);
	}
	private async claimReceiptMissing(runId: string, operationId: string) {
		try {
			await lstat(this.claimReceipt(runId, operationId));
			return false;
		} catch (error) {
			return (
				error instanceof Error && "code" in error && error.code === "ENOENT"
			);
		}
	}
	private recordClaimBatch(
		doc: Awaited<ReturnType<RunStore["read"]>>,
		op: Operation,
		raw: unknown,
	) {
		const readback = claimBatchResult.parse(raw);
		const claims = readback.claims.map((claim) =>
			normalizedClaim(this.validateClaim(claim.resource, claim)),
		);
		return this.store.operation(
			doc.run.id,
			doc.generation,
			op.id,
			"succeeded",
			{
				batchId: readback.batchId,
				claims,
				kind: "claim-batch",
				leaseGap: readback.leaseGap,
				observedAt: new Date().toISOString(),
			},
		);
	}
	async readback(
		id: string,
		operationId: string,
		signal?: AbortSignal,
		internal = false,
	) {
		if (this.mutating && !internal)
			throw new Error("Wait for the active mutation before readback");
		const doc = await this.store.read(id);
		const op = doc.operations.find((v) => v.id === operationId);
		if (!op || !["running", "uncertain"].includes(op.status))
			throw new Error("No dispatched operation to reconcile");
		const payload = op.payload;
		if (payload.kind === "claim-batch") {
			const receipt = this.claimReceipt(id, op.id);
			if (await this.claimReceiptMissing(id, op.id)) {
				if (op.status === "running")
					await this.store.operation(
						id,
						doc.generation,
						operationId,
						"uncertain",
					);
				throw new Error(
					"Claim batch receipt unavailable; resolve the original executor before retrying",
				);
			}
			const context = await this.restoreClaimContext(doc.run, signal);
			const result = await this.helper(
				"claim.mjs",
				["batch-readback", "--remote", context.remote, "--receipt", receipt],
				context,
				signal,
			);
			return this.recordClaimBatch(doc, op, result);
		}
		let observation: NonNullable<Operation["observation"]>;
		let success: boolean;
		if (payload.kind === "claim") {
			const actual = await this.claimStatus(
				await this.restoreClaimContext(doc.run, signal),
				payload.resource,
				signal,
			);
			const { token } = actual ?? { token: null };
			observation = {
				expiresAt: actual?.expires_at,
				kind: "claim",
				observedAt: new Date().toISOString(),
				resource: payload.resource,
				runId: actual?.run ?? null,
				state: actual?.state ?? "absent",
				token,
			};
			success =
				actual?.run === id &&
				(payload.action === "release"
					? actual.state === "released"
					: actual.state === "active" && actual.token !== payload.expect);
		} else {
			const actual = await this.projectBinding(doc.run, payload, signal);
			observation = {
				fieldId: payload.fieldId,
				itemId: payload.itemId,
				kind: "project-update",
				observedAt: new Date().toISOString(),
				optionId: actual.optionId,
				projectId: payload.projectId,
			};
			success = actual.optionId === payload.toOptionId;
		}
		if (!success && op.status === "uncertain") {
			return this.store.write(
				doc.run,
				doc.generation,
				doc.operations.map((v) =>
					v.id === operationId ? { ...v, observation } : v,
				),
			);
		}
		return this.store.operation(
			id,
			doc.generation,
			operationId,
			success ? "succeeded" : "uncertain",
			observation,
		);
	}
	async planUpdates(
		id: string,
		projectId: string,
		snapshot: unknown,
		updates: unknown,
		signal?: AbortSignal,
	) {
		selectedProject((await this.store.read(id)).run);
		return this.withInputs({ snapshot, updates }, (root) =>
			this.helper(
				"project_update_plan.mjs",
				[
					"--snapshot",
					join(root, "snapshot.json"),
					"--project-id",
					identifier.parse(projectId),
					"--updates",
					join(root, "updates.json"),
				],
				this.context(id),
				signal,
			),
		);
	}
	async reconcile(
		id: string,
		parentNumber: number,
		signal?: AbortSignal,
		members?: z.infer<typeof queueMembers>,
		groupBase?: string,
	) {
		const doc = await this.store.read(id);
		if (doc.run.workflow === "intake")
			throw new Error("Intake has no parent delivery to reconcile.");
		const context = this.context(id);
		await this.verifySource(doc.run, context, signal);
		if (doc.run.mergeQueue) {
			const selected = queueMembers.parse(members);
			const base = sha.parse(groupBase);
			if (
				base.length !== doc.run.revision.head.length ||
				selected.some(
					({ head, groupHead }) =>
						head.length !== base.length || groupHead.length !== base.length,
				)
			)
				throw new Error(
					"Use the checkout's Git object format for all queue commits.",
				);
			await this.process(
				"git",
				["merge-base", "--is-ancestor", doc.run.revision.base, base],
				context.directory,
				signal,
			);
			const primary = selected.find((member) => member.number === parentNumber);
			if (primary?.head !== doc.run.revision.head)
				throw new Error("Queue membership differs from the accepted PR head.");
			const target = doc.run.targetBranch ?? "main";
			const plan = {
				base,
				members: selected,
				primary: parentNumber,
				repo: doc.run.repo,
				targetBranch: target,
				...doc.run.mergeQueue,
			};
			const proof = object.parse(
				await this.withInputs({ plan }, (root) =>
					this.helper(
						"merge_queue.mjs",
						["--plan", join(root, "plan.json")],
						context,
						signal,
					),
				),
			);
			if (proof.state !== "landed")
				return { generation: doc.generation, proof };
			const groupHead = selected[selected.length - 1].groupHead;
			const fetched = await this.process(
				"git",
				[
					"rev-parse",
					"--verify",
					`refs/remotes/${context.remote}/${target}^{commit}`,
				],
				context.directory,
				signal,
			);
			if (fetched !== proof.fetchedTarget)
				throw new Error(
					"Refresh the selected target ref before recording queue delivery.",
				);
			await this.process(
				"git",
				["merge-base", "--is-ancestor", groupHead, fetched],
				context.directory,
				signal,
			);
			const parentURL = `https://github.com/${doc.run.repo}/pull/${parentNumber}`;
			const mainDelivery = {
				acceptedRevision: doc.run.revision,
				fetchedTarget: fetched,
				targetBranch: target,
				...(target === "main" ? { fetchedMain: fetched } : {}),
				mergeCommit: primary.groupHead,
				parentURL,
				proofSource: parentURL,
				queue: {
					activityId: proof.activityId,
					base,
					checks: proof.checks,
					entries: proof.members,
					groupHead,
					members: selected,
					queueId: proof.queueId,
				},
			};
			const state = await this.store.write(
				runSchema.parse({ ...doc.run, mainDelivery }),
				doc.generation,
			);
			return { generation: state.generation, proof };
		}
		if (members || groupBase)
			throw new Error("Queue reconciliation requires a frozen queue policy.");
		const acceptedTree = await this.process(
			"git",
			["rev-parse", `${doc.run.revision.head}^{tree}`],
			context.directory,
			signal,
		);
		const pr = JSON.parse(
			await this.process(
				"gh",
				[
					"pr",
					"view",
					String(parentNumber),
					"--repo",
					doc.run.repo,
					"--json",
					"number,url,state,headRefOid,baseRefName,mergeCommit,mergedAt",
				],
				context.directory,
				signal,
			),
		);
		const accepted = {
			acceptedBase: doc.run.revision.base,
			acceptedHead: doc.run.revision.head,
			acceptedTree,
			baseBranch: doc.run.targetBranch ?? "main",
			prNumber: parentNumber,
			repo: doc.run.repo,
			schemaVersion: 1,
		};
		const proof = object.parse(
			await this.withInputs({ accepted, pr }, (root) =>
				this.helper(
					"delivery_proof.mjs",
					[
						"--repo-dir",
						context.directory,
						"--remote",
						context.remote,
						"--pr-json",
						join(root, "pr.json"),
						"--accepted",
						join(root, "accepted.json"),
					],
					context,
					signal,
				),
			),
		);
		// Helper proof remains offline with respect to main; the operator must fetch the verified remote explicitly.
		const binding = object.parse(proof.savedPullRequest);
		const merge = object.parse(binding.mergeCommit);
		const mainDelivery = {
			acceptedRevision: doc.run.revision,
			fetchedTarget: z.string().parse(proof.observedFetchedTarget),
			targetBranch: accepted.baseBranch,
			...(accepted.baseBranch === "main"
				? { fetchedMain: z.string().parse(proof.observedFetchedMain) }
				: {}),
			mergeCommit: z.string().parse(merge.oid),
			parentURL: z.string().parse(binding.url),
			proofSource: z.string().parse(binding.url),
		};
		const state = await this.store.write(
			runSchema.parse({ ...doc.run, mainDelivery }),
			doc.generation,
		);
		return {
			accepted,
			generation: state.generation,
			notice:
				"Historical main delivery only; live acceptance, ownership and deployment remain separate.",
			proof,
		};
	}
	async setPhase(id: string, generation: number, phase: Run["phase"]) {
		if (this.mutating)
			throw new Error("Mutation in progress; preserve its receipt");
		const doc = await this.store.read(id);
		if (
			doc.operations.some((v) => ["running", "uncertain"].includes(v.status))
		) {
			throw new Error("Resolve dispatched operations before advancing phase");
		}
		if (doc.generation !== generation)
			throw new Error("State generation changed");
		const pending = assignmentBlockers(doc.run, doc.delegations, phase);
		if (pending.length) throw new Error(pending.join("; "));
		await this.verifySource(doc.run);
		if (
			[
				"implementing",
				"integrating",
				"handoff",
				"reconciling",
				"complete",
			].includes(phase)
		) {
			await this.liveOwnership(doc.run);
		}
		if (["integrating", "handoff", "reconciling", "complete"].includes(phase)) {
			const gaps = await receiptBlockers(this.stateDirectory, doc.run);
			if (gaps.length) throw new Error(gaps.join("; "));
		}
		return this.store.write(
			transition(doc.run, phase, Date.now(), doc.delegations),
			generation,
		);
	}
	async assign(id: string, generation: number, assignment: Assignment) {
		if (this.mutating)
			throw new Error("Mutation in progress; preserve its receipt");
		const doc = await this.store.read(id);
		await this.verifySource(doc.run);
		const plan = dispatch(doc.run, assignment);
		if (assignment.access === "write") await this.liveOwnership(doc.run);
		const state = await this.store.assign(id, generation, assignment);
		return { generation: state.generation, plan };
	}
	async recordResult(id: string, generation: number, result: AgentResult) {
		if (this.mutating)
			throw new Error("Mutation in progress; preserve its receipt");
		const doc = await this.store.read(id);
		const assignment = doc.delegations.find(
			(v) => v.assignment.id === result.assignmentId,
		)?.assignment;
		if (!assignment) throw new Error("Unknown assignment");
		const collection = collect(doc.run, assignment, result);
		const state = await this.store.recordResult(id, generation, result);
		return { collection, generation: state.generation };
	}
	async checkReadiness(
		input: {
			id: string;
			target:
				| { kind: "checkout"; directory: string; projectURL: string | null }
				| { kind: "delivery"; runId: string };
			executor: ReadinessReport["executor"];
			returned?: { role: Role; fingerprint: string; citations: string[] };
		},
		signal: AbortSignal,
	) {
		if (!this.readiness) throw new Error("Open the delivery journal.");
		const target = input.target;
		signal.throwIfAborted();
		const capture =
			target.kind === "checkout"
				? (check: AbortSignal) =>
						checkoutSource(input.id, target.directory, target.projectURL, check)
				: async (check: AbortSignal) =>
						deliverySource(await this.inspect(target.runId, check));
		const cite =
			input.executor === "workflow-agent"
				? durableSpecialist(this.readiness.directory, input.id)
				: undefined;
		return this.readiness.run(
			input.id,
			capture,
			input.executor,
			signal,
			cite,
			input.returned,
		);
	}

	async cancelReadiness(id: string) {
		if (!this.readiness) throw new Error("Open the delivery journal.");
		return this.readiness.cancel(id);
	}

	private async acceptanceGate(
		run: Run,
		entries: Delegation[],
		phase: Run["phase"],
	) {
		const gate = diagnose(run, Date.now(), entries, phase);
		gate.blockers.push(...(await receiptBlockers(this.stateDirectory, run)));
		gate.ready = gate.blockers.length === 0;
		return gate;
	}
	async inspect(id: string, signal?: AbortSignal) {
		const doc = await this.store.read(id);
		const run = doc.run;
		// This view assesses technical acceptance. Include earlier decisions and any later phase now due.
		const gate = await this.acceptanceGate(
			run,
			doc.delegations,
			acceptancePhase(run),
		);
		let source: { matches: boolean; checkedAt: string } | null = null;
		let comparisonHead = run.revision.head;
		let sourceIssue: string | undefined = "checkout revision is unverified";
		if (this.contexts.has(id)) {
			try {
				await this.verifySource(
					run,
					undefined,
					AbortSignal.any([
						AbortSignal.timeout(15000),
						...(signal ? [signal] : []),
					]),
				);
				source = { checkedAt: new Date().toISOString(), matches: true };
				sourceIssue = undefined;
			} catch (error) {
				if (error instanceof ChangedCheckout) {
					sourceIssue = error.message;
					comparisonHead = error.head;
				}
				source = { checkedAt: new Date().toISOString(), matches: false };
			}
		}
		if (!source?.matches) {
			gate.ready = false;
			gate.blockers.push(
				"Local source freeze is unavailable or changed; reopen the current run context",
			);
		}
		const outstanding = doc.operations.filter((v) =>
			["running", "uncertain"].includes(v.status),
		);
		if (outstanding.length) {
			gate.ready = false;
			gate.blockers.push("Dispatched operations require terminal readback");
		}
		const blockers = gate.blockers.slice(0, 300).map((raw) => {
			const message = String(redactInspector(raw));
			return message.length > 2000 ? `${message.slice(0, 1999)}…` : message;
		});
		if (gate.blockers.length > 300)
			blockers[299] = `Showing 299 of ${gate.blockers.length} blockers. Resolve these and refresh.`;
		return inspectorSchema.parse(
			redactInspector({
				assignments: doc.delegations.map(({ assignment, result }) => ({
					decision: assignment.decision,
					gaps: result?.gaps ?? [],
					id: assignment.id,
					question: assignment.question,
					review: result?.review,
					role: assignment.role,
					status:
						!source?.matches || !sameRevision(assignment.revision, run.revision)
							? "stale"
							: (result?.status ?? "awaiting"),
					summary: result?.summary ?? null,
				})),
				criteria: run.criteria.map((criterion) => {
					const { all, latest, tied } = criterionObservations(
						run,
						criterion.id,
					);
					const observed = latest ?? all[0];
					const previousHead = observed?.revision.head;
					const blocker = gate.blockers.find((v) =>
						v.startsWith(`${criterion.id}:`),
					);
					return {
						...criterion,
						changesURL:
							previousHead && previousHead !== comparisonHead
								? `https://github.com/${run.repo}/compare/${previousHead}..${comparisonHead}`
								: undefined,
						freshness: tied
							? "Simultaneous observations. Repeat this check."
							: checkFreshness(
									criterion,
									observed,
									run.revision,
									sourceIssue,
									blocker,
								),
						status: !criterion.required
							? "optional"
							: !source?.matches || blocker
								? "needs-evidence"
								: "satisfied",
					};
				}),
				dependencies: run.dependencies,
				evidence: run.evidence,
				gate: { ...gate, blockers },
				generation: doc.generation,
				mainDelivery: run.mainDelivery
					? {
							mergeCommit: run.mainDelivery.mergeCommit,
							parentURL: run.mainDelivery.parentURL,
							targetBranch: run.targetBranch ?? "main",
						}
					: null,
				notice:
					"Stored observations; GitHub owns delivery status. Refresh live resources before decisions.",
				observedAt: new Date().toISOString(),
				operations: doc.operations.map(
					({ id: operationId, kind, status, attempts }) => ({
						attempts,
						id: operationId,
						kind,
						status,
					}),
				),
				ownership: run.claims.map(({ resource, state, expiresAt }) => ({
					expiresAt,
					resource,
					state,
				})),
				parentMerge: run.authority.parentMerge,
				phase: run.phase,
				projectURL: run.projectURL,
				repo: run.repo,
				revision: run.revision,
				runId: id,
				schemaVersion: 1,
				scope: run.scope,
				source,
			}),
		);
	}
}
