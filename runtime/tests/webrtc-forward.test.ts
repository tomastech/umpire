import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { ReviewLedger } from "../peer-sync/review.ts";
import {
	listenForwarding,
	reserveForwarding,
} from "../peer-sync/webrtc-forward-host.ts";
import {
	type ForwardRoute,
	forwardedAuthor,
	prepareForwardedReview,
} from "../peer-sync/webrtc-forward-wire.ts";
import { provisionWebRTC } from "../peer-sync/webrtc-native.ts";

import { tlsFixture } from "./sync-host-fixtures.ts";

const secret = () => randomBytes(32).toString("hex");
const synthetic = () => ({
	address: `/ip4/192.168.10.11/udp/5555/webrtc-direct/certhash/uEi${"A".repeat(44)}/p2p/12D3KooW${"B".repeat(44)}`,
	expires: Date.now() + 60000,
	id: randomBytes(12).toString("hex"),
	key: secret(),
	permit: secret(),
});
const open = (token: string) =>
	JSON.stringify({ kind: "review.open", session: randomUUID(), token, v: 1 });

test("Only the enrolled invitation can exchange an authenticated review through a volunteer", async () => {
	const route = synthetic();
	const token = secret();
	const json = open(token);
	const result = JSON.stringify({ summary: "private synthetic observation" });
	let calls = 0;
	const author = forwardedAuthor(route, async (input) => {
		calls++;
		assert.equal(input, json);
		return result;
	});
	const { outbound, accept } = await prepareForwardedReview(route, json);
	assert.doesNotMatch(outbound, /review.open/);
	for (const hidden of [token, route.key, json])
		assert.ok(!outbound.includes(hidden));
	await assert.rejects(author.receive(outbound));
	author.routeFor(token);
	assert.throws(() => author.routeFor(secret()));
	await assert.rejects(
		author.receive(
			(await prepareForwardedReview(route, open(secret()))).outbound,
		),
	);
	await assert.rejects(
		author.receive(
			(await prepareForwardedReview({ ...route, key: secret() }, json))
				.outbound,
		),
	);
	await assert.rejects(
		author.receive(
			(await prepareForwardedReview({ ...route, permit: secret() }, json))
				.outbound,
		),
	);
	await assert.rejects(
		author.receive(
			(
				await prepareForwardedReview(
					{ ...route, expires: route.expires + 1000 },
					json,
				)
			).outbound,
		),
	);
	assert.equal(calls, 0);
	const reply = await author.receive(outbound);
	assert.ok(!reply.includes("private synthetic observation"));
	assert.equal(await accept(reply), result);
	await assert.rejects(accept(reply));
	await assert.rejects(accept(outbound));
	await assert.rejects(
		(await prepareForwardedReview(route, json)).accept(reply),
	);
	await assert.rejects(author.receive(outbound));
	assert.equal(calls, 1);
});

test("Forwarding is explicit and refuses broad destinations, tools, oversized payloads and expired grants", async () => {
	const route = synthetic();
	assert.throws(() =>
		listenForwarding({
			enabled: false,
			ip: "192.168.1.1",
			port: 0,
			tls: { cert: Buffer.alloc(0), key: Buffer.alloc(0) },
			token: secret(),
		}),
	);
	const denied = {
		address: route.address,
		enabled: true,
		expires: route.expires,
		token: secret(),
	};
	for (const endpoint of [
		"http://192.168.10.11",
		"https://127.0.0.1",
		"https://192.168.10.11/tool",
		"https://203.0.113.1",
		"https://unapproved.invalid",
	]) {
		await assert.rejects(
			reserveForwarding({ ...denied, endpoint }, async () => assert.fail()),
		);
	}
	await assert.rejects(
		prepareForwardedReview(
			{ ...route, expires: Date.now() - 1 },
			open(secret()),
		),
	);
	await assert.rejects(
		prepareForwardedReview(
			route,
			open(secret()).replace("review.open", "tools.call"),
		),
	);
	await assert.rejects(prepareForwardedReview(route, "X".repeat(8200)));
});

