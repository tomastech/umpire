import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { expect, type Page, type Route, test } from "@playwright/test";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";

const cli = join(
	process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
	"dist/plugin/runtime/cli.js",
);

async function withDashboard(
	root: string,
	scope: string[],
	run: (url: string) => Promise<void>,
	environment: NodeJS.ProcessEnv = {},
) {
	const server = spawn("bun", [cli, "dashboard", ...scope, "--port", "0"], {
		cwd: root,
		env: {
			...process.env,
			...environment,
			UMPIRE_TRACKING_HOME: join(root, "tracking"),
			XDG_STATE_HOME: join(root, "state"),
		},
		stdio: ["ignore", "pipe", "pipe"],
	});
	const exited = once(server, "exit");
	const lines = createInterface({ input: server.stdout });
	try {
		const first = await lines[Symbol.asyncIterator]().next();
		const url = /^Umpire dashboard: (http:\/\/127\.0\.0\.1:\d+)$/.exec(
			first.value ?? "",
		)?.[1];
		if (!url) throw new Error("The packaged dashboard did not start");
		await run(url);
	} finally {
		lines.close();
		server.kill("SIGTERM");
		await exited;
		await rm(root, { force: true, recursive: true });
	}
}

async function toggleSettings(page: Page) {
	await page.getByRole("button", { name: "Dashboard settings" }).click();
}

async function toggleFilters(page: Page) {
	await page.getByRole("button", { exact: true, name: "Filters" }).click();
}

function heldRoute() {
	let capture!: (route: Route) => void;
	const request = new Promise<Route>((resolve) => {
		capture = resolve;
	});
	return { capture, request };
}

test("saving an open sync dialog cannot approve a refreshed GitHub Project", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-sync-approval-");
	const config = join(root, ".umpire");
	await mkdir(config);
	await writeFile(
		join(config, "config.json"),
		JSON.stringify({
			destinations: { github: { repo: "example/tools" } },
			review: "risk-based",
			schemaVersion: 1,
			tracker: "github",
		}),
	);
	const first = "https://github.com/users/example/projects/1";
	const second = "https://github.com/users/example/projects/2";
	const projectFile = join(config, "github-project");
	await writeFile(projectFile, first);
	await withDashboard(root, ["--root", root], async (url) => {
		await page.goto(url);
		const open = page.getByRole("button", { name: "Sync settings" });
		await toggleSettings(page);
		await open.click();
		const form = page.getByRole("dialog", { name: "Sync settings" });
		const mode = form.getByLabel("Sync mode");
		const selected = form.getByLabel("Destination").locator("option:checked");
		const save = form.getByRole("button", { name: "Save sync settings" });
		await mode.selectOption("automatic");
		await expect(selected).toContainText(first);
		await writeFile(projectFile, second);
		const refresh = page.waitForResponse(
			(response) =>
				response.url() === `${url}/tool` &&
				response.request().postDataJSON()?.name === "umpire_dashboard_refresh",
		);
		await page.evaluate(() =>
			document.dispatchEvent(new Event("visibilitychange")),
		);
		await refresh;
		await expect(selected).toContainText(first);
		await save.click();
		await expect(form.getByRole("status")).toContainText(
			/check the destination/i,
		);
		await form.getByRole("button", { name: "Cancel" }).click();
		await toggleSettings(page);
		await open.click();
		await expect(mode).toHaveValue("off");
		await mode.selectOption("automatic");
		await expect(selected).toContainText(second);
	});
});

test("hard reload paints the saved dashboard appearance before the host starts", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-dashboard-paint-");
	await withDashboard(root, ["--root", root], async (url) => {
		await page.emulateMedia({ colorScheme: "light" });
		await page.goto(url);
		await expect(
			page.getByRole("heading", { name: "Work board" }),
		).toBeVisible();
		await toggleSettings(page);
		await page.getByLabel("Appearance").press("End");
		await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
		const background = await page
			.locator("body")
			.evaluate((body) => getComputedStyle(body).backgroundColor);

		const host = heldRoute();
		await page.route(`${url}/host.js`, host.capture, {
			times: 1,
		});
		await page.route(`${url}/tool`, (route) => route.fulfill({ status: 503 }), {
			times: 1,
		});
		await page.reload({ waitUntil: "commit" });
		const request = await host.request;
		try {
			await expect(page.locator("body")).toHaveCSS(
				"background-color",
				background,
			);
			await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
			await expect(page.locator(".app-actions")).toBeHidden();
		} finally {
			await request.continue();
		}
		await expect(page.locator("#connection")).toContainText(
			"Use Refresh to retry",
		);
		await toggleSettings(page);
		await page.getByRole("button", { name: "Refresh workload" }).click();
		await toggleSettings(page);
		await expect(
			page.getByRole("heading", { name: "Work board" }),
		).toBeVisible();
		await expect(page.getByLabel("Appearance")).toHaveAttribute(
			"aria-valuetext",
			"Dark",
		);
	});
});

test("large boards keep full counts and search while scrolling through nearby cards", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	test.setTimeout(90000);
	const root = await createCanonicalTempRoot("umpire-large-board-");
	const project = join(root, "Large Studio");
	await mkdir(project);
	const env = { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") };
	await withDashboard(root, ["--root", project], async (url) => {
		execFileSync(
			"bun",
			[
				"-e",
				`
			import { TrackingStore } from "./runtime/tracking-store.ts";
			import { humanCreator } from "./runtime/tracking-identity.ts";
			const store = await TrackingStore.open(process.argv[1]);
			const actor = await humanCreator(process.argv[1], false);
			for (let i = 0; i < 2001; i++)
				store.save(undefined, "issue", {
					title: "Edition " + i,
					planning: { dueDate: "2026-11-25", owner: i === 2000 ? actor.name : "Team " + (i % 40) }
				}, i === 2000 ? { creator: actor.name, creatorEmail: actor.email } : undefined);
			store.close();`,
				"--",
				project,
			],
			{ env },
		);
		await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
		const start = Date.now();
		await page.goto(url);
		await expect(page.locator("#workspace")).toBeVisible({ timeout: 30000 });
		await toggleFilters(page);
		await page.getByLabel("Filter by assignee").selectOption("");
		await toggleFilters(page);
		const ready = page.locator('.lane[data-lane="todo"]');
		const cards = ready.locator(".card");
		const events = page.locator("#calendar .event");
		await expect(ready.locator(".lane-count")).toHaveText("2001", {
			timeout: 30000,
		});
		await expect(page.locator("#calendar-count")).toHaveText("2001");
		await expect(cards.first()).toHaveAttribute("title", "Edition 0");
		await expect(events.first()).toBeVisible();
		console.log("Large board first render", {
			cards: await cards.count(),
			events: await events.count(),
			ms: Date.now() - start,
		});
		expect(await cards.count()).toBeLessThan(150);
		expect(await events.count()).toBeLessThan(150);
		const middle = ready.getByRole("group", { name: "Items 961–984 of 2001" });
		await middle.focus();
		await expect(ready.locator('[title="Edition 960"]')).toBeFocused();
		await page.keyboard.press("Tab");
		await expect(ready.locator('[title="Edition 961"]')).toBeFocused();
		const calendar = page.locator("#calendar-scroll");
		await calendar.evaluate((el) => {
			el.scrollTop = el.scrollHeight;
		});
		await expect(events.last()).toContainText("Edition 2000");
		await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
		const last = ready.locator('[title="Edition 2000"]');
		await expect(last).toBeVisible();
		await expect(ready.locator('[title="Edition 0"]')).toHaveCount(0);
		expect(await cards.count()).toBeLessThan(150);
		await last.click();
		await expect(ready.locator('[title="Edition 961"]')).toHaveCount(0);
		await expect(
			page.getByRole("dialog", { name: "Edition 2000" }),
		).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(last).toBeFocused();
		execFileSync(
			"bun",
			[
				cli,
				"track",
				"create",
				"issue",
				"--root",
				project,
				"--title",
				"Another edition",
			],
			{ env },
		);
		await page
			.locator("#refresh")
			.evaluate((button: HTMLButtonElement) => button.click());
		await expect(page.locator("#refresh")).not.toHaveAttribute(
			"aria-disabled",
			"true",
			{ timeout: 30000 },
		);
		await expect(last).toBeFocused();
		await expect(last).toBeInViewport();
		const source = await last.boundingBox();
		const review = page.locator('.lane[data-lane="review"]');
		const target = await review.boundingBox();
		if (!source || !target) throw new Error("Missing deep drag target");
		const y = source.y + source.height / 2;
		await page.mouse.move(source.x + source.width / 2, y);
		await page.mouse.down();
		await page.mouse.move(target.x + target.width / 2, y);
		await page.mouse.up();
		await expect(review.locator('[title="Edition 2000"]')).toHaveCount(1, {
			timeout: 30000,
		});
		await page.getByRole("searchbox").fill("Edition 1207");
		await expect(cards).toHaveCount(1);
		await expect(cards).toHaveAttribute("title", "Edition 1207");
		await page.getByRole("searchbox").fill("");
		await toggleFilters(page);
		await page.getByLabel("Group swimlanes").selectOption("owner");
		await toggleFilters(page);
		await expect(page.locator(".swimlane-toggle").first()).toBeVisible();
		expect(await page.locator(".swimlane").count()).toBeLessThan(40);
		const groups = page.locator(".kanban > .work-page");
		await groups.nth(7).focus();
		const previous = groups.nth(4);
		await previous.focus();
		await expect(
			previous.locator(".swimlane").last().locator(".card").last(),
		).toBeFocused();
		await toggleFilters(page);
		await page.getByLabel("Filter by assignee").selectOption("Team 39");
		await toggleFilters(page);
		await expect(ready.locator(".lane-count")).toHaveText("50");
	});
});

