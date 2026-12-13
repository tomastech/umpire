import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { expect, test } from "@playwright/test";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";

const runtime = join(
	process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
	"dist/plugin/runtime",
);
test("standalone setup detects changes by another session and preserves the project profile", {
	tag: "@umpire-setup",
}, async ({ page }) => {
	const root = await createCanonicalTempRoot("umpire-first-run-");
	const project = join(root, "Orbit");
	await mkdir(project);
	const server = spawn(
		"bun",
		[join(runtime, "cli.js"), "setup-ui", "--root", project],
		{
			cwd: project,
			env: {
				...process.env,
				HOME: root,
				UMPIRE_TRACKING_HOME: join(root, "tracking"),
				XDG_CONFIG_HOME: join(root, "config"),
				XDG_STATE_HOME: join(root, "state"),
			},
			stdio: ["ignore", "pipe", "pipe"],
		},
	);
	const exited = once(server, "exit");
	const lines = createInterface({ input: server.stdout });
	try {
		const { value } = await lines[Symbol.asyncIterator]().next();
		if (!value?.startsWith("http://127.0.0.1:"))
			throw new Error("Setup did not open a loopback address");
		await page.goto(value);
		const apply = page.getByRole("button", { name: "Apply and verify" });
		await expect(apply).toBeEnabled();
		await expect(page.getByRole("radio", { name: "Local" })).toBeChecked();
		const profile = join(project, ".umpire/project.md");
		await expect(readFile(profile, "utf8")).rejects.toMatchObject({
			code: "ENOENT",
		});
		const peer = await page.context().newPage();
		await peer.goto(value);
		await expect(
			peer.getByRole("button", { name: "Apply and verify" }),
		).toBeEnabled();
		await apply.click();
		await expect(page.getByText("Setup verified.")).toBeVisible();
		await expect(page.getByRole("radio", { name: "Local" })).toBeDisabled();
		await writeFile(
			profile,
			"# Team instructions\nKeep our project conventions.\n",
		);
		await peer.getByRole("button", { name: "Apply and verify" }).click();
		await expect(
			peer.getByText(/Project settings changed while/),
		).toBeVisible();
		await peer.getByRole("button", { name: "Reload current settings" }).click();
		await expect(peer.getByText("Setup verified.")).toBeVisible();
		await expect(
			peer.getByRole("button", { name: "Apply and verify" }),
		).toBeHidden();
		await peer.close();
		expect(await readFile(profile, "utf8")).toContain(
			"Keep our project conventions.",
		);
		execFileSync("git", ["init", "-q"], { cwd: project });
		await page.reload();
		await page.getByLabel("Set the Git author", { exact: false }).check();
		await page.getByLabel("Commit name").fill("Alex Lee");
		await page.getByLabel("Commit email").fill("alex@example.test");
		await expect(apply).toBeEnabled();
		await apply.click();
		await expect(page.getByText("Alex Lee <alex@example.test>")).toBeVisible();
		expect(
			execFileSync("git", ["config", "--local", "user.email"], {
				cwd: project,
				encoding: "utf8",
			}).trim(),
		).toBe("alex@example.test");
	} finally {
		lines.close();
		server.kill("SIGTERM");
		await exited;
		await rm(root, { force: true, recursive: true });
	}
});

