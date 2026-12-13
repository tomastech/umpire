import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingHttpHeaders } from "node:http";
import { request as httpsRequest } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	Client,
	StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { dashboardSummary } from "@umpire/contracts/dashboard-model";
import { dashboardURI } from "../dashboard.ts";
import { dashboardBodyLimit } from "../dashboard-http.ts";
import { TrackingStore } from "../tracking-store.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

const server = fileURLToPath(
	new URL("../../dist/plugin/runtime/scoped-server.js", import.meta.url),
);

function start(args: string[], env: NodeJS.ProcessEnv) {
	return spawn(process.execPath, [server, ...args], {
		env: { ...process.env, ...env },
		stdio: ["ignore", "ignore", "pipe"],
	});
}

async function readPort(child: ChildProcess) {
	assert(child.stderr);
	const [line] = await once(child.stderr, "data", {
		signal: AbortSignal.timeout(5000),
	});
	const port = /port (\d+)/.exec(String(line))?.[1];
	assert(port, String(line));
	return Number(port);
}

async function stop(child: ChildProcess) {
	if (child.exitCode !== null || child.signalCode !== null) return;
	child.kill();
	await once(child, "exit", { signal: AbortSignal.timeout(5000) });
}

async function certificate(root: string) {
	const cert = join(root, "test-cert.pem");
	const key = join(root, "test-key.pem");
	const config = join(root, "test-tls.cnf");
	await writeFile(
		config,
		`
[req]
distinguished_name = subject
x509_extensions = extensions
prompt = no
[subject]
CN = localhost
[extensions]
subjectAltName = DNS:localhost, IP:127.0.0.1
`,
	);
	const result = spawnSync(
		"openssl",
		[
			"req",
			"-x509",
			"-newkey",
			"rsa:2048",
			"-nodes",
			"-days",
			"1",
			"-config",
			config,
			"-keyout",
			key,
			"-out",
			cert,
		],
		{ encoding: "utf8", timeout: 5000 },
	);
	assert.equal(result.status, 0, result.error?.message ?? result.stderr);
	return { ca: await readFile(cert), cert, key };
}

function request(
	port: number,
	ca: Buffer,
	{
		path = "/mcp",
		headers,
		method = "GET",
		body,
		tlsVersion,
	}: {
		path?: string;
		headers?: Record<string, string>;
		method?: string;
		body?: string;
		tlsVersion?: "TLSv1.1" | "TLSv1.2";
	} = {},
) {
	return new Promise<{
		body: string;
		headers: IncomingHttpHeaders;
		status: number;
	}>((resolve, reject) => {
		const connection = httpsRequest(
			{
				ca,
				headers: { host: `localhost:${port}`, ...headers },
				hostname: "127.0.0.1",
				maxVersion: tlsVersion,
				method,
				minVersion: tlsVersion,
				path,
				port,
				servername: "localhost",
				signal: AbortSignal.timeout(5000),
			},
			(response) => {
				let text = "";
				response.setEncoding("utf8");
				response.on("data", (chunk: string) => {
					text += chunk;
				});
				response.on("error", reject);
				response.on("end", () =>
					resolve({
						body: text,
						headers: response.headers,
						status: response.statusCode ?? 0,
					}),
				);
			},
		);
		connection.on("error", reject);
		connection.end(body);
	});
}

