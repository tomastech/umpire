import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { delimiter, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { expect, test } from "@playwright/test";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";
import viewports from "../../skills/umpire/assets/screenshot-viewports.json" with {
	type: "json",
};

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
	await writeFile(join(root, "gh"), "#!/bin/sh\nexit 1\n", { mode: 0o700 });
	await writeFile(
		join(root, "acli"),
		`#!/bin/sh
case "$*" in
--version) echo 1;;
"jira auth status") echo "Site: studio.atlassian.net"; echo "Email: alex@example.test";;
"jira project list --limit 50 --json") echo '[{"key":"OPS","name":"Operations"}]';;
"jira project view --key OPS --json") echo '{"key":"OPS"}';;
*) exit 1;;
esac
`,
		{ mode: 0o700 },
	);
	const server = spawn(
		"bun",
		[join(runtime, "cli.js"), "setup-ui", "--root", project],
		{
			cwd: project,
			env: {
				...process.env,
				ELAN_HOME: join(root, "elan"),
				HOME: root,
				PATH: root + delimiter + process.env.PATH,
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
		await expect(
			page.getByRole("heading", { name: "Verification tools" }),
		).toBeVisible();
		const lean = page
			.locator("#tools details")
			.filter({ hasText: "Lean proofs" });
		await lean.locator("summary").click();
		await expect(lean).toContainText("elan toolchain");
		await expect(lean.getByRole("link")).toHaveAttribute(
			"href",
			/^https:\/\/lean-lang.org\//,
		);
		await expect(page.locator("#tools")).toContainText("Playwright");
		await expect(page.locator("#tools")).toContainText("TLA+");
		await page.locator("#guide").click();
		await expect(page.locator("#help")).toContainText("Ask before installing");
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
		await page.reload();
		await page.getByRole("radio", { name: "Jira" }).check();
		const changes = page.getByRole("table", { name: "Settings comparison" });
		await expect(changes.getByRole("cell")).toHaveText(["Local", "Jira"]);
		const override = page.getByRole("button", { name: "Override and apply" });
		await expect(override).toBeEnabled();
		await page.getByRole("button", { name: "Keep saved settings" }).click();
		await expect(page.getByRole("radio", { name: "Local" })).toBeChecked();
		await expect(changes).toBeHidden();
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
		await page.reload();
		await page.getByText(/Risk-based review · automatic startup/).click();
		await page.getByLabel("Independent review").selectOption("independent");
		await expect(changes.getByRole("cell")).toHaveText([
			"Risk-based",
			"Every change",
		]);
		await override.click();
		await expect(page.getByText("Setup verified.")).toBeVisible();
		await expect(changes).toBeHidden();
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
		await page.getByLabel("Optional task sync").selectOption("jira");
		await page.getByLabel("Available Jira projects").selectOption("OPS");
		await page.getByLabel("Sync mode on this machine").selectOption("manual");
		const workflows = page.getByRole("combobox", { name: "GitHub workflows" });
		await workflows.selectOption("delivery");
		await page.getByLabel("Allow the selected GitHub workflows").check();
		await expect(page.getByLabel("Destination")).toHaveValue(
			"jira:studio.atlassian.net/OPS",
		);
		await expect(
			changes.getByRole("row", { name: /Sync on this machine/ }),
		).toContainText("Manual");
		await expect(override).toBeEnabled();
		for (const { width, height } of viewports) {
			await page.setViewportSize({ height, width });
			await page.emulateMedia({
				colorScheme: width === 320 ? "dark" : "light",
			});
			await override.evaluate((element) =>
				element.scrollIntoView({ block: "end" }),
			);
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= innerWidth,
				),
			).toBe(true);
			const capture = await page.screenshot({
				path: test.info().outputPath(`settings-${width}.png`),
				scale: "css",
			});
			expect([capture.readUInt32BE(16), capture.readUInt32BE(20)]).toEqual([
				width,
				height,
			]);
		}
		await override.click();
		await expect(page.getByText(/Settings saved\. Finish/)).toBeVisible();
		await page.reload();
		await expect(page.getByRole("radio", { name: "Local" })).toBeChecked();
		await expect(page.getByLabel("Optional task sync")).toHaveValue("jira");
		await expect(page.getByLabel("Sync mode on this machine")).toHaveValue(
			"manual",
		);
		await expect(workflows).toHaveValue("delivery");
		await expect(page.getByLabel("Independent review")).toHaveValue(
			"independent",
		);
		await expect(page.getByLabel("GitHub Project (optional)")).toBeHidden();
	} finally {
		lines.close();
		server.kill("SIGTERM");
		await exited;
		await rm(root, { force: true, recursive: true });
	}
});

