import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startDashboardPreview } from "../../scripts/preview-dashboard.mjs";
import { registerDashboard } from "../dashboard.ts";
import { writeSyncSettings } from "../preferences.ts";
import { humanCreator } from "../tracking-identity.ts";
import { TrackingStore } from "../tracking-store.ts";

test("a hosted status grant cannot publish or expose the operator's sync settings", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-hosted-sync-"));
	const previous = process.env.UMPIRE_TRACKING_HOME;
	process.env.UMPIRE_TRACKING_HOME = join(root, "tracker");
	const tools = new Map();
	const project = join(root, "project");
	await mkdir(project);
	try {
		const store = await TrackingStore.open(project);
		const draft = store.save(undefined, "issue", { title: "Local task" });
		const actor = await humanCreator(project, false);
		const task = store.assign(draft.id, draft.revision, actor.name, actor);
		store.close();
		await writeSyncSettings(project, {
			destination: "jira:example.atlassian.net/TEAM",
			mode: "automatic",
		});
		registerDashboard(
			{
				registerResource() {},
				registerTool: (name, _, handler) => tools.set(name, handler),
			},
			"",
			async () => project,
			{ active: 0 },
			true,
			false,
		);
		expect(tools.has("umpire_dashboard_sync_settings")).toBe(false);
		expect(tools.has("umpire_dashboard_sync_task")).toBe(false);
		expect(tools.has("umpire_answer_in_chat")).toBe(false);
		const board = await tools.get("umpire_show_dashboard")({});
		expect(board.structuredContent.data.sync).toBeUndefined();
		const moved = await tools.get("umpire_dashboard_move")({
			destination: "done",
			expectedRevision: task.revision,
			id: task.id,
		});
		expect(moved.structuredContent.data).toEqual({ id: task.id });
		const detail = await tools.get("umpire_dashboard_item")({ id: task.id });
		expect(detail.structuredContent.data.state).toBe("closed");
		expect(detail.structuredContent.data.syncProblem).toBeUndefined();
	} finally {
		if (previous === undefined) delete process.env.UMPIRE_TRACKING_HOME;
		else process.env.UMPIRE_TRACKING_HOME = previous;
		await rm(root, { force: true, recursive: true });
	}
});

test("browser preview confines tool calls to same-origin reads of one project", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-preview-"));
	const project = join(root, "preview-project");
	const previous = {
		UMPIRE_TRACKING_HOME: process.env.UMPIRE_TRACKING_HOME,
		XDG_STATE_HOME: process.env.XDG_STATE_HOME,
	};
	process.env.UMPIRE_TRACKING_HOME = join(root, "tracker");
	process.env.XDG_STATE_HOME = join(root, "state");
	try {
		await mkdir(project);
		const preview = await startDashboardPreview({ port: 0, project });
		try {
			const { url } = preview;
			const call = (name, origin = url, args = {}) =>
				fetch(`${url}/tool`, {
					body: JSON.stringify({ arguments: args, name }),
					headers: {
						"Content-Type": "application/json",
						...(origin !== null && { Origin: origin }),
					},
					method: "POST",
				});
			expect(new URL(url).hostname).toBe("127.0.0.1");
			const page = await fetch(url);
			expect(page.status).toBe(200);
			expect(page.headers.get("cache-control")).toBe("no-store");
			expect(page.headers.get("x-content-type-options")).toBe("nosniff");
			expect(page.headers.get("x-frame-options")).toBe("DENY");
			await page.body?.cancel();
			expect((await fetch(`${url}/tool`)).status).toBe(404);
			expect((await call("umpire_show_dashboard", null)).status).toBe(403);
			expect(
				(await fetch(url, { headers: { Host: "example.invalid" } })).status,
			).toBe(403);
			expect(
				(await call("umpire_show_dashboard", "https://example.invalid")).status,
			).toBe(403);
			expect((await call("umpire_dashboard_move")).status).toBe(403);
			expect((await call("umpire_dashboard_sync_settings")).status).toBe(403);
			expect((await call("umpire_dashboard_sync_task")).status).toBe(403);
			const opened = await (await call("umpire_show_dashboard")).json();
			expect(opened.structuredContent.data.sync).toBeUndefined();
			expect(opened.structuredContent.data).toMatchObject({
				canMove: false,
				project: "preview-project",
			});
			const other = await (
				await call("umpire_show_dashboard", url, { projectRoot: root })
			).json();
			expect(other.isError).toBe(true);
		} finally {
			await preview.close();
		}
	} finally {
		for (const [key, value] of Object.entries(previous)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
		await rm(root, { force: true, recursive: true });
	}
});

