import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	access,
	cp,
	mkdir,
	mkdtemp,
	readFile,
	rename,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import project from "../package.json" with { type: "json" };

async function fixture(t) {
	const home = await mkdtemp(join(tmpdir(), "umpire hosts "));
	t.after(() => rm(home, { force: true, recursive: true }));
	const path = (file) => join(home, file);
	const read = (file) => readFile(path(file), "utf8");
	const env = { ...process.env, HOME: home, USERPROFILE: home };
	const cli = (...args) =>
		execFileSync(
			"bun",
			["--no-env-file", path("package/runtime/cli.js"), ...args],
			{ cwd: home, encoding: "utf8", env, stdio: "pipe" },
		);
	await cp("dist/plugin", path("package"), { recursive: true });
	return { cli, home, path, read };
}

test("portable setup preserves settings, installs all three skills and launches without the original package", async (t) => {
	const { cli, home, path, read } = await fixture(t);
	await mkdir(path(".cursor"));
	await mkdir(path(".config/opencode"), { recursive: true });
	const cursor = ".cursor/mcp.json";
	const opencode = ".config/opencode/opencode.jsonc";
	await writeFile(
		path(cursor),
		'{"mcpServers":{"other":{"command":"keep"}},"model":"keep"}',
	);
	await writeFile(
		path(opencode),
		'{\n// preserve this\n"mcp":{"servers":{}}\n}',
	);
	const hosts = [
		"cursor",
		"gemini",
		"unsloth",
		"generic",
		"copilot",
		"kiro",
		"qwen",
		"vscode",
		"windsurf",
		"opencode",
		"zed",
	];
	const flags = hosts.flatMap((host) => ["--host", host]);
	assert.match(cli("onboard"), /Cursor[\s\S]*Preview only/);
	assert.match(cli("setup", ...flags), /Unsloth Studio[\s\S]*Connect/);
	await assert.rejects(access(path(".umpire")), { code: "ENOENT" });
	await assert.rejects(access(path(".agents")), { code: "ENOENT" });
	assert.match(cli("setup", ...flags, "--apply"), /Portable files verified/);
	const saved = await read(cursor);
	const settings = JSON.parse(saved);
	assert.equal(settings.model, "keep");
	assert.equal(settings.mcpServers.other.command, "keep");
	assert.match(cli("setup", ...flags, "--apply"), /Current/);
	assert.equal(await read(cursor), saved);
	assert.match(cli("doctor", ...flags), /Portable files match/);
	await rename(path("package"), path("unavailable"));
	const { umpire } = JSON.parse(
		await read(".umpire/portable/unsloth.json"),
	).mcpServers;
	assert.deepEqual(umpire.args, settings.mcpServers.umpire.args);
	assert.ok(!umpire.args.includes("--enable-writes"));
	assert.notEqual(
		umpire.env.UMPIRE_DATA_DIR,
		settings.mcpServers.umpire.env.UMPIRE_DATA_DIR,
	);
	const config = await read(opencode);
	assert.match(config, /preserve this/);
	assert.deepEqual(
		JSON.parse(config.replace("// preserve this", "")).mcp.servers.umpire
			.command,
		[umpire.command, ...umpire.args],
	);
	const windows = process.platform === "win32";
	const base = windows ? "AppData/Roaming" : ".config";
	const code =
		process.platform === "darwin" ? "Library/Application Support" : base;
	assert.equal(
		JSON.parse(await read(`${code}/Code/User/mcp.json`)).servers.umpire.type,
		"stdio",
	);
	assert.equal(
		JSON.parse(await read(`${base}/zed/settings.json`)).context_servers.umpire
			.command,
		umpire.command,
	);
	for (const file of [
		".gemini/settings.json",
		".kiro/settings/mcp.json",
		".qwen/settings.json",
		".copilot/mcp-config.json",
		`${base}/devin/mcp_config.json`,
		".umpire/portable/generic.json",
	]) {
		assert.equal(
			JSON.parse(await read(file)).mcpServers.umpire.command,
			umpire.command,
		);
	}
	for (const id of ["umpire", "umpire-review", "umpire-verify"]) {
		const text = await read(`.agents/skills/${id}/SKILL.md`);
		assert.equal(text.match(/^name: (.*)$/m)[1], id);
		assert.doesNotMatch(text, /PLUGIN_ROOT|<plugin-root>/);
		const [binary, ...args] = JSON.parse(text.match(/^`(\[.+\])`$/m)[1]);
		assert.equal(
			execFileSync(binary, [...args, "--version"], {
				cwd: home,
				encoding: "utf8",
			}).trim(),
			project.version,
		);
		for (const [, url] of text.matchAll(/\]\(([^)]+)\)/g)) {
			assert.ok(url.startsWith("references/") && !url.includes(".."), url);
			await access(path(`.agents/skills/${id}/${url.split("#")[0]}`));
		}
		if (id === "umpire") {
			const docs = ".agents/skills/umpire/references";
			assert.doesNotMatch(
				await read(`${docs}/README.md`),
				/!\[.*\]\(.*\.png\)/,
			);
			for (const file of ["SECURITY.md", "PRIVACY.md", "LICENSE"])
				await access(path(`${docs}/${file}`));
			const env = { ...process.env, HOME: home, USERPROFILE: home };
			const helper = join(
				dirname(args.at(-1)),
				"../skills/umpire/scripts/private-marketplace.mjs",
			);
			const catalog = execFileSync(binary, ["--no-env-file", helper], {
				cwd: home,
				encoding: "utf8",
				env,
			}).trim();
			await access(
				join(catalog, "dist/plugin/runtime/bin", windows ? "bun.exe" : "bun"),
			);
			await access(join(catalog, ".agents/plugins/marketplace.json"));
			await access(join(catalog, ".claude-plugin/marketplace.json"));
			assert.match(
				execFileSync(
					binary,
					[...args, "setup", "--host", "unsloth", "--apply"],
					{ cwd: home, encoding: "utf8", env },
				),
				/Portable files verified/,
			);
		}
	}
	const client = new Client({ name: "portable-test", version: "1" });
	try {
		await client.connect(
			new StdioClientTransport({
				...umpire,
				cwd: home,
				env: { ...umpire.env, HOME: home, USERPROFILE: home },
			}),
		);
		assert.equal(client.getServerVersion()?.version, project.version);
		const info = await client.callTool({
			arguments: {},
			name: "umpire_runtime_identity",
		});
		assert.equal(info.structuredContent.data.version, project.version);
	} finally {
		await client.close();
	}
});

