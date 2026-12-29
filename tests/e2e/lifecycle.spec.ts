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
}