test("inline setup refreshes provider checks and submits only the latest confirmed preview", {
	tag: "@umpire-setup",
}, async ({ page }) => {
	const html = await readFile(join(runtime, "setup.html"), "utf8");
	await page.route("**/*", (route) => route.abort());
	await page.route("https://fixture.test/", (route) =>
		route.fulfill({
			body: '<style>body{margin:0}iframe{width:100%;border:0;height:1500px}</style><iframe title="Setup" sandbox="allow-scripts"></iframe>',
			contentType: "text/html",
		}),
	);
	await page.goto("https://fixture.test/");
	await page.evaluate((html) => {
		const frame = document.querySelector("iframe");
		if (!frame?.contentWindow) throw new Error("Missing frame");
		const view = frame.contentWindow;
		const send = (fields: Record<string, unknown>) =>
			view.postMessage({ jsonrpc: "2.0", ...fields }, "*");
		let count = 0;
		const result = (tracker = "local", applied = false) => {
			count++;
			const jira = tracker === "jira";
			const ready = !jira || document.body.dataset.connected === "yes";
			return {
				_meta: { setupToken: `ticket-${count}` },
				content: [],
				structuredContent: {
					applied,
					baseRevision: applied ? "saved" : "empty",
					checkout: true,
					checks: [
						{
							id: "bun",
							required: true,
							status: "ready",
							use: "Plugin runtime",
						},
						...(jira
							? [
									{
										action: ready
											? undefined
											: { command: "acli jira auth login", label: "Sign in" },
										detail: ready
											? "studio.atlassian.net"
											: "Sign in to your Atlassian account.",
										id: "jira-auth",
										required: true,
										status: ready ? "ready" : "needs-attention",
										use: "Jira sign-in",
									},
								]
							: []),
					],
					choices:
						tracker === "local"
							? {
									approveWorkflows: true,
									identity: { email: "hidden@example.test", name: "Hidden" },
									tracker,
								}
							: { tracker },
					configured: applied,
					destinations: [],
					files: applied ? [] : [".umpire/config.json", ".umpire/project.md"],
					jiraProjects:
						jira && ready ? [{ key: "OPS", title: "Operations" }] : [],
					projects: [],
					ready,
					revision: count.toString(16).padStart(64, "0"),
					root: "/work/Orbit",
				},
			};
		};
		window.addEventListener("message", (event) => {
			if (event.source !== view) return;
			const { id, method, params } = event.data;
			if (method === "ui/initialize")
				send({
					id,
					result: {
						hostCapabilities: { serverTools: {} },
						hostContext: { platform: "desktop" },
						hostInfo: { name: "fixture", version: "1" },
						protocolVersion: params.protocolVersion,
					},
				});
			if (method === "ui/notifications/initialized")
				send({ method: "ui/notifications/tool-result", params: result() });
			if (method === "tools/call") {
				if (
					params.arguments.input.choices?.identity ||
					params.arguments.input.choices?.approveWorkflows
				)
					throw new Error("Unconfirmed choices must never be forwarded");
				const apply = params.name === "umpire_apply_setup";
				if (apply) {
					document.body.dataset.applied = JSON.stringify(params.arguments);
					if (
						params.arguments.setupToken !== `ticket-${count}` ||
						params.arguments.input.apply !==
							count.toString(16).padStart(64, "0")
					) {
						send({ id, result: { content: [], isError: true } });
						return;
					}
				}
				send({
					id,
					result: result(params.arguments.input.choices?.tracker, apply),
				});
			}
		});
		frame.srcdoc = html;
	}, html);
	const panel = page.frameLocator("iframe");
	await panel.getByRole("radio", { name: "Jira" }).check();
	await panel.getByLabel("Jira site").fill("studio.atlassian.net");
	await panel.getByLabel("Project key").fill("WEB");
	await expect(
		panel.getByText("Sign in to your Atlassian account."),
	).toBeVisible();
	await expect(panel.getByText("acli jira auth login")).toBeVisible();
	await expect(panel.getByRole("heading", { name: "Set up Umpire" })).toHaveCSS(
		"font-size",
		"17px",
	);
	await expect(panel.locator("main")).toHaveCSS("font-size", "14px");
	await expect(panel.getByText("/work/Orbit")).toHaveCSS("font-size", "12px");
	await expect(panel.locator("#checks .check").first()).toContainText(
		"Jira sign-in",
	);
	await expect(panel.getByText("Needs attention", { exact: true })).toHaveCSS(
		"font-size",
		"12px",
	);
	await expect(
		panel.getByLabel("Sync mode on this machine").locator("option"),
	).toHaveText([
		"Off — keep work local",
		"Manual — sync a selected task",
		"Automatic — sync each local change",
	]);
	for (const width of [320, 768, 1440, 1920]) {
		await page.setViewportSize({ height: 1100, width });
		await page.emulateMedia({ colorScheme: width === 320 ? "dark" : "light" });
		const main = panel.locator("main");
		await main.evaluate(() => document.fonts.ready.then(() => undefined));
		expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
			true,
		);
		await main.screenshot({
			path: test.info().outputPath(`setup-${width}.png`),
		});
	}
	expect(await page.locator("body").getAttribute("data-applied")).toBeNull();
	await page.evaluate(() => {
		document.body.dataset.connected = "yes";
	});
	await expect(
		panel
			.getByRole("region", { name: "This machine" })
			.getByText("studio.atlassian.net", { exact: true }),
	).toBeVisible({ timeout: 12000 });
	await expect(panel.getByLabel("Project key")).toHaveValue("WEB");
	await panel.getByLabel("Available Jira projects").selectOption("OPS");
	await expect(panel.getByLabel("Project key")).toHaveValue("OPS");
	await panel.getByRole("button", { name: "Apply and verify" }).click();
	await expect(panel.getByText("Setup verified.")).toBeVisible();
	expect(
		JSON.parse(
			(await page.locator("body").getAttribute("data-applied")) ?? "null",
		),
	).toMatchObject({
		input: {
			choices: {
				jiraProject: "OPS",
				jiraSite: "studio.atlassian.net",
				sync: "off",
				tracker: "jira",
			},
		},
		projectRoot: "/work/Orbit",
	});
});
