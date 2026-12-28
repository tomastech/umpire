import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { expect, test } from "@playwright/test";
import { searchQuestion, searchTarget } from "./print-studio.ts";

function preview(directory: string, project = false) {
	const child = spawn("bun", ["tests/e2e/preview-verification.mjs"], {
		env: {
			...process.env,
			UMPIRE_E2E_ATTEMPTS: undefined,
			UMPIRE_STUDIO_DIR: directory,
			UMPIRE_STUDIO_PROJECT: project ? "1" : undefined,
		},
		stdio: ["ignore", "pipe", "inherit"],
	});
	const done = once(child, "exit");
	const lines = createInterface({ input: child.stdout });
	return { child, done, lines };
}

test("Inspect regression task replays the original failure and verifies the exported test against a separate fix", async ({
	page,
}, info) => {
	test.setTimeout(95_000);
	const { child, done, lines } = preview(info.outputPath("private"), true);
	const by = (name: string) => page.getByRole("button", { exact: true, name });
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value) throw new Error("Print Studio did not start.");
		const { url, build, fixed } = JSON.parse(value);
		await page.goto(url);
		const app = page.frameLocator("#umpire-preview");
		const search = app.getByRole("searchbox", { name: searchTarget.name });
		await expect(by("Inspect")).toBeEnabled({ timeout: 15000 });
		await search.click();
		await search.pressSequentially("colour", { delay: 65 });
		await by("Confirm").click();
		await expect(page.locator("#instruction")).toContainText("Open Prepare");
		await expect(page.locator("#live-status")).toBeHidden();
		await app.getByTestId("task-#1").click();
		await by("Confirm").click();
		await expect(page.locator("#instruction kbd")).toHaveText("Escape");
		await expect(page.locator("#live-status")).toBeHidden();
		await page.keyboard.press("Escape");
		await by("Confirm").click();
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(search).toHaveValue("");
		await expect(page.locator("#recovery")).toContainText("Choose Inspect");
		await by("Inspect").click();
		await by(`Pin ${searchTarget.name}`).click();
		await page
			.locator("#finding-note")
			.fill("Escape cleared the search filter");
		await page
			.locator("#finding-steps")
			.fill("Keep this note as prose. No executable actions here.");
		await by("Create regression task").click();
		await page.getByRole("button", { name: /^Open task U-/ }).click();
		const panel = page.getByRole("region", { name: "Playwright regression" });
		await expect(panel).toContainText(build.slice(0, 10));
		await expect(panel).toContainText("Value equals “colour”");
		await expect(by("Verify fix")).toHaveCount(0);
		await by("Reproduce & generate test").click();
		await expect(panel).toContainText("Reproduced", { timeout: 30000 });
		await page.reload();
		await by("Replay original").click();
		const player = page.locator("#stored-replay");
		await expect(player.locator(".replay-result")).toContainText(
			"Frame 1 of 3",
		);
		await by("Next frame").click();
		await by("Next frame").click();
		await expect(player.locator(".replay-result")).toContainText("Failed");
		await page.keyboard.press("Escape");
		await panel.getByText("Playwright test", { exact: true }).click();
		const spec = await panel.locator("pre").textContent();
		expect(spec).toContain('toHaveValue("colour")');
		expect(spec).not.toContain("Keep this note");
		const [download] = await Promise.all([
			page.waitForEvent("download"),
			by("Download .spec.mjs").click(),
		]);
		expect(await readFile(await download.path(), "utf8")).toEqual(spec);
		await by("Verify fix").click();
		await expect(panel).toContainText("Fix verified", { timeout: 30000 });
		await expect(panel).toContainText(fixed.build.slice(0, 10));
		await page.reload();
		await expect(panel).toContainText("Fix verified");
		await expect(by("Replay original")).toBeVisible();
		await by("Replay fix").click();
		await by("Next frame").click();
		await by("Next frame").click();
		await expect(player.locator(".replay-result")).toContainText("Passed");
		await page.keyboard.press("Escape");
		await page.setViewportSize({ height: 800, width: 320 });
		await expect(panel).toBeVisible();
		expect(
			await panel.evaluate((el) => el.scrollWidth - el.clientWidth),
		).toBeLessThanOrEqual(1);
	} finally {
		lines.close();
		child.kill("SIGTERM");
		await done;
	}
});