test("the editable browser keeps writes scoped and rejects stale revisions", async () => {
	const { startBrowserDashboard } = await import("@umpire/dashboard-server");
	const root = await mkdtemp(join(tmpdir(), "umpire-browser-scope-"));
	const project = join(root, "project");
	await mkdir(project);
	const trackingHome = process.env.UMPIRE_TRACKING_HOME;
	process.env.UMPIRE_TRACKING_HOME = join(root, "tracking");
	let browser;
	try {
		browser = await startBrowserDashboard({
			editable: true,
			port: 0,
			project,
			runtimeDirectory: join(import.meta.dirname, "../../dist/plugin/runtime"),
		});
		const call = (name, args, origin = browser.url) =>
			fetch(`${browser.url}/tool`, {
				body: JSON.stringify({ arguments: args, name }),
				headers: { "Content-Type": "application/json", Origin: origin },
				method: "POST",
			});
		const task = { body: "", title: "Original" };
		expect(
			(await call("umpire_dashboard_create", task, "https://example.invalid"))
				.status,
		).toBe(403);
		expect((await call("umpire_open_dashboard", {})).status).toBe(403);
		expect(
			(
				await (
					await call("umpire_dashboard_create", { ...task, projectRoot: root })
				).json()
			).isError,
		).toBe(true);
		const created = await (await call("umpire_dashboard_create", task)).json();
		const id = created.structuredContent.data.id;
		const item = async () =>
			(await (await call("umpire_dashboard_item", { id })).json())
				.structuredContent.data;
		const { revision: expectedRevision } = await item();
		const edit = { ...task, expectedRevision, id, title: "Updated" };
		expect(
			(await (await call("umpire_dashboard_edit", edit)).json()).isError,
		).toBeFalsy();
		expect(
			(
				await (
					await call("umpire_dashboard_edit", { ...edit, title: "Stale" })
				).json()
			).isError,
		).toBe(true);
		expect((await item()).title).toBe("Updated");
		await mkdir(join(project, ".umpire"), { recursive: true });
		await writeFile(join(project, ".umpire", "config.json"), "invalid");
		const board = (await (await call("umpire_show_dashboard", {})).json())
			.structuredContent.data;
		expect(board.sync).toMatchObject({ destinations: [], unavailable: true });
		expect(board.items[0].title).toBe("Updated");
		expect((await item()).title).toBe("Updated");
		expect(
			(
				await (
					await call("umpire_dashboard_sync_settings", {
						settings: { mode: "off" },
					})
				).json()
			).isError,
		).toBeFalsy();
	} finally {
		await browser?.close();
		if (trackingHome === undefined) delete process.env.UMPIRE_TRACKING_HOME;
		else process.env.UMPIRE_TRACKING_HOME = trackingHome;
		await rm(root, { force: true, recursive: true });
	}
});

