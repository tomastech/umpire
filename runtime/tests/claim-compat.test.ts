import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { operationPayloadSchema } from "@umpire/contracts/contracts";
import { Runtime } from "../service.ts";
import { fingerprint } from "../store.ts";
import { repositoryFixture } from "./fixtures.ts";

test("invalid acquisition metadata cannot enter running, including an older prepared receipt", async (t) => {
	const { root, run, directory } = await repositoryFixture();
	const runtime = new Runtime(root, true);
	t.after(async () => {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
	});
	await runtime.initialize(join(root, "state"));
	await runtime.open(run, directory, "origin", null);
	const id = randomUUID();
	const payload = operationPayloadSchema.parse({
		action: "acquire",
		expect: null,
		kind: "claim",
		remote: "origin",
		resource: run.requiredClaims[0],
		scopes: ["\\root"],
	});
	assert.equal(payload.kind, "claim");
	let calls = 0;
	Object.assign(runtime, {
		async helper() {
			calls++;
			return null;
		},
	});
	for (const scope of ["\\root", "nul\0path", "invalid\ud800"]) {
		await assert.rejects(
			runtime.prepare(run.id, 0, id, { ...payload, scopes: [scope] }),
			/acquisition metadata/,
		);
	}
	await runtime.store.prepare(run.id, 0, {
		attempts: 0,
		expected: "null",
		id,
		kind: payload.kind,
		payload,
		payloadHash: fingerprint(payload),
		revision: run.revision,
		runId: run.id,
		schemaVersion: 1,
		status: "prepared",
		updatedAt: new Date().toISOString(),
	});
	await assert.rejects(runtime.execute(run.id, 1, id), /acquisition metadata/);
	assert.equal((await runtime.store.read(run.id)).operations[0].attempts, 0);
	const long = {
		...run,
		id: randomUUID(),
		projectURL: `https://github.com/users/${"a".repeat(180)}/projects/1`,
	};
	await runtime.open(long, directory, "origin", null);
	await assert.rejects(
		runtime.prepare(long.id, 0, id, { ...payload, scopes: [] }),
		/acquisition metadata/,
	);
	assert.equal(calls, 0);
});

test("a released legacy claim with longer metadata permits a bounded new acquisition", async () => {
	const { root, run, directory } = await repositoryFixture();
	const runtime = new Runtime(root);
	try {
		await runtime.initialize(join(root, "state"));
		const { generation } = await runtime.open(run, directory, "origin", null);
		const resource = run.requiredClaims[0];
		const legacy = {
			expires_at: "2025-01-01T00:15:00Z",
			project: "p".repeat(256),
			resource,
			run: randomUUID(),
			scope: ["x".repeat(201)],
			state: "released",
			token: randomBytes(20).toString("hex"),
			updated_at: "2025-01-01T00:00:00Z",
			version: 1,
		};
		Object.assign(runtime, {
			async helper(name: string, args: string[]) {
				assert.equal(name, "claim.mjs");
				assert.equal(args[0], "status");
				return legacy;
			},
		});
		const payload = operationPayloadSchema.parse({
			action: "acquire",
			expect: null,
			kind: "claim",
			remote: "origin",
			resource,
			scopes: ["work"],
		});
		const doc = await runtime.prepare(
			run.id,
			generation,
			randomUUID(),
			payload,
		);
		assert.equal(JSON.parse(doc.operations[0].expected).token, legacy.token);
		assert.equal(
			operationPayloadSchema.safeParse({ ...payload, scopes: legacy.scope })
				.success,
			false,
		);
		const reader = runtime as unknown as {
			validateClaim: Runtime["validateClaim"];
		};
		for (const change of [
			{ scope: ["../other"] },
			{ scope: ["/private"] },
			{ scope: ["x".repeat(4097)] },
			{ scope: Array(16).fill("é".repeat(2048)) },
			{ run: "standalone-user" },
			{ resource: "issue-456" },
			{ token: randomBytes(19).toString("hex") },
		])
			assert.throws(() =>
				reader.validateClaim(resource, { ...legacy, ...change }),
			);
	} finally {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
	}
});