declare const Bun: {
	build(options: object): Promise<{ outputs: { path: string }[] }>;
};
const archive = process.env.UMPIRE_WEBRTC_TEST_ARCHIVE;
test("An isolated volunteer accepts only a TLS-authenticated reservation and forwards over WebRTC loopback", {
	skip: !archive,
	timeout: 30000,
}, async () => {
	const cache = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-forward-")),
	);
	const { build } = await import("esbuild");
	const { chromium } = await import("@playwright/test");
	const { webRTCBinding } = await import(
		new URL("../../scripts/webrtc-build.mjs", import.meta.url).href
	);
	const src = (file: string) =>
		fileURLToPath(new URL(`../peer-sync/${file}.ts`, import.meta.url));
	const define = { UMPIRE_WEBRTC_FIXTURE: "true" };
	const ledger = new ReviewLedger(
		join(cache, "guest.sqlite"),
		Date.now,
		"https://viewer.invalid",
	);
	try {
		const binding = await provisionWebRTC({ archive, cache, enabled: true });
		const tls = await tlsFixture(cache);
		const token = secret();
		const config = join(cache, "volunteer.json");
		await writeFile(
			config,
			JSON.stringify({
				enabled: true,
				ip: "127.0.0.1",
				port: 0,
				tls,
				token,
				webRTCPort: 0,
			}),
			{ mode: 0o600 },
		);
		const { outputs } = await Bun.build({
			define,
			entrypoints: [src("webrtc-forward-volunteer")],
			outdir: cache,
			plugins: [webRTCBinding()],
			target: "bun",
		});
		const author = await Bun.build({
			define,
			entrypoints: [src("webrtc-forward-host")],
			outdir: cache,
			target: "bun",
		});
		const host: typeof import("../peer-sync/webrtc-forward-host.ts") =
			await import(author.outputs[0].path);
		const script = await build({
			bundle: true,
			define,
			entryPoints: [src("webrtc-forward")],
			format: "iife",
			globalName: "UmpireForward",
			platform: "browser",
			write: false,
		});
		const child = spawn(
			process.execPath,
			["--no-env-file", outputs[0].path, binding, config],
			{
				cwd: cache,
				env: { PATH: process.env.PATH },
				stdio: ["pipe", "pipe", "inherit"],
				timeout: 25000,
			},
		);
		const exit = once(child, "exit");
		try {
			const line = (
				await createInterface({ input: child.stdout })
					[Symbol.asyncIterator]()
					.next()
			).value;
			assert.ok(line && !line.includes(token));
			const { address, endpoint } = JSON.parse(line);
			assert.match(address, /^\/ip4\/127\.0\.0\.1\/udp\//);
			assert.match(endpoint, /^https:\/\/127\.0\.0\.1:\d+$/);
			const options = {
				address,
				ca: tls.cert,
				enabled: true,
				endpoint,
				expires: Date.now() + 60000,
				token,
			};
			const source = {
				content: {
					build: "a".repeat(40),
					criteria: Array.from({ length: 48 }, (_, index) => ({
						criterion: `c${index + 1}`,
						expected: "X".repeat(490),
					})),
					snapshot: 1,
					summary: "Synthetic review",
					title: "Synthetic",
				},
				guideId: secret(),
				task: randomUUID(),
			};
			const origin = "https://viewer.invalid";
			const preview = ledger.preview(source, origin);
			const { token: invite } = ledger.issue(
				source,
				origin,
				preview.expires,
				preview.digest,
			);
			const session = randomUUID();
			const reply = async (raw: string) =>
				JSON.stringify(await ledger.exchange(raw, async () => 1));
			await assert.rejects(
				host.reserveForwarding({ ...options, ca: undefined }, reply),
			);
			await assert.rejects(
				host.reserveForwarding({ ...options, token: secret() }, reply),
			);
			const reservation = await host.reserveForwarding(options, reply);
			try {
				await assert.rejects(host.reserveForwarding(options, reply));
				const route = reservation.routeFor(invite);
				const browser = await chromium.launch({ timeout: 8000 });
				try {
					const page = await browser.newPage();
					await page.route("**/*", (route) =>
						route.request().url() === "http://127.0.0.1/guest"
							? route.fulfill({
									body: "<title>Synthetic</title>",
									contentType: "text/html",
								})
							: route.abort(),
					);
					await page.goto("http://127.0.0.1/guest");
					await page.addScriptTag({ content: script.outputFiles[0].text });
					const got: unknown = await page.evaluate(
						async ({
							route,
							invite,
							session,
						}: {
							route: ForwardRoute;
							invite: string;
							session: string;
						}) => {
							const direct = (
								window as unknown as {
									UmpireForward: typeof import("../peer-sync/webrtc-forward.ts");
								}
							).UmpireForward;
							const exchange = async (input: object) =>
								JSON.parse(
									await direct.requestForwardedReview(
										route,
										JSON.stringify({ ...input, session, token: invite, v: 1 }),
									),
								);
							const review = await exchange({ kind: "review.open" });
							const feedback = {
								answers: review.criteria.map(
									({ criterion }: { criterion: string }) => ({
										criterion,
										result: "passed",
									}),
								),
								kind: "review.feedback",
								review: review.review,
								snapshot: review.snapshot,
								submission: crypto.randomUUID(),
							};
							const first = await exchange(feedback);
							const retry = await exchange(feedback);
							return [
								review.criteria.length,
								first.status,
								first.receipt === retry.receipt,
							];
						},
						{ invite, route, session },
					);
					assert.deepEqual(got, [48, "received", true]);
					assert.equal(
						ledger.inbox(source.task, source.guideId, 1).invitations[0].feedback
							.length,
						1,
					);
				} finally {
					await browser.close();
				}
			} finally {
				await reservation.stop();
			}
		} finally {
			if (child.exitCode === null) child.stdin.end("stop\n");
			await exit;
		}
	} finally {
		ledger.close();
		await rm(cache, { force: true, recursive: true });
	}
});
