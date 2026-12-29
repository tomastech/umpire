import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline/promises";
import { expect, test } from "@playwright/test";
import { matchQuestion, proof } from "./print-studio.ts";

test.use({ screenshot: "off", trace: "off", video: "off" });

test("packaged loopback sharing confirms one guest receipt after a lost response", async ({
	browser,
	page,
}) => {
	const guest = await browser.newPage();
	const server = spawn(
		"bun",
		["tests/e2e/peer-review-preview.ts", "--verify-inbox"],
		{
			stdio: ["ignore", "pipe", "inherit"],
		},
	);
	const done = once(server, "exit");
	const lines = createInterface({ input: server.stdout });
	try {
		const output = lines[Symbol.asyncIterator]();
		const dashboard = /^Umpire dashboard: (http:\/\/127\.0\.0\.1:\d+)$/.exec(
			(await output.next()).value ?? "",
		)?.[1];
		const viewer = /^Guest viewer: (http:\/\/127\.0\.0\.1:\d+)$/.exec(
			(await output.next()).value ?? "",
		)?.[1];
		if (!dashboard || !viewer || dashboard === viewer)
			throw new Error("Missing isolated review origins.");
		let link = "";
		await page.exposeFunction("captureInvitation", (text: string) => {
			link = text;
		});
		await page.addInitScript(() => {
			Object.defineProperty(navigator, "clipboard", {
				value: { writeText: Reflect.get(window, "captureInvitation") },
			});
		});
		await page.goto(dashboard);
		await page
			.getByRole("button", { name: new RegExp(`Task .*${proof}`) })
			.click();
		await page.getByRole("button", { name: /^Share review/ }).click();
		const dialog = page.getByRole("dialog", { name: "Share review" });
		await expect(dialog).toContainText("No invitations");
		await dialog.getByRole("textbox").fill("Read the proof title.");
		await dialog.getByRole("button", { name: "Preview invitation" }).click();
		await expect(dialog).toContainText(matchQuestion);
		await expect(dialog).toContainText(viewer);
		await dialog.getByRole("button", { name: "Create review link" }).click();
		await dialog.getByRole("button", { name: "Copy review link" }).click();
		await expect(dialog.getByRole("status")).toContainText(
			"Review link copied",
		);
		if (!link.startsWith(`${viewer}/#`))
			throw new Error("Unexpected viewer origin.");
		let replies = 0;
		guest.on("request", (request) => {
			if (request.url() === `${viewer}/reply`) replies++;
		});
		const visit = () =>
			guest.goto(link).catch(() => {
				throw new Error("Guest navigation failed.");
			});
		await visit();
		const open = guest.getByRole("button", { name: "Open review" });
		await expect(open).toBeVisible();
		expect(guest.url() === `${viewer}/`).toBe(true);
		expect(replies).toBe(0);
		await open.click();
		await expect(guest.getByRole("heading", { name: proof })).toBeVisible();
		await expect(guest.locator("body")).not.toContainText(
			"Internal print notes",
		);
		await expect(
			guest.getByRole("group", { name: matchQuestion }),
		).toBeVisible();
		await guest.getByRole("radio", { name: "Passed" }).check();
		let receipt = "";
		await guest.route(
			"**/reply",
			async (route) => {
				const response = await route.fetch();
				receipt = (await response.json()).receipt;
				await route.abort();
			},
			{ times: 1 },
		);
		await guest.getByRole("button", { name: "Send feedback" }).click();
		await guest.getByRole("button", { name: "Retry sending" }).click();
		await expect(
			guest.getByRole("heading", { name: "Feedback received" }),
		).toBeVisible();
		expect(receipt).toBeTruthy();
		await expect(guest.getByText(receipt)).toBeVisible();
		await dialog.getByRole("button", { name: "Refresh inbox" }).click();
		await expect(dialog.getByText(receipt)).toHaveCount(1);
		await expect(dialog.getByRole("heading", { name: "Received" })).toHaveCount(
			1,
		);
		await expect(dialog).toContainText(`passed · ${matchQuestion}`);
		await dialog.getByRole("button", { name: "Revoke link" }).click();
		await expect(dialog).toContainText("Link revoked");
		await expect(dialog.getByText(receipt)).toHaveCount(1);
		await guest.goto("about:blank");
		await visit();
		await open.click();
		await expect(
			guest.getByRole("button", { name: "Retry opening" }),
		).toBeVisible();
		await expect(guest.getByRole("heading", { name: proof })).toHaveCount(0);
	} finally {
		lines.close();
		server.kill("SIGTERM");
		await guest.close();
		const [code] = await done;
		expect(code).toBe(0);
	}
});
