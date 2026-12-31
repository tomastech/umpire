import { readFileSync, statSync } from "node:fs";
import { expect, test } from "@playwright/test";

const output = new URL("../../dist/pages/", import.meta.url);
const home = process.env.DOCS_PREVIEW || new URL("index.html", output).href;
function route(path) {
	return new URL(home.startsWith("file:") ? `${path}index.html` : path, home)
		.href;
}

test("search selects the requested installer and recovers from no results", async ({
	page,
}) => {
	await page.goto(route("examples/verify/"));
	await page.keyboard.press("/");
	const query = page.getByRole("searchbox");
	await query.fill("no-such-tool");
	await expect(page.getByText(/No matches/)).toBeVisible();
	await query.fill("npm");
	await query.press("Enter");
	await expect(page.getByRole("link", { name: "Terminal" })).toHaveAttribute(
		"aria-current",
		"page",
	);
	await expect(page.getByText(/npm install -g/)).toBeVisible();
	await page.getByRole("link", { name: "Claude Code" }).click();
	await expect(page.getByText(/claude plugin install/)).toBeVisible();
});

test("the search field stays visible at the end of the results", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(route("examples/"));
	for (const width of [1440, 375]) {
		await page.setViewportSize({ height: width === 375 ? 667 : 900, width });
		await page.keyboard.press("/");
		const input = page.getByRole("searchbox");
		const close = page.getByRole("button", { name: "Close search" });
		await expect(input).toBeFocused();
		const top = await input.boundingBox();
		const last = page.locator("#results a").last();
		await last.focus();
		await expect(last).toBeInViewport();
		await expect(close).toBeInViewport();
		expect((await input.boundingBox()).y).toBe(top.y);
		expect(
			await page.locator("#results").evaluate((el) => el.scrollTop),
		).toBeGreaterThan(0);
		await input.fill("a");
		await expect(page.locator("#results a").first()).toBeInViewport();
		await input.press("Escape");
		await expect(page.locator("#find")).toBeFocused();
	}
});

