import { execFileSync } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { build } from "esbuild";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";
import viewports from "../../skills/umpire/assets/screenshot-viewports.json" with {
	type: "json",
};

function previewURL() {
	const url = process.env.UMPIRE_PREVIEW_URL;
	if (!url) throw new Error("The dashboard fixture did not start.");
	return url;
}
async function openBoard(page: Page) {
	const url = previewURL();
	await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
	await page.goto(url);
	const app = page;
	await expect(
		app.getByRole("heading", { name: "Print Studio" }),
	).toBeVisible();
	return app;
}

type LocalTracker = {
	cli: (root: string, ...args: string[]) => string;
	projectRoot: string;
	client: Client;
	track: (...args: string[]) => { id: string };
	registerProject: (root: string) => void;
	mount: (
		name: string,
		args: Record<string, unknown>,
	) => Promise<ReturnType<Page["frameLocator"]>>;
};

async function expectCenteredWidget(app: ReturnType<Page["frameLocator"]>) {
	const parent = app.locator("#dashboard");
	const bounds = await parent.evaluate((el) => {
		const panel = el.querySelector("#inline-item");
		if (!panel) throw new Error("Missing inline widget");
		const card = panel.getBoundingClientRect();
		return {
			height: el.getBoundingClientRect().height,
			imbalance: Math.abs(
				card.top - (Math.max(innerHeight, el.clientHeight) - card.bottom),
			),
		};
	});
	expect(bounds.height).toBeGreaterThanOrEqual(200);
	expect(bounds.imbalance).toBeLessThanOrEqual(1);
}

async function expectResizingDisclosure(page: Page, panel: Locator) {
	const toggle = panel.getByRole("button", { name: /details/i });
	const frame = page.locator("iframe");
	await expect(panel.locator(".inline-heading")).toHaveCSS("font-size", "17px");
	await expect(panel.locator(".inline-reference")).toHaveCSS(
		"font-size",
		"12px",
	);
	await expect(panel.locator(".state-badge")).toHaveCSS("font-size", "12px");
	await expect
		.poll(() => frame.evaluate((el) => el.style.height))
		.toMatch(/^\d+px$/);
	const panelSize = () =>
		panel.evaluate((el) => ({
			height: el.clientHeight,
			width: el.clientWidth,
		}));
	const hostHeight = () => frame.evaluate((el) => el.clientHeight);
	const collapsed = await panelSize();
	const collapsedHost = await hostHeight();
	await expect(toggle).toHaveAttribute("aria-expanded", "false");

	await toggle.press("Enter");
	await expect(toggle).toHaveAttribute("aria-expanded", "true");
	const detail = panel.getByRole("region", { name: /details/i });
	await expect(detail).toHaveCSS("opacity", "1");
	const expanded = await panelSize();
	expect(expanded.width).toBe(collapsed.width);
	expect(expanded.height).toBeGreaterThan(collapsed.height);
	await expect.poll(hostHeight).toBeGreaterThan(collapsedHost);
	await expect(toggle).toBeFocused();

	expect(
		await detail.evaluate((el) => {
			const bounds = el.getBoundingClientRect();
			const card = el.closest("article");
			const header = card?.querySelector("header");
			return (
				header &&
				card &&
				header.getBoundingClientRect().bottom <= bounds.top &&
				bounds.bottom <= card.getBoundingClientRect().bottom &&
				card.getBoundingClientRect().bottom <= innerHeight + 1 &&
				el.scrollHeight <= el.clientHeight + 1
			);
		}),
	).toBe(true);
	await toggle.press("Space");
	await expect(detail).toBeHidden();
	expect(await panelSize()).toEqual(collapsed);
	await expect.poll(hostHeight).toBe(collapsedHost);
}

const localTest = test.extend<{ tracker: LocalTracker }>({
	tracker: async ({ page }, use) => {
		const url = previewURL();
		const scratch = await createCanonicalTempRoot("umpire-live-e2e-");
		const projectRoot = join(scratch, "main");
		const worktree = join(scratch, "linked");
		const runtime = join(
			process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
			"dist/plugin/runtime",
		);
		const env = {
			...process.env,
			PATH: `${projectRoot}:${process.env.PATH}`,
			TZ: "UTC",
			UMPIRE_DATA_DIR: join(scratch, "state"),
			UMPIRE_TRACKING_HOME: join(scratch, "tracking-home"),
			XDG_STATE_HOME: join(scratch, "operator"),
		};
		const client = new Client({ name: "live-dashboard-fixture", version: "1" });
		try {
			await mkdir(projectRoot);
			const git = (...args: string[]) =>
				execFileSync("git", args, { cwd: projectRoot, env });
			git("init", "-q", "-b", "main");
			git("config", "user.name", "Design");
			git("config", "user.email", "design@example.test");
			git(
				"-c",
				"core.hooksPath=/dev/null",
				"-c",
				"commit.gpgSign=false",
				"commit",
				"--allow-empty",
				"-qm",
				"Initial",
			);
			git("worktree", "add", "-q", "-b", "feature", worktree);
			const track = (...args: string[]) =>
				JSON.parse(
					execFileSync(
						"bun",
						[join(runtime, "cli.js"), "track", ...args, "--root", worktree],
						{ encoding: "utf8", env },
					),
				) as { id: string };
			const registerProject = (root: string) =>
				execFileSync(
					"bun",
					[join(runtime, "cli.js"), "setup", "--root", root, "--apply"],
					{ env },
				);
			await page.clock.install();
			async function mount(name: string, args: Record<string, unknown>) {
				await client.connect(
					new StdioClientTransport({
						args:
							name === "umpire_show_dashboard"
								? [
										join(runtime, "scoped-server.js"),
										"--dashboard",
										projectRoot,
									]
								: [join(runtime, "server.js")],
						command: "bun",
						cwd: projectRoot,
						env:
							name === "umpire_setup"
								? {
										...env,
										HOME: scratch,
										XDG_CONFIG_HOME: join(scratch, "config"),
									}
								: env,
					}),
				);
				const tool = (await client.listTools()).tools.find(
					(tool) => tool.name === name,
				);
				const ui = tool?._meta?.ui as { resourceUri?: string } | undefined;
				const uri = ui?.resourceUri;
				if (!uri) throw new Error("The packaged MCP tool has no view.");
				const resource = await client.readResource({ uri });
				const content = resource.contents[0];
				if (
					!content ||
					!("text" in content) ||
					typeof content.text !== "string"
				)
					throw new Error("The packaged MCP resource is missing.");
				const body = content.text;
				const host = await build({
					bundle: true,
					entryPoints: [join(import.meta.dirname, "embedded-host.mjs")],
					format: "esm",
					write: false,
				});
				await page.route(`${url}/`, (route) =>
					route.fulfill({
						body: `<style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe title="Umpire dashboard" sandbox="allow-scripts" data-tool="${name}" ${uri.includes("/dashboard/") ? "" : "data-size-to-card"}></iframe><script type="module" src="/host.js"></script>`,
						contentType: "text/html",
					}),
				);
				await page.route(`${url}/host.js`, (route) =>
					route.fulfill({
						body: host.outputFiles[0].text,
						contentType: "text/javascript",
					}),
				);
				await page.route(`${url}/view`, (route) =>
					route.fulfill({ body, contentType: "text/html" }),
				);
				await page.route(`${url}/tool`, async (route) => {
					const params = route.request().postDataJSON();
					const result = await client.callTool(
						params.name === name && !Object.keys(params.arguments).length
							? { arguments: args, name }
							: params,
					);
					await route.fulfill({ json: result });
				});
				await page.goto(url);
				return page.frameLocator('iframe[title="Umpire dashboard"]');
			}
			const cli = (root: string, ...args: string[]) =>
				execFileSync(
					"bun",
					[
						join(runtime, "cli.js"),
						...args,
						...(args[0] === "worktree" && args[1] === "name"
							? []
							: ["--root", root]),
					],
					{ cwd: root, encoding: "utf8", env, stdio: "pipe" },
				);
			await use({ cli, client, mount, projectRoot, registerProject, track });
		} finally {
			await client.close();
			await rm(scratch, { force: true, recursive: true });
		}
	},
});

