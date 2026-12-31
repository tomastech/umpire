import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import {
	inspectorSchema,
	redactInspector,
} from "@umpire/contracts/inspector-model";
import { Runtime } from "../service.ts";
import { repositoryFixture } from "./fixtures.ts";

test("inspecting a valid run with redacted URLs keeps the projection private and readable", async (t) => {
	const { root, run, directory } = await repositoryFixture();
	const runtime = new Runtime(root);
	t.after(async () => {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
	});
	await runtime.initialize(join(root, "journal"));
	const issue = `${"https://example.invalid/".padEnd(2042, "x")}/tmp/a`;
	const marker = `sk-${"a".repeat(12)}`;
	const source = `https://${marker}.invalid/`;
	const unchanged = "https://example.invalid/report";
	run.scope = `${"Review ".padEnd(1994, "x")}/tmp/a`;
	run.dependencies = [
		{ accepted: false, issue },
		{ accepted: true, evidence: unchanged, issue: unchanged },
	];
	run.evidence = [
		{
			actor: "agent",
			conditions: "Synthetic result",
			criterionId: run.criteria[0].id,
			environment: marker,
			id: "sample",
			observedAt: new Date().toISOString(),
			result: "pass",
			revision: run.revision,
			schemaVersion: 1,
			source,
		},
	];
	await runtime.open(run, directory, "origin", null);
	const view = await runtime.inspect(run.id);
	assert.equal(view.dependencies[0].issue, "https://omitted.invalid/");
	assert.equal(view.evidence[0].source, "https://omitted.invalid/");
	assert.deepEqual(view.dependencies[1], run.dependencies[1]);
	assert.equal(view.evidence[0].environment, "credential-omitted");
	assert.equal(view.scope.length, 2000);
	assert.ok(view.scope.endsWith("…"));
	assert.ok(!JSON.stringify(view).includes(marker));
	assert.ok(!JSON.stringify(view).includes("/tmp/a"));
	assert.equal(view.gate.ready, false);
	assert.equal(view.criteria[0].status, "satisfied");
	assert.deepEqual(redactInspector(view), view);
	const receipt = { digest: "a".repeat(64), id: randomUUID(), recipe: marker };
	const withReceipt = inspectorSchema.parse(
		redactInspector({ ...view, evidence: [{ ...view.evidence[0], receipt }] }),
	);
	assert.equal(withReceipt.evidence[0].receipt?.recipe, "credential-omitted");
	assert.equal(
		inspectorSchema.safeParse({
			...view,
			projectURL: "http://example.invalid/",
		}).success,
		false,
	);
	assert.equal(
		(await runtime.store.read(run.id)).run.evidence[0].source,
		source,
	);
});