test("manual and background refresh keep the board steady between workload pages", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-dashboard-refresh-");
	const project = join(root, "Refresh Studio");
	await mkdir(project);
	await withDashboard(root, ["--project", project], async (url) => {
		const env = {
			...process.env,
			UMPIRE_TRACKING_HOME: join(root, "tracking"),
		};
		execFileSync(
			"bun",
			[
				"-e",
				`
			import { TrackingStore } from "./runtime/tracking-store.ts";
			const store = await TrackingStore.open(process.argv[1]);
			for (let index = 0; index < 100; index++)
				store.save(undefined, "issue", {title: index === 0 ? "Printer proof" : "Edition " + index});
			store.close();`,
				"--",
				project,
			],
			{ env },
		);
		const lastId = JSON.parse(
			execFileSync(
				"bun",
				[
					cli,
					"track",
					"create",
					"issue",
					"--root",
					project,
					"--title",
					"Edition 100",
				],
				{ encoding: "utf8", env },
			),
		).id;
		await page.clock.install({ time: new Date("2026-11-25T12:00:00Z") });
		await page.clock.pauseAt(new Date("2026-11-25T12:00:01Z"));
		await page.goto(url);
		await page.getByLabel("Show on board").uncheck();
		await toggleFilters(page);
		await page.getByLabel("Filter by assignee").selectOption("");
		await toggleFilters(page);
		await page.getByRole("searchbox").fill("Printer proof");
		const card = page.locator("#groups .card", { hasText: "Printer proof" });
		await expect(card).toBeVisible();
		const originalCard = await card.evaluateHandle((node) => node);
		const workspace = page.locator("#workspace");
		const top = () =>
			workspace.evaluate((node) => node.getBoundingClientRect().top);
		const initialTop = await top();
		const refresh = page.getByRole("button", { name: "Refresh workload" });
		for (const trigger of ["manual", "background"]) {
			const firstPage = heldRoute();
			const secondPage = heldRoute();
			let extraPages = 0;
			await page.route(`${url}/tool`, (route) => {
				const { name, arguments: args } = route.request().postDataJSON();
				if (name !== "umpire_dashboard_refresh") return route.continue();
				if (args.offset) {
					extraPages++;
					if (trigger === "background") return route.continue();
				}
				(args.offset ? secondPage : firstPage).capture(route);
			});
			if (trigger === "manual") {
				await toggleSettings(page);
				await refresh.click();
			} else {
				await card.focus();
				await page.clock.fastForward(15_000);
			}
			for (const pending of trigger === "manual"
				? [firstPage, secondPage]
				: [firstPage]) {
				const request = await pending.request;
				try {
					expect(await top()).toBe(initialTop);
					await expect(card).toBeVisible();
					await expect(trigger === "manual" ? refresh : card).toBeFocused();
				} finally {
					await request.continue();
				}
			}

			await expect(refresh).not.toHaveAttribute("aria-disabled", "true");
			await page.unroute(`${url}/tool`);
			expect(extraPages).toBe(trigger === "manual" ? 1 : 0);
			expect(await top()).toBe(initialTop);
			expect(
				await card.evaluate(
					(node, original) => node === original,
					originalCard,
				),
			).toBe(true);
			await expect(trigger === "manual" ? refresh : card).toBeFocused();
		}
		execFileSync(
			"bun",
			[
				cli,
				"track",
				"edit",
				lastId,
				"--root",
				project,
				"--title",
				"Printer proof approved",
			],
			{ env },
		);
		await page.clock.fastForward(15_000);
		await expect(
			page.locator('#groups [title="Printer proof approved"]'),
		).toBeVisible();
	});
});

test(
	"archive loads older completions on scroll and keeps one group per day",
	{
		tag: "@umpire-delivery",
	},
	async ({ page }, testInfo) => {
		const root = await createCanonicalTempRoot("umpire-archive-e2e-");
		const project = join(root, "Archive Studio");
		await mkdir(project);
		await withDashboard(root, ["--root", project], async (url) => {
			execFileSync(
				"bun",
				[
					"-e",
					`
			import { DatabaseSync } from "node:sqlite";
			import { TrackingStore } from "./runtime/tracking-store.ts";
			import { trackingPath } from "./runtime/tracking-database.ts";
			const project = process.argv[1];
			const store = await TrackingStore.open(project);
			const db = new DatabaseSync(await trackingPath(project));
			const stamp = db.prepare("UPDATE item_activity SET at = ? WHERE item = ? AND revision = ?");
			for (let i = 0; i < 31; i++) {
				const item = store.save(undefined, "issue", { title: "Proof " + i, state: "closed" });
				stamp.run("2024-05-18T12:" + String(i).padStart(2, "0") + ":00.000Z", item.id, 1);
			}
			const old = store.save(undefined, "pull_request", { title: "First print run", pullRequest: {base:"main",head:"print"} });
			store.save(old.id, undefined, {state:"closed"});
			stamp.run("2020-05-17T10:00:00.000Z", old.id, 2);
			store.save(old.id, undefined, {body:"Edited after completion."});
			const undated = store.save(undefined, "issue", {title:"Legacy task", state:"closed"});
			db.prepare("DELETE FROM item_activity WHERE item=?").run(undated.id);
			store.save(undefined, "issue", {title:"Still open"});
			db.close();
			store.close();`,
					"--",
					project,
				],
				{
					env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") },
				},
			);
			let requests = 0;
			page.on("request", (request) => {
				if (
					request.url().endsWith("/tool") &&
					request.postDataJSON()?.name === "umpire_dashboard_archive"
				)
					requests++;
			});
			await page.goto(url);
			await expect(page.locator("#archive")).toHaveText("Archive 33");
			expect(requests).toBe(0);
			await page.locator("#archive").click();
			const timeline = page.locator(".archive-list");
			const cards = timeline.locator(".card");
			await expect(cards).toHaveCount(30);
			await expect(cards.first()).toHaveAttribute("title", "Proof 30");
			expect(requests).toBe(1);
			await expect(timeline.locator("summary")).toHaveCount(1);
			await timeline.getByRole("button", { name: "Load older items" }).focus();
			await expect(cards).toHaveCount(33);
			expect(requests).toBe(2);
			await expect(timeline.locator("summary")).toHaveText([
				"Saturday, 18 May 2024",
				"Sunday, 17 May 2020",
				"Completion date unknown",
			]);
			await expect(cards.nth(30)).toHaveAttribute("title", "Proof 0");
			await expect(cards.nth(30)).toBeFocused();
			await expect(cards.nth(31)).toHaveAttribute("title", "First print run");
			await expect(cards.last()).toHaveAttribute("title", "Legacy task");
			const latest = timeline.locator("details").first();
			await latest.locator("summary").click();
			await expect(latest.locator(".card").first()).toBeHidden();
			const earlier = timeline.getByRole("button", { name: /First print run/ });
			await expect(earlier).toBeVisible();
			await earlier.focus();
			execFileSync(
				"bun",
				[
					cli,
					"track",
					"create",
					"issue",
					"--root",
					project,
					"--title",
					"New completion",
					"--state",
					"closed",
				],
				{
					env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") },
				},
			);
			await page
				.locator("#refresh")
				.evaluate((button: HTMLButtonElement) => button.click());
			await expect(cards).toHaveCount(34);
			await expect(earlier).toBeFocused();
			await expect(
				timeline.getByRole("button", { name: /Proof 0/ }),
			).toHaveCount(0);
			await testInfo.attach("archive-timeline.png", {
				body: await page.screenshot(),
				contentType: "image/png",
			});
			await earlier.click();
			await expect(page.getByRole("dialog")).toContainText(
				"Edited after completion.",
			);
			await page.keyboard.press("Escape");
			const beforeSearch = requests;
			await page.locator("#search").fill("first PRINT");
			await expect(cards).toHaveCount(1);
			await expect(cards.first()).toHaveAttribute("title", "First print run");
			expect(requests).toBe(beforeSearch + 1);
		});
	},
);

