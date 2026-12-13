import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { z } from "zod";
import { runProcess } from "../process.ts";
import { fingerprint, RunStore } from "../store.ts";
import { repositoryFixture } from "./fixtures.ts";

const root = await mkdtemp(join(tmpdir(), "umpire-browser-"));
const fixture = await repositoryFixture();
const dataDirectory = join(root, "state");
const plugin = fileURLToPath(new URL("../../dist/plugin/", import.meta.url));
const criteria = [
	// biome-ignore assist/source/useSortedKeys: The criteria hash must match the parsed criterion field order.
	{
		id: "AC-1",
		description:
			"Contract checks have reproducible evidence at the current revision.",
		authority: "agent" as const,
		required: true,
	},
	// biome-ignore assist/source/useSortedKeys: The criteria hash must match the parsed criterion field order.
	{
		id: "AC-2",
		description: "The owner has accepted the product behavior.",
		authority: "human" as const,
		required: true,
	},
	// biome-ignore assist/source/useSortedKeys: The criteria hash must match the parsed criterion field order.
	{
		id: "AC-3",
		description: "The fetched main branch contains the parent merge commit.",
		authority: "agent" as const,
		required: true,
	},
];
const baseline = {
	...fixture.run,
	claims: [
		{
			expiresAt: new Date(Date.now() + 900000).toISOString(),
			resource: "issue-123",
			runId: fixture.run.id,
			state: "active" as const,
			token: randomBytes(20).toString("hex"),
		},
	],
	criteria,
	evidence: [
		{
			actor: "agent" as const,
			conditions: "Fictional local SDK fixture; no live GitHub acceptance.",
			criterionId: "AC-1",
			id: "fixture-check",
			observedAt: new Date(Date.now() - 1000).toISOString(),
			result: "pass" as const,
			revision: {
				...fixture.run.revision,
				criteriaHash: fingerprint(criteria),
			},
			schemaVersion: 1 as const,
			source: "https://github.com/example/project/pull/1",
		},
		{
			actor: "human" as const,
			conditions: "Fictional owner review awaiting a decision.",
			criterionId: "AC-2",
			id: "fixture-review",
			observedAt: new Date(Date.now() - 1000).toISOString(),
			result: "pending" as const,
			revision: {
				...fixture.run.revision,
				criteriaHash: fingerprint(criteria),
			},
			schemaVersion: 1 as const,
			source: "https://github.com/example/project/pull/1",
		},
	],
	revision: { ...fixture.run.revision, criteriaHash: fingerprint(criteria) },
	scope: "Umpire 0.1 local delivery test with fictional data",
};
const store = new RunStore();
await store.initialize(dataDirectory);
await store.write(baseline, null);
await store.close();
const client = new Client({ name: "umpire-browser-fixture", version: "0.1.0" });
await client.connect(
	new StdioClientTransport({
		args: [join(plugin, "runtime/server.js")],
		command: process.execPath,
		cwd: root,
		env: { ...process.env, UMPIRE_DATA_DIR: dataDirectory },
	}),
);
const opened = await client.callTool({
	arguments: {
		generation: 0,
		remote: "origin",
		repositoryDirectory: fixture.directory,
		run: baseline,
	},
	name: "umpire_open_run",
});
if (opened.isError) throw new Error("Fixture context failed");
const state = z
	.object({
		structuredContent: z.object({ data: z.object({ generation: z.number() }) }),
	})
	.parse(opened);
const assigned = await client.callTool({
	arguments: {
		assignment: {
			access: "read",
			deadline: new Date(Date.now() + 900000).toISOString(),
			decision: {
				before: "verifying",
				criterionId: "AC-1",
				id: "map-consumers",
				interaction: "one-shot",
				required: true,
			},
			id: randomUUID(),
			output: "Return exact source references and evidence gaps.",
			question: "Map the owning contracts before verification.",
			resources: [],
			revision: baseline.revision,
			role: "scout",
			runId: baseline.id,
			schemaVersion: 1,
			stopConditions: ["Source unavailable"],
		},
		generation: state.structuredContent.data.generation,
		runId: baseline.id,
	},
	name: "umpire_assign",
});
if (assigned.isError) throw new Error("Fixture assignment failed");
const resource = z
	.object({ contents: z.array(z.object({ text: z.string() })) })
	.parse(await client.readResource({ uri: "ui://umpire/inspector/v1.html" }));
const html = resource.contents[0].text;
const hostJS = join(root, "host.js");
await runProcess(
	process.execPath,
	[
		"build",
		fileURLToPath(new URL("./preview-host.ts", import.meta.url)),
		"--target=browser",
		"--packages=bundle",
		"--outfile",
		hostJS,
	],
	{ cwd: fileURLToPath(new URL("../../", import.meta.url)) },
);

