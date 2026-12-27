import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { planGuide } from "../web-guide.ts";
import { guardPreview, ProtectedAction } from "../web-guide-action.ts";
import { manualInput } from "../web-guide-input.ts";
import { openLive } from "../web-guide-live.ts";

const browser = { skip: process.env.UMPIRE_REGRESSION_BROWSER !== "1" };
const fixture = `<!doctype html>
<style>body{height:2000px}input,button,a,label {display:block;width:200px;height:26px}</style>
<form>
<input id="search" type="search" oninput="this.dataset.trusted=event.isTrusted">
<button id="safe" type="button" onpointerenter="this.dataset.hover=event.isTrusted"
 onclick="this.value=Number(this.value)+1" ondblclick="this.dataset.double=event.isTrusted">Open</button>
<button id="submit"><span>Submit</span></button>
</form>
<input id="slider" type="range" min="0" max="100" value="0">
<input id="password" type="password">
<input id="apiToken">
<input id="file" type="file">
<label id="label" for="file">Upload</label>
<label id="secret">API key<input id="entry"></label>
<div data-umpire-private><button id="masked">Private</button></div>
<a id="outside" href="/other">Leave</a>
<a id="archive" href="/archive">Archive</a>
<div id="drag" draggable="true">Drag</div>
<div id="drop" ondragover="event.preventDefault()" ondrop="this.dataset.dropped=event.isTrusted">Drop here</div>`;

async function setup() {
	const head = "b".repeat(40);
	const server = createServer((_, response) => {
		response.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": head,
		});
		response.end(fixture);
	}).listen(0, "127.0.0.1");
	try {
		await once(server, "listening");
		const address = server.address();
		assert.ok(address && typeof address === "object");
		const origin = `http://127.0.0.1:${address.port}`;
		const guide = planGuide({
			base: "a".repeat(40),
			criteria: ["agent", "human"].map((authority) => ({
				authority,
				description: "Review search",
				id: authority,
				required: true,
			})),
			environment: "chromium",
			fixture: "Search",
			head,
			journeys: [
				{
					id: "review",
					route: "/",
					steps: [
						{
							action: {
								kind: "click",
								target: { by: "role", name: "Archive", role: "link" },
							},
							automated: "agent",
							id: "open",
							instruction: "Open archive",
							observations: [
								{
									check: "visible",
									human: "human",
									id: "field",
									question: "Can you search?",
									target: { by: "role", name: "Search", role: "searchbox" },
								},
							],
							recovery: "Return to search",
							route: "/archive",
						},
					],
					test: "Open archive",
				},
			],
			preview: { build: head, origin },
			repo: "example/studio",
			role: "Design",
			schemaVersion: 1,
		});
		const live = await openLive(guide, {
			...guide.preview,
			headless: true,
			readOnly: true,
			root: process.cwd(),
		});
		const { page } = live;
		const input = manualInput(page, guide);
		try {
			await page.setViewportSize({ height: 640, width: 800 });
			const denied = await guardPreview(page, guide);
			await assert.rejects(
				input.apply({ kind: "click", x: 1, y: 1 }),
				ProtectedAction,
			);
			await live.start("review");
			assert.ok(live.verified());
			return {
				...input,
				async at(id: string) {
					const box = await page.locator(`#${id}`).boundingBox();
					assert.ok(box, id);
					return {
						x: Math.floor(box.x + box.width / 2),
						y: Math.floor(box.y + box.height / 2),
					};
				},
				async close() {
					await live.close();
					server.closeAllConnections();
					server.close();
				},
				denied,
				page,
			};
		} catch (error) {
			await live.close();
			throw error;
		}
	} catch (error) {
		server.close();
		throw error;
	}
}