test(
	"choose sync settings and publish only selected or changed tasks",
	{
		tag: "@umpire-delivery",
	},
	async ({ page }, testInfo) => {
		const root = await createCanonicalTempRoot("umpire-sync-e2e-");
		const project = join(root, "Local Studio");
		const bin = join(root, "bin");
		await mkdir(join(project, ".umpire"), { recursive: true });
		await mkdir(bin);
		await writeFile(
			join(project, ".umpire", "config.json"),
			JSON.stringify({
				destinations: {
					github: { repo: "other/team" },
					jira: { project: "DEMO", site: "example.atlassian.net" },
				},
				review: "risk-based",
				schemaVersion: 1,
				tracker: "jira",
			}),
		);
		execFileSync("git", ["init", "-q", project]);
		execFileSync("git", [
			"-C",
			project,
			"config",
			"user.name",
			"Local Operator",
		]);
		execFileSync("git", [
			"-C",
			project,
			"config",
			"user.email",
			"operator@example.test",
		]);
		const log = join(bin, "calls");
		await writeFile(log, "");
		for (const provider of ["gh", "acli"]) {
			await writeFile(
				join(bin, provider),
				'#!/bin/sh\nprintf "%s\\n" "$*" >> "$(dirname "$0")/calls"\nexit 1\n',
				{ mode: 0o700 },
			);
		}
		const planning = join(root, "planning.json");
		await writeFile(planning, JSON.stringify({ dueDate: "2026-11-26" }));
		for (const [kind, title, ...args] of [
			["issue", "Held task"],
			[
				"pull_request",
				"Held PR",
				"--base",
				"main",
				"--head",
				"feature",
				"--draft",
			],
		] as const) {
			execFileSync(
				"bun",
				[
					cli,
					"track",
					"create",
					kind,
					"--title",
					title,
					"--local-only",
					"--planning-file",
					planning,
					"--root",
					project,
					...args,
				],
				{
					env: {
						...process.env,
						PATH: `${bin}${delimiter}${process.env.PATH}`,
						UMPIRE_TRACKING_HOME: join(root, "tracking"),
						XDG_STATE_HOME: join(root, "state"),
					},
				},
			);
		}
		await withDashboard(
			root,
			["--root", project],
			async (url) => {
				// Keep the sync fixture on this week's board even when next Friday falls outside it.
				await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
				await page.goto(url);
				const open = page.getByRole("button", { name: "Sync settings" });
				const form = page.getByRole("dialog", { name: "Sync settings" });
				const mode = form.getByLabel("Sync mode");
				const destination = form.getByRole("combobox", {
					exact: true,
					name: "Destination",
				});
				const jira = "jira:example.atlassian.net/DEMO";
				await toggleSettings(page);
				await open.focus();
				await open.press("Enter");
				await expect(mode).toHaveValue("off");
				await mode.selectOption("manual");
				await destination.selectOption(jira);
				await form
					.getByLabel("In progress", { exact: true })
					.fill("Developing");
				for (const width of [1280, 360]) {
					await page.setViewportSize({ height: 850, width });
					expect(
						await form.evaluate(
							(dialog) => dialog.scrollWidth <= dialog.clientWidth,
						),
					).toBe(true);
					await testInfo.attach(`sync-settings-${width}.png`, {
						body: await page.screenshot(),
						contentType: "image/png",
					});
				}
				await page.setViewportSize({ height: 850, width: 1280 });
				await form.getByRole("button", { name: "Save sync settings" }).click();
				await expect(form).toBeHidden();
				await page.reload();
				await toggleSettings(page);
				await open.click();
				await expect(mode).toHaveValue("manual");
				await expect(
					form.getByLabel("In progress", { exact: true }),
				).toHaveValue("Developing");
				await form.getByRole("button", { name: "Cancel" }).click();
				await page.getByRole("button", { name: "New task" }).click();
				await page.getByLabel("Title", { exact: true }).fill("Operator task");
				await page.getByRole("button", { name: "Save task" }).click();
				const task = page.getByRole("dialog", { name: "Operator task" });
				await expect(task).toBeVisible();
				await task.getByLabel("Due date", { exact: true }).fill("2026-11-26");
				await expect(task.getByRole("status")).toContainText("Due date saved");
				expect(await readFile(log, "utf8")).toBe("");
				const held = heldRoute();
				const holdSelected = (route: Route) =>
					route.request().postDataJSON().name === "umpire_dashboard_sync_task"
						? held.capture(route)
						: route.continue();
				await page.route(`${url}/tool`, holdSelected);
				await task.getByRole("button", { name: "Publish to Jira" }).click();
				const pending = await held.request;
				const original = pending.request().postDataJSON()
					.arguments.expectedSettings;
				expect(original).toEqual({
					destination: jira,
					mode: "manual",
					stages: { "in-progress": "Developing" },
				});
				const otherTab = await page.context().newPage();
				await otherTab.goto(url);
				await toggleSettings(otherTab);
				await otherTab.getByRole("button", { name: "Sync settings" }).click();
				const otherForm = otherTab.getByRole("dialog", {
					name: "Sync settings",
				});
				await otherForm
					.getByRole("combobox", { exact: true, name: "Destination" })
					.selectOption("github:other/team");
				await otherForm
					.getByRole("button", { name: "Save sync settings" })
					.click();
				await expect(otherForm).toBeHidden();
				await pending.continue();
				await expect(task.getByRole("status")).toContainText(
					/changed|refresh/i,
				);
				expect(await readFile(log, "utf8")).toBe("");
				await page.unroute(`${url}/tool`, holdSelected);
				await otherTab.close();
				await task.getByRole("button", { name: "Close details" }).click();
				await toggleSettings(page);
				await open.click();
				await destination.selectOption(jira);
				await expect(
					form.getByLabel("In progress", { exact: true }),
				).toHaveValue("");
				await form
					.getByLabel("In progress", { exact: true })
					.fill("Developing");
				await form.getByRole("button", { name: "Save sync settings" }).click();
				await expect(form).toBeHidden();
				await page
					.locator("#groups")
					.getByRole("button", { name: /Operator task/ })
					.click();
				await task.getByRole("button", { name: "Publish to Jira" }).click();
				await expect
					.poll(() => readFile(log, "utf8"))
					.toContain("jira auth status");
				await expect(task.getByRole("status")).not.toHaveText(
					/Syncing task|Loading details|^$/,
				);
				const manual = await readFile(log, "utf8");
				await task.getByRole("button", { name: "Close details" }).click();
				await toggleSettings(page);
				await open.click();
				await mode.selectOption("automatic");
				await form.getByRole("button", { name: "Save sync settings" }).click();
				await expect(form).toBeHidden();
				expect(await readFile(log, "utf8")).toBe(manual);
				await page
					.locator("#groups")
					.getByRole("button", { name: /Operator task/ })
					.click();
				await task
					.getByLabel("Stage", { exact: true })
					.selectOption({ label: "In progress" });
				await expect(task.getByRole("status")).toContainText("Status saved.");
				const automatic = await readFile(log, "utf8");
				expect(automatic.length).toBeGreaterThan(manual.length);
				await task
					.getByRole("button", { name: "Retry publishing to Jira" })
					.click();
				await expect
					.poll(async () => (await readFile(log, "utf8")).length)
					.toBeGreaterThan(automatic.length);
				await expect(task.getByRole("status")).not.toHaveText(
					/Syncing task|Loading details|^$/,
				);
				await task.getByRole("button", { name: "Close details" }).click();
				await expect(
					page
						.getByRole("region", { exact: true, name: "In progress" })
						.getByRole("button", { name: /Operator task/ }),
				).toBeVisible();
				const groups = page.locator("#groups");
				await groups.getByRole("button", { name: /Held task/ }).click();
				const draft = page.getByRole("dialog", { name: "Held task" });
				await expect(
					draft.getByRole("button", { name: "Publish to Jira" }),
				).toBeVisible();
				await draft.getByRole("button", { name: "Close details" }).click();
				await groups.getByRole("button", { name: /Held PR/ }).click();
				const pull = page.getByRole("dialog", { name: "Held PR" });
				await expect(pull).toBeVisible();
				await expect(
					pull.getByRole("button", { name: /Publish|Retry|Sync/i }),
				).toBeHidden();
				await pull.getByRole("button", { name: "Close details" }).click();
				await toggleSettings(page);
				await open.click();
				await mode.selectOption("off");
				await form.getByRole("button", { name: "Save sync settings" }).click();
				await expect(form).toBeHidden();
				const previous = await readFile(log, "utf8");
				await page
					.locator("#groups")
					.getByRole("button", { name: /Operator task/ })
					.click();
				await expect(
					task.getByRole("button", { name: /Publish|Retry|Sync/i }),
				).toBeHidden();
				await task
					.getByLabel("Stage", { exact: true })
					.selectOption({ label: "Done" });
				await expect(task.getByRole("status")).toHaveText("Status saved.");
				expect(await readFile(log, "utf8")).toBe(previous);
				await task.getByRole("button", { name: "Close details" }).click();
				await toggleSettings(page);
				await open.click();
				await expect(mode).toHaveValue("off");
				await mode.selectOption("manual");
				await expect(destination).toHaveValue(jira);
				await expect(
					form.getByLabel("In progress", { exact: true }),
				).toHaveValue("Developing");
				await form.getByRole("button", { name: "Cancel" }).click();
			},
			{ PATH: bin + delimiter + process.env.PATH },
		);
	},
);

