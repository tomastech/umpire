import { createHash, randomUUID } from "node:crypto";
import {
	lstat,
	mkdir,
	open,
	readdir,
	readFile,
	realpath,
	rename,
	unlink,
} from "node:fs/promises";
import { hostname } from "node:os";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
	type AgentResult,
	type Assignment,
	assignmentSchema,
	claimSchema,
	collect,
	decisionAnswered,
	evidenceLimit,
	type Operation,
	observationSchema,
	operationSchema,
	type Run,
	resultSchema,
	runSchema,
	sameRevision,
} from "@umpire/contracts/contracts";
import { z } from "zod";
import { isLeaseGap } from "./gates.ts";

// biome-ignore assist/source/useSortedKeys: Preserve the serialized journal envelope order.
const documentSchema = z.strictObject({
	schemaVersion: z.literal(1),
	generation: z.number().int().nonnegative(),
	run: runSchema,
	operations: z.array(operationSchema).max(256),
	delegations: z
		.array(
			z.strictObject({
				assignment: assignmentSchema,
				result: resultSchema.optional(),
			}),
		)
		.max(32)
		.default([]),
});

const verificationJournalSchema = documentSchema
	.pick({ delegations: true, run: true })
	.strip();

function validateAssignmentLedger({
	run,
	delegations,
}: z.infer<typeof verificationJournalSchema>) {
	const ids = new Set<string>();
	for (const { assignment, result } of delegations) {
		if (
			ids.has(assignment.id) ||
			assignment.runId !== run.id ||
			(result &&
				(result.runId !== run.id ||
					result.assignmentId !== assignment.id ||
					!sameRevision(result.revision, assignment.revision)))
		)
			throw new Error("Corrupt assignment ledger");
		ids.add(assignment.id);
		if (result && sameRevision(assignment.revision, run.revision))
			collect(run, assignment, result);
	}
}

export function parseVerificationJournal(input: unknown) {
	const value = verificationJournalSchema.parse(input);
	validateAssignmentLedger(value);
	return value;
}