async function holdTool(page: Page) {
	let resume!: () => void;
	const held = new Promise<void>((resolve) => {
		resume = resolve;
	});
	const started = page.waitForRequest(`${previewURL()}/tool`);
	await page.route(
		`${previewURL()}/tool`,
		async (route) => {
			await held;
			await route.fallback();
		},
		{ times: 1 },
	);
	return { resume, started };
}

localTest(
	"inline inbox waits for content and only offers project selection on request",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }) => {
		const app = await tracker.mount("umpire_pending_actions", {
			projectRoot: tracker.projectRoot,
		});
		const empty = app.getByRole("heading", {
			name: "No requests waiting for you.",
		});
		await expect(empty).toBeVisible();
		const tool = `${previewURL()}/tool`;
		const { resume } = await holdTool(page);
		await page.reload();
		const loading = app.locator("#widget-loading");
		await expect(loading).toBeVisible();
		await expect(app.locator("#dashboard")).toHaveAttribute(
			"aria-busy",
			"true",
		);
		await expect(app.locator(".appbar")).toBeHidden();
		await expect(app.locator("#connection")).toBeHidden();
		resume();
		await expect(empty).toBeVisible();
		await expect(loading).toBeHidden();
		await expect(app.locator(".empty-inbox .wordmark")).toBeVisible();
		await expectCenteredWidget(app);
		await page.evaluate(() => window.dispatchEvent(new Event("start-tool")));
		await expect(loading).toBeVisible();
		await page.evaluate(() => window.dispatchEvent(new Event("cancel-tool")));
		await expect(loading).toBeHidden();
		await expect(app.locator("#connection")).toContainText("cancelled");
		await page.route(
			tool,
			(route) => route.fulfill({ json: { content: [], isError: true } }),
			{ times: 1 },
		);
		await page.reload();
		await expect(app.locator("#connection")).toContainText(
			"Could not display this widget",
		);
		await expect(app.locator(".appbar")).toBeHidden();
		await page.route(
			tool,
			(route) =>
				route.fulfill({
					json: {
						content: [],
						structuredContent: {
							projects: [{ name: "Studio", root: tracker.projectRoot }],
							selectProject: true,
						},
					},
				}),
			{ times: 1 },
		);
		await page.reload();
		await expect(app.getByRole("combobox", { name: "Project" })).toBeVisible();
		await expect(loading).toBeHidden();
	},
);

const confirmation = {
	component: "ConfirmationRequest",
	data: { operation: "Print a proof", target: "Studio A" },
};

for (const outcome of ["sent", "declined", "unsupported"]) {
	localTest(
		`inline confirmation follows up in chat once (${outcome})`,
		{ tag: "@umpire-delivery" },
		async ({ page, tracker }) => {
			const messages: unknown[] = [];
			if (outcome !== "unsupported")
				await page.exposeFunction("sendChatMessage", (message: unknown) => {
					messages.push(message);
					return { isError: outcome === "declined" };
				});
			await page.setViewportSize({ height: 640, width: 320 });
			const app = await tracker.mount("umpire_request_action", {
				projectRoot: tracker.projectRoot,
				widget: confirmation,
			});
			const confirm = app.getByRole("button", { exact: true, name: "Confirm" });
			await expect(confirm).toBeVisible();
			const id = await app.locator(".user-action").getAttribute("data-request");
			expect(messages).toEqual([]);
			await confirm.press("Enter");
			await expect(app.locator(".state-badge")).toHaveText("Confirmed");
			await expect(app.locator("#inline-reply")).toContainText(
				outcome === "sent" ? "Reply sent to chat" : "$umpire resume",
			);
			const refresh = page.waitForResponse(
				(response) =>
					response.url() === `${previewURL()}/tool` &&
					response.request().postDataJSON().name === "umpire_show_widget",
			);
			await page.clock.fastForward(31000);
			await refresh;
			expect(messages).toEqual(
				outcome === "unsupported"
					? []
					: [
							{
								content: [
									{
										text: `$umpire Review my ConfirmationRequest response ${id} at revision 2 and follow up within existing permissions.`,
										type: "text",
									},
								],
								role: "user",
							},
						],
			);
		},
	);
}

localTest(
	"inline inbox waits for each reply before enabling the next request",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }) => {
		const { projectRoot, client } = tracker;
		const messages: unknown[] = [];
		await page.exposeFunction("sendChatMessage", (message: unknown) => {
			messages.push(message);
			return {};
		});
		const app = await tracker.mount("umpire_pending_actions", { projectRoot });
		await expect(app.locator(".empty-inbox")).toBeVisible();
		for (const target of ["Studio A", "Studio B"])
			await client.callTool({
				arguments: {
					projectRoot,
					widget: { ...confirmation, data: { ...confirmation.data, target } },
				},
				name: "umpire_request_action",
			});
		await page.reload();
		const confirm = app.getByRole("button", { exact: true, name: "Confirm" });
		await expect(confirm).toHaveCount(2);
		const delayed = await holdTool(page);
		await confirm.first().press("Enter");
		await delayed.started;
		await expect(confirm.last()).toBeDisabled();
		delayed.resume();
		await expect(confirm).toHaveCount(1);
		await expect(confirm).toBeEnabled();
		await confirm.press("Enter");
		await expect(app.locator(".empty-inbox summary")).toHaveText(
			"Recent responses · 2",
		);
		expect(messages).toHaveLength(2);
	},
);

localTest(
	"inline confirmation cannot overwrite a newer chat reply",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }) => {
		const { projectRoot, client } = tracker;
		const messages: unknown[] = [];
		await page.exposeFunction("sendChatMessage", (message: unknown) => {
			messages.push(message);
			return {};
		});
		const app = await tracker.mount("umpire_request_action", {
			projectRoot,
			widget: confirmation,
		});
		const confirm = app.getByRole("button", { exact: true, name: "Confirm" });
		await confirm.focus();
		const id = await app.locator(".user-action").getAttribute("data-request");
		const poll = await holdTool(page);
		await page.clock.fastForward(31000);
		await poll.started;
		const reply = await client.callTool({
			arguments: {
				action: { id, response: "decline", revision: 1 },
				projectRoot,
			},
			name: "umpire_answer_in_chat",
		});
		expect(reply.isError).toBeFalsy();
		await page.keyboard.press("Enter");
		await expect(app.getByText("Declined in chat")).toBeVisible();
		const complete = page.waitForResponse(
			(response) =>
				response.request().postDataJSON()?.name === "umpire_show_widget",
		);
		poll.resume();
		await complete;
		await expect(confirm).toBeHidden();
		expect(messages).toEqual([]);
	},
);

localTest(
	"inline inbox picks up an answer in chat and preserves recent responses",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }) => {
		const { projectRoot, client } = tracker;
		const app = await tracker.mount("umpire_pending_actions", { projectRoot });
		await expect(app.locator(".empty-inbox")).toBeVisible();
		await client.callTool({
			arguments: { projectRoot, widget: confirmation },
			name: "umpire_request_action",
		});
		await page.reload();
		const panel = app.locator(".user-action");
		await expect(panel).toBeVisible();
		const id = await panel.getAttribute("data-request");
		const response = await client.callTool({
			arguments: {
				action: { id, response: "confirm", revision: 1 },
				projectRoot,
			},
			name: "umpire_answer_in_chat",
		});
		expect(response.isError).toBeFalsy();
		await page.clock.fastForward(31000);
		const summary = app.locator(".empty-inbox summary");
		await expect(summary).toHaveText("Recent responses · 1");
		await summary.press("Enter");
		await expect(panel.getByText("Confirmed in chat")).toBeVisible();
		await expect(
			panel.getByRole("button", { exact: true, name: "Confirm" }),
		).toHaveCount(0);
		await page.reload();
		await expect(summary).toHaveText("Recent responses · 1");
	},
);