test(
	"resize task details and keep metadata aligned inside the viewport",
	{
		tag: "@umpire-delivery",
	},
	async ({ page }, info) => {
		const root = await createCanonicalTempRoot("umpire-drawer-");
		await withDashboard(root, ["--root", root], async (url) => {
			await page.setViewportSize({ height: 988, width: 1040 });
			await page.goto(url);
			await page.getByRole("button", { name: "New task" }).click();
			await page
				.getByLabel("Title", { exact: true })
				.fill("Check drawer layout");
			await page.getByRole("button", { name: "Save task" }).click();
			const drawer = page.getByRole("dialog", { name: "Check drawer layout" });
			const handle = drawer.getByRole("separator", {
				name: "Task details width",
			});
			await expect(
				drawer.getByLabel("Due date", { exact: true }),
			).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			const rows = drawer.locator(".widget-metadata-row");
			const heights = await rows.evaluateAll((items) =>
				items.map((item) => item.clientHeight),
			);
			expect(new Set(heights).size).toBe(1);
			const widths = await rows
				.locator("select, input")
				.evaluateAll((fields) => fields.map((field) => field.clientWidth));
			expect(widths).toHaveLength(3);
			expect(new Set(widths).size).toBe(1);
			await drawer.screenshot({ path: info.outputPath("drawer-1040.png") });
			const start = await handle.boundingBox();
			if (!start) throw new Error("Missing drawer resize handle");
			await page.mouse.move(start.x + 4, start.y + 100);
			await page.mouse.down();
			await page.mouse.move(start.x - 116, start.y + 100, { steps: 4 });
			await page.mouse.up();
			await expect(drawer).toHaveCSS("width", "640px");
			await handle.press("ArrowRight");
			await expect(drawer).toHaveCSS("width", "624px");
			await handle.press("ArrowLeft");
			await expect(handle).toHaveAttribute("aria-valuenow", "640");
			await handle.press("Home");
			await expect(drawer).toHaveCSS("width", "320px");
			await handle.press("End");
			expect(
				await drawer.evaluate((el) => el.getBoundingClientRect().left),
			).toBeGreaterThan(0);
			await page.setViewportSize({ height: 600, width: 320 });
			await handle.press("Home");
			await expect(drawer.locator("#detail-scroll")).toBeVisible();
			expect(
				await drawer
					.locator("#detail-scroll")
					.evaluate((el) => el.scrollWidth <= el.clientWidth),
			).toBe(true);
			expect(
				await drawer.evaluate((el) => el.getBoundingClientRect().left),
			).toBeGreaterThan(0);
			await drawer.screenshot({ path: info.outputPath("drawer-320.png") });
			await page.keyboard.press("Escape");
			await expect(drawer).toBeHidden();
		});
	},
);

test("manage a task in the standalone browser from creation through archive and reopening", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-browser-e2e-");
	const project = join(root, "Browser Studio");
	await mkdir(project);
	await withDashboard(root, ["--root", project], async (url) => {
		await page.goto(url);
		const app = page;
		await expect(
			app.getByRole("heading", { name: "Browser Studio" }),
		).toBeVisible();
		await page.setViewportSize({ height: 989, width: 993 });
		const reported = await page.evaluate(
			() => document.elementFromPoint(112, 90)?.id,
		);
		expect(reported).toBe("project-heading");
		for (const id of ["milestone", "appearance"]) {
			if (id === "appearance") await toggleSettings(page);
			const hit = await page.locator(`#${id}`).evaluate((control) => {
				const rect = control.getBoundingClientRect();
				const target = document.elementFromPoint(
					rect.x + rect.width / 2,
					rect.y + rect.height / 2,
				);
				return {
					height: rect.height,
					id: target?.closest("input, select")?.id,
					width: rect.width,
				};
			});
			expect(hit.id).toBe(id);
			expect(hit.width).toBeLessThan(300);
			expect(hit.height).toBeLessThan(100);
		}
		const appearance = app.getByRole("slider", { name: "Appearance" });
		const rootElement = app.locator("html");
		await expect(appearance).toHaveAttribute("aria-valuetext", "System");
		await appearance.press("End");
		await expect(rootElement).toHaveAttribute("data-theme", "dark");
		await appearance.click();
		await expect(appearance).toHaveAttribute("aria-valuetext", "System");
		await expect(rootElement).toHaveAttribute("data-theme", "light");
		await page.emulateMedia({ colorScheme: "dark" });
		await expect(rootElement).toHaveAttribute("data-theme", "dark");
		await appearance.press("ArrowLeft");
		await expect(appearance).toHaveAttribute("aria-valuetext", "Light");
		await expect(rootElement).toHaveAttribute("data-theme", "light");
		const quickSearch = app.getByRole("button", {
			exact: true,
			name: "Quick search",
		});
		await page.setViewportSize({ height: 989, width: 320 });
		await expect(quickSearch.locator("kbd")).toHaveText(/^(⌘K|Ctrl\+K)$/);
		await expect(quickSearch.locator("kbd")).toBeVisible();
		await toggleSettings(page);
		await page.setViewportSize({ height: 989, width: 993 });
		await toggleFilters(page);
		await expect(app.getByLabel("Filter by assignee")).toHaveCSS(
			"align-items",
			"center",
		);
		await toggleFilters(page);
		await app.getByLabel("Show on board").uncheck();
		await app.getByRole("button", { name: "New task" }).click();
		const editor = app.locator("#task-editor");
		await editor
			.getByLabel("Title", { exact: true })
			.fill("Review next sprint");
		await editor.getByRole("button", { exact: true, name: "Heading" }).click();
		await editor
			.getByRole("textbox", { name: "Description" })
			.pressSequentially("Review dates");
		await editor.getByRole("button", { exact: true, name: "Markdown" }).click();
		await expect(
			editor.getByRole("button", { exact: true, name: "Heading" }),
		).toBeHidden();
		await expect(
			editor.getByRole("textbox", { name: "Description" }),
		).toHaveValue(/^## Review dates/);
		await editor
			.locator("#task-body")
			.fill(
				"## Review dates\n\nCheck the schedule.\n\n[HTTP example](http://example.test) and [HTTPS example](https://example.test)\n\n![Example](https://example.test/image.png)",
			);
		await editor.getByRole("button", { name: "Save task" }).click();
		const detail = app.locator("#detail");
		await expect(
			detail.getByText("HTTP example", { exact: true }),
		).not.toHaveAttribute("href", /.+/);
		await expect(
			detail.getByRole("link", { name: "HTTPS example" }),
		).toHaveAttribute("href", /^https:/);
		await detail.getByRole("button", { name: "Edit task" }).click();
		await expect(
			editor.getByRole("heading", { name: "Review dates" }),
		).toBeVisible();
		await expect(
			editor.getByText("[Image: Example]", { exact: true }),
		).toBeVisible();
		await expect(editor.locator("img[src]")).toHaveCount(0);
		await editor.getByRole("button", { exact: true, name: "Markdown" }).click();
		await expect(
			editor.getByRole("textbox", { name: "Description" }),
		).toHaveValue(/!\[Example\]\(https:\/\/example\.test\/image\.png\)/);
		await editor.getByRole("button", { exact: true, name: "Markdown" }).click();
		await editor.getByText("HTTPS example", { exact: true }).click();
		await editor.getByRole("button", { exact: true, name: "Link" }).click();
		await editor.getByLabel("HTTPS URL").fill("https://example.test/revised");
		await editor.getByRole("button", { name: "Apply link" }).click();
		await editor
			.getByLabel("Title", { exact: true })
			.fill("Review the schedule");
		await editor.getByRole("button", { name: "Save task" }).click();
		await expect(
			detail.getByRole("heading", { name: "Review the schedule" }),
		).toBeVisible();
		await expect(
			detail.getByRole("link", { name: "HTTPS example" }),
		).toHaveAttribute("href", "https://example.test/revised");
		const date = detail.getByLabel("Due date", { exact: true });
		await expect(
			detail.getByRole("button", {
				name: /^(Move task|Save due date|Save sprint)$/,
			}),
		).toHaveCount(0);
		await detail.getByRole("button", { name: "Clear due date" }).click();
		await expect(date).toHaveValue("");
		await expect(date).toBeFocused();
		await expect(
			detail.getByRole("button", { name: "Next Friday" }),
		).toBeVisible();
		await date.fill("2027-01-14");
		await expect(date).toBeFocused();
		await expect(
			detail.getByRole("button", { name: "Clear due date" }),
		).toBeVisible();
		let attempts = 0;
		await page.route(`${url}/tool`, async (route) => {
			if (route.request().postDataJSON().name === "umpire_dashboard_schedule") {
				attempts++;
				await route.fulfill({ status: 503 });
			} else await route.continue();
		});
		await date.press("ArrowUp");
		await expect(date).not.toHaveValue("2027-01-14");
		expect(attempts).toBe(0);
		await date.press("Enter");
		await expect(detail.getByRole("status")).toContainText(
			"could not be confirmed",
		);
		await expect(date).toHaveValue("2027-01-14");
		await expect(date).toBeFocused();
		expect(attempts).toBe(1);
		await page.unroute(`${url}/tool`);
		await date.press("ArrowUp");
		const typed = await date.inputValue();
		for (
			let segment = 0;
			segment < 4 &&
			(await date.evaluate((field) => document.activeElement === field));
			segment++
		)
			await page.keyboard.press("Tab");
		await expect(detail.getByRole("status")).toContainText("Due date saved");
		await expect(date).toHaveValue(typed);
		await expect(
			detail.getByRole("button", { name: "Clear due date" }),
		).toBeFocused();
		await date.fill("2027-01-15");
		await expect(detail.getByRole("status")).toContainText("Due date saved");
		await detail
			.getByLabel("Stage", { exact: true })
			.selectOption({ label: "Needs Review" });
		await expect(detail.getByRole("status")).toContainText("Status saved");
		await detail.getByRole("button", { name: "Close details" }).click();
		const review = app.getByRole("region", {
			exact: true,
			name: "Needs Review",
		});
		await review.getByRole("button", { name: /Review the schedule/ }).click();
		await detail.getByLabel("Stage", { exact: true }).selectOption("done");
		await expect(detail.getByRole("status")).toContainText("Status saved");
		await page.reload();
		await expect(page.locator("#appearance")).toHaveAttribute(
			"aria-valuetext",
			"Light",
		);
		await expect(rootElement).toHaveAttribute("data-theme", "light");
		await app.getByLabel("Show on board").uncheck();
		await app.getByRole("button", { name: /Archive/ }).click();
		await app.getByRole("button", { name: /Review the schedule/ }).click();
		await expect(detail.getByLabel("Due date", { exact: true })).toHaveValue(
			"2027-01-15",
		);
		await expect(
			detail.getByText("Check the schedule.", { exact: true }),
		).toBeVisible();
		await detail.getByLabel("Stage", { exact: true }).selectOption("ready");
		await expect(detail.getByRole("status")).toContainText("Status saved");
		await detail.getByRole("button", { name: "Close details" }).click();
		await expect(app.getByRole("button", { name: /Archive/ })).toContainText(
			"0",
		);
	});
});