test("conflicting skills, links and invalid settings stop a combined plan before writes", async (t) => {
	const { cli, path, read } = await fixture(t);
	const setup = () =>
		cli("setup", "--host", "gemini", "--host", "cursor", "--apply");
	await mkdir(path(".cursor"));
	for (const text of [
		'{"mcpServers":{"umpire":{"command":"custom"}}}',
		'{"mcpServers":[]}',
		'{"mcpServers":{},"mcpServers":{}}',
		"{",
	]) {
		await writeFile(path(".cursor/mcp.json"), text);
		assert.throws(setup, /Review Cursor/);
		assert.equal(await read(".cursor/mcp.json"), text);
	}
	await rm(path(".cursor/mcp.json"));
	await mkdir(path(".agents/skills/umpire"), { recursive: true });
	const skill = ".agents/skills/umpire/SKILL.md";
	await writeFile(path(skill), "custom");
	assert.throws(setup, /Existing skill differs/);
	assert.equal(await read(skill), "custom");
	if (process.platform !== "win32") {
		await rm(path(skill));
		await symlink(path(".cursor"), path(".gemini"));
		assert.throws(setup, /permissions/);
		await assert.rejects(access(path(".cursor/settings.json")), {
			code: "ENOENT",
		});
	}
	await assert.rejects(access(path(".umpire")), { code: "ENOENT" });
	await assert.rejects(access(path(".gemini/settings.json")), {
		code: "ENOENT",
	});
});
