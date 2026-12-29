import { reviewResponseLimit } from "./limits.ts";
import { pinnedAddress } from "./webrtc-policy.ts";

export interface ForwardRoute {
	address: string;
	expires: number;
	id: string;
	key: string;
	permit: string;
}

export const routeLifetime = 15 * 60 * 1000;
export const routeQuota = 16;
export const frameLimit = 65535;
const encoder = new TextEncoder();
const secret = /^[0-9a-f]{64}$/;
const nonce = /^[0-9a-f]{24}$/;
const rejected = () => Error("Private review route unavailable");

export function freshHex(size: number) {
	return Array.from(crypto.getRandomValues(new Uint8Array(size)), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
}
function bytes(hex: string) {
	const result = new Uint8Array(hex.length / 2);
	for (let i = 0; i < result.length; i++)
		result[i] = Number.parseInt(hex.slice(2 * i, 2 * i + 2), 16);
	return result;
}

export function validReservation(
	route: Pick<ForwardRoute, "id" | "permit" | "expires">,
) {
	const now = Date.now();
	return (
		typeof route?.id === "string" &&
		nonce.test(route.id) &&
		typeof route.permit === "string" &&
		secret.test(route.permit) &&
		Number.isSafeInteger(route.expires) &&
		route.expires > now &&
		route.expires <= now + routeLifetime
	);
}

function check(route: ForwardRoute) {
	if (
		!validReservation(route) ||
		typeof route.key !== "string" ||
		!secret.test(route.key) ||
		route.key === route.permit
	)
		throw rejected();
	pinnedAddress(route.address);
}

interface Envelope {
	id: string;
	permit: string;
	request: string;
	iv: string;
	body: string;
}

export function parseEnvelope(
	json: string,
	route: Pick<ForwardRoute, "id" | "permit" | "expires">,
	responseTo?: string,
): Envelope {
	if (
		typeof json !== "string" ||
		json.length > frameLimit ||
		!validReservation(route)
	)
		throw rejected();
	const data = JSON.parse(json);
	if (
		data?.id !== route.id ||
		data.permit !== route.permit ||
		typeof data.request !== "string" ||
		!nonce.test(data.request) ||
		typeof data.iv !== "string" ||
		!nonce.test(data.iv) ||
		(responseTo === undefined
			? data.request !== data.iv
			: data.request !== responseTo || data.iv === responseTo) ||
		typeof data.body !== "string" ||
		!/^[a-zA-Z0-9+/]+={0,2}$/.test(data.body) ||
		Object.keys(data).length !== 5 ||
		JSON.stringify(data) !== json
	)
		throw rejected();
	return data;
}

async function parameters(route: ForwardRoute, request: string, iv: string) {
	check(route);
	const key = await crypto.subtle.importKey(
		"raw",
		bytes(route.key),
		"AES-GCM",
		false,
		["encrypt", "decrypt"],
	);
	const context = [
		"umpire.review.forward.v1",
		route.address,
		route.id,
		route.permit,
		route.expires,
		request,
		request === iv ? "request" : "response",
	];
	const algorithm = {
		additionalData: encoder.encode(JSON.stringify(context)),
		iv: bytes(iv),
		name: "AES-GCM",
	};
	return { algorithm, key };
}

function reviewMessage(json: string, response: boolean) {
	if (
		typeof json !== "string" ||
		json.length > reviewResponseLimit ||
		encoder.encode(json).length > (response ? reviewResponseLimit : 8192)
	)
		throw rejected();
	const value = JSON.parse(json);
	if (
		JSON.stringify(value) !== json ||
		!value ||
		typeof value !== "object" ||
		Array.isArray(value)
	)
		throw rejected();
	if (
		!response &&
		(value.v !== 1 ||
			!["review.open", "review.feedback"].includes(value.kind) ||
			typeof value.token !== "string" ||
			!secret.test(value.token))
	)
		throw rejected();
	return value;
}

async function seal(route: ForwardRoute, json: string, responseTo?: string) {
	reviewMessage(json, responseTo !== undefined);
	const iv = freshHex(12);
	const request = responseTo ?? iv;
	const { algorithm, key } = await parameters(route, request, iv);
	const encrypted = await crypto.subtle.encrypt(
		algorithm,
		key,
		encoder.encode(json),
	);
	const body = btoa(String.fromCharCode(...new Uint8Array(encrypted)));
	return JSON.stringify({
		body,
		id: route.id,
		iv,
		permit: route.permit,
		request,
	});
}

async function open(route: ForwardRoute, envelope: Envelope) {
	const { request, iv, body } = envelope;
	const { algorithm, key } = await parameters(route, request, iv);
	const ciphertext = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
	const decoded = await crypto.subtle.decrypt(algorithm, key, ciphertext);
	check(route);
	const json = new TextDecoder("utf8", { fatal: true }).decode(decoded);
	return { json, value: reviewMessage(json, iv !== request) };
}

export async function prepareForwardedReview(
	route: ForwardRoute,
	json: string,
) {
	const outbound = await seal(route, json);
	const { request } = parseEnvelope(outbound, route);
	let consumed = false;
	return {
		async accept(response: string) {
			const result = await open(route, parseEnvelope(response, route, request));
			if (consumed) throw rejected();
			consumed = true;
			return result.json;
		},
		outbound,
	};
}

// The original author grants exactly one review invitation, independently of the volunteer.
export function forwardedAuthor(
	route: ForwardRoute,
	reply: (json: string, peerId: string) => Promise<string>,
) {
	const seen = new Set<string>();
	let invitation: string | undefined;
	return {
		async receive(frame: string) {
			const envelope = parseEnvelope(frame, route);
			const { json, value } = await open(route, envelope);
			if (
				!invitation ||
				value.token !== invitation ||
				seen.has(envelope.request) ||
				seen.size >= routeQuota
			)
				throw rejected();
			seen.add(envelope.request);
			const result = await reply(json, route.id);
			return seal(route, result, envelope.request);
		},
		routeFor(token: string) {
			check(route);
			if (
				typeof token !== "string" ||
				!secret.test(token) ||
				(invitation && invitation !== token)
			)
				throw rejected();
			invitation = token;
			return { ...route };
		},
	};
}