test("notifications preserve pending steps across reloads and isolate project switches", {
	tag: "@umpire-delivery",
}, async ({ page, request }) => {
	const root = await createCanonicalTempRoot("umpire-inbox-");
	const project = join(root, "Print Studio");
	await mkdir(project);
	await withDashboard(root, ["--project", project], async (url) => {
		execFileSync(
			"bun",
			[
				"-e",
				`
			import { TrackingStore } from "./runtime/tracking-store.ts";
			const store = await TrackingStore.open(process.argv[1]);
			store.requestAction({ request: { component: "ManualStep", data: { instruction: "Restart the printer." } } });
			store.close();`,
				"--",
				project,
			],
			{ env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") } },
		);
		const other = join(root, "Bindery");
		await mkdir(other);
		const call = async (data: unknown) =>
			(
				await request.post(`${url}/tool`, { data, headers: { Origin: url } })
			).json();
		await call({
			arguments: { projectRoot: other },
			name: "umpire_show_dashboard",
		});
		await page.setViewportSize({ height: 800, width: 320 });
		await page.goto(url);
		const bell = page.getByRole("button", { name: /Notifications/ });
		const drawer = page.getByRole("dialog", { name: "Notifications" });
		await expect(bell).toHaveAccessibleName("Notifications · 1 pending");
		await expect(drawer).toBeHidden();
		await bell.press("Enter");
		await expect(drawer.getByText("Restart the printer.")).toBeVisible();
		const delayed = heldRoute();
		const switching = heldRoute();
		await page.route(`${url}/tool`, (route) => {
			const { name } = route.request().postDataJSON();
			if (name === "umpire_respond_action") return delayed.capture(route);
			if (name === "umpire_show_dashboard") return switching.capture(route);
			return route.continue();
		});
		await drawer.getByRole("button", { name: "Still blocked" }).click();
		const reply = await delayed.request;
		await page.keyboard.press("Escape");
		await expect(bell).toBeFocused();
		await toggleSettings(page);
		const projectPicker = page.getByRole("combobox", {
			exact: true,
			name: "Project",
		});
		await projectPicker.selectOption(other);
		const opening = await switching.request;
		const next = await opening.fetch();
		await expect(bell).toBeDisabled();
		expect
			.soft((await call(reply.request().postDataJSON())).isError)
			.toBe(true);
		await reply.fulfill({ json: { content: [] } });
		await opening.fulfill({ response: next });
		await expect(page.getByRole("heading", { name: "Bindery" })).toBeVisible();
		await expect(bell).toBeHidden();
		await page.unroute(`${url}/tool`);
		await toggleSettings(page);
		await projectPicker.selectOption(project);
		await bell.click();
		await drawer.getByRole("button", { name: "Still blocked" }).click();
		await expect(
			drawer.locator(".state-badge", { hasText: "Still blocked" }),
		).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(bell).toBeFocused();
		await page.reload();
		await expect(bell).toHaveAccessibleName("Notifications · 1 pending");
		await bell.click();
		await drawer.getByRole("button", { name: "I’ve done this" }).click();
		await expect(
			drawer.getByText("No requests waiting for you."),
		).toBeVisible();
		await expect(drawer.getByText("Recent responses · 1")).toBeVisible();
		await expect(drawer.getByText("Reported", { exact: true })).toBeVisible();
		await drawer.getByRole("button", { name: "Close notifications" }).click();
		await expect(bell).toHaveAccessibleName("Notifications");
		await expect(bell.locator("#action-count")).toBeHidden();
	});
});

test("switch connected projects without losing the active board on failure", {
	tag: ["@umpire-delivery", "@umpire-project-switch"],
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-project-picker-");
	const first = join(root, "Studio A");
	const second = join(root, "Studio B");
	await Promise.all([mkdir(first), mkdir(second)]);
	await withDashboard(root, ["--projects"], async (url) => {
		const planning = join(root, "planning.json");
		await writeFile(planning, JSON.stringify({ dueDate: "2026-11-26" }));
		for (const [project, title] of [
			[first, "Proof from A"],
			[second, "Edition from B"],
		] as const) {
			execFileSync(
				"bun",
				[
					cli,
					"track",
					"create",
					"issue",
					"--root",
					project,
					"--title",
					title,
					"--planning-file",
					planning,
				],
				{
					env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") },
				},
			);
		}
		await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
		await page.goto(url);
		const app = page;
		const folder = app.getByLabel("Project folder");
		const open = app.getByRole("button", { name: "Open project" });
		const change = app.getByRole("combobox", { exact: true, name: "Project" });
		const board = app.getByRole("region", { name: "Work board" });
		const proof = board.getByRole("button", { name: /Proof from A/ });
		const edition = board.getByRole("button", { name: /Edition from B/ });
		await expect(
			app.getByRole("heading", { exact: true, name: "Projects" }),
		).toBeVisible();
		await folder.fill(second);
		await open.click();
		await expect(app.getByRole("heading", { name: "Studio B" })).toBeVisible();
		await page.reload();
		await folder.fill(first);
		await open.click();
		const firstHeading = app.getByRole("heading", { name: "Studio A" });
		await expect(proof).toBeVisible();
		await expect.soft(firstHeading).toHaveScreenshot("project-heading.png", {
			maxDiffPixelRatio: 0.005,
		});
		await toggleSettings(page);
		await expect(change).toHaveValue(first);
		await expect(folder).toBeHidden();
		let releaseSwitch!: () => void;
		const held = new Promise<void>((resolve) => {
			releaseSwitch = resolve;
		});
		let intercepted = false;
		await page.route(`${url}/tool`, async (route) => {
			const params = route.request().postDataJSON();
			if (
				params.name !== "umpire_show_dashboard" ||
				params.arguments.projectRoot !== second ||
				intercepted
			)
				return route.continue();
			intercepted = true;
			await held;
			await route.abort("failed");
		});
		await expect(
			change.getByRole("option", { name: "Studio B" }),
		).toBeAttached();
		await change.selectOption(second);
		await expect.poll(() => intercepted).toBe(true);
		await expect(app.getByRole("button", { name: "New task" })).toBeDisabled();
		await expect(firstHeading).toBeVisible();
		await expect(change).toHaveValue(first);
		releaseSwitch();
		const failure = app
			.getByRole("status")
			.filter({ hasText: "Could not open" });
		await expect(failure).toBeVisible();
		await expect(firstHeading).toBeVisible();
		await expect(proof).toBeVisible();
		await change.selectOption(second);
		await expect(app.getByRole("heading", { name: "Studio B" })).toBeVisible();
		await expect(page.locator("#change-project")).toHaveValue(second);
		await expect(edition).toBeVisible();
		await expect(proof).toHaveCount(0);
		await app.getByRole("button", { name: "New task" }).click();
		await app.getByLabel("Title", { exact: true }).fill("B only");
		await app.getByRole("button", { name: "Save task" }).click();
		await expect(
			app.getByRole("dialog").getByRole("heading", { name: "B only" }),
		).toBeVisible();
		await app.getByRole("button", { name: "Close details" }).click();
		await toggleSettings(page);
		await expect(
			change.getByRole("option", { name: "Studio A" }),
		).toBeAttached();
		await change.selectOption(first);
		await expect(firstHeading).toBeVisible();
		await expect(proof).toBeVisible();
		await expect(edition).toHaveCount(0);
		await expect(app.getByText("B only", { exact: true })).toHaveCount(0);
	});
});

test("dashboard settings preselect the attached project", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-attached-project-");
	const first = join(root, 'Studio "A" & Co');
	await mkdir(first);
	await withDashboard(root, ["--project", first], async (url) => {
		await page.goto(url);
		await expect(
			page.getByRole("heading", { name: 'Studio "A" & Co' }),
		).toBeVisible();
		await toggleSettings(page);
		await expect(
			page.getByRole("combobox", { exact: true, name: "Project" }),
		).toHaveValue(first);
		await expect(page.getByLabel("Project folder")).toBeHidden();
	});
});

test("open the current board with long connected project names in the header", {
	tag: "@umpire-delivery",
}, async ({ page, request }) => {
	const root = await createCanonicalTempRoot("umpire-current-board-");
	const other = join(
		root,
		"A connected design studio with a long name for the project menu",
	);
	await mkdir(other);
	await withDashboard(root, [], async (url) => {
		const opened = await request.post(`${url}/tool`, {
			data: {
				arguments: { projectRoot: other },
				name: "umpire_show_dashboard",
			},
			headers: { Origin: url },
		});
		expect((await opened.json()).isError).toBeFalsy();
		await page.setViewportSize({ height: 989, width: 1253 });
		await page.goto(url);
		const project = page.getByRole("combobox", {
			exact: true,
			name: "Project",
		});
		const board = page.getByRole("heading", { name: "Work board" });
		await expect(board).toBeVisible();
		await toggleSettings(page);
		await expect(project).toHaveValue(root);
		await expect(
			project.getByRole("option", { name: /A connected design studio/ }),
		).toBeAttached();
		await page.evaluate(() => document.fonts.ready);
		for (const width of [1253, 320]) {
			await page.setViewportSize({ height: 989, width });
			const fits = await page.locator(".appbar").evaluate((header) => {
				const brand = header
					.querySelector(".breadcrumb")
					?.getBoundingClientRect();
				const actions = header
					.querySelector(".app-actions")
					?.getBoundingClientRect();
				if (!brand || !actions)
					throw new Error("Missing dashboard header controls");
				return (
					(brand.right <= actions.left || brand.bottom <= actions.top) &&
					actions.right <= header.getBoundingClientRect().right + 1
				);
			});
			expect(fits).toBe(true);
		}
		await page.reload();
		await expect(board).toBeVisible();
		await toggleSettings(page);
		await expect(project).toHaveValue(root);
	});
});

