import { createHash, timingSafeEqual } from "node:crypto";
import {
	createMcpHandler,
	hostHeaderValidationResponse,
	type McpServer,
	originValidationResponse,
} from "@modelcontextprotocol/server";
import { dashboardPort } from "@umpire/contracts/dashboard-port";

declare const Bun: {
	serve(options: {
		fetch: (request: Request) => Response | Promise<Response>;
		hostname: string;
		port: number;
	}): { port: number; stop: (force?: boolean) => Promise<void> };
};

export const dashboardBodyLimit = 128_000;

export function dashboardToken(
	name: "UMPIRE_DASHBOARD_TOKEN" | "UMPIRE_DASHBOARD_PROXY_TOKEN",
) {
	const token = process.env[name];
	if (!token || !/^[a-zA-Z0-9_.~-]{32,256}$/.test(token)) {
		throw new Error(`Provide ${name} with at least 32 URL-safe characters.`);
	}
	return token;
}

export function dashboardAuthorization(token: string) {
	const expected = createHash("sha256").update(`Bearer ${token}`).digest();
	return (request: Request) => {
		const actual = createHash("sha256")
			.update(request.headers.get("authorization") ?? "")
			.digest();
		if (!timingSafeEqual(actual, expected)) {
			return new Response(null, {
				headers: { "www-authenticate": 'Bearer realm="Umpire dashboard"' },
				status: 401,
			});
		}
		return undefined;
	};
}

export function serveDashboardHTTP(
	factory: () => McpServer,
	portArgument: string,
) {
	const port = dashboardPort(portArgument, true);
	const authorize = dashboardAuthorization(
		dashboardToken("UMPIRE_DASHBOARD_TOKEN"),
	);
	const handler = createMcpHandler(factory, {
		legacy: "stateless",
		maxRequestBodySize: dashboardBodyLimit,
	});
	const server = Bun.serve({
		fetch(request) {
			if (new URL(request.url).pathname !== "/mcp")
				return new Response(null, { status: 404 });
			const invalid =
				hostHeaderValidationResponse(request, ["127.0.0.1", "localhost"]) ??
				originValidationResponse(request, []) ??
				authorize(request);
			return invalid ?? handler.fetch(request);
		},
		hostname: "127.0.0.1",
		port,
	});
	process.stderr.write(
		`Umpire dashboard listening on loopback port ${server.port}.\n`,
	);
	const close = () => {
		void handler.close().finally(() => server.stop(true));
	};
	for (const name of ["SIGINT", "SIGTERM"] as const) process.once(name, close);
}
