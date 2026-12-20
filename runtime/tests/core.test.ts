import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Assignment, Run } from "@umpire/contracts/contracts";
import {
	assignmentSchema,
	collect,
	dispatch,
	evidenceSchema,
	handoffSchema,
	revisionSchema,
	runSchema,
} from "@umpire/contracts/contracts";
import { diagnose, transition } from "../gates.ts";
import { ProcessFailure, runProcess } from "../process.ts";
import { fingerprint, RunStore } from "../store.ts";

const clock = Date.now();
export function fixture(): Run {
	return runSchema.parse({
		authority: {
			editingWorkers: false,
			instruction:
				"Implement the fictional scope; an authorized maintainer merges main.",
			parentMerge: "human",
		},
		capabilities: {
			apps: false,
			browser: false,
			hooks: false,
			namedAgents: false,
			notifications: false,
			subagents: false,
		},
		claims: [],
		criteria: [
			{
				authority: "agent",
				description: "Required behavior passes",
				id: "AC-1",
				required: true,
			},
		],
		deliveryBranch: "umpire-runs/fixture/delivery",
		dependencies: [],
		evidence: [],
		id: randomUUID(),
		phase: "verifying",
		projectURL: "https://github.com/users/example/projects/1",
		repo: "example/project",
		requiredClaims: ["issue-123"],
		revision: {
			base: "b".repeat(40),
			criteriaHash: "c".repeat(64),
			head: "a".repeat(40),
		},
		schemaVersion: 1,
		scope: "A bounded fictional delivery",
	});
}
function accepted(): Run {
	const run = fixture();
	run.claims.push({
		expiresAt: new Date(clock + 60000).toISOString(),
		resource: "issue-123",
		runId: run.id,
		state: "active",
		token: randomBytes(20).toString("hex"),
	});
	run.evidence.push(
		evidenceSchema.parse({
			actor: "agent",
			conditions: "Fictional process fixture",
			criterionId: "AC-1",
			id: "e1",
			observedAt: new Date(clock - 1000).toISOString(),
			result: "pass",
			revision: run.revision,
			schemaVersion: 1,
			source: "https://github.com/example/project/pull/1",
		}),
	);
	return run;
}
function assignment(run: Run): Assignment {
	return assignmentSchema.parse({
		access: "read",
		deadline: new Date(clock + 60000).toISOString(),
		id: randomUUID(),
		output: "Return source references and unresolved evidence.",
		question: "Locate the owning contract.",
		resources: [],
		revision: run.revision,
		role: "scout",
		runId: run.id,
		schemaVersion: 1,
		stopConditions: ["Unavailable source"],
	});
}

test("dispatch selects the matching role profile without changing the assignment", () => {
	const run = fixture();
	const task = assignment(run);
	assert.equal(dispatch(run, task, clock).profile, "umpire-scout");
	assert.deepEqual(dispatch(run, task, clock).assignment, task);
});

test("contracts reject extra fields, malformed identities, private URLs and duplicate criteria", () => {
	const run = fixture();
	assert.throws(() => runSchema.parse({ ...run, credentials: "forbidden" }));
	assert.throws(() => runSchema.parse({ ...run, deliveryBranch: "main" }));
	assert.throws(() =>
		runSchema.parse({ ...run, criteria: [...run.criteria, ...run.criteria] }),
	);
	assert.throws(() =>
		runSchema.parse({ ...run, projectURL: "file:///private/source" }),
	);
	const privateUrl = new URL("https://example.com/path");
	privateUrl.username = "fixture";
	privateUrl.password = randomUUID();
	assert.throws(() => runSchema.parse({ ...run, projectURL: privateUrl.href }));
});

test("revisions require a single full Git object format and a SHA-256 criteria digest", () => {
	const run = fixture();
	const { revision } = run;
	for (const width of [39, 40, 41, 63, 64, 65]) {
		const id = "a".repeat(width);
		assert.equal(
			revisionSchema.safeParse({ ...revision, base: id, head: id }).success,
			width === 40 || width === 64,
		);
	}
	assert.throws(() =>
		revisionSchema.parse({ ...revision, criteriaHash: revision.head }),
	);
	assert.throws(
		() => revisionSchema.parse({ ...revision, base: "a".repeat(64) }),
		/Git object format/,
	);
	run.criteria[0].verification = {
		control: { expected: "lost", head: "b".repeat(64), kind: "baseline" },
		expected: "saved",
		recipe: "save",
	};
	assert.throws(() => runSchema.parse(run), /Git object format/);
});

