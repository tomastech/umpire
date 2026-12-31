import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import {
	expect,
	type Locator,
	type Page,
	type TestInfo,
	test,
} from "@playwright/test";
import { serveGuide } from "@umpire/runtime/web-guide-session";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";
import {
	dashboardSteps,
	description,
	detailQuestion,
	drawerTarget,
	focusQuestion,
	matchQuestion,
	printPlan,
	proof,
	searchQuestion,
	searchTarget,
} from "./print-studio.ts";

const cli = join(
	process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
	"dist/plugin/runtime/cli.js",
);
const { recordWebJourney } = await import(
	join(cli, "../../skills/verify/assets/verify-record.mjs")
);
type Recorder = {
	observe(
		id: string,
		target: Locator,
		assertion: () => Promise<void>,
	): Promise<void>;
	move(target: Locator, options?: { duration: number }): Promise<void>;
};

async function plan(
	testInfo: TestInfo,
	origin: string,
	head: string,
	fixture: string,
	steps: unknown[],
) {
	const input = printPlan(testInfo.title, origin, head, fixture, steps);
	const path = testInfo.outputPath("plan.json");
	await writeFile(path, JSON.stringify(input));
	const result = execFileSync("bun", [cli, "verify", "plan", "--input", path], {
		encoding: "utf8",
	});
	await writeFile(testInfo.outputPath("guide.json"), result);
	return JSON.parse(result);
}

async function review(page: Page, info: TestInfo, run: () => Promise<void>) {
	const session = await createCanonicalTempRoot("umpire-guide-pilot-");
	const directory = process.env.UMPIRE_E2E_ATTEMPTS;
	const id = info.annotations.find(
		(a) => a.type === "umpire-attempt",
	)?.description;
	if (!id) throw new Error("Missing recording.");
	const attempt = directory
		? join(directory, id, "attempt.json")
		: info.outputPath("attempt.json");
	const server = spawn(
		"bun",
		[
			cli,
			"verify",
			"review",
			"--guide",
			info.outputPath("guide.json"),
			"--attempt",
			attempt,
			"--session",
			session,
		],
		{ stdio: ["ignore", "pipe", "inherit"] },
	);
	const exited = once(server, "exit");
	const lines = createInterface({ input: server.stdout });
	try {
		const { value: url } = await lines[Symbol.asyncIterator]().next();
		if (!url?.startsWith("http://127.0.0.1:"))
			throw new Error("Packaged review did not start.");
		await page.goto(url);
		await expect(page.locator("#workspace")).toBeVisible();
		await run();
	} finally {
		lines.close();
		server.kill("SIGTERM");
		await exited;
		await rm(session, { force: true, recursive: true });
	}
}

test("one live window keeps Escape in the app and the search result clear of the guide", async () => {
	await liveJourney();
});

test("native Live preview runs in the current tab and holds changed builds", async ({
	page,
}) => {
	await liveJourney(page);
});

async function recordingFixture(
	info: TestInfo,
	names?: Array<{ name: string; token: string }>,
	project = false,
) {
	const head = "c".repeat(64);
	let build = head;
	let reviewOrigin = "";
	const helper = await readFile(join(cli, "../verify-preview.js"), "utf8");
	const fixture = createServer((req, res) => {
		if (req.url === "/bridge.js") {
			res.writeHead(200, { "content-type": "text/javascript" });
			return res.end(helper);
		}
		res.writeHead(200, {
			"content-type": "text/html",
			"X-Umpire-Build": build,
		});
		res.end(`<!doctype html><input type="search" aria-label="${searchTarget.name}">
			${project ? "<form>" : ""}<button type="button" data-testid="proof" onclick="document.querySelector('dialog').showModal()">${proof}</button>${project ? "</form>" : ""}
			<dialog><p data-testid="${drawerTarget.name}">${description}</p></dialog>
			<script type="module">import {enableNativePreview} from "/bridge.js";
			enableNativePreview({synthetic:${!project},reviewOrigin:"${reviewOrigin}",build:"${head}",locate:()=>[document.querySelector('input')]});</script>`);
	});
	fixture.listen(0, "127.0.0.1");
	await once(fixture, "listening");
	const address = fixture.address();
	assert(address && typeof address !== "string");
	const origin = `http://127.0.0.1:${address.port}`;
	const guide = await plan(
		info,
		origin,
		head,
		"Studio",
		dashboardSteps("proof"),
	);
	const directory = await createCanonicalTempRoot("umpire-guide-integrated-");
	const reviewers = names?.length
		? join(directory, "reviewers.json")
		: undefined;
	if (reviewers)
		await writeFile(
			reviewers,
			JSON.stringify({ required: 2, reviewers: names }),
			{ mode: 0o600 },
		);
	const {
		server,
		url,
		page: external,
	} = await serveGuide(
		guide,
		{
			attempts: [],
			background: process.cwd(),
			capture: project ? undefined : { days: 1, mib: 24 },
			directory,
			native: true,
			reviewers,
			start: project ? "search" : undefined,
		},
		await readFile(join(cli, "../verify.html"), "utf8"),
	);
	expect(external).toBeUndefined();
	reviewOrigin = new URL(url).origin;
	return {
		change: (value: string) => {
			build = value;
		},
		directory,
		fixture,
		guide,
		server,
		url,
	};
}