test("Inspect captures a native frame, lets the reviewer move a pin and keeps the app interactive", async ({
	page,
}, info) => {
	test.setTimeout(80000);
	const { child, done, lines } = preview(info.outputPath("private"), true);
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value) throw new Error("Print Studio project did not start.");
		const { url } = JSON.parse(value);
		const by = (name: string) =>
			page.getByRole("button", { exact: true, name });
		await page.goto(url);
		const app = page.frameLocator("#umpire-preview");
		const search = app.getByRole("searchbox", { name: searchTarget.name });
		await expect(search).toBeVisible({ timeout: 15000 });
		await by("Inspect").click();
		await by(`Pin ${searchTarget.name}`).press("Enter");
		const note = page.locator("#finding-note");
		await note.fill("Unexpected filter state");
		await by("Move pin").click();
		await page.locator("#inspect-zones").click({ position: { x: 5, y: 5 } });
		await expect(note).toHaveValue("Unexpected filter state");
		await expect(page.locator("#inspect-target")).toContainText("Point");
		await by("Create regression task").click();
		await expect(
			page.getByRole("button", { name: /^Open task U-/ }),
		).toBeVisible();
		await by("Close").click();
		await expect(search).toHaveValue("");
		await search.fill("colour");
		await expect(by("Confirm")).toBeEnabled();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
	} finally {
		lines.close();
		child.kill("SIGTERM");
		await done;
	}
});
test("Inspect saves the selected project frame and opens a local regression task without changing the verdict", async ({
	page,
}, info) => {
	test.setTimeout(80000);
	const { child, done, lines } = preview(info.outputPath("private"), true);
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value) throw new Error("Print Studio project did not start.");
		const { dashboard, fixed } = JSON.parse(value);
		const by = (name: string) =>
			page.getByRole("button", { exact: true, name });
		await page.goto(fixed.origin);
		const input = await page
			.getByRole("searchbox", { name: searchTarget.name })
			.boundingBox();
		if (!input) throw new Error("No board filter");
		await page.goto(new URL("/#library", dashboard).href);
		await by("Pre-release").click();
		await by("Run 1 guide").click();
		await by("Verify fix in Live preview").click({ timeout: 25000 });
		const confirm = by("Confirm");
		await expect(confirm).toBeEnabled({ timeout: 15000 });
		const inspect = by("Inspect"),
			pin = by(`Pin ${searchTarget.name}`);
		await inspect.click();
		await expect(pin).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(confirm).toBeEnabled();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await inspect.click();
		await pin.click();
		const note = page.locator("#finding-note");
		await note.fill("Esc cleared my board search. Keep the colour filter.");
		await expect(page.locator("#finding-steps")).toHaveValue(/Escape/);
		await page
			.locator("#finding-steps")
			.fill("Search for colour, open the proof and press Escape.");
		await by("Save & continue").click();
		await expect(confirm).toBeEnabled();
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await confirm.click();
		await by("Keep exploring").click();
		await expect(page.locator("#title")).toHaveText("Exploring");
		await expect(inspect).toBeEnabled();
		await page.locator("#playwright-preview").click({
			position: {
				x: input.x + input.width / 2,
				y: input.y + input.height / 2,
			},
		});
		await page.keyboard.press("ControlOrMeta+a");
		await page.keyboard.type("midnight");
		await inspect.click();
		await pin.press("Enter");
		await expect(page.locator("#finding-steps")).toHaveValue(
			/Edit Search by title/,
		);
		await expect(page.locator("#finding-steps")).not.toHaveValue(/midnight/);
		await expect(page.locator("#finding-separate")).toBeChecked();
		await expect(note).toHaveValue("");
		await by("Cancel").click();
		await by("Back to review").click();
		await expect(page.locator("#progress")).toHaveText("1 of 4 reviewed");
		await page.reload();
		await by("Findings").click({ timeout: 15000 });
		await page
			.locator("#finding-list button")
			.filter({ hasText: "Esc cleared" })
			.click();
		const image = page.locator("#inspect-frame");
		await expect(image).toHaveAttribute("src", /^data:image\/png/);
		await expect(page.locator("#finding-steps")).toHaveValue(
			"Search for colour, open the proof and press Escape.",
		);
		const src = await image.getAttribute("src");
		await by("Create regression task").click();
		await page
			.getByRole("button", { name: /^Open task U-/ })
			.click({ timeout: 10000 });
		await expect(page.locator("#detail-heading")).toContainText("Esc cleared");
		await page.reload();
		const detail = page.locator("#detail");
		await expect(detail).toContainText(
			"Search for colour, open the proof and press Escape.",
		);
		await expect(detail).toContainText(fixed.build);
		await by("View screenshot · Annotated finding.png").click();
		const screen = page.getByRole("img", { name: "Annotated finding.png" });
		await expect(screen).toBeVisible();
		expect((await screen.getAttribute("src")) === src).toBe(true);
		await by("Actual size").click();
		await page.keyboard.press("Escape");
		await expect(screen).toBeHidden();
		const panel = page.getByRole("region", { name: "Playwright regression" });
		await expect(panel).toContainText(fixed.build.slice(0, 10));
		await by("Reproduce & generate test").click();
		await expect(panel).toContainText("Not reproduced", { timeout: 30000 });
		await expect(by("Verify fix")).toHaveCount(0);
	} finally {
		lines.close();
		child.kill("SIGTERM");
		await done;
	}
});

