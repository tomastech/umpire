import { constants, createHash, timingSafeEqual } from "node:crypto";
import {
	type ForwardRoute,
	forwardedAuthor,
	frameLimit,
	freshHex,
	parseEnvelope,
	routeQuota,
	validReservation,
} from "./webrtc-forward-wire.ts";
import { pinnedAddress, privateIPv4 } from "./webrtc-policy.ts";

type Reservation = Pick<ForwardRoute, "id" | "permit" | "expires">;
interface Access {
	enabled: boolean;
	token: string;
}
interface Volunteer extends Access {
	ip: string;
	port: number;
	tls: { cert: Buffer; key: Buffer };
}
export interface AuthorForwarding extends Access {
	endpoint: string;
	address: string;
	expires: number;
	ca?: string;
}
declare const Bun: {
	serve(options: {
		hostname: string;
		port: number;
		maxRequestBodySize: number;
		idleTimeout: number;
		tls: { cert: Buffer; key: Buffer; secureOptions: number };
		fetch(request: Request): Promise<Response>;
	}): {
		port: number;
		requestIP(request: Request): { address: string } | null;
		stop(force?: boolean): Promise<void>;
	};
};
const unavailable = () => Error("Private forwarding unavailable");
const digest = (token: string) => createHash("sha256").update(token).digest();
function access(options: Access) {
	if (
		options.enabled !== true ||
		typeof options.token !== "string" ||
		!/^[0-9a-f]{64}$/.test(options.token)
	)
		throw unavailable();
}

const base = "/umpire/review/v1/";
function response(body: string | null = null, status = body ? 200 : 204) {
	return new Response(body, {
		headers: {
			"cache-control": "no-store",
			"content-type": "application/json",
		},
		status,
	});
}

// One live route, one pending guest exchange. There is no dial target or offline storage.
export function listenForwarding(options: Volunteer) {
	access(options);
	const { ip, port, tls } = options;
	if (
		!privateIPv4(ip) ||
		!Number.isInteger(port) ||
		port < 0 ||
		port > 65535 ||
		!tls?.cert.length ||
		!tls.key.length
	)
		throw unavailable();
	const credential = digest(`Bearer ${options.token}`);
	let active: Reservation | undefined;
	let pending:
		| { request: string; frame: string; finish: (reply?: string) => void }
		| undefined;
	let poll: ((frame?: string) => void) | undefined;
	let guest: string | undefined;
	let remaining = 0;
	let budget = 0;
	let expiry: ReturnType<typeof setTimeout> | undefined;
	function clear() {
		clearTimeout(expiry);
		pending?.finish();
		poll?.();
		active = undefined;
		guest = undefined;
	}
	const server = Bun.serve({
		async fetch(req) {
			const path = new URL(req.url);
			if (
				req.method !== "POST" ||
				!privateIPv4(server.requestIP(req)?.address ?? "") ||
				path.origin !== endpoint ||
				path.search ||
				req.headers.get("host") !== path.host ||
				req.headers.has("origin") ||
				req.headers.get("content-type") !== "application/json" ||
				!timingSafeEqual(
					digest(req.headers.get("authorization") ?? ""),
					credential,
				)
			)
				return response(null, 403);
			try {
				const raw = await req.text();
				const data = JSON.parse(raw);
				if (path.pathname === `${base}reserve`) {
					if (
						active ||
						!validReservation(data) ||
						Object.keys(data).length !== 3
					)
						return response(null, 409);
					active = { expires: data.expires, id: data.id, permit: data.permit };
					expiry = setTimeout(clear, active.expires - Date.now());
					remaining = routeQuota;
					budget = 512 * 1024;
					return response();
				}
				if (!active || data?.id !== active.id || !validReservation(active))
					return response(null, 403);
				if (path.pathname === `${base}release`) {
					clear();
					return response();
				}
				if (
					path.pathname === `${base}poll` &&
					!poll &&
					Object.keys(data).length === 1
				) {
					if (pending) return response(pending.frame);
					return await new Promise<Response>((resolve) => {
						const timer = setTimeout(() => complete(), 4000);
						const cancel = () => complete();
						function complete(frame?: string) {
							clearTimeout(timer);
							req.signal.removeEventListener("abort", cancel);
							poll = undefined;
							resolve(response(frame ?? null));
						}
						poll = complete;
						req.signal.addEventListener("abort", cancel, { once: true });
					});
				}
				if (path.pathname === `${base}deliver` && pending) {
					parseEnvelope(raw, active, pending.request);
					pending.finish(raw);
					return response();
				}
				if (
					path.pathname === `${base}deny` &&
					pending &&
					data.request === pending.request
				) {
					pending.finish();
					return response();
				}
			} catch {
				return response(null, 400);
			}
			return response(null, 409);
		},
		hostname: ip,
		idleTimeout: 10,
		maxRequestBodySize: frameLimit,
		port,
		tls: {
			...tls,
			secureOptions: constants.SSL_OP_NO_TLSv1 | constants.SSL_OP_NO_TLSv1_1,
		},
	});
	const endpoint = new URL(`https://${ip}:${server.port}`).origin;
	return {
		endpoint,
		async forward(frame: string, peerId: string) {
			if (
				!active ||
				pending ||
				!peerId ||
				(guest && guest !== peerId) ||
				remaining <= 0 ||
				budget < frameLimit + frame.length
			)
				throw unavailable();
			const { request } = parseEnvelope(frame, active);
			guest = peerId;
			remaining--;
			budget -= frame.length;
			return new Promise<string>((resolve, reject) => {
				const timer = setTimeout(() => finish(), 9500);
				function finish(reply?: string) {
					clearTimeout(timer);
					pending = undefined;
					if (!reply) {
						reject(unavailable());
						return;
					}
					budget -= reply.length;
					resolve(reply);
				}
				pending = { finish, frame, request };
				poll?.(frame);
			});
		},
		async stop() {
			clear();
			await server.stop(true);
		},
	};
}