test("two project views resume one Playwright page at a permission step and hold a changed build", async ({
	page,
	browser,
}, info) => {
	const { server, url, fixture, change, directory } = await recordingFixture(
		info,
		undefined,
		true,
	);
	const other = await browser.newPage({
		viewport: { height: 1024, width: 768 },
	});
	try {
		await page.goto(url);
		const button = page.locator("#project-target");
		await expect(button).toBeVisible({ timeout: 15000 });
		await expect(page.locator("#instruction")).toHaveText(
			"Open Prepare the colour proof.",
		);
		await expect(page.locator("#confirm")).toBeDisabled();
		const read = other.waitForResponse(
			async (r) =>
				r.url().endsWith("/review") &&
				r.request().postDataJSON().action === "prepare",
		);
		await other.goto(url);
		const first = await (await read).json();
		expect(first.status).toBe("input");
		await expect(other.locator("#project-target")).toBeVisible();
		const token = await other
			.locator("meta[name=umpire-review-token]")
			.getAttribute("content");
		assert(token);
		const issue = (body: object) =>
			page.request.post(new URL("/review", url).href, {
				data: body,
				headers: { origin: new URL(url).origin, "x-umpire-review": token },
			});
		const resume = {
			action: "project",
			generation: 0,
			intent: "continue",
			view: first.view,
		};
		expect((await issue({ ...resume, selector: "button" })).status()).toBe(400);
		expect((await issue({ ...resume, generation: 1 })).status()).toBe(400);
		expect(
			(
				await issue({
					action: "decide",
					generation: 0,
					id: "search",
					mode: "native",
					note: "",
					verdict: "confirm",
				})
			).status(),
		).toBe(400);
		await other.locator("#continue-step").click();
		await expect(other.locator("#prompt")).toHaveText(searchQuestion);
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(page.locator("#confirm")).toBeEnabled();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		expect((await issue(resume)).status()).toBe(400);
		await expect(other.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 12000 },
		);
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
		);
		change("e".repeat(64));
		await page.locator("#confirm").click();
		await expect(page.locator("#error")).toBeVisible();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await expect(page.locator("#take-over")).toBeVisible();
		await expect(page.locator("#confirm")).toBeDisabled();
		expect(
			(
				await issue({
					action: "decide",
					generation: 0,
					id: "search",
					mode: "native",
					note: "",
					verdict: "confirm",
				})
			).status(),
		).toBe(400);
	} finally {
		await other.close();
		server.close();
		fixture.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("direct input waits for the expected action, then resumes without a decision", async ({
	page,
}, info) => {
	const { server, url, fixture, directory } = await recordingFixture(
		info,
		undefined,
		true,
	);
	try {
		const now = new Date();
		await page.clock.install({ time: now });
		await page.clock.pauseAt(new Date(now.getTime() + 1000));
		await page.goto(url);
		const image = page.locator("#playwright-preview");
		const guide = page.locator("#guide");
		await expect(image).toBeVisible({ timeout: 15000 });
		await image.click({ position: { x: 50, y: 18 } });
		await page.keyboard.type("colourful");
		await expect(guide).toHaveAttribute("data-phase", "manual");
		await page.clock.resume();
		const check = () =>
			page.waitForResponse(
				(r) =>
					r.url().endsWith("/review") &&
					r.request().postDataJSON().settled === true,
				{ timeout: 5500 },
			);
		expect((await (await check()).json()).status).toBe("manual");
		expect((await (await check()).json()).status).toBe("manual");
		await page.keyboard.press("ControlOrMeta+a");
		await page.keyboard.type("colour");
		const hotspot = page.locator("#project-target");
		await expect(hotspot).toBeVisible();
		const track = page.locator("#guide-track");
		await expect(track).toBeVisible();
		await expect(track).toHaveCSS("pointer-events", "none");
		await expect(track.locator("line")).toHaveCSS("animation-name", "none");
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await expect(track.locator("line")).toHaveCSS(
			"animation-name",
			"guide-travel",
		);
		await page.emulateMedia({ reducedMotion: "reduce" });
		const original = await hotspot.boundingBox();
		assert(original);
		for (const [width, height] of [
			[320, 800],
			[768, 1024],
			[1920, 1080],
			[1440, 960],
		]) {
			await page.setViewportSize({ height, width });
			await expect
				.poll(async () => {
					const box = await guide.boundingBox();
					const target = await hotspot.boundingBox();
					if (!box || !target) return false;
					const scale = Math.min(width / 1440, height / 960);
					const gap = Math.max(
						box.x - target.x - target.width,
						target.x - box.x - box.width,
						box.y - target.y - target.height,
						target.y - box.y - box.height,
					);
					return (
						Math.abs(target.width - original.width * scale) < 1 &&
						box.x >= 8 &&
						box.y >= 8 &&
						box.x + box.width <= width - 8 &&
						box.y + box.height <= height - 8 &&
						gap >= 18 &&
						gap <= 121
					);
				})
				.toBe(true);
		}
		const point = await hotspot.boundingBox();
		assert(point);
		await page.mouse.move(
			point.x + point.width / 2,
			point.y + point.height / 2,
		);
		await page.mouse.down();
		await expect(guide).toHaveAttribute("data-phase", "manual");
		await page.mouse.up();
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(page.locator("#confirm")).toBeEnabled();
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 12000 },
		);
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await page.locator("#pause").click();
		await expect(track).toBeHidden();
		await expect(
			page.getByRole("button", { name: "Resume guide" }),
		).toBeVisible();
		await image.click({ position: { x: 50, y: 18 } });
		await page.keyboard.press("ControlOrMeta+a");
		await page.keyboard.type("midnight");
		await expect(page.locator("#pause")).toHaveText("Resume guide");
		await page.locator("#pause").click();
		await expect(page.locator("#native-feedback")).toHaveText(
			"Live result differs",
		);
		await expect(page.locator("#confirm")).toBeDisabled();
		await image.click({ position: { x: 50, y: 18 } });
		await page.keyboard.press("ControlOrMeta+a");
		await page.keyboard.type("colour");
		await expect(track).toBeVisible();
		await expect(page.locator("#confirm")).toBeEnabled();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
	} finally {
		server.close();
		fixture.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("take over during setup and hold input if the project build changes", async ({
	page,
}, info) => {
	const { server, url, fixture, directory, change } = await recordingFixture(
		info,
		undefined,
		true,
	);
	try {
		const start = new Date();
		await page.clock.install({ time: start });
		await page.clock.pauseAt(new Date(start.getTime() + 1000));
		await page.goto(url);
		const take = page.getByRole("button", {
			exact: true,
			name: "Take control",
		});
		await expect(take).toBeVisible({ timeout: 15000 });
		await expect(page.locator("#guide")).toHaveAttribute(
			"data-phase",
			"preparing",
		);
		await take.click();
		const surface = page.locator("#playwright-preview");
		await expect(surface).toBeFocused();
		await surface.click({ position: { x: 40, y: 16 } });
		await page.keyboard.type("colour");
		await page.getByRole("button", { name: "Hand back" }).click();
		await page.clock.resume();
		await expect(page.locator("#project-target")).toBeVisible();
		await page.locator("#options").click();
		await take.click();
		await expect(page.locator("#control")).toHaveText("Hand back");
		change("f".repeat(64));
		await page.keyboard.press("Tab");
		await expect(surface).toBeHidden();
		await expect(page.locator("#take-over")).toBeVisible();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
	} finally {
		server.close();
		fixture.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("finish a manual step on the same page across two controllers and reject stale input", async ({
	page,
	browser,
}, info) => {
	const { server, url, fixture, directory } = await recordingFixture(
		info,
		undefined,
		true,
	);
	const other = await browser.newPage({
		viewport: { height: 1024, width: 768 },
	});
	try {
		await page.goto(url);
		const target = page.locator("#project-target");
		await expect(target).toBeVisible({ timeout: 15000 });
		const box = await target.boundingBox();
		assert(box);
		const taking = page.waitForResponse(
			(r) =>
				r.url().endsWith("/review") &&
				r.request().postDataJSON().intent === "take",
		);
		await page.locator("#options").click();
		await page
			.getByRole("button", { exact: true, name: "Take control" })
			.click();
		const sent = await taking;
		const { view } = await sent.json();
		const { driver } = sent.request().postDataJSON();
		const token = await page
			.locator("meta[name=umpire-review-token]")
			.getAttribute("content");
		assert(token);
		const issue = (data: object) =>
			page.request.post(new URL("/review", url).href, {
				data,
				headers: { origin: new URL(url).origin, "x-umpire-review": token },
			});
		const input = {
			action: "project",
			driver,
			events: [{ key: "Escape", kind: "key" }],
			generation: 0,
			intent: "input",
			view,
		};
		for (const invalid of [
			{ ...input, driver: crypto.randomUUID() },
			{ ...input, events: [{ kind: "click", x: 0, y: -1 }] },
			{ ...input, events: [{ key: "Escape", kind: "key", selector: "body" }] },
			{ ...input, events: Array(33).fill(input.events[0]) },
			{ action: "project", generation: 0, intent: "release", view },
			{
				action: "decide",
				generation: 0,
				id: "description",
				mode: "native",
				note: "",
				verdict: "confirm",
				view,
			},
		])
			expect((await issue(invalid)).status()).toBe(400);
		await expect(page.locator("#playwright-preview")).toBeFocused();
		await page.keyboard.press("Shift+Escape");
		await expect(page.getByRole("button", { name: "Hand back" })).toBeFocused();
		const [click] = await Promise.all([
			page.waitForResponse(
				(response) =>
					response.url().endsWith("/review") &&
					response
						.request()
						.postDataJSON()
						.events?.some((event: { kind: string }) => event.kind === "up"),
			),
			page.mouse.click(box.x + box.width / 2, box.y + box.height / 2),
		]);
		expect((await click.json()).status).toBe("manual");
		await other.goto(url);
		await other.getByRole("button", { name: "Take control here" }).click();
		await expect(
			other.getByRole("button", { name: "Hand back" }),
		).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Take control here" }),
		).toBeVisible();
		expect((await issue(input)).status()).toBe(400);
		await other.getByRole("button", { name: "Hand back" }).click();
		for (const client of [other, page]) {
			await expect(client.locator("#prompt")).toHaveText(searchQuestion);
			await expect(client.locator("#confirm")).toBeEnabled();
			await expect(client.locator("#native-feedback")).toHaveText(
				"Playwright passed",
				{ timeout: 12000 },
			);
			await expect(client.locator("#progress")).toHaveText("0 of 4 reviewed");
		}
	} finally {
		await other.close();
		await page.close();
		await new Promise<void>((done) => server.close(() => done()));
		fixture.close();
		await rm(directory, { force: true, recursive: true });
	}
});

async function closeProofDialog(page: Page) {
	await expect(page.locator("#instruction kbd")).toHaveText("Escape");
	await expect(page.locator("#guide")).toHaveAttribute("data-phase", "action");
	await expect(page.locator("#live-status")).toBeHidden();
	await expect(page.locator("#umpire-preview")).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(
		page.frameLocator("#umpire-preview").getByRole("dialog"),
	).toBeHidden();
}

test("record a live finding, exercise its generated regression and compare two private reviews", async ({
	page,
}, info) => {
	test.setTimeout(75000);
	const names = ["Reviewer One", "Reviewer Two"].map((name) => ({
		name,
		token: crypto.randomUUID(),
	}));
	const { server, fixture, url, directory } = await recordingFixture(
		info,
		names,
	);
	try {
		await page.goto(url);
		const app = page.frameLocator("#umpire-preview");
		const search = app.getByRole("searchbox");
		const confirm = page.locator("#confirm");
		const people = page.locator("#people");
		const by = (name: string) =>
			page.getByRole("button", { exact: true, name });
		for (const [i, user] of names.entries()) {
			await page.locator("#access-code").fill(user.token);
			await page.locator("#access").click();
			await expect(search).toHaveValue("");
			await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
			if (i === 0) {
				await page.locator("#record").click();
				await expect(page.locator("#consent")).toBeVisible();
				await page.locator("#allow").click();
				await expect(page.locator("#record")).toHaveAttribute(
					"aria-pressed",
					"true",
				);
			}
			await search.pressSequentially("colour", { delay: 95 });
			await expect(confirm).toBeEnabled();
			if (i === 0) {
				await page.waitForTimeout(9200);
				await page.locator("#flag").click();
				await expect(page.locator("#picking")).toBeVisible();
				await search.click();
				await page
					.locator("#description")
					.fill("Test a different expected search value");
				await page.locator("#save-flag").click();
				await expect(page.locator("#finding")).toBeHidden();
				await expect(confirm).toBeEnabled();
				await page.locator("#history").click();
				await expect(page.locator("#film-scene iframe")).toBeAttached();
				await expect(page.locator("#idle")).toContainText("quiet");
				const timeline = page.locator("#chapters ol").first();
				await expect(
					timeline.getByRole("button", { exact: true, name: "Start" }),
				).toHaveAccessibleDescription("0:00");
				await expect(
					timeline.getByRole("button", { exact: true, name: "End" }),
				).toHaveAccessibleDescription(/^\d+:\d\d$/);
				await page.locator("#compress").uncheck();
				await page.locator("#play-clip").click();
				await expect(page.locator("#play-clip")).toHaveAccessibleName("Pause");
				const finding = timeline.locator("[data-kind=flag]");
				await expect(finding).toHaveAccessibleDescription(/^\d+:\d\d$/);
				await expect(finding).not.toContainText(/\d+:\d\d/);
				await finding.click();
				await expect(finding).toHaveAttribute("aria-current", "true");
				await expect(page.locator("#pin-box")).toBeVisible();
				await by("Create regression test").click();
				const editor = page.getByRole("dialog", {
					name: "Playwright regression test",
				});
				await editor.getByLabel("Expected result").fill("different");
				await editor.getByText("Generate and run").click();
				await expect(editor.getByRole("status").first()).toContainText(
					"Reproduced",
					{ timeout: 20000 },
				);
				await expect(editor.getByLabel(/Playwright test/)).toHaveValue(
					/toHaveValue/,
				);
				await editor.getByText("Close", { exact: true }).click();
				await page.locator("#close-history").click();
			}
			await confirm.click();
			await expect(page.locator("#instruction")).toHaveText(
				"Open Prepare the colour proof.",
			);
			await expect(page.locator("#live-status")).toBeHidden();
			await app.getByTestId("proof").click();
			await confirm.click();
			await closeProofDialog(page);
			await confirm.click();
			await confirm.click();
			await page.locator("#approve").click();
			await expect(page.locator("#title")).toHaveText("Your approval saved");
			await people.click();
			await expect(
				page.getByText(/Other decisions|approvals required/).first(),
			).toBeVisible();
			if (i === 0) await page.getByLabel(/Share completed recordings/).check();
			await by("Submit for comparison").click();
			await expect(by("Submit for comparison")).toBeHidden();
			await people.click();
			if (i === 0) {
				await expect(page.getByText(/1 of 2 approvals/)).toBeVisible();
				await by("Switch reviewer").click();
			} else {
				await expect(
					page.getByText(/2 of 2 approvals · Approved/),
				).toBeVisible();
				await page.getByRole("button", { name: /Watch Reviewer One/ }).click();
				await expect(page.locator("#film-scene iframe")).toBeAttached();
				await expect(page.locator("#delete-clip")).toBeHidden();
			}
		}
	} finally {
		server.close();
		fixture.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("one integrated review pairs saved decisions with real background checks and holds build drift", async ({
	page,
}, info) => {
	const head = "c".repeat(64);
	const { server, fixture, url, directory, change, guide } =
		await recordingFixture(info);
	try {
		await page.goto(url);
		const app = page.frameLocator("#umpire-preview");
		const search = app.getByRole("searchbox");
		const approve = page.locator("#approve");
		const confirm = page.locator("#confirm");
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 10000 },
		);
		await expect(approve).toBeHidden();
		await expect(search).toHaveValue("");
		await search.fill("colour");
		await confirm.click();
		await expect(page.locator("#instruction")).toHaveText(
			"Open Prepare the colour proof.",
		);
		await expect(page.locator("#live-status")).toBeHidden();
		await app.getByTestId("proof").click();
		await confirm.click();
		await closeProofDialog(page);
		await confirm.click();
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await confirm.click();
		await expect(approve).toBeEnabled();
		await page.locator("#watch").click();
		await page.locator("#try").click();
		await expect(approve).toBeVisible();
		await page.reload();
		await expect(approve).toBeVisible();
		await expect(page.locator("#progress")).toHaveText("4 of 4 reviewed");
		await expect(page.locator("#guide")).toHaveCSS("--progress", "100%");
		change("d".repeat(64));
		await approve.click();
		await expect(page.locator("#rerun")).toBeVisible();
		await expect(approve).toBeHidden();
		change(head);
		await page.locator("#rerun").click();
		await expect(approve).toBeEnabled({ timeout: 10000 });
		await approve.click();
		await expect(page.locator("#title")).toHaveText("Review approved");
		await page.locator("#draft").click();
		await expect(page.locator("#output")).toHaveValue(
			/^Approve · .*Playwright passed/s,
		);
		await page.reload();
		await expect(page.locator("#title")).toHaveText("Review approved");
		await expect(approve).toBeHidden();
		const file = join(directory, `${guide.guideId}.json`);
		const saved = JSON.parse(await readFile(file, "utf8"));
		saved.decisions[0].observedAt = new Date(
			Date.now() - 8 * 86400000,
		).toISOString();
		await writeFile(file, JSON.stringify(saved));
		await page.reload();
		await expect(page.locator("#instruction")).toHaveText("Search for colour.");
		await expect(page.locator("#live-status")).toBeHidden();
		await expect(approve).toBeHidden();
		await search.fill("colour");
		await confirm.click();
		await expect(approve).toBeVisible();
		await page.reload();
		await expect(approve).toBeVisible();
		expect(page.context().pages()).toHaveLength(1);
	} finally {
		server.close();
		fixture.close();
		await rm(directory, { force: true, recursive: true });
	}
});

test("native guidance waits for a new document before checking the result", async ({
	page,
}, info) => {
	const origin = "https://studio.invalid";
	const head = "c".repeat(64);
	const step = { ...dashboardSteps("proof")[1], route: "/proof" };
	const guide = await plan(info, origin, head, "Print Studio", [step]);
	const directory = await createCanonicalTempRoot("umpire-guide-route-");
	const { server, url } = await serveGuide(
		guide,
		{ attempts: [], directory, native: true },
		await readFile(join(cli, "../verify.html"), "utf8"),
	);
	try {
		await page.route(`${origin}/**`, async (route) => {
			const path = new URL(route.request().url()).pathname;
			if (path === "/bridge.js")
				return route.fulfill({
					contentType: "text/javascript",
					path: join(cli, "../verify-preview.js"),
				});
			const html =
				path === "/"
					? `<a href="/proof" data-testid="proof">${proof}</a>`
					: `<p data-testid="${drawerTarget.name}">${description}</p>`;
			if (path === "/proof" && route.request().isNavigationRequest())
				await new Promise((resolve) => setTimeout(resolve, 2000));
			await route.fulfill({
				body: `${html}<script type="module">import {enableNativePreview} from "/bridge.js";enableNativePreview({reviewOrigin:"${new URL(url).origin}",build:"${head}"});</script>`,
				contentType: "text/html",
				headers: { "X-Umpire-Build": head },
			});
		});
		await page.goto(url);
		await expect(page.locator("#instruction")).toBeVisible();
		await expect(page.locator("#live-status")).toBeHidden();
		await page.frameLocator("#umpire-preview").getByRole("link").click();
		await expect(page.locator("#prompt")).toHaveText(detailQuestion);
		await expect(page.locator("#confirm")).toBeEnabled();
		await expect(page.locator("#list")).toContainText("Pending");
	} finally {
		server.close();
		await rm(directory, { force: true, recursive: true });
	}
});

async function liveJourney(nativePage?: Page) {
	const origin = "https://studio.invalid";
	const steps = dashboardSteps("proof");
	const body = `<!doctype html>
<input type="search" aria-label="${searchTarget.name}" style="position:fixed;right:24px;bottom:24px">
<button data-testid="proof" onclick="document.querySelector('dialog').showModal()">${proof}</button>
<dialog onclose="document.querySelector('input').value=''"><p data-testid="${drawerTarget.name}">${description}</p></dialog>`;
	const head = createHash("sha256").update(body).digest("hex");
	const guide = await plan(test.info(), origin, head, "Print Studio", steps);
	const directory = await createCanonicalTempRoot("umpire-guide-live-");
	const {
		server,
		page: launched,
		url,
	} = await serveGuide(
		guide,
		{
			attempts: [],
			directory,
			live: nativePage
				? undefined
				: { build: head, headless: true, origin, root: process.cwd() },
			native: !!nativePage,
		},
		await readFile(join(cli, "../verify.html"), "utf8"),
	);
	const page = nativePage ?? launched;
	try {
		assert(page);
		let build = head;
		let integration = "";
		if (nativePage) {
			assert.equal(launched, undefined);
			await page.route(`${origin}/bridge.js`, (route) =>
				route.fulfill({
					contentType: "text/javascript",
					path: join(cli, "../verify-preview.js"),
				}),
			);
			integration = `<script type="module">import {enableNativePreview} from "/bridge.js";
				const input=document.querySelector("input");
				if(!sessionStorage.getItem("mounted")){
					input.hidden=true;
					sessionStorage.setItem("mounted","true");
				}
				enableNativePreview({reviewOrigin:"${new URL(url).origin}",build:"${head}",locate(){
					requestAnimationFrame(()=>input.hidden=false);
					return [input];
				}});</script>`;
		}
		const viewport = { height: 740, width: 320 };
		await page.setViewportSize(viewport);
		let blocked = false;
		await page.route(`${origin}/`, (route) =>
			route.fulfill({
				body: body + integration,
				contentType: "text/html",
				headers: blocked
					? { "X-Frame-Options": "DENY", "X-Umpire-Build": head }
					: { "X-Umpire-Build": build },
			}),
		);
		await page.goto(url);
		const frame = page.locator("#umpire-preview");
		const app = frame.contentFrame();
		const search = app.getByRole("searchbox");
		const task = app.getByTestId("proof");
		const instruction = page.locator("#instruction");
		const status = page.locator("#live-status");
		const result = page.locator("#result");
		const confirm = page.locator("#confirm");
		async function action(index: number) {
			await expect(instruction).toBeVisible();
			await expect(instruction).toHaveText(steps[index].instruction);
			await expect(status).toBeHidden();
			await expect(result).toBeHidden();
			await expect(confirm).toBeHidden();
		}
		await action(0);
		await expect(frame).toHaveJSProperty("contentDocument", null);
		expect(await frame.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
		expect(await search.evaluate(() => document.referrer)).toBe("");
		const before = await search.boundingBox();
		await page.locator("#pause").click();
		await expect(page.locator("#pause")).toHaveText("Resume guide");
		expect(await search.boundingBox()).toEqual(before);
		await page.locator("#pause").click();
		await action(0);
		await search.fill("col");
		await action(0);
		await page.locator("#options").click();
		await result.click();
		await action(0);
		await expect(search).toHaveValue("col");
		await search.fill("colour");
		await expect(confirm).toBeEnabled();
		await page.locator("#options").click();
		await result.click();
		await expect(confirm).toBeEnabled();
		await expect(confirm).toBeVisible();
		if (nativePage) {
			await search.fill("col");
			await page.locator("#options").click();
			await result.click();
			await action(0);
			await expect(search).toHaveValue("col");
			await search.fill("colour");
			await expect(confirm).toBeEnabled();
			await search.evaluate(() => location.reload());
			await expect(search).toHaveValue("");
			await expect(confirm).toBeDisabled();
			await action(0);
			await page.route(
				`${origin}/`,
				async (route) => {
					await search.evaluate(async (el) => {
						el.style.bottom = "32px";
						await new Promise((resolve) =>
							requestAnimationFrame(() => requestAnimationFrame(resolve)),
						);
						el.style.bottom = "24px";
					});
					await route.fallback();
				},
				{ times: 1 },
			);
			await search.fill("colour");
			await expect(confirm).toBeEnabled();
			build = "c".repeat(64);
			await confirm.click();
			await expect(page.locator("#live-status")).toContainText(
				"X-Umpire-Build",
			);
			await expect(confirm).toBeDisabled();
			build = head;
			await result.click();
		}
		await confirm.click();
		await action(1);
		await task.click();
		await expect(confirm).toBeEnabled();
		await confirm.click();
		await action(2);
		await expect(instruction.locator("kbd")).toHaveText("Escape");
		await page.keyboard.press("Escape");
		await expect(task).toBeFocused();
		await expect(search).toHaveValue("");
		await expect(confirm).toBeEnabled();
		await expect(page.locator("#prompt")).toHaveText(focusQuestion);
		await confirm.click();
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(confirm).toBeDisabled();
		if (nativePage) {
			await result.click();
			await action(1);
			await task.click();
			await action(2);
			await page.keyboard.press("Escape");
			await expect(page.locator("#prompt")).toHaveText(searchQuestion);
			await expect(confirm).toBeDisabled();
		}
		expect(await search.boundingBox()).toEqual(before);
		await search.click({ trial: true });
		await page.locator("#feedback summary").click();
		await page.locator("#note").fill("Search cleared on Escape.");
		await page.locator("#reject").click();
		await expect(page.locator("#list")).toContainText("Rejected");
		await page.locator("#draft").click();
		await expect(page.locator("#output")).toHaveValue(
			nativePage
				? /^Request changes.*pilot\/close\/search[^\n]*native unverified → reject · Search cleared on Escape/s
				: /^Request changes.*pilot\/close\/search[^\n]*live mismatch → reject · Search cleared on Escape/s,
		);
		await page.locator("#back").click();
		blocked = true;
		await page.locator("#restart").click();
		await expect(page.locator("#live-status")).toContainText(
			"framing permission",
		);
		await expect(confirm).toBeDisabled();
		await page.locator("#watch").click();
		await expect(frame).toBeHidden();
		await expect(page.locator("#try")).toBeVisible();
		expect(page.context().pages()).toHaveLength(1);
	} finally {
		await launched?.context().close();
		server.close();
		await rm(directory, { force: true, recursive: true });
	}
}

async function expectSpotlight(
	page: Page,
	box: Awaited<ReturnType<Locator["boundingBox"]>>,
	width: number,
	height: number,
) {
	await expect(page.locator(".replay-highlight")).toBeVisible();
	const screen = await page.locator(".replay-screen").boundingBox();
	const mark = await page.locator(".replay-highlight").boundingBox();
	if (!box || !screen || !mark) throw new Error("Missing highlighted region.");
	expect((mark.x - screen.x) / screen.width).toBeCloseTo(box.x / width);
	expect((mark.y - screen.y) / screen.height).toBeCloseTo(box.y / height);
	expect(mark.width / screen.width).toBeCloseTo(box.width / width);
	expect(mark.height / screen.height).toBeCloseTo(box.height / height);
}

test("rrweb shows typing and the dialog on the same timeline as recorded frames", async ({
	page,
}, info) => {
	const origin = "https://proof.invalid";
	const source = `<!doctype html><style>body{margin:0;--ink:#111} dialog {min-width:200px}
	button::before{content:"";border:solid var(--ink);border-width:0 2px 2px 0}</style>
		<input type="search" aria-label="${searchTarget.name}">
		<button data-testid="task" onclick="document.querySelector('dialog').showModal()">${proof}</button>
		<dialog><p data-testid="task-description">${description}</p></dialog>
		<div data-umpire-private>Hidden proof</div><img src="/external.png" alt="">`;
	let requests = 0;
	await page.route(`${origin}/**`, (route) => {
		requests++;
		return route.request().resourceType() === "document"
			? route.fulfill({ body: source, contentType: "text/html" })
			: route.abort();
	});
	await page.goto(origin);
	const guide = await plan(
		info,
		origin,
		"b".repeat(40),
		"Print Studio",
		dashboardSteps("task"),
	);
	const task = page.getByTestId("task");
	const search = page.getByRole("searchbox");
	const body = page.getByTestId("task-description");
	const file = await recordWebJourney(
		{ guide, journeyId: "pilot", page, rrweb: true, testInfo: info },
		async ({ observe }: Recorder) => {
			await search.fill("col");
			await search.pressSequentially("our", { delay: 50 });
			await observe("match", task, () => expect(task).toBeVisible());
			await task.click();
			await observe("description", body, () =>
				expect(body).toHaveText(description),
			);
			await page.keyboard.press("Escape");
			await observe("focus", task, () => expect(task).toBeFocused());
			await observe("search", search, () =>
				expect(search).toHaveValue("colour"),
			);
		},
	);
	const data = JSON.parse(await readFile(file, "utf8"));
	const partial = data.rrweb.find(
		(e: { data: { text?: string } }) => e.data.text === "col",
	);
	const captured = requests;
	await review(page, info, async () => {
		const detailed = page.getByRole("button", {
			exact: true,
			name: "Sessions",
		});
		const frames = page.getByRole("button", { exact: true, name: "Frames" });
		const iframe = page.locator(".replay-scene iframe");
		const scene = iframe.contentFrame();
		await expect(iframe).toHaveAttribute("sandbox", "allow-same-origin");
		await expect(scene.locator("body")).not.toContainText("Hidden proof");
		expect(
			await scene
				.locator("button")
				.evaluate(
					(node) => getComputedStyle(node, "::before").borderBottomWidth,
				),
		).toBe("2px");
		await expect(scene.locator("input")).toHaveValue("colour");
		const slider = page.getByRole("slider", { name: "Replay position" });
		await slider.evaluate((node, t) => {
			(node as HTMLInputElement).valueAsNumber = t;
			node.dispatchEvent(new Event("input"));
		}, partial.timestamp);
		await expect(scene.locator("input")).toHaveValue("col");
		await expect(page.locator("#confirm")).toBeDisabled();
		await frames.click();
		await expect(page.locator(".replay-gap")).toBeVisible();
		await expect(slider).toHaveValue(String(partial.timestamp));
		await detailed.click();
		await expect(scene.locator("input")).toHaveValue("col");
		await page.locator("#list button").nth(1).click();
		await expect(scene.locator("dialog")).toBeVisible();
		await page.getByRole("button", { name: "Next frame" }).click();
		await expect(scene.locator("dialog")).toBeHidden();
		await page.getByRole("button", { name: "Previous frame" }).click();
		await expect(scene.locator("dialog")).toBeVisible();
		for (const width of [1245, 320]) {
			await page.setViewportSize({ height: 989, width });
			const stage = page.locator(".replay-stage");
			const before = await stage.boundingBox();
			await frames.click();
			await expect(page.locator(".replay-picture")).toBeVisible();
			expect((await stage.boundingBox())?.height).toBe(before?.height);
			await detailed.click();
			await expect(scene.locator("dialog")).toBeVisible();
			expect(
				await page.evaluate(() => {
					const root = document.documentElement;
					return root.scrollWidth - root.offsetWidth;
				}),
			).toBe(0);
		}
		expect(requests).toBe(captured);
		await page.locator("#confirm").click();
		await page.locator("#draft").click();
		await expect(page.locator("#output")).toHaveValue(
			/^Incomplete · .*replay pass/s,
		);
	});
});

for (const width of [1440, 320]) {
	test(`Print Studio reviews focus separately from a cleared search at ${width}px`, async ({
		page,
	}, info) => {
		const preview = process.env.UMPIRE_PREVIEW_URL;
		if (!preview) throw new Error("The dashboard fixture did not start.");
		const height = width === 320 ? 740 : 960;
		await page.setViewportSize({ height, width });
		await page.emulateMedia({
			colorScheme: width === 320 ? "dark" : "light",
			reducedMotion: "reduce",
		});
		await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
		await page.goto(preview);
		await expect(
			page.getByRole("heading", { name: "Print Studio" }),
		).toBeVisible();
		const search = page.getByRole("searchbox", { name: searchTarget.name });
		const task = page
			.getByRole("region", { exact: true, name: "Ready" })
			.getByRole("button", { name: /Prepare the colour proof/ });
		const taskId = await task.getAttribute("data-testid");
		if (!taskId) throw new Error("Proof task has no stable test target.");
		await expect(page.getByTestId(taskId)).toHaveCount(1);
		const guide = await plan(
			info,
			new URL(preview).origin,
			"b".repeat(40),
			"Print Studio",
			dashboardSteps(taskId),
		);
		const drawer = page.getByTestId(drawerTarget.name);
		await assert.rejects(
			recordWebJourney(
				{ guide, journeyId: "pilot", page, testInfo: info },
				async ({ observe }: Recorder) => {
					await search.fill("colour");
					await observe("match", task, () => expect(task).toContainText(proof));
					await task.click();
					await expect(page.getByRole("dialog", { name: proof })).toBeVisible();
					await observe("description", drawer, () =>
						expect(drawer).toHaveText(description),
					);
					await page.keyboard.press("Escape");
					await expect(search).toHaveValue("colour");
					await search.evaluate((el: HTMLInputElement) => {
						el.value = "";
					});
					await observe("focus", task, () => expect(task).toBeFocused());
					await observe("search", search, async () =>
						assert.equal(
							await search.inputValue(),
							"colour",
							"Search was cleared",
						),
					);
				},
			),
			/Search was cleared/,
		);
		const focusBox = await task.boundingBox();
		const searchBox = await search.boundingBox();
		await page.screenshot({ path: info.outputPath(`clean-${width}.png`) });
		await review(page, info, async () => {
			const confirm = page.locator("#confirm");
			const prompt = page.locator("#prompt");
			const play = page.locator(".replay-controls .primary-action");
			await expect(page.locator("#recorded-action")).toHaveText(
				"Search for colour.",
			);
			await page.evaluate(() => document.fonts.ready);
			await play.scrollIntoViewIfNeeded();
			const start = await play.boundingBox();
			await play.click();
			await expect(prompt).toHaveText(searchQuestion);
			await expect(page.locator("#recorded-action")).toHaveText(
				"Press Escape to close the task.",
			);
			await expect(play).toHaveAccessibleName("Play");
			expect(await play.boundingBox()).toEqual(start);
			await page.locator("#list button").first().click();
			for (const question of [matchQuestion, detailQuestion]) {
				await expect(prompt).toHaveText(question);
				await confirm.click();
			}
			await expect(prompt).toHaveText(focusQuestion);
			await expectSpotlight(page, focusBox, width, height);
			await expect(confirm).toBeEnabled();
			await confirm.press("Enter");
			await expect(prompt).toHaveText(searchQuestion);
			const note = "The search field is empty after Escape.";
			await page.locator("#feedback summary").click();
			await page.locator("#note").fill(note);
			await page.reload();
			await expect(prompt).toHaveText(searchQuestion);
			await expect(page.locator("#note")).toHaveValue(note);
			await expect(page.locator(".replay-result")).toContainText("Failed");
			await expect(confirm).toBeDisabled();
			await expectSpotlight(page, searchBox, width, height);
			expect(
				await page.evaluate(() => {
					const root = document.documentElement;
					return root.scrollWidth - root.offsetWidth;
				}),
			).toBe(0);
			await page.screenshot({
				fullPage: true,
				path: info.outputPath(`review-${width}.png`),
			});
			await page.locator("#reject").click();
			await expect(
				page.locator("#list").getByRole("button", { name: searchQuestion }),
			).toContainText(/reject/i);
			await expect(
				page.locator("#list").getByRole("button", { name: focusQuestion }),
			).toContainText(/confirm/i);
			await page.locator("#draft").click();
			const output = page.getByRole("dialog").locator("#output");
			await expect(output).toHaveValue(
				/The search field is empty after Escape/,
			);
			const text = await output.inputValue();
			expect(text).not.toContain("data:image");
			await page.evaluate(() => {
				let copy = "";
				Object.defineProperty(navigator, "clipboard", {
					value: {
						readText: async () => copy,
						writeText: async (value: string) => {
							copy = value;
						},
					},
				});
			});
			await page.locator("#copy").click();
			await expect
				.poll(() => page.evaluate(() => navigator.clipboard.readText()))
				.toBe(text);
			const feedback = info.outputPath("review.txt");
			const file = info.outputPath("guide.json");
			const command = (...args: string[]) =>
				JSON.parse(
					execFileSync(
						"bun",
						[cli, "verify", ...args, "--feedback", feedback],
						{ encoding: "utf8" },
					),
				);
			if (width === 320) {
				await page.locator("#format").selectOption("markdown");
				await expect(output).toHaveValue(/^## Request changes/);
			}
			await writeFile(feedback, await output.inputValue());
			const preview = command("import", "--guide", file);
			expect(preview.verified).toBe(false);
			expect(
				preview.decisions.map((d: { verdict: string }) => d.verdict),
			).toEqual(["confirm", "confirm", "confirm", "reject"]);
			const prior = info.outputPath("prior.json");
			await writeFile(prior, JSON.stringify(guide));
			await plan(
				info,
				guide.preview.origin,
				"c".repeat(40),
				"Print Studio",
				dashboardSteps(taskId),
			);
			const recheck = command(
				"recheck",
				"--guide",
				file,
				"--previous",
				prior,
				"--affected",
				"pilot",
			);
			expect(recheck.start).toBe("search");
			expect(recheck.status).toBe("pending");
			await writeFile(file, JSON.stringify(guide));
		});
	});
}

const siteStyle = `<!doctype html><meta charset="utf-8"><title>Light studies</title><style>
body{margin:0;color:#173b3e;background:#f9f5ea;font:18px system-ui}
main{width:720px;margin:12vh auto}
h1{font:64px Georgia;margin:.4em 0}
a{color:inherit;text-underline-offset:.35em}
section{position:relative;overflow:hidden;height:260px;background:#f9c387;border-radius:20px;margin:32px 0}
section:before{content:"";position:absolute;left:45%;top:30px;width:86px;height:86px;background:#fff2c0;border-radius:50%}
figure{margin:0;position:absolute;bottom:-180px;left:-15%;width:95%;height:360px;background:#559186;border-radius:50%}
#dunes{left:16%;bottom:-230px;background:#16454a}
nav{display:flex;justify-content:space-between}
button{background:transparent;color:inherit;width:160px;padding:16px;border:2px solid currentColor;border-radius:40px;font:inherit}
button:is(:hover,:focus-visible){background:#16454a;color:white}
</style><main><p>PRINT STUDIO &nbsp; / &nbsp; FIELD NOTES</p>`;
const home = `${siteStyle}<h1>Light studies</h1><a href="/ridge">Open the ridge study</a></main>`;
const scene = `${siteStyle}<h1>Ridge at dusk</h1><section role="img" aria-label="Ridge layers"><figure id="hills"></figure><figure id="dunes"></figure></section>
<nav><button>Day</button><button>Reset</button><button>Night</button></nav></main>
<script>
document.addEventListener('pointermove',event=>{
  const dx=matchMedia('(prefers-reduced-motion: reduce)').matches?0:event.clientX-innerWidth/2;
  document.querySelector('#hills').style.transform='translateX('+dx/20+'px)';
  document.querySelector('#dunes').style.transform='translateX('+dx/10+'px)';
});
</script>`;

test("a private replay follows a second document and a real pointer sweep", async ({
	page,
}, info) => {
	const origin = "https://study.invalid";
	const head = createHash("sha256").update(home).update(scene).digest("hex");
	let requests = 0;
	await page.route(`${origin}/**`, async (route) => {
		requests++;
		await route.fulfill({
			body: new URL(route.request().url()).pathname === "/" ? home : scene,
			contentType: "text/html",
			headers: { "X-Umpire-Build": head },
		});
	});
	const link = { by: "role", name: "Open the ridge study", role: "link" };
	const result = { by: "role", name: "Ridge at dusk", role: "heading" };
	const layers = { by: "role", name: "Ridge layers", role: "img" };
	const sweep = ["Day", "Night", "Reset"];
	const steps = [
		{
			action: { kind: "observe" },
			automated: "browser",
			id: "visit",
			instruction: "Find the ridge study.",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "start",
					question: "Can you find the ridge study?",
					target: link,
				},
			],
			recovery: "Return to Light studies.",
		},
		{
			action: { kind: "click", target: link },
			automated: "browser",
			id: "open",
			instruction: "Open the ridge study.",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "arrival",
					question: "Did Ridge at dusk open?",
					target: result,
				},
			],
			recovery: "Go back to Light studies.",
			route: "/ridge",
		},
		...sweep.map((name) => {
			const target = { by: "role", name, role: "button" };
			return {
				action: { kind: "hover", target },
				automated: "browser",
				id: `hover-${name}`,
				instruction: `Move the pointer to ${name}.`,
				observations: [
					{
						check: "hovered",
						human: "review",
						id: `button-${name}`,
						question: `Is ${name} highlighted?`,
						target,
					},
					{
						check: "visible",
						human: "review",
						id: name,
						question:
							name === "Reset"
								? "Have both layers returned to center?"
								: `Does the foreground move farther toward ${name}?`,
						target: layers,
					},
				],
				recovery: "Return to the center.",
				route: "/ridge",
			};
		}),
	];
	const guide = await plan(info, origin, head, "Light studies", steps);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(origin);
	const study = page.getByRole("link", { name: link.name });
	const heading = page.getByRole("heading", { name: result.name });
	const sceneImage = page.getByRole("img", { name: layers.name });
	await recordWebJourney(
		{ guide, journeyId: "pilot", page, testInfo: info },
		async ({ move, observe }: Recorder) => {
			await observe("start", study, () => expect(study).toBeVisible());
			await study.click();
			await expect(page).toHaveURL(`${origin}/ridge`);
			await observe("arrival", heading, () => expect(heading).toBeVisible());
			for (const name of sweep) {
				const target = page.getByRole("button", { name });
				await move(target, { duration: 400 });
				await observe(`button-${name}`, target, async () => {
					await expect(target).toHaveCSS("background-color", "rgb(22, 69, 74)");
				});
				await observe(name, sceneImage, async () => {
					const dx = name === "Day" ? -280 : name === "Night" ? 280 : 0;
					expect(
						await page
							.locator("figure")
							.evaluateAll((nodes) =>
								nodes.map(
									(el) => new DOMMatrix(getComputedStyle(el).transform).m41,
								),
							),
					).toEqual([dx / 20, dx / 10]);
				});
			}
		},
	);
	const documents = requests;
	await review(page, info, async () => {
		await page.getByRole("button", { exact: true, name: "Play" }).click();
		await expect(page.locator("#prompt")).toHaveText(
			"Have both layers returned to center?",
		);
		await expect(page.locator(".replay-cursor")).toBeVisible();
		await expect(page.locator("#confirm")).toBeEnabled();
		await page.screenshot({ path: info.outputPath("review-sweep.png") });
		expect(requests).toBe(documents);
	});
});