test("verify an ordinary project fix with trusted browser actions and no recording", async ({
	page,
}, info) => {
	test.setTimeout(65_000);
	const { child, done, lines } = preview(info.outputPath("private"), true);
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value) throw new Error("Print Studio project did not start.");
		const { dashboard, dir, build, fixed, reviewFlags } = JSON.parse(value);
		expect(reviewFlags).toEqual(
			expect.arrayContaining([
				"--task",
				"--dashboard",
				"--fix-guide",
				"--native",
				"--background",
				"--prerelease",
			]),
		);
		expect(reviewFlags).not.toContain("--synthetic");
		expect(reviewFlags).not.toContain("--attempt");
		expect(
			(await readdir(dir)).filter((name) => name.endsWith(".attempt.json")),
		).toEqual([]);
		const helper = await page.request.get(
			new URL("/enable.js", fixed.origin).href,
		);
		expect(helper.ok()).toBe(true);
		expect(await helper.text()).not.toMatch(/synthetic\s*:\s*true/);

		await page.goto(fixed.origin);
		const search = page.getByRole("searchbox", { name: searchTarget.name });
		await search.fill("colour");
		await page.getByTestId("task-#1").dispatchEvent("click");
		await expect(page.locator("dialog.detail[open]")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(search).toHaveValue("");

		await page.goto(new URL(dashboard).origin);
		const by = (name: string) =>
			page.getByRole("button", { exact: true, name });
		const library = page.locator("#verification-library");
		const proof = library
			.getByRole("article")
			.filter({ hasText: "Retain the board search" });
		await by("Verification library").click();
		await by("Pre-release").click();
		await expect(library.getByLabel("Target build")).toHaveValue(build);
		await by("Run 1 guide").click();
		await expect(proof.locator(".library-latest")).toContainText("Failed", {
			timeout: 25_000,
		});
		await expect(page.locator("#detail")).toBeHidden();
		await expect(by("Replay failure")).toHaveCount(0);
		const verify = "Verify fix in Live preview";
		await proof.getByRole("button", { name: verify }).click();
		await expect(page.locator("#title")).toContainText("Check 4 of 4", {
			timeout: 15_000,
		});
		await expect(page.locator("#prompt")).toBeVisible({ timeout: 15_000 });
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await expect(page.locator("#confirm")).toBeEnabled({ timeout: 15_000 });
		const frame = page.locator("img#playwright-preview");
		await expect(frame).toBeVisible();
		await expect
			.poll(() =>
				frame.evaluate((image: HTMLImageElement) => image.naturalWidth),
			)
			.toBeGreaterThan(0);
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 15_000 },
		);
		for (let i = 0; i < 2; i++) {
			const refresh = await page.waitForResponse(
				(r) =>
					r.url().endsWith("/review") &&
					r.request().postDataJSON().intent === "refresh",
				{ timeout: 5000 },
			);
			expect((await refresh.json()).status).toBe("ready");
		}
		await expect(frame).toBeVisible();
		await expect(page.locator("#confirm")).toBeEnabled();
		for (const id of ["record", "flag", "history", "approve"])
			await expect(page.locator(`#${id}`)).toBeHidden();
		await page.locator("#confirm").click();
		await expect(page.locator("#title")).toHaveText("Fix check saved");
		await expect(page.locator("#progress")).toHaveText("1 of 4 reviewed");
		await expect(page.locator("#list [data-verdict=confirm]")).toHaveCount(1);
		await expect(page.locator("#list [data-verdict=pending]")).toHaveCount(3);
		await expect(page.locator("#approve")).toBeHidden();
		await by("← Back to library").click();
		await expect(proof.locator(".library-latest")).toContainText("Passed");
		await expect(page.locator("#detail")).toBeHidden();
		await proof.locator("summary").first().click();
		await proof.getByText("Run history (2)").click();
		const history = proof.locator(".library-result");
		await expect(history).toHaveCount(2);
		await expect(history.first()).toContainText("Passed");
		await expect(history.first()).toContainText(fixed.build.slice(0, 10));
		await expect(history.last()).toContainText("Failed");
		await expect(history.last()).toContainText(build.slice(0, 10));
		await expect(
			history.last().getByRole("button", { name: verify }),
		).toBeVisible();
		await expect(by("Replay failure")).toHaveCount(0);
	} finally {
		lines.close();
		child.kill("SIGTERM");
		await done;
	}
});

