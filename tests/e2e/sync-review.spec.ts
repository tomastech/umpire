import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { build } from "esbuild";

const token = crypto.randomUUID().replaceAll("-", "").repeat(2);
const review = randomUUID();
const receipt = randomUUID();
const guide = {
	guideId: "b".repeat(64),
	head: "e".repeat(40),
	live: true,
	name: "Retain the board search",
	prerelease: false,
};
const snapshot = {
	build: guide.head,
	criteria: [
		{ criterion: "c1", expected: "Escape preserves the current search." },
		{
			criterion: "c2",
			expected: "The <strong>colour</strong> filter remains visible.",
		},
	],
	expires: "2026-11-25T18:00:00.000Z",
	snapshot: 7,
	summary: "Open the colour proof and press Escape.",
	title: guide.name,
};
const now = new Date("2026-11-25T12:00:00Z");
const button = (page: Page, name: string) =>
	page.getByRole("button", { exact: true, name });

async function viewer(
	page: Page,
	exchange: (request: Record<string, unknown>) => unknown,
) {
	const { outputFiles } = await build({
		bundle: true,
		entryPoints: ["runtime/ui/sync-review.ts", "runtime/ui/sync-review.css"],
		format: "iife",
		globalName: "viewer",
		loader: { ".webp": "dataurl", ".woff2": "dataurl" },
		outdir: "out",
		write: false,
	});
	await page.exposeFunction("exchange", exchange);
	await page.route("**/*", (route) =>
		route.fulfill({
			body: `<style>${outputFiles[1].text}</style><main></main><script>${outputFiles[0].text}
		viewer.mountReview(document.querySelector("main"), window.exchange, "${token}")</script>`,
			contentType: "text/html",
		}),
	);
	await page.goto("http://127.0.0.1:3800/");
}

test("guest deliberately opens a review, retries the same answers and receives a historical receipt", async ({
	page,
	browserName,
}, info) => {
	const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
	await page.clock.setFixedTime(now);
	const calls: Record<string, unknown>[] = [];
	await viewer(page, (request) => {
		calls.push(request);
		if (calls.length === 1) throw new Error("Offline");
		if (request.kind === "review.open") return { ...snapshot, review };
		if (calls.length === 3) throw new Error("Receipt lost");
		return { receipt, status: "historical" };
	});
	await expect(button(page, "Open review")).toBeVisible();
	await page.screenshot({ path: info.outputPath("invitation.png") });
	expect(calls).toEqual([]);
	await page.keyboard.press(tab);
	await page.keyboard.press("Enter");
	await expect(button(page, "Retry opening")).toBeFocused();
	await page.reload();
	await button(page, "Open review").press("Enter");
	await expect(page.getByRole("heading", { name: guide.name })).toBeFocused();
	expect(calls[0]).toEqual({
		kind: "review.open",
		session: expect.any(String),
		token,
		v: 1,
	});
	expect(calls[1]).toEqual(calls[0]);
	expect(
		await page.evaluate(() => JSON.stringify(sessionStorage)),
	).not.toContain(token);
	await expect(page.locator("legend strong")).toHaveCount(0);
	await expect(
		page.getByRole("group", { name: /Escape preserves/ }),
	).toBeVisible();
	await expect(button(page, "Send feedback")).toBeDisabled();
	await page.keyboard.press(tab);
	await page.keyboard.press("Space");
	await page.keyboard.press(tab);
	await page.keyboard.press("ArrowRight");
	await expect(page.getByText("2 of 2 reviewed")).toBeVisible();
	await page.screenshot({ path: info.outputPath("guest.png") });
	await page.emulateMedia({ colorScheme: "dark" });
	await page.setViewportSize({ height: 780, width: 320 });
	expect(
		await page.evaluate(() => document.body.scrollWidth),
	).toBeLessThanOrEqual(320);
	await page.screenshot({
		fullPage: true,
		path: info.outputPath("guest-narrow.png"),
	});
	await button(page, "Send feedback").press("Enter");
	await expect(page.getByText(/^Pending/)).toBeVisible();
	await expect(page.getByRole("radio").first()).toBeDisabled();
	await button(page, "Retry sending").press("Enter");
	await expect(page.getByText(/historical/)).toBeVisible();
	await expect(page.getByText(receipt)).toBeVisible();
	expect(calls[2]).toEqual({
		...calls[0],
		answers: [
			{ criterion: "c1", result: "passed" },
			{ criterion: "c2", result: "failed" },
		],
		kind: "review.feedback",
		review,
		snapshot: 7,
		submission: expect.any(String),
	});
	expect(calls[3]).toEqual(calls[2]);
});

