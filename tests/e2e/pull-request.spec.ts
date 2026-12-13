import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

const github = "https://github.com/example/umpire/pull/123";
const native = new URL("codex://code-review");
native.searchParams.set("pullRequest", github);

for (const {
	name,
	platform,
	rejectNative,
	withLocation,
	expected,
	batch = false,
} of [
	{
		expected: [native.href],
		name: "requests native review without a changed-line anchor",
		platform: "desktop",
		rejectNative: false,
		withLocation: false,
	},
	{
		expected: [native.href, github],
		name: "uses GitHub when the desktop host rejects native review",
		platform: "desktop",
		rejectNative: true,
		withLocation: true,
	},
	{
		expected: [github],
		name: "only uses GitHub in a web host",
		platform: "web",
		rejectNative: false,
		withLocation: true,
	},
	{
		batch: true,
		expected: [native.href],
		name: "keeps the selected PR expanded and focused after a failed poll and reordered batch",
		platform: "desktop",
		rejectNative: false,
		withLocation: false,
	},
]) {
	test(`the inline PR button ${name}`, {
		tag: ["@umpire-delivery", "@umpire-review-link"],
	}, async ({ page }) => {
		const title =
			platform === "web" ? "Fixture PR <em>draft</em>" : "Fixture PR";
		const html = await readFile(
			join(
				process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
				"dist/plugin/runtime/work-item.html",
			),
			"utf8",
		);
		const opened: string[] = [];
		await page.exposeFunction("recordLink", (url: string) => {
			opened.push(url);
		});
		const fixture = "https://fixture.test/";
		await page.route("**/*", (route) => route.abort());
		await page.route(fixture, (route) =>
			route.fulfill({
				body: '<style>body{margin:0} iframe{display:block;width:100%;border:0}</style><iframe title="PR card" sandbox="allow-scripts" height="640"></iframe>',
				contentType: "text/html",
			}),
		);
		await page.setViewportSize({ height: 640, width: 840 });
		await page.clock.install();
		await page.goto(fixture);
		await page.evaluate(
			({ html, platform, rejectNative, title, withLocation, batch }) => {
				const frame = document.querySelector("iframe");
				if (!frame?.contentWindow) throw new Error("Missing PR card frame");
				const view = frame.contentWindow;
				const send = (fields: Record<string, unknown>) =>
					view.postMessage({ jsonrpc: "2.0", ...fields }, "*");
				const githubPullRequest = { number: 123, repo: "example/umpire" };
				const other = {
					author: "AnotherOwner",
					base: "main",
					body: "",
					bodyHtml: "",
					githubPullRequest: { ...githubPullRequest, number: 124 },
					head: "second",
					kind: "pull_request",
					state: "draft",
					title: "Another PR",
				};
				const current = {
					author: "ExampleOwner",
					base: "main",
					body: "",
					bodyHtml: "",
					githubPullRequest,
					head: "fix/PrintProof",
					kind: "pull_request",
					state: "open",
					title,
					...(withLocation && {
						reviewLocation: {
							line: 12,
							path: "runtime/test.ts",
							side: "right",
						},
					}),
				};
				const open = {
					...current,
					action: {
						contacts: ["@example/owners"],
						label:
							"Request code owner approval before merging the reviewed changes",
					},
				};
				const merged = {
					...current,
					body: "Merged details",
					bodyHtml: "<p>Merged details</p>",
					state: "merged",
				};
				let failNextPoll = batch;
				window.addEventListener("message", (event) => {
					if (event.source !== view) return;
					const { id, method, params } = event.data;
					if (method === "ui/initialize") {
						send({
							id,
							result: {
								hostCapabilities: { openLinks: {}, serverTools: {} },
								hostContext: { platform },
								hostInfo: { name: "chatgpt", version: "fixture" },
								protocolVersion: params.protocolVersion,
							},
						});
					} else if (method === "ui/notifications/initialized") {
						send({
							method: "ui/notifications/tool-input",
							params: {
								arguments: {
									...(batch
										? {
												items: [
													{ githubPullRequest },
													{ githubPullRequest: other.githubPullRequest },
												],
											}
										: { githubPullRequest }),
									projectRoot: "/fixture/project",
								},
							},
						});
						send({
							method: "ui/notifications/tool-result",
							params: {
								structuredContent: {
									data: batch ? { items: [open, other] } : open,
									schemaVersion: 1,
								},
							},
						});
					} else if (
						method === "tools/call" &&
						params.name === "umpire_show_pull_request"
					) {
						if (failNextPoll) {
							failNextPoll = false;
							send({ id, result: { content: [], isError: true } });
							return;
						}
						send({
							id,
							result: {
								content: [],
								structuredContent: {
									data: batch ? { items: [other, merged] } : merged,
									schemaVersion: 1,
								},
							},
						});
					} else if (method === "ui/open-link") {
						const host = window as Window & {
							recordLink?: (url: string) => Promise<void>;
						};
						void host.recordLink?.(params.url);
						const isError =
							rejectNative && new URL(params.url).protocol === "codex:";
						send({ id, result: isError ? { isError } : {} });
					}
				});
				frame.srcdoc = html;
			},
			{ batch, html, platform, rejectNative, title, withLocation },
		);
		const card = page.frameLocator('iframe[title="PR card"]');
		const article = card.getByRole("article", { name: title });
		await expect(article.getByRole("heading", { name: title })).toHaveText(
			title,
		);
		await expect(article.getByText("PR #123", { exact: true })).toBeVisible();
		const link = article.getByRole("link", { name: /Review changes/ });
		await expect(link).toHaveAttribute("href", github);
		await expect(link).toHaveAttribute("target", "_blank");
		await expect(link).toHaveAttribute("rel", "noopener noreferrer");
		const disclosure = article.getByRole("button", {
			name: "Details for PR #123",
		});
		await expect(disclosure).toHaveAttribute("aria-expanded", String(!batch));
		await expect(
			article.getByText("Request code owner approval"),
		).toBeVisible();
		await expect(article.getByText("@example/owners")).toBeVisible();
		const main = article.getByRole("link", { exact: true, name: "main" });
		if (batch) {
			await expect(main).toBeHidden();
			const other = card.getByRole("article", { name: "Another PR" });
			await expect(
				other.getByRole("link", { name: /Review changes/ }),
			).toBeVisible();
			await expect(
				other.getByRole("button", { name: "Details for PR #124" }),
			).toHaveAttribute("aria-expanded", "false");
			await disclosure.press("Enter");
		}
		if (rejectNative) {
			await expect(article.locator("dt")).toHaveText(["Author", "Branches"]);
			await expect(main).toHaveAttribute(
				"href",
				"https://github.com/example/umpire/tree/main",
			);
			await expect(article.getByText("ExampleOwner")).toBeVisible();
			await expect(article.getByText("fix/PrintProof")).toBeVisible();
			for (const field of await article.locator("dt,dd").all()) {
				await expect(field).toHaveCSS("text-transform", "none");
				await expect(field).toHaveCSS("font-size", "12px");
				await expect(field).toHaveCSS("line-height", "18px");
			}
			for (const width of [320, 1440]) {
				await page.emulateMedia({
					colorScheme: width === 320 ? "dark" : "light",
				});
				await page.setViewportSize({ height: 640, width });
				await article.screenshot({
					path: test.info().outputPath(`pr-metadata-${width}.png`),
				});
				expect(
					await article.evaluate((el) => el.scrollWidth <= el.clientWidth),
				).toBe(true);
			}
		}
		await link.click();
		await expect
			.configure({ soft: true })
			.poll(() => opened)
			.toEqual(expected);
		await test.info().attach("host-link-requests", {
			body: JSON.stringify(opened),
			contentType: "application/json",
		});
		const stale = card.locator("#inline-stale");
		if (batch) {
			await main.focus();
			await page.clock.fastForward(65000);
			await expect(stale).toContainText("Could not refresh");
			await expect(stale).toBeVisible();
			await expect(main).toBeFocused();
		}
		await page.clock.fastForward(65000);
		const terminal = article.getByRole("link", { name: /View PR/ });
		await expect(terminal).toBeVisible();
		await expect(article.getByText("Merged", { exact: true })).toBeVisible();
		await expect(article.getByText("Request code owner approval")).toHaveCount(
			0,
		);
		const body = article.getByText("Merged details", { exact: true });
		if (batch) {
			await expect(stale).toBeHidden();
			await expect(card.getByRole("article").first()).toHaveAccessibleName(
				"Another PR",
			);
			await expect(main).toBeFocused();
			await expect(body).toBeVisible();
			await expect(
				card
					.getByRole("article", { name: "Another PR" })
					.getByRole("button", { name: "Details for PR #124" }),
			).toHaveAttribute("aria-expanded", "false");
			await disclosure.press("Space");
		}
		await expect(body).toBeHidden();
		const height = () => article.evaluate((el) => el.clientHeight);
		const collapsed = await height();
		await disclosure.press("Enter");
		await expect(body).toBeVisible();
		await expect(article.locator("dt")).toHaveText(["Author", "Branches"]);
		expect(await height()).toBeGreaterThan(collapsed);
		await expect(disclosure).toBeFocused();
		await disclosure.press("Space");
		expect(await height()).toBe(collapsed);
		await terminal.click();
		await expect.poll(() => opened).toEqual([...expected, github]);
	});
}
