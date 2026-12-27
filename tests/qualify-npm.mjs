import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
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
