import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { dashboardPort } from "@umpire/contracts/dashboard-port";

type Listener = { url: URL; stop(force: boolean): Promise<void> };
declare const Bun: {
	serve(options: {
		fetch(request: Request, listener: Listener): Promise<Response>;
		hostname: string;
		port: number;
		maxRequestBodySize: number;
	}): Listener;
};

const reads = new Set([
	"umpire_show_dashboard",
	"umpire_dashboard_archive",
	"umpire_dashboard_refresh",
	"umpire_dashboard_item",
]);

function reply(body: string | null, type: string, status = 200) {
	return new Response(body, {
		headers: {
			"Cache-Control": "no-store",
			"Content-Type": type,
			"X-Content-Type-Options": "nosniff",
			"X-Frame-Options": "DENY",
		},
		status,
	});
}

export async function startBrowserDashboard({
	project,
	initialProject,
	port,
	runtimeDirectory,
	editable = false,
}: {
	project?: string;
	initialProject?: string;
	port: string | number;
	runtimeDirectory: string;
	editable?: boolean;
}) {
	if (initialProject !== undefined && (project !== undefined || !editable))
		throw new Error("Choose a fixed root or an initial project.");
	const selected = project === undefined ? undefined : resolve(project);
	if (!selected && !editable) throw new Error("Select a preview project.");
	const listenPort = dashboardPort(String(port), true);
	const [hostScript, template] = await Promise.all(
		["dashboard-host.js", "standalone.html"].map((file) =>
			readFile(resolve(runtimeDirectory, file), "utf8"),
		),
	);
	const html = template
		.replace(
			"INITIAL_DASHBOARD_TOOL",
			selected || initialProject
				? "umpire_show_dashboard"
				: "umpire_open_dashboard",
		)
		.replace("INITIAL_PROJECT_PATH", () =>
			initialProject ? encodeURIComponent(resolve(initialProject)) : "",
		);
	const tools = new Set(reads);
	if (!selected) tools.add("umpire_open_dashboard");
	if (editable) {
		for (const action of [
			"create",
			"create_sprint",
			"edit",
			"move",
			"assign",
			"schedule",
			"set_sprint",
			"sync_settings",
			"sync_task",
		])
			tools.add(`umpire_dashboard_${action}`);
	}
	const client = new Client({ name: "umpire-browser", version: "1" });
	try {
		await client.connect(
			new StdioClientTransport({
				args: [
					resolve(runtimeDirectory, "scoped-server.js"),
					editable ? "--browser-dashboard" : "--dashboard",
					...(selected ? [selected] : []),
				],
				command: process.execPath,
				cwd: selected,
				env: {
					...(process.env.UMPIRE_TRACKING_HOME && {
						UMPIRE_TRACKING_HOME: process.env.UMPIRE_TRACKING_HOME,
					}),
					...(process.env.XDG_STATE_HOME && {
						XDG_STATE_HOME: process.env.XDG_STATE_HOME,
					}),
				},
			}),
		);
		const server = Bun.serve({
			async fetch(request, listener) {
				const url = listener.url;
				if (request.headers.get("host") !== url.host)
					return reply(null, "text/plain", 403);
				const path = new URL(request.url).pathname;
				if (request.method === "GET") {
					if (path === "/") return reply(html, "text/html; charset=utf-8");
					if (path === "/host.js") return reply(hostScript, "text/javascript");
				}
				if (request.method === "POST" && path === "/tool") {
					if (request.headers.get("origin") !== url.origin)
						return reply(null, "text/plain", 403);
					try {
						const params = await request.json();
						if (!tools.has(params.name)) return reply(null, "text/plain", 403);
						const result = await client.callTool({
							arguments: params.arguments,
							name: params.name,
						});
						return reply(JSON.stringify(result), "application/json");
					} catch {
						return reply(null, "text/plain", 400);
					}
				}
				return reply(null, "text/plain", 404);
			},
			hostname: "127.0.0.1",
			maxRequestBodySize: editable ? 128_000 : 8192,
			port: listenPort,
		});
		return {
			async close() {
				await server.stop(true);
				await client.close();
			},
			url: server.url.origin,
		};
	} catch (error) {
		await client.close();
		throw error;
	}
}
