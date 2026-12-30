import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { planGuide } from "../web-guide.ts";
import {
	guardPreview,
	ProtectedAction,
	performStep,
	RequiresUser,
} from "../web-guide-action.ts";
import { backgroundCheck } from "../web-guide-background.ts";
import { openLive } from "../web-guide-live.ts";

const head = "c".repeat(40);
const task = { by: "role", name: "Prepare the colour proof", role: "button" };
const search = { by: "role", name: "Search", role: "searchbox" };
const check = { automated: "e2e", recovery: "Reopen the board." };

function plan(origin: string) {
	return planGuide({
		base: "a".repeat(40),
		criteria: [
			{
				authority: "agent",
				description: "Verify the board",
				id: "e2e",
				required: true,
			},
			{
				authority: "human",
				description: "Inspect the board",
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
						...check,
						action: { kind: "fill", target: search, value: "colour" },
						id: "search",
						instruction: "Search for colour.",
						observations: [
							{
								check: "value",
								expected: "colour",
								human: "review",
								id: "query",
								question: "Is colour shown?",
								target: search,
							},
						],
					},
					{
						...check,
						action: { kind: "hover", target: task },
						id: "preview",
						instruction: "Hover over the proof task.",
						observations: [
							{
								check: "hovered",
								human: "review",
								id: "color",
								question: "Does the task turn gold?",
								target: task,
							},
						],
					},
					{
						...check,
						action: { kind: "click", target: task },
						id: "open",
						instruction: "Open the task.",
						observations: [
							{
								check: "visible",
								human: "review",
								id: "details",
								question: "Is Close shown?",
								target: { by: "role", name: "Close", role: "button" },
							},
						],
					},
					{
						...check,
						action: { key: "Escape", kind: "press" },
						id: "dismiss",
						instruction: "Press Escape.",
						observations: [
							{
								check: "focused",
								human: "review",
								id: "focus",
								question: "Did focus return?",
								target: task,
							},
							{
								check: "value",
								expected: "colour",
								human: "review",
								id: "filter",
								question: "Does the search field still contain colour?",
								target: search,
							},
						],
					},
					{
						...check,
						action: {
							kind: "click",
							target: { by: "role", name: "Archive", role: "link" },
						},
						id: "navigate",
						instruction: "Open the archive.",
						observations: [
							{
								check: "text",
								expected: "Completed work",
								human: "review",
								id: "heading",
								question: "Is the archive visible?",
								target: { by: "testId", name: "title" },
							},
						],
						route: "/archive",
					},
				],
				test: "Find a proof",
			},
		],
		preview: { build: head, origin },
		repo: "example/studio",
		role: "Design",
		schemaVersion: 1,
	});
}

const fixture = `<!doctype html><meta charset="utf-8">
<style>body{min-height:1800px;margin:32px;color-scheme:light dark;background:Canvas;color:CanvasText}
button,input,a{display:block;margin:20px auto;padding:10px;width:180px}
button:focus{outline:3px solid blue}button:hover{background:gold}</style>
<h1 data-testid="title">Print Studio</h1>
<input type="search" aria-label="Search">
<button id="task" onclick="document.querySelector('dialog').showModal()">Prepare the colour proof</button>
<dialog><button onclick="this.closest('dialog').close()">Close</button></dialog>
<a href="/archive">Archive</a>`;