async function body(result: Response) {
	if (!result.ok) {
		await result.body?.cancel();
		throw unavailable();
	}
	if (result.status === 204) return "";
	if (!result.body) throw unavailable();
	const reader = result.body.getReader();
	const buffer = new Uint8Array(frameLimit);
	let used = 0;
	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;
			if (used + value.length > frameLimit) throw unavailable();
			buffer.set(value, used);
			used += value.length;
		}
	} finally {
		await reader.cancel();
	}
	return new TextDecoder("utf8", { fatal: true }).decode(
		buffer.subarray(0, used),
	);
}

export async function reserveForwarding(
	options: AuthorForwarding,
	reply: (json: string, peerId: string) => Promise<string>,
) {
	access(options);
	const { address, expires, endpoint, ca } = options;
	const origin = new URL(endpoint);
	if (
		origin.origin !== endpoint ||
		origin.protocol !== "https:" ||
		!privateIPv4(origin.hostname) ||
		!address.startsWith(`/ip4/${origin.hostname}/udp/`)
	)
		throw unavailable();
	pinnedAddress(address);
	const reservation = { expires, id: freshHex(12), permit: freshHex(32) };
	if (!validReservation(reservation)) throw unavailable();
	const route = { ...reservation, address, key: freshHex(32) };
	const author = forwardedAuthor(route, reply);
	const controller = new AbortController();
	const id = JSON.stringify({ id: route.id });
	async function post(action: string, payload: string) {
		const signal =
			action === "release"
				? AbortSignal.timeout(2000)
				: AbortSignal.any([controller.signal, AbortSignal.timeout(7000)]);
		const init = {
			body: payload,
			headers: {
				authorization: `Bearer ${options.token}`,
				"content-type": "application/json",
			},
			method: "POST",
			proxy: false,
			redirect: "error" as const,
			signal,
			tls: { ca, rejectUnauthorized: true },
		};
		const result = await fetch(endpoint + base + action, init);
		return body(result);
	}
	await post("reserve", JSON.stringify(reservation));
	const timer = setTimeout(
		() => controller.abort(),
		Math.max(1, expires - Date.now()),
	);
	async function run() {
		let count = 0;
		for (let polls = 0; polls < 256 && !controller.signal.aborted; polls++) {
			const frame = await post("poll", id);
			if (!frame) continue;
			if (++count > routeQuota) throw unavailable();
			const envelope = parseEnvelope(frame, route);
			let result: string;
			try {
				let deadline: ReturnType<typeof setTimeout> | undefined;
				try {
					result = await Promise.race([
						author.receive(frame),
						new Promise<never>((_, reject) => {
							deadline = setTimeout(() => reject(unavailable()), 7000);
						}),
					]);
				} finally {
					clearTimeout(deadline);
				}
			} catch {
				await post(
					"deny",
					JSON.stringify({ id: route.id, request: envelope.request }),
				);
				continue;
			}
			await post("deliver", result);
		}
	}
	const done = run()
		.catch(() => controller.abort())
		.finally(() => {
			controller.abort();
			clearTimeout(timer);
		});
	return {
		routeFor(token: string) {
			if (controller.signal.aborted) throw unavailable();
			return author.routeFor(token);
		},
		async stop() {
			controller.abort();
			await done;
			await post("release", id).catch(() => {});
		},
	};
}
