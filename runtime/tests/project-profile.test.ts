import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { projectRoot } from "../project-config.ts";
import { projectProfile } from "../project-profile.ts";
import { runProjectSetup } from "../project-setup.ts";

const execute = promisify(execFile);
test("setup preserves a trailing space in a Git root even beside a same-named sibling", {
	skip: process.platform === "win32",
}, async (t) => {
	const tmp = await realpath(await mkdtemp(join(tmpdir(), "umpire-root-")));
	t.after(() => rm(tmp, { force: true, recursive: true }));
	const root = join(tmp, "demo ");
	for (const cwd of [root.trimEnd(), root]) {
		await mkdir(cwd);
		await execute("git", ["init", "--quiet"], { cwd });
	}
	assert.equal(await projectRoot(root), root);
	await runProjectSetup(["--root", root]);
});
const cli = fileURLToPath(
	new URL("../../dist/plugin/runtime/cli.js", import.meta.url),
);

test("installed CLI previews, remembers edits across launches and keeps unrelated projects separate", async () => {
	const parent = await mkdtemp(join(tmpdir(), "umpire-project-"));
	const web = join(parent, "site with spaces");
	const native = join(parent, "mobile");
	const load = async (root: string, ...args: string[]) => {
		const { stdout } = await execute(
			"bun",
			[cli, "profile", "--root", root, ...args],
			{ cwd: parent },
		);
		return JSON.parse(stdout);
	};
	try {
		await mkdir(web);
		await mkdir(native);
		await writeFile(
			join(web, "package.json"),
			JSON.stringify({ scripts: { "test:e2e": "playwright test" } }),
		);
		await writeFile(join(web, "pnpm-lock.yaml"), "");
		await writeFile(join(native, "Package.swift"), "");
		const preview = await load(web);
		assert.equal(preview.state, "preview");
		assert.match(preview.content, /package\.json/);
		assert.doesNotMatch(preview.content, /pnpm run test:e2e/);
		assert.equal((await readdir(web)).includes(".umpire"), false);
		const created = await load(web, "--apply");
		assert.equal(created.content, preview.content);
		assert.deepEqual(await readdir(join(web, ".umpire")), ["project.md"]);
		const custom = `${created.content}\n| apps/shop | Checkout | replay order fixture | Receipt visible | browser runbook |\n`;
		await writeFile(join(web, ".umpire/project.md"), custom);
		assert.equal((await load(web, "--apply")).content, custom);
		const mobile = await load(native, "--apply");
		assert.match(mobile.content, /Package\.swift/);
		assert.match(mobile.content, /native build tools/);
		assert.match(mobile.content, /Create or reuse a local task/);
		assert.doesNotMatch(mobile.content, /pnpm|Checkout/);
		assert.equal((await load(web)).content, custom);
	} finally {
		await rm(parent, { force: true, recursive: true });
	}
});

test("concurrent setup creates one complete profile, ambiguous tools stay unspecified", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-profile-race-"));
	try {
		await Promise.all(
			["bun.lock", "yarn.lock", "package.json"].map((file) =>
				writeFile(
					join(root, file),
					file === "package.json" ? '{"scripts":{"test":"exit 0"}}' : "",
				),
			),
		);
		const profiles = await Promise.all(
			Array.from({ length: 5 }, () => projectProfile(root, true)),
		);
		assert.equal(profiles.filter((p) => p.state === "created").length, 1);
		const saved = await readFile(join(root, ".umpire/project.md"), "utf8");
		assert.ok(profiles.every((p) => p.content === saved));
		assert.doesNotMatch(saved, /run test/);
		assert.deepEqual(await readdir(join(root, ".umpire")), ["project.md"]);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("profile setup refuses symlinked project configuration and preserves the target", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-profile-link-"));
	try {
		const config = join(root, ".umpire");
		const other = join(root, "other");
		await mkdir(other);
		await symlink(other, config);
		await assert.rejects(projectProfile(root, true));
		assert.deepEqual(await readdir(other), []);
		await rm(config);
		await mkdir(config);
		const external = join(other, "notes.md");
		await writeFile(external, "Existing notes");
		await symlink(external, join(config, "project.md"));
		await assert.rejects(projectProfile(root, true));
		assert.equal(await readFile(external, "utf8"), "Existing notes");
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
