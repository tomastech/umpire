import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { diagnose } from "../gates.ts";
import { Runtime } from "../service.ts";
import { applyClaimObservations } from "../store.ts";
import { repositoryFixture } from "./fixtures.ts";
import { fixture } from "./run-fixture.ts";

const past = "2024-01-01T00:00:00.000Z";
const ahead = "2099-01-01T00:00:00.000Z";

for (const kind of ["claim", "claim-batch"] as const) {
	test(`${kind} reserves space for the gap and fresh evidence before dispatch`, async (t) => {
		const { root, run, directory } = await repositoryFixture();
		let runtime = new Runtime(root);
		t.after(async () => {
			await runtime.close();
			await rm(root, { force: true, recursive: true });
		});
		await runtime.initialize(join(root, "journal"));
		const resource = run.requiredClaims[0];
		const expect = randomBytes(20).toString("hex");
		run.claims = [
			{
				expiresAt: past,
				resource,
				runId: run.id,
				state: "active",
				token: expect,
			},
		];
		const record = {
			expires_at: past,
			project: "example/1",
			resource,
			run: run.id,
			scope: [],
			state: "active",
			token: expect,
			updated_at: past,
			version: 1,
		};
		const report = () =>
			writeFile(
				join(root, "claim.mjs"),
				`console.log(JSON.stringify(${JSON.stringify(record)}));`,
			);
		await report();
		const payload = {
			action: "renew" as const,
			remote: "origin",
			scopes: [],
			...(kind === "claim"
				? { expect, kind, resource }
				: { claims: [{ expect, resource }], kind }),
		};
		const pass = {
			actor: "agent" as const,
			conditions: "Sample",
			criterionId: run.criteria[0].id,
			id: "original",
			observedAt: ahead,
			result: "pass" as const,
			revision: run.revision,
			schemaVersion: 1 as const,
			source: "https://example.invalid/",
		};
		run.evidence = Array.from({ length: 498 }, (_, i) => ({
			...pass,
			id: `pass-${i}`,
		}));
		const full = {
			...run,
			evidence: [...run.evidence, pass],
			id: randomUUID(),
		};
		const op = randomUUID();
		await runtime.open(full, directory, "origin", null);
		await runtime.prepare(full.id, 0, op, payload);
		await assert.rejects(
			runtime.store.operation(full.id, 1, op, "running"),
			/capacity/i,
		);
		assert.equal((await runtime.store.read(full.id)).operations[0].attempts, 0);

		await runtime.open(run, directory, "origin", null);
		await runtime.prepare(run.id, 0, op, payload);
		const started = await runtime.store.operation(run.id, 1, op, "running");
		await assert.rejects(
			runtime.open(
				{ ...run, evidence: full.evidence },
				directory,
				"origin",
				started.generation,
			),
			/capacity|dispatched/,
		);
		if (kind === "claim-batch") return;
		record.token = randomBytes(20).toString("hex");
		record.expires_at = "2100-01-01T00:00:00.000Z";
		await report();
		const interrupted = runtime.store.operation;
		runtime.store.operation = async () => {
			throw new Error("interrupted before terminal commit");
		};
		await assert.rejects(runtime.readback(run.id, op), /interrupted/);
		const before = await runtime.store.read(run.id);
		assert.equal(before.generation, started.generation);
		assert.equal(before.run.claims[0].token, expect);
		assert.equal(before.run.evidence.length, 498);
		runtime.store.operation = interrupted;
		await runtime.close();
		runtime = new Runtime(root);
		await runtime.initialize(join(root, "journal"));
		const recovered = await runtime.store.recover(run.id);
		const after = await runtime.readback(run.id, op);
		assert.equal(after.generation, recovered.generation + 1);
		assert.equal(after.operations[0].status, "succeeded");
		assert.equal(after.run.evidence.length, 499);
		assert.equal(after.run.claims[0].token, record.token);
		await assert.rejects(runtime.readback(run.id, op), /No dispatched/);
		const now = Date.parse(ahead) + 1;
		assert.equal(diagnose(after.run, now).ready, false);
		await assert.rejects(
			runtime.open(
				{ ...after.run, evidence: [...after.run.evidence].reverse() },
				directory,
				"origin",
				after.generation,
			),
			/Preserve prior/,
		);
		const updated = {
			...after.run,
			evidence: [
				...after.run.evidence,
				{ ...pass, observedAt: new Date().toISOString() },
			],
		};
		await runtime.open(updated, directory, "origin", after.generation);
		assert.equal(
			diagnose((await runtime.store.read(run.id)).run, now).ready,
			true,
		);

		// Replay a pre-upgrade journal after the first write filled its last row.
		const journal = join(root, "journal", `${run.id}.json`);
		const legacy = applyClaimObservations(
			{ ...run, evidence: full.evidence },
			after.run.claims,
			true,
		);
		assert.equal(legacy.evidence.length, 500);
		await writeFile(journal, JSON.stringify({ ...started, run: legacy }));
		await runtime.store.recover(run.id);
		const reconciled = await runtime.readback(run.id, op);
		assert.equal(reconciled.operations[0].status, "succeeded");
		assert.deepEqual(reconciled.run.evidence, legacy.evidence);

		// Fill the exact dispatch budget. Recovery changes both status and generation length.
		const limit = 2 * 1024 * 1024 - 10240;
		const boundary = structuredClone(started);
		boundary.generation = 9;
		let remaining = limit - Buffer.byteLength(JSON.stringify(boundary));
		for (const entry of boundary.run.evidence) {
			const n = Math.min(remaining, 6000);
			entry.conditions +=
				"\u0001".repeat(Math.floor(n / 6)) + "x".repeat(n % 6);
			remaining -= n;
		}
		assert.equal(Buffer.byteLength(JSON.stringify(boundary)), limit);
		const prepared = structuredClone(boundary);
		prepared.generation = 8;
		prepared.operations[0].status = "prepared";
		prepared.operations[0].attempts = 0;
		await writeFile(journal, JSON.stringify(prepared));
		await runtime.store.operation(run.id, 8, op, "running");
		assert.equal((await runtime.store.recover(run.id)).generation, 10);
		assert.equal(
			(await runtime.readback(run.id, op)).operations[0].status,
			"succeeded",
		);
		prepared.run.evidence[0].conditions += "x";
		await writeFile(journal, JSON.stringify(prepared));
		await assert.rejects(
			runtime.store.operation(run.id, 8, op, "running"),
			/capacity/,
		);
	});
}

test("a gap leaves completed runs terminal and only later, appended evidence clears a live gap", () => {
	const run = fixture();
	assert.equal(
		applyClaimObservations({ ...run, phase: "complete" }, [], true).phase,
		"complete",
	);
	const prior = {
		...applyClaimObservations(run, [], true).evidence[0],
		id: "original",
		observedAt: ahead,
		result: "pass" as const,
	};
	const blocked = applyClaimObservations(
		{ ...run, evidence: [prior] },
		[],
		true,
	);
	blocked.claims = [
		{
			expiresAt: "2100-01-01T00:00:00.000Z",
			resource: run.requiredClaims[0],
			runId: run.id,
			state: "active",
			token: randomBytes(20).toString("hex"),
		},
	];
	const now = Date.parse(ahead) + 1;
	assert.equal(diagnose(blocked, now).ready, false);
	blocked.evidence.push({ ...prior, id: "late-import", observedAt: past });
	assert.equal(diagnose(blocked, now).ready, false);
	blocked.evidence.push({ ...prior, id: "fresh" });
	assert.equal(diagnose(blocked, now).ready, true);
});
