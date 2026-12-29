import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import {
	activateTargetAndWaitVisible,
	createCanonicalTempRoot,
	navigateAndWaitVisible,
	pressEnter,
	stopOwnedChild,
	waitForCondition,
} from "../scripts/browser_helpers.mjs";

test("temporary roots resolve an existing directory alias before creating private study paths", async () => {
	const root = await mkdtemp(
		join(await realpath(tmpdir()), "browser-helper-test-"),
	);
	try {
		const alias = join(root, "alias");
		await symlink(
			root,
			alias,
			process.platform === "win32" ? "junction" : "dir",
		);
		const created = await createCanonicalTempRoot("study-", alias);
		assert.equal(created, await realpath(created));
		assert.ok(created.startsWith(join(root, "study-")));
		assert.equal(created.includes(`${alias}/`), false);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("condition waits succeed on observed readiness and preserve predicate failures", async () => {
	let observations = 0;
	assert.equal(
		await waitForCondition(() => ++observations === 3, {
			intervalMs: 1,
			timeoutMs: 200,
		}),
		true,
	);
	assert.equal(observations, 3);
	const failure = new Error("Observed browser protocol failure");
	await assert.rejects(
		waitForCondition(() => {
			throw failure;
		}),
		(error) => error === failure,
	);
	await assert.rejects(
		waitForCondition(() => true, { timeoutMs: Infinity }),
		RangeError,
	);
});

test("a hanging predicate is bounded and late settlement does not restart polling", async () => {
	let settle;
	let calls = 0;
	const wait = waitForCondition(
		() => {
			calls++;
			return new Promise((resolve) => {
				settle = resolve;
			});
		},
		{ description: "visible page", intervalMs: 1, timeoutMs: 20 },
	);
	await assert.rejects(wait, /Timed out waiting for visible page/);
	settle(false);
	await delay(10);
	assert.equal(calls, 1);
});

test("activation targets the supplied page once and requires an actual visible observation", async () => {
	const calls = [];
	const visible = [false, true];
	const send = async (method, params, session) => {
		calls.push({ method, params, session });
		return method === "Runtime.evaluate"
			? { result: { value: visible.shift() } }
			: {};
	};
	await activateTargetAndWaitVisible(
		send,
		{ sessionId: "owned-session", targetId: "owned-tab" },
		{ intervalMs: 1 },
	);
	assert.deepEqual(calls[0], {
		method: "Target.activateTarget",
		params: { targetId: "owned-tab" },
		session: undefined,
	});
	assert.equal(
		calls.filter((call) => call.method === "Target.activateTarget").length,
		1,
	);
	const checks = calls.filter((call) => call.method === "Runtime.evaluate");
	assert.equal(checks.length, 2);
	assert.ok(
		checks.every(
			(call) =>
				call.session === "owned-session" &&
				call.params.expression.includes("visibilityState"),
		),
	);
});

test("navigation cannot accept the old ready document before the returned loader commits", async () => {
	const calls = [];
	let frameChecks = 0;
	const send = async (method, params, session) => {
		calls.push({ method, params, session });
		if (method === "Page.navigate")
			return { frameId: "frame", loaderId: "new-loader" };
		if (method === "Page.getFrameTree") {
			frameChecks++;
			return {
				frameTree: {
					frame: {
						id: "frame",
						loaderId: frameChecks < 3 ? "old-loader" : "new-loader",
						url: "http://127.0.0.1:4321/study",
					},
				},
			};
		}
		return method === "Runtime.evaluate" ? { result: { value: true } } : {};
	};
	await navigateAndWaitVisible(
		send,
		{
			readyExpression: "document.querySelector('#ready') !== null",
			sessionId: "session",
			targetId: "tab",
			url: "http://127.0.0.1:4321/study",
		},
		{ intervalMs: 1 },
	);
	assert.equal(calls[0].method, "Page.navigate");
	assert.equal(calls[0].params.url, "http://127.0.0.1:4321/study");
	assert.equal(calls[0].session, "session");
	assert.equal(calls[1].method, "Target.activateTarget");
	assert.equal(frameChecks, 3);
	assert.equal(
		calls.filter((call) => call.method === "Runtime.evaluate").length,
		1,
	);
	assert.equal(
		calls.filter((call) => call.method === "Page.navigate").length,
		1,
	);
	assert.ok(
		calls
			.filter((call) => call.method === "Runtime.evaluate")
			.every((call) => call.params.expression.includes("#ready")),
	);
	assert.ok(
		calls
			.filter((call) => call.method === "Runtime.evaluate")
			.every((call) => call.params.expression.includes("location.href")),
	);
	await assert.rejects(
		navigateAndWaitVisible(async () => ({ errorText: "net::ERR_FAILED" }), {
			sessionId: "session",
			targetId: "tab",
			url: "http://127.0.0.1:4321",
		}),
		/Navigation failed|navigation failed/,
	);
	await assert.rejects(
		activateTargetAndWaitVisible(
			async (method) =>
				method === "Runtime.evaluate"
					? { exceptionDetails: { text: "Invalid ready expression" } }
					: {},
			{
				sessionId: "session",
				targetId: "tab",
			},
		),
		/could not be evaluated/,
	);
});

test("same-document navigation requires its committed URL and downloads are rejected", async () => {
	let checks = 0;
	const send = async (method) => {
		if (method === "Page.navigate") return { frameId: "frame" };
		if (method === "Page.getFrameTree")
			return {
				frameTree: {
					frame: {
						id: "frame",
						loaderId: "unchanged-loader",
						url: "http://127.0.0.1:4321/study",
						urlFragment: ++checks === 1 ? "#old" : "#details",
					},
				},
			};
		return method === "Runtime.evaluate" ? { result: { value: true } } : {};
	};
	await navigateAndWaitVisible(
		send,
		{
			sessionId: "session",
			targetId: "tab",
			url: "http://127.0.0.1:4321/study#details",
		},
		{ intervalMs: 1 },
	);
	assert.equal(checks, 2);
	await assert.rejects(
		navigateAndWaitVisible(
			async () => ({ frameId: "frame", isDownload: true }),
			{
				sessionId: "session",
				targetId: "tab",
				url: "http://127.0.0.1:4321/file",
			},
		),
		/download instead of a document/,
	);
});

test("navigation normalizes root URLs/default ports and rejects malformed URLs before sending", async () => {
	for (const [url, expectedURL, committed] of [
		["http://127.0.0.1:4321", undefined, "http://127.0.0.1:4321/"],
		["http://127.0.0.1:80", "http://127.0.0.1:80", "http://127.0.0.1/"],
		[
			"http://127.0.0.1/?q=two+words",
			undefined,
			"http://127.0.0.1/?q=two+words",
		],
	]) {
		const sent = [];
		const send = async (method, params) => {
			sent.push({ method, params });
			if (method === "Page.navigate")
				return { frameId: "frame", loaderId: "new-loader" };
			if (method === "Page.getFrameTree")
				return {
					frameTree: {
						frame: {
							id: "frame",
							loaderId: "new-loader",
							url: committed,
						},
					},
				};
			return method === "Runtime.evaluate" ? { result: { value: true } } : {};
		};
		await navigateAndWaitVisible(
			send,
			{
				expectedURL,
				sessionId: "session",
				targetId: "tab",
				url,
			},
			{ timeoutMs: 250 },
		);
		assert.equal(sent[0].params.url, committed);
		const { expression } = sent.find(
			({ method }) => method === "Runtime.evaluate",
		).params;
		assert.ok(!expression.includes(committed));
		assert.ok(expression.includes(encodeURIComponent(committed)));
	}
	let sent = 0;
	const send = async () => {
		sent++;
		return {};
	};
	for (const options of [
		{ expectedURL: "http://127.0.0.1/", url: "not a URL" },
		{ expectedURL: "not a URL", url: "http://127.0.0.1/" },
	]) {
		await assert.rejects(
			navigateAndWaitVisible(send, {
				...options,
				sessionId: "session",
				targetId: "tab",
			}),
			{ code: "ERR_INVALID_URL" },
		);
	}
	assert.equal(sent, 0);
});

test("native Enter carries character data and releases the key even when keyDown fails", async () => {
	const calls = [];
	await pressEnter(async (method, params, session) => {
		calls.push({ method, params, session });
	}, "session");
	assert.equal(calls.length, 2);
	assert.ok(
		calls.every(
			(call) =>
				call.method === "Input.dispatchKeyEvent" && call.session === "session",
		),
	);
	assert.equal(calls[0].params.text, "\r");
	assert.equal(calls[0].params.unmodifiedText, "\r");
	assert.equal(calls[0].params.nativeVirtualKeyCode, 13);
	assert.equal(calls[1].params.type, "keyUp");
	assert.equal(Object.hasOwn(calls[1].params, "text"), false);
	const failed = [];
	await assert.rejects(
		pressEnter(async (_, params) => {
			failed.push(params.type);
			if (params.type === "keyDown")
				throw new Error("Disconnected after dispatch");
		}, "session"),
		/Disconnected after dispatch/,
	);
	assert.deepEqual(failed, ["keyDown", "keyUp"]);
});

async function ownedFixture(ignoreTerm = false) {
	const child = spawn(
		process.execPath,
		[
			"-e",
			`process.on('SIGTERM',()=>${ignoreTerm ? "{}" : "process.exit(0)"});setInterval(()=>{},1000);process.stdout.write('ready\\n')`,
		],
		{
			stdio: ["ignore", "pipe", "pipe"],
		},
	);
	let timer;
	try {
		await Promise.race([
			once(child.stdout, "data"),
			new Promise((_, reject) => {
				timer = setTimeout(
					() => reject(new Error("Fixture readiness timed out")),
					5000,
				);
			}),
		]);
	} finally {
		clearTimeout(timer);
	}
	return child;
}

async function cleanupFixture(child) {
	if (child.exitCode !== null || child.signalCode !== null) return;
	const exited = once(child, "exit");
	child.kill("SIGKILL");
	await exited;
}

test("owned child cleanup waits for graceful exit and is idempotent", {
	timeout: 5000,
}, async () => {
	const child = await ownedFixture();
	try {
		await stopOwnedChild(child, { graceMs: 1000, killMs: 1000 });
		assert.equal(child.exitCode, 0);
		await stopOwnedChild(child);
	} finally {
		await cleanupFixture(child);
	}
});

test("an owned child ignoring TERM is forcibly reaped before cleanup returns", {
	skip:
		process.platform === "win32"
			? "Windows does not preserve an ignored SIGTERM handler"
			: false,
	timeout: 5000,
}, async () => {
	const child = await ownedFixture(true);
	try {
		await stopOwnedChild(child, { graceMs: 30, killMs: 1000 });
		assert.equal(child.signalCode, "SIGKILL");
		assert.throws(() => process.kill(child.pid, 0), { code: "ESRCH" });
	} finally {
		await cleanupFixture(child);
	}
});

test("cleanup reports unreaped children instead of treating a kill request as completion", async () => {
	const signals = [];
	await assert.rejects(
		stopOwnedChild(
			{
				exitCode: null,
				kill(signal) {
					signals.push(signal);
				},
				signalCode: null,
			},
			{
				graceMs: 10,
				killMs: 10,
			},
		),
		/owned child exit after SIGKILL/,
	);
	assert.deepEqual(signals, ["SIGTERM", "SIGKILL"]);
});
