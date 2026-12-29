import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";

import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const windows = process.platform === "win32";
const root = dirname(import.meta.dirname);
const scratch = await mkdtemp(
	join(await realpath(tmpdir()), "umpire-first-action-"),
);
try {
	const project = join(scratch, "project");
	await mkdir(project);

	const system = windows
		? ["C:\\Windows\\System32", "C:\\Windows"]
		: ["/usr/bin", "/bin"];
	const env = {
		...process.env,
		BUN_INSTALL: join(scratch, "unused-bun"),
		HOME: scratch,
		PATH: system.join(delimiter),
		UMPIRE_TRACKING_HOME: join(scratch, "tracking"),
		USERPROFILE: scratch,
		XDG_STATE_HOME: join(scratch, "state"),
	};
	const run = (command, args) =>
		execFileSync(command, args, {
			encoding: "utf8",
			env,
			stdio: ["ignore", "pipe", "inherit"],
			timeout: 210000,
		});
	const bootstrap = windows
		? "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"
		: "/bin/sh";
	const args = windows
		? [
				"-NoProfile",
				"-File",
				join(root, "skills/umpire/scripts/bootstrap-bun.ps1"),
			]
		: [join(root, "skills/umpire/scripts/bootstrap-bun.sh")];
	const preview = run(bootstrap, args);
	assert.match(preview, /verify SHA-256/);
	const bun = run(bootstrap, [
		...args,
		windows ? "-ApplyInstall" : "--apply",
	]).trim();
	assert.equal(run(bootstrap, args).trim(), bun);
	const prepare = join(
		root,
		"dist/plugin/skills/umpire/scripts/private-marketplace.mjs",
	);
	const marketplace = run(bun, [prepare]).trim();
	assert.equal(run(bun, [prepare]).trim(), marketplace);
	const plugin = join(marketplace, "dist/plugin");
	const binary = windows ? "bun.exe" : "bun";
	const embedded = join(plugin, "runtime/bin", binary);
	const privateArgs = [...args];
	privateArgs[privateArgs.length - 1] = join(
		plugin,
		windows
			? "skills/umpire/scripts/bootstrap-bun.ps1"
			: "skills/umpire/scripts/bootstrap-bun.sh",
	);
	assert.equal(
		await realpath(run(bootstrap, privateArgs).trim()),
		await realpath(embedded),
	);
	const { version: pluginVersion, sourceRevision } = JSON.parse(
		await readFile(join(plugin, "build.json"), "utf8"),
	);
	for (const manifest of ["mcp.json", ".claude-plugin/plugin.json"]) {
		const config = JSON.parse(await readFile(join(plugin, manifest), "utf8"));
		const server = config.mcpServers.umpire;
		const prefix = manifest === "mcp.json" ? "." : `\${CLAUDE_PLUGIN_ROOT}`;
		assert.equal(server.command, `${prefix}/runtime/bin/${binary}`);
		const expand = (value) =>
			value.replace(/^\$\{(?:CLAUDE_)?PLUGIN_ROOT\}/, plugin);
		const client = new Client({ name: "private-onboarding", version: "1" });
		try {
			await client.connect(
				new StdioClientTransport({
					args: server.args.map(expand),
					command: resolve(plugin, expand(server.command)),
					cwd: plugin,
					env: { ...env, UMPIRE_DATA_DIR: join(scratch, "runs") },
				}),
			);
			assert.ok(
				(await client.listTools()).tools.some(
					(tool) => tool.name === "umpire_validate",
				),
			);
			const expected = { sourceRevision, version: pluginVersion };
			const identity = await client.callTool({
				arguments: sourceRevision ? { expected } : {},
				name: "umpire_runtime_identity",
			});
			assert.deepEqual(identity.structuredContent.data, {
				...expected,
				...(sourceRevision && { matchesCandidate: true }),
			});
		} finally {
			await client.close();
		}
	}
	const version = run(bun, ["--version"]).trim();
	const cli = join(marketplace, "dist/plugin/runtime/cli.js");
	const invoke = (...args) => JSON.parse(run(embedded, [cli, ...args]));
	assert.equal(invoke("setup", "--root", project).state, "needs-setup");
	assert.equal(
		invoke("setup", "--root", project, "--session-start", "on", "--apply")
			.state,
		"configured",
	);
	assert.equal(
		invoke("doctor", "--root", project, "--workflow", "local").ready,
		true,
	);
	assert.deepEqual(invoke("track", "list", "--root", project), []);
	assert.equal(invoke("setup", "--root", project).state, "configured");
	const hook = JSON.parse(
		await readFile(join(project, ".codex/hooks.json"), "utf8"),
	).hooks.SessionStart[0].hooks[0].command;
	assert.equal(
		JSON.parse(
			run(bootstrap, windows ? ["-NoProfile", "-Command", hook] : ["-c", hook]),
		).hookSpecificOutput.hookEventName,
		"SessionStart",
	);
	env.PATH = process.env.PATH;
	assert.deepEqual(
		invoke(
			"worktree",
			"name",
			"--ticket",
			"EXAMPLE-42",
			"--type",
			"fix",
			"--description",
			"First task",
		),
		{
			branch: "example-42-fix-first-task",
			directory: "example-42-fix-first-task",
		},
	);
	env.GH_CONFIG_DIR = join(scratch, "signed-out-github");
	for (const key of [
		"GH_TOKEN",
		"GITHUB_TOKEN",
		"GH_ENTERPRISE_TOKEN",
		"GITHUB_ENTERPRISE_TOKEN",
	])
		delete env[key];
	const github = invoke(
		"doctor",
		"--root",
		project,
		"--tracker",
		"github",
		"--workflow",
		"delivery",
	);
	assert.equal(github.ready, false);
	assert.match(
		github.steps.find((step) => step.id === "github-auth")?.remedy ?? "",
		/gh auth login/,
	);
	assert.equal(
		invoke("doctor", "--root", project, "--workflow", "local").ready,
		true,
	);
	const source = run(bun, [prepare, "--cli"]).trim();
	const bin = join(env.BUN_INSTALL, "bin");
	assert.equal(resolve(run(bun, ["pm", "bin", "--global"]).trim()), bin);
	env.PATH = [bin, dirname(bun), ...system].join(delimiter);
	run(bun, ["add", "--global", "--offline", "--ignore-scripts", source]);
	assert.equal(
		run(join(bin, windows ? "umpire.exe" : "umpire"), ["--version"]).trim(),
		run(embedded, [cli, "--version"]).trim(),
	);
	console.log(
		`Verified native bootstrap, Bun ${version}, first local action, signed-out GitHub recovery and CLI installation on ${process.platform}/${process.arch}.`,
	);
} finally {
	await rm(scratch, { force: true, recursive: true });
}
