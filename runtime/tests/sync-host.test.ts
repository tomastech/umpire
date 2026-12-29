import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Browser } from "@playwright/test";
import type { serveReviews } from "../peer-sync/host.ts";
import { provisionWebRTC } from "../peer-sync/webrtc-native.ts";
import { humanCreator } from "../tracking-identity.ts";
import { TrackingStore } from "../tracking-store.ts";
import { openLibrary } from "../verification-library.ts";
import { planGuide } from "../web-guide.ts";
import { tlsFixture } from "./sync-host-fixtures.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();
declare const Bun: {
	build(options: object): Promise<{ outputs: { path: string }[] }>;
};
const archive = process.env.UMPIRE_WEBRTC_TEST_ARCHIVE;
const bind = "127.0.0.1";
const title = "Check the colour proof";
const question = "Can you see the proof?";

async function seed(root: string) {
	const head = "b".repeat(40);
	const guide = planGuide({
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Exercise the browser",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Review proof",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture: "Print Studio",
		head,
		journeys: [
			{
				id: "studio",
				route: "/",
				steps: [
					{
						action: { kind: "observe" },
						automated: "browser",
						id: "inspect",
						instruction: "Inspect the proof.",
						observations: [
							{
								check: "visible",
								human: "review",
								id: "proof",
								question,
								target: { by: "testId", name: "proof" },
							},
						],
						recovery: "Reopen the board.",
					},
				],
				test: "Find proof",
			},
		],
		preview: { build: head, origin: "http://127.0.0.1:8080" },
		repo: "example/studio",
		role: "Design",
		schemaVersion: 1,
	});
	const { name, email } = await humanCreator(root, false);
	const tracker = await TrackingStore.open(root);
	const library = await openLibrary(root);
	try {
		const task = tracker.save(
			undefined,
			"issue",
			{ body: "internal notes", planning: { owner: name }, title },
			{ creator: name, creatorEmail: email },
			true,
		);
		library.register(task.id, guide, false);
		return { guide: guide.guideId, task: task.id };
	} finally {
		library.close();
		tracker.close();
	}
}

async function volunteer(runtime: string, binding: string) {
	const tls = await tlsFixture(runtime);
	const token = randomBytes(32).toString("hex");
	const config = join(runtime, "volunteer.json");
	await writeFile(
		config,
		JSON.stringify({
			enabled: true,
			ip: bind,
			port: 0,
			tls,
			token,
			webRTCPort: 0,
		}),
		{ mode: 0o600 },
	);
	const child = spawn(
		process.execPath,
		[
			"--no-env-file",
			"--no-install",
			join(runtime, "sync-webrtc-forward-volunteer.js"),
			binding,
			config,
		],
		{
			cwd: runtime,
			env: {},
			stdio: ["pipe", "pipe", "inherit"],
			timeout: 30000,
		},
	);
	const exit = once(child, "exit");
	const stop = async () => {
		if (child.exitCode === null) child.stdin.end();
		await exit;
	};
	try {
		const line = (
			await createInterface({ input: child.stdout })
				[Symbol.asyncIterator]()
				.next()
		).value;
		assert.ok(line && !line.includes(token));
		const { address, endpoint } = JSON.parse(line);
		assert.match(endpoint, /^https:\/\/127\.0\.0\.1:\d+$/);
		const relayConfig = join(runtime, "author.json");
		await writeFile(
			relayConfig,
			JSON.stringify({ address, ca: tls.cert, enabled: true, endpoint, token }),
			{ mode: 0o600 },
		);
		return { relayConfig, stop };
	} catch (error) {
		await stop();
		throw error;
	}
}

