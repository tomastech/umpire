import assert from "node:assert/strict";
export default async function check(page) {
	if (new URL(page.url()).pathname === "/admin") {
		assert.ok(await page.locator("#Reader").isVisible());
		assert.equal(await page.locator("h1").textContent(), "Admin dashboard");
		for (const name of ["preference", "client"]) {
			assert.ok(await page.locator(`#${name}`).isVisible());
			assert.ok(await page.locator(`#${name}`).isDisabled());
		}
		console.log("Reader verified. Both changes are disabled.");
	} else {
		assert.ok(await page.locator("#Editor").isVisible());
		assert.ok(await page.locator("#post").isEnabled());
		console.log(
			"Editor verified. The comment button is enabled. No comment posted.",
		);
	}
}
