import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { setupView } from "@umpire/contracts/setup-model";
import { serveSetup } from "../setup-http.ts";

const assets = fileURLToPath(
	new URL("../../dist/plugin/runtime/", import.meta.url),
);
test("packaged setup separates preview from one-use, project-bound panel confirmation", async () => {
	const home = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-setup-app-")),
	);
	const root = join(home, "project");
	await mkdir(root);
	const client = new Client({ name: "setup-test", version: "1.0.0" });
	try {
		await client.connect(
			new StdioClientTransport({
				args: [join(assets, "server.js")],
				command: process.execPath,
				cwd: root,
				env: {
					...process.env,
					HOME: home,
					UMPIRE_DATA_DIR: join(root, "private"),
					UMPIRE_TRACKING_HOME: join(home, "tracking"),
					XDG_STATE_HOME: join(home, "state"),
				},
			}),
		);
		const tools = (await client.listTools()).tools;
		assert.deepEqual(
			tools.find((t) => t.name === "umpire_apply_setup")?._meta?.ui,
			{ visibility: ["app"] },
		);
		const resource = await client.readResource({
			uri: "ui://umpire/setup/v1.html",
		});
		assert.match(JSON.stringify(resource.contents[0]), /Set up Umpire/);
		const read = () =>
			client.callTool({
				arguments: { projectRoot: root },
				name: "umpire_setup",
			});
		const first = await read();
		assert.ok(first.structuredContent, JSON.stringify(first.content));
		const view = setupView.parse(first.structuredContent);
		assert.ok(view.revision);
		assert.equal(existsSync(join(root, ".umpire/config.json")), false);
		const input = { apply: view.revision, choices: view.choices };
		const attempt = await client
			.callTool({
				arguments: { input, projectRoot: root },
				name: "umpire_setup",
			})
			.catch(() => ({ isError: true }));
		assert.equal(attempt.isError, true);
		assert.equal(existsSync(join(root, ".umpire/config.json")), false);
		const submit = (projectRoot: string, setupToken: unknown) =>
			client.callTool({
				arguments: { input, projectRoot, setupToken },
				name: "umpire_apply_setup",
			});
		assert.equal(
			(await submit(tmpdir(), first._meta?.setupToken)).isError,
			true,
		);
		const next = await read();
		const applied = await submit(root, next._meta?.setupToken);
		assert.ok(applied.structuredContent, JSON.stringify(applied.content));
		assert.equal(setupView.parse(applied.structuredContent).applied, true);
		assert.ok(
			existsSync(join(home, "state/umpire/dashboard-projects/projects.sqlite")),
		);
		assert.equal((await submit(root, next._meta?.setupToken)).isError, true);
		assert.equal(
			setupView.parse((await read()).structuredContent).configured,
			true,
		);
	} finally {
		await client.close();
		await rm(home, { force: true, recursive: true });
	}
});
test("local setup rejects untrusted origins, missing tokens, oversized bodies and project substitution", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-setup-http-"));
	const { server, url } = await serveSetup(
		root,
		await readFile(join(assets, "setup.html"), "utf8"),
	);
	try {
		const { origin } = new URL(url);
		assert.equal((await fetch(origin)).status, 404);
		const response = await fetch(url);
		assert.equal(response.headers.get("cache-control"), "no-store");
		const html = await response.text();
		const token = html.match(
			/name="umpire-setup-token" content="([a-f0-9]+)"/,
		)?.[1];
		assert.ok(token);
		const post = (body: string, source = origin, key = token) =>
			fetch(`${origin}/setup`, {
				body,
				headers: {
					"content-type": "application/json",
					origin: source,
					"x-umpire-setup": key,
				},
				method: "POST",
			});
		assert.equal((await post("{}", "https://example.org")).status, 403);
		assert.equal((await post("{}", origin, "")).status, 403);
		assert.equal((await post("x".repeat(33000))).status, 413);
		assert.equal((await post(JSON.stringify({ root: tmpdir() }))).status, 400);
		const view = setupView.parse(await (await post("{}")).json());
		assert.equal(view.root, await realpath(root));
		assert.equal(existsSync(join(root, ".umpire/config.json")), false);
	} finally {
		server.close();
		server.closeAllConnections();
		await rm(root, { force: true, recursive: true });
	}
});
