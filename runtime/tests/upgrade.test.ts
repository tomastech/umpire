import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { journalDirectory } from "../journal.ts";
import { repositoryFixture } from "./fixtures.ts";

const current = fileURLToPath(new URL("../../dist/plugin/", import.meta.url));
test("explicit journal overrides the plugin default and requires an absolute path", () => {
	assert.equal(
		journalDirectory({
			UMPIRE_DATA_DIR: "/private/old",
			UMPIRE_PLUGIN_RUNS: "/private/new",
		}),
		"/private/old",
	);
	assert.equal(
		journalDirectory({ UMPIRE_PLUGIN_RUNS: "/private/new" }),
		"/private/new",
	);
	assert.throws(() => journalDirectory({ UMPIRE_DATA_DIR: "relative" }));
});

test("the renamed package opens a version-one journal, keeps its receipt and rejects a second owner", async () => {
	const fixture = await repositoryFixture();
	const root = await mkdtemp(join(tmpdir(), "umpire-upgrade-"));
	const privateDir = join(root, "runs");
	const clients = new Set<Client>();
	const connect = async (plugin: string, name: string) => {
		const client = new Client({ name: "upgrade-fixture", version: "1" });
		clients.add(client);
		await client.connect(
			new StdioClientTransport({
				args: [join(plugin, "runtime/server.js"), "--enable-writes"],
				command: process.execPath,
				cwd: root,
				env: { PATH: process.env.PATH ?? "", [name]: privateDir },
			}),
		);
		return client;
	};
	const call = async (
		client: Client,
		name: string,
		args: Record<string, unknown>,
	) => {
		const result = await client.callTool({ arguments: args, name });
		assert.notEqual(result.isError, true);
		return JSON.parse(JSON.stringify(result)).structuredContent.data;
	};
	try {
		const oldBundle = join(root, "old");
		const newBundle = join(root, "new");
		await cp(process.env.UMPIRE_TEST_LEGACY_BUNDLE ?? current, oldBundle, {
			recursive: true,
		});
		await cp(current, newBundle, { recursive: true });
		// The remote accepts one fictional claim, then loses the response.
		const helper = `
import {randomBytes} from "node:crypto";
import {join} from "node:path";
const root = join(import.meta.dir, "../..");
const args = process.argv.slice(2);
const value = flag => args[args.indexOf(flag) + 1];
const remote = Bun.file(join(root, "remote.json"));
if (args[0] === "status") {
	console.log(await remote.exists() ? await remote.text() : "null");
} else {
	const count = Bun.file(join(root, "effects"));
	await Bun.write(count, String(await count.exists() ? Number(await count.text()) + 1 : 1));
	const now = Date.now();
	await Bun.write(remote, JSON.stringify({
		version: 1, resource: value("--resource"), run: value("--run"),
		token: randomBytes(20).toString("hex"), state: "active",
		scope: ["fixture"], project: "example/1",
		updated_at: new Date(now).toISOString(),
		expires_at: new Date(now + 900000).toISOString()
	}));
	process.exit(1);
}
`;
		if (
			process.env.UMPIRE_TEST_LEGACY_BUNDLE &&
			!existsSync(join(oldBundle, "scripts/claim.mjs"))
		) {
			// A pre-migration server dispatches Python. Route that call to the same fictional remote.
			await writeFile(
				join(oldBundle, "scripts/claim.py"),
				`import os, pathlib, sys
os.execvp("bun", ["bun", "--no-env-file", str(pathlib.Path(__file__).with_suffix(".mjs")), *sys.argv[1:]])
`,
			);
		}
		for (const bundle of [oldBundle, newBundle])
			await writeFile(join(bundle, "scripts/claim.mjs"), helper);
		const original = await connect(oldBundle, "UMPIRE_DATA_DIR");
		const opened = await call(original, "umpire_open_run", {
			generation: null,
			remote: "origin",
			repositoryDirectory: fixture.directory,
			run: fixture.run,
		});
		const operationId = randomUUID();
		const prepared = await call(original, "umpire_prepare_operation", {
			generation: opened.generation,
			operationId,
			payload: {
				action: "acquire",
				expect: null,
				kind: "claim",
				remote: "origin",
				resource: "issue-123",
				scopes: ["fixture"],
			},
			runId: fixture.run.id,
		});
		const lost = await original.callTool({
			arguments: {
				generation: prepared.generation,
				operationId,
				runId: fixture.run.id,
			},
			name: "umpire_execute_operation",
		});
		assert.equal(lost.isError, true);
		const observer = await connect(newBundle, "UMPIRE_DATA_DIR");
		const busy = await observer.callTool({
			arguments: { runId: fixture.run.id },
			name: "umpire_inspect",
		});
		assert.equal(busy.isError, true);
		await observer.close();
		await original.close();
		const replacement = await connect(newBundle, "UMPIRE_DATA_DIR");
		const read = await call(replacement, "umpire_inspect", {
			runId: fixture.run.id,
		});
		assert.equal(read.runId, fixture.run.id);
		assert.equal(read.operations[0].id, operationId);
		assert.equal(read.operations[0].attempts, 1);
		assert.equal(read.gate.ready, false);
		const same = await call(replacement, "umpire_inspect", {
			runId: fixture.run.id,
		});
		assert.deepEqual(read.operations, same.operations);
		assert.equal(same.generation, read.generation);
		const duplicate = await replacement.callTool({
			arguments: {
				generation: read.generation,
				operationId,
				runId: fixture.run.id,
			},
			name: "umpire_execute_operation",
		});
		assert.equal(duplicate.isError, true);
		await call(replacement, "umpire_open_run", {
			generation: read.generation,
			remote: "origin",
			repositoryDirectory: fixture.directory,
			run: fixture.run,
		});
		const terminal = await call(replacement, "umpire_readback_operation", {
			operationId,
			runId: fixture.run.id,
		});
		assert.equal(terminal.operations[0].status, "succeeded");
		assert.equal(await readFile(join(root, "effects"), "utf8"), "1");
	} finally {
		await Promise.allSettled([...clients].map((client) => client.close()));
		await rm(root, { force: true, recursive: true });
		await rm(fixture.root, { force: true, recursive: true });
	}
});