for (const outcome of ["sent", "declined", "replaced"]) {
	localTest(
		`empty dashboard requests the workspace only after activation (${outcome})`,
		{ tag: "@umpire-delivery" },
		async ({ page, tracker }) => {
			const messages: unknown[] = [];
			await page.exposeFunction("sendChatMessage", (message: unknown) => {
				messages.push(message);
				return { isError: outcome === "declined" };
			});
			await page.setViewportSize({ height: 640, width: 320 });
			const app = await tracker.mount("umpire_open_dashboard", {});
			const ask = app.getByRole("button", {
				name: "Ask chat to open this workspace",
			});
			await expect(ask).toBeInViewport({ ratio: 1 });
			await app.locator("#settings-open").press("Tab");
			await expect(ask).toBeFocused();
			expect(messages).toEqual([]);
			if (outcome === "replaced") {
				await page.evaluate(() =>
					window.dispatchEvent(new Event("start-tool")),
				);
				await expect(ask).toBeHidden();
				await page.keyboard.press("Enter");
				expect(messages).toEqual([]);
				return;
			}
			await ask.press("Enter");
			await expect(app.locator("#connection")).toContainText(
				outcome === "declined" ? "$umpire dashboard" : "Continue in chat",
			);
			expect(messages).toEqual([
				{
					content: [{ text: "$umpire dashboard", type: "text" }],
					role: "user",
				},
			]);
			await expect(ask).toBeHidden();
		},
	);
}

localTest(
	"drop a task into review from a narrow pinned dashboard",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }) => {
		const { client, projectRoot, track, mount } = tracker;
		const title = "Move a task into review";
		track("create", "issue", "--title", title);
		await page.setViewportSize({ height: 850, width: 450 });
		const app = await mount("umpire_open_dashboard", {});
		const projects = app.getByRole("combobox", {
			exact: true,
			name: "Project",
		});
		await expect(app.locator("#connection")).toContainText("$umpire dashboard");
		await expect(projects).toBeHidden();
		await expect(app.locator("#dashboard-settings")).toBeHidden();
		await expect(app.locator("#project-folder")).toBeHidden();
		const connected = await client.callTool({
			arguments: { projectRoot },
			name: "umpire_show_dashboard",
		});
		expect(connected.isError).not.toBe(true);
		const alternate = join(projectRoot, "..", "Alternate");
		await mkdir(alternate);
		tracker.registerProject(alternate);
		await page.reload();
		await app.locator("#settings-open").click();
		await expect(projects).toHaveValue(alternate);
		await expect(app.getByText(/\$umpire dashboard/)).toBeHidden();
		await expect(projects.locator("option")).toHaveCount(2);
		const { resume } = await holdTool(page);
		await projects.selectOption(projectRoot);
		await expect(projects).toBeDisabled();
		await page.evaluate(() => window.dispatchEvent(new Event("cancel-tool")));
		await expect(projects).toBeEnabled();
		await expect(projects).toHaveValue(alternate);
		resume();
		await projects.selectOption(projectRoot);
		await expect(app.locator("#change-project")).toHaveValue(projectRoot);
		await app.getByLabel("Show on board").uncheck();
		const source = app
			.getByRole("region", { exact: true, name: "Ready" })
			.getByText(title);
		const review = app.getByRole("region", {
			exact: true,
			name: "Needs Review",
		});
		await source.scrollIntoViewIfNeeded();
		const start = await source.boundingBox();
		if (!start) throw new Error("The drag source is outside the viewport.");
		const y = start.y + start.height / 2;
		await page.mouse.move(start.x + start.width / 2, y);
		await page.mouse.down();
		// Release over the visible review lane, clear of edge auto-scroll.
		await page.mouse.move(400, y);
		await page.mouse.up();
		await expect(review.getByText(title)).toBeVisible();
		const saved = await client.callTool({
			arguments: { projectRoot },
			name: "umpire_dashboard_refresh",
		});
		expect(saved.structuredContent).toMatchObject({
			data: { items: [{ stage: "in-review", title }] },
		});
	},
);

localTest(
	"main previews local pull request changes from a linked worktree",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }) => {
		const { track, mount } = tracker;
		const app = await mount("umpire_show_dashboard", {});
		await app.getByLabel("Show on board").uncheck();
		const pullTitle = "Review the offline change";
		const review = app.getByRole("region", {
			exact: true,
			name: "Needs Review",
		});
		const pull = track(
			"create",
			"pull_request",
			"--base",
			"main",
			"--head",
			"feature",
			"--title",
			pullTitle,
		);
		await page.clock.fastForward(16000);
		const card = review.getByRole("button", { name: new RegExp(pullTitle) });
		await expect(card).toContainText("Local only");
		await expect(
			card.getByTitle("Pull request", { exact: true }),
		).toBeVisible();
		await page.setViewportSize({ height: 989, width: 862 });
		const badge = card.locator(".type-icon");
		expect(
			await badge.evaluate((icon) => {
				const text = document.createRange();
				text.selectNodeContents(icon);
				const box = icon.getBoundingClientRect();
				const glyphs = [...text.getClientRects()];
				return (
					glyphs.length === 1 &&
					glyphs.every(
						(line) =>
							line.left >= box.left &&
							line.right <= box.right &&
							line.top >= box.top &&
							line.bottom <= box.bottom,
					)
				);
			}),
		).toBe(true);
		track("edit", pull.id, "--merged");
		await page.clock.fastForward(16000);
		await expect(card).toHaveCount(0);
		await app.getByRole("button", { name: /Archive/ }).click();
		await app
			.getByRole("region", { name: "Completed work" })
			.getByRole("button", { name: new RegExp(pullTitle) })
			.click();
		await expect(
			app
				.getByRole("dialog", { name: pullTitle })
				.getByText("Merged", { exact: true }),
		).toBeVisible();
	},
);

localTest(
	"the Codex Open entry selects the most recent project and can switch",
	{ tag: ["@umpire-delivery", "@umpire-native-projects"] },
	async ({ page, tracker }, info) => {
		const alternate = join(tracker.projectRoot, "..", "Print studio");
		await mkdir(alternate);
		tracker.registerProject(tracker.projectRoot);
		tracker.registerProject(alternate);
		const app = await tracker.mount("umpire_open_dashboard", {});
		const project = app.locator("#change-project");
		await expect(project).toHaveValue(alternate);
		await expect(project.locator("option")).toHaveText([
			"Print studio",
			"main",
		]);
		await expect(
			app.getByRole("heading", { name: "Work board" }),
		).toBeVisible();
		await app.locator("#settings-open").click();
		await project.selectOption(tracker.projectRoot);
		await expect(project).toHaveValue(tracker.projectRoot);
		await page.reload();
		await expect(project).toHaveValue(tracker.projectRoot);
		await expect(
			app.getByRole("heading", { name: "Work board" }),
		).toBeVisible();
		await app
			.locator("#dashboard")
			.screenshot({ path: info.outputPath("codex-project-selected.png") });
	},
);