test("gates block missing, failed, skipped, future and stale evidence and foreign or expired ownership", () => {
	assert.equal(diagnose(fixture(), clock).ready, false);
	const run = accepted();
	assert.equal(diagnose(run, clock).ready, true);
	for (const result of ["fail", "skipped", "pending"] as const) {
		assert.equal(
			diagnose({ ...run, evidence: [{ ...run.evidence[0], result }] }, clock)
				.ready,
			false,
		);
	}
	assert.equal(
		diagnose(
			{
				...run,
				evidence: [
					{
						...run.evidence[0],
						revision: { ...run.revision, head: "f".repeat(40) },
					},
				],
			},
			clock,
		).ready,
		false,
	);
	assert.equal(
		diagnose(
			{
				...run,
				evidence: [
					{ ...run.evidence[0], observedAt: new Date(clock + 1).toISOString() },
				],
			},
			clock,
		).ready,
		false,
	);
	assert.equal(
		diagnose(
			{ ...run, claims: [{ ...run.claims[0], runId: randomUUID() }] },
			clock,
		).ready,
		false,
	);
	assert.equal(diagnose(run, clock + 60001).ready, false);
});

test("latest failure supersedes earlier pass and HITL criteria require attribution", () => {
	const run = accepted();
	run.evidence.push({
		...run.evidence[0],
		id: "e2",
		observedAt: new Date(clock - 1).toISOString(),
		result: "fail",
	});
	assert.equal(diagnose(run, clock).ready, false);
	run.evidence.pop();
	run.criteria[0].authority = "human";
	assert.equal(diagnose(run, clock).ready, false);
	run.evidence[0] = {
		...run.evidence[0],
		acceptedBy: "Fictional named acceptance fixture",
		actor: "human",
	};
	assert.equal(diagnose(run, clock).ready, true);
	assert.equal(diagnose(run, clock).authoritative, false);
});

test("phase transitions require accepted prerequisites and main delivery", () => {
	const run = accepted();
	assert.equal(transition(run, "integrating", clock).phase, "integrating");
	assert.throws(() => transition(run, "handoff", clock));
	const direct = { ...run, deliveryMode: "direct" } as const;
	assert.equal(transition(direct, "handoff", clock).phase, "handoff");
	assert.throws(() => transition(direct, "integrating", clock));
	assert.throws(() =>
		transition({ ...direct, evidence: [] }, "handoff", clock),
	);
	assert.throws(() => transition(run, "complete", clock));
	assert.throws(() =>
		transition({ ...run, phase: "handoff" }, "reconciling", clock),
	);
	assert.equal(
		transition(
			{
				...run,
				mainDelivery: {
					acceptedRevision: run.revision,
					fetchedMain: "f".repeat(40),
					mergeCommit: "e".repeat(40),
					parentURL: "https://github.com/example/project/pull/2",
					proofSource: "https://github.com/example/project/pull/2",
				},
				phase: "handoff",
			},
			"reconciling",
			clock,
		).phase,
		"reconciling",
	);
	assert.throws(() =>
		transition(
			{
				...run,
				dependencies: [
					{
						accepted: false,
						issue: "https://github.com/example/project/issues/3",
					},
				],
			},
			"integrating",
			clock,
		),
	);
});

test("legacy delivery proof remains bound to main and cannot satisfy a queue run", () => {
	const run = accepted();
	run.phase = "handoff";
	run.mainDelivery = {
		acceptedRevision: run.revision,
		fetchedMain: "f".repeat(40),
		mergeCommit: "e".repeat(40),
		parentURL: "https://github.com/example/project/pull/2",
		proofSource: "https://github.com/example/project/pull/2",
	};
	assert.equal(transition(run, "reconciling", clock).phase, "reconciling");
	for (const change of [
		{ targetBranch: "release/trunk" },
		{ mergeQueue: { enqueuer: "maintainer", workflows: [17] } },
	]) {
		assert.throws(() => runSchema.parse({ ...run, ...change }));
		assert.throws(() =>
			transition({ ...run, ...change }, "reconciling", clock),
		);
	}
});