test("packaged HTTPS dashboard proxy authenticates and serves the project planner", async () => {
	const fixture = await mkdtemp(join(tmpdir(), "umpire-dashboard-proxy-"));
	const UMPIRE_DASHBOARD_TOKEN = randomBytes(32).toString("hex");
	const UMPIRE_DASHBOARD_PROXY_TOKEN = randomBytes(32).toString("hex");
	let upstream: ChildProcess | undefined;
	let proxy: ChildProcess | undefined;
	const client = new Client(
		{ name: "fixture", version: "1" },
		{
			versionNegotiation: { mode: { pin: "2026-07-28" } },
		},
	);
	try {
		const root = join(fixture, "project");
		await mkdir(root);
		const store = await TrackingStore.open(root);
		store.save(undefined, "issue", { title: "Planner fixture" });
		store.close();
		const { ca, cert, key } = await certificate(fixture);
		upstream = start(
			["--dashboard", root, "--http", "0", "--allow-status-changes"],
			{
				UMPIRE_DASHBOARD_TOKEN,
			},
		);
		const upstreamPort = await readPort(upstream);
		proxy = start(
			["--dashboard-proxy", "localhost", String(upstreamPort), "0"],
			{
				HTTP_PROXY: "http://127.0.0.1:1",
				NO_PROXY: "",
				UMPIRE_DASHBOARD_PROXY_BIND: undefined,
				UMPIRE_DASHBOARD_PROXY_TOKEN,
				UMPIRE_DASHBOARD_TLS_CERT: cert,
				UMPIRE_DASHBOARD_TLS_KEY: key,
				UMPIRE_DASHBOARD_TOKEN,
			},
		);
		const port = await readPort(proxy);
		const headers = {
			accept: "application/json, text/event-stream",
			authorization: `Bearer ${UMPIRE_DASHBOARD_PROXY_TOKEN}`,
			"content-type": "application/json",
		};
		await assert.rejects(() => request(port, ca, { tlsVersion: "TLSv1.1" }));
		const missing = await request(port, ca, { tlsVersion: "TLSv1.2" });
		assert.equal(missing.status, 401);
		assert.match(missing.headers["www-authenticate"] ?? "", /^Bearer /);
		assert.equal(
			(
				await request(port, ca, {
					headers: { authorization: `Bearer ${UMPIRE_DASHBOARD_TOKEN}` },
				})
			).status,
			401,
		);
		assert.equal(
			(
				await request(port, ca, {
					headers: { ...headers, host: "wrong.example" },
				})
			).status,
			403,
		);
		assert.equal(
			(
				await request(port, ca, {
					headers: { ...headers, origin: "https://unexpected.example" },
				})
			).status,
			403,
		);
		for (const path of ["/", "/mcp/", "/mcp?other=path"]) {
			assert.equal((await request(port, ca, { headers, path })).status, 404);
		}
		assert.equal(
			(await request(port, ca, { headers, method: "PUT" })).status,
			405,
		);
		assert.equal(
			(
				await request(port, ca, {
					body: "x".repeat(dashboardBodyLimit + 1),
					headers: {
						...headers,
						"content-length": String(dashboardBodyLimit + 1),
					},
					method: "POST",
				})
			).status,
			413,
		);

		const post = async (method: string, params?: unknown) => {
			const body = JSON.stringify({ id: 1, jsonrpc: "2.0", method, params });
			const response = await request(port, ca, {
				body,
				headers: { ...headers, host: "localhost:443" },
				method: "POST",
			});
			assert.equal(response.status, 200, response.body);
			assert.equal(response.headers["cache-control"], "no-store");
			const json = response.body.startsWith("{")
				? response.body
				: /^data:\s*(.+)$/m.exec(response.body)?.[1];
			assert(json, response.body);
			return JSON.parse(json).result;
		};
		const init = await post("initialize", {
			capabilities: {},
			clientInfo: { name: "fixture", version: "1" },
			protocolVersion: "2025-03-26",
		});
		assert.equal(init.serverInfo.name, "umpire-dashboard");
		await client.connect(
			new StreamableHTTPClientTransport(
				new URL(`https://localhost:${port}/mcp`),
				{
					fetch(input, options) {
						const trusted = { ...options, proxy: false, tls: { ca } };
						return fetch(input, trusted);
					},
					requestInit: { headers: { authorization: headers.authorization } },
				},
			),
		);
		assert.equal(client.getProtocolEra(), "modern");
		const { tools } = await client.listTools();
		assert.deepEqual(tools.map(({ name }) => name).sort(), [
			"umpire_dashboard_archive",
			"umpire_dashboard_item",
			"umpire_dashboard_refresh",
			"umpire_show_dashboard",
		]);
		const { contents } = await client.readResource({ uri: dashboardURI });
		const html = contents[0];
		assert(html && "text" in html);
		assert.equal(html.mimeType, "text/html;profile=mcp-app");
		assert.match(html.text, /id="dashboard"/);
		const result = await client.callTool({
			arguments: {},
			name: "umpire_show_dashboard",
		});
		const summary = dashboardSummary.parse(result.structuredContent).data;
		assert.equal(summary.project, "project");
		assert.equal(summary.items[0]?.title, "Planner fixture");
		assert.equal(summary.canMove, false);
		assert.equal(summary.moveToken, undefined);
		const item = summary.items[0];
		assert(item);
		const move = {
			destination: "done",
			expectedRevision: item.revision,
			id: item.id,
		};
		const update = (args: Record<string, unknown>) =>
			client.callTool({ arguments: args, name: "umpire_dashboard_move" });
		await assert.rejects(
			() => update(move),
			/Tool.*umpire_dashboard_move.*not found/i,
		);
		const again = await client.callTool({
			arguments: {},
			name: "umpire_dashboard_refresh",
		});
		const persisted = dashboardSummary.parse(again.structuredContent).data
			.items[0];
		assert.equal(persisted?.state, "open");
		assert.equal(persisted.revision, item.revision);
		await client.close();
		await stop(upstream);
		assert.equal((await request(port, ca, { headers })).status, 502);
	} finally {
		await client.close();
		if (proxy) await stop(proxy);
		if (upstream) await stop(upstream);
		await rm(fixture, { force: true, recursive: true });
	}
});

