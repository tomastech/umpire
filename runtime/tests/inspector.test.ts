import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { deliverySource } from "../readiness-source.ts";
import { Runtime } from "../service.ts";
import { fingerprint } from "../store.ts";
import { repositoryFixture } from "./fixtures.ts";

test("valid large runs retain their blocked verdict and produce bounded specialist input", async (t) => {
	const { root, run, directory } = await repositoryFixture();
	const runtime = new Runtime(root);
	t.after(async () => {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
	});
	await runtime.initialize(join(root, "journal"));
	run.criteria = Array.from({ length: 100 }, (_, i) => ({
		...run.criteria[0],
		id: `C${i}`,
		independentReview: { producer: "writer" },
	}));
	run.requiredClaims = run.criteria.map((_, i) => `issue-${i + 1}`);
	run.dependencies = [
		{ accepted: false, issue: `https://example.invalid/${"x".repeat(2000)}` },
	];
	run.revision.criteriaHash = fingerprint(run.criteria);
	const opened = await runtime.open(run, directory, "origin", null);
	const snapshot = await runtime.inspect(run.id);
	assert.equal(snapshot.gate.ready, false);
	assert.equal(snapshot.gate.blockers.length, 300);
	assert.match(snapshot.gate.blockers.at(-1) ?? "", /301/);
	assert.ok(snapshot.gate.blockers.every((s) => s.length <= 2000));
	assert.ok(snapshot.criteria.every((c) => c.status === "needs-evidence"));
	run.evidence = run.criteria.slice(0, 12).map((c) => ({
		actor: "agent",
		conditions: "test",
		criterionId: c.id,
		id: `e${c.id}`,
		observedAt: new Date().toISOString(),
		result: "pass",
		revision: run.revision,
		schemaVersion: 1,
		source: run.dependencies[0].issue,
	}));
	await runtime.open(run, directory, "origin", opened.generation);
	const source = deliverySource(await runtime.inspect(run.id));
	const role = "evidence-checker";
	const facts = source.facts.filter((f) => f.role === role);
	assert.ok(facts.some((f) => f.id === "gate-0"));
	assert.ok(facts.some((f) => f.id === "evidence-0"));
	assert.ok(
		Buffer.byteLength(
			JSON.stringify({
				facts,
				fingerprint: source.fingerprint,
				id: randomUUID(),
				role,
			}),
		) <= 24000,
	);
	assert.equal(source.ready, false);
});

test("assignment journal persists real result identities, joins and source freshness without exposing private context", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-journal-"));
	const fixture = await repositoryFixture();
	const runtime = new Runtime(root);
	try {
		fixture.run.scope =
			"Fixture /Users/private/source ghp_fakecredential1234567890";
		await runtime.initialize(join(root, "state"));
		let doc = await runtime.open(
			fixture.run,
			fixture.directory,
			"origin",
			null,
		);
		const assignment = {
			access: "read" as const,
			deadline: new Date(Date.now() + 60000).toISOString(),
			id: randomUUID(),
			output: "Return sources and gaps.",
			question: "Trace the frozen contract.",
			resources: [],
			revision: fixture.run.revision,
			role: "scout" as const,
			runId: fixture.run.id,
			schemaVersion: 1 as const,
			stopConditions: ["Source changed"],
		};
		const assigned = await runtime.assign(
			fixture.run.id,
			doc.generation,
			assignment,
		);
		let projection = await runtime.inspect(fixture.run.id);
		assert.equal(projection.assignments[0].status, "awaiting");
		assert.ok(!projection.scope.includes("/Users/"));
		assert.ok(!projection.scope.includes("ghp_"));
		assert.equal(projection.source?.matches, true);
		assert.equal(projection.gate.ready, false);
		const result = {
			assignmentId: assignment.id,
			checks: [],
			gaps: ["HITL acceptance is still pending."],
			revision: fixture.run.revision,
			runId: fixture.run.id,
			schemaVersion: 1 as const,
			sources: [],
			status: "completed" as const,
			summary: "Mapped the fictional contract.",
		};
		const collected = await runtime.recordResult(
			fixture.run.id,
			assigned.generation,
			result,
		);
		assert.equal(collected.collection.acceptanceGranted, false);
		await assert.rejects(
			runtime.recordResult(fixture.run.id, collected.generation, {
				...result,
				summary: "Conflicting result.",
			}),
		);
		doc = await runtime.store.read(fixture.run.id);
		doc = await runtime.store.write(
			{ ...doc.run, phase: "blocked" },
			doc.generation,
		);
		assert.equal(doc.delegations[0].result?.summary, result.summary);
		await fixture.git(
			"commit",
			"--allow-empty",
			"-m",
			"chore: change the frozen source",
		);
		projection = await runtime.inspect(fixture.run.id);
		assert.equal(projection.source?.matches, false);
		assert.equal(projection.assignments[0].status, "stale");
		assert.equal(projection.gate.ready, false);
	} finally {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
		await rm(fixture.root, { force: true, recursive: true });
	}
});