test("simultaneous evidence and stale main proof block progression; expired owners cannot dispatch writers", () => {
	const run = accepted();
	run.evidence.push({ ...run.evidence[0], id: "simultaneous", result: "fail" });
	assert.equal(diagnose(run, clock).ready, false);
	run.evidence.pop();
	run.mainDelivery = {
		acceptedRevision: { ...run.revision, head: "e".repeat(40) },
		fetchedMain: "f".repeat(40),
		mergeCommit: "e".repeat(40),
		parentURL: "https://github.com/example/project/pull/2",
		proofSource: "https://github.com/example/project/pull/2",
	};
	assert.throws(() =>
		transition({ ...run, phase: "handoff" }, "reconciling", clock),
	);
	run.authority.editingWorkers = true;
	assert.throws(() =>
		dispatch(
			run,
			{ ...assignment(run), access: "write", role: "implementer" },
			clock + 60001,
		),
	);
});

test("dispatch supports named, bounded and local paths without manufacturing worker authority", () => {
	const run = fixture();
	const a = assignment(run);
	assert.equal(dispatch(run, a, clock).mode, "local");
	assert.equal(
		dispatch(
			{ ...run, capabilities: { ...run.capabilities, subagents: true } },
			a,
			clock,
		).mode,
		"bounded-subagent",
	);
	assert.equal(
		dispatch(
			{ ...run, capabilities: { ...run.capabilities, namedAgents: true } },
			a,
			clock,
		).mode,
		"named",
	);
	assert.throws(() =>
		dispatch(run, { ...a, access: "write", role: "implementer" }, clock),
	);
	assert.throws(() => dispatch(run, { ...a, runId: randomUUID() }, clock));
	assert.throws(() =>
		dispatch(run, { ...a, deadline: new Date(clock - 1).toISOString() }, clock),
	);
});

test("result collection rejects wrong assignment or changed source and grants no acceptance", () => {
	const run = fixture();
	const a = assignment(run);
	const result = {
		assignmentId: a.id,
		checks: [],
		gaps: [],
		revision: run.revision,
		runId: run.id,
		schemaVersion: 1 as const,
		sources: [],
		status: "completed" as const,
		summary: "The owning source was found.",
	};
	assert.equal(collect(run, a, result).acceptanceGranted, false);
	assert.throws(() =>
		collect(run, a, { ...result, assignmentId: randomUUID() }),
	);
	assert.throws(() =>
		collect(run, a, {
			...result,
			revision: { ...run.revision, base: "f".repeat(40) },
		}),
	);
});

test("handoff cannot transfer active claims or reuse the same owner", () => {
	const run = accepted();
	const handoff = {
		evidence: [],
		from: run.id,
		nextAction: "Acquire claims with the receiving identity.",
		released: [{ ...run.claims[0], state: "released" }],
		revision: run.revision,
		runId: run.id,
		schemaVersion: 1,
		to: randomUUID(),
	};
	assert.ok(handoffSchema.parse(handoff));
	assert.throws(() => handoffSchema.parse({ ...handoff, to: run.id }));
	assert.throws(() =>
		handoffSchema.parse({ ...handoff, released: run.claims }),
	);
});