test("take control of the live project and hand back a changed or restored search without confirming", async ({
	page,
}, info) => {
	test.setTimeout(75_000);
	const { child, done, lines } = preview(info.outputPath("private"), true);
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value) throw new Error("Print Studio project did not start.");
		const { dashboard, fixed } = JSON.parse(value);
		await page.goto(fixed.origin);
		const heading = page.getByRole("heading", { name: "Print Studio" });
		await expect(heading).toBeVisible();
		const search = page.getByRole("searchbox", { name: searchTarget.name });
		await search.fill("colour");
		const task = page.getByTestId("task-#1");
		await expect(task).toBeVisible();
		const [input, card, clip] = await Promise.all([
			search.boundingBox(),
			task.boundingBox(),
			heading.boundingBox(),
		]);
		if (!input || !card || !clip)
			throw new Error("Missing Print Studio controls.");
		const searchPoint = {
			x: input.x + input.width / 2,
			y: input.y + input.height / 2,
		};
		const taskPoint = {
			x: card.x + card.width / 2,
			y: card.y + card.height / 2,
		};

		await page.goto(new URL(dashboard).origin);
		const by = (name: string) =>
			page.getByRole("button", { exact: true, name });
		await by("Verification library").click();
		await by("Pre-release").click();
		await by("Run 1 guide").click();
		await by("Verify fix in Live preview").click({ timeout: 25_000 });
		const frame = page.locator("img#playwright-preview");
		const confirm = page.locator("#confirm");
		const progress = page.locator("#progress");
		const take = by("Take control");
		const handBack = by("Hand back");
		await expect(frame).toBeVisible({ timeout: 15_000 });
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(confirm).toBeEnabled();
		expect(
			await frame.evaluate((image: HTMLImageElement) => ({
				height: image.naturalHeight,
				width: image.naturalWidth,
			})),
		).toEqual(page.viewportSize());

		const guide = page.locator("#guide");
		async function stillExploring() {
			await expect(guide).toHaveAttribute("data-phase", "manual");
			for (let i = 0; i < 2; i++) {
				await page.waitForResponse(
					(response) =>
						response.url().endsWith("/review") &&
						response.request().postDataJSON().intent === "refresh",
					{ timeout: 5000 },
				);
				await expect(guide).toHaveAttribute("data-phase", "manual");
				await expect(confirm).toBeDisabled();
			}
			await expect(frame).toBeFocused();
			await expect(page.locator("#control")).toBeVisible();
			await expect(page.locator("#control")).toHaveAccessibleName(/\S/);
			await expect(page.locator("#control")).toBeEnabled();
			await expect(progress).toHaveText("0 of 4 reviewed");
		}
		async function guidedAgain() {
			await expect(guide).toHaveAttribute("data-phase", "result", {
				timeout: 10_000,
			});
			await expect(page.locator("#prompt")).toHaveText(searchQuestion);
			await expect(confirm).toBeEnabled();
			await expect(progress).toHaveText("0 of 4 reviewed");
			await expect(page.locator("#list [data-verdict=pending]")).toHaveCount(4);
			await expect(page.locator("#approve")).toBeHidden();
		}
		await frame.click({ position: searchPoint });
		await page.keyboard.press("ControlOrMeta+a");
		await page.keyboard.type("midnight");
		await stillExploring();
		const clearHeading = await page.screenshot({ clip });
		let interrupted = false;
		await page.route("**/review", async (route) => {
			if (interrupted || !route.request().postDataJSON().settled)
				return route.continue();
			const response = await route.fetch();
			if ((await response.json()).status === "ready") {
				interrupted = true;
				await page.keyboard.type("x");
			}
			await route.fulfill({ response });
		});
		const nextKey = page.waitForRequest(
			(request) =>
				request.url().endsWith("/review") &&
				request.postDataJSON().events?.[0].key === "x",
			{ timeout: 8000 },
		);
		await page.keyboard.press("ControlOrMeta+a");
		await page.keyboard.type("colour");
		await nextKey;
		await stillExploring();
		await page.keyboard.press("Backspace");
		await guidedAgain();

		await frame.click({ position: taskPoint });
		await stillExploring();
		expect((await page.screenshot({ clip })).equals(clearHeading)).toBe(false);
		await page.keyboard.press("Escape");
		await guidedAgain();

		async function replaceSearch(text: string) {
			await by("More").click();
			await take.click();
			await expect(handBack).toBeVisible();
			await frame.click({ position: searchPoint });
			await page.keyboard.press("ControlOrMeta+a");
			await page.keyboard.type(text, { delay: 60 });
			await handBack.click();
			await expect(guide).toHaveAttribute("data-phase", "result");
			await expect(progress).toHaveText("0 of 4 reviewed");
			await expect(page.locator("#approve")).toBeHidden();
		}
		await replaceSearch("midnight");
		await expect(page.locator("#native-feedback")).toHaveText(
			"Live result differs",
		);
		await expect(page.locator("#result")).toBeHidden();
		await expect(page.locator("#live-status")).toBeVisible();
		await expect(page.locator("#live-status")).toHaveText(/\S/);
		await expect(confirm).toBeDisabled();
		await replaceSearch("colour");
		await expect(confirm).toBeEnabled();

		await by("More").click();
		await take.click();
		await expect(handBack).toBeVisible();
		await by("Move").click();
		await expect(frame).toBeFocused();
		await by("Move").click();
		const board = await page.screenshot({ clip });
		const headingUnchanged = async () =>
			(await page.screenshot({ clip })).equals(board);
		await frame.click({ position: taskPoint });
		await expect.poll(headingUnchanged).toBe(false);
		await page.keyboard.press("Escape");
		await expect.poll(headingUnchanged).toBe(true);
		await handBack.click();
		await expect(confirm).toBeEnabled();
		await expect(progress).toHaveText("0 of 4 reviewed");
		await expect(page.locator("#list [data-verdict=pending]")).toHaveCount(4);
		await expect(page.locator("#approve")).toBeHidden();
	} finally {
		lines.close();
		child.kill("SIGTERM");
		await done;
	}
});

