import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { type Run, runSchema } from "@umpire/contracts/contracts";
import { transition } from "../gates.ts";
import { checkoutSource, deliverySource } from "../readiness-source.ts";
import { Runtime } from "../service.ts";
import { repositoryFixture } from "./fixtures.ts";

test("delivery and readiness identify each GitHub remote form and reject a changed push target", async () => {
	const fixture = await repositoryFixture();
	const runtime = new Runtime(fixture.root);
	try {
		await runtime.initialize(join(fixture.root, "state"));
		for (const url of [
			"https://github.com/example/project.git",
			"git@github.com:example/project",
			"ssh://git@github.com/example/project.git",
			"ssh://git@github.com/example/project",
		]) {
			await fixture.git("remote", "set-url", "origin", url);
			const run = { ...fixture.run, id: randomUUID() };
			await runtime.open(run, fixture.directory, "origin", null);
			const source = await checkoutSource(run.id, fixture.directory, null);
			assert.equal(source.repository, run.repo);
		}
		await fixture.git(
			"remote",
			"set-url",
			"--push",
			"origin",
			"ssh://git@github.com/example/other.git",
		);
		await assert.rejects(
			runtime.open(fixture.run, fixture.directory, "origin", null),
			/Remote identity mismatch/,
		);
	} finally {
		await runtime.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});

function passingObservation(revision: Run["revision"]) {
	return {
		actor: "agent",
		conditions: "Same millisecond",
		criterionId: "AC-1",
		id: "e1",
		observedAt: "2025-01-02T03:04:05Z",
		result: "pass",
		revision,
		schemaVersion: 1,
		source: "https://example.com/check",
	} as const;
}

test("readiness withholds ambiguous observations in either order", async () => {
	const fixture = await repositoryFixture();
	const runtime = new Runtime(fixture.root);
	try {
		await runtime.initialize(join(fixture.root, "state"));
		const pass = passingObservation(fixture.run.revision);
		const fail = {
			...pass,
			id: "e2",
			observedAt: "2025-01-02T03:04:05.000001Z",
			result: "fail",
		} as const;
		for (const evidence of [
			[pass, fail],
			[fail, pass],
		]) {
			const run = { ...fixture.run, evidence, id: randomUUID() };
			await runtime.open(run, fixture.directory, "origin", null);
			const snapshot = await runtime.inspect(run.id);
			const source = deliverySource(snapshot);
			assert(!source.facts.some((fact) => fact.id.startsWith("evidence-")));
			assert(source.blockers.includes("AC-1: ambiguous simultaneous evidence"));
			assert.equal(snapshot.criteria[0].status, "needs-evidence");
			assert.doesNotMatch(
				snapshot.criteria[0].freshness ?? "",
				/Recorded (pass|fail)/,
			);
		}
	} finally {
		await runtime.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("direct handoff rejects ambiguous observations at millisecond precision in either order", async (t) => {
	const { run, root } = await repositoryFixture();
	t.after(() => rm(root, { force: true, recursive: true }));
	const clock = Date.now();
	const { head: token } = run.revision;
	run.phase = "verifying";
	run.claims.push({
		expiresAt: new Date(clock + 60000).toISOString(),
		resource: "issue-123",
		runId: run.id,
		state: "active",
		token,
	});
	const pass = passingObservation(run.revision);
	for (const suffix of [".000Z", ".000001Z"]) {
		const fail = {
			...pass,
			id: "e2",
			observedAt: `2025-01-02T03:04:05${suffix}`,
			result: "fail" as const,
		};
		for (const evidence of [
			[pass, fail],
			[fail, pass],
		]) {
			const direct = runSchema.parse({
				...run,
				deliveryMode: "direct",
				evidence,
			});
			assert.throws(
				() => transition(direct, "handoff", clock),
				/AC-1: ambiguous simultaneous evidence/,
			);
			direct.evidence.push({
				...pass,
				id: "e3",
				observedAt: "2025-01-02T03:04:05.001Z",
			});
			assert.equal(transition(direct, "handoff", clock).phase, "handoff");
		}
	}
});
