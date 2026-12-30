import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { operationPayloadSchema } from "@umpire/contracts/contracts";
import { Runtime } from "../service.ts";
import { repositoryFixture } from "./fixtures.ts";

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
				assert.equal(name, "claim.py");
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