async function setup(readOnly = false) {
	const server = createServer((req, res) => {
		if (req.url === "/redirect") {
			res.writeHead(302, { location: "/archive" });
			return res.end();
		}
		if (req.url === "/nocontent") {
			res.writeHead(204, { "x-umpire-build": head });
			return res.end();
		}
		if (req.url !== "/unverified")
			res.setHeader(
				"x-umpire-build",
				req.url === "/stale" ? "b".repeat(40) : head,
			);
		res.writeHead(req.url === "/expired" ? 403 : 200, {
			"content-type": "text/html",
		});
		res.end(
			req.url === "/archive"
				? fixture.replace("Print Studio", "Completed work")
				: fixture,
		);
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const address = server.address();
	if (!address || typeof address === "string")
		throw new Error("Missing test server address");
	const origin = `http://127.0.0.1:${address.port}`;
	try {
		const guide = plan(origin);
		const live = await openLive(guide, {
			build: head,
			headless: true,
			origin,
			readOnly,
			root: process.cwd(),
		});
		return {
			...live,
			async close() {
				server.close();
				await live.close();
			},
			guide,
			origin,
		};
	} catch (error) {
		server.close();
		throw error;
	}
}

test("live guidance verifies origin, deployment, navigation and visible state without clicking", async () => {
	const origin = "http://127.0.0.1:8080";
	const options = { build: head, headless: true, origin, root: process.cwd() };
	await assert.rejects(
		openLive(plan(origin), { ...options, build: "a".repeat(40) }),
		/approved preview/,
	);
	await assert.rejects(
		openLive(plan(origin), { ...options, origin: "http://localhost:8080" }),
		/approved preview/,
	);
	const live = await setup();
	const { page, inspect } = live;
	try {
		assert.equal((await inspect("studio", "navigate")).status, "ready");
		assert.equal(
			(await inspect("studio", "navigate", "heading")).status,
			"mismatch",
		);
		await page.evaluate(() => history.pushState(null, "", "/archive"));
		assert.equal(
			(await inspect("studio", "navigate", "heading")).status,
			"mismatch",
		);
		await page.reload();
		assert.equal(
			(await inspect("studio", "navigate", "heading")).status,
			"ready",
		);
		assert.equal(live.performed("navigate"), false);
		await live.start("studio");
		await inspect("studio", "navigate");
		await page.getByRole("link").click();
		assert.equal(
			(await inspect("studio", "navigate", "heading")).status,
			"ready",
		);
		assert.equal(live.performed("navigate"), true);
		await live.start("studio");
		assert.equal(live.performed("navigate"), false);
		await page.getByRole("link").evaluate((link) => {
			link.addEventListener("click", (event) => {
				event.preventDefault();
				history.pushState(null, "", "/archive");
				const heading = document.querySelector("h1");
				if (heading) heading.textContent = "Completed work";
			});
		});
		await inspect("studio", "navigate");
		await page.getByRole("link").click();
		assert.equal(
			(await inspect("studio", "navigate", "heading")).status,
			"ready",
		);
		assert.equal(live.performed("navigate"), true);
		for (const url of [
			`${live.origin}/stale`,
			`${live.origin}/unverified`,
			`${live.origin}/expired`,
			"data:text/html,<button>Prepare the colour proof</button>",
		]) {
			await page.goto(url);
			assert.equal(live.verified(), false);
			assert.equal((await inspect("studio", "open")).status, "paused");
			assert.equal(await page.locator("[inert]").count(), 0);
		}
		await page.goto(`${live.origin}/unverified`);
		await page.evaluate(() => history.replaceState(null, "", "/"));
		await page.goto(`${live.origin}/nocontent`).catch(() => {});
		assert.equal((await inspect("studio", "open")).status, "paused");
		await live.start("studio");
		assert.equal((await inspect("studio", "open")).status, "ready");
	} finally {
		await live.close();
	}
});

test("only trusted, matching actions count even when the expected result already exists", async () => {
	const live = await setup();
	const { page, inspect, performed } = live;
	try {
		await live.start("studio");
		const field = page.getByRole("searchbox");
		await field.fill("colour");
		await inspect("studio", "search");
		await field.dispatchEvent("input");
		assert.equal((await inspect("studio", "search", "query")).status, "ready");
		assert.equal(performed("search"), false);
		await field.fill("other");
		assert.equal(
			(await inspect("studio", "search", "query")).status,
			"mismatch",
		);
		assert.equal(performed("search"), false);
		await field.fill("colour");
		assert.equal((await inspect("studio", "search", "query")).status, "ready");
		assert.equal(performed("search"), true);
		await inspect("studio", "search");
		assert.equal(performed("search"), false);
		await inspect("studio", "open");
		await field.click();
		await page.locator("#task").evaluate((node) => {
			if (node instanceof HTMLElement) node.click();
		});
		assert.equal((await inspect("studio", "open", "details")).status, "ready");
		assert.equal(performed("open"), false);
		await page.keyboard.press("Escape");
		await inspect("studio", "open");
		await page.locator("#task").click();
		assert.equal((await inspect("studio", "open", "details")).status, "ready");
		assert.equal(performed("open"), true);
		await inspect("studio", "dismiss");
		assert.equal(performed("open"), false);
		await page.keyboard.press("ArrowRight");
		await page.evaluate(() =>
			window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
		);
		assert.equal(performed("dismiss"), false);
		await page.keyboard.press("Escape");
		assert.equal((await inspect("studio", "dismiss", "focus")).status, "ready");
		assert.equal(
			(await inspect("studio", "dismiss", "filter")).status,
			"ready",
		);
		assert.equal(performed("dismiss"), true);
		await live.start("studio");
		assert.equal(performed("dismiss"), false);
	} finally {
		await live.close();
	}
});

test("the spotlight preserves layout, inputs and focus while highlighting each post-Escape result", async () => {
	const live = await setup();
	const { page, inspect } = live;
	try {
		for (const [width, height] of [
			[320, 800],
			[768, 1024],
			[1440, 960],
			[1920, 1080],
		]) {
			await page.setViewportSize({ height, width });
			await page.emulateMedia({
				colorScheme: width === 320 ? "dark" : "light",
				reducedMotion: width === 320 ? "reduce" : "no-preference",
			});
			await live.start("studio");
			const task = page.locator("#task"),
				search = page.getByRole("searchbox");
			await search.fill("colour");
			await search.blur();
			await page.evaluate(() => scrollTo(0, 20));
			const geometry = () =>
				page.evaluate(() => ({
					focus: document.activeElement?.id,
					innerHeight,
					innerWidth,
					rects: Array.from(
						document.querySelectorAll("button,input,dialog,a"),
						(el) => el.getBoundingClientRect().toJSON(),
					),
					scrollX,
					scrollY,
				}));
			const baseline = await geometry();
			const clean = await page.screenshot();
			assert.equal((await inspect("studio", "open")).status, "ready");
			assert.deepEqual(await geometry(), baseline);
			assert.notDeepEqual(await page.screenshot(), clean);
			await live.hide();
			assert.deepEqual(await page.screenshot(), clean);
			await inspect("studio", "open");
			await task.hover();
			assert.equal(await task.evaluate((el) => el.matches(":hover")), true);
			await task.click();
			const dialog = await geometry();
			assert.equal(
				(await inspect("studio", "open", "details")).status,
				"ready",
			);
			assert.deepEqual(await geometry(), dialog);
			assert.equal(await page.locator("dialog [inert]").count(), 1);
			await page.keyboard.press("Escape");
			assert.equal(await page.getByRole("dialog").count(), 0);
			const readTarget = async (target: typeof task) => {
				const box = await target.boundingBox();
				assert.ok(box);
				return page.screenshot({
					clip: {
						height: box.height + 8,
						width: box.width + 8,
						x: box.x - 4,
						y: box.y - 4,
					},
				});
			};
			await live.hide();
			const plainFocus = await readTarget(task);
			const plainSearch = await readTarget(search);
			assert.equal(
				(await inspect("studio", "dismiss", "focus")).status,
				"ready",
			);
			assert.deepEqual(await readTarget(task), plainFocus);
			assert.notDeepEqual(await readTarget(search), plainSearch);
			const focused = await geometry();
			const taskView = await page.screenshot();
			assert.equal(
				(await inspect("studio", "dismiss", "filter")).status,
				"ready",
			);
			assert.notDeepEqual(await page.screenshot(), taskView);
			assert.deepEqual(await readTarget(search), plainSearch);
			assert.notDeepEqual(await readTarget(task), plainFocus);
			assert.deepEqual(await geometry(), focused);
			assert.equal(focused.focus, "task");
			for (const value of ["", "other"]) {
				await search.fill(value);
				assert.equal(
					(await inspect("studio", "dismiss", "filter")).status,
					"mismatch",
				);
				assert.equal(await page.locator("[inert]").count(), 1);
			}
			await search.evaluate((el) => el.after(el.cloneNode(true)));
			assert.equal(
				(await inspect("studio", "dismiss", "filter")).status,
				"ambiguous",
			);
			await search.evaluateAll((nodes) => {
				for (const node of nodes) node.remove();
			});
			assert.equal(
				(await inspect("studio", "dismiss", "filter")).status,
				"missing",
			);
		}
	} finally {
		await live.close();
	}
});

test("a trusted hover survives leaving the preview, scoped to the same step, document and element", async () => {
	const live = await setup();
	const { page, inspect } = live;
	try {
		const task = page.locator("#task");
		const result = () => inspect("studio", "preview", "color");
		assert.equal((await inspect("studio", "preview")).status, "ready");
		await task.dispatchEvent("pointermove");
		assert.equal((await result()).status, "mismatch");
		assert.equal(live.performed("preview"), false);
		for (const leave of [
			() => inspect("studio", "open"),
			() => task.evaluate((el) => el.replaceWith(el.cloneNode(true))),
			() => page.reload(),
			() => live.hide(),
		]) {
			await inspect("studio", "preview");
			await task.hover();
			await page.mouse.move(1, 1);
			const observed = await result();
			assert.equal(live.performed("preview"), true);
			assert.equal(observed.status, "ready");
			assert.match(observed.message, /Hover observed/);
			await leave();
			assert.equal((await result()).status, "mismatch");
		}
	} finally {
		await live.close();
	}
});

test("the keyboard focus result survives switching windows only while the app retains focus", async () => {
	const live = await setup();
	const { page, inspect } = live;
	try {
		await live.start("studio");
		await page.keyboard.press("Tab");
		await page.keyboard.press("Tab");
		await page.keyboard.press("Enter");
		await page.keyboard.press("Escape");
		assert.equal((await inspect("studio", "dismiss", "focus")).status, "ready");
		const companion = await page.context().browser()?.newPage();
		assert.ok(companion);
		await companion.bringToFront();
		assert.equal((await inspect("studio", "dismiss", "focus")).status, "ready");
		await page.bringToFront();
		await page.keyboard.press("Tab");
		assert.equal(
			(await inspect("studio", "dismiss", "focus")).status,
			"mismatch",
		);
	} finally {
		await live.close();
	}
});

test("the cutout tracks a moving or replaced target at high density and zoom", async () => {
	const live = await setup();
	const { page, inspect } = live;
	try {
		await live.start("studio");
		const session = await page.context().newCDPSession(page);
		await session.send("Emulation.setDeviceMetricsOverride", {
			deviceScaleFactor: 2,
			height: 960,
			mobile: false,
			width: 768,
		});
		assert.equal(await page.evaluate(() => devicePixelRatio), 2);
		await page.getByRole("searchbox").fill("colour");
		await page.getByRole("searchbox").blur();
		assert.equal(
			(await inspect("studio", "dismiss", "filter")).status,
			"ready",
		);
		const field = page.getByRole("searchbox");
		await field.evaluate((el) => {
			el.style.transform = "translate(200px,100px)";
		});
		await page.evaluate(
			() =>
				new Promise<void>((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
				),
		);
		const highlighted = await field.screenshot();
		await live.hide();
		assert.deepEqual(await field.screenshot(), highlighted);
		await session.send("Emulation.setPageScaleFactor", {
			pageScaleFactor: 1.2,
		});
		assert.equal(
			(await inspect("studio", "dismiss", "filter")).status,
			"ready",
		);
		await field.evaluate((el) => el.replaceWith(el.cloneNode(true)));
		assert.equal(
			(await inspect("studio", "dismiss", "filter")).status,
			"ready",
		);
		assert.equal(await page.locator("[inert]").count(), 1);
	} finally {
		await live.close();
	}
});

test("offscreen, covered and unsafe highlights are removed until the target is reachable", async () => {
	const live = await setup();
	const { page, inspect } = live;
	try {
		await live.start("studio");
		await page.evaluate(() => scrollTo(0, 950));
		assert.equal((await inspect("studio", "open")).status, "missing");
		assert.equal(await page.locator("[inert]").count(), 0);
		await page.evaluate(() => scrollTo(0, 0));
		const sheet = await page.addStyleTag({
			content: "body::after{content:'';position:fixed;inset:0}",
		});
		assert.equal((await inspect("studio", "open")).status, "missing");
		await sheet.evaluate((el) => el.parentNode?.removeChild(el));
		const shift = await page.addStyleTag({
			content: "body:has([inert]) #task{margin-top:100px}",
		});
		assert.equal((await inspect("studio", "open")).status, "paused");
		assert.equal(await page.locator("[inert]").count(), 0);
		await shift.evaluate((el) => el.parentNode?.removeChild(el));
		assert.equal((await inspect("studio", "open")).status, "ready");
		await page
			.locator("#task")
			.evaluate((el) => el.parentNode?.removeChild(el));
		await page.locator("[inert]").waitFor({ state: "detached", timeout: 1000 });
	} finally {
		await live.close();
	}
});

test("guarded Playwright reuses the verified document, trusted events and declared routes", async () => {
	const live = await setup(true);
	try {
		const denied = await guardPreview(live.page, live.guide);
		const journey = live.guide.journeys[0];
		assert.equal(live.verified(), false);
		await live.start(journey.id);
		await live.page.evaluate(() =>
			window.scrollTo(0, document.body.scrollHeight),
		);
		for (const step of journey.steps) {
			await performStep(live, journey, step, { denied });
			assert.ok(live.verified());
			assert.ok(live.performed(step.id));
			for (const observation of step.observations) {
				const result = await live.inspect(journey.id, step.id, observation.id);
				assert.equal(result.status, "ready", result.message);
			}
		}
		assert.equal(live.page.url(), `${live.origin}/archive`);
		assert.equal(denied(), false);
		await live.page.evaluate(() =>
			fetch("/", { method: "POST" }).catch(() => null),
		);
		assert.equal(denied(), true);
		await assert.rejects(
			performStep(live, journey, journey.steps[0], { denied }),
		);
	} finally {
		await live.close();
	}
	assert.equal(live.verified(), false);
});

test("guarded previews stop on redirects, sockets and popups", async () => {
	for (const attempt of ["redirect", "socket", "popup"]) {
		const live = await setup(true);
		try {
			const denied = await guardPreview(live.page, live.guide);
			await live.start("studio");
			assert.ok(live.verified());
			await live.page.evaluate((attempt) => {
				if (attempt === "redirect") void fetch("/redirect").catch(() => {});
				if (attempt === "socket")
					new WebSocket(`ws://${location.host}/updates`);
				if (attempt === "popup") window.open("/archive");
			}, attempt);
			const until = Date.now() + 1500;
			while (!denied() && Date.now() < until)
				await new Promise((resolve) => setTimeout(resolve, 10));
			assert.ok(denied(), attempt);
		} finally {
			await live.close();
		}
	}
});

test("only a non-submitting button can be resumed in a guarded form", async () => {
	const live = await setup(true);
	const { page, guide } = live;
	try {
		const denied = await guardPreview(page, guide);
		const journey = guide.journeys[0];
		const [fill, , click, press] = journey.steps;
		const manual = { denied, manual: true };
		await live.start(journey.id);
		fill.action = {
			kind: "fill",
			target: { by: "label", name: "Search" },
			value: "colour",
		};
		for (const attributes of [
			'name="api_token"',
			'type="password"',
			"data-umpire-private",
			'autocomplete="one-time-code"',
		]) {
			await page.evaluate((attributes) => {
				document.body.innerHTML = `<input aria-label="Search" ${attributes}>`;
			}, attributes);
			await assert.rejects(
				performStep(live, journey, fill, manual),
				ProtectedAction,
			);
			assert.equal(await page.locator("input").inputValue(), "");
			await page.locator("input").focus();
			await assert.rejects(
				performStep(live, journey, press, manual),
				ProtectedAction,
			);
		}
		await page.evaluate(() => {
			document.body.innerHTML =
				'<label>API key<input aria-label="Search"></label>';
		});
		await assert.rejects(
			performStep(live, journey, fill, manual),
			ProtectedAction,
		);
		await page.evaluate(() => {
			document.body.innerHTML =
				'<label role="button" for="secret">Prepare the colour proof</label><input id="secret" type="file" aria-label="Upload">';
		});
		await assert.rejects(
			performStep(live, journey, click, manual),
			ProtectedAction,
		);
		await page.evaluate(() => {
			document.body.innerHTML =
				"<form><button>Prepare the colour proof</button></form>";
		});
		await assert.rejects(
			performStep(live, journey, click, manual),
			ProtectedAction,
		);
		await page.locator("button").focus();
		press.action = { key: "Enter", kind: "press" };
		await assert.rejects(
			performStep(live, journey, press, manual),
			ProtectedAction,
		);
		await page
			.locator("button")
			.evaluate((node) => node.setAttribute("type", "button"));
		await assert.rejects(
			performStep(live, journey, click, { denied }),
			RequiresUser,
		);
		assert.equal(live.performed(click.id), false);
		await performStep(live, journey, click, manual);
		assert.ok(live.performed(click.id));
		assert.equal(denied(), false);
	} finally {
		await live.close();
	}
});

test("background failures identify verified checks and respect step-scoped permissions", async () => {
	let body = fixture;
	let build = head;
	const server = createServer((req, res) => {
		res.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		res.end(
			req.url === "/archive"
				? body.replace("Print Studio", "Completed work")
				: body,
		);
	});
	await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
	try {
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const guide = plan(`http://127.0.0.1:${address.port}`);
		guide.journeys[0].steps[0].observations[0].expected = "different";
		async function run(authorized?: ReadonlySet<string>) {
			let failed: string | undefined;
			let blocked: boolean | undefined;
			const check = backgroundCheck(guide, process.cwd(), {
				authorized,
				readOnly: true,
				report(_, restricted, id) {
					failed = id;
					blocked = restricted;
				},
			});
			await check.finished;
			return { blocked, failed, status: check.status().status };
		}
		const unavailable = { blocked: false, failed: undefined, status: "failed" };
		assert.deepEqual(await run(), { ...unavailable, failed: "query" });
		body = `${fixture}<script>fetch("/", {method:"POST"})</script>`;
		assert.deepEqual(await run(), unavailable);
		body = fixture;
		build = "b".repeat(40);
		assert.deepEqual(await run(), unavailable);
		build = head;
		guide.journeys[0].steps[0].observations[0].expected = "colour";
		body = fixture
			.replace('<button id="task"', '<form><button type="button" id="task"')
			.replace("</button>", "</button></form>");
		assert.deepEqual(await run(new Set(["search"])), {
			...unavailable,
			blocked: true,
		});
		assert.deepEqual(await run(new Set(["open"])), {
			...unavailable,
			status: "passed",
		});
		const authorized = new Set<string>();
		const reports: string[] = [];
		const pending = backgroundCheck(guide, process.cwd(), {
			authorized,
			readOnly: true,
			async regressions() {
				authorized.add("open");
				return { message: "", outcome: "passed" };
			},
			report: (check) => reports.push(check.status),
		});
		await pending.finished;
		assert.deepEqual(reports, ["passed"]);
		body = body.replace('type="button"', 'type="submit"');
		assert.deepEqual(await run(new Set(["open"])), {
			...unavailable,
			blocked: true,
		});
	} finally {
		server.closeAllConnections();
		server.close();
	}
});