export function fingerprint(value: unknown): string {
	return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function runScopeURL(run: Run) {
	return run.projectURL ?? `https://github.com/${run.repo}`;
}

export function applyClaimObservations(
	run: Run,
	confirmed: Run["claims"],
	leaseGap: boolean,
): Run {
	const keys = new Set(confirmed.map((claim) => claim.resource));
	const claims = [
		...run.claims.filter((claim) => !keys.has(claim.resource)),
		...confirmed,
	];
	if (!leaseGap || run.phase === "complete") return { ...run, claims };
	const evidence = [...run.evidence];
	for (const criterion of run.criteria.filter((value) => value.required)) {
		evidence.push({
			actor: "agent",
			conditions: "Lease gap: refresh eligibility and acceptance evidence",
			criterionId: criterion.id,
			id: `recovery-${randomUUID()}`,
			observedAt: new Date().toISOString(),
			result: "pending",
			revision: run.revision,
			schemaVersion: 1,
			source: runScopeURL(run),
		});
	}
	return { ...run, claims, evidence, phase: "blocked" };
}

const journalLimit = 2 * 1024 * 1024;

// Older journals could persist the renewed claim and all markers before the receipt.
function savedGap(run: Run, claim: Run["claims"][number], expiry: number) {
	if (
		run.phase !== "blocked" ||
		!run.claims.some((saved) => isDeepStrictEqual(saved, claim))
	)
		return false;
	return run.criteria
		.filter((c) => c.required)
		.every((c) => {
			const last = run.evidence.findLast(
				(e) => e.criterionId === c.id && sameRevision(e.revision, run.revision),
			);
			return last && isLeaseGap(last) && Date.parse(last.observedAt) >= expiry;
		});
}

function reserveRenewal(run: Run, operation: Operation, bytes: number) {
	const { payload, status } = operation;
	if (
		payload.kind === "project-update" ||
		payload.action !== "renew" ||
		(status !== "running" && status !== "uncertain")
	)
		return;
	const resources = payload.kind === "claim" ? [payload] : payload.claims;
	const required =
		run.phase === "complete"
			? 0
			: run.criteria.filter((c) => c.required).length;
	// Budget the readback and claim copies, plus a marker and a 4 KiB refresh per criterion.
	const reserve = 1024 * (1 + resources.length) + 8192 * required;
	if (
		run.evidence.length + 2 * required > evidenceLimit ||
		new Set([...run.claims, ...resources].map((c) => c.resource)).size > 100 ||
		bytes + reserve > journalLimit
	)
		throw new Error(
			"Insufficient journal capacity for renewal recovery and fresh evidence",
		);
}

export class RunStore {
	private owner = randomUUID();
	private root = "";
	private busy = false;
	private owns = false;
	async initialize(directory: string, recoverOwner?: string) {
		await mkdir(directory, { mode: 0o700, recursive: true });
		if ((await lstat(directory)).isSymbolicLink())
			throw new Error("State directory must not be a symlink");
		const root = await realpath(directory);
		const guardPath = join(root, "bootstrap.lock");
		const guard = await open(guardPath, "wx", 0o600);
		try {
			const ownerPath = join(root, "owner.lock");
			if (recoverOwner) {
				z.uuid().parse(recoverOwner);
				const info = await lstat(ownerPath);
				if (!info.isFile() || info.isSymbolicLink() || info.size > 1024)
					throw new Error("Invalid owner record");
				const previous = z
					.strictObject({
						host: z.string(),
						owner: z.uuid(),
						pid: z.number().int().positive(),
					})
					.parse(JSON.parse(await readFile(ownerPath, "utf8")));
				if (previous.owner !== recoverOwner || previous.host !== hostname())
					throw new Error("Owner recovery mismatch");
				let dead = false;
				try {
					process.kill(previous.pid, 0);
				} catch (error) {
					dead =
						error instanceof Error && "code" in error && error.code === "ESRCH";
				}
				if (!dead)
					throw new Error("Owner is live or uncertain; recovery blocked");
				await unlink(ownerPath);
			}
			const lock = await open(ownerPath, "wx", 0o600);
			try {
				await lock.writeFile(
					JSON.stringify({
						host: hostname(),
						owner: this.owner,
						pid: process.pid,
					}),
				);
			} finally {
				await lock.close();
			}
			this.root = root;
			this.owns = true;
		} finally {
			await guard.close();
			await unlink(guardPath);
		}
	}
	private path(id: string) {
		z.uuid().parse(id);
		if (!this.root) throw new Error("Store is not open");
		return join(this.root, `${id}.json`);
	}
	async read(id: string) {
		const file = this.path(id);
		const info = await lstat(file);
		if (!info.isFile() || info.isSymbolicLink() || info.size > journalLimit) {
			throw new Error("Invalid state file");
		}
		const value = documentSchema.parse(
			JSON.parse(await readFile(file, "utf8")),
		);
		if (value.run.id !== id) throw new Error("Stored run mismatch");
		validateAssignmentLedger(value);
		if (
			new Set(value.operations.map((v) => v.id)).size !==
				value.operations.length ||
			value.operations.some(
				(v) =>
					v.runId !== id ||
					v.kind !== v.payload.kind ||
					v.payloadHash !== fingerprint(v.payload),
			)
		)
			throw new Error("Corrupt operation ledger");
		return value;
	}
	async write(
		run: Run,
		expectedGeneration: number | null,
		operations?: Operation[],
		delegations?: Array<{ assignment: Assignment; result?: AgentResult }>,
	) {
		if (this.busy) throw new Error("Concurrent store write");
		this.busy = true;
		let temporary: string | undefined;
		try {
			runSchema.parse(run);
			const file = this.path(run.id);
			let generation = 0;
			let receiptOnly = false;
			if (expectedGeneration === null) {
				if (
					(await readdir(this.root)).filter((name) => name.endsWith(".json"))
						.length >= 256
				) {
					throw new Error("Run capacity exceeded; preserve existing receipts");
				}
				try {
					await lstat(file);
					throw new Error("Run already exists");
				} catch (e) {
					if (!(e instanceof Error && "code" in e && e.code === "ENOENT"))
						throw e;
				}
			} else {
				const current = await this.read(run.id);
				if (current.generation !== expectedGeneration)
					throw new Error("State generation changed");
				generation = current.generation + 1;
				// Recovery spends the reserved bytes. Do not charge them a second time.
				receiptOnly =
					operations?.length === current.operations.length &&
					!delegations &&
					operations.some(
						(op) =>
							op.status === "uncertain" &&
							current.operations.some(
								(old) =>
									old.id === op.id &&
									["running", "uncertain"].includes(old.status),
							),
					) &&
					fingerprint(run) === fingerprint(current.run);
				if (
					fingerprint(current.run.evidence) !==
					fingerprint(run.evidence.slice(0, current.run.evidence.length))
				)
					throw new Error(
						"Preserve prior evidence and append a fresh observation",
					);
				if (
					operations &&
					current.operations.some(
						(previous) =>
							!operations?.some(
								(next) =>
									next.id === previous.id &&
									next.payloadHash === previous.payloadHash &&
									next.expected === previous.expected &&
									sameRevision(next.revision, previous.revision),
							),
					)
				) {
					throw new Error("Cannot remove or replace operation receipts");
				}
				operations ??= current.operations;
				delegations ??= current.delegations;
				if (
					current.delegations.some(
						(previous) =>
							!delegations?.some(
								(next) =>
									fingerprint(next.assignment) ===
										fingerprint(previous.assignment) &&
									(!previous.result ||
										fingerprint(next.result) === fingerprint(previous.result)),
							),
					)
				) {
					throw new Error("Cannot remove or replace assignment history");
				}
			}
			const value = documentSchema.parse({
				delegations: delegations ?? [],
				generation,
				operations: operations ?? [],
				run,
				schemaVersion: 1,
			});
			const bytes = JSON.stringify(value);
			const size = Buffer.byteLength(bytes);
			if (size > journalLimit) throw new Error("State capacity exceeded");
			for (const op of value.operations) {
				if (receiptOnly && op.status === "uncertain") continue;
				reserveRenewal(value.run, op, size);
			}
			temporary = resolve(this.root, `.${randomUUID()}.tmp`);
			const handle = await open(temporary, "wx", 0o600);
			try {
				await handle.writeFile(bytes);
				await handle.sync();
			} finally {
				await handle.close();
			}
			await rename(temporary, file);
			temporary = undefined;
			return value;
		} finally {
			if (temporary) await unlink(temporary).catch(() => {});
			this.busy = false;
		}
	}
	async prepare(
		runId: string,
		expectedGeneration: number,
		operation: Operation,
	) {
		const doc = await this.read(runId);
		if (doc.generation !== expectedGeneration)
			throw new Error("State generation changed");
		operationSchema.parse(operation);
		if (
			operation.kind !== operation.payload.kind ||
			operation.payloadHash !== fingerprint(operation.payload)
		) {
			throw new Error("Operation payload fingerprint mismatch");
		}
		if (
			operation.runId !== runId ||
			!sameRevision(operation.revision, doc.run.revision) ||
			operation.status !== "prepared" ||
			operation.attempts !== 0
		)
			throw new Error("Invalid prepared operation");
		const previous = doc.operations.find((v) => v.id === operation.id);
		if (previous) {
			if (
				previous.payloadHash !== operation.payloadHash ||
				previous.kind !== operation.kind ||
				previous.expected !== operation.expected ||
				!sameRevision(previous.revision, operation.revision)
			) {
				throw new Error("Conflicting operation identity");
			}
			return { ...doc, duplicate: true };
		}
		return this.write(doc.run, doc.generation, [...doc.operations, operation]);
	}
	async operation(
		runId: string,
		expectedGeneration: number,
		id: string,
		to: Operation["status"],
		observation?: Operation["observation"],
	) {
		const doc = await this.read(runId);
		if (doc.generation !== expectedGeneration)
			throw new Error("State generation changed");
		const op = doc.operations.find((v) => v.id === id);
		if (!op) throw new Error("Unknown operation");
		const allowed: Record<Operation["status"], Operation["status"][]> = {
			cancelled: [],
			failed: [],
			prepared: ["running", "cancelled"],
			running: ["succeeded", "failed", "cancelled", "uncertain"],
			succeeded: [],
			uncertain: ["succeeded", "failed"],
		};
		if (!allowed[op.status].includes(to))
			throw new Error("Operation cannot be replayed");
		if (op.status === "uncertain" && !observation)
			throw new Error("Readback evidence is required");
		if (to === "succeeded" && !observation)
			throw new Error("Successful operation requires readback");
		let run = doc.run;
		if (observation) {
			observationSchema.parse(observation);
			const payload = op.payload;
			if (payload.kind === "claim") {
				if (
					observation.kind !== "claim" ||
					observation.resource !== payload.resource
				) {
					throw new Error("Readback resource mismatch");
				}
				const success =
					observation.runId === op.runId &&
					(payload.action === "release"
						? observation.state === "released"
						: observation.state === "active" &&
							observation.token !== payload.expect);
				if ((to === "succeeded") !== success)
					throw new Error("Readback outcome mismatch");
				if (success) {
					const { expiresAt, resource, runId, state, token } = observation;
					const claim = claimSchema.parse({
						expiresAt,
						resource,
						runId,
						state,
						token,
					});
					const before =
						payload.action === "renew"
							? z
									.object({ expiresAt: z.iso.datetime() })
									.nullable()
									.parse(JSON.parse(op.expected))
							: null;
					const expiry = before ? Date.parse(before.expiresAt) : -Infinity;
					const gap =
						payload.action === "renew" &&
						Date.parse(observation.observedAt) >= expiry &&
						!savedGap(run, claim, expiry);
					run = applyClaimObservations(run, [claim], gap);
				}
			} else if (payload.kind === "claim-batch") {
				if (observation.kind !== "claim-batch")
					throw new Error("Readback resource mismatch");
				const confirmed = observation.claims;
				const state = payload.action === "release" ? "released" : "active";
				const success =
					observation.batchId !== null &&
					confirmed.length === payload.claims.length &&
					payload.claims.every((expected) =>
						confirmed.some(
							(actual) =>
								actual.resource === expected.resource &&
								actual.token !== expected.expect &&
								actual.state === state &&
								actual.runId === runId,
						),
					) &&
					(!observation.leaseGap || payload.action === "renew");
				const absent =
					observation.batchId === null &&
					!confirmed.length &&
					!observation.leaseGap;
				if (to === "succeeded" && success)
					run = applyClaimObservations(run, confirmed, observation.leaseGap);
				else if (to !== "failed" || !absent)
					throw new Error("Claim batch readback outcome mismatch");
			} else {
				if (
					observation.kind !== "project-update" ||
					observation.projectId !== payload.projectId ||
					observation.itemId !== payload.itemId ||
					observation.fieldId !== payload.fieldId
				) {
					throw new Error("Readback resource mismatch");
				}
				if (
					(to === "succeeded") !==
					(observation.optionId === payload.toOptionId)
				) {
					throw new Error("Readback outcome mismatch");
				}
			}
		}
		if (to === "running" && !sameRevision(op.revision, doc.run.revision))
			throw new Error("Stale operation");
		const next = {
			...op,
			attempts: to === "running" ? 1 : op.attempts,
			observation,
			status: to,
			updatedAt: new Date().toISOString(),
		};
		return this.write(
			run,
			doc.generation,
			doc.operations.map((v) => (v.id === id ? next : v)),
		);
	}
	async assign(runId: string, generation: number, assignment: Assignment) {
		const doc = await this.read(runId);
		if (
			doc.generation !== generation ||
			assignment.runId !== runId ||
			!sameRevision(assignment.revision, doc.run.revision)
		)
			throw new Error("Assignment state changed");
		assignment = assignmentSchema.parse(assignment);
		const previous = doc.delegations.find(
			(v) => v.assignment.id === assignment.id,
		);
		if (previous) {
			if (fingerprint(previous.assignment) !== fingerprint(assignment))
				throw new Error("Conflicting assignment");
			return doc;
		}
		if (assignment.decision) {
			const decision = assignment.decision;
			const current = doc.delegations.filter((entry) =>
				sameRevision(entry.assignment.revision, assignment.revision),
			);
			const find = (key: { id: string; criterionId?: string }) =>
				current.findLast(
					(entry) =>
						entry.assignment.decision?.id === key.id &&
						entry.assignment.decision.criterionId === key.criterionId,
				);
			for (const dependency of decision.dependsOn ?? []) {
				const prerequisite = find(dependency);
				if (!prerequisite || !decisionAnswered(prerequisite))
					throw new Error(
						`Decision prerequisite is missing or incomplete: ${dependency.id}`,
					);
			}
			const prior = find(decision);
			if (
				prior &&
				(!prior.result ||
					decisionAnswered(prior) ||
					fingerprint(prior.assignment.decision) !== fingerprint(decision) ||
					prior.assignment.role !== assignment.role ||
					prior.assignment.access !== assignment.access ||
					prior.assignment.question !== assignment.question)
			)
				throw new Error(
					"Retry only a terminal unsuccessful attempt for the same decision and question",
				);
		}
		return this.write(doc.run, generation, undefined, [
			...doc.delegations,
			{ assignment },
		]);
	}
	async recordResult(runId: string, generation: number, result: AgentResult) {
		const doc = await this.read(runId);
		if (doc.generation !== generation || result.runId !== runId)
			throw new Error("Result state changed");
		result = resultSchema.parse(result);
		const previous = doc.delegations.find(
			(v) => v.assignment.id === result.assignmentId,
		);
		if (
			!previous ||
			!sameRevision(previous.assignment.revision, result.revision) ||
			!sameRevision(doc.run.revision, result.revision)
		)
			throw new Error("Result assignment/revision mismatch");
		if (previous.result) {
			if (fingerprint(previous.result) !== fingerprint(result))
				throw new Error("Terminal result is immutable");
			return doc;
		}
		return this.write(
			doc.run,
			generation,
			undefined,
			doc.delegations.map((v) =>
				v.assignment.id === result.assignmentId ? { ...v, result } : v,
			),
		);
	}
	async recover(id: string) {
		const doc = await this.read(id);
		if (!doc.operations.some((v) => v.status === "running")) return doc;
		return this.write(
			doc.run,
			doc.generation,
			doc.operations.map((v) =>
				v.status === "running"
					? { ...v, observation: undefined, status: "uncertain" as const }
					: v,
			),
		);
	}
	async close() {
		if (
			this.owns &&
			this.root &&
			JSON.parse(await readFile(join(this.root, "owner.lock"), "utf8"))
				.owner === this.owner
		) {
			await unlink(join(this.root, "owner.lock"));
		}
		this.root = "";
		this.owns = false;
	}
}