test("flag a real Print Studio failure, verify its fix and rerun retained guides", async ({
	page,
}, info) => {
	test.setTimeout(110_000);
	const { child, done, lines } = preview(info.outputPath("private"));
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value) throw new Error("Print Studio did not start.");
		const { dashboard, fixed, dir, project, issue, build } = JSON.parse(value);
		const by = (name: string) =>
			page.getByRole("button", { exact: true, name });
		const library = page.locator("#verification-library");
		const openLibrary = by("Verification library");
		const guides = library.getByRole("article");
		const proof = guides.filter({ hasText: "Retain the board search" });
		await page.goto(new URL(dashboard).origin);
		await expect(openLibrary).toBeVisible({ timeout: 10000 });
		await openLibrary.press("Enter");
		await expect(guides).toHaveCount(3);
		await expect(page.locator("#detail")).toBeHidden();
		await expect(library.getByRole("status")).toHaveText("3 not run");
		const searchGuides = library.getByRole("searchbox");
		await searchGuides.fill("midnight");
		await expect(guides).toHaveCount(1);
		await expect(guides).toContainText("Find the ink recipe");
		await searchGuides.clear();
		await expect(by("Run 3 guides")).toBeEnabled();
		await by("Pre-release").click();
		await expect(guides).toHaveCount(1);
		await expect(library.getByLabel("Target build")).toHaveValue(build);
		await by("Run 1 guide").click();
		await expect(library.getByRole("status").first()).toContainText(
			"0 of 1 passed",
			{ timeout: 25_000 },
		);
		await by("Close").click();
		await expect(openLibrary).toBeFocused();
		await openLibrary.click();
		await expect(guides).toHaveCount(3);
		await expect(proof.locator(".library-latest")).toContainText("Failed");
		await expect(library.getByRole("status")).toHaveText(
			"1 failed · 2 not run",
		);
		const app = page.frameLocator("#umpire-preview");
		const search = app.getByRole("searchbox", { name: searchTarget.name });
		const click = (id: string) => page.locator(`#${id}`).click();
		const replay = page.getByRole("dialog", { name: "Failed regression" });
		const verify = replay.getByRole("button", {
			name: "Verify fix in Live preview",
		});
		const replayFailure = proof.getByRole("button", {
			exact: true,
			name: "Replay failure",
		});
		await replayFailure.click();
		await expect(replay.locator(".replay-result")).toHaveText(
			"Frame 4 of 4 · Failed",
		);
		await expect(replay.locator(".replay-highlight")).toBeVisible();
		await expect(
			replay.getByText(searchQuestion, { exact: false }),
		).toBeVisible();
		await page.setViewportSize({ height: 800, width: 320 });
		await expect(verify).toBeInViewport({ ratio: 1 });
		const controls = replay.locator(".playback");
		const position = await controls.boundingBox();
		await replay.getByRole("button", { name: "Previous frame" }).click();
		await expect(
			replay.getByText(searchQuestion, { exact: false }),
		).toBeHidden();
		expect(await controls.boundingBox()).toEqual(position);
		await page.setViewportSize({ height: 960, width: 1440 });
		await expect(replay.locator(".replay-result")).toContainText(
			"Frame 3 of 4 · Passed",
		);
		await replay.getByRole("button", { name: /First failure/ }).click();
		await expect(
			replay.getByText(searchQuestion, { exact: false }),
		).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(replay).toBeHidden();
		await proof.locator("summary").first().click();
		await proof.getByText("Run history (1)").click();
		await expect(proof.locator(".library-result")).toContainText(
			"Regression run",
		);
		await expect(proof.getByText(/^Evidence/)).toHaveCount(0);
		await proof
			.locator(".library-result")
			.getByRole("button", { name: "Replay failure" })
			.click();
		await verify.click();
		await expect(page.locator("#title")).toContainText("Verify fix");
		await expect(page.locator("#umpire-preview")).toHaveAttribute(
			"src",
			new RegExp(`^${fixed.origin}/`),
		);
		await expect(page.locator("#prompt")).toBeVisible({ timeout: 12000 });
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(page.locator("#title")).toContainText("Check 4 of 4");
		await expect(app.getByRole("dialog")).toHaveCount(0);
		await expect(app.getByTestId("task-#1")).toBeFocused();
		await expect(search).toHaveValue("colour");
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await expect(page.locator("#confirm")).toBeEnabled();
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 15000 },
		);
		await expect(page.locator("#approve")).toBeHidden();
		const helper = new URL("/enable.js", fixed.origin).href;
		await page.route(helper, async (route) => {
			const response = await route.fetch();
			await route.fulfill({
				body: (await response.text()).replace(
					"synthetic:true",
					"synthetic:false",
				),
				response,
			});
		});
		await page.reload();
		await expect(page.locator("#instruction")).toHaveText("Search for colour.");
		await expect(search).toHaveValue("");
		await expect(page.locator("#confirm")).toBeDisabled();
		await page.unroute(helper);
		await page.reload();
		await expect(page.locator("#prompt")).toBeVisible({ timeout: 12000 });
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(search).toHaveValue("colour");
		await expect(page.locator("#progress")).toHaveText("0 of 4 reviewed");
		await click("confirm");
		await expect(page.locator("#title")).toHaveText("Fix check saved");
		await expect(page.locator("#progress")).toHaveText("1 of 4 reviewed");
		await expect(page.locator("#approve")).toBeHidden();
		await by("← Back to library").click();
		await expect(proof.locator(".library-latest")).toContainText("Passed");
		await expect(page.locator("#detail")).toBeHidden();
		await proof.locator("summary").first().click();
		await proof.getByText("Run history (2)").click();
		await replayFailure.click();
		await expect(
			replay.getByText(searchQuestion, { exact: false }),
		).toBeVisible();
		await page.keyboard.press("Escape");
		await by("All versions").click();
		await expect(guides).toHaveCount(4);
		await page.keyboard.press("Escape");
		await expect(library).toBeHidden();
		await expect(page.getByTestId("task-#1")).toBeVisible();
		await page.goto(dashboard);
		const start = page.getByRole("button", {
			name: "Start verification · Retain the board search",
		});
		await expect(start).toBeVisible({ timeout: 10000 });
		await start.click();
		await expect(search).toHaveValue("");
		await click("record");
		await click("allow");
		await expect(page.locator("#record")).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await search.click();
		await search.pressSequentially("colour", { delay: 95 });
		await click("confirm");
		await expect(page.locator("#instruction")).toContainText("Open Prepare");
		await expect(page.locator("#live-status")).toBeHidden();
		await app.getByTestId("task-#1").click();
		await click("confirm");
		await expect(page.locator("#instruction kbd")).toHaveText("Escape");
		await expect(page.locator("#live-status")).toBeHidden();
		await page.keyboard.press("Escape");
		await click("confirm");
		await expect(page.locator("#prompt")).toHaveText(searchQuestion);
		await expect(search).toHaveValue("");
		await expect(page.locator("#confirm")).toBeDisabled();
		await click("flag");
		await expect(page.locator("#picking")).toBeVisible();
		await search.click();
		await page.locator("#description").fill("Escape cleared the board search");
		await click("save-flag");
		await by("Replay finding").click();
		await expect(page.locator("#film-scene iframe")).toBeAttached();
		await expect(page.locator("#chapters [data-kind=flag]")).toHaveAttribute(
			"aria-current",
			"true",
		);
		await expect(page.locator("#pin-box")).toBeVisible();
		await click("retain-clip");
		await expect(by("Pinned to task")).toBeVisible();
		await by("Create regression test").click();
		const editor = page.getByRole("dialog", {
			name: "Playwright regression test",
		});
		const status = editor.getByRole("status").first();
		await expect(editor.getByLabel("Expected result")).toHaveValue("colour");
		await by("Generate and run").click();
		await expect(status).toContainText("Reproduced", { timeout: 25_000 });
		const source = await editor.getByLabel(/Playwright test/).inputValue();
		expect(source).toContain("toHaveValue");
		await by("Verify fix").click();
		await expect(status).toContainText("Regression protected", {
			timeout: 25_000,
		});
		await expect(editor.getByLabel(/Playwright test/)).toHaveValue(source);
		await editor.getByText("Close", { exact: true }).click();
		await click("close-history");
		await click("library");
		await expect(by("Run 3 guides")).toBeEnabled();
		await by("All versions").click();
		await expect(by("Run 4 guides")).toBeEnabled();
		await by("Pre-release").click();
		await expect(by("Run 1 guide")).toBeEnabled();
		await library.locator("summary:visible").first().click();
		await library.getByText(/^Evidence \(/).click();
		await library
			.getByRole("button", { name: /^View ·/ })
			.first()
			.click();
		await expect(library.locator("img:visible")).toHaveCount(1);
		await library.getByRole("button", { name: /^Replay · Session/ }).click();
		await expect(page.locator("#archive-title")).toHaveText("Saved review");
		await expect(page.locator("#delete-clip")).toBeHidden();
		await click("close-history");
		await library.getByRole("button", { name: /^Replay · Retain/ }).click();
		await expect(page.locator("#stored-replay")).toBeVisible();
		await page
			.locator("#stored-replay")
			.getByRole("button", { exact: true, name: "Close" })
			.click();
		await by("Run 1 guide").click();
		await expect(library.getByRole("status").first()).toContainText(
			"0 of 1 passed",
			{ timeout: 25_000 },
		);
		await expect(library).toContainText("1 failed");
		await replayFailure.click();
		await expect(verify).toBeVisible();
		await page.keyboard.press("Escape");
		await by("Latest").click();
		await library.getByLabel("Target build").selectOption(fixed.build);
		await by("Run 3 guides").click();
		await expect(library.getByRole("status").first()).toContainText(
			"3 of 3 passed",
			{ timeout: 30_000 },
		);
		await library.getByText("Close", { exact: true }).click();
		await expect(page.locator("#approve")).toBeHidden();
		await click("task-link");
		await expect(start).toBeVisible();
		await page.keyboard.press("Escape");
		await page.getByTestId("task-#3").click();
		await page
			.getByRole("button", { name: "Start verification · Find the ink recipe" })
			.click();
		await expect(page.locator("#instruction")).toContainText(
			"Search for midnight.",
		);
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 15000 },
		);
		await click("task-link");
		await expect(
			page.getByRole("button", {
				name: "Start verification · Find the ink recipe",
			}),
		).toBeVisible();
		child.kill("SIGTERM");
		await done;
		const cli = join(
			process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
			"dist/plugin/runtime/cli.js",
		);
		const offline = spawn(
			"bun",
			[cli, "dashboard", "--root", project, "--port", "0"],
			{
				env: {
					...process.env,
					UMPIRE_TRACKING_HOME: join(dir, "tracking-home"),
				},
				stdio: ["ignore", "pipe", "inherit"],
			},
		);
		const stopped = once(offline, "exit");
		const output = createInterface({ input: offline.stdout });
		try {
			const { value: line } = await output[Symbol.asyncIterator]().next();
			const origin = line?.split(" ").at(-1);
			if (!origin) throw new Error("Offline dashboard did not start.");
			await page.goto(origin);
			await openLibrary.click();
			await expect(guides).toHaveCount(3);
			await expect(guides.locator('[data-outcome="passed"]')).toHaveCount(3);
			await expect(proof.locator(".library-latest")).toContainText(
				fixed.build.slice(0, 10),
			);
			await expect(library.getByRole("button", { name: /^Run/ })).toHaveCount(
				0,
			);
			await proof.locator("summary").first().click();
			await proof.getByText(/^Run history/).click();
			await replayFailure.first().click();
			await expect(replay.locator(".replay-picture")).toBeVisible();
			await expect(
				replay.getByText(searchQuestion, { exact: false }),
			).toBeVisible();
			await expect(verify).toHaveCount(0);
			await page.keyboard.press("Escape");
			await by("Close").click();
			await page.goto(`${origin}/#task=${issue}`);
			await page
				.getByRole("button", { name: "Open replay · Retain the board search" })
				.click();
			await expect(page.locator("#try")).toBeHidden();
			await expect(by("Sessions")).toBeVisible();
			await click("confirm");
			await click("library");
			await expect(
				library
					.getByRole("article")
					.getByText("Retain the board search", { exact: true }),
			).toBeVisible();
			await expect(library.getByText("Find the ink recipe")).toHaveCount(0);
			await expect(library.getByRole("button", { name: /^Run/ })).toHaveCount(
				0,
			);
			await library.locator("summary:visible").first().click();
			await library.getByText(/^Evidence \(/).click();
			await expect(
				library.getByRole("button", { name: /^Replay · Session/ }),
			).toBeVisible();
			await expect(
				library.getByRole("button", {
					name: "View · Expected search after Escape.jpg",
				}),
			).toBeVisible();
			const [saved] = await Promise.all([
				page.waitForEvent("download", { timeout: 5000 }),
				library
					.getByRole("button", { name: /^Download · search.spec.mjs/ })
					.click(),
			]);
			expect(await readFile(await saved.path(), "utf8")).toBe(source);
		} finally {
			output.close();
			offline.kill("SIGTERM");
			await stopped;
		}
	} finally {
		lines.close();
		child.kill("SIGTERM");
		await done;
	}
});