test("the masthead docks without covering the page and the hero works in both themes", async ({
	page,
}) => {
	await page.setViewportSize({ height: 900, width: 1440 });
	await page.goto(home);
	const mast = page.locator(".masthead");
	const art = page.locator(".hero-art");
	await art.evaluate((el) => el.decode());
	await expect(art).toBeInViewport();
	const source = await art.evaluate((el) => el.currentSrc);
	await page.locator("#theme").click();
	await expect(art).toBeVisible();
	expect(await art.evaluate((el) => el.currentSrc)).toBe(source);
	const expanded = (await mast.boundingBox()).height;
	await page.locator("footer").scrollIntoViewIfNeeded();
	await expect
		.poll(async () => (await mast.boundingBox()).height)
		.toBeLessThan(expanded);
	await expect(mast).toBeInViewport();
	await page.getByRole("link", { name: /Back to top/ }).click();
	await expect
		.poll(async () => (await mast.boundingBox()).height)
		.toBe(expanded);
	await page.setViewportSize({ height: 780, width: 320 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	const menu = page.locator("#menu");
	await menu.click();
	const examples = page
		.locator("header nav")
		.getByRole("link", { name: "Examples" });
	await expect(examples).toBeInViewport();
	await examples.press("Escape");
	await expect(menu).toBeFocused();
	await expect(examples).toBeHidden();
	await menu.click();
	await examples.click();
	await expect(page.locator("#examples")).toBeVisible();
});

test("each homepage card leads to a banner with the same artwork", async ({
	page,
}) => {
	await page.goto(home);
	const cards = await page
		.locator(".covers a")
		.evaluateAll((links) =>
			links.map((link) => [link.href, link.querySelector("img").src]),
		);
	expect(cards).toHaveLength(4);
	for (const [url, src] of cards) {
		await page.goto(url);
		const banner = page.locator(".page-intro img");
		await expect(banner).toHaveJSProperty("src", src);
		await banner.evaluate((el) => el.decode());
		await expect(banner).toBeInViewport();
		await expect(page.locator("main h1")).toHaveCount(1);
	}
});

test("example fields and generated prompts have space between groups", async ({
	page,
}) => {
	for (const width of [1014, 375]) {
		await page.setViewportSize({ height: 929, width });
		for (const path of ["examples/", "examples/verify/", "examples/review/"]) {
			await page.goto(route(path));
			const { gaps, beside } = await page
				.locator("#examples article > form")
				.evaluate((form) => {
					const boxes = Array.from(
						form.querySelectorAll(
							".inputs > *, .draft, .actions, form > button",
						),
						(el) => el.getBoundingClientRect(),
					);
					const draft = form.querySelector(".draft").getBoundingClientRect();
					return {
						beside: draft.left > boxes[0].right,
						gaps: boxes.flatMap((a, i) =>
							boxes
								.slice(i + 1)
								.map((b) =>
									Math.max(
										b.top - a.bottom,
										a.top - b.bottom,
										b.left - a.right,
										a.left - b.right,
									),
								),
						),
					};
				});
			expect(beside, path).toBe(width === 1014);
			expect(Math.min(...gaps), path).toBeGreaterThanOrEqual(12);
		}
	}
});

if (!home.startsWith("file:")) {
	test("in-page navigation preserves the header and restores history, focus and metadata", async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(home);
		const header = page.locator("header").first();
		await header.evaluate((el) => (el.dataset.persistent = "true"));
		await header.getByRole("link", { name: "Examples" }).click();
		await page.getByRole("link", { exact: true, name: "Verify a fix" }).click();
		await expect(page.locator("#verification-prompt")).toContainText(
			"$umpire verify",
		);
		await expect(page.locator("main")).toBeFocused();
		await expect(page.locator("link[rel=canonical]")).toHaveAttribute(
			"href",
			/\/examples\/verify\/$/,
		);
		await expect(page.locator("meta[property='og:url']")).toHaveAttribute(
			"content",
			/\/examples\/verify\/$/,
		);
		await expect(header.locator("nav [aria-current]")).toHaveText("Examples");
		await header.getByRole("link", { name: "Features" }).click();
		await expect(page.locator("#features .topic-link")).toHaveCount(9);
		await page.evaluate(() => history.back());
		await expect(page.locator("#verification-prompt")).toContainText(
			"$umpire verify",
		);
		await page.evaluate(() => history.forward());
		await expect(page).toHaveTitle(/^Features/);
		await expect(header).toHaveAttribute("data-persistent", "true");
		await expect(header.locator("nav [aria-current]")).toHaveText("Features");
	});

	test("a failed in-page fetch falls back to a normal page load", async ({
		page,
	}) => {
		await page.goto(home);
		const seen = [];
		await page.route(route("features/"), (intercept) => {
			const kind = intercept.request().resourceType();
			seen.push(kind);
			return kind === "fetch" ? intercept.abort() : intercept.continue();
		});
		await page
			.locator("header")
			.getByRole("link", { name: "Features" })
			.click();
		await expect(page.locator("#features .topic-link")).toHaveCount(9);
		expect(seen).toEqual(["fetch", "document"]);
	});
}

test("plan, reproduce, retest and review the filter change", async ({
	page,
}) => {
	await page.goto(home);
	await page.getByRole("link", { name: "Try an example" }).click();
	const task = page.getByRole("textbox", { exact: true, name: "Task" });
	await task.fill("");
	await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
	await task.fill("Preserve <owner>");
	await expect(page.locator("#prompt")).toContainText("Preserve <owner>");
	await page.getByRole("button", { name: "Reset" }).click();
	await expect(page.locator("#prompt")).toContainText("Keep the board filter");
	await page.getByRole("link", { exact: true, name: "Verify a fix" }).click();
	await expect(page).toHaveURL(route("examples/verify/"));
	await page.reload();
	await page.locator("#sample-board summary").click();
	const owner = page.getByRole("combobox", { name: "Owner" });
	const proof = page.getByRole("button", { name: /colour proof/ });
	const other = page.getByRole("button", { name: /margins/ });
	await owner.selectOption("Mira");
	await expect(other).toBeHidden();
	await proof.press("Enter");
	await page.keyboard.press("Escape");
	await expect(owner).toHaveValue("Everyone");
	await expect(other).toBeVisible();
	await expect(page.getByRole("status")).toContainText("Failed");
	await page.getByRole("combobox", { name: "Build" }).selectOption("Fixed");
	await owner.selectOption("Mira");
	await proof.click();
	await page.getByRole("button", { exact: true, name: "Close" }).click();
	await expect(page.getByRole("status")).toContainText("Passed");
	await expect(owner).toHaveValue("Mira");
	await expect(other).toBeHidden();
	await page.getByRole("button", { name: "Reset sample" }).click();
	await expect(other).toBeVisible();
	await page.getByRole("link", { name: "Review a change" }).click();
	const check = page.getByLabel("Browser check");
	await check.selectOption("Failed");
	await page.getByLabel(/Owner authorized/).check();
	await expect(page.getByRole("status")).toContainText("Blocked");
	await check.selectOption("Passed");
	await expect(page.getByRole("status")).toContainText("Waiting");
	await page.getByLabel(/Reviewer accepted/).check();
	await expect(page.getByRole("status")).toContainText("Ready to merge");
	await page.getByRole("button", { name: "Reset" }).click();
	await expect(page.getByRole("status")).toContainText("Run the browser check");
});

test("custom steps and evidence appear in prompts and downloaded checklists", async ({
	page,
}) => {
	const button = page.getByRole("button", { name: "Download checklist" });
	async function checklist(filename) {
		const pending = page.waitForEvent("download");
		await button.click();
		const file = await pending;
		expect(file.suggestedFilename()).toBe(filename);
		return readFileSync(await file.path(), "utf8");
	}
	await page.goto(route("examples/verify/"));
	const steps = page.getByLabel(/Steps to reproduce/);
	await steps.fill("  ");
	await expect(button).toBeDisabled();
	await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
	await page.getByLabel("Starting point").fill("A draft with a title");
	await steps.fill("Remove title\n\nPress Save");
	await page.getByLabel("What goes wrong").fill("The blank draft is saved");
	await page.getByLabel("Expected after the fix").fill("Show <title> error");
	const check = await checklist("regression-check.md");
	for (const text of [
		"A draft with a title",
		"1. Remove title\n2. Press Save",
		"The blank draft is saved",
		"Show <title> error",
	]) {
		expect(check).toContain(text);
		await expect(page.locator("#verification-prompt")).toContainText(text);
	}
	expect(check).toContain("- [ ] Reproduce");
	await page.goto(route("examples/review/"));
	const target = page.getByLabel("Pull request or branch");
	await target.fill("");
	await expect(button).toBeDisabled();
	await target.fill("fix/title");
	await target.press("Enter");
	await expect(page).toHaveURL(route("examples/review/"));
	await page.getByLabel(/What should the reviewer/).fill("Reject empty titles");
	await page.getByLabel("Browser check").selectOption("Passed");
	await page.getByLabel(/Evidence or failure/).fill("WebKit on build 3");
	await page.getByLabel(/Reviewer accepted/).check();
	const review = await checklist("review-checklist.md");
	for (const text of [
		"fix/title",
		"Reject empty titles",
		"WebKit on build 3",
		"Stop before merging",
	]) {
		expect(review).toContain(text);
		await expect(page.locator("#review-prompt")).toContainText(text);
	}
	expect(review).toContain("[x] Browser check passed");
	expect(review).toContain("[x] Reviewer accepted");
	expect(review).toContain("[ ] Owner authorized");
});

test("feature links jump within the index and open a guide with matching screenshots", async ({
	page,
}) => {
	await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
	await page.goto(route("features/"));
	const jump = page.locator(".index").getByRole("link", { name: "Delivery" });
	await jump.click();
	const anchor = `${route("features/")}#delivery`;
	await expect(page).toHaveURL(anchor);
	await expect(jump).toHaveAttribute("aria-current", "location");
	const entry = page.locator("#delivery .topic-link");
	await expect(entry).toBeInViewport();
	const screenshot = async (container, theme) => {
		const img = container.locator("picture img");
		await img.scrollIntoViewIfNeeded();
		await expect
			.poll(() => img.evaluate((el) => el.currentSrc))
			.toContain(`/screens/delivery-${theme}.webp`);
		await img.evaluate((el) => el.decode());
	};
	await screenshot(entry, "dark");
	await entry.click();
	await expect(page).toHaveURL(route("features/delivery/"));
	const guide = page.locator("article.guide");
	await screenshot(guide, "dark");
	await page.locator("#theme").click();
	await screenshot(guide, "light");
	await expect(
		guide.getByRole("link", { name: "View full size" }),
	).toHaveAttribute("href", /delivery-light\.webp$/);
	await page.locator(".back").click();
	await expect(page).toHaveURL(anchor);
	await expect(entry).toBeInViewport();
	await screenshot(entry, "light");
});

test("the viewer keeps its space until the diagram has settled", async ({
	page,
}) => {
	test.skip(
		home.startsWith("file:"),
		"Requires same-origin access to the viewer.",
	);
	await page.addInitScript(() => {
		if (window === window.top) return;
		document.addEventListener("DOMContentLoaded", () => {
			window.Archify.layoutStability.whenStable = () =>
				new Promise((resolve) => {
					window.showDiagram = resolve;
				});
		});
	});
	await page.goto(route("architecture/"));
	const frame = page.locator("#diagram");
	await expect(frame).toHaveCSS("visibility", "hidden");
	const caption = page.locator(".diagram figcaption");
	const position = await caption.boundingBox();
	await frame.evaluate((el) => el.contentWindow.showDiagram());
	await expect(frame).toBeVisible();
	expect(await caption.boundingBox()).toEqual(position);
});

test("inspect the tracker and switch to the lifecycle", async ({ page }) => {
	await page.goto(route("architecture/"));
	const diagram = page.frameLocator("#diagram");
	const tracker = diagram.getByRole("button", { name: /^Focus Local tracker/ });
	await expect(page.locator("#diagram")).toBeVisible();
	await tracker.press("Enter");
	await expect(tracker).toHaveAttribute("aria-pressed", "true");
	await page
		.getByRole("link", { exact: true, name: "Product lifecycle" })
		.click();
	await expect(page).toHaveURL(route("architecture/lifecycle/"));
	await page.reload();
	await expect(diagram.getByRole("heading", { level: 1 })).toContainText(
		/lifecycle/i,
	);
	await expect(
		page.getByRole("link", { name: /Open full screen/ }),
	).toHaveAttribute("href", /umpire\.html\?theme=/);
	await page.evaluate(() => history.back());
	await expect(page).toHaveURL(route("architecture/"));
	await expect(tracker).toBeVisible();
});

test("navigation remains usable on a small dark screen", async ({ page }) => {
	await page.setViewportSize({ height: 800, width: 320 });
	await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
	await page.goto(home);
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
	for (const path of [
		"",
		"quickstart/",
		"examples/",
		"examples/verify/",
		"examples/review/",
		"features/",
		"features/delivery/",
		"architecture/",
		"architecture/lifecycle/",
	]) {
		await page.goto(route(path));
		await expect(page.locator("main h1")).toBeVisible();
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
			path,
		).toBe(320);
	}
	await page.keyboard.press("/");
	await expect(page.getByRole("searchbox")).toBeFocused();
	expect(
		await page.locator("#lookup").evaluate((el) => el.getAnimations().length),
	).toBe(0);
	await page.keyboard.press("Escape");
	await expect(page.locator("#find")).toBeFocused();
});