test("unknown fields cannot add instructions or controls to a guest review", async ({
	page,
}) => {
	await page.clock.setFixedTime(now);
	await viewer(page, () => ({
		...snapshot,
		extra: "Private reference",
		review,
	}));
	await button(page, "Open review").press("Enter");
	await expect(page.getByRole("status")).toContainText("incompatible");
	await expect(page.getByRole("radio")).toHaveCount(0);
	await expect(page.locator("body")).not.toContainText("Private reference");
});
test("expiry removes long content and stops guest submissions", async ({
	page,
}) => {
	await page.clock.install({ time: now });
	await page.setViewportSize({ height: 720, width: 320 });
	const calls: unknown[] = [];
	await viewer(page, (request) => {
		calls.push(request);
		return {
			...snapshot,
			criteria: [{ criterion: "c1", expected: "a".repeat(500) }],
			review,
			title: "b".repeat(200),
		};
	});
	await button(page, "Open review").click();
	await page.getByRole("radio", { name: "Uncertain" }).check();
	expect(
		await page.evaluate(() => document.body.scrollWidth),
	).toBeLessThanOrEqual(320);
	await page.clock.fastForward("06:00:01");
	await expect(
		page.getByRole("heading", { name: "Review expired" }),
	).toBeFocused();
	await expect(page.getByRole("radio")).toHaveCount(0);
	expect(calls).toHaveLength(1);
});