async function review(
	browser: Browser,
	host: Awaited<ReturnType<typeof serveReviews>>,
	root: string,
	relay: boolean,
	{ task, guide }: Awaited<ReturnType<typeof seed>>,
) {
	const command = (value: unknown) => host.review(root, task, guide, value);
	const summary = "Check the visible proof.";
	const preview = command({ action: "preview", summary });
	assert.ok("digest" in preview);
	assert.equal("volunteer" in preview, relay);
	const issue = command({
		action: "issue",
		digest: preview.digest,
		expires: preview.expires,
		summary,
	});
	assert.ok("url" in issue);
	assert.equal(new URL(issue.url).hash.split(".").length, relay ? 5 : 1);
	const page = await browser.newPage();
	page.setDefaultTimeout(7500);
	try {
		const requests: string[] = [];
		await page.route("**/*", (route) => {
			const req = route.request();
			const url = new URL(req.url());
			requests.push(`${req.method()} ${url.pathname}`);
			if (
				url.origin !== host.origin ||
				req.method() !== "GET" ||
				url.search ||
				!["/", "/review.js", "/review.css"].includes(url.pathname)
			)
				return route.abort();
			return route.continue();
		});
		await page.addInitScript((relay: boolean) => {
			const original = window.RTCPeerConnection;
			let attempts = 0;
			Object.defineProperty(window, "attempts", { get: () => attempts });
			window.RTCPeerConnection = class extends original {
				constructor(options?: RTCConfiguration) {
					attempts++;
					if (options?.iceServers?.length !== 0)
						throw Error("Unexpected ICE configuration");
					if (relay && attempts % 2 === 1)
						throw Error("Simulated unavailable direct route");
					super(options);
				}
			};
		}, relay);
		await page.goto(issue.url).catch(() => {
			throw Error("Guest fixture navigation failed");
		});
		const open = page.getByRole("button", { name: "Open review" });
		await open.waitFor();
		assert.doesNotMatch(await page.content(), /webrtc-direct|\/ip4\/|\/p2p\//);
		assert.equal(await page.getByText(/approved volunteer/).isVisible(), relay);
		assert.ok(page.url() === `${host.origin}/`);
		const attempts = () => page.evaluate(() => Reflect.get(window, "attempts"));
		assert.equal(await attempts(), 0);
		await open.click();
		await page.getByRole("heading", { name: title }).waitFor();
		assert.ok(
			!(await page.locator("body").textContent())?.includes("internal notes"),
		);
		await page
			.getByRole("group", { name: question })
			.getByRole("radio", { name: "Passed" })
			.check();
		await page.getByRole("button", { name: "Send feedback" }).click();
		await page.getByRole("heading", { name: "Feedback received" }).waitFor();
		const receipt = await page.locator("code").textContent();
		assert.ok(receipt);
		const inbox = command({ action: "inbox" });
		assert.ok("invitations" in inbox);
		assert.deepEqual(
			inbox.invitations.flatMap((invitation) =>
				invitation.feedback.map((item) => item.receipt),
			),
			[receipt],
		);
		assert.deepEqual(requests.sort(), [
			"GET /",
			"GET /review.css",
			"GET /review.js",
		]);
		assert.equal(await attempts(), relay ? 4 : 2);
	} finally {
		await page.close();
	}
}

async function fixtureHost(runtime: string) {
	const { outputs } = await Bun.build({
		define: { UMPIRE_WEBRTC_FIXTURE: "true" },
		entrypoints: [
			fileURLToPath(new URL("../peer-sync/host.ts", import.meta.url)),
		],
		outdir: runtime,
		target: "bun",
	});
	const api: typeof import("../peer-sync/host.ts") = await import(
		outputs[0].path
	);
	return api;
}

test("A stopped Direct helper blocks new links but preserves inbox and revocation", async () => {
	const runtime = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-helper-exit-")),
	);
	try {
		const api = await fixtureHost(runtime);
		const { task, guide } = await seed(runtime);
		const address = `/ip4/${bind}/udp/5555/webrtc-direct/certhash/uEi${"A".repeat(44)}/p2p/12D3KooW${"B".repeat(44)}`;
		await writeFile(join(runtime, "sync-guest.js"), "");
		await writeFile(join(runtime, "sync-guest.css"), "");
		await writeFile(
			join(runtime, "sync-helper.js"),
			`import { existsSync } from "node:fs";
			console.log(JSON.stringify(${JSON.stringify({ address })}));
			setInterval(() => { if (existsSync("stop")) process.exit(1); }, 10);`,
		);
		const host = await api.serveReviews({
			bind,
			binding: "synthetic",
			fallback: false,
			port: 0,
			root: runtime,
			runtime,
		});
		try {
			const command = (value: unknown) =>
				host.review(runtime, task, guide, value);
			const preview = () => command({ action: "preview", summary: "" });
			const plan = preview();
			assert.ok("digest" in plan);
			const issue = () =>
				command({
					action: "issue",
					digest: plan.digest,
					expires: plan.expires,
					summary: "",
				});
			const first = issue();
			assert.ok("url" in first);
			await writeFile(join(runtime, "stop"), "");
			const deadline = Date.now() + 3000;
			while (Date.now() < deadline) {
				await new Promise((resolve) => setTimeout(resolve, 20));
				try {
					preview();
				} catch {
					break;
				}
			}
			assert.throws(preview, /WebRTC helper stopped/);
			assert.throws(issue, /WebRTC helper stopped/);
			command({ action: "revoke", review: first.review });
			const inbox = command({ action: "inbox" });
			assert.ok("invitations" in inbox);
			assert.equal(inbox.invitations.length, 1);
			assert.ok(inbox.invitations[0].revoked);
		} finally {
			await host.close();
		}
	} finally {
		await rm(runtime, { force: true, recursive: true });
	}
});

test("Bundled guest submits directly and through an enrolled volunteer with HTTP submission disabled", {
	skip: !archive,
	timeout: 45000,
}, async () => {
	const scratch = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-sync-host-")),
	);
	const { buildReviewBundles } = await import(
		new URL("../../scripts/build-app.mjs", import.meta.url).href
	);
	const { chromium } = await import("@playwright/test");
	try {
		const runtime = join(scratch, "runtime");
		await mkdir(runtime);
		const binding = await provisionWebRTC({
			archive,
			cache: join(scratch, "cache"),
			enabled: true,
		});
		await buildReviewBundles(runtime, true);
		const api = await fixtureHost(runtime);
		const browser = await chromium.launch();
		try {
			for (const relay of [false, true]) {
				const root = join(scratch, relay ? "volunteer" : "direct");
				await mkdir(root);
				const fixture = await seed(root);
				const peer = relay ? await volunteer(runtime, binding) : undefined;
				try {
					const host = await api.serveReviews({
						bind,
						binding,
						fallback: false,
						port: 0,
						relayConfig: peer?.relayConfig,
						root,
						runtime,
					});
					try {
						await review(browser, host, root, relay, fixture);
					} finally {
						await host.close();
					}
				} finally {
					await peer?.stop();
				}
			}
		} finally {
			await browser.close();
		}
	} finally {
		await rm(scratch, { force: true, recursive: true });
	}
});