localTest(
	"the inline workload summary shows all open rows after closed dated work",
	{ tag: ["@umpire-delivery", "@umpire-workload-summary"] },
	async ({ page, tracker }, info) => {
		const now = Date.now();
		const date = (offset: number) =>
			new Date(now + offset * 86_400_000).toISOString().slice(0, 10);
		async function create(
			title: string,
			dueDate: string | null,
			state = "open",
		) {
			const path = join(tracker.projectRoot, "plan.json");
			await writeFile(path, JSON.stringify({ dueDate, stage: "in-review" }));
			return tracker.track(
				"create",
				"issue",
				"--title",
				title,
				"--planning-file",
				path,
				"--state",
				state,
			).id;
		}
		const first = await create("Completed registered print", date(0));
		tracker.track("edit", first, "--state", "closed");
		for (let index = 1; index < 12; index++) {
			await create(`Previously closed print ${index}`, date(0), "closed");
		}
		for (let index = 1; index <= 19; index++) {
			await create(`Open print ${index}`, date(0));
		}
		await create("Overdue registration proof", date(-7));
		await create("Upcoming paper order", date(7));
		const unscheduled = await create("Unscheduled ink order", null);

		await page.setViewportSize({ height: 900, width: 1440 });
		const app = await tracker.mount("umpire_show_summary", {
			projectRoot: tracker.projectRoot,
		});
		await expect(
			app.getByRole("heading", { name: "Workload summary" }),
		).toBeVisible();
		await expect(app.getByText("main · UTC")).toBeVisible();
		const today = app.getByRole("region", { name: "Today" });
		await expect(
			today.getByText("31 due today, including 12 already closed."),
		).toBeVisible();
		await expect(today.locator("summary")).toHaveText([
			"Still open 19",
			"Completed today 1",
		]);
		await today.getByText("Completed today", { exact: false }).click();
		await expect(today.getByText("Completed registered print")).toBeVisible();
		await today.getByText("Completed today", { exact: false }).click();
		const week = app.getByRole("region", { name: "This week" });
		await expect(
			week.getByText("31 due this week, including 12 already closed."),
		).toBeVisible();
		await expect(week.locator("summary")).toHaveText([
			"Still open 19",
			"Completed this week 1",
		]);
		const completed = week.getByText("Completed this week", { exact: false });
		await completed.click();
		await expect(week.getByText("Completed registered print")).toBeVisible();
		await completed.click();
		const other = app.getByRole("region", { name: "Other work" });
		for (const [label, title] of [
			["Overdue", "Overdue registration proof"],
			["Due after this week", "Upcoming paper order"],
			["Unscheduled", "Unscheduled ink order"],
		]) {
			const disclosure = other.locator("summary").filter({ hasText: label });
			await disclosure.click();
			await expect(other.getByText(title, { exact: true })).toBeVisible();
			if (label === "Unscheduled") {
				const caption = other.getByText(
					new RegExp(`U-${unscheduled.slice(0, 8).toUpperCase()}`),
				);
				await expect(caption).toBeVisible();
				await expect(caption).toContainText("Needs Review");
				await expect(caption).toHaveCSS("line-height", "18px");
			}
			await disclosure.click();
		}
		await app
			.locator("main")
			.screenshot({ path: info.outputPath("workload-summary-wide.png") });
		await page.setViewportSize({ height: 900, width: 320 });
		const frame = page.locator("iframe");
		const height = () => frame.evaluate((element) => element.clientHeight);
		await expect.poll(height).toBeGreaterThan(250);
		const collapsedHeight = await height();
		const open = week.locator("summary").filter({ hasText: "Still open" });
		await open.focus();
		await open.press("Space");
		await expect(week.getByRole("listitem")).toHaveCount(19);
		await expect(
			week.getByText("Open print 19", { exact: true }),
		).toBeVisible();
		await expect(open).toBeFocused();
		await expect.poll(height).toBeGreaterThan(collapsedHeight);
		await expect
			.poll(() =>
				app.locator("main").evaluate((element) => element.scrollWidth),
			)
			.toBeLessThanOrEqual(320);
		await app
			.locator("main")
			.screenshot({ path: info.outputPath("workload-summary-narrow.png") });
	},
);

localTest(
	"multi-turn delivery keeps the chat, task cards and first edits on their recorded branches",
	{ tag: "@umpire-delivery" },
	async ({ tracker, page }) => {
		const { projectRoot: root, cli, client } = tracker;
		const git = (...args: string[]) =>
			execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
		git("remote", "add", "origin", "https://github.com/example/print.git");
		const base = git("rev-parse", "HEAD");
		git("update-ref", "refs/remotes/origin/main", base);
		const session = ["--session", "codex:print-review"];
		const list = () =>
			JSON.parse(cli(root, "track", "list", ...session)).map(
				(x: { id: string }) => x.id,
			);
		const find = (title: string) =>
			JSON.parse(cli(root, "track", "find", title));
		const create = (title: string) =>
			tracker.track(
				"create",
				"issue",
				"--local-only",
				"--title",
				title,
				...session,
			).id;
		const checkout = (id: string, run: string) => {
			const { branch, directory } = JSON.parse(
				cli(
					root,
					"worktree",
					"name",
					"--ticket",
					id,
					"--type",
					"fix",
					"--description",
					run,
				),
			);
			const path = join(root, "..", directory);
			const start = () =>
				JSON.parse(
					cli(
						root,
						"worktree",
						"start",
						"--repo",
						"example/print",
						"--remote",
						"origin",
						"--workflow",
						"delivery",
						"--base",
						base,
						"--branch",
						branch,
						"--path",
						path,
						"--run",
						run,
					),
				);
			expect(start().resumed).toBe(false);
			const args = ["--run", run, ...session];
			const begin = (key: string) =>
				JSON.parse(
					cli(path, "track", "start", key, ...args, "--require-merge"),
				);
			expect(begin(id)).toMatchObject({
				branch,
				id,
				projectRoot: path,
				ready: true,
			});
			return { args, begin, branch, path, start };
		};
		const card = async (
			id: string,
			kind: "task" | "pull_request",
			state: string,
		) => {
			const result = await client.callTool({
				arguments: { id, projectRoot: root },
				name: `umpire_show_${kind}`,
			});
			expect(result.structuredContent).toMatchObject({ data: { id, state } });
			expect(JSON.stringify(result.structuredContent)).not.toContain(
				session[1],
			);
		};

		expect(find("Keep filter")).toEqual([]);
		expect(list()).toEqual([]);
		const first = create("Keep filter");
		expect(
			JSON.parse(cli(root, "track", "show", first)).local.sessions,
		).toEqual([session[1]]);
		const app = await tracker.mount("umpire_show_task", {
			id: first,
			projectRoot: root,
		});
		await expect(
			app.getByRole("heading", { name: "Keep filter" }),
		).toBeVisible();
		expect(
			JSON.parse(cli(root, "track", "start", first, "--in-place", ...session))
				.ready,
		).toBe(true);
		const a = checkout(first, "filter");
		expect(
			JSON.parse(cli(root, "track", "show", first)).local.implementation,
		).toEqual({
			branch: a.branch,
			requireMerge: true,
			run: "filter",
			session: session[1],
		});
		await writeFile(join(a.path, "filter.txt"), "saved");
		expect(git("status", "--short")).toBe("");
		expect(find("Keep filter")[0].id).toBe(first);
		const revised = JSON.parse(
			cli(
				root,
				"track",
				"edit",
				first,
				"--local-only",
				"--title",
				"Keep filter on reload",
				...session,
			),
		);
		expect(a.start().resumed).toBe(true);
		expect(a.begin(first).revision).toBe(revised.revision);
		expect(list()).toEqual([first]);
		const finish = () =>
			cli(
				a.path,
				"track",
				"finish",
				first,
				...a.args,
				"--local-only",
				"--if-revision",
				String(revised.revision),
				"--verified",
				"--accepted",
			);
		expect(finish).toThrow(/delivery/);

		const second = create("Print address labels");
		await card(second, "task", "open");
		expect(() => a.begin(second)).toThrow(/branch/);
		const b = checkout(second, "labels");
		expect(() => b.begin(first)).toThrow(/original/);
		expect(() => cli(root, "track", "start", first, ...a.args)).toThrow(
			/checkout/,
		);
		await writeFile(join(b.path, "labels.txt"), "labels");
		expect(git("-C", a.path, "status", "--short")).toBe("?? filter.txt");
		expect(git("-C", b.path, "status", "--short")).toBe("?? labels.txt");
		const pr = tracker.track(
			"create",
			"pull_request",
			"--local-only",
			"--title",
			"Fix filter",
			"--head",
			a.branch,
			"--base",
			"main",
			"--draft",
			...session,
		).id;
		await card(pr, "pull_request", "open");
		expect(finish).toThrow(/delivery/);
		tracker.track("edit", pr, "--ready", "--local-only", ...session);
		tracker.track("edit", pr, "--merged", "--local-only", ...session);
		await card(pr, "pull_request", "closed");
		expect(finish).toThrow(/delivery/);
		git("-C", a.path, "add", "filter.txt");
		git(
			"-C",
			a.path,
			"-c",
			"core.hooksPath=/dev/null",
			"-c",
			"commit.gpgSign=false",
			"commit",
			"-qm",
			"Filter",
		);
		expect(finish).toThrow(/delivery/);
		const repo = { full_name: "example/print", id: 401 };
		const remote = {
			base: { ref: "main", repo },
			body: "",
			draft: false,
			head: {
				ref: a.branch,
				repo,
				sha: git("-C", a.path, "rev-parse", "HEAD"),
			},
			id: 942,
			merged: true,
			milestone: null,
			number: 42,
			state: "closed",
			title: "Fix filter",
		};
		const gh = join(root, "gh");
		await writeFile(
			gh,
			`#!/bin/sh
[ "$5" = GET ] || exit 1
case "$6" in
user) echo '{"login":"design","email":"design@example.test","type":"User"}' ;;
repos/example/print) echo '${JSON.stringify(repo)}' ;;
repos/example/print/pulls/42) echo '${JSON.stringify(remote)}' ;;
*) exit 1 ;;
esac
`,
			{ mode: 0o700 },
		);
		cli(
			root,
			"track",
			"bind",
			pr,
			"--target",
			"github",
			"--repo",
			"example/print",
			"--key",
			"42",
		);
		await rm(gh);
		git("config", "status.showUntrackedFiles", "no");
		const extra = join(a.path, "untracked.txt");
		await writeFile(extra, "not delivered");
		expect(finish).toThrow(/delivery/);
		await rm(extra);
		await writeFile(join(a.path, "filter.txt"), "pending changes");
		expect(finish).toThrow(/delivery/);
		await writeFile(join(a.path, "filter.txt"), "saved");
		expect(JSON.parse(finish()).showTask).toEqual({
			id: first,
			projectRoot: a.path,
		});
		await card(first, "task", "closed");
		await page.clock.fastForward(16000);
		await expect(app.locator("#inline-state")).toHaveText(/closed/i);
		await card(second, "task", "open");
		expect(list()).toEqual([first, second, pr]);
		expect(git("status", "--short")).toBe("");
	},
);