test("dashboard proxy forwards only MCP headers and rejects upstream redirects", async () => {
	const fixture = await mkdtemp(
		join(tmpdir(), "umpire-dashboard-proxy-headers-"),
	);
	const UMPIRE_DASHBOARD_TOKEN = randomBytes(32).toString("hex");
	const UMPIRE_DASHBOARD_PROXY_TOKEN = randomBytes(32).toString("hex");
	let proxy: ChildProcess | undefined;
	const observed: Array<{
		headers: IncomingHttpHeaders;
		url: string | undefined;
	}> = [];
	const upstream = createServer((incoming, response) => {
		observed.push({ headers: incoming.headers, url: incoming.url });
		if (incoming.headers["last-event-id"] === "redirect") {
			response.writeHead(302, { location: "/do-not-follow" });
			response.end();
			return;
		}
		response.writeHead(200, {
			"content-type": "text/event-stream",
			"mcp-session-id": "fixture-session",
			"set-cookie": "ignore=fixture",
		});
		response.write("data: first\n\n");
		response.end("data: last\n\n");
	});
	try {
		upstream.listen(0, "127.0.0.1");
		await once(upstream, "listening");
		const address = upstream.address();
		assert(address && typeof address !== "string");
		const { ca, cert, key } = await certificate(fixture);
		proxy = start(
			["--dashboard-proxy", "localhost", String(address.port), "0"],
			{
				UMPIRE_DASHBOARD_PROXY_BIND: undefined,
				UMPIRE_DASHBOARD_PROXY_TOKEN,
				UMPIRE_DASHBOARD_TLS_CERT: cert,
				UMPIRE_DASHBOARD_TLS_KEY: key,
				UMPIRE_DASHBOARD_TOKEN,
			},
		);
		const port = await readPort(proxy);
		assert.equal((await request(port, ca)).status, 401);
		assert.equal(observed.length, 0);
		const headers = {
			accept: "text/event-stream",
			authorization: `Bearer ${UMPIRE_DASHBOARD_PROXY_TOKEN}`,
			cookie: "ignore=fixture",
			"last-event-id": "first",
			"mcp-protocol-version": "2025-03-26",
			"mcp-session-id": "fixture-session",
			"x-forwarded-for": "192.0.2.1",
		};
		const stream = await request(port, ca, { headers });
		assert.equal(stream.status, 200);
		assert.equal(stream.body, "data: first\n\ndata: last\n\n");
		assert.equal(stream.headers["content-type"], "text/event-stream");
		assert.equal(stream.headers["mcp-session-id"], "fixture-session");
		assert.equal(stream.headers["set-cookie"], undefined);
		const received = observed[0];
		assert.equal(received?.url, "/mcp");
		assert.equal(received?.headers.host, `127.0.0.1:${address.port}`);
		assert(
			received?.headers.authorization === `Bearer ${UMPIRE_DASHBOARD_TOKEN}`,
		);
		assert.equal(received?.headers["mcp-protocol-version"], "2025-03-26");
		assert.equal(received?.headers["mcp-session-id"], "fixture-session");
		assert.equal(received?.headers["last-event-id"], "first");
		assert.equal(received?.headers.cookie, undefined);
		assert.equal(received?.headers["x-forwarded-for"], undefined);
		assert.equal(
			(
				await request(port, ca, {
					headers: { ...headers, "last-event-id": "redirect" },
				})
			).status,
			502,
		);
		assert.deepEqual(
			observed.map(({ url }) => url),
			["/mcp", "/mcp"],
		);
	} finally {
		if (proxy) await stop(proxy);
		upstream.close();
		upstream.closeAllConnections();
		await rm(fixture, { force: true, recursive: true });
	}
});
