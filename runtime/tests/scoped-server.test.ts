import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { z } from "zod";
import project from "../../package.json" with { type: "json" };
import { repositoryFixture } from "./fixtures.ts";

test("copied transport exposes one configured checkout or one fixed report, without accepting remote paths", async () => {
	const fixture = await repositoryFixture();
	const binary = fileURLToPath(
		new URL("../../dist/plugin/runtime/scoped-server.js", import.meta.url),
	);
	const open = async (args: string[]) => {
		const client = new Client({ name: "scoped-fixture", version: "1" });
		await client.connect(
			new StdioClientTransport({
				args: [binary, ...args],
				command: process.execPath,
				cwd: fixture.root,
			}),
		);
		return client;
	};
	const journal = join(fixture.root, "scoped");
	const checkout = await open([
		"--checkout",
		fixture.directory,
		"--journal",
		journal,
	]);
	let shared: Client | undefined;
	try {
		assert.equal(checkout.getServerVersion()?.version, project.version);
		const icons = checkout.getServerVersion()?.icons;
		assert.equal(icons?.[0]?.mimeType, "image/png");
		const { tools } = await checkout.listTools();
		for (const tool of tools) {
			assert.deepEqual(tool.icons, icons);
			assert.ok(tool.title?.trim(), tool.name);
			assert.equal(tool.annotations?.title, tool.title);
			assert.equal(tool.annotations?.openWorldHint, false);
			assert.equal(
				tool.annotations.readOnlyHint,
				tool.name === "umpire_checkout_report",
			);
		}
		assert.deepEqual(tools.map((t) => t.name).sort(), [
			"umpire_checkout_readiness",
			"umpire_checkout_report",
		]);
		const id = randomUUID();
		const result = await checkout.callTool({
			arguments: { id },
			name: "umpire_checkout_readiness",
		});
		assert(!result.isError);
		const packet = z.object({
			data: z.object({ id: z.uuid(), state: z.literal("complete") }),
		});
		assert.equal(packet.parse(result.structuredContent).data.id, id);
		assert(!JSON.stringify(result).includes(fixture.root));
		const [scope] = await readdir(journal);
		shared = await open([
			"--report",
			join(journal, scope, "readiness", `${id}.umpire-run`),
		]);
		const reports = (await shared.listTools()).tools;
		assert.deepEqual(
			reports.map((t) => t.name),
			["umpire_shared_readiness"],
		);
		assert.ok(reports[0]?.title?.trim());
		assert.equal(reports[0]?.annotations?.readOnlyHint, true);
		assert.equal(
			packet.parse(
				(
					await shared.callTool({
						arguments: {},
						name: "umpire_shared_readiness",
					})
				).structuredContent,
			).data.id,
			id,
		);
		const wrong = await shared
			.callTool({
				arguments: { path: fixture.directory },
				name: "umpire_shared_readiness",
			})
			.catch(() => ({ isError: true }));
		assert.equal(wrong.isError, true);
	} finally {
		await shared?.close();
		await checkout.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});
