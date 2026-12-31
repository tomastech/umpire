import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	access,
	mkdir,
	mkdtemp,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { cachedTlcJar, tlaToolsVersion } from "../tlc.ts";
import { verificationTools } from "../verification-tools.ts";

test("the selected component's proof families come first without hiding optional tools", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-proof-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const component = join(root, "web");
	await mkdir(join(component, ".umpire"), { recursive: true });
	const inspect = async (...targets: string[]) => {
		const tools = await verificationTools(
			root,
			{
				proposals: targets.map((target) => ({ argv: ["bun", "run", target] })),
			},
			component,
		);
		assert.ok(tools.every((tool) => !tool.required));
		const ids = tools.map((tool) => tool.id);
		for (const id of ["lean", "elan", "java", "tlc", "playwright"])
			assert.ok(ids.includes(id));
		return ids.slice(0, ids.indexOf("bun") + 1);
	};
	assert.deepEqual(await inspect(), []);
	assert.deepEqual(await inspect("verify:operations"), ["bun"]);
	assert.deepEqual(await inspect("verify:lean"), ["elan", "lean", "bun"]);
	assert.deepEqual(await inspect("web:verify:tlc"), ["java", "tlc", "bun"]);
	assert.deepEqual(await inspect("verify:lean", "verify:tla"), [
		"elan",
		"lean",
		"java",
		"tlc",
		"bun",
	]);
	await writeFile(
		join(component, ".umpire/formal.json"),
		JSON.stringify({ "verify:tla": { tool: "TLA+ tools 1.8.0" } }),
	);
	assert.deepEqual(await inspect("test"), ["java", "tlc", "bun"]);
	const tools = await verificationTools(root, { proposals: [] }, component);
	assert.match(tools.find((t) => t.id === "tlc")?.remedy ?? "", /1\.8\.0/);
});

test("verification discovery reports optional tools without running installers, shims or project scripts", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-tools-"));
	const component = join(root, "web");
	const env = {
		ELAN_HOME: join(root, "elan"),
		JAVA_HOME: join(root, "jdk"),
		PATH: join(root, "bin"),
		TLA2TOOLS: "",
		XDG_CACHE_HOME: join(root, "cache"),
	};
	const previous = { ...process.env };
	const marker = join(root, "ran");
	const executable = async (path: string) => {
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, `#!/bin/sh\necho ran > "${marker}"\n`, {
			mode: 0o700,
		});
	};
	const plan = {
		proposals: [{ argv: ["make", "test"] }, { argv: ["private-script"] }],
		registered: [{ driver: "test.py" }, { driver: "check.ts" }],
	};
	const inspect = async (directory = root) => {
		const checks = await verificationTools(root, plan, directory);
		assert.ok(checks.every((check) => !check.required));
		assert.doesNotMatch(JSON.stringify(checks), /private-script/);
		return Object.fromEntries(checks.map((check) => [check.id, check]));
	};
	try {
		Object.assign(process.env, env);
		await executable(join(env.PATH, "lean"));
		const empty = await inspect();
		assert.equal(empty.lean.status, "needs-attention");
		assert.match(empty.lean.remedy ?? "", /Choose a toolchain/);
		assert.match(empty.elan.action?.url ?? "", /^https:/);
		assert.equal(empty.java.status, "needs-attention");
		assert.equal(empty.python3.status, "needs-attention");
		assert.equal(empty.bun.status, "needs-attention");
		assert.equal(empty.playwright.status, "needs-attention");
		assert.equal(empty["formal-setup"], undefined);
		assert.equal(
			cachedTlcJar(),
			join(
				env.XDG_CACHE_HOME,
				"umpire",
				"formal",
				`tla2tools-${tlaToolsVersion}.jar`,
			),
		);
		await mkdir(join(root, "formal"));
		await writeFile(
			join(root, "formal", "lean-toolchain"),
			"leanprover/lean4:v4.5.0\n",
		);
		await executable(
			join(
				env.ELAN_HOME,
				"toolchains",
				"leanprover--lean4---v4.5.0",
				"bin",
				"lean",
			),
		);
		await executable(join(env.ELAN_HOME, "bin", "elan"));
		await executable(join(env.JAVA_HOME, "bin", "java"));
		await executable(join(env.PATH, "make"));
		await executable(join(env.PATH, "bun"));
		await executable(join(component, "node_modules/.bin/playwright"));
		await writeFile(
			join(component, "package.json"),
			JSON.stringify({
				packageManager: "bun@1.4.4",
				scripts: { "setup:formal": "private-script" },
			}),
		);
		const pin = join(component, "lean-toolchain");
		await writeFile(pin, "leanprover/lean4:v4.10.0");
		process.env.TLA2TOOLS = join(root, "invalid.jar");
		await writeFile(process.env.TLA2TOOLS, "private-script");
		const invalid = spawnSync(process.execPath, ["formal/check-tlc.mjs"], {
			encoding: "utf8",
		});
		assert.notEqual(invalid.status, 0);
		assert.match(invalid.stderr, /TLC JAR checksum mismatch/);
		const project = await inspect();
		assert.match(project.lean.detail ?? "", /v4\.5\.0/);
		assert.equal(project.playwright.status, "needs-attention");
		const selected = await inspect(component);
		const nested = join(component, "src");
		await mkdir(nested);
		assert.deepEqual(await inspect(nested), selected);
		for (const id of ["java", "make", "bun", "elan", "playwright"])
			assert.equal(selected[id].status, "ready", id);
		assert.match(selected["formal-setup"].detail ?? "", /bun run setup:formal/);
		assert.match(
			selected.lean.remedy ?? "",
			/elan toolchain install leanprover\/lean4:v4\.10\.0/,
		);
		assert.equal(selected.tlc.status, "needs-attention");
		assert.match(selected.tlc.remedy ?? "", /TLA2TOOLS/);
		await rm(pin);
		await symlink(join(root, "formal", "lean-toolchain"), pin);
		assert.equal((await inspect(component)).lean.status, "needs-attention");
		await assert.rejects(access(marker), { code: "ENOENT" });
	} finally {
		for (const key of Object.keys(env)) {
			if (previous[key] === undefined) delete process.env[key];
			else process.env[key] = previous[key];
		}
		await rm(root, { force: true, recursive: true });
	}
});