test(
	"manual control drives trusted edits, selection, pointer gestures and scrolling",
	browser,
	async () => {
		const { page, apply, at, reset, close, denied } = await setup();
		try {
			await apply({ kind: "click", ...(await at("search")) });
			const search = page.locator("#search");
			await apply({ kind: "text", text: "café 🎨" });
			assert.equal(await search.inputValue(), "café 🎨");
			assert.equal(await search.getAttribute("data-trusted"), "true");
			await apply({ control: true, key: "a", kind: "key" });
			await apply({ kind: "text", text: "red" });
			await apply({ key: "ArrowLeft", kind: "key", shift: true });
			await apply({ key: "x", kind: "key" });
			assert.equal(await search.inputValue(), "rex");
			await apply({ key: "+", kind: "key", shift: true });
			assert.equal(await search.inputValue(), "rex+");
			await apply({ key: "Tab", kind: "key" });
			assert.ok(
				await page
					.locator("#safe")
					.evaluate((button) => document.activeElement === button),
			);
			const point = await at("safe");
			const safe = page.locator("#safe");
			await apply({ kind: "move", ...point });
			assert.equal(await safe.getAttribute("data-hover"), "true");
			await apply({ kind: "down", ...point });
			await reset();
			assert.equal(await safe.getAttribute("value"), null);
			await apply({ kind: "double", ...point });
			assert.equal(await safe.getAttribute("data-double"), "true");
			assert.equal(await safe.getAttribute("value"), "2");
			for (let i = 0; i < 2; i++) {
				await apply({ kind: "down", ...point });
				await apply({ kind: "up", ...point });
			}
			assert.equal(await safe.getAttribute("value"), "4");
			const slider = await at("slider");
			await apply({ kind: "down", ...slider, x: slider.x - 85 });
			await apply({ kind: "move", ...slider, x: slider.x + 80 });
			await apply({ kind: "up", ...slider, x: slider.x + 80 });
			assert.ok(Number(await page.locator("#slider").inputValue()) > 80);
			const drag = await at("drag");
			const drop = await at("drop");
			await apply({ kind: "down", ...drag });
			await apply({ kind: "move", ...drop });
			await apply({ kind: "up", ...drop });
			assert.equal(
				await page.locator("#drop").getAttribute("data-dropped"),
				"true",
			);
			await apply({ deltaX: 0, deltaY: 400, kind: "wheel", x: 600, y: 300 });
			await page.waitForFunction(() => window.scrollY > 100);
			assert.equal(denied(), false);
		} finally {
			await close();
		}
	},
);

test(
	"manual control rejects protected fields, submits, global shortcuts and invalid gestures without losing the session",
	browser,
	async () => {
		const { page, apply, at, close, denied } = await setup();
		try {
			for (const id of [
				"password",
				"file",
				"label",
				"entry",
				"masked",
				"apiToken",
				"submit",
				"outside",
			])
				await assert.rejects(
					apply({ kind: "click", ...(await at(id)) }),
					ProtectedAction,
					id,
				);
			await page.locator("#password").focus();
			await assert.rejects(
				apply({ kind: "text", text: "never entered" }),
				ProtectedAction,
			);
			assert.equal(await page.locator("#password").inputValue(), "");
			const point = await at("search");
			await assert.rejects(apply({ kind: "up", ...point }), ProtectedAction);
			await assert.rejects(
				apply({ kind: "click", x: 800, y: 0 }),
				ProtectedAction,
			);
			await apply({ kind: "down", ...(await at("safe")) });
			await assert.rejects(
				apply({ kind: "up", ...(await at("file")) }),
				ProtectedAction,
			);
			await apply({ kind: "click", ...point });
			for (const key of ["Enter", "F12", "Control+L"])
				await assert.rejects(apply({ key, kind: "key" }), ProtectedAction, key);
			for (const key of ["v", "x", "c", "l", "r", "t", "w"])
				await assert.rejects(
					apply({ key, kind: "key", meta: true }),
					ProtectedAction,
					key,
				);
			await assert.rejects(
				apply({ key: "Delete", kind: "key", shift: true }),
				ProtectedAction,
			);
			await assert.rejects(
				apply({ control: true, key: "A", kind: "key", shift: true }),
				ProtectedAction,
			);
			await apply({ kind: "text", text: "public" });
			assert.equal(await page.locator("#search").inputValue(), "public");
			await assert.rejects(
				apply({ kind: "click", ...(await at("password")) }),
				ProtectedAction,
			);
			await assert.rejects(
				apply({ kind: "text", text: "never forwarded" }),
				ProtectedAction,
			);
			assert.equal(await page.locator("#search").inputValue(), "public");
			await apply({ kind: "click", ...point });
			assert.equal(denied(), false);
			await apply({ kind: "click", ...(await at("archive")) });
			assert.equal(new URL(page.url()).pathname, "/archive");
			await page.evaluate(() => history.pushState({}, "", "/unknown"));
			await assert.rejects(apply({ kind: "click", ...point }), ProtectedAction);
		} finally {
			await close();
		}
	},
);
