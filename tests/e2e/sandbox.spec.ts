import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline/promises";
import { expect, type Page, test } from "@playwright/test";

test.use({ screenshot: "off", trace: "off", video: "off" });

function sandbox(
	mode: string,
	title: string,
	verify: (page: Page) => Promise<void>,
) {
	test(title, {
		tag: mode === "reader" ? ["@umpire-reader-details"] : [],
	}, async ({ page }) => {
		test.setTimeout(60_000);
		const child = spawn(
			"bun",
			["--no-env-file", "apps/sandbox/main.ts", mode],
			{
				env: { ...process.env, UMPIRE_E2E_ATTEMPTS: undefined },
				stdio: ["ignore", "pipe", "ignore"],
				timeout: 50_000,
			},
		);
		const done = once(child, "exit");
		const lines = createInterface({ input: child.stdout });
		try {
			for await (const line of lines) {
				if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(line)) continue;
				await page.goto(line).catch(() => {
					throw new Error(`The private Fieldnotes ${mode} link did not open.`);
				});
				await verify(page);
				return;
			}
			throw new Error(`Fieldnotes could not start in ${mode} mode.`);
		} finally {
			lines.close();
			child.kill();
			await done;
		}
	});
}

async function denied(page: Page, path: string) {
	const { origin } = new URL(page.url());
	const response = await page.request.post(origin + path, {
		headers: { origin },
		maxRedirects: 0,
	});
	expect(response.status()).toBe(403);
}

sandbox(
	"guest",
	"Fieldnotes gates comments until the two-step Editor sign-in",
	async (page) => {
		await expect(
			page.getByRole("heading", { name: "A lake before the last light" }),
		).toBeVisible();
		expect(
			await page.evaluate(() =>
				performance
					.getEntriesByName(new URL("/assets/desk.png", location.origin).href)
					.some(
						(resource) =>
							(resource as PerformanceResourceTiming).decodedBodySize > 0,
					),
			),
		).toBe(true);
		const post = page.getByRole("button", { name: "Post sample comment" });
		await expect(post).toHaveCount(0);
		await denied(page, "/comment");
		await page.getByRole("button", { name: "Sign in to comment" }).click();
		await expect(page.getByText("Editor", { exact: true })).toBeVisible({
			timeout: 15_000,
		});
		await post.click();
		await expect(page.getByRole("status")).toHaveText("Sample comment posted");
	},
);

sandbox(
	"reader",
	"Fieldnotes Reader can inspect client details but cannot edit records",
	async (page) => {
		await expect(page.getByText("Reader", { exact: true })).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Change preference" }),
		).toBeDisabled();
		await expect(
			page.getByRole("button", { name: "Edit client" }),
		).toBeDisabled();
		await page.getByRole("button", { name: "Show client details" }).click();
		await expect(
			page.getByText("Juniper Studio details", { exact: true }),
		).toBeVisible();
		await denied(page, "/client");
		await denied(page, "/preference");
		await page.reload();
		await expect(page.getByText("Active", { exact: true })).toBeVisible();
		await expect(page.getByText("Comfortable", { exact: true })).toBeVisible();
	},
);

sandbox(
	"editor",
	"Fieldnotes Editor opens a fresh article with comment access",
	async (page) => {
		await expect(page.getByText("Editor", { exact: true })).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Post sample comment" }),
		).toBeEnabled();
		await page.getByRole("link", { name: "Admin dashboard" }).click();
		await expect(
			page.getByRole("button", { name: "Edit client" }),
		).toBeEnabled();
	},
);

sandbox(
	"guide",
	"Fieldnotes keeps the Reader session private and review decisions independent",
	async (page) => {
		const confirm = page.getByRole("button", { exact: true, name: "Confirm" });
		const progress = page.locator("#progress");
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 20_000 },
		);
		await expect(confirm).toBeEnabled({ timeout: 15_000 });
		await expect(progress).toHaveText("0 of 2 reviewed");
		await expect(
			page.getByRole("img", { name: "Current project preview" }),
		).toBeVisible();
		await expect(page.locator("#umpire-preview[src]")).toHaveCount(0);
		expect((await page.context().cookies()).length).toBe(0);
		await confirm.click();
		await expect(progress).toHaveText("1 of 2 reviewed");
		await expect(page.locator("#title")).toHaveText("Check 2 of 2");
		await expect(page.locator("#prompt")).toContainText(
			"Juniper Studio details",
		);
		await expect(page.locator("#native-feedback")).toHaveText(
			"Playwright passed",
			{ timeout: 15_000 },
		);
		await expect(confirm).toBeEnabled({ timeout: 15_000 });
		await expect(progress).toHaveText("1 of 2 reviewed");
	},
);

sandbox(
	"production",
	"Fieldnotes simulator requires MFA and a decision for each change",
	async (page) => {
		const button = (name: string) =>
			page.getByRole("button", { exact: true, name });
		const signIn = button("Sign in as demo editor");
		const approve = button("Approve simulated MFA");
		const confirm = button("Confirm change");
		await signIn.click();
		await page.getByRole("link", { name: "Deny" }).click();
		await signIn.click();
		await approve.click();
		await denied(page, "/client");
		await button("Change preference").click();
		await expect(
			page.getByRole("heading", { name: "Comfortable → Compact" }),
		).toBeVisible();
		await confirm.click();
		await expect(page.getByText("Compact", { exact: true })).toBeVisible();
		await button("Edit client").click();
		await page.getByRole("link", { name: "Cancel" }).click();
		await expect(page.getByText("Active", { exact: true })).toBeVisible();
		await button("Edit client").click();
		await expect(
			page.getByRole("heading", { name: "Active → Paused" }),
		).toBeVisible();
		await confirm.click();
		await expect(page.getByText("Paused", { exact: true })).toBeVisible();
		await button("Sign out").click();
		await signIn.click();
		await expect(approve).toBeVisible();
	},
);
