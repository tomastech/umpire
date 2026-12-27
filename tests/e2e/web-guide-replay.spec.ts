import { expect, type Page, test } from "@playwright/test";
import { build } from "esbuild";

declare const Replay: {
	createReplay(
		container: HTMLElement,
		select: (value: string) => void,
	): { show(record: unknown, id: string): void; ready(): boolean };
};

async function open(page: Page) {
	const { outputFiles } = await build({
		bundle: true,
		format: "iife",
		globalName: "Replay",
		loader: { ".webp": "dataurl", ".woff2": "dataurl" },
		outfile: "replay.js",
		stdin: {
			contents: `import "./runtime/ui/web-guide.css";
			export {createReplay} from "./runtime/ui/web-guide-replay.ts";`,
			resolveDir: process.cwd(),
		},
		write: false,
	});
	await page.setContent("<main></main>");
	for (const asset of outputFiles) {
		if (asset.path.endsWith(".css"))
			await page.addStyleTag({ content: asset.text });
		else await page.addScriptTag({ content: asset.text });
	}
	await page.evaluate(() => {
		const root = document.querySelector("main");
		if (!root) throw new Error("Missing replay container.");
		const replay = Replay.createReplay(root, (id) => {
			root.dataset.check = id;
		});
		root.addEventListener("replaychange", () => {
			root.dataset.ready = String(replay.ready());
		});
		const canvas = document.createElement("canvas");
		canvas.width = 800;
		canvas.height = 400;
		const context = canvas.getContext("2d");
		if (!context) throw new Error("Missing frame canvas.");
		context.fillStyle = "white";
		context.fillRect(0, 0, 800, 400);
		context.fillStyle = "#222";
		context.font = "24px sans-serif";
		context.fillText("colour", 210, 130);
		const image = canvas.toDataURL("image/jpeg").split(",")[1];
		const rect = { height: 48, width: 160, x: 200, y: 100 };
		const attempt = {
			browser: "chromium",
			frames: [
				{ image, observationId: "search", outcome: "pass", rect, time: 100 },
				{
					image,
					observationId: "drawer",
					outcome: "fail",
					rect: { ...rect, x: 400 },
					time: 900,
				},
				{
					image: "broken",
					observationId: "bad",
					outcome: "pass",
					rect,
					time: 1200,
				},
			],
			pointer: [
				{ kind: "move", time: 100, x: 200, y: 100 },
				{ kind: "move", time: 180, x: 400, y: 200 },
				{ kind: "down", time: 900, x: 400, y: 200 },
			],
			retry: 0,
			status: "failed",
			viewport: { height: 400, width: 800 },
		};
		root.addEventListener("missing", () => replay.show(attempt, "missing"));
		for (const name of ["pointermove", "pointerdown", "click", "focusin"]) {
			root.querySelector(".replay-screen")?.addEventListener(name, () => {
				root.dataset.touched = name;
			});
		}
		replay.show(attempt, "search");
	});
	await expect(page.locator("main")).toHaveAttribute("data-ready", "true");
}

async function seek(page: Page, ms: number) {
	await page
		.getByRole("slider", { name: "Replay position" })
		.evaluate((el, time) => {
			(el as HTMLInputElement).valueAsNumber = time;
			el.dispatchEvent(new Event("input"));
		}, ms);
}

