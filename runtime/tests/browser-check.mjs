import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
	createCanonicalTempRoot,
	navigateAndWaitVisible,
	pressEnter,
	stopOwnedChild,
	waitForCondition,
} from "../../scripts/browser_helpers.mjs";

const origin = new URL(process.argv[2]);
if (
	origin.protocol !== "http:" ||
	origin.hostname !== "127.0.0.1" ||
	!origin.port ||
	origin.username ||
	origin.password
) {
	throw new Error("Explicit owned loopback preview required");
}
const output = resolve(process.argv[3]);
await mkdir(output);
const temporary = await createCanonicalTempRoot("umpire-chrome-");
const chrome = spawn(
	"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
	[
		"--headless=new",
		"--remote-debugging-port=0",
		`--user-data-dir=${temporary}`,
		"--no-first-run",
		"--no-default-browser-check",
		"--disable-background-networking",
		"--disable-component-update",
		"--disable-sync",
		"--disable-extensions",
		"--disable-default-apps",
		"--password-store=basic",
		"--use-mock-keychain",
		"about:blank",
	],
	{ stdio: "ignore" },
);
let socket;
let sequence = 0;
const pending = new Map();
const checks = [];
const screenshots = [];
let sessionId;
let targetId;
let frameSessionId;
let previousFrameTarget;
let currentContext;
function send(method, params = {}, session = undefined) {
	if (pending.size >= 32) return Promise.reject(new Error("Protocol capacity"));
	const id = ++sequence;
	return new Promise((resolveReply, reject) => {
		const timer = setTimeout(() => {
			pending.delete(id);
			reject(new Error(`Protocol deadline: ${method}`));
		}, 10000);
		pending.set(id, { reject, resolve: resolveReply, timer });
		socket.send(
			JSON.stringify({
				id,
				method,
				params,
				...(session ? { sessionId: session } : {}),
			}),
		);
	});
}
async function evaluate(expression, contextId) {
	const result = await send(
		"Runtime.evaluate",
		{ awaitPromise: true, contextId, expression, returnByValue: true },
		contextId === undefined ? sessionId : frameSessionId,
	);
	if (result.exceptionDetails) throw new Error("Page evaluation failed");
	return result.result?.value;
}
async function frameContext() {
	let frameTarget;
	try {
		await waitForCondition(
			async () => {
				const targets = await send("Target.getTargets");
				frameTarget = targets.targetInfos.find(
					(v) =>
						v.type === "iframe" &&
						v.url === "about:srcdoc" &&
						v.parentId === targetId &&
						v.targetId !== previousFrameTarget,
				)?.targetId;
				return !!frameTarget;
			},
			{ description: "Inspector frame", timeoutMs: 10000 },
		);
	} catch (error) {
		await writeFile(
			join(output, "frame-diagnostic.json"),
			JSON.stringify(
				{
					body: await evaluate("document.body.innerText.slice(0,2000)"),
					targets: await send("Target.getTargets"),
					tree: await send("Page.getFrameTree", {}, sessionId),
				},
				null,
				2,
			),
		);
		throw error;
	}
	previousFrameTarget = frameTarget;
	frameSessionId = (
		await send("Target.attachToTarget", {
			flatten: true,
			targetId: frameTarget,
		})
	).sessionId;
	await send("Page.enable", {}, frameSessionId);
	await send("Runtime.enable", {}, frameSessionId);
	const frame = (await send("Page.getFrameTree", {}, frameSessionId)).frameTree
		.frame.id;
	return (
		await send(
			"Page.createIsolatedWorld",
			{ frameId: frame, worldName: "umpire-validation" },
			frameSessionId,
		)
	).executionContextId;
}
async function navigate(
	scenario,
	width,
	height,
	theme = "light",
	motion = "no-preference",
) {
	await send(
		"Emulation.setDeviceMetricsOverride",
		{ deviceScaleFactor: 1, height, mobile: width < 700, width },
		sessionId,
	);
	await send(
		"Emulation.setEmulatedMedia",
		{
			features: [
				{ name: "prefers-color-scheme", value: theme },
				{ name: "prefers-reduced-motion", value: motion },
			],
		},
		sessionId,
	);
	const url = `${origin.origin}/?scenario=${scenario}`;
	await navigateAndWaitVisible(
		send,
		{
			readyExpression: '!!document.querySelector("#app")',
			sessionId,
			targetId,
			url,
		},
		{ timeoutMs: 10000 },
	);
	const context = await frameContext();
	await send(
		"Emulation.setEmulatedMedia",
		{
			features: [
				{ name: "prefers-color-scheme", value: theme },
				{ name: "prefers-reduced-motion", value: motion },
			],
		},
		frameSessionId,
	);
	await waitForCondition(
		async () =>
			evaluate(
				scenario === "empty"
					? 'document.querySelector("#connection")?.textContent.includes("Connected. Waiting")'
					: 'document.querySelector("#view")?.hidden === false && document.querySelector("#refresh")?.disabled === false',
				context,
			),
		{ description: "Inspector bridge result", timeoutMs: 10000 },
	);
	assert.equal(await evaluate("document.visibilityState", context), "visible");
	assert.equal(await evaluate("innerWidth", context), width);
	currentContext = context;
	return context;
}
async function tabToRefresh(context) {
	const key = {
		code: "Tab",
		key: "Tab",
		nativeVirtualKeyCode: 9,
		windowsVirtualKeyCode: 9,
	};
	// Native Tab can enter the sandboxed frame before it has focus.
	for (let attempt = 0; attempt < 8; attempt++) {
		if ((await evaluate("document.activeElement.id", context)) === "refresh")
			return;
		await send(
			"Input.dispatchKeyEvent",
			{ ...key, type: "rawKeyDown" },
			sessionId,
		);
		await send("Input.dispatchKeyEvent", { ...key, type: "keyUp" }, sessionId);
	}
	assert.equal(await evaluate("document.activeElement.id", context), "refresh");
}
async function capture(name) {
	const width = await evaluate("innerWidth");
	let height = currentContext
		? 0
		: Math.ceil(
				await evaluate(
					'document.querySelector("main").getBoundingClientRect().height',
				),
			);
	if (currentContext) {
		const top = await evaluate(
			'document.querySelector("#app").getBoundingClientRect().top',
		);
		const content = await evaluate(
			'document.querySelector("main").getBoundingClientRect().height',
			currentContext,
		);
		await waitForCondition(
			async () =>
				evaluate(
					'innerHeight >= document.querySelector("main").getBoundingClientRect().height',
					currentContext,
				),
			{ description: "SDK host frame contains the inspector", timeoutMs: 5000 },
		);
		height = Math.ceil(top + content);
	}
	const result = await send(
		"Page.captureScreenshot",
		{
			captureBeyondViewport: true,
			clip: { height, scale: 1, width, x: 0, y: 0 },
			format: "png",
			fromSurface: true,
		},
		sessionId,
	);
	await writeFile(
		join(output, `${name}.png`),
		Buffer.from(result.data, "base64"),
		{ flag: "wx" },
	);
	screenshots.push(`${name}.png`);
}
async function geometry(context) {
	return evaluate(
		'(()=>{const root=document.documentElement;const b=document.querySelector("#refresh");return {width:innerWidth,scrollWidth:root.scrollWidth,h1:document.querySelectorAll("h1").length,button:b.getBoundingClientRect().height,theme:root.dataset.theme,motion:matchMedia("(prefers-reduced-motion:reduce)").matches,animations:document.getAnimations().length,body:getComputedStyle(document.body).backgroundColor,text:getComputedStyle(document.body).color,muted:getComputedStyle(document.querySelector(".muted")).color}})()',
		context,
	);
}
function contrast(a, b) {
	const lum = (color) =>
		color
			.match(/[\d.]+/g)
			.slice(0, 3)
			.map((v) => Number(v) / 255)
			.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
			.reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
	const x = lum(a),
		y = lum(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
try {
	let port;
	let path;
	await waitForCondition(
		async () => {
			try {
				const parts = (
					await readFile(join(temporary, "DevToolsActivePort"), "utf8")
				)
					.trim()
					.split("\n");
				port = Number(parts[0]);
				path = parts[1];
				return !!port && !!path;
			} catch {
				return false;
			}
		},
		{ description: "Owned Chrome startup", timeoutMs: 10000 },
	);
	socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
	await new Promise((done, fail) => {
		socket.addEventListener("open", done, { once: true });
		socket.addEventListener("error", fail, { once: true });
	});
	socket.addEventListener("message", (event) => {
		const reply = JSON.parse(event.data);
		if (!reply.id) return;
		const entry = pending.get(reply.id);
		if (!entry) return;
		pending.delete(reply.id);
		clearTimeout(entry.timer);
		if (reply.error) entry.reject(new Error("Protocol request rejected"));
		else entry.resolve(reply.result);
	});
	targetId = (await send("Target.createTarget", { url: "about:blank" }))
		.targetId;
	sessionId = (await send("Target.attachToTarget", { flatten: true, targetId }))
		.sessionId;
	await send("Page.enable", {}, sessionId);
	await send("Runtime.enable", {}, sessionId);
	for (const [size, width, height] of [
		["small", 320, 2800],
		["medium", 768, 2200],
		["large", 1440, 1700],
		["xlarge", 1920, 1700],
		["user-684", 684, 2200],
	]) {
		for (const theme of ["light", "dark"]) {
			const context = await navigate("normal", width, height, theme);
			await waitForCondition(
				async () =>
					(await evaluate(
						"document.documentElement.dataset.theme",
						context,
					)) === theme,
				{ description: "Host theme", timeoutMs: 5000 },
			);
			assert.match(
				await evaluate(
					'document.querySelector("#assignments").textContent',
					context,
				),
				/map-consumers.*Required before verifying/,
			);
			assert.equal(
				await evaluate(
					'document.querySelector("#run-context a").getAttribute("href")',
					context,
				),
				"https://github.com/example/project",
			);
			const labels = await evaluate(
				'Array.from(document.querySelectorAll("#run-context dt"), (label) => [label.textContent, getComputedStyle(label).textTransform, getComputedStyle(label).lineHeight])',
				context,
			);
			assert.deepEqual(
				labels,
				["Repository", "Project", "Parent merge", "Run"].map((label) => [
					label,
					"uppercase",
					"18px",
				]),
			);
			const data = await geometry(context);
			assert.ok(data.scrollWidth <= width);
			assert.equal(data.h1, 1);
			assert.ok(data.button >= 44);
			assert.ok(contrast(data.text, data.body) >= 4.5);
			assert.ok(contrast(data.muted, data.body) >= 4.5);
			await capture(`${size}-${theme}`);
			checks.push({
				case: "responsive-theme",
				...data,
				bodyContrast: contrast(data.text, data.body),
				mutedContrast: contrast(data.muted, data.body),
			});
		}
	}
	let context = await navigate("normal", 390, 2600, "dark", "reduce");
	assert.match(
		await evaluate('document.querySelector("#criteria").textContent', context),
		/Human-in-the-loop \(HITL\) acceptance/,
	);
	assert.equal(
		await evaluate(
			'Array.from(document.querySelectorAll("#run-context dd"), (value) => value.textContent)[2]',
			context,
		),
		"HITL merge to main",
	);
	assert.match(
		await evaluate('document.querySelector("#history").textContent', context),
		/AC-2 · pending · HITL reviewer/,
	);
	const reduced = await geometry(context);
	assert.equal(reduced.motion, true);
	assert.equal(reduced.animations, 0);
	const before = (await (await fetch(`${origin.origin}/observations`)).json())
		.toolCalls;
	await tabToRefresh(context);
	await pressEnter(send, sessionId);
	await waitForCondition(
		async () =>
			(await evaluate(
				'document.querySelector("main").getAttribute("aria-busy")',
				context,
			)) === "true",
		{ description: "Loading feedback", timeoutMs: 5000 },
	);
	assert.equal(
		await evaluate(
			'document.querySelector("#refresh").getAttribute("aria-disabled")',
			context,
		),
		"true",
	);
	assert.equal(await evaluate("document.activeElement.id", context), "refresh");
	await capture("state-loading");
	await waitForCondition(
		async () =>
			(await (await fetch(`${origin.origin}/observations`)).json()).toolCalls >
			before,
		{
			description: "Native Enter reaches actual fixture transport",
			timeoutMs: 5000,
		},
	);
	await waitForCondition(
		async () =>
			(await evaluate(
				'document.querySelector("main").getAttribute("aria-busy")',
				context,
			)) === "false",
		{ description: "Refresh settles", timeoutMs: 5000 },
	);
	assert.equal(await evaluate("document.activeElement.id", context), "refresh");
	assert.notEqual(
		await evaluate(
			"getComputedStyle(document.activeElement).outlineStyle",
			context,
		),
		"none",
	);
	checks.push({ case: "keyboard-refresh-focus-reduced-motion", ...reduced });
	for (const selector of [".history > summary", ".revision > summary"]) {
		await evaluate(
			`document.querySelector(${JSON.stringify(selector)}).focus()`,
			context,
		);
		await pressEnter(send, sessionId);
		assert.equal(
			await evaluate(
				`document.querySelector(${JSON.stringify(selector)}).parentElement.open`,
				context,
			),
			true,
		);
	}
	assert.deepEqual(
		await evaluate(
			'Array.from(document.querySelectorAll("#source-revision dt"), (label) => [label.textContent, getComputedStyle(label).textTransform, getComputedStyle(label).lineHeight])',
			context,
		),
		["Head", "Base", "Criteria fingerprint"].map((label) => [
			label,
			"uppercase",
			"18px",
		]),
	);
	await capture("state-expanded");
	checks.push({ case: "keyboard-disclosures", evidenceAndRevisionOpen: true });
	for (const scenario of ["long", "stale", "error", "cancel", "empty"]) {
		context = await navigate(scenario, 360, 2800, "light");
		if (scenario === "long") {
			assert.equal(
				await evaluate("document.documentElement.scrollWidth", context),
				360,
			);
			assert.equal(
				await evaluate(
					'document.querySelectorAll("#scope img").length',
					context,
				),
				0,
			);
			assert.ok(
				await evaluate(
					'document.querySelector("#scope").textContent.includes("<img")',
					context,
				),
			);
			checks.push({
				case: "long-hostile-content",
				markupRenderedAsText: true,
				overflow: false,
			});
		}
		if (scenario === "stale") {
			assert.equal(
				await evaluate(
					'document.querySelector("#connection").dataset.state',
					context,
				),
				"stale",
			);
			checks.push({ case: "stale-view", shown: true });
		}
		if (scenario === "error" || scenario === "cancel") {
			const scope = await evaluate(
				'document.querySelector("#scope").textContent',
				context,
			);
			await tabToRefresh(context);
			await pressEnter(send, sessionId);
			await waitForCondition(
				async () =>
					(await evaluate(
						'document.querySelector("#connection").dataset.state',
						context,
					)) === "error",
				{ description: "Failed/cancelled refresh feedback", timeoutMs: 5000 },
			);
			assert.equal(
				await evaluate('document.querySelector("#scope").textContent', context),
				scope,
			);
			assert.equal(
				await evaluate('document.querySelector("#refresh").disabled', context),
				false,
			);
			assert.equal(
				await evaluate("document.activeElement.id", context),
				"refresh",
			);
			if (scenario === "cancel") {
				await evaluate(
					"new Promise(resolve => setTimeout(resolve, 500))",
					context,
				);
				assert.ok(
					await evaluate(
						'document.querySelector("#connection").textContent.includes("cancelled")',
						context,
					),
				);
			}
			checks.push({
				case: scenario,
				controlsRestored: true,
				oldContentPreserved: true,
			});
		}
		if (scenario === "empty") {
			assert.equal(
				await evaluate('document.querySelector("#empty").hidden', context),
				false,
			);
			assert.equal(
				await evaluate('document.querySelector("#refresh").disabled', context),
				true,
			);
			checks.push({ case: "empty-connected", shown: true });
		}
		await capture(`state-${scenario}`);
	}
	await navigateAndWaitVisible(
		send,
		{
			readyExpression:
				'document.querySelector("#connection")?.dataset.state==="error"',
			sessionId,
			targetId,
			url: `${origin.origin}/standalone`,
		},
		{ timeoutMs: 10000 },
	);
	currentContext = undefined;
	const disconnected = await evaluate(
		'document.querySelector("#connection").textContent',
	);
	assert.ok(disconnected.includes("No MCP Apps host"));
	await capture("state-disconnected");
	checks.push({ case: "disconnected", shown: true });
	const html = await (await fetch(`${origin.origin}/resource`)).text();
	const report = {
		browser: await send("Browser.getVersion"),
		checks,
		fixture: true,
		htmlSha256: createHash("sha256").update(html).digest("hex"),
		notice:
			"Real packaged HTML/MCP SDK bridge in owned headless Chrome. Fictional data and controlled transport failures; no installed-host or live GitHub-mutation claim.",
		observedAt: new Date().toISOString(),
		schemaVersion: 1,
		screenshots,
	};
	await writeFile(
		join(output, "report.json"),
		`${JSON.stringify(report, null, 2)}\n`,
		{ flag: "wx" },
	);
	console.log(JSON.stringify({ output, passed: checks.length, screenshots }));
} finally {
	if (socket?.readyState === WebSocket.OPEN)
		await send("Browser.close").catch(() => {});
	socket?.close();
	for (const entry of pending.values()) {
		clearTimeout(entry.timer);
		entry.reject(new Error("Browser closed"));
	}
	await stopOwnedChild(chrome);
	await rm(temporary, { force: true, recursive: true });
}