test("show only the operator and team count until the team picker opens", {
	tag: ["@umpire-delivery", "@umpire-team-picker"],
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-large-team-");
	const project = join(root, "Team Studio");
	const operator = "Design Operator";
	await mkdir(project);
	await withDashboard(root, ["--root", project], async (url) => {
		execFileSync("git", ["init", "--quiet", project]);
		execFileSync("git", ["-C", project, "config", "user.name", operator]);
		execFileSync("git", [
			"-C",
			project,
			"config",
			"user.email",
			"design@example.test",
		]);
		execFileSync(
			"bun",
			[
				"-e",
				`import { TrackingStore } from "./runtime/tracking-store.ts";
				const project = process.argv[1];
				const store = await TrackingStore.open(project);
				for (let index = 1; index <= 110; index++) {
					const owner = "Engineer " + String(index).padStart(3, "0");
					store.save(undefined, "issue", {
						planning: { dueDate: "2026-11-26", owner },
						title: "Work for " + owner,
					});
				}
				store.close();`,
				"--",
				project,
			],
			{ env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") } },
		);
		await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
		await page.setViewportSize({ height: 989, width: 320 });
		await page.goto(url);
		const team = page.locator("#team");
		const overflow = team.getByRole("button", {
			name: "Show 110 more team members",
		});
		const picker = page.getByRole("region", { name: "Team members" });
		const assignee = page.getByLabel("Filter by assignee");
		await expect(
			team.getByRole("button", { name: `Filter by ${operator}` }),
		).toBeVisible();
		await expect(overflow).toHaveText("+110");
		await expect.soft(overflow).toHaveScreenshot("team-overflow.png", {
			maxDiffPixelRatio: 0.005,
		});
		await expect(team.getByRole("button")).toHaveCount(2);
		await expect(assignee).toHaveValue("");
		await expect(picker).toBeHidden();
		await overflow.press("Enter");
		await expect(picker).toBeInViewport({ ratio: 1 });
		await expect(
			picker.getByRole("button", { name: /^Filter by Engineer/ }),
		).toHaveCount(110);
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
		).toBe(320);
		await picker
			.getByRole("button", { name: "Filter by Engineer 110" })
			.click();
		await expect(assignee).toHaveValue("Engineer 110");
		await expect(
			page
				.locator("#groups")
				.getByRole("button", { name: /Work for Engineer 110/ }),
		).toBeVisible();
		await expect(picker).toBeHidden();
		await expect(overflow).toBeFocused();
		await page.keyboard.press("Enter");
		await expect
			.soft(
				picker.getByRole("button", {
					name: "Filter by Engineer 110",
					pressed: true,
				}),
			)
			.toBeVisible();
		await page.keyboard.press("Escape");
		await expect(picker).toBeHidden();
		await expect(overflow).toBeFocused();
	});
});

test("scope standalone workload by locally tracked sprints", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-sprint-scope-");
	const project = join(root, "Sprint Studio");
	const empty = join(root, "Empty Studio");
	await Promise.all([mkdir(project), mkdir(empty)]);
	await withDashboard(root, ["--projects"], async (url) => {
		execFileSync("git", ["init", "--quiet", project]);
		execFileSync("git", ["-C", project, "config", "user.name", "Design"]);
		execFileSync("git", [
			"-C",
			project,
			"config",
			"user.email",
			"design@example.test",
		]);
		const planning = join(root, "planning.json");
		async function track(
			kind: "milestone" | "issue",
			title: string,
			dueDate: string,
			owner?: string,
			...args: string[]
		): Promise<string> {
			await writeFile(planning, JSON.stringify({ dueDate }));
			const output = execFileSync(
				"bun",
				[
					cli,
					"track",
					"create",
					kind,
					"--root",
					project,
					"--title",
					title,
					"--planning-file",
					planning,
					...args,
				],
				{
					encoding: "utf8",
					env: {
						...process.env,
						UMPIRE_TRACKING_HOME: join(root, "tracking"),
						...(owner && {
							GIT_COMMITTER_EMAIL: `${owner.toLowerCase()}@example.test`,
							GIT_COMMITTER_NAME: owner,
						}),
					},
				},
			);
			return JSON.parse(output).id;
		}
		const alphaName =
			"Sprint Alpha · Finish registration and approve the final proof";
		const alpha = await track("milestone", alphaName, "2026-11-27");
		const beta = await track("milestone", "Sprint Beta", "2026-11-28");
		await track(
			"issue",
			"Alpha open proof",
			"2026-11-26",
			"Design",
			"--milestone",
			alpha,
		);
		await track(
			"issue",
			"Alpha delivered proof",
			"2026-11-25",
			"Press",
			"--milestone",
			alpha,
			"--state",
			"closed",
		);
		await track(
			"issue",
			"Alpha next week",
			"2026-12-02",
			"Design",
			"--milestone",
			alpha,
		);
		await track(
			"issue",
			"Beta delivered print",
			"2026-11-25",
			"Press",
			"--milestone",
			beta,
			"--state",
			"closed",
		);
		await track("issue", "Unlinked open print", "2026-11-25", "Design");

		await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
		await page.goto(url);
		const folder = page.getByLabel("Project folder");
		const open = page.getByRole("button", { name: "Open project" });
		await folder.fill(empty);
		await open.click();
		await expect(
			page.getByRole("heading", { name: "Empty Studio" }),
		).toBeVisible();
		await page.reload();
		await folder.fill(project);
		await open.click();
		await expect(
			page.getByRole("heading", { name: "Sprint Studio" }),
		).toBeVisible();
		const scope = page.getByLabel("Workload scope");
		const owner = page.getByLabel("Filter by assignee");
		const board = page.getByRole("button", { name: /^Board/ });
		const archive = page.getByRole("button", { name: /^Archive/ });
		const work = page.locator("#groups");
		const calendar = page.getByRole("region", { name: "Due dates by day" });
		const progress = page.getByLabel("Sprint completion");
		const countdown = page.locator("#sprint-countdown");
		await toggleFilters(page);
		await owner.selectOption("");
		await toggleFilters(page);
		await expect(scope).toHaveValue("");
		await expect(board).toHaveText("Board 4");
		await expect(archive).toHaveText("Archive 2");
		await expect(countdown).toBeHidden();

		const proof = calendar.getByRole("button", { name: /Alpha open proof/ });
		const friday = calendar.locator('.day:has(time[datetime="2026-11-27"])');
		await expect(proof).toHaveAttribute("data-movable", "true");
		await expect(
			calendar.getByRole("button", { name: /Sprint Alpha/ }),
		).not.toHaveAttribute("data-movable", "true");
		let writes = 0;
		page.on("request", (request) => {
			if (
				request.url() === `${url}/tool` &&
				request.postDataJSON()?.name === "umpire_dashboard_schedule"
			)
				writes++;
		});
		await proof.dragTo(calendar.locator('time[datetime="2026-11-26"]'));
		await proof.dragTo(friday.locator("time"));
		await expect(
			friday.getByRole("button", { name: /Alpha open proof/ }),
		).toBeVisible();
		await expect(friday.locator('[data-lane="todo"] dd')).toHaveText("1");
		expect(writes).toBe(1);
		await expect(page.getByRole("dialog")).toHaveCount(0);
		await toggleSettings(page);
		await page.getByRole("button", { name: "Refresh workload" }).click();
		await toggleSettings(page);
		await expect(
			work.locator(".card", { hasText: "Alpha open proof" }).locator("time"),
		).toHaveAttribute("datetime", "2026-11-27");

		await scope.selectOption({ label: alphaName });
		await expect(
			page.getByRole("heading", { name: "Sprint board" }),
		).toBeVisible();
		await expect(
			work.getByRole("button", { name: /Alpha open proof/ }),
		).toBeVisible();
		await expect(
			work.getByRole("button", {
				name: /Beta delivered print|Unlinked open print|Alpha next week/,
			}),
		).toHaveCount(0);
		await expect(progress).toHaveAttribute("value", "50");
		await expect(countdown).toHaveText("2d 12h remaining");
		await expect(scope).toHaveAttribute("title", alphaName);
		await page
			.getByRole("button", { name: "Dashboard settings" })
			.press("Shift+Tab");
		const quickSearch = page.getByRole("button", { name: "Quick search" });
		await expect(quickSearch).toBeFocused();
		await quickSearch.press("Shift+Tab");
		await expect(page.getByRole("button", { name: "New task" })).toBeFocused();
		const header = page.locator(".sprint");
		for (const width of [743, 320]) {
			await page.setViewportSize({ height: 988, width });
			await page.evaluate(() => document.fonts.ready);
			const value = scope.locator("selectedcontent");
			await expect(value).toHaveCSS("text-overflow", "ellipsis");
			await expect(value).toHaveCSS("overflow", "hidden");
			expect(
				await value.evaluate(
					(label) =>
						label.clientWidth > 0 && label.scrollWidth > label.clientWidth,
				),
			).toBe(true);
			const layout = await header.evaluate((row) => {
				const centers = Array.from(
					row.querySelectorAll(
						"#project-heading, #milestone, #new-sprint, #sprint-countdown, #sprint-progress, #sprint-ratio, #team",
					),
					(element) => {
						const bounds = element.getBoundingClientRect();
						return bounds.top + bounds.height / 2;
					},
				);
				return {
					fits: row.scrollWidth <= row.clientWidth,
					spread: Math.max(...centers) - Math.min(...centers),
				};
			});
			expect(layout.fits).toBe(true);
			if (width === 743) expect(layout.spread).toBeLessThan(2);
			else expect(layout.spread).toBeGreaterThan(30);
			await header.screenshot({
				path: test.info().outputPath(`sprint-header-${width}.png`),
			});
		}
		await page.setViewportSize({ height: 960, width: 1440 });
		await expect(
			calendar.getByRole("button", { name: /Alpha open proof/ }),
		).toBeVisible();
		await expect(
			calendar.getByRole("button", { name: /Unlinked open print/ }),
		).toHaveCount(0);
		await expect(
			calendar.locator(
				'.day:has(time[datetime="2026-11-25"]) [data-lane="closed"] dd',
			),
		).toHaveText("1");
		await archive.click();
		await expect(
			work.getByRole("button", { name: /Alpha delivered proof/ }),
		).toBeVisible();
		await expect(
			work.getByRole("button", {
				name: /Beta delivered print|Alpha open proof/,
			}),
		).toHaveCount(0);
		await board.click();

		await toggleFilters(page);
		await owner.selectOption({ label: "Press" });
		await toggleFilters(page);
		await expect(progress).toHaveAttribute("value", "100");
		await expect(
			work.getByRole("button", { name: /Alpha open proof/ }),
		).toHaveCount(0);
		await toggleFilters(page);
		await owner.selectOption("");
		await toggleFilters(page);
		await page.getByRole("button", { name: "Next week" }).click();
		await expect(
			work.getByRole("button", { name: /Alpha next week/ }),
		).toBeVisible();
		await expect(
			work.getByRole("button", { name: /Alpha open proof/ }),
		).toHaveCount(0);
		await expect(
			calendar.getByRole("button", { name: /Alpha next week/ }),
		).toBeVisible();
		await page.getByLabel("Show on board").uncheck();
		await expect(board).toHaveText("Board 3");
		await expect(
			calendar.getByRole("button", { name: /Alpha open proof/ }),
		).toHaveCount(0);

		await toggleSettings(page);
		await page.getByRole("button", { name: "Refresh workload" }).click();
		await toggleSettings(page);
		await expect(page.locator("#refresh")).toBeEnabled();
		await expect(scope).toHaveValue(alpha);
		await page.getByRole("button", { name: "This week" }).click();
		await page.getByLabel("Show on board").check();
		await scope.selectOption({ label: "Sprint Beta" });
		await expect(
			work.getByRole("button", { name: /Beta delivered print/ }),
		).toBeVisible();
		await expect(board).toHaveText("Board 1");
		await expect(archive).toHaveText("Archive 1");
		await expect(scope).toHaveValue(beta);
		const teamMore = page.locator("#team-more");
		await expect(teamMore).toBeVisible();
		await expect(teamMore).toHaveText("+1");
		await scope.selectOption({ label: "No sprint" });
		await expect(
			work.getByRole("button", { name: /Unlinked open print/ }),
		).toBeVisible();
		await expect(board).toHaveText("Board 1");
		await expect(archive).toHaveText("Archive 0");
		await expect(countdown).toBeHidden();
		await expect(teamMore).toHaveJSProperty("hidden", true);
		await expect(teamMore).toBeHidden();
		await page.getByRole("button", { name: "Filter by Design" }).click();
		await expect(owner).toHaveValue("Design");
		await scope.selectOption({ label: "Sprint Beta" });
		await expect(teamMore).toBeVisible();
		await expect(teamMore).toHaveText("+1");

		await toggleSettings(page);
		await page
			.getByRole("combobox", { exact: true, name: "Project" })
			.selectOption(empty);
		await expect(
			page.getByRole("heading", { name: "Empty Studio" }),
		).toBeVisible();
		await expect(scope).toHaveValue("");
		await expect(scope.locator("option")).toHaveText(["All work", "No sprint"]);
	});
});