test("store rejects concurrent owners, stale generations and conflicting operation IDs; restart requires readback", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-store-"));
	const store = new RunStore();
	try {
		await store.initialize(root);
		await assert.rejects(new RunStore().initialize(root));
		const run = fixture();
		let doc = await store.write(run, null);
		await assert.rejects(store.write(run, null));
		const op = {
			attempts: 0,
			expected: "Absent claim",
			id: randomUUID(),
			kind: "claim" as const,
			// biome-ignore assist/source/useSortedKeys: The fixture must serialize in operation payload schema order.
			payload: {
				kind: "claim" as const,
				action: "acquire" as const,
				remote: "origin",
				resource: "issue-123",
				expect: null,
				scopes: ["fixture"],
			},
			// biome-ignore assist/source/useSortedKeys: The hash must match the persisted field order of the operation payload.
			payloadHash: fingerprint({
				kind: "claim",
				action: "acquire",
				remote: "origin",
				resource: "issue-123",
				expect: null,
				scopes: ["fixture"],
			}),
			revision: run.revision,
			runId: run.id,
			schemaVersion: 1 as const,
			status: "prepared" as const,
			updatedAt: new Date().toISOString(),
		};
		doc = await store.prepare(run.id, doc.generation, op);
		assert.equal(
			(await store.prepare(run.id, doc.generation, op)).generation,
			doc.generation,
		);
		await assert.rejects(
			store.prepare(run.id, doc.generation, {
				...op,
				payloadHash: "d".repeat(64),
			}),
		);
		await assert.rejects(store.operation(run.id, 0, op.id, "running"));
		doc = await store.operation(run.id, doc.generation, op.id, "running");
		doc = await store.write({ ...run, phase: "blocked" }, doc.generation);
		assert.equal(doc.operations.length, 1);
		await store.close();
		await runProcess(
			process.execPath,
			[
				"-e",
				"const { RunStore } = await import(process.argv[1]); const s = new RunStore(); await s.initialize(process.argv[2]); process.exit(0);",
				new URL("../store.ts", import.meta.url).href,
				root,
			],
			{ cwd: process.cwd() },
		);
		const previous = JSON.parse(
			await readFile(join(root, "owner.lock"), "utf8"),
		);
		await assert.rejects(store.initialize(root));
		await assert.rejects(store.initialize(root, randomUUID()));
		await store.initialize(root, previous.owner);
		doc = await store.recover(run.id);
		assert.equal(doc.operations[0].status, "uncertain");
		await assert.rejects(
			store.operation(run.id, doc.generation, op.id, "running"),
		);
		await assert.rejects(
			store.operation(run.id, doc.generation, op.id, "succeeded"),
		);
		doc = await store.operation(run.id, doc.generation, op.id, "succeeded", {
			kind: "claim",
			observedAt: new Date().toISOString(),
			resource: "issue-123",
			runId: run.id,
			state: "active",
			token: randomBytes(20).toString("hex"),
		});
		await assert.rejects(
			store.operation(run.id, doc.generation, op.id, "running"),
		);
	} finally {
		await store.close();
		await rm(root, { force: true, recursive: true });
	}
});

test("process boundary bounds output, duration, cancellation and withholds stderr", async () => {
	const cwd = process.cwd();
	assert.equal(
		await runProcess(process.execPath, ["-e", 'console.log("ok")'], { cwd }),
		"ok",
	);
	await assert.rejects(
		runProcess(
			process.execPath,
			["-e", 'console.error("/private/token");process.exit(1)'],
			{ cwd },
		),
		(e: unknown) =>
			e instanceof ProcessFailure && !e.message.includes("/private"),
	);
	await assert.rejects(
		runProcess(
			process.execPath,
			["-e", 'process.stdout.write("x".repeat(10000))'],
			{ cwd, maxBytes: 100 },
		),
		(e: unknown) => e instanceof ProcessFailure && e.reason === "overflow",
	);
	await assert.rejects(
		runProcess(process.execPath, ["-e", "setInterval(()=>{},100)"], {
			cwd,
			timeoutMs: 100,
		}),
		(e: unknown) => e instanceof ProcessFailure && e.reason === "timeout",
	);
	const controller = new AbortController();
	const pending = runProcess(
		process.execPath,
		["-e", "setInterval(()=>{},100)"],
		{ cwd, signal: controller.signal },
	);
	controller.abort();
	await assert.rejects(
		pending,
		(e: unknown) => e instanceof ProcessFailure && e.reason === "cancelled",
	);
});

test("intake can finish after verified backlog work and cannot enter implementation", () => {
	const run: Run = { ...accepted(), phase: "preparing", workflow: "intake" };
	assert.throws(() => transition(run, "implementing", clock), /Intake ends/);
	assert.throws(
		() => transition({ ...run, evidence: [] }, "complete", clock),
		/missing evidence/,
	);
	assert.equal(transition(run, "complete", clock).phase, "complete");
	for (const workflow of ["delivery", "intake-then-delivery"] as const) {
		assert.equal(
			transition({ ...run, workflow }, "implementing", clock).phase,
			"implementing",
		);
		assert.throws(
			() => transition({ ...run, workflow }, "complete", clock),
			/Invalid phase/,
		);
	}
});