test("replay preserves alignment, dwell and focus across resizing and playback", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await open(page);
	const root = page.locator("main");
	const cursor = page.locator(".replay-cursor");
	await seek(page, 140);
	await expect(page.getByText("Pointer · interpolated")).toBeVisible();
	for (const width of [1280, 320]) {
		await page.setViewportSize({ height: 800, width });
		await page.emulateMedia({ colorScheme: width === 320 ? "dark" : "light" });
		const screen = await page.locator(".replay-screen").boundingBox();
		const spot = await page.locator(".replay-highlight").boundingBox();
		const point = await cursor.boundingBox();
		if (!screen || !spot || !point) throw new Error("Missing replay geometry.");
		expect((spot.x - screen.x) / screen.width).toBeCloseTo(0.25);
		expect((spot.y - screen.y) / screen.height).toBeCloseTo(0.25);
		expect((point.x - screen.x) / screen.width).toBeCloseTo(0.375);
		expect((point.y - screen.y) / screen.height).toBeCloseTo(0.375);
		expect(
			await page.evaluate(() => {
				const root = document.documentElement;
				return root.scrollWidth - root.offsetWidth;
			}),
		).toBe(0);
	}
	await seek(page, 500);
	await expect(cursor).toHaveAttribute("style", /left: 50%/);
	await page.getByRole("button", { name: "Enlarge target" }).click();
	await expect(cursor).toBeHidden();
	const detail = await page.locator(".replay-highlight").boundingBox();
	if (!detail) throw new Error("Missing target detail.");
	expect(detail.width).toBeGreaterThan(200);
	const center = await page.evaluate(
		() => document.documentElement.offsetWidth / 2,
	);
	expect(detail.x + detail.width / 2).toBeCloseTo(center, 0);
	await page.getByRole("button", { name: "Show full frame" }).click();
	await expect(cursor).toBeVisible();
	await seek(page, 100);
	await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
	await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
	await page.getByRole("button", { name: "Play" }).click();
	const pause = page.getByRole("button", { name: "Pause" });
	await page.clock.runFor(80);
	await expect(root).toHaveAttribute("data-ready", "false");
	await pause.click();
	await expect(root).toHaveAttribute("data-ready", "true");
	await page.getByRole("button", { name: "Play" }).click();
	await page.clock.runFor(850);
	await expect(root).toHaveAttribute("data-check", "drawer");
	await page.clock.runFor(500);
	await expect(root).toHaveAttribute("data-check", "bad");
	await expect(root).not.toHaveAttribute("data-touched", /.+/);
	await expect(page.getByRole("button", { name: "Play" })).toBeFocused();
});

test("replay snaps with reduced motion and never substitutes another checkpoint for a gap", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await open(page);
	const root = page.locator("main");
	await seek(page, 140);
	await expect(page.locator(".replay-cursor")).toHaveAttribute(
		"style",
		/left: 25%/,
	);
	await seek(page, 0);
	await expect(root).toHaveAttribute("data-ready", "false");
	await expect(page.getByRole("img")).toHaveCount(0);
	await page.getByRole("button", { name: /First failure/ }).click();
	await expect(root).toHaveAttribute("data-check", "drawer");
	await expect(page.locator(".replay-result")).toContainText("Failed");
	await expect(root).toHaveAttribute("data-ready", "false");
	await page.getByRole("button", { name: "Next frame" }).click();
	await expect(page.getByText(/could not be read/)).toBeVisible();
	await expect(root).toHaveAttribute("data-ready", "false");
	await page.getByRole("button", { name: "Previous frame" }).click();
	await root.dispatchEvent("missing");
	await expect(page.getByText(/No recorded frame/)).toBeVisible();
	await expect(page.getByRole("img")).toHaveCount(0);
	await expect(root).toHaveAttribute("data-ready", "false");
	await page.getByRole("button", { name: /First failure/ }).click();
	await expect(page.getByRole("img", { name: /drawer/ })).toBeVisible();
	await expect(root).toHaveAttribute("data-ready", "false");
});

test("media controls expose exact timing and preserve their position during keyboard seeks", async ({
	page,
}) => {
	await open(page);
	const controls = page.locator(".replay-controls");
	const slider = controls.getByRole("slider", { name: "Replay position" });
	for (const name of ["Previous frame", "Play", "Next frame"]) {
		const button = controls.getByRole("button", { exact: true, name });
		await expect(button).toHaveAttribute("title", name);
		await expect(button.locator('svg[aria-hidden="true"]')).toBeVisible();
	}
	await page.evaluate(() => document.fonts.ready);
	for (const width of [1245, 320]) {
		await page.setViewportSize({ height: 989, width });
		await seek(page, 600);
		await expect(slider).toHaveAttribute(
			"aria-valuetext",
			"0:00.600 / 0:01.200",
		);
		await expect(slider).toHaveCSS("--played", "50%");
		await slider.focus();
		const before = await controls.boundingBox();
		await slider.press("End");
		await expect(controls.locator(".replay-time")).toHaveText(
			"0:01.200 / 0:01.200",
		);
		await expect(slider).toHaveCSS("--played", "100%");
		await slider.press("Home");
		await expect(slider).toHaveCSS("--played", "0%");
		await expect(slider).toBeFocused();
		expect(await controls.boundingBox()).toEqual(before);
	}
});
