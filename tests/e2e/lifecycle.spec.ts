import { pathToFileURL } from "node:url";
import { expect, test } from "@playwright/test";

for (const [diagram, parent] of [
	["umpire.html", "umpire-map.html"],
	["umpire-map.html", "umpire.html"],
]) {
	test(`${diagram} returns only to a sibling page and retains reader context`, async ({
		page,
	}) => {
		const url = new URL(`../../docs/lifecycle/${diagram}`, import.meta.url);
		url.searchParams.set("from", `other/${parent}`);
		await page.goto(url.href);
		await expect(page.locator("#parent-back-bar")).toBeHidden();

		url.searchParams.set("from", `${parent}?embed=0#details`);
		url.searchParams.set("theme", "light");
		await page.goto(url.href);
		await page.locator("#btn-parent-back").press("Enter");
		await expect(page).toHaveURL(
			new URL(`${parent}?embed=0&theme=light#details`, url).href,
		);
	});

	test(`${diagram} exports a standalone Umpire diagram`, async ({
		page,
	}, testInfo) => {
		await page.goto(
			new URL(`../../docs/lifecycle/${diagram}`, import.meta.url).href,
		);
		await page.locator("#btn-export").click();
		const download = page.waitForEvent("download");
		await page.locator('[data-format="svg-dark"]').click();
		const file = testInfo.outputPath("diagram.svg");
		await (await download).saveAs(file);
		await page.goto(pathToFileURL(file).href);
		const label = page.locator("text[data-node-label]").first();
		await expect(label).toHaveCSS("font-family", /Archivo/);
		await expect(page.locator("rect.c-frontend").first()).toHaveCSS(
			"fill",
			"rgb(1, 75, 176)",
		);
		await expect(page.locator("svg").first()).toHaveAttribute(
			"data-theme",
			"dark",
		);
	});
}

test("the guide keeps the selected diagram and appearance in sync", async ({
	page,
}) => {
	await page.goto(
		new URL("../../docs/lifecycle/index.html", import.meta.url).href,
	);
	const frame = page.frameLocator("iframe");
	const root = page.locator("html");
	await expect(root).toHaveAttribute("data-theme", "light");
	await expect(frame.locator("#umpire-graph .c-frontend").first()).toHaveCSS(
		"fill",
		"rgb(1, 75, 176)",
	);
	await frame.locator("#btn-theme").press("Enter");
	await expect(root).toHaveAttribute("data-theme", "dark");
	const lifecycle = page.getByRole("link", { name: "Product lifecycle" });
	await lifecycle.press("Enter");
	await expect(lifecycle).toHaveAttribute("aria-current", "page");
	await expect(frame.locator("body")).toHaveCSS(
		"background-color",
		"rgb(32, 30, 27)",
	);
	await page.setViewportSize({ height: 844, width: 390 });
	const canvas = frame.locator(".diagram-container");
	await expect
		.poll(() =>
			canvas.evaluate((node) => {
				node.scrollLeft = 80;
				return node.scrollLeft;
			}),
		)
		.toBeGreaterThan(0);
	await expect(
		frame.locator("body").evaluate((node) => node.scrollWidth),
	).resolves.toBeLessThanOrEqual(390);
	await frame.locator("#node-preview").press("Enter");
	await expect(
		frame.locator("a.semantic-passport-source").first(),
	).toBeVisible();
});