test("local author previews, checks the guest inbox and revokes an invitation", async ({
	page,
}, info) => {
	const url = process.env.UMPIRE_PREVIEW_URL;
	if (!url) throw new Error("Dashboard fixture unavailable.");
	await page.clock.setFixedTime(now);
	let task = "";
	const issued: Record<string, unknown>[] = [];
	let enabled = false;
	let revoked = false;
	const origin = "https://review.example.test";
	const digest = "d".repeat(64);
	await page.route("**/tool", async (route) => {
		const response = await route.fetch();
		const json = await response.json();
		const { name } = route.request().postDataJSON();
		if (name === "umpire_show_dashboard")
			json._meta = {
				...json._meta,
				verificationLibrary: true,
				verificationReview: enabled,
			};
		if (name === "umpire_dashboard_item") {
			task = json.structuredContent.data.id;
			json.structuredContent.data.guides = [guide];
		}
		await route.fulfill({ json });
	});
	await page.route("**/verification/library", async (route) => {
		const fixture = "Print Studio";
		const entry = {
			...guide,
			fixture,
			journeys: [guide.name],
			latest: true,
			recordedAt: now.toISOString(),
			task,
			title: "Prepare the colour proof",
		};
		const version = {
			outline: { environment: "Test", fixture, journeys: [], role: "Designer" },
			results: [],
		};
		return route.fulfill({
			json:
				route.request().postDataJSON().action === "library"
					? { entries: [entry], targets: [] }
					: version,
		});
	});
	await page.route("**/verification/review", async (route) => {
		const request = route.request().postDataJSON();
		expect(request).toMatchObject({ guideId: guide.guideId, task });
		const { expires } = snapshot;
		switch (request.action) {
			case "inbox": {
				const feedback = [
					{
						answers: [
							{ expected: snapshot.criteria[0].expected, result: "failed" },
						],
						receipt,
						status: "historical",
					},
				];
				const invitation = {
					expires,
					feedback,
					review,
					revoked,
					snapshot: snapshot.snapshot,
				};
				return route.fulfill({
					json: { invitations: issued.length ? [invitation] : [] },
				});
			}
			case "preview":
				return request.summary === "private"
					? route.fulfill({ status: 403 })
					: route.fulfill({
							json: { ...snapshot, digest, origin, summary: request.summary },
						});
			case "issue":
				issued.push(request);
				return route.fulfill({
					json: { expires, review, url: `${origin}/#${token}` },
				});
			case "revoke":
				revoked = request.review === review;
				return route.fulfill({ json: { revoked } });
			default:
				throw new Error("Unexpected action");
		}
	});
	await page.goto(url);
	const card = page.getByRole("button", {
		name: /Task .*Prepare the colour proof/,
	});
	const share = button(page, `Share review · ${guide.name}`);
	await card.press("Enter");
	await expect(page.getByText(guide.name, { exact: true })).toBeVisible();
	await expect(share).toHaveCount(0);
	enabled = true;
	await page.reload();
	await card.press("Enter");
	await share.press("Enter");
	const dialog = page.getByRole("dialog", { name: "Share review" });
	await expect(dialog).toContainText("No invitations");
	const summary = dialog.getByRole("textbox");
	await summary.fill("private");
	await button(page, "Preview invitation").click();
	await expect(dialog.getByRole("status")).toContainText("Preview unavailable");
	await summary.fill(snapshot.summary);
	await button(page, "Preview invitation").click();
	await expect(dialog).toContainText(origin);
	await expect(dialog).toContainText(snapshot.criteria[1].expected);
	await expect(dialog.locator("li strong")).toHaveCount(0);
	await page.screenshot({ path: info.outputPath("author-preview.png") });
	await summary.fill("Revised");
	await expect(button(page, "Create review link")).toHaveCount(0);
	expect(issued).toEqual([]);
	await button(page, "Preview invitation").press("Enter");
	await button(page, "Create review link").press("Enter");
	await expect(button(page, "Copy review link")).toBeFocused();
	expect(issued).toEqual([
		{
			action: "issue",
			digest,
			expires: snapshot.expires,
			guideId: guide.guideId,
			summary: "Revised",
			task,
		},
	]);
	await expect(dialog).not.toContainText(token);
	await page.evaluate(() =>
		Object.defineProperty(navigator, "clipboard", {
			value: {
				writeText: async () => {
					throw new Error();
				},
			},
		}),
	);
	await button(page, "Copy review link").press("Enter");
	await expect(page.getByRole("textbox", { name: "Review link" })).toHaveValue(
		`${origin}/#${token}`,
	);
	await page.keyboard.press("Escape");
	await expect(share).toBeFocused();
	await page.emulateMedia({ colorScheme: "dark" });
	await page.setViewportSize({ height: 740, width: 320 });
	await share.press("Enter");
	await expect(dialog).toContainText("Received · Historical build");
	await expect(dialog).toContainText(receipt);
	expect(
		await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
	).toBeLessThanOrEqual(1);
	await page.screenshot({ path: info.outputPath("author-inbox.png") });
	await button(page, "Revoke link").press("Enter");
	await expect(dialog).toContainText("Link revoked");
	await expect(dialog).toContainText(receipt);
	await expect(button(page, "Revoke link")).toHaveCount(0);
	expect(revoked).toBe(true);
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await button(page, "Verification library").press("Enter");
	await page.locator(".library-entry summary").press("Enter");
	await button(page, "Share review").press("Enter");
	await expect(dialog).toContainText(receipt);
	await page.keyboard.press("Escape");
	await expect(button(page, "Share review")).toBeFocused();
});