test("create a sprint and move a task into and out of it from the standalone board", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-sprint-edit-");
	const project = join(root, "Sprint Workshop");
	await mkdir(project);
	await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
	const sprintName = "Proof sprint";
	await withDashboard(root, ["--root", project], async (url) => {
		await page.goto(url);
		await expect(
			page.getByRole("heading", { name: "Sprint Workshop" }),
		).toBeVisible();
		await page.getByLabel("Show on board").uncheck();
		await page.getByRole("button", { name: "New task" }).click();
		await page.getByLabel("Title", { exact: true }).fill("Review the proof");
		await page.getByRole("button", { name: "Save task" }).click();

		const drawer = page.getByRole("dialog", { name: "Review the proof" });
		const close = drawer.getByRole("button", { name: "Close details" });
		await expect(drawer).toBeVisible();
		await close.click();

		await page.getByRole("button", { exact: true, name: "New sprint" }).click();
		const sprintForm = page.getByRole("dialog", { name: "New sprint" });
		await sprintForm.getByLabel("Sprint name").fill(sprintName);
		await sprintForm.getByLabel("End date").fill("2026-11-27");
		await sprintForm.getByRole("button", { name: "Save sprint" }).click();
		await expect(sprintForm).toBeHidden();

		const scope = page.getByLabel("Workload scope");
		const selectedSprint = scope.locator("option:checked");
		const task = page
			.locator("#groups")
			.getByRole("button", { name: /Review the proof/ });
		await expect(selectedSprint).toHaveText(sprintName);
		await expect(page.locator("#sprint-countdown")).toHaveText(
			"2d 12h remaining",
		);
		await expect(task).toHaveCount(0);

		await scope.selectOption({ label: "No sprint" });
		await task.click();
		const sprint = drawer.getByLabel("Sprint", { exact: true });
		await sprint.selectOption({ label: sprintName });
		await expect(task).toHaveCount(0);
		await close.click();

		await scope.selectOption({ label: sprintName });
		await expect(task).toBeVisible();
		await toggleSettings(page);
		const refresh = page.getByRole("button", { name: "Refresh workload" });
		await refresh.click();
		await expect(refresh).toBeEnabled();
		await expect(selectedSprint).toHaveText(sprintName);
		await task.click();
		await expect(sprint.locator("option:checked")).toHaveText(sprintName);
		await sprint.selectOption({ label: "No sprint" });
		await expect(task).toHaveCount(0);
		await close.click();

		await scope.selectOption({ label: "No sprint" });
		await expect(task).toBeVisible();
	});

	const readOnly = process.env.UMPIRE_PREVIEW_URL;
	if (!readOnly)
		throw new Error("The read-only dashboard fixture did not start.");
	await page.goto(readOnly);
	await expect(
		page.getByRole("heading", { name: "Print Studio" }),
	).toBeVisible();
	await expect(page.getByRole("button", { name: "New sprint" })).toBeHidden();
	await page
		.locator("#groups")
		.getByRole("button", { name: /Prepare the colour proof/ })
		.click();
	const drawer = page.getByRole("dialog", { name: "Prepare the colour proof" });
	await expect(
		drawer.getByText("Check the registration marks against the proof."),
	).toBeVisible();
	await expect(drawer.getByLabel("Sprint", { exact: true })).toBeHidden();
	await expect(
		drawer.getByRole("button", { name: "Save sprint" }),
	).toBeHidden();
});

