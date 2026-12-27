import assert from "node:assert/strict";
import { request, type Server } from "node:http";
import { test } from "node:test";
import {
	type LocalViewGroup,
	localViewGroup,
	serveLocalView,
} from "../setup-http.ts";

const page = "<head><meta content=\"connect-src 'none'\"></head>";
const close = (server: Server) =>
	new Promise<void>((resolve) => server.close(() => resolve()));
const review = (
	label: string,
	group?: LocalViewGroup,
	capture = false,
	port = 0,
	findings = false,
) =>
	serveLocalView(
		"review",
		`${page}${label}`,
		async () => label,
		port,
		capture,
		group,
		findings,
	);

async function credentials(url: string, label: string) {
	const response = await fetch(url);
	assert.equal(response.status, 200);
	assert.equal(response.headers.get("cache-control"), "no-store");
	assert.equal(response.headers.get("referrer-policy"), "no-referrer");
	assert.equal(
		response.headers.get("content-security-policy"),
		"frame-ancestors 'none'",
	);
	const body = await response.text();
	assert.ok(body.includes("connect-src 'self'"));
	assert.ok(body.endsWith(label));
	const key = body.match(
		/name="umpire-review-token" content="([a-f0-9]{64})"/,
	)?.[1];
	assert.ok(key);
	return key;
}

async function post(
	url: string,
	key: string,
	status: number,
	body: unknown = {},
	headers: Record<string, string> = {},
) {
	const endpoint = new URL("/review", url);
	const response = await fetch(endpoint, {
		body: JSON.stringify(body),
		headers: {
			"content-type": "application/json",
			origin: endpoint.origin,
			"x-umpire-review": key,
			...headers,
		},
		method: "POST",
	});
	assert.equal(response.status, status);
	if (status === 200) return response.json();
}

test("concurrent reviews share one loopback port and route by independent credentials", async () => {
	const group = localViewGroup();
	const [a, b] = await Promise.all([
		review("First", group),
		review("Second", group),
	]);
	try {
		assert.equal(a.server, b.server);
		const first = new URL(a.url),
			second = new URL(b.url);
		assert.equal(first.origin, second.origin);
		assert.notEqual(first.pathname, second.pathname);
		assert.match(first.pathname, /^\/[a-f0-9]{64}$/);
		const keyA = await credentials(a.url, "First"),
			keyB = await credentials(b.url, "Second");
		assert.notEqual(keyA, keyB);
		assert.equal((await fetch(`${a.url}?extra`)).status, 404);
		const denied = await new Promise<number | undefined>((resolve, reject) => {
			const req = request(
				a.url,
				{ headers: { host: "other.invalid" } },
				(res) => {
					res.resume();
					resolve(res.statusCode);
				},
			);
			req.on("error", reject);
			req.end();
		});
		assert.equal(denied, 403);
		await post(a.url, keyA, 403, {}, { origin: "https://other.invalid" });
		await post(b.url, keyB, 403, {}, { "content-type": "text/plain" });
		await post(b.url, first.pathname.slice(1), 403);
		await post(a.url, "invalid", 403);
		assert.equal(
			await post(a.url, keyA, 200, { session: second.pathname }),
			"First",
		);
		assert.equal(
			await post(b.url, keyB, 200, { session: first.pathname }),
			"Second",
		);
		const port = Number(first.port);
		const c = await review("Third", group, false, port);
		assert.equal(c.server, a.server);
		assert.equal(
			await post(c.url, await credentials(c.url, "Third"), 200),
			"Third",
		);
		await assert.rejects(
			review("X", group, false, port === 1234 ? 1235 : 1234),
			/port/,
		);
		await assert.rejects(
			serveLocalView("setup", page, async () => null, 0, false, group),
			/view type/,
		);
	} finally {
		await close(a.server);
	}
	assert.equal(b.server.listening, false);
	await assert.rejects(review("X", group), /ended/);
});

test("capture size exceptions and credentials stay local to the selected review", async () => {
	const group = localViewGroup();
	const clip = await review("Capture", group, true);
	const basic = await review("Basic", group);
	const standalone = await review("Solo");
	try {
		const key = await credentials(clip.url, "Capture"),
			ordinary = await credentials(basic.url, "Basic");
		const large = { action: "capture", body: "x".repeat(32768) };
		const headers = { "x-umpire-clip": "1" };
		await post(clip.url, key, 413, large);
		await post(clip.url, key, 200, large, headers);
		await post(basic.url, ordinary, 413, large, headers);
		await post(clip.url, key, 413, { ...large, action: "load" }, headers);
		await post(
			clip.url,
			key,
			413,
			{ action: "capture", body: "x".repeat(10 * 1024 * 1024) },
			headers,
		);
		assert.notEqual(standalone.server, clip.server);
		await post(standalone.url, key, 403);
		const unknown = new URL(new URL(clip.url).pathname, standalone.url);
		assert.equal((await fetch(unknown)).status, 404);
		await post(basic.url, ordinary, 200);
	} finally {
		await Promise.all([close(clip.server), close(standalone.server)]);
	}
});

test("only saving a finding on an enabled review can use its larger request allowance", async () => {
	const group = localViewGroup();
	const enabled = await review("Inspect", group, false, 0, true);
	const recording = await review("Record", group, true);
	try {
		const key = await credentials(enabled.url, "Inspect");
		const other = await credentials(recording.url, "Record");
		const headers = { "x-umpire-finding": "1" };
		const payload = (bytes: number) => {
			const request = { action: "save-finding", data: "" };
			request.data = "x".repeat(
				bytes - Buffer.byteLength(JSON.stringify(request)),
			);
			return request;
		};
		const large = payload(32769);
		assert.equal(await post(enabled.url, key, 200, payload(32768)), "Inspect");
		await post(enabled.url, key, 413, large);
		await post(enabled.url, key, 413, large, { "x-umpire-clip": "1" });
		await post(recording.url, other, 413, large, headers);
		await post(
			enabled.url,
			key,
			413,
			{ ...large, action: "create-regression-task" },
			headers,
		);
		await post(enabled.url, key, 413, { ...large, action: "capture" }, headers);
		const max = 10 * 1024 * 1024;
		assert.equal(
			await post(enabled.url, key, 200, payload(max), headers),
			"Inspect",
		);
		await post(enabled.url, key, 413, payload(max + 1), headers);
		assert.equal(
			await post(enabled.url, key, 200, { action: "findings" }),
			"Inspect",
		);
	} finally {
		await close(enabled.server);
	}
});