test("browser check opens aligned with its control and accepts keyboard input", async ({
	page,
}) => {
	await page.goto(route("examples/review/"));
	const check = page.getByLabel("Browser check");
	await check.evaluate((el) => el.scrollIntoView({ block: "center" }));
	if (await page.evaluate(() => CSS.supports("appearance", "base-select"))) {
		await check.click();
		const top = await check.boundingBox();
		const item = page.getByRole("option", { name: "Not run" });
		await expect(item).toBeVisible();
		const first = await item.boundingBox();
		expect(Math.abs(top.x - first.x)).toBeLessThan(4);
		const last = await page.getByRole("option").last().boundingBox();
		const gap =
			first.y > top.y
				? first.y - top.y - top.height
				: top.y - last.y - last.height;
		expect(Math.abs(gap)).toBeLessThan(6);
		await page.keyboard.press("ArrowDown");
		await page.keyboard.press("Enter");
	} else {
		await check.selectOption("Failed");
	}
	await expect(page.getByRole("status")).toContainText("Blocked");
});

test("theme follows the device until a choice is saved, including across visits", async ({
	page,
	context,
}) => {
	const root = page.locator("html");
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto(home);
	await expect(root).toHaveAttribute("data-theme", "dark");
	await page.emulateMedia({ colorScheme: "light" });
	await expect(root).toHaveAttribute("data-theme", "light");
	expect(
		await page.evaluate(() => localStorage.getItem("umpire-docs-theme")),
	).toBeNull();
	await page.locator("#theme").click();
	await page.reload();
	await expect(root).toHaveAttribute("data-theme", "dark");
	const other = await context.newPage();
	await other.emulateMedia({ colorScheme: "light" });
	await other.goto(home);
	await expect(other.locator("html")).toHaveAttribute("data-theme", "dark");
	await other.close();
	await page.getByRole("link", { name: "Privacy policy" }).click();
	await expect(root).toHaveAttribute("data-theme", "dark");
	await page.locator("#device-theme").click();
	await expect(root).toHaveAttribute("data-theme", "light");
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(root).toHaveAttribute("data-theme", "dark");
	await page
		.locator("footer")
		.getByRole("link", { name: "MIT License" })
		.click();
	await expect(page.locator("#mit")).toHaveText(
		readFileSync(new URL("../../LICENSE", import.meta.url), "utf8"),
	);
	await page.locator("footer").getByRole("link", { name: /Terms/ }).click();
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Terms");
});

