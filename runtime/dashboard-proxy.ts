import { constants } from "node:crypto";
import { readFile } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { dashboardPort } from "@umpire/contracts/dashboard-port";
import {
	dashboardAuthorization,
	dashboardBodyLimit,
	dashboardToken,
} from "./dashboard-http.ts";

declare const Bun: {
	serve(options: {
		fetch: (request: Request) => Response | Promise<Response>;
		hostname: string;
		maxRequestBodySize: number;
		port: number;
		tls: { cert: Buffer; key: Buffer; secureOptions: number };
	}): { port: number; stop: (force?: boolean) => Promise<void> };
};

const methods = new Set(["GET", "POST", "DELETE"]);
const requestHeaders = [
	"accept",
	"content-type",
	"last-event-id",
	"mcp-method",
	"mcp-name",
	"mcp-protocol-version",
	"mcp-session-id",
];
const responseHeaders = [
	"allow",
	"content-type",
	"mcp-protocol-version",
	"mcp-session-id",
	"retry-after",
];

function copyHeaders(source: Headers, keys: string[], target: Headers) {
	for (const key of keys) {
		const value = source.get(key);
		if (value !== null) target.set(key, value);
	}
}

export async function serveDashboardProxy(
	publicHostArgument: string,
	upstreamPortArgument: string,
	httpsPortArgument: string,
) {
	const publicHost = publicHostArgument.toLowerCase();
	const validLabel = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
	if (
		publicHost.length > 253 ||
		!publicHost.split(".").every((label) => validLabel.test(label))
	) {
		throw new Error("Select one dashboard proxy hostname.");
	}
	const upstreamPort = dashboardPort(upstreamPortArgument);
	const port = dashboardPort(httpsPortArgument, true);
	const hostname = process.env.UMPIRE_DASHBOARD_PROXY_BIND ?? "127.0.0.1";
	if (hostname !== "127.0.0.1" && hostname !== "0.0.0.0") {
		throw new Error("Select a supported dashboard proxy bind address.");
	}
	const upstreamToken = dashboardToken("UMPIRE_DASHBOARD_TOKEN");
	const proxyToken = dashboardToken("UMPIRE_DASHBOARD_PROXY_TOKEN");
	if (proxyToken === upstreamToken)
		throw new Error("Use distinct dashboard tokens.");
	const authorize = dashboardAuthorization(proxyToken);
	const certificate = process.env.UMPIRE_DASHBOARD_TLS_CERT ?? "";
	const privateKey = process.env.UMPIRE_DASHBOARD_TLS_KEY ?? "";
	if (!isAbsolute(certificate) || !isAbsolute(privateKey)) {
		throw new Error("Select absolute TLS certificate and private key paths.");
	}
	const [cert, key] = await Promise.all([
		readFile(certificate),
		readFile(privateKey),
	]);
	const upstreamHost = `127.0.0.1:${upstreamPort}`;
	const upstreamURL = `http://${upstreamHost}/mcp`;
	const server = Bun.serve({
		async fetch(request) {
			const host = request.headers.get("host")?.toLowerCase();
			if (
				(host !== publicHost &&
					host !== `${publicHost}:443` &&
					host !== `${publicHost}:${server.port}`) ||
				request.headers.has("origin")
			) {
				return new Response(null, { status: 403 });
			}
			if (!/^https:\/\/[^/?#]+\/mcp$/.test(request.url)) {
				return new Response(null, { status: 404 });
			}
			const unauthorized = authorize(request);
			if (unauthorized) return unauthorized;
			if (!methods.has(request.method)) {
				return new Response(null, {
					headers: { allow: "GET, POST, DELETE" },
					status: 405,
				});
			}
			const headers = new Headers({
				authorization: `Bearer ${upstreamToken}`,
				host: upstreamHost,
			});
			copyHeaders(request.headers, requestHeaders, headers);
			try {
				const init = {
					body: request.body,
					headers,
					method: request.method,
					proxy: false,
					redirect: "error" as const,
					signal: request.signal,
				};
				const result = await fetch(upstreamURL, init);
				if (result.status === 401) {
					await result.body?.cancel();
					return new Response(null, { status: 502 });
				}
				const reply = new Headers({ "cache-control": "no-store" });
				copyHeaders(result.headers, responseHeaders, reply);
				return new Response(result.body, {
					headers: reply,
					status: result.status,
				});
			} catch {
				return new Response(null, { status: 502 });
			}
		},
		hostname,
		maxRequestBodySize: dashboardBodyLimit,
		port,
		tls: {
			cert,
			key,
			secureOptions: constants.SSL_OP_NO_TLSv1 | constants.SSL_OP_NO_TLSv1_1,
		},
	});
	process.stderr.write(
		`Umpire dashboard proxy listening on HTTPS port ${server.port}.\n`,
	);
	for (const name of ["SIGINT", "SIGTERM"] as const) {
		process.once(name, () => void server.stop(true));
	}
}