let origin = "";
const scenarios = z.enum([
	"normal",
	"long",
	"stale",
	"empty",
	"error",
	"cancel",
]);
let toolCalls = 0;
async function body(request: import("node:http").IncomingMessage) {
	let value = "";
	for await (const chunk of request) {
		value += chunk.toString();
		if (Buffer.byteLength(value) > 4096) throw new Error("Body limit");
	}
	return JSON.parse(value);
}
const server = createServer(async (request, response) => {
	try {
		if (request.headers.host !== new URL(origin).host) {
			response.writeHead(403).end();
			return;
		}
		const url = new URL(request.url ?? "/", origin);
		response.setHeader("Cache-Control", "no-store");
		if (request.method === "POST") {
			if (request.headers.origin !== origin) {
				response.writeHead(403).end();
				return;
			}
			const input = await body(request);
			response.setHeader("Content-Type", "application/json");
			if (url.pathname === "/tool") {
				toolCalls++;
				const parsed = z
					.object({
						arguments: z.object({ runId: z.literal(baseline.id) }),
						fail: z.boolean(),
						name: z.literal("umpire_inspect"),
					})
					.parse(input);
				if (parsed.fail) {
					response.writeHead(503).end("{}");
					return;
				}
				const result = await client.callTool({
					arguments: parsed.arguments,
					name: parsed.name,
				});
				response.end(JSON.stringify(result));
				return;
			}
			if (url.pathname === "/initial") {
				const scenario = scenarios.parse(input.scenario);
				const result = await client.callTool({
					arguments: { runId: baseline.id },
					name: "umpire_show_inspector",
				});
				const data = z
					.object({
						structuredContent: z.object({
							data: z.record(z.string(), z.unknown()),
						}),
					})
					.parse(result);
				if (scenario === "stale") {
					// A controlled stale observation, not a claim that the MCP read itself occurred earlier.
					const projection = data.structuredContent.data;
					projection.observedAt = new Date(Date.now() - 120000).toISOString();
				}
				if (scenario === "long") {
					data.structuredContent.data.scope =
						"Fictional overflow fixture. " +
						"A deliberately long delivery description must remain readable on narrow screens. ".repeat(
							12,
						) +
						"<img src=x onerror=alert(1)> /Users/private/capture ghp_12345678901234567890";
					// The fixture exercises hostile textual content at the presentation boundary.
					data.structuredContent.data.scope = String(
						data.structuredContent.data.scope,
					)
						.replace("/Users/private/capture", "[local reference omitted]")
						.replace("ghp_12345678901234567890", "[credential omitted]");
				}
				response.end(JSON.stringify(data));
				return;
			}
			response.writeHead(404).end("{}");
			return;
		}
		if (request.method !== "GET") {
			response.writeHead(405).end();
			return;
		}
		if (url.pathname === "/observations") {
			response.setHeader("Content-Type", "application/json");
			response.end(JSON.stringify({ toolCalls }));
			return;
		}
		if (url.pathname === "/resource" || url.pathname === "/standalone") {
			response.setHeader("Content-Type", "text/html; charset=utf-8");
			response.end(html);
			return;
		}
		if (url.pathname === "/host.js") {
			response.setHeader("Content-Type", "text/javascript");
			response.end(await readFile(hostJS));
			return;
		}
		if (url.pathname !== "/") {
			response.writeHead(404).end();
			return;
		}
		response.setHeader("Content-Type", "text/html; charset=utf-8");
		response.end(
			'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
				"<title>Umpire SDK fixture</title><style>body{margin:0;background:#e3e7e2;color:#172820;font:14px system-ui}header{padding:16px 20px}h1{font-size:18px;margin:0 0 6px}p{margin:0 0 12px}label{margin-right:16px}select{font:inherit;min-height:36px}iframe{border:0;display:block;width:100%;height:1800px}</style>" +
				"<header><h1>Umpire SDK fixture</h1><p>Fictional data through the packaged MCP resource and SDK bridge. No live GitHub writes or installed-host compatibility is implied.</p>" +
				'<label>Theme <select id="theme"><option value="light">Light</option><option value="dark">Dark</option></select></label>' +
				'<label>Scenario <select id="scenario"><option value="normal">Normal</option><option value="long">Long content</option><option value="stale">Stale view</option><option value="empty">Empty</option><option value="error">Refresh failure</option><option value="cancel">Cancelled update</option></select></label></header>' +
				'<iframe id="app" title="Umpire delivery inspector" sandbox="allow-scripts"></iframe><script type="module" src="/host.js"></script></html>',
		);
	} catch {
		response.writeHead(400).end("Fixture request rejected");
	}
});
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string")
	throw new Error("No preview address");
origin = `http://127.0.0.1:${address.port}`;
console.log(`Umpire SDK fixture: ${origin}`);
if (process.env.UMPIRE_PREVIEW_INFO) {
	await writeFile(
		process.env.UMPIRE_PREVIEW_INFO,
		JSON.stringify({
			fixtureRoot: fixture.root,
			origin,
			pid: process.pid,
			root,
		}),
		{
			flag: "wx",
			mode: 0o600,
		},
	);
}
let closing = false;
async function close() {
	if (closing) return;
	closing = true;
	await client.close();
	await new Promise<void>((resolve) => server.close(() => resolve()));
	await rm(root, { force: true, recursive: true });
	await rm(fixture.root, { force: true, recursive: true });
}
process.once("SIGINT", () => {
	void close();
});
process.once("SIGTERM", () => {
	void close();
});