test("saved GitHub setup retries a failed claim migration only after confirmation", {
	tag: "@umpire-setup",
}, async ({ page }) => {
	const html = (await readFile(join(runtime, "setup.html"), "utf8"))
		.replace("connect-src 'none'", "connect-src 'self'")
		.replace(
			"</head>",
			'<meta name="umpire-setup-token" content="fixture"></head>',
		);
	const choices = { tracker: "github", workflows: "delivery" };
	const writes: boolean[] = [];
	await page.route("https://fixture.test/", (route) =>
		route.fulfill({ body: html, contentType: "text/html" }),
	);
	await page.route("https://fixture.test/setup", (route) => {
		const input = route.request().postDataJSON();
		if (input.apply) writes.push(input.choices?.approveWorkflows === true);
		const ready = writes.length === 2;
		return route.fulfill({
			json: {
				applied: !!input.apply,
				baseRevision: "saved",
				checkout: true,
				checks: [
					{
						id: "local-tasks",
						required: true,
						status: "ready",
						use: "Local tasks",
					},
					{
						id: "clone-approval",
						required: true,
						status: "ready",
						use: "Clone approval",
					},
					{
						id: "claim-storage",
						required: true,
						status: ready ? "ready" : "needs-attention",
						use: "Non-branch claims",
					},
				],
				choices,
				configured: true,
				destinations: [],
				files: [],
				projects: [],
				ready,
				revision: "a".repeat(64),
				root: "/work/Orbit",
				savedChoices: choices,
			},
		});
	});
	await page.goto("https://fixture.test/");
	const recheck = page.getByLabel(
		"Check claim storage and migrate released claims",
	);
	const apply = page.getByRole("button", { name: "Apply claim storage check" });
	await recheck.check();
	await apply.click();
	await expect(recheck).not.toBeChecked();
	await page.getByRole("button", { name: "Check again" }).click();
	await expect(page.getByText(/Settings saved\. Finish/)).toBeVisible();
	expect(writes).toEqual([true]);
	await recheck.check();
	await apply.click();
	await expect(page.getByText("Setup verified.")).toBeVisible();
	await expect(apply).toBeHidden();
	expect(writes).toEqual([true, true]);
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
	await panel.getByLabel("Optional task sync").selectOption("jira");
	await expect(panel.getByLabel("Jira site")).toBeVisible();
	await panel.getByLabel("Sync mode on this machine").selectOption("manual");
	const workflows = panel.getByRole("combobox", { name: "GitHub workflows" });
	await workflows.selectOption("delivery");
	await expect(workflows.locator('[value="intake"]')).toBeDisabled();
	await expect(panel.getByRole("radio", { name: "Local" })).toBeChecked();
	await panel.getByRole("radio", { name: "Jira" }).check();
	await expect(workflows).toHaveValue("none");
	await workflows.selectOption("delivery");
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
	for (const { width, height } of viewports) {
		await page.setViewportSize({ height, width });
		await page.emulateMedia({ colorScheme: width === 320 ? "dark" : "light" });
		const main = panel.locator("main");
		await main.evaluate(() => document.fonts.ready.then(() => undefined));
		expect(await main.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
			true,
		);
		const capture = await page.screenshot({
			fullPage: false,
			path: test.info().outputPath(`setup-${width}.png`),
			scale: "css",
		});
		expect([capture.readUInt32BE(16), capture.readUInt32BE(20)]).toEqual([
			width,
			height,
		]);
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
				workflows: "delivery",
			},
		},
		projectRoot: "/work/Orbit",
	});
});
