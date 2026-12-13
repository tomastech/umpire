import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Runtime } from "../service.ts";
import { repositoryFixture } from "./fixtures.ts";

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
