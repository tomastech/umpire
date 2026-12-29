import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { type ReviewAuthor, reviewAuthor } from "./author.ts";
import { privateConfig } from "./private-config.ts";
import { reserveForwarding } from "./webrtc-forward-host.ts";
import { routeLifetime } from "./webrtc-forward-wire.ts";
import { pinnedAddress, privateIPv4 } from "./webrtc-policy.ts";

type Listener = {
	port: number;
	requestIP(request: Request): { address: string } | null;
	stop(force: boolean): Promise<void>;
};
declare const Bun: {
	serve(config: {
		hostname: string;
		port: number;
		maxRequestBodySize: number;
		tls?: { cert: Buffer; key: Buffer };
		fetch(req: Request): Promise<Response>;
	}): Listener;
};

const failure = '{"error":"Review unavailable"}';
const packet = z.strictObject({ id: z.uuid(), raw: z.string().max(8192) });
async function startHelper(
	runtime: string,
	binding: string,
	bind: string,
	answer: (raw: string) => Promise<string>,
) {
	const child = spawn(
		process.execPath,
		[
			"--no-env-file",
			"--no-install",
			join(runtime, "sync-helper.js"),
			binding,
			bind,
			"0",
		],
		{
			cwd: runtime,
			env: {
				...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }),
			},
			stdio: ["pipe", "pipe", "ignore"],
		},
	);
	const stopped = () =>
		child.killed || child.exitCode !== null || child.signalCode !== null;
	const stop = () => {
		if (stopped()) return;
		child.stdin.end();
		child.kill();
	};
	child.stdin.on("error", stop);
	const address = await new Promise<string>((resolve, reject) => {
		const timer = setTimeout(() => {
			stop();
			reject(Error("WebRTC start timed out"));
		}, 15000);
		child.on("error", () => {
			clearTimeout(timer);
			reject(Error("Could not start WebRTC"));
		});
		child.on("exit", () => {
			clearTimeout(timer);
			reject(Error("WebRTC helper stopped"));
		});
		let pending = "",
			ready = false;
		child.stdout.setEncoding("utf8");
		child.stdout.on("data", (part: string) => {
			pending += part;
			if (pending.length > 128 * 1024) return stop();
			let index = pending.indexOf("\n");
			while (index !== -1) {
				const line = pending.slice(0, index);
				pending = pending.slice(index + 1);
				index = pending.indexOf("\n");
				try {
					if (!ready) {
						const { address } = z
							.strictObject({ address: z.string().max(512) })
							.parse(JSON.parse(line));
						pinnedAddress(address);
						if (!address.startsWith("/ip4/" + bind + "/")) throw Error();
						clearTimeout(timer);
						ready = true;
						resolve(address);
					} else {
						const { id, raw } = packet.parse(JSON.parse(line));
						void answer(raw).then((result) => {
							if (child.stdin.writable)
								child.stdin.write(JSON.stringify({ id, result }) + "\n");
						});
					}
				} catch {
					stop();
					return;
				}
			}
		});
	});
	return { address, stop, stopped };
}