test("global dashboard writes and reads use the grant for the opened project", async () => {
	const { startBrowserDashboard } = await import("@umpire/dashboard-server");
	const { dashboardVerification } = await import("../web-guide-dashboard.ts");
	const root = await mkdtemp(join(tmpdir(), "umpire-global-grants-"));
	const first = join(root, "First");
	const second = join(root, "Second");
	await Promise.all([mkdir(first), mkdir(second)]);
	const previous = {
		UMPIRE_TRACKING_HOME: process.env.UMPIRE_TRACKING_HOME,
		XDG_STATE_HOME: process.env.XDG_STATE_HOME,
	};
	process.env.UMPIRE_TRACKING_HOME = join(root, "tracker");
	process.env.XDG_STATE_HOME = join(root, "state");
	let browser;
	try {
		const verification = dashboardVerification();
		let replayable = false;
		const commands = [];
		browser = await startBrowserDashboard({
			editable: true,
			port: 0,
			runtimeDirectory: join(import.meta.dirname, "../../dist/plugin/runtime"),
			verification: {
				...verification,
				async bug(project, task, command) {
					commands.push({ command, project, task });
					return { ok: true };
				},
				async list(project, task) {
					return {
						...(await verification.list(project, task)),
						bug: replayable,
					};
				},
			},
		});
		const catalog = (
			token,
			origin = browser.url,
			body = { action: "library" },
		) =>
			fetch(`${browser.url}/verification/library`, {
				body: JSON.stringify(body),
				headers: {
					"Content-Type": "application/json",
					Origin: origin,
					"X-Umpire-Project": token,
				},
				method: "POST",
			});
		const call = async (name, args) =>
			(
				await fetch(`${browser.url}/tool`, {
					body: JSON.stringify({ arguments: args, name }),
					headers: { "Content-Type": "application/json", Origin: browser.url },
					method: "POST",
				})
			).json();
		expect(
			(await call("umpire_open_dashboard", {})).structuredContent,
		).toMatchObject({ projects: [], selectProject: true });
		const requests = await TrackingStore.open(first);
		const step = requests.requestAction({
			request: {
				component: "ManualStep",
				data: { instruction: "Restart the device." },
			},
		});
		requests.close();
		const opened = await call("umpire_show_dashboard", { projectRoot: first });
		expect(opened._meta.verificationLibrary).toBe(true);
		const scope = {
			moveToken: opened.structuredContent.data.moveToken,
			projectRoot: first,
		};
		expect(opened._meta.inbox.createSurface.components[0].component).toBe(
			"ActionList",
		);
		expect(opened._meta.inbox.createSurface.dataModel.data.actions).toEqual([
			step,
		]);
		const action = {
			id: step.id,
			response: "report",
			revision: step.revision,
			token: opened._meta.actionTickets[step.id],
		};
		expect(
			(
				await call("umpire_respond_action", {
					...scope,
					action,
					projectRoot: second,
				})
			).isError,
		).toBe(true);
		expect(
			(await call("umpire_respond_action", { ...scope, action }))
				.structuredContent.data.recent[0].status,
		).toBe("reported");
		expect(
			(await call("umpire_respond_action", { ...scope, action })).isError,
		).toBe(true);
		expect(
			(await call("umpire_dashboard_refresh", scope))._meta.inbox.createSurface
				.dataModel.data.actions,
		).toHaveLength(0);
		expect(
			(await catalog(scope.moveToken, "https://example.invalid")).status,
		).toBe(403);
		expect((await catalog("wrong")).status).toBe(403);
		expect(await (await catalog(scope.moveToken)).json()).toEqual({
			entries: [],
			targets: [],
		});
		expect(
			(
				await catalog(scope.moveToken, browser.url, {
					action: "library",
					projectRoot: second,
				})
			).status,
		).toBe(400);
		const task = { body: "", title: "First only" };
		expect(
			(
				await call("umpire_dashboard_create", {
					...task,
					...scope,
					projectRoot: second,
				})
			).isError,
		).toBe(true);
		expect(
			(
				await call("umpire_dashboard_refresh", {
					...scope,
					projectRoot: second,
				})
			).isError,
		).toBe(true);
		const created = await call("umpire_dashboard_create", {
			...task,
			...scope,
		});
		expect(created.isError).toBeFalsy();
		const { id } = created.structuredContent.data;
		const { openLibrary } = await import("../verification-library.ts");
		const png = await readFile(
			join(import.meta.dirname, "../ui/assets/umpire-icon.png"),
		);
		const library = await openLibrary(first);
		let imageId;
		try {
			imageId = library.screenshot(id, "Annotated finding.png", png);
		} finally {
			library.close();
		}
		const image = (origin = browser.url, asset = imageId) =>
			fetch(`${browser.url}/verification`, {
				body: JSON.stringify({ imageId: asset, task: id }),
				headers: { "Content-Type": "application/json", Origin: origin },
				method: "POST",
			});
		const verify = { action: "verify", revision: "a".repeat(64) };
		const bug = (origin = browser.url, command = verify, task = id) =>
			fetch(`${browser.url}/verification`, {
				body: JSON.stringify({ bug: command, task }),
				headers: { "Content-Type": "application/json", Origin: origin },
				method: "POST",
			});
		expect((await image()).status).toBe(403);
		const detail = await call("umpire_dashboard_item", { ...scope, id });
		expect(detail.structuredContent.data.screenshots).toEqual([
			{ id: imageId, name: "Annotated finding.png" },
		]);
		expect((await image("https://example.invalid")).status).toBe(403);
		expect((await image(browser.url, "a".repeat(64))).status).toBe(403);
		expect(await (await image()).text()).toBe(
			`data:image/png;base64,${png.toString("base64")}`,
		);
		expect((await bug()).status).toBe(403);
		replayable = true;
		const ticket = await call("umpire_dashboard_item", { ...scope, id });
		expect(ticket.structuredContent.data.bug).toBe(true);
		expect((await bug("https://example.invalid")).status).toBe(403);
		expect((await bug(browser.url, verify, crypto.randomUUID())).status).toBe(
			403,
		);
		expect(
			(await bug(browser.url, { ...verify, projectRoot: second })).status,
		).toBe(400);
		expect(await (await bug()).json()).toEqual({ ok: true });
		expect(commands).toEqual([{ command: verify, project: first, task: id }]);
		expect(
			(await call("umpire_dashboard_refresh", scope)).structuredContent.data
				.items[0].title,
		).toBe(task.title);
		expect(
			(await call("umpire_show_dashboard", { projectRoot: second }))
				.structuredContent.data.total,
		).toBe(0);
		expect((await catalog(scope.moveToken)).status).toBe(403);
		expect((await image()).status).toBe(403);
		expect((await bug()).status).toBe(403);
		expect(commands).toHaveLength(1);
	} finally {
		await browser?.close();
		for (const [key, value] of Object.entries(previous)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
		await rm(root, { force: true, recursive: true });
	}
});
