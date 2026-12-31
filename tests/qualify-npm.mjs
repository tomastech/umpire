import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	access,
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import project from "../package.json" with { type: "json" };

const windows = process.platform === "win32";
const root = await mkdtemp(join(await realpath(tmpdir()), "umpire npm "));
try {
	const cwd = join(root, "consumer");
	const prefix = join(root, "global");
	const archive = resolve(`dist/umpire-npm-${project.version}.tgz`);
	await mkdir(cwd);
	await writeFile(
		join(cwd, "package.json"),
		'{"name":"consumer","private":true}',
	);
	const node = dirname(process.execPath);
	const npm = join(
		node,
		windows ? "." : "../lib",
		"node_modules/npm/bin/npm-cli.js",
	);
	const system = windows
		? [join(process.env.SystemRoot, "System32"), process.env.SystemRoot]
		: ["/usr/bin", "/bin"];
	const env = {
		...process.env,
		HOME: root,
		npm_config_audit: "false",
		npm_config_cache: join(root, "cache"),
		npm_config_fund: "false",
		npm_config_ignore_scripts: "true",
		PATH: [node, ...system].join(delimiter),
		UMPIRE_DATA_DIR: join(root, "runs"),
		UMPIRE_TRACKING_HOME: join(root, "tracking"),
		USERPROFILE: root,
	};
	if (windows) delete env.Path;
	const options = { cwd, encoding: "utf8", env, timeout: 120000 };
	assert.equal(spawnSync("bun", ["--version"], options).error?.code, "ENOENT");
	const run = (...args) =>
		execFileSync(process.execPath, [npm, ...args], options).trim();
	run("install", "--save-dev", archive);
	assert.equal(
		run("exec", "--offline", "--", "umpire", "--version"),
		project.version,
	);
	assert.match(
		run("exec", "--offline", "--", "@tomastech/umpire", "verify", "--help"),
		/umpire verify review/,
	);
	const bin = join(cwd, "node_modules/@tomastech/umpire/bin");
	assert.match(
		run("exec", "--offline", "--", "umpire", "setup", "--help"),
		/--host/,
	);
	for (const [file, args] of [
		["server.js", []],
		["scoped-server.js", ["--browser-dashboard"]],
	]) {
		const client = new Client({ name: "npm-onboarding", version: "1" });
		try {
			await client.connect(
				new StdioClientTransport({
					args: [join(bin, file), ...args],
					command: process.execPath,
					cwd,
					env,
				}),
			);
			assert.equal(client.getServerVersion()?.version, project.version);
		} finally {
			await client.close();
		}
	}
	run("install", "--global", "--prefix", prefix, archive);
	env.PATH = [windows ? prefix : join(prefix, "bin"), env.PATH].join(delimiter);
	const cli = (...args) =>
		windows
			? execFileSync("cmd.exe", ["/d", "/c", "umpire.cmd", ...args], options)
			: execFileSync("umpire", args, options);
	assert.match(cli("dashboard", "--help"), /umpire dashboard/);
	const preview = cli("setup", "--host", "all");
	for (const label of [
		"Codex CLI",
		"ChatGPT Codex Desktop",
		"Claude Desktop",
		"Claude Code CLI",
		"Preview only",
	])
		assert.ok(preview.includes(label));
	assert.equal(preview.includes(String.fromCharCode(27)), false);
	assert.match(
		cli("setup", "--host", "unsloth", "--apply"),
		/Portable files verified/,
	);
	assert.match(cli("doctor", "--host", "unsloth"), /Portable files match/);
	const { mcpServers } = JSON.parse(
		await readFile(join(root, ".umpire", "portable", "unsloth.json"), "utf8"),
	);
	const portable = new Client({ name: "portable-npm", version: "1" });
	try {
		const server = mcpServers.umpire;
		await portable.connect(
			new StdioClientTransport({
				...server,
				cwd,
				env: { ...env, ...server.env },
			}),
		);
		assert.equal(portable.getServerVersion()?.version, project.version);
	} finally {
		await portable.close();
	}
	assert.match(
		cli("setup", "--host", "claude-desktop", "--apply"),
		/tomastech\/umpire/,
	);
	await assert.rejects(access(join(root, ".umpire", "marketplaces")), {
		code: "ENOENT",
	});
	if (!windows) {
		const host = join(prefix, "bin", "codex");
		const git = (...args) => execFileSync("git", args, options);
		const remote = join(root, "selected.git");
		const other = join(root, "other.git");
		git("init", "-q");
		git("init", "--bare", "-q", remote);
		git("remote", "add", "origin", remote);
		git("init", "--bare", "-q", other);
		await writeFile(
			join(cwd, ".env"),
			`CODEX_HOME=project-setting\nGIT_DIR="${other}"\n`,
		);
		assert.equal(
			JSON.parse(
				cli("claim", "status", "--remote", "origin", "--resource", "fixture"),
			),
			null,
		);
		await writeFile(
			join(cwd, "node_modules/.bin/codex"),
			"#!/bin/sh\nexit 1\n",
			{ mode: 0o755 },
		);
		env.PATH = [join(cwd, "node_modules/.bin"), env.PATH].join(delimiter);
		await writeFile(
			host,
			`#!/usr/bin/env node
const fs = require("node:fs");
if (process.env.CODEX_HOME === "project-setting") process.exit(1);
const args = process.argv.slice(2, -1);
fs.appendFileSync("calls", args.slice(0, 3).join(" ") + "\\n");
const action = args.slice(1).join(" ");
if (action === "marketplace list") {
  const root = fs.existsSync("source") && fs.readFileSync("source", "utf8");
  console.log(JSON.stringify({marketplaces:root ? [{name:"umpire-private",root}] : []}));
} else if (action === "list") {
  const installed = fs.existsSync("enabled") ? [{pluginId:"umpire@umpire-private",version:"${project.version}",installed:true,enabled:true}] : [];
  console.log(JSON.stringify({installed}));
} else if (action.startsWith("marketplace add ")) {
  fs.writeFileSync("source", args[3], {flag:"wx"});
} else if (action === "add umpire@umpire-private") {
  fs.writeFileSync("enabled", "", {flag:"wx"});
} else process.exit(1);
`,
			{ mode: 0o755 },
		);
		const setup = () =>
			cli("setup", "--host", "codex", "--host", "codex-desktop", "--apply");
		assert.match(setup(), /\[Enabled\] codex/);
		assert.match(
			execFileSync(
				mcpServers.umpire.command,
				[
					"--no-env-file",
					join(dirname(mcpServers.umpire.args.at(-1)), "cli.js"),
					"setup",
					"--host",
					"unsloth",
					"--host",
					"codex",
					"--apply",
				],
				options,
			),
			/\[Already enabled\] codex/,
		);
		assert.match(setup(), /\[Already enabled\] codex/);
		const read = (file) => readFile(join(root, file), "utf8");
		const plugin = join(await read("source"), "dist/plugin");
		for (const path of [
			"runtime/bin/bun",
			"runtime/server.js",
			"skills/umpire/SKILL.md",
			"skills/verify/SKILL.md",
			"skills/review/SKILL.md",
			"skills/umpire/assets/workspace/.gitignore",
		])
			await access(join(plugin, path));
		await writeFile(join(root, "source"), "another catalog");
		assert.throws(
			setup,
			(error) =>
				error.status === 1 && error.stdout.includes("already points elsewhere"),
		);
		assert.equal(
			(await read("calls")).match(/plugin (?:marketplace )?add\b/g)?.length,
			2,
		);
	}
	assert.match(cli("verify", "--help"), /umpire verify library/);
	const doctor = JSON.parse(cli("doctor"));
	assert.equal(
		doctor.checks.find((check) => check.id === "bun")?.status,
		"ready",
	);
	console.log(
		`Verified local, npm exec, MCP and global commands without ambient Bun on ${process.platform}/${process.arch}.`,
	);
} finally {
	await rm(root, { force: true, recursive: true });
}