export type ReviewHostOptions = {
	runtime: string;
	root: string;
	bind: string;
	port: number;
	hostname?: string;
	cert?: string;
	key?: string;
	binding?: string;
	fallback: boolean;
	relayConfig?: string;
};
export async function serveReviews(options: ReviewHostOptions) {
	const {
		root,
		bind,
		port,
		runtime,
		binding,
		fallback,
		hostname = bind,
	} = options;
	const local = bind === "127.0.0.1";
	if (
		(!local && !privateIPv4(bind)) ||
		(!local && (!options.key || !options.cert)) ||
		(local && hostname !== bind) ||
		(!binding && !fallback)
	)
		throw Error("Choose an authorised route");
	const https = Boolean(options.key && options.cert);
	if (
		!/^[a-z0-9][a-z0-9.-]{0,252}$/.test(hostname) ||
		Boolean(options.key) !== Boolean(options.cert)
	)
		throw Error("Check the review hostname and TLS configuration");
	const protocol = https ? "https" : "http";
	const [js, css, tls] = await Promise.all([
		readFile(join(runtime, "sync-guest.js"), "utf8"),
		readFile(join(runtime, "sync-guest.css"), "utf8"),
		options.cert && options.key
			? Promise.all([readFile(options.cert), readFile(options.key)]).then(
					([cert, key]) => ({ cert, key }),
				)
			: undefined,
	]);
	let author: ReviewAuthor | undefined,
		origin = "",
		budget = 120,
		reset = 0;
	const answer = async (raw: string) => {
		if (!author || Buffer.byteLength(raw) > 8192) return failure;
		if (Date.now() > reset) {
			reset = Date.now() + 60000;
			budget = 120;
		}
		if (--budget < 0) return failure;
		try {
			return JSON.stringify(await author.exchange(raw));
		} catch {
			return failure;
		}
	};
	const relay = options.relayConfig
		? z
				.strictObject({
					address: z.string().max(512),
					ca: z.string().max(32768).optional(),
					enabled: z.literal(true),
					endpoint: z.url(),
					token: z.string().regex(/^[0-9a-f]{64}$/),
				})
				.parse(privateConfig(options.relayConfig))
		: undefined;
	if (relay) {
		if (!binding || !privateIPv4(bind))
			throw Error("Forwarding needs a private WebRTC host.");
		pinnedAddress(relay.address);
	}
	const helper = binding
		? await startHelper(runtime, binding, bind, answer)
		: undefined;
	// Only invitation holders get the peer addresses. The viewer pins them to this host.
	const routes = helper
		? Buffer.from(JSON.stringify([helper.address, relay?.address])).toString(
				"base64url",
			)
		: "";
	const routeHash = routes
		? createHash("sha256").update(routes).digest("hex")
		: "";
	const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Umpire · Review</title><link rel="icon" href="data:,"><link rel="stylesheet" href="/review.css"></head><body><main data-pin="${routeHash}" data-fallback="${fallback}"></main><script type="module" src="/review.js"></script></body></html>`;
	const reply = (body: string, mime: string, status = 200) =>
		new Response(body, {
			headers: {
				"Cache-Control": "no-store",
				"Content-Security-Policy":
					"default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; font-src data:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",
				"Content-Type": mime + "; charset=utf-8",
				"Permissions-Policy": "camera=(), microphone=(), geolocation=()",
				"Referrer-Policy": "no-referrer",
				"X-Content-Type-Options": "nosniff",
				"X-Frame-Options": "DENY",
			},
			status,
		});
	let listener: Listener | undefined;
	let reservation: Awaited<ReturnType<typeof reserveForwarding>> | undefined;
	const expires = Date.now() + routeLifetime;
	let enrolled = false;
	try {
		listener = Bun.serve({
			async fetch(req) {
				const url = new URL(req.url);
				if (
					!origin ||
					!author ||
					(!local && !privateIPv4(listener?.requestIP(req)?.address ?? "")) ||
					req.headers.get("host") !== new URL(origin).host ||
					url.search
				)
					return reply("Denied", "text/plain", 403);
				if (req.method === "GET") {
					if (url.pathname === "/") return reply(html, "text/html");
					if (url.pathname === "/review.js")
						return reply(js, "text/javascript");
					if (url.pathname === "/review.css") return reply(css, "text/css");
				}
				if (
					fallback &&
					req.method === "POST" &&
					url.pathname === "/reply" &&
					req.headers.get("origin") === origin &&
					req.headers.get("content-type") === "application/json"
				) {
					const body = await answer(await req.text());
					return reply(body, "application/json", body === failure ? 403 : 200);
				}
				return reply("Unavailable", "text/plain", 404);
			},
			hostname: bind,
			maxRequestBodySize: 8192,
			port,
			tls,
		});
		origin = new URL(protocol + "://" + hostname + ":" + listener.port).origin;
		if (relay)
			reservation = await reserveForwarding({ ...relay, expires }, answer);
		author = await reviewAuthor(root, origin, (token) => {
			const link = origin + "/#" + token + (routes ? "~" + routes : "");
			if (!reservation) return link;
			const route = reservation.routeFor(token);
			enrolled = true;
			return [link, route.id, route.key, route.permit, route.expires].join(".");
		});
		const desk = author;
		return {
			async close() {
				author = undefined;
				helper?.stop();
				await reservation?.stop();
				await listener?.stop(true);
				desk.close();
			},
			origin,
			review(project: string, task: string, guideId: string, command: unknown) {
				if (project !== root) throw Error("Invalid project");
				const action = (command as { action?: unknown })?.action;
				if (action === "preview" || action === "issue") {
					if (relay && (enrolled || Date.now() >= expires))
						throw Error("Restart for a fresh reservation.");
					if (!fallback && !reservation && helper?.stopped())
						throw Error("WebRTC helper stopped. Restart sharing.");
				}
				const result = desk.command(task, guideId, command);
				return relay && action === "preview"
					? { ...result, volunteer: { endpoint: relay.endpoint, expires } }
					: result;
			},
		};
	} catch (e) {
		helper?.stop();
		await reservation?.stop();
		await listener?.stop(true);
		throw e;
	}
}