test("blocked storage keeps the toggle usable and follows device defaults on reload", async ({
	page,
}) => {
	await page.addInitScript(() =>
		Object.defineProperty(window, "localStorage", {
			get() {
				throw new Error("blocked");
			},
		}),
	);
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto(home);
	await page.locator("#theme").click();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
	await page.reload();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the walkthrough plays inline, seeks with captions and opens the transcript", async ({
	page,
}) => {
	test.skip(
		home.startsWith("file:"),
		"Serve the site for same-origin text tracks",
	);
	const media = [];
	page.on("request", (req) => {
		if (req.url().endsWith(".mp4")) media.push(req.url());
	});
	await page.goto(home);
	const movie = page.locator("main video[controls][playsinline]");
	await expect(movie).toHaveAttribute("preload", "none");
	await expect(movie).toHaveAttribute("poster", /video\/poster\.jpg$/);
	await expect(movie).toHaveJSProperty("paused", true);
	expect(media).toHaveLength(0);
	await movie.evaluate((v) => {
		v.muted = true;
	});
	const play = page.getByRole("button", { name: "Play video" });
	await expect(play.locator(".lens")).toBeVisible();
	await play.press("Enter");
	await expect(play).toBeHidden();
	await expect(movie).toBeFocused();
	await expect
		.poll(() => movie.evaluate((v) => v.currentTime))
		.toBeGreaterThan(0);
	await page.locator('.timeline [data-time="80"]').press("Enter");
	await expect(movie).toBeFocused();
	await expect
		.poll(() => movie.evaluate((v) => v.currentTime))
		.toBeGreaterThanOrEqual(80);
	await expect(page.locator("#chapters .current")).toContainText(
		"Reproduce the search bug",
	);
	await movie.evaluate((v) => {
		v.currentTime = v.duration - 0.15;
	});
	await expect(play).toBeFocused();
	await play.press("Enter");
	await expect(movie).toBeFocused();
	await expect(movie).toHaveJSProperty("paused", false);
	await expect(page).toHaveURL(home);
	await page.locator(".film-title a[href$='watch/']").click();
	await expect(page).toHaveURL(route("watch/"));
	await expect(page.locator("#watch video")).toBeVisible();
	await expect(
		movie.locator('track[kind="captions"][srclang="en"]'),
	).toHaveCount(1);
	await movie.evaluate(async (v) => {
		v.muted = true;
		v.textTracks[0].mode = "showing";
		await v.play();
		v.pause();
		v.currentTime = 4;
	});
	const line = () =>
		movie.evaluate((v) => v.textTracks[0].activeCues?.[0]?.text);
	await expect.poll(line).toContain("Tomas");
	await movie.evaluate((v) => {
		v.currentTime = 190;
	});
	await expect.poll(line).toContain("ChatGPT");
	await page.locator("#transcript summary").click();
	await expect(page.locator("#transcript [lang=en]")).toBeVisible();
	await page.locator("#chapters summary").click();
	await page.locator("#chapters a[href='?t=80']").click();
	await expect(page).toHaveURL(route("watch/") + "?t=80");
	await expect
		.poll(() => movie.evaluate((v) => v.currentTime))
		.toBeGreaterThanOrEqual(80);
	await page.goto(route("lt/watch/") + "?t=163");
	await movie.evaluate(async (v) => {
		v.muted = true;
		await v.play();
	});
	await expect
		.poll(() => movie.evaluate((v) => v.currentTime))
		.toBeGreaterThanOrEqual(163);
});