test(
	"date views split open work at today and reschedule only the selected editable tasks",
	{
		tag: "@umpire-delivery",
	},
	async ({ page }, info) => {
		const root = await createCanonicalTempRoot("umpire-date-views-");
		await withDashboard(root, ["--root", root], async (url) => {
			const retryId = execFileSync(
				"bun",
				[
					"-e",
					`
				import { TrackingStore } from "./runtime/tracking-store.ts";
				import { humanCreator } from "./runtime/tracking-identity.ts";
				const store = await TrackingStore.open(process.argv[1]);
				const actor = await humanCreator(process.argv[1], false);
				function task(title, dueDate, owner = actor.name, state = "open") {
					return store.save(undefined, "issue", {
						title, state, planning: { dueDate, owner }
					}, { creator: actor.name, creatorEmail: actor.email }).id;
				}
				task("Later print", "2027-02-01");
				task("Today print", "2027-01-04");
				console.log(task("Yesterday proof", "2027-01-03"));
				task("December proof", "2026-12-31");
				task("Other copy", "2027-01-02");
				task("Peer copy", "2027-01-01", "Another operator");
				task("Closed copy", "2027-01-01", actor.name, "closed");
				task("Undated copy", null);
				store.save(undefined, "milestone", { title: "Print sprint", planning: { dueDate: "2027-01-01" } });
				store.close();`,
					"--",
					root,
				],
				{
					encoding: "utf8",
					env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") },
				},
			).trim();
			await page.clock.setFixedTime(new Date("2027-01-04T12:00:00Z"));
			await page.goto(url);
			await toggleFilters(page);
			await page.getByLabel("Filter by assignee").selectOption("");
			await toggleFilters(page);
			const overdue = page.locator("#overdue");
			const upcoming = page.locator("#upcoming");
			const list = page.locator("#groups");
			const select = (title: string) =>
				page.getByRole("checkbox", { exact: true, name: `Select ${title}` });
			await expect(overdue).toContainText("4");
			await expect(upcoming).toContainText("2");
			await upcoming.click();
			await expect(page.locator("#board-period")).toHaveText(
				"Open work due today or later",
			);
			await expect(list).toHaveText(/Today print.*Later print/s);
			await expect(list).not.toContainText(/copy|proof|Print sprint/);
			await overdue.click();
			await expect(list).toHaveText(
				/December proof.*Peer copy.*Other copy.*Yesterday proof/s,
			);
			await expect(list).not.toContainText(
				/Closed copy|Undated copy|Print sprint/,
			);
			await expect(select("Peer copy")).toBeDisabled();
			await select("Yesterday proof").check();
			const mixed = page.getByRole("checkbox", { name: "Select all editable" });
			await expect(mixed).toBeChecked({ indeterminate: true });
			const calendarStyle = await page
				.locator("#due-on-board")
				.evaluate((box) => {
					const style = getComputedStyle(box);
					return {
						background: style.backgroundColor,
						radius: style.borderRadius,
						width: style.width,
					};
				});
			for (const box of [mixed, select("Yesterday proof")]) {
				await expect(box).toHaveCSS(
					"background-color",
					calendarStyle.background,
				);
				await expect(box).toHaveCSS("width", calendarStyle.width);
				await expect(box).toHaveCSS("border-radius", calendarStyle.radius);
			}
			await expect(mixed).not.toHaveCSS("background-image", "none");
			await upcoming.click();
			await overdue.click();
			await expect(select("Yesterday proof")).not.toBeChecked();
			await page.getByRole("checkbox", { name: "Select all editable" }).check();
			await expect(select("Other copy")).toBeChecked();
			await page.getByRole("searchbox").fill("proof");
			await expect(overdue).toContainText("2");
			await expect(select("December proof")).toBeChecked();
			await expect(select("Yesterday proof")).toBeChecked();
			await page.setViewportSize({ height: 988, width: 743 });
			await page.screenshot({ path: info.outputPath("overdue-selection.png") });
			const attempts: string[] = [];
			await page.route(`${url}/tool`, async (route) => {
				const request = route.request().postDataJSON();
				if (request.name !== "umpire_dashboard_schedule")
					return route.continue();
				attempts.push(request.arguments.id);
				if (request.arguments.id === retryId)
					return route.fulfill({ status: 503 });
				return route.continue();
			});
			await page.getByLabel("New due date").fill("2027-02-02");
			await page
				.getByRole("button", { exact: true, name: "Reschedule" })
				.click();
			const result = page.locator("#schedule-result");
			await expect(result).toContainText("1 rescheduled");
			await expect(result).toContainText("1 could not be confirmed");
			expect(attempts).toHaveLength(2);
			await page.getByText("Review changes", { exact: true }).click();
			await expect(page.locator("#schedule-errors li")).toContainText(
				"Yesterday proof",
			);
			await expect(select("December proof")).toHaveCount(0);
			await expect(select("Yesterday proof")).toBeChecked();
			await page.unroute(`${url}/tool`);
			await page.getByRole("button", { name: /this week.*8 Jan/i }).click();
			await expect(overdue).toContainText("0");
			await page.reload();
			await upcoming.click();
			for (const [title, date] of [
				["December proof", "2027-02-02"],
				["Yesterday proof", "2027-01-08"],
			] as const) {
				await list.getByRole("button", { name: new RegExp(title) }).click();
				const detail = page.getByRole("dialog", { name: title });
				await expect(
					detail.getByLabel("Due date", { exact: true }),
				).toHaveValue(date);
				await detail.getByRole("button", { name: "Close details" }).click();
			}
			await overdue.click();
			await expect(list).toContainText("Other copy");
			await page.clock.setFixedTime(new Date("2027-01-10T12:00:00Z"));
			await page.reload();
			await overdue.click();
			await select("Yesterday proof").check();
			await expect(
				page.getByRole("button", { name: /this week.*10 Jan/i }),
			).toBeEnabled();
		});
	},
);

test("read-only date views do not offer scheduling writes", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const url = process.env.UMPIRE_PREVIEW_URL;
	if (!url) throw new Error("The read-only dashboard fixture did not start.");
	await page.clock.setFixedTime(new Date("2026-11-25T12:00:00Z"));
	await page.goto(url);
	await page.locator("#upcoming").click();
	await expect(page.locator("#groups")).toContainText(
		"Prepare the colour proof",
	);
	await expect(
		page.getByRole("checkbox", { disabled: false, name: /^Select / }),
	).toHaveCount(0);
	await expect(
		page.getByRole("button", { disabled: false, name: "Reschedule" }),
	).toHaveCount(0);
});

test("bulk scheduling includes offscreen tasks, skips unchanged dates and stops between writes", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-bulk-dates-");
	await withDashboard(root, ["--root", root], async (url) => {
		execFileSync(
			"bun",
			[
				"-e",
				`
			import { TrackingStore } from "./runtime/tracking-store.ts";
			import { humanCreator } from "./runtime/tracking-identity.ts";
			const store = await TrackingStore.open(process.argv[1]);
			const actor = await humanCreator(process.argv[1], false);
			for (let i=0;i<=60;i++) store.save(undefined,"issue",{
				title:"Print "+i,
				planning:{owner:actor.name,dueDate:i===60?"2027-02-01":"2027-01-08"}
			},{creator:actor.name,creatorEmail:actor.email});
			store.close();`,
				"--",
				root,
			],
			{ env: { ...process.env, UMPIRE_TRACKING_HOME: join(root, "tracking") } },
		);
		await page.clock.setFixedTime(new Date("2027-01-04T12:00:00Z"));
		await page.goto(url);
		await page.locator("#upcoming").click();
		const all = page.getByRole("checkbox", { name: "Select all editable" });
		await all.check();
		await expect(page.locator("#selected-count")).toHaveText("61 selected");
		await expect(
			page.getByRole("checkbox", { name: "Select Print 60" }),
		).toHaveCount(0);
		let writes = 0;
		const pending = heldRoute();
		await page.route(`${url}/tool`, (route) => {
			if (
				route.request().postDataJSON().name === "umpire_dashboard_schedule" &&
				++writes === 2
			)
				return pending.capture(route);
			return route.continue();
		});
		await page.getByRole("button", { name: /this week.*8 Jan/i }).click();
		const result = page.locator("#schedule-result");
		await expect(result).toContainText("1 rescheduled");
		await expect(result).toContainText("60 already due");
		expect(writes).toBe(1);
		await all.check();
		await page.getByLabel("New due date").fill("2027-02-02");
		await page.getByRole("button", { exact: true, name: "Reschedule" }).click();
		const request = await pending.request;
		try {
			await page.getByRole("button", { name: "Stop after this item" }).click();
		} finally {
			await request.continue();
		}
		await expect(result).toContainText("60 not attempted");
		expect(writes).toBe(2);
		await expect(page.locator("#selected-count")).toHaveText("60 selected");
		await page.getByRole("searchbox").fill("Print 60");
		await expect(page.locator("#groups time")).toHaveAttribute(
			"datetime",
			"2027-01-08",
		);
	});
});

test("bulk scheduling checks skipped dates after a failed refresh and a concurrent edit", {
	tag: "@umpire-delivery",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-date-readback-");
	await withDashboard(root, ["--root", root], async (url) => {
		const env = {
			...process.env,
			UMPIRE_TRACKING_HOME: join(root, "tracking"),
		};
		const planning = join(root, "date.json");
		await writeFile(planning, JSON.stringify({ dueDate: "2027-01-08" }));
		const { id } = JSON.parse(
			execFileSync(
				"bun",
				[
					cli,
					"track",
					"create",
					"issue",
					"--root",
					root,
					"--title",
					"Print cover",
					"--planning-file",
					planning,
				],
				{ encoding: "utf8", env },
			),
		);
		await page.clock.install({ time: new Date("2027-01-04T12:00:00Z") });
		await page.clock.pauseAt(new Date("2027-01-04T12:00:01Z"));
		await page.goto(url);
		await page.locator("#upcoming").click();
		const item = page.getByRole("checkbox", { name: "Select Print cover" });
		const week = page.getByRole("button", { name: /this week.*8 Jan/i });
		const result = page.locator("#schedule-result");
		await item.check();
		await page.route(`${url}/tool`, (route) =>
			route.request().postDataJSON().name === "umpire_dashboard_refresh"
				? route.fulfill({ status: 503 })
				: route.continue(),
		);
		await week.click();
		await expect(result).toContainText("1 skipped based on the displayed date");
		await expect(result).toContainText("Refresh to check the latest dates");
		await page.unroute(`${url}/tool`);
		await writeFile(planning, JSON.stringify({ dueDate: "2027-01-11" }));
		execFileSync(
			"bun",
			[cli, "track", "edit", id, "--root", root, "--planning-file", planning],
			{ env },
		);
		await item.check();
		await week.click();
		await expect(result).toContainText("1 could not be confirmed");
		await expect(page.locator("#schedule-errors li")).toContainText(
			"Print cover",
		);
		await expect(page.locator("#groups time")).toHaveAttribute(
			"datetime",
			"2027-01-11",
		);
		await item.check();
		await week.click();
		await expect(result).toContainText("1 rescheduled");
		await expect(page.locator("#groups time")).toHaveAttribute(
			"datetime",
			"2027-01-08",
		);
	});
});
