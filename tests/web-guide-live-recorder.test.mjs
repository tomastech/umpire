import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

test("native recorder respects consent, private fields, trusted actions and annotation isolation", async () => {
	const { outputFiles } = await build({
		bundle: true,
		entryPoints: ["runtime/web-guide-preview.ts"],
		format: "esm",
		inject: ["runtime/ui/web-guide-live-recorder.ts"],
		write: false,
	});
	const browser = await chromium.launch();
	try {
		const page = await browser.newPage();
		const origin = "http://127.0.0.1:60804";
		const review = "http://127.0.0.1:60805";
		let version = "a".repeat(40);
		let synthetic = false;
		await page.route(`${origin}/**`, (route) =>
			route.request().url().endsWith("/bridge.js")
				? route.fulfill({
						body: outputFiles[0].text,
						contentType: "text/javascript",
					})
				: route.fulfill({
						body: `
			<body><div title="private-value">private-value</div>
			<input aria-label="Search" type="search">
			<button data-testid="task-#1" onclick="window.clicked=true"><span>Task</span></button>
			<p data-umpire-private>private-value</p>
			<input type="password" value="private-value">
			<input data-testid="private" data-umpire-private>
			<label data-testid="toggle">Toggle<input data-umpire-private type="checkbox"></label>
			<script type="module">import {enableNativePreview} from "/bridge.js";
			enableNativePreview({reviewOrigin:"${review}",build:"${version}",synthetic:${synthetic}})</script>`,
						contentType: "text/html",
						headers: { "X-Umpire-Build": version },
					}),
		);
		await page.route(`${review}/**`, (route) =>
			route.fulfill({
				body: `
			<iframe src="${origin}"></iframe>
			<script>const messages=[];
			function connect() {
				const channel = new MessageChannel();
				window.port=channel.port1;
				port.onmessage=({data})=>messages.push(data);
				frames[0].postMessage("umpire-capture","${origin}",[channel.port2]);
			}</script>`,
				contentType: "text/html",
			}),
		);
		await page.goto(review);
		const child = page.frames()[1];
		const target = { by: "testId", name: "task-#1" };
		const send = (action) =>
			page.evaluate(
				({ action, target }) =>
					port.postMessage({
						action,
						searches: [{ name: "Search", value: "colour" }],
						targets: [target],
					}),
				{ action, target },
			);
		await page.evaluate(() => connect());
		await page.waitForFunction(() => messages.some((m) => m.ready));
		await send("pick");
		await child.waitForFunction(() => document.adoptedStyleSheets.length);
		await child.locator("span").click();
		await page.waitForFunction(() => messages.some((m) => m.picked));
		assert.deepEqual(
			await page.evaluate(() => messages[1].picked.target),
			target,
		);
		assert.equal(await child.evaluate(() => window.clicked), undefined);
		assert.equal(await page.evaluate(() => messages.length), 2);
		await child.getByRole("button").focus();
		await send("pick");
		await child.waitForFunction(() => document.adoptedStyleSheets.length);
		await page.keyboard.press("Enter");
		await page.waitForFunction(
			() => messages.filter((m) => m.picked).length === 2,
		);
		assert.equal(await child.evaluate(() => window.clicked), undefined);
		await send("pick");
		await child.waitForFunction(() => document.adoptedStyleSheets.length);
		await page.keyboard.press("Escape");
		await page.waitForFunction(() => messages.at(-1)?.cancelled);
		await send("start");
		await page.waitForFunction(() => messages.some((m) => m.events));
		await child.getByRole("searchbox").fill("co");
		await child.getByRole("searchbox").fill("private-value");
		await child.evaluate(() => {
			const div = document.querySelector("div");
			div.textContent = "private-mutation";
			div.setAttribute("data-note", "private-mutation");
			document.querySelector("button").click();
		});
		await child.locator("span").click();
		await page.keyboard.press("Escape");
		await send("stop");
		await page.waitForFunction(() => messages.some((m) => m.stopped));
		const result = await page.evaluate(() => messages);
		assert.doesNotMatch(
			JSON.stringify(result),
			/private-value|private-mutation/,
		);
		const actions = result.flatMap((m) => m.interaction ?? []);
		assert.deepEqual(
			actions.filter((a) => a.kind === "fill").map((a) => a.value),
			["co"],
		);
		assert.deepEqual(
			actions.filter((a) => a.kind === "click").map((a) => a.target),
			[target],
		);
		assert.equal(actions.at(-1).key, "Escape");
		const events = result.flatMap((m) => m.events ?? []);
		assert.deepEqual(
			events.slice(0, 2).map((e) => [e.type, e.timestamp]),
			[
				[4, 0],
				[2, 0],
			],
		);
		assert.ok(events.length > 2);
		await child.getByRole("searchbox").fill("colour");
		await send("start");
		await page.waitForFunction(() => messages.at(-1)?.events?.[0]?.type === 4);
		assert.match(
			await page.evaluate(() => JSON.stringify(messages.at(-1)?.events)),
			/"value":"colour"/,
		);
		await page.locator("iframe").evaluate((el) => {
			el.width = "470";
		});
		await page.waitForFunction(() =>
			messages.some((m) => m.gap?.includes("resize")),
		);
		await send("start");
		await page.waitForFunction(() => messages.at(-1)?.events?.[0]?.type === 4);
		await child.evaluate(() =>
			document.body.append(document.createElement("iframe")),
		);
		await page.waitForFunction(() => messages.at(-1)?.gap?.includes("Nested"));
		version = "b".repeat(40);
		await page.evaluate(() => connect());
		await page.waitForFunction(() => messages.at(-1)?.gap?.includes("build"));
		const prepare = (action) =>
			page.evaluate(
				({ action, origin }) =>
					new Promise((resolve) => {
						const { port1, port2 } = new MessageChannel();
						port1.onmessage = ({ data }) => {
							if (data.build)
								port1.postMessage({ action, id: "setup", prepare: true });
							else {
								port1.close();
								resolve(data);
							}
						};
						frames[0].postMessage("umpire-preview", origin, [port2]);
					}),
				{ action, origin },
			);
		await page.reload();
		assert.deepEqual(await prepare({ kind: "click", target }), {
			changed: true,
		});
		assert.equal(
			await page.frames()[1].evaluate(() => window.clicked),
			undefined,
		);
		synthetic = true;
		await page.reload();
		const blocked = await prepare({
			kind: "fill",
			target: { by: "testId", name: "private" },
			value: "colour",
		});
		assert.equal(blocked.prepared, false);
		assert.equal(
			await page.frames()[1].getByTestId("private").inputValue(),
			"",
		);
		const fixture = page.frames()[1];
		assert.equal(
			(
				await prepare({
					kind: "click",
					target: { by: "testId", name: "toggle" },
				})
			).prepared,
			false,
		);
		assert.equal(await fixture.getByRole("checkbox").isChecked(), false);
		await fixture.evaluate(() => {
			for (let i = 0; i < 2; i++)
				document.body.appendChild(document.createElement("dialog")).showModal();
		});
		const pressEscape = { key: "Escape", kind: "press" };
		assert.equal((await prepare(pressEscape)).prepared, false);
		assert.equal(await fixture.locator("dialog:modal").count(), 2);
		await fixture.evaluate(() => {
			const [first, second] = document.querySelectorAll("dialog:modal");
			second.close();
			first.addEventListener("cancel", (event) => event.preventDefault());
		});
		assert.equal((await prepare(pressEscape)).prepared, false);
		assert.equal(await fixture.locator("dialog:modal").count(), 1);
	} finally {
		await browser.close();
	}
});