localTest(
	"a blocked task names its dependency before disclosure",
	{ tag: "@umpire-delivery" },
	async ({ tracker, page }, info) => {
		const dependency = tracker.track(
			"create",
			"milestone",
			"--title",
			"Prepare the proof",
		).id;
		const plan = join(tracker.projectRoot, "blocked.json");
		await writeFile(
			plan,
			JSON.stringify({ blockedBy: [dependency], stage: "blocked" }),
		);
		const { id } = tracker.track(
			"create",
			"issue",
			"--title",
			"Print the edition",
			"--planning-file",
			plan,
		);
		await page.setViewportSize({ height: 800, width: 320 });
		const app = await tracker.mount("umpire_show_task", {
			id,
			projectRoot: tracker.projectRoot,
		});
		const card = app.getByRole("article", { name: "Print the edition" });
		await expect(card.locator(".state-badge")).toHaveText("Blocked");
		await expect(
			card.getByText("Prepare the proof", { exact: true }),
		).toBeVisible();
		await card.getByRole("button", { name: /Details for/ }).click();
		await expect(card.getByText("Blocked by Prepare the proof")).toBeVisible();
		await expect(card.locator(".inline-content")).toBeHidden();
		await card.screenshot({ path: info.outputPath("blocked-task.png") });
		const result = await tracker.client.callTool({
			arguments: { id, projectRoot: tracker.projectRoot },
			name: "umpire_show_task",
		});
		const { data } = result.structuredContent as {
			data: Record<string, unknown>;
		};
		await page.locator("iframe").evaluate(
			(frame, params) => {
				(frame as HTMLIFrameElement).contentWindow?.postMessage(
					{ jsonrpc: "2.0", method: "ui/notifications/tool-result", params },
					"*",
				);
			},
			{
				...result,
				structuredContent: {
					data: {
						...data,
						bindings: [
							{ key: "42", pending: false, target: "github:example/project" },
						],
					},
					schemaVersion: 1,
				},
			},
		);
		await expect(card.getByRole("link", { name: "View task" })).toBeVisible();
		await expect(
			card.getByRole("button", { name: "Details for Task #42" }),
		).toBeFocused();
		await expect(card.locator(".inline-content")).toBeHidden();
	},
);

localTest(
	"a mounted local task collapses on close and reopens collapsed",
	{ tag: "@umpire-delivery" },
	async ({ page, tracker }, info) => {
		const title =
			"Finish the proof and check the alignment of the final printed edition";
		const body = join(tracker.projectRoot, "proof.md");
		await writeFile(body, "Check the final proof.\n\n".repeat(60));
		const planning = join(tracker.projectRoot, "metadata-plan.json");
		await writeFile(
			planning,
			JSON.stringify({
				labels: ["registration"],
				priority: "high",
				stage: "ready",
				storyPoints: 0,
				type: "task",
			}),
		);
		const { id } = tracker.track(
			"create",
			"issue",
			"--title",
			title,
			"--body-file",
			body,
			"--planning-file",
			planning,
		);
		const app = await tracker.mount("umpire_show_task", {
			id,
			projectRoot: tracker.projectRoot,
		});
		await expect(app.getByRole("heading", { name: title })).toBeVisible();
		await expectCenteredWidget(app);
		await expect(app.locator("#inline-content")).toBeVisible();
		const metadata = app.locator("#inline-content dl");
		const labels = metadata.locator("dt");
		await expect(app.locator("#inline-state")).toHaveText("Ready");
		await expect(labels).toHaveText([
			"State",
			"Assignee",
			"Priority",
			"Story points",
			"Due date",
			"Labels",
		]);
		await expect(metadata.locator("dd").nth(0)).toHaveText("Open");
		await expect(metadata.locator("dd").nth(2)).toHaveText("High");
		await expect(metadata.locator("dd").nth(3)).toHaveText("0");
		for (const width of [320, 1440]) {
			await page.setViewportSize({ height: 800, width });
			await metadata.screenshot({
				path: info.outputPath(`task-metadata-${width}.png`),
			});
			for (const label of await labels.all()) {
				await expect(label).toHaveCSS("text-transform", "none");
				await expect(label).toHaveCSS("line-height", "18px");
			}
			expect(
				await metadata.evaluate((element) => element.scrollWidth),
			).toBeLessThanOrEqual(width);
		}
		await expect(
			app.getByRole("button", { name: /^Details for Task/ }),
		).toBeVisible();
		tracker.track("edit", id, "--state", "closed");
		await page.clock.fastForward(16000);
		await expect(app.locator("#inline-state")).toHaveText(/closed/i);
		await expect(app.locator("#inline-content")).toBeHidden();
		await expect(
			app.getByRole("button", { name: /^Details for Task/ }),
		).toBeVisible();
		await page.reload();
		await expect(
			app.getByRole("button", { name: /^Details for Task/ }),
		).toBeVisible();
		await expect(app.locator("#inline-content")).toBeHidden();
		for (const width of [320, 1440]) {
			await page.setViewportSize({ height: 800, width });
			if (width === 1440) {
				await page.emulateMedia({ reducedMotion: "no-preference" });
				await expect(app.locator("#inline-content")).toHaveCSS(
					"transition-duration",
					/^0\.18s/,
				);
			}
			await page.clock.runFor(100);
			await expectCenteredWidget(app);
			await expectResizingDisclosure(
				page,
				app.getByRole("article", { name: title }),
			);
		}
	},
);