test.describe("static sharing data", () => {
	test.use({ javaScriptEnabled: false });
	test("sitemap, initial HTML and social images agree", async ({ page }) => {
		const canonical = [
			"",
			"watch/",
			"quickstart/",
			"examples/",
			"examples/verify/",
			"examples/review/",
			"features/",
			...[
				"hosts",
				"intake",
				"dashboard",
				"sync",
				"verification",
				"profiles",
				"reviews",
				"delivery",
				"guest",
			].map((id) => `features/${id}/`),
			"architecture/",
			"architecture/lifecycle/",
			"privacy/",
			"terms/",
			"license/",
		];
		const paths = ["", "fr/", "lt/"].flatMap((prefix) =>
			canonical.map((path) => prefix + path),
		);
		const urls = readFileSync(new URL("sitemap.xml", output), "utf8")
			.match(/<loc>[^<]+/g)
			.map((loc) => loc.slice(5));
		const base = urls[0];
		const titles = new Set(),
			images = new Set();
		expect(base).toMatch(/^https:\/\/.+\/$/);
		expect(urls.sort()).toEqual(paths.map((path) => base + path).sort());
		test.setTimeout(120000);
		for (const path of paths) {
			const lang = path.match(/^(fr|lt)\//)?.[1] ?? "en";
			const suffix = path.replace(/^(fr|lt)\//, "");
			await page.goto(route(path));
			await expect(page.locator("html")).toHaveAttribute("lang", lang);
			for (const code of ["en", "fr", "lt"]) {
				const target = (code === "en" ? "" : code + "/") + suffix;
				await expect(page.locator(`link[hreflang="${code}"]`)).toHaveAttribute(
					"href",
					base + target,
				);
			}
			await page.locator("#language").click();
			await expect(page.locator("#languages a")).toHaveText([
				"English",
				"Français",
				"Lietuvių",
			]);
			await expect(page.locator("#languages [aria-current]")).toHaveAttribute(
				"lang",
				lang,
			);
			await expect(page.locator("main h1")).toHaveCount(1);
			await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
				"href",
				base + path,
			);
			const tag = (name) =>
				page
					.locator(
						`meta[${name.startsWith("og:") ? "property" : "name"}="${name}"]`,
					)
					.getAttribute("content");
			const title = await page.title();
			titles.add(title);
			const description = await tag("description");
			expect(description).toBeTruthy();
			expect(await tag("og:url")).toBe(base + path);
			expect(await tag("twitter:card")).toBe("summary_large_image");
			const image = await tag("og:image");
			images.add(image);
			expect(image.startsWith(`${base}social/`)).toBe(true);
			for (const network of ["og", "twitter"]) {
				expect(await tag(`${network}:image`)).toBe(image);
				expect(await tag(`${network}:image:alt`)).toBeTruthy();
				expect(await tag(`${network}:title`)).toBe(title);
				expect(await tag(`${network}:description`)).toBe(description);
			}
			const graph = JSON.parse(
				await page.locator('script[type="application/ld+json"]').textContent(),
			);
			expect(graph["@graph"][1].url).toBe(base + path);
			expect(graph["@graph"][1].inLanguage).toBe(lang);
			if (suffix === "" || suffix === "watch/") {
				await expect(page.locator(".player .next")).toHaveAttribute(
					"href",
					/umpire-in-chatgpt\.mp4$/,
				);
				await expect(page.locator("#chapters a")).toHaveCount(8);
				await expect(
					page.locator('#chapters a[data-time="80"]'),
				).toHaveAttribute("href", /\.mp4#t=80$/);
				await expect(page.locator(".play")).toBeHidden();
			}
			if (suffix === "watch/") {
				const film = graph["@graph"].find(
					(item) => item["@type"] === "VideoObject",
				);
				expect(film.name).toBeTruthy();
				expect(film.description).toBeTruthy();
				expect(film.contentUrl).toBe(`${base}video/umpire-in-chatgpt.mp4`);
				expect(film.thumbnailUrl).toContain(`${base}video/poster.jpg`);
				expect(film.inLanguage).toBe("en");
				expect(film.duration).toBe("PT3M15.1S");
				expect(film.hasPart.map((clip) => clip.url)).toEqual(
					[0, 29, 56, 80, 100, 133, 152, 163].map(
						(time) => `${base}${path}?t=${time}`,
					),
				);
				expect(Date.parse(film.uploadDate)).toBeGreaterThan(0);
				const sitemap = readFileSync(new URL("sitemap.xml", output), "utf8");
				const entry = sitemap
					.split("<url>")
					.find((item) => item.includes(`<loc>${base}${path}</loc>`));
				expect(entry).toContain(
					`<video:content_loc>${film.contentUrl}</video:content_loc>`,
				);
				expect(entry).toContain(
					`<video:thumbnail_loc>${base}video/poster.jpg</video:thumbnail_loc>`,
				);
				await expect(page.locator("main video[controls]")).toHaveCount(1);
				await expect(page.locator("#transcript")).toContainText(
					"verified deployment",
				);
			}
			if (suffix.startsWith("features/") && suffix !== "features/") {
				const id = suffix.split("/")[1];
				const img = page.locator(".guide picture img");
				await expect(img).toHaveAttribute("alt", /\S/);
				await img.evaluate((el) => el.decode());
				expect(
					await img.evaluate(
						(el) =>
							el.naturalWidth === Number(el.getAttribute("width")) &&
							el.naturalHeight === Number(el.getAttribute("height")),
					),
				).toBe(true);
				expect(graph["@graph"][1].primaryImageOfPage.url).toBe(
					`${base}screens/${id}-light.webp`,
				);
			}
			const asset = image.slice(base.length);
			expect(statSync(new URL(asset, output)).size).toBeLessThan(250000);
			await page.goto(new URL(asset, home).href);
			expect(
				await page
					.locator("img")
					.evaluate((img) => [img.naturalWidth, img.naturalHeight]),
			).toEqual([1200, 630]);
		}
		expect(titles.size).toBe(paths.length);
		expect(images.size).toBe(paths.length);
	});
});
