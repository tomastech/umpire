import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rename,
	rm,
	stat,
	symlink,
	unlink,
	utimes,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);
const cli = fileURLToPath(
	new URL("../../dist/plugin/runtime/cli.js", import.meta.url),
);
const choices = ["--tracker", "github", "--review", "independent"];
test("private clone activation overrides team configuration across worktrees without editing the project", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-clone-activation-"));
	const primary = join(root, "project"),
		linked = join(root, "linked"),
		clone = join(root, "clone"),
		unconfigured = join(root, "empty");
	const env = {
		...process.env,
		UMPIRE_TRACKING_HOME: join(root, "private"),
		XDG_STATE_HOME: join(root, "state"),
	};
	const call = (...args: string[]) => run(args, env);
	const git = (...args: string[]) => exec("git", args, { cwd: primary, env });
	const choice = (path: string, ...args: string[]) =>
		call("preferences", "project", "--root", path, ...args);
	const setup = (path: string, ...args: string[]) =>
		call("setup", "--root", path, ...args);
	try {
		await mkdir(primary);
		await mkdir(unconfigured);
		await git("init", "-q", "-b", "main");
		await setup(primary, "--apply");
		await git("add", ".umpire");
		await git(
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.test",
			"-c",
			"commit.gpgsign=false",
			"commit",
			"-qm",
			"Seed project",
		);
		await git("worktree", "add", "-q", "-b", "linked", linked);
		await git("clone", "-q", "--local", primary, clone);
		assert.equal((await choice(linked, "--state", "off")).applied, false);
		assert.equal((await setup(primary)).effective.active, true);
		await choice(linked, "--state", "off", "--apply");
		for (const path of [primary, linked]) {
			assert.equal((await choice(path)).state, "off");
			assert.equal((await setup(path)).effective.active, false);
			await assert.rejects(setup(path, "--apply"), /inactive in this project/);
			assert.equal(
				(await setup(path, "--for-this-run")).effective.active,
				true,
			);
			assert.equal((await setup(path)).effective.active, false);
		}
		assert.equal((await setup(clone)).effective.active, true);
		assert.equal((await git("status", "--porcelain")).stdout, "");
		await call("preferences", "set", "--activation", "project-only", "--apply");
		assert.equal((await setup(unconfigured)).effective.active, false);
		await choice(unconfigured, "--state", "on", "--apply");
		assert.equal((await setup(unconfigured)).effective.active, true);
		assert.deepEqual(await readdir(unconfigured), []);
		await choice(primary, "--state", "inherit", "--apply");
		assert.equal((await setup(linked)).effective.active, true);
		assert.equal((await choice(linked)).state, "inherit");
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
test("private activation and defaults are scoped to the selected project and never approve workflows", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-global-prefs-"));
	const home = join(root, "private");
	const first = join(root, "one");
	const second = join(root, "two");
	const env = {
		...process.env,
		UMPIRE_TRACKING_HOME: home,
		XDG_STATE_HOME: join(root, "state"),
	};
	const cliRun = (...args: string[]) => run(args, env);
	try {
		await mkdir(first);
		await mkdir(second);
		const prefs = [
			"preferences",
			"set",
			"--activation",
			"global",
			"--review",
			"independent",
			"--session-start",
			"on",
		];
		await assert.rejects(
			cliRun(...prefs, "--tracker", "jira", "--apply"),
			/setup --tracker/,
		);
		assert.equal((await cliRun(...prefs)).applied, false);
		assert.deepEqual(await readdir(root), ["one", "two"]);
		await cliRun(...prefs, "--apply");
		const defaults = await cliRun("preferences", "show");
		await writeFile(
			join(home, "preferences.json"),
			JSON.stringify({ ...defaults, tracker: "jira" }),
		);
		assert.equal((await cliRun("preferences", "show")).tracker, "jira");
		for (const project of [first, second]) {
			const preview = await cliRun("setup", "--root", project);
			assert.equal(preview.effective.active, true);
			assert.deepEqual(preview.effective.tracker, {
				source: "default",
				value: "local",
			});
			assert.deepEqual(preview.sessionStart.installed, []);
			assert.equal(preview.questions[2].recommended, "on");
		}
		const setup = [
			"setup",
			"--root",
			first,
			"--tracker",
			"local",
			"--session-start",
			"on",
			"--apply",
		];
		await cliRun(...setup);
		const again = await cliRun(...setup);
		assert.equal(again.config.review, "independent");
		assert.equal(again.config.workflows, undefined);
		assert.deepEqual(again.sessionStart.installed, [
			".codex/hooks.json",
			".claude/settings.json",
		]);
		await cliRun(
			"preferences",
			"set",
			"--activation",
			"project-only",
			"--apply",
		);
		const selected = await cliRun("setup", "--root", first);
		assert.equal(selected.effective.active, true);
		assert.deepEqual(selected.effective.tracker, {
			source: "project",
			value: "local",
		});
		assert.equal(
			(await cliRun("setup", "--root", second)).effective.active,
			false,
		);
		assert.deepEqual(await readdir(second), []);
		await cliRun("preferences", "clear", "--apply");
		assert.deepEqual(await cliRun("preferences", "show"), {});
		assert.equal(
			(await cliRun("setup", "--root", first)).config.review,
			"independent",
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
test("guided doctor scopes prerequisites to the first action", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-guided-"));
	try {
		const args = ["doctor", "--root", root, "--tracker", "local", "--workflow"];
		const local = await run([...args, "local"]);
		assert.deepEqual(local.required, ["bun"]);
		assert.equal(local.ready, true);
		assert.deepEqual(local.steps, []);
		await assert.rejects(run([...args, "delivery"]), /Choose a workflow/);
		assert.deepEqual(await readdir(root), []);
		await writeFile(join(root, "gh"), "#!/bin/sh\n: > provider-probed\n", {
			mode: 0o755,
		});
		const selected = await run(
			["doctor", "--root", root, "--tracker", "github", "--workflow", "local"],
			{
				...process.env,
				PATH: `${root}${delimiter}${process.env.PATH}`,
			},
		);
		assert.equal(selected.ready, true);
		assert.deepEqual(await readdir(root), ["gh"]);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
const run = async (args: string[], env?: NodeJS.ProcessEnv) => {
	const state = env
		? undefined
		: await mkdtemp(join(tmpdir(), "umpire-operator-"));
	try {
		return JSON.parse(
			(
				await exec(process.execPath, [cli, ...args], {
					env: env ?? { ...process.env, XDG_STATE_HOME: state },
				})
			).stdout,
		);
	} finally {
		if (state) await rm(state, { force: true, recursive: true });
	}
};

test("first run offers project startup, reuses team settings and preserves an existing profile", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire setup "));
	const setup = (...args: string[]) => run(["setup", "--root", root, ...args]);
	const parent = join(root, ".umpire");
	try {
		const first = await setup();
		assert.equal(first.state, "needs-setup");
		assert.deepEqual(
			first.verificationQuestion.options.map((o: { value: string }) => o.value),
			["continue", "guide"],
		);
		assert.equal(first.verificationQuestion.recommended, "continue");
		assert.deepEqual(
			first.questions.map((q: { recommended: string }) => q.recommended),
			["local", "risk-based", "off", "off"],
		);
		assert.deepEqual(
			first.questions[0].options.map((o: { value: string }) => o.value),
			["local", "github", "jira"],
		);
		await assert.rejects(
			setup("--workflows", "both", "--apply"),
			/Use GitHub tracking for intake/,
		);
		assert.equal(
			(await setup("--tracker", "jira")).config.review,
			"risk-based",
		);
		assert.equal((await setup(...choices)).state, "preview");
		assert.deepEqual(await readdir(root), []);

		await mkdir(parent);
		const profile = "# Team notes\n\nUse the receipt fixture.\n";
		await writeFile(join(parent, "project.md"), profile);
		assert.equal((await setup()).state, "needs-setup");
		const results = await Promise.all([
			setup(...choices, "--apply"),
			setup(...choices, "--apply"),
		]);
		assert.ok(
			results.every(
				(r) => r.state === "configured" && r.profile.content === profile,
			),
		);
		const saved = await readFile(join(parent, "config.json"), "utf8");
		assert.deepEqual(JSON.parse(saved), {
			review: "independent",
			schemaVersion: 1,
			tracker: "github",
		});
		const rerun = await setup();
		assert.deepEqual(rerun.questions, []);
		assert.deepEqual(rerun.verificationQuestion, first.verificationQuestion);
		assert.deepEqual(await readdir(root), [".umpire"]);
		assert.equal((await setup("--apply")).config.review, "independent");
		await assert.rejects(
			setup("--tracker", "local", "--review", "independent", "--apply"),
			/differ/,
		);
		assert.equal(await readFile(join(parent, "config.json"), "utf8"), saved);
		await unlink(join(parent, "project.md"));
		assert.equal((await setup()).state, "needs-profile");
		assert.equal((await setup("--apply")).profile.state, "created");
		const future = saved.replace('"schemaVersion": 1', '"schemaVersion": 2');
		await writeFile(join(parent, "config.json"), future);
		await assert.rejects(setup(...choices, "--apply"), /unsupported/);
		assert.equal(await readFile(join(parent, "config.json"), "utf8"), future);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("setup previews saved settings and only applies the confirmed override", async () => {
	const home = await mkdtemp(join(tmpdir(), "umpire-override-"));
	const root = join(home, "work");
	const env = {
		...process.env,
		HOME: home,
		UMPIRE_TRACKING_HOME: join(home, "private"),
		XDG_STATE_HOME: join(home, "state"),
	};
	const setup = (...args: string[]) =>
		run(["setup", "--root", root, ...args], env);
	try {
		await exec("git", ["init", "-q", root], { env });
		const saved = await setup(
			"--tracker",
			"github",
			"--github-repo",
			"example/tools",
			"--workflows",
			"delivery",
			"--sync-mode",
			"manual",
			"--sync-destination",
			"github:example/tools",
			"--sync-github-project",
			"none",
			"--apply",
		);
		await writeFile(join(root, ".umpire", "project.md"), "# Team project\n");
		const review = ["--review", "independent"];
		const local = ["--tracker", "local"];
		const plan = await setup(...review);
		const earlier = await setup(...local);
		assert.equal(plan.state, "preview");
		assert.equal(plan.override.required, true);
		assert.deepEqual(plan.override.current, {
			review: "risk-based",
			tracker: "github",
		});
		assert.deepEqual(plan.override.proposed, {
			review: "independent",
			tracker: "github",
		});
		assert.match(plan.override.apply, /--override [0-9a-f]{64} --apply/);
		assert.match(plan.override.keep, /Keep/);
		const approval = ["--override", plan.override.digest, "--apply"];
		await assert.rejects(setup(...review, "--apply"), /differ/);
		await assert.rejects(setup(...local, ...approval), /differ/);
		assert.deepEqual((await setup()).config, saved.config);
		const updated = await setup(...review, ...approval);
		assert.equal(updated.override, undefined);
		assert.deepEqual(updated.config, {
			...saved.config,
			review: "independent",
		});
		assert.deepEqual(updated.sync.settings, saved.sync.settings);
		await assert.rejects(setup(...review, ...approval), /differ/);
		await assert.rejects(
			setup(...local, "--override", earlier.override.digest, "--apply"),
			/differ/,
		);
		const { override } = await setup(...local);
		const switched = await setup(
			...local,
			"--override",
			override.digest,
			"--apply",
		);
		assert.deepEqual(switched.config, {
			...updated.config,
			tracker: "local",
			workflows: [],
		});
		assert.equal(switched.sync.settings.mode, "off");
		assert.equal(switched.profile.content, "# Team project\n");
	} finally {
		await rm(home, { force: true, recursive: true });
	}
});

test("setup compares workflow, destination, sync and startup changes without breaking direct apply", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-compare-"));
	const setup = (...args: string[]) =>
		run(["setup", "--root", root, ...args], {
			...process.env,
			UMPIRE_TRACKING_HOME: join(root, "private"),
			XDG_STATE_HOME: join(root, "state"),
		});
	try {
		await exec("git", ["init", "-q", root]);
		await setup("--tracker", "github", "--workflows", "none", "--apply");
		const workflows = ["--workflows", "delivery"];
		const { override } = await setup(...workflows);
		assert.equal(override.required, false);
		assert.deepEqual(override.current, { workflows: [] });
		assert.deepEqual(override.proposed, { workflows: ["delivery"] });
		const project = "https://github.com/orgs/example/projects/1";
		const choices = [
			"--github-repo",
			"example/tools",
			"--github-project",
			project,
			"--sync-mode",
			"manual",
			"--session-start",
			"on",
		];
		const plan = await setup(...choices);
		assert.deepEqual(plan.override.current, {
			destinations: {},
			githubProject: null,
			sessionStart: "off",
			sync: { mode: "off" },
		});
		assert.deepEqual(plan.override.proposed, {
			destinations: { github: { repo: "example/tools" } },
			githubProject: project,
			sessionStart: "on",
			sync: plan.sync.settings,
		});
		assert.match(
			plan.override.apply,
			/--sync-destination github:example\/tools --override/,
		);
		await setup(...workflows, "--apply");
		assert.equal((await setup(...workflows)).override, undefined);
		const confirmed = [
			...choices,
			"--sync-destination",
			"github:example/tools",
			"--override",
		];
		await assert.rejects(
			setup(...confirmed, plan.override.digest, "--apply"),
			/differ/,
		);
		const refreshed = await setup(...choices);
		const applied = await setup(
			...confirmed,
			refreshed.override.digest,
			"--apply",
		);
		assert.deepEqual(applied.sync.settings, plan.sync.settings);
		assert.equal((await setup(...choices)).override, undefined);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("fresh setup applies the local tracker and permits a review override", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-default-local-"));
	try {
		assert.equal((await run(["doctor", "--root", root])).tracker, "local");
		const preview = await run([
			"setup",
			"--root",
			root,
			"--review",
			"independent",
		]);
		assert.equal(preview.config.tracker, "local");
		assert.equal(preview.config.review, "independent");
		assert.deepEqual(await readdir(root), []);
		const applied = await run(["setup", "--root", root, "--apply"]);
		assert.equal(applied.state, "configured");
		assert.deepEqual(
			JSON.parse(await readFile(join(root, ".umpire", "config.json"), "utf8")),
			{
				review: "risk-based",
				schemaVersion: 1,
				tracker: "local",
			},
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("dashboard setup offers connection plans without changing project settings", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire dashboard setup "));
	const setup = (...args: string[]) => run(["setup", "--root", root, ...args]);
	const configPath = join(root, ".umpire", "config.json");
	try {
		const { dashboardConnection } = await setup();
		assert.equal(dashboardConnection.question.recommended, "skip");
		assert.deepEqual(
			dashboardConnection.question.options.map(
				(o: { value: string }) => o.value,
			),
			["skip", "chatgpt", "claude", "both"],
		);
		assert.equal(dashboardConnection.selection, "skip");
		assert.equal(dashboardConnection.chatgpt, undefined);
		assert.equal(dashboardConnection.claude, undefined);
		await assert.rejects(
			setup("--dashboard", "unknown", "--apply"),
			/--dashboard skip/,
		);
		const both = await setup("--dashboard", "both");
		const projectRoot = await realpath(root);
		const scopedServer = join(dirname(cli), "scoped-server.js");
		assert.equal(both.dashboardConnection.projectRoot, projectRoot);
		const legacyOption = (
			await setup("--dashboard", "both", "--allow-status-changes")
		).dashboardConnection;
		assert.deepEqual(legacyOption, both.dashboardConnection);
		assert.equal(legacyOption.allowStatusChanges, false);
		await assert.rejects(
			setup("--allow-status-changes"),
			/Select a dashboard connection/,
		);
		assert.deepEqual(both.dashboardConnection.chatgpt.server, {
			args: [scopedServer, "--dashboard", projectRoot],
			command: process.execPath,
		});
		assert.deepEqual(both.dashboardConnection.claude.server.args, [
			scopedServer,
			"--dashboard",
			projectRoot,
			"--http",
			"8765",
		]);
		assert.deepEqual(both.dashboardConnection.claude.proxy.args, [
			scopedServer,
			"--dashboard-proxy",
			"PUBLIC_HOST",
			"8765",
			"8443",
		]);
		assert.equal(
			both.dashboardConnection.claude.endpoint,
			"https://PUBLIC_HOST/mcp",
		);
		assert.deepEqual(await readdir(root), []);
		assert.equal(
			(await setup("--dashboard", "both", "--apply")).config.tracker,
			"local",
		);
		const config = await readFile(configPath, "utf8");
		const rerun = await setup("--dashboard", "claude", "--apply");
		assert.equal(rerun.state, "configured");
		assert.deepEqual(
			rerun.dashboardConnection.claude,
			both.dashboardConnection.claude,
		);
		assert.equal(rerun.dashboardConnection.chatgpt, undefined);
		assert.equal(await readFile(configPath, "utf8"), config);
		assert.deepEqual((await readdir(join(root, ".umpire"))).sort(), [
			"config.json",
			"project.md",
		]);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("Codex agent conflicts block project setup and a clean retry configures the repository", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-setup-codex-"));
	try {
		await exec("git", ["init", "-q", root]);
		const directory = join(root, ".codex", "agents");
		await mkdir(directory, { recursive: true });
		const scout = join(directory, "umpire-scout.toml");
		await writeFile(scout, "custom role");
		const cmd = ["setup", "--repo", root, ...choices];
		await assert.rejects(
			run([...cmd, "--apply"]),
			(err: { stdout: string }) => JSON.parse(err.stdout).state === "conflict",
		);
		assert.equal(await readFile(scout, "utf8"), "custom role");
		assert.ok(!(await readdir(root)).includes(".umpire"));
		await unlink(scout);
		assert.equal((await run([...cmd, "--apply"])).state, "configured");
		assert.ok(
			(await run(cmd)).actions.every(
				(a: { action: string }) => a.action === "noop",
			),
		);
		const component = join(root, "frontend");
		await mkdir(component);
		assert.equal(
			(await run(["setup", "--root", component])).state,
			"configured",
		);
		assert.deepEqual(await readdir(component), []);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("setup discovers the selected component's workflow without changing the shared profile", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-workflow-"));
	const outside = await mkdtemp(join(tmpdir(), "umpire-unrelated-"));
	try {
		await exec("git", ["init", "-q", root]);
		const files = [
			".umpire/project.md",
			"AGENTS.md",
			"apps/CLAUDE.md",
			"apps/shop/AGENTS.override.md",
			"apps/shop/project.json",
			"apps/shop/cypress.config.ts",
			"apps/shop/.storybook/main.ts",
			"apps/shop/.agents/skills/order/SKILL.md",
			"apps/shop/.agents/skills/returns.md",
			"apps/shop/.agents/skills/README.md",
			"apps/native/Package.swift",
			"apps/native/AGENTS.md",
			"skills/design/README.md",
			".github/workflows/ci.yml",
			".gitlab-ci.yml",
			".github/CODEOWNERS",
		];
		for (const file of files) {
			await mkdir(dirname(join(root, file)), { recursive: true });
			await writeFile(
				join(root, file),
				file === ".umpire/project.md" ? "# Team-owned profile\n" : "",
			);
		}
		await mkdir(join(outside, "forbidden"), { recursive: true });
		await writeFile(join(outside, "forbidden/SKILL.md"), "");
		await symlink(outside, join(root, "apps/shop/.claude"));
		await symlink(
			join(outside, "forbidden"),
			join(root, "apps/shop/.agents/skills/leak"),
		);
		const preview = await run(["setup", "--root", join(root, "apps/shop")]);
		assert.equal(preview.componentWorkflow.component, "apps/shop");
		assert.equal(preview.componentWorkflow.incomplete, false);
		assert.deepEqual(preview.componentWorkflow.sources, {
			ci: [".gitlab-ci.yml", ".github/workflows/ci.yml"],
			configuration: [
				"apps/shop/cypress.config.ts",
				"apps/shop/project.json",
				"apps/shop/.storybook/main.ts",
			],
			instructions: [
				"AGENTS.md",
				"apps/CLAUDE.md",
				"apps/shop/AGENTS.override.md",
			],
			owners: [".github/CODEOWNERS"],
			skills: [
				"skills/design/README.md",
				"apps/shop/.agents/skills/order/SKILL.md",
				"apps/shop/.agents/skills/returns.md",
			],
		});
		const native = await run([
			"setup",
			"--root",
			join(root, "apps/native"),
			"--apply",
		]);
		assert.deepEqual(native.componentWorkflow.sources.configuration, [
			"apps/native/Package.swift",
		]);
		assert.ok(
			native.componentWorkflow.sources.instructions.includes(
				"apps/native/AGENTS.md",
			),
		);
		assert.equal(
			await readFile(join(root, ".umpire/project.md"), "utf8"),
			"# Team-owned profile\n",
		);
		assert.deepEqual((await readdir(join(root, "apps/native"))).sort(), [
			"AGENTS.md",
			"Package.swift",
		]);
	} finally {
		await rm(root, { force: true, recursive: true });
		await rm(outside, { force: true, recursive: true });
	}
});

test("project startup previews, merges, runs and removes only the Umpire hook in both hosts", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire session start "));
	try {
		await exec("git", ["init", "-q", root]);
		const nested = join(root, "frontend");
		await mkdir(nested);
		const setup = (...args: string[]) =>
			run(["setup", "--root", nested, ...args]);
		await setup(...choices, "--apply");
		const other = { command: "echo existing", type: "command" };
		const initial = {
			hooks: {
				SessionStart: [{ hooks: [other], matcher: "startup" }],
				Stop: [],
			},
			permissions: { allow: ["Read"] },
		};
		const claude = join(root, ".claude/settings.json");
		const codex = join(root, ".codex/hooks.json");
		await mkdir(join(root, ".claude"));
		await writeFile(claude, JSON.stringify(initial));
		const preview = await setup("--session-start", "on");
		assert.equal(preview.state, "preview");
		assert.deepEqual(
			preview.sessionStart.files.map((f: { action: string }) => f.action),
			["install", "install"],
		);
		assert.equal(await readFile(claude, "utf8"), JSON.stringify(initial));
		await assert.rejects(readFile(codex), { code: "ENOENT" });

		assert.equal(
			(await setup("--session-start", "on", "--apply")).state,
			"configured",
		);
		const enabled = JSON.parse(await readFile(claude, "utf8"));
		const group = enabled.hooks.SessionStart[1];
		assert.deepEqual(
			enabled.hooks.SessionStart[0],
			initial.hooks.SessionStart[0],
		);
		assert.deepEqual(
			JSON.parse(await readFile(codex, "utf8")).hooks.SessionStart,
			[group],
		);
		const output = JSON.parse(
			(await exec("/bin/sh", ["-c", group.hooks[0].command], { cwd: nested }))
				.stdout,
		);
		assert.equal(output.hookSpecificOutput.hookEventName, "SessionStart");
		assert.match(output.hookSpecificOutput.additionalContext, /umpire:umpire/);
		assert.ok(
			(
				await setup("--session-start", "on", "--apply")
			).sessionStart.files.every(
				(f: { action: string }) => f.action === "noop",
			),
		);
		assert.deepEqual(await readdir(nested), []);

		const legacy = structuredClone(enabled);
		legacy.hooks.SessionStart[1].hooks[0].command = `bun -e "console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'SessionStart',additionalContext:'${output.hookSpecificOutput.additionalContext}'}}))"`;
		await writeFile(claude, JSON.stringify(legacy));
		await setup("--session-start", "on", "--apply");
		assert.deepEqual(JSON.parse(await readFile(claude, "utf8")), enabled);

		group.hooks.push(other);
		await writeFile(claude, JSON.stringify(enabled));
		await setup("--session-start", "off", "--apply");
		assert.deepEqual(JSON.parse(await readFile(codex, "utf8")), {});
		assert.deepEqual(JSON.parse(await readFile(claude, "utf8")), {
			...initial,
			hooks: {
				...initial.hooks,
				SessionStart: [...initial.hooks.SessionStart, { hooks: [other] }],
			},
		});
		assert.ok(
			(await setup("--session-start", "off")).sessionStart.files.every(
				(f: { action: string }) => f.action === "noop",
			),
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("unsafe or unmergeable host settings block installation before setup writes files", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-hook-conflict-"));
	try {
		const args = [
			"setup",
			"--root",
			root,
			...choices,
			"--session-start",
			"on",
			"--apply",
		];
		await mkdir(join(root, ".claude"));
		const path = join(root, ".claude/settings.json");
		await writeFile(path, "invalid");
		await assert.rejects(run(args), /Cannot merge project hooks/);
		assert.deepEqual(await readdir(root), [".claude"]);
		assert.equal(await readFile(path, "utf8"), "invalid");
		await unlink(path);
		const target = join(root, "personal.json");
		await writeFile(target, "{}");
		await symlink(target, path);
		await assert.rejects(run(args));
		assert.equal(await readFile(target, "utf8"), "{}");
		await unlink(path);
		await assert.rejects(
			run(args, { ...process.env, CODEX_HOME: join(root, ".codex") }),
			/host-wide/,
		);
		assert.deepEqual((await readdir(root)).sort(), [
			".claude",
			"personal.json",
		]);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("doctor checks the selected workflow on each machine and verifies a fix without saving machine data", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-doctor-"));
	const bin = join(root, "tools");
	const env = { ...process.env, PATH: bin };
	const fake = (name: string, body: string) =>
		writeFile(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
	const inspect = (...args: string[]) =>
		run(["doctor", "--root", root, "--host-writes", "enabled", ...args], env);
	try {
		await mkdir(bin);
		await run([
			"setup",
			"--root",
			root,
			"--tracker",
			"github",
			"--review",
			"risk-based",
			"--apply",
		]);
		const config = await readFile(join(root, ".umpire/config.json"), "utf8");
		await fake("bun", "echo 1.4.4");
		const missing = await inspect();
		assert.equal(missing.workflows.local.ready, true);
		assert.equal(missing.workflows.intake.ready, false);
		assert.ok(
			missing.checks.some(
				(c: { id: string; status: string; remedy?: string }) =>
					c.id === "gh" &&
					c.status === "unavailable" &&
					c.remedy ===
						"Install GitHub CLI from https://cli.github.com/ and reopen the host.",
			),
		);
		await fake(
			"git",
			'case "$1" in --version) echo "git version 2.40.0";; rev-parse) case "$2" in --show-toplevel|--path-format=absolute) pwd;; *) echo true;; esac;; var) echo identity;; *) exit 1;; esac',
		);
		await fake("python3", 'echo "Python 3"');
		await fake(
			"gh",
			'case "$1" in --version|stack) exit 0;; auth) echo private-diagnostic >&2; exit 1;; *) exit 1;; esac',
		);
		const unauthenticated = await inspect();
		assert.ok(unauthenticated.workflows.intake.pending.includes("github-auth"));
		assert.ok(!JSON.stringify(unauthenticated).includes("private-diagnostic"));
		await fake(
			"gh",
			'case "$1" in --version|stack|auth) exit 0;; repo) echo https://github.com/example/repo;; api) echo 0;; *) exit 1;; esac',
		);
		const ready = await inspect("--request", "intake-then-delivery");
		assert.deepEqual(ready.request, {
			mode: "intake-then-delivery",
			ready: true,
			steps: ["intake", "delivery"],
		});
		assert.equal(
			(await inspect("--host-writes", "unavailable")).workflows.intake.ready,
			false,
		);
		assert.equal(ready.workflows.delivery.ready, true);
		assert.deepEqual((await inspect("--workflow", "delivery")).prLifecycle, [
			"manual",
			"automatic",
		]);
		assert.equal(ready.workflows["model-workflow"].ready, false);
		await fake(
			"git",
			'case "$1" in --version) echo "git version 2.35.0";; rev-parse) case "$2" in --show-toplevel|--path-format=absolute) pwd;; *) echo true;; esac;; var) echo identity;; esac',
		);
		assert.equal((await inspect()).workflows.delivery.ready, true);
		assert.deepEqual(
			(await inspect("--delivery-mode", "stacked")).workflows.delivery.pending,
			["stack-git-version"],
		);
		for (const tracker of ["jira", "local"]) {
			const report = await inspect("--tracker", tracker);
			assert.equal(report.workflows.local.ready, true);
			assert.equal(report.workflows.intake, undefined);
			assert.ok(!report.checks.some((c: { id: string }) => c.id === "gh"));
		}
		const local = join(root, "local");
		const localEnv = { ...env, XDG_STATE_HOME: join(root, "operator") };
		await exec("git", ["init", "-q", local]);
		await fake(
			"gh",
			'case "$1" in --version|auth) exit 0;; repo) echo https://github.com/example/repo;; *) : > unexpected-project-probe; exit 1;; esac',
		);
		const standalone = (tracker: string) =>
			run(
				[
					"doctor",
					"--root",
					local,
					"--tracker",
					tracker,
					"--workflow",
					"standalone-delivery",
					"--host-writes",
					"enabled",
				],
				localEnv,
			);
		assert.deepEqual((await standalone("local")).pending, [
			"workflow-disabled",
		]);
		const setup = [
			"setup",
			"--root",
			local,
			"--tracker",
			"local",
			"--workflows",
			"delivery",
		];
		const setupEnv = { ...localEnv, PATH: process.env.PATH };
		assert.equal((await run(setup, setupEnv)).state, "preview");
		assert.equal(
			(await run([...setup, "--apply"], setupEnv)).config.tracker,
			"local",
		);
		for (const tracker of ["local", "jira"]) {
			const direct = await standalone(tracker);
			assert.equal(direct.ready, true);
			assert.ok(direct.required.includes("repository-access"));
			assert.ok(!direct.required.includes("projects-access"));
			assert.ok(!direct.required.includes("jira-auth"));
		}
		await fake(
			"acli",
			'case "$*" in --version) echo 1;; "jira auth status") echo "Site: team.atlassian.net";; *) exit 1;; esac',
		);
		const jira = await inspect("--tracker", "local", "--workflow", "jira-sync");
		assert.equal(jira.ready, true);
		assert.deepEqual(jira.required, ["bun", "acli", "jira-auth"]);
		await assert.rejects(readFile(join(local, "unexpected-project-probe")), {
			code: "ENOENT",
		});
		assert.equal(
			await readFile(join(root, ".umpire/config.json"), "utf8"),
			config,
		);
		assert.deepEqual((await readdir(join(root, ".umpire"))).sort(), [
			"config.json",
			"project.md",
		]);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("standalone Jira setup offers a project choice and saves only a verified selection", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-jira-project-"));
	const project = join(root, "project");
	const env = {
		...process.env,
		PATH: root + delimiter + process.env.PATH,
		XDG_STATE_HOME: join(root, "state"),
	};
	const setup = (...args: string[]) =>
		run(["setup", "--root", project, ...args], env);
	const configPath = join(project, ".umpire", "config.json");
	const jira = ["--tracker", "jira", "--review", "risk-based"];
	const target = [
		"--jira-site",
		"example.atlassian.net",
		"--jira-project",
		"DEMO",
	];
	try {
		await mkdir(project);
		await writeFile(
			join(root, "acli"),
			`#!/usr/bin/env bun
const args = process.argv.slice(2).join(" ");
if (args === "jira auth status") console.log("Site: example.atlassian.net");
else if (args === "jira project view --key DEMO --json") console.log(JSON.stringify({key:"DEMO"}));
else if (args === "jira project view --key OTHER --json") console.log(JSON.stringify({key:"DEMO"}));
else process.exit(1);
`,
			{ mode: 0o755 },
		);
		assert.equal(
			(await setup("--tracker", "local")).jiraProjectQuestion,
			undefined,
		);
		const choices = (await setup(...jira)).jiraProjectQuestion.options;
		assert.deepEqual(
			choices.map((option: { value: string }) => option.value),
			["link", "create", "skip"],
		);
		assert.equal(
			(await setup(...jira, ...target)).config.destinations.jira.project,
			"DEMO",
		);
		assert.deepEqual(await readdir(project), []);
		await assert.rejects(
			setup(...jira, "--jira-project", "DEMO", "--apply"),
			/Supply both/,
		);
		await assert.rejects(
			setup(
				...jira,
				"--jira-site",
				"example.atlassian.net",
				"--jira-project",
				"MISSING",
				"--apply",
			),
			/Could not read Jira project MISSING/,
		);
		await assert.rejects(
			setup(
				...jira,
				"--jira-site",
				"other.atlassian.net",
				"--jira-project",
				"DEMO",
				"--apply",
			),
			/does not match/,
		);
		assert.deepEqual(await readdir(project), []);
		const linked = await setup(
			...jira,
			...target,
			"--open-status",
			"Backlog",
			"--apply",
		);
		assert.equal(linked.jiraProjectQuestion, undefined);
		const saved = JSON.parse(await readFile(configPath, "utf8"));
		assert.equal(saved.destinations.jira.site, "example.atlassian.net");
		assert.equal(saved.destinations.jira.project, "DEMO");
		assert.equal(saved.destinations.jira.openStatus, "Backlog");
		saved.destinations.github = { repo: "example/tools" };
		await writeFile(configPath, JSON.stringify(saved));
		await setup(...target, "--apply");
		await assert.rejects(
			setup(
				"--jira-site",
				"example.atlassian.net",
				"--jira-project",
				"OTHER",
				"--apply",
			),
			/did not return/,
		);
		assert.deepEqual(JSON.parse(await readFile(configPath, "utf8")), saved);
		delete saved.destinations.jira;
		await writeFile(configPath, JSON.stringify(saved));
		assert.equal((await setup(...target)).state, "preview");
		const updated = await setup(...target, "--apply");
		assert.deepEqual(
			updated.config.destinations.github,
			saved.destinations.github,
		);
		assert.equal((await setup()).config.destinations.jira.project, "DEMO");
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("first setup saves the GitHub destination and workflow choices together", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-github-first-"));
	const board = "https://github.com/users/example/projects/6";
	const env = { ...process.env, XDG_STATE_HOME: join(root, "operator") };
	const setup = (...args: string[]) =>
		run(["setup", "--root", root, ...args], env);
	try {
		await exec("git", ["init", "-q", root]);
		const applied = await setup(
			...choices,
			"--github-repo",
			"example/repo",
			"--github-project",
			board,
			"--workflows",
			"none",
			"--apply",
		);
		assert.equal(applied.state, "configured");
		const saved = await setup();
		assert.equal(saved.githubProject, board);
		assert.deepEqual(saved.config.destinations.github, {
			repo: "example/repo",
		});
		assert.deepEqual(saved.config.workflows, []);
		assert.equal(saved.sync.settings.mode, "off");
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("setup saves a GitHub Project default without changing workflow approval", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-github-project-"));
	const parent = join(root, ".umpire");
	const mapping = join(parent, "github-project");
	const env = { ...process.env, XDG_STATE_HOME: join(root, "operator") };
	const setup = (...args: string[]) =>
		run(["setup", "--root", root, ...args], env);
	const board = "https://github.com/users/example/projects/6";
	const replacement = "https://github.com/orgs/example/projects/19";
	try {
		await assert.rejects(
			setup("--github-project", board),
			/Select the GitHub tracker/,
		);
		await assert.rejects(
			setup(...choices, "--github-project", board),
			/Select a Git worktree/,
		);
		await exec("git", ["init", "-q", root]);
		assert.equal(
			(await setup(...choices, "--github-project", board)).githubProject,
			board,
		);
		await assert.rejects(readdir(parent), { code: "ENOENT" });
		await setup(...choices, "--apply");
		const preview = await setup("--github-project", board);
		assert.equal(preview.state, "preview");
		assert.equal(preview.githubProject, board);
		assert.equal((await setup()).githubProject, null);
		await setup("--github-project", board, "--apply");
		assert.equal((await setup()).githubProject, board);
		assert.equal(await readFile(mapping, "utf8"), `${board}\n`);
		await assert.rejects(
			setup("--github-project", `${board}/views/1`, "--apply"),
			/canonical GitHub Project URL/,
		);
		assert.equal((await setup()).githubProject, board);
		await assert.rejects(
			readdir(join(env.XDG_STATE_HOME, "umpire", "workflow-access")),
			{ code: "ENOENT" },
		);
		await setup("--workflows", "both", "--apply");
		const savedConfig = await readFile(join(parent, "config.json"), "utf8");
		await setup("--github-project", replacement, "--apply");
		const saved = await setup();
		assert.equal(saved.githubProject, replacement);
		assert.equal(saved.state, "configured");
		await writeFile(mapping, "invalid\n");
		assert.equal((await setup()).githubProject, null);
		await setup("--github-project", "none", "--apply");
		assert.equal((await setup()).githubProject, null);
		await assert.rejects(readFile(mapping), { code: "ENOENT" });
		const unrelated = join(root, "unrelated");
		await writeFile(unrelated, board);
		await symlink(unrelated, mapping);
		assert.equal((await setup()).githubProject, null);
		await assert.rejects(
			setup("--github-project", "none", "--apply"),
			/Fix .umpire\/github-project/,
		);
		assert.equal(await readFile(unrelated, "utf8"), board);
		assert.equal(
			await readFile(join(parent, "config.json"), "utf8"),
			savedConfig,
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test(
	"GitHub workflow setup binds both choices to this clone and verifies the effective rights through MCP",
	{ timeout: 20_000 },
	verifyWorkflowSetup,
);

async function verifyWorkflowSetup() {
	const { Client } = await import("@modelcontextprotocol/client");
	const { StdioClientTransport } = await import(
		"@modelcontextprotocol/client/stdio"
	);
	const root = await mkdtemp(join(tmpdir(), "umpire-workflows-"));
	const project = join(root, "first");
	const env = {
		...process.env,
		PATH: root + delimiter + process.env.PATH,
		UMPIRE_DATA_DIR: join(root, "journal"),
		XDG_STATE_HOME: join(root, "operator"),
	};
	const setup = (cwd: string, ...args: string[]) =>
		run(["setup", "--root", cwd, ...args], env);
	const client = new Client({ name: "workflow-setup-test", version: "1" });
	try {
		// Clone grants are independent of any signed-in provider clients on this machine.
		for (const tool of ["gh", "acli"])
			await writeFile(join(root, tool), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
		await exec("git", ["init", "-q", project]);
		await setup(project, ...choices, "--apply");
		const preview = await setup(project, "--workflows", "both");
		assert.deepEqual(preview.config.workflows, ["intake", "delivery"]);
		assert.equal(preview.state, "preview");
		await assert.rejects(
			readdir(join(env.XDG_STATE_HOME, "umpire", "workflow-access")),
			{ code: "ENOENT" },
		);
		await client.connect(
			new StdioClientTransport({
				args: [join(cli, "../server.js")],
				command: process.execPath,
				cwd: project,
				env,
			}),
		);
		const missing = await client.callTool({
			arguments: { accessOnly: true },
			name: "umpire_capabilities",
		});
		assert.ok(missing.isError);
		const caps = async (projectRoot: string) => {
			const access = await client.callTool({
				arguments: { accessOnly: true, projectRoot },
				name: "umpire_capabilities",
			});
			assert.ok(!access.isError);
			const res = await client.callTool({
				arguments: { projectRoot },
				name: "umpire_capabilities",
			});
			assert.ok(!res.isError);
			const compact = (
				access.structuredContent as { data: Record<string, unknown> }
			).data;
			const full = (res.structuredContent as { data: Record<string, unknown> })
				.data;
			assert.equal("prerequisites" in compact, false);
			assert.ok(full.prerequisites);
			for (const key of [
				"projectRoot",
				"writesEnabled",
				"workflows",
				"tracker",
			])
				assert.deepEqual(compact[key], full[key]);
			return (res.structuredContent as { data: { writesEnabled: boolean } })
				.data.writesEnabled;
		};
		assert.equal(await caps(project), false);
		const common = await realpath(join(project, ".git"));
		const identity = await stat(common, { bigint: true });
		const grants = join(env.XDG_STATE_HOME, "umpire", "workflow-access");
		const digest = (parts: string[]) =>
			createHash("sha256").update(JSON.stringify(parts)).digest("hex");
		const grant = (device: bigint) =>
			join(
				grants,
				`${digest([common, String(device), String(identity.ino)])}.json`,
			);
		const binding = join(
			grants,
			`${digest(["clone-v2", common, String(identity.ino), String(identity.birthtimeNs)])}.device`,
		);
		if (identity.birthtimeNs > 0n && identity.ino > 0n) {
			await writeFile(
				join(project, ".umpire", "config.json"),
				JSON.stringify(preview.config),
			);
			await mkdir(grants, { mode: 0o700, recursive: true });
			await writeFile(grant(identity.dev), '["intake","delivery"]', {
				mode: 0o600,
			});
			await utimes(grant(identity.dev), new Date(0), new Date(0));
			assert.equal(await caps(project), false);
			await writeFile(grant(identity.dev), '["intake","delivery"]');
			assert.equal(await caps(project), true);
			assert.equal(await readFile(binding, "utf8"), String(identity.dev));
			await unlink(grant(identity.dev));
			assert.equal(await caps(project), false);
			const previousDevice = identity.dev + 1n;
			await writeFile(grant(previousDevice), '["intake","delivery"]', {
				mode: 0o600,
			});
			await writeFile(binding, String(previousDevice));
			assert.equal(await caps(project), true);
		}
		assert.equal(
			(await setup(project, "--workflows", "both", "--apply")).state,
			"configured",
		);
		assert.equal(await caps(project), true);
		await exec("git", ["-C", project, "add", ".umpire"]);
		await exec("git", [
			"-C",
			project,
			"-c",
			"user.name=Test",
			"-c",
			"user.email=test@example.invalid",
			"commit",
			"-qm",
			"setup",
		]);
		const linked = join(root, "linked");
		await exec("git", ["-C", project, "worktree", "add", "--detach", linked]);
		assert.equal(await caps(linked), true);
		const clone = join(root, "second");
		await exec("git", ["clone", "-q", project, clone]);
		assert.equal(await caps(clone), false);
		assert.equal((await setup(clone)).state, "needs-workflow-access");
		const moved = join(root, "approved-checkout");
		await rename(project, moved);
		await rename(clone, project);
		assert.equal(await caps(project), false);
		await rename(project, clone);
		await rename(moved, project);
		assert.equal(await caps(project), true);
		const inspect = (mode: string) =>
			run(["doctor", "--root", project, "--request", mode], env);
		for (const selection of ["intake", "delivery"]) {
			const config = (await setup(project, "--workflows", selection, "--apply"))
				.config;
			assert.deepEqual(config.workflows, [selection]);
			const report = await inspect("intake-then-delivery");
			assert.deepEqual(report.request.steps, ["intake", "delivery"]);
			assert.equal(report.request.ready, false);
			assert.ok(report.workflows[selection].pending.includes("host-writes"));
			const other = selection === "intake" ? "delivery" : "intake";
			assert.ok(report.workflows[other].pending.includes("workflow-disabled"));
			assert.deepEqual((await inspect(selection)).request.steps, [selection]);
		}
		await setup(project, "--workflows", "none", "--apply");
		assert.equal(await caps(project), false);
		assert.equal(await caps(linked), false);
		if (identity.birthtimeNs > 0n && identity.ino > 0n) {
			await writeFile(grant(identity.dev), '["intake","delivery"]', {
				mode: 0o600,
			});
			const configPath = join(project, ".umpire", "config.json");
			const saved = JSON.parse(await readFile(configPath, "utf8"));
			await writeFile(
				configPath,
				JSON.stringify({ ...saved, workflows: ["intake", "delivery"] }),
			);
			assert.equal(await caps(project), false);
		}
		assert.equal((await inspect("delivery")).workflows.local.ready, true);

		const local = join(root, "local");
		await exec("git", ["init", "-q", local]);
		await setup(local, "--tracker", "local", "--apply");
		assert.equal(await caps(local), false);
		await assert.rejects(
			setup(local, "--workflows", "both", "--apply"),
			/Use GitHub tracking for intake/,
		);
		await setup(local, "--workflows", "delivery", "--apply");
		assert.equal(await caps(local), true);
		const localConfigFile = join(local, ".umpire/config.json");
		const localConfig = await readFile(localConfigFile, "utf8");
		await writeFile(
			localConfigFile,
			JSON.stringify({ ...JSON.parse(localConfig), tracker: "jira" }),
		);
		assert.equal(await caps(local), false);
		await setup(local, "--workflows", "delivery", "--apply");
		assert.equal(await caps(local), true);
		await assert.rejects(
			setup(local, "--workflows", "intake", "--apply"),
			/Use GitHub tracking for intake/,
		);
		await writeFile(
			localConfigFile,
			JSON.stringify({ ...JSON.parse(localConfig), tracker: "github" }),
		);
		assert.equal(await caps(local), false);
		await writeFile(localConfigFile, localConfig);
		assert.equal(await caps(local), false);
		await setup(local, "--workflows", "none", "--apply");
		assert.equal(await caps(local), false);
	} finally {
		await client.close();
		await rm(root, { force: true, recursive: true });
	}
}