test(
	"dashboard menus expose controls, retain filters and restore keyboard focus",
	{
		tag: "@umpire-delivery",
	},
	async ({ page }, info) => {
		const app = await openBoard(page);
		const settings = app.getByRole("button", { name: "Dashboard settings" });
		const filters = app.getByRole("button", { exact: true, name: "Filters" });
		const owner = app.getByLabel("Filter by assignee");
		const grouping = app.getByLabel("Group swimlanes");
		await expect(app.getByRole("slider", { name: "Appearance" })).toBeHidden();
		await expect(owner).toBeHidden();
		await expect(filters).toHaveAccessibleDescription(/Design/);
		for (const width of [1040, 320]) {
			await page.setViewportSize({ height: 720, width });
			const sizes = await app.locator(".views button").evaluateAll((buttons) =>
				buttons.map((button) => ({
					count: parseFloat(getComputedStyle(button.children[0]).fontSize),
					height: button.getBoundingClientRect().height,
					label: parseFloat(getComputedStyle(button).fontSize),
				})),
			);
			const [board, ...secondary] = sizes;
			expect(secondary).toHaveLength(3);
			for (const view of secondary) {
				expect(view.label).toBeLessThan(board.label);
				expect(view.count).toBeLessThan(board.count);
				expect(view.height).toBeGreaterThanOrEqual(32);
			}
			await settings.press("Enter");
			await expect(
				app.getByRole("slider", { name: "Appearance" }),
			).toBeVisible();
			await expect(app.locator("#dashboard-settings")).toBeInViewport({
				ratio: 1,
			});
			await page.screenshot({ path: info.outputPath(`settings-${width}.png`) });
			await filters.press("Enter");
			await expect(app.locator("#dashboard-settings")).toBeHidden();
			await expect(app.locator("#board-filters")).toBeInViewport({ ratio: 1 });
			await page.keyboard.press("Tab");
			await expect(owner).toBeFocused();
			const scopeStyle = await app.locator("#milestone").evaluate((field) => {
				const style = getComputedStyle(field);
				return {
					appearance: style.appearance,
					arrow: style.backgroundImage,
					weight: style.fontWeight,
				};
			});
			for (const field of [owner, grouping, app.locator("#change-project")]) {
				await expect(field).toHaveCSS("background-image", scopeStyle.arrow);
				await expect(field).toHaveCSS("font-weight", scopeStyle.weight);
				await expect(field).toHaveCSS("appearance", scopeStyle.appearance);
			}
			await page.screenshot({ path: info.outputPath(`filters-${width}.png`) });
			await page.keyboard.press("Escape");
			await expect(filters).toBeFocused();
		}
		await filters.click();
		await owner.selectOption("");
		await expect(app.locator("#filter-count")).toBeHidden();
		await grouping.selectOption("owner");
		await expect(filters).toHaveAccessibleDescription(/Grouped by assignee/);
		await app.locator("#search").click();
		await expect(owner).toBeHidden();
		await app.locator("#archive").click();
		await expect(app.locator("#filter-count")).toBeHidden();
		await app.locator("#active").click();
		await expect(app.locator("#filter-count")).toHaveText("1");
		for (const view of ["overdue", "upcoming"]) {
			await page.keyboard.press("Control+k");
			await app
				.getByRole("dialog", { name: "Quick search" })
				.getByRole("button", { name: new RegExp(`Open ${view}`) })
				.click();
			await expect(app.locator(`#${view}`)).toHaveAttribute(
				"aria-pressed",
				"true",
			);
			await expect(app.locator(`#${view}`)).toBeFocused();
		}
	},
);

test("dashboard dialogs use shared motion and restore keyboard focus", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const app = await openBoard(page);
	const trigger = app.getByRole("button", {
		exact: true,
		name: "Quick search",
	});
	const dialog = app.locator("#commands");
	await trigger.press("Enter");
	await expect(dialog).toHaveAttribute("open", "");
	await expect(dialog).toHaveCSS("transition-duration", /^0\.18s/);
	await expect(dialog).toHaveCSS("opacity", "1");
	const input = dialog.getByRole("searchbox");
	await expect(input).toBeFocused();
	await input.press("Escape");
	await expect(trigger).toBeFocused();
	await expect(dialog).toBeHidden();

	const card = app.getByRole("button", {
		name: /Task .*Prepare the colour proof/,
	});
	await card.press("Enter");
	const drawer = app.getByRole("dialog", { name: "Prepare the colour proof" });
	const heading = drawer.getByRole("heading", {
		name: "Prepare the colour proof",
	});
	const details = app.locator("#detail-content");
	await expect(details).toContainText("Check the registration marks");
	await expect(drawer).toHaveCSS("opacity", "1");
	await heading.press("Escape");
	await expect(card).toBeFocused();
	await expect(details).toContainText("Check the registration marks");

	await page.emulateMedia({ reducedMotion: "reduce" });
	await trigger.press("Enter");
	await expect(dialog).toHaveCSS("transition-duration", "0s, 0s, 0s, 0s");
	await expect(input).toBeFocused();
	await input.press("Escape");
	await expect(trigger).toBeFocused();
	await expect(dialog).toBeHidden();
});

for (const kind of ["issue", "pull_request"] as const) {
	localTest(
		`two ${kind} panels start collapsed and toggle independently`,
		{
			tag: "@umpire-delivery",
		},
		async ({ page, tracker }) => {
			const repo = "example/umpire";
			execFileSync(
				"git",
				["remote", "add", "origin", `https://github.com/${repo}.git`],
				{ cwd: tracker.projectRoot },
			);
			const resource = kind === "issue" ? "issues" : "pulls";
			await writeFile(
				join(tracker.projectRoot, "gh"),
				[
					"#!/bin/sh",
					`case "$4" in repos/${repo}/${resource}/[12]) cat "record-\${4##*/}.json" ;; *) exit 1 ;; esac`,
				].join("\n"),
				{ mode: 0o755 },
			);
			const save = (number: number, title: string) =>
				writeFile(
					join(tracker.projectRoot, `record-${number}.json`),
					JSON.stringify({
						body: `[Destination ${number}](https://example.test/${number})\n\n${"Check the printed proof.\n\n".repeat(35)}`,
						number,
						state: "open",
						title,
						...(kind === "pull_request" && {
							base: { ref: "main", repo: { full_name: repo } },
							draft: false,
							head: { ref: `topic-${number}` },
							merged: false,
							user: null,
						}),
					}),
				);
			const firstTitle =
				"Review the alignment and registration of every page in the final printed proof";
			await Promise.all([save(1, firstTitle), save(2, "Card 2")]);
			const items = [1, 2].map((number) => ({
				[kind === "issue" ? "githubIssue" : "githubPullRequest"]: {
					number,
					repo,
				},
			}));
			const app = await tracker.mount(
				kind === "issue" ? "umpire_show_task" : "umpire_show_pull_request",
				{
					items,
					projectRoot: tracker.projectRoot,
				},
			);
			const first = app.getByRole("article", { name: firstTitle });
			const second = app.getByRole("article", { name: "Card 2" });
			const toggle = (panel: typeof first) =>
				panel.getByRole("button", { name: /details/i });
			await expect(first.locator(".wordmark")).toBeVisible();
			await expect(second.locator(".wordmark")).toBeHidden();
			await expect(toggle(first)).toHaveAttribute("aria-expanded", "false");
			await expect(toggle(second)).toHaveAttribute("aria-expanded", "false");
			await expectCenteredWidget(app);
			for (const [panel, number] of [
				[first, 1],
				[second, 2],
			] as const) {
				await expect(
					panel.getByRole("link", {
						name: kind === "issue" ? "View task" : "Review changes",
					}),
				).toHaveAttribute(
					"href",
					`https://github.com/${repo}/${kind === "issue" ? "issues" : "pull"}/${number}`,
				);
			}
			for (const width of [320, 1440]) {
				await page.setViewportSize({ height: 800, width });
				await page.clock.runFor(100);
				await expectResizingDisclosure(page, first);
				await expect(toggle(second)).toHaveAttribute("aria-expanded", "false");
			}
			await toggle(first).click();
			await page.keyboard.press("Tab");
			await expect(
				first.getByRole("region").locator("a").first(),
			).toBeFocused();
			await expect(
				first.getByRole("link", { name: "Destination 1" }),
			).toHaveAttribute("href", "https://example.test/1");
			await expect(toggle(second)).toHaveAttribute("aria-expanded", "false");
			await toggle(second).press("Enter");
			await expect(
				second.getByRole("link", { name: "Destination 2" }),
			).toHaveAttribute("href", "https://example.test/2");
			await toggle(first).press("Space");
			await save(1, "Refreshed card");
			await page.clock.fastForward(65_000);
			await expect(
				toggle(app.getByRole("article", { name: "Refreshed card" })),
			).toHaveAttribute("aria-expanded", "false");
			await expect(toggle(second)).toHaveAttribute("aria-expanded", "true");
			const widget = app.locator("#inline-item");
			for (const viewport of viewports) {
				await page.setViewportSize(viewport);
				await expectCenteredWidget(app);
				expect(
					await widget.evaluate((el) => el.scrollWidth <= el.clientWidth),
				).toBe(true);
				await app.locator("#dashboard").screenshot({
					path: test.info().outputPath(`batch-${kind}-${viewport.width}.png`),
				});
			}
			if (kind === "issue") {
				await writeFile(
					join(tracker.projectRoot, "record-2.json"),
					JSON.stringify({
						body: null,
						number: 2,
						state: "open",
						title: "No description",
					}),
				);
				await page.clock.fastForward(65_000);
				const empty = app.getByRole("article", { name: "No description" });
				await expect(
					empty.getByRole("link", { name: /View task/ }),
				).toBeVisible();
				await expect(
					empty.getByRole("button", { name: /Details/ }),
				).toHaveCount(0);
			}
		},
	);
}

