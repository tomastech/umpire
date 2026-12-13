import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

test.use({ colorScheme: "dark" });

test(
	"the packaged dashboard applies manual colors in a blank dark WebKit document",
	{
		tag: ["@umpire-delivery", "@umpire-native-appearance"],
	},
	async ({ page }, info) => {
		const html = await readFile(
			join(
				process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
				"dist/plugin/runtime/dashboard.html",
			),
			"utf8",
		);
		await page.setContent(html);
		await page.locator("#settings-open").click();
		const appearance = page.locator("#appearance");
		const body = page.locator("body");
		await expect(appearance).toHaveAttribute("aria-valuetext", "System");
		await expect(body).toHaveCSS("background-color", "rgb(32, 30, 27)");
		await appearance.press("Home");
		await expect(appearance).toHaveAttribute("aria-valuetext", "Light");
		await expect(body).toHaveCSS("background-color", "rgb(254, 246, 235)");
		await expect(body).toHaveCSS("color", "rgb(17, 15, 12)");
		await page.screenshot({ path: info.outputPath("codex-light-palette.png") });
		await appearance.press("End");
		await expect(appearance).toHaveAttribute("aria-valuetext", "Dark");
		await expect(body).toHaveCSS("background-color", "rgb(32, 30, 27)");
		await appearance.press("ArrowLeft");
		await expect(appearance).toHaveAttribute("aria-valuetext", "System");
		await expect(body).toHaveCSS("background-color", "rgb(32, 30, 27)");
	},
);