test(
	"task details scale with the board and preserve value casing",
	{
		tag: "@umpire-delivery",
	},
	async ({ page }, info) => {
		const app = await openBoard(page);
		const brand = app.locator(".breadcrumb");
		const drawer = app.getByRole("dialog", {
			name: "Prepare the colour proof",
		});
		let previousSize = 0;
		for (const width of [320, 1199, 1600]) {
			await page.emulateMedia({
				colorScheme: width === 1199 ? "dark" : "light",
			});
			await page.setViewportSize({ height: 988, width });
			await page.evaluate(() => document.fonts.ready);
			await brand.screenshot({
				path: info.outputPath(`breadcrumb-${width}.png`),
			});
			await app
				.getByRole("region", { exact: true, name: "Ready" })
				.getByRole("button", { name: /Prepare the colour proof/ })
				.click();
			const owner = drawer.locator("dd").filter({ hasText: /^Design$/ });
			await expect(owner).toHaveCSS("text-transform", "none");
			const size = await app
				.locator("body")
				.evaluate((el) => getComputedStyle(el).fontSize);
			expect(Number.parseFloat(size)).toBeGreaterThan(previousSize);
			previousSize = Number.parseFloat(size);
			await expect(owner).toHaveCSS("font-size", size);
			await expect(drawer.locator(".description")).toHaveCSS("font-size", size);
			await expect(
				drawer.locator("li").filter({ hasText: "github:example/print-studio" }),
			).toHaveCSS("font-size", size);
			await drawer.screenshot({ path: info.outputPath(`detail-${width}.png`) });
			await expect(
				drawer.getByRole("heading", { name: "Formal verification" }),
			).toBeVisible();
			await drawer.getByText("Review inputs").press("Enter");
			await expect(
				drawer.getByRole("link", { name: "formal/Registration.lean" }),
			).toHaveAttribute(
				"href",
				`https://github.com/example/print-studio/blob/${"b".repeat(40)}/formal/Registration.lean`,
			);
			await expect(drawer.getByText(/SHA-256/)).toBeVisible();
			expect(
				await drawer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
			).toBe(true);
			await page.keyboard.press("Escape");
		}
	},
);

test("find a task, read its detail, and return to the filtered board", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const app = await openBoard(page);
	await app
		.getByRole("searchbox", { name: "Search by title, key, assignee or label" })
		.fill("colour");
	const ready = app.getByRole("region", { exact: true, name: "Ready" });
	const task = ready.getByRole("button", { name: /Prepare the colour proof/ });
	await expect(
		app.getByRole("region", { exact: true, name: "Done" }),
	).toHaveText(/No items/);
	await task.click();
	const drawer = app.getByRole("dialog", { name: "Prepare the colour proof" });
	await expect(
		drawer.getByText("Check the registration marks against the proof."),
	).toBeVisible();
	await expect(drawer.getByRole("button", { name: "Move task" })).toHaveCount(
		0,
	);
	await page.keyboard.press("Escape");
	await expect(task).toBeFocused();
	await expect(
		app.getByRole("searchbox", {
			name: "Search by title, key, assignee or label",
		}),
	).toHaveValue("colour");
	await app
		.getByRole("searchbox", { name: "Search by title, key, assignee or label" })
		.fill("");
	await expect(app.getByLabel("Filter by assignee")).toHaveValue("Design");
	const assignee = app.getByLabel("Filter by assignee");
	await app.locator("#filters-open").click();
	await assignee.click();
	await expect(
		app.getByRole("option", { exact: true, name: "Press" }),
	).toBeVisible();
	await page.keyboard.press("End");
	await page.keyboard.press("Enter");
	await expect(assignee).toBeFocused();
	await expect(assignee).toHaveValue("Press");
	await app.locator("#filters-open").click();
	await expect(
		app.locator(
			'.day:has(time[datetime="2026-11-25"]) [data-lane="closed"] dd',
		),
	).toHaveText("1");
	await expect(app.locator("#calendar-empty")).toBeHidden();
	await expect(app.locator("#calendar-count")).toHaveText("1");
	await expect(app.locator("#active-count")).toHaveText("1");
	await expect(
		app.getByRole("status").filter({ hasText: "1 task" }),
	).toHaveText("1 task");
	await expect(
		app
			.getByRole("region", { exact: true, name: "Done" })
			.getByRole("button", { name: /Deliver the first edition/ }),
	).toBeVisible();
	await app.getByRole("button", { name: /Archive/ }).click();
	await expect(app.locator("#calendar-count")).toHaveText("1");
	const archive = app.getByRole("region", { name: "Completed work" });
	await expect(
		archive.getByRole("button", { name: /Deliver the first edition/ }),
	).toBeVisible();
	await expect(
		archive.getByRole("button", { name: /Prepare the colour proof/ }),
	).toHaveCount(0);
});

test("follow the selected calendar week through a workload refresh", {
	tag: ["@umpire-delivery", "@umpire-outside-week"],
}, async ({ page }) => {
	const app = await openBoard(page);
	const week = app.getByRole("region", { name: "Due dates by day" });
	const event = week.getByRole("button", { name: /Prepare the colour proof/ });
	await expect(event).toBeVisible();
	await expect(
		app.locator('.day:has(time[datetime="2026-11-26"]) dd'),
	).toHaveText(["1", "0", "0", "0"]);
	await expect(
		app.locator('.day:has(time[datetime="2026-11-25"]) dd'),
	).toHaveText(["0", "0", "0", "0"]);
	await event.press("Enter");
	await expect(
		app.getByRole("dialog", { name: "Prepare the colour proof" }),
	).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(event).toBeFocused();
	await expect(app.getByLabel("Show on board")).toBeChecked();
	await expect(app.getByLabel("Filter by assignee")).toHaveValue("Design");
	await expect(app.locator("#sprint-ratio")).toHaveText("0 of 1 task done");
	const board = app.getByRole("region", { name: "Work board" });
	await expect(
		board.getByRole("button", { name: /Prepare the colour proof/ }),
	).toBeVisible();
	await app.getByRole("button", { name: "Next week" }).click();
	await expect(event).toHaveCount(0);
	await expect(app.locator("#sprint-ratio")).toHaveText("0 of 0 tasks done");
	await expect(
		board.getByRole("button", { name: /Prepare the colour proof/ }),
	).toHaveCount(0);
	await app.getByRole("button", { name: "This week" }).click();
	const refresh = page.waitForResponse(
		(response) =>
			response.url().endsWith("/tool") &&
			response.request().postDataJSON()?.name === "umpire_dashboard_refresh",
	);
	await app.locator("#settings-open").click();
	await app.getByRole("button", { name: "Refresh workload" }).click();
	expect((await refresh).ok()).toBe(true);
	await expect(event).toBeVisible();
	await expect(
		board.getByRole("button", { name: /Prepare the colour proof/ }),
	).toBeVisible();
	await expect(
		board.getByRole("button", { name: /Deliver the first edition/ }),
	).toHaveCount(0);
});

test("calendar controls stay usable through disclosure and narrow layout", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	await page.setViewportSize({ height: 989, width: 1015 });
	const app = await openBoard(page);
	const toggle = app.locator("#schedule-toggle");
	const next = app.getByRole("button", { name: "Next week" });
	const week = app.getByRole("region", { name: "Due dates by day" });
	const filter = app.getByLabel("Show on board");
	const period = app.locator("#board-period");
	await expect(period).toBeVisible();
	await expect(period).toHaveText(/^Due 23.*29 Nov 2026$/);
	await expect(app.locator("#schedule-content")).toHaveCSS(
		"transition-duration",
		"0s, 0s",
	);
	const heading = await toggle.boundingBox();
	const control = await next.boundingBox();
	if (!heading || !control) throw new Error("Calendar heading is missing.");
	expect(
		Math.abs(heading.y + heading.height / 2 - control.y - control.height / 2),
	).toBeLessThan(1);
	await toggle.press("Enter");
	await expect(toggle).toHaveAttribute("aria-expanded", "false");
	await expect(toggle).toBeFocused();
	await expect(week).toBeHidden();
	await next.click();
	await expect(toggle).toHaveAccessibleName(/Due dates/);
	await expect(toggle).toHaveAttribute("aria-expanded", "false");
	await expect(period).toHaveText(/^Due 30 Nov.*6 Dec 2026$/);
	await filter.uncheck();
	await expect(period).toHaveText("All dates, including unscheduled");
	await expect(toggle).toHaveAttribute("aria-expanded", "false");
	await page.setViewportSize({ height: 989, width: 320 });
	await expect(filter).toBeInViewport();
	await expect(period).toBeInViewport();
	await expect(next).toBeInViewport();
	await toggle.press("Space");
	await expect(toggle).toHaveAttribute("aria-expanded", "true");
	await expect(week).toBeVisible();
	await expect(toggle).toBeFocused();
});

test("calendar disclosure animates height in both directions", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const app = await openBoard(page);
	const bounds = await app.locator("#schedule-content").evaluate((content) => {
		const toggle =
			document.querySelector<HTMLButtonElement>("#schedule-toggle");
		if (!toggle) throw new Error("Calendar toggle is missing.");
		const height = () => content.getBoundingClientRect().height;
		const sample = () => {
			toggle.click();
			const transition = content
				.getAnimations()
				.find(
					(animation) =>
						animation instanceof CSSTransition &&
						animation.transitionProperty === "grid-template-rows",
				);
			if (!transition?.effect)
				throw new Error("Calendar height did not animate.");
			transition.pause();
			transition.currentTime =
				Number(transition.effect.getTiming().duration) / 2;
			const middle = height();
			transition.finish();
			return middle;
		};
		const open = height();
		return { closing: sample(), open, opening: sample() };
	});
	for (const middle of [bounds.closing, bounds.opening]) {
		expect(middle).toBeGreaterThan(0);
		expect(middle).toBeLessThan(bounds.open);
	}
});

test("calendar status colors match their board lanes", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const app = await openBoard(page);
	await app.locator("#settings-open").click();
	const appearance = app.getByRole("slider", { name: "Appearance" });
	for (const colorScheme of ["light", "dark"] as const) {
		await appearance.press(colorScheme === "light" ? "Home" : "End");
		await expect(app.locator("html")).toHaveAttribute(
			"data-theme",
			colorScheme,
		);
		const ready = app.locator('.lane[data-lane="todo"]');
		const done = app.locator('.lane[data-lane="closed"]');
		const dayReady = app.locator('.day-counts [data-lane="todo"]').first();
		const dayDone = app.locator('.day-counts [data-lane="closed"]').first();
		await expect(dayReady).toHaveCSS(
			"background-color",
			await ready.evaluate((lane) => getComputedStyle(lane).backgroundColor),
		);
		await expect(done).toHaveCSS(
			"background-color",
			await dayDone.evaluate(
				(row) => getComputedStyle(row).borderInlineStartColor,
			),
		);
	}
});

for (const { width, height } of viewports) {
	test(
		`board at ${width} × ${height} CSS pixels`,
		{ tag: "@umpire-delivery" },
		async ({ page }, testInfo) => {
			await page.setViewportSize({ height, width });
			const app = await openBoard(page);
			const ready = app.getByRole("region", { exact: true, name: "Ready" });
			const separators = await app.locator(".day-counts").evaluateAll((days) =>
				days.map((day) => ({
					edge: Math.round(day.getBoundingClientRect().bottom),
					style: getComputedStyle(day, "::after").borderBottomStyle,
				})),
			);
			expect(separators).toHaveLength(7);
			expect(new Set(separators.map(({ edge }) => edge)).size).toBe(1);
			expect(separators.every(({ style }) => style === "dashed")).toBe(true);
			await expect(
				ready.getByRole("button", { name: /Prepare the colour proof/ }),
			).toBeVisible();
			const pageFits = await app.locator("html").evaluate(async (root) => {
				await document.fonts.ready;
				return root.scrollWidth <= root.clientWidth;
			});
			expect(pageFits, "horizontal scrolling stays inside the work board").toBe(
				true,
			);
			const image = `board-light-${width}x${height}.png`;
			await page.screenshot({
				animations: "disabled",
				path: testInfo.outputPath(image),
			});
			await testInfo.attach(image, {
				contentType: "image/png",
				path: testInfo.outputPath(image),
			});
			if (width === 1440) {
				const review = app.getByRole("region", {
					exact: true,
					name: "Needs Review",
				});
				await expect(review).toHaveScreenshot("empty-review-lane.png", {
					maxDiffPixelRatio: 0.005,
				});
			}
		},
	);
}

localTest(
	"the packaged setup panel verifies Local in one confirmation and can create the first task",
	{ tag: "@umpire-setup" },
	async ({ tracker }) => {
		const panel = await tracker.mount("umpire_setup", {
			projectRoot: tracker.projectRoot,
		});
		await expect(panel.getByRole("radio", { name: "Local" })).toBeChecked();
		await panel.getByRole("button", { name: "Apply and verify" }).click();
		await expect(panel.getByText("Setup verified.")).toBeVisible();
		await expect(
			panel.getByRole("button", { name: "Ask to open dashboard" }),
		).toBeVisible();
		expect(
			tracker.track("create", "issue", "--local-only", "--title", "First task")
				.id,
		).toBeTruthy();
	},
);

test("retain the board search when closing a task with Escape", {
	tag: "@umpire-retain-search",
}, async ({ page }) => {
	const app = await openBoard(page);
	const search = app.getByRole("searchbox", {
		name: "Search by title, key, assignee or label",
	});
	await search.fill("colour");
	const task = app
		.getByRole("region", { name: "Work board" })
		.getByRole("button", { name: /Prepare the colour proof/ });
	await task.click();
	const dialog = app.getByRole("dialog", { name: "Prepare the colour proof" });
	await expect(dialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(dialog).toBeHidden();
	await expect(task).toBeFocused();
	await expect(search).toHaveValue("colour");
});
