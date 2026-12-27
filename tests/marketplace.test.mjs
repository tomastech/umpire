import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { bundleFiles } from "../scripts/bundle-files.mjs";

test("marketplace preview, local commit, explicit push and repeat are isolated", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "umpire-distribution-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	const cwd = join(root, "source"),
		dest = join(root, "distribution"),
		remote = join(root, "remote.git");
	mkdirSync(cwd);
	const options = {
		cwd,
		encoding: "utf8",
		env: {
			...process.env,
			GIT_ALLOW_PROTOCOL: "file",
			GIT_CONFIG_GLOBAL: "/dev/null",
			GIT_CONFIG_NOSYSTEM: "1",
		},
	};
	const git = (...args) => execFileSync("git", args, options).trim();
	const put = (dir, file, value) => {
		const path = join(dir, file);
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(
			path,
			typeof value === "string" ? value : JSON.stringify(value),
		);
	};
	const run = (flag, ok = true) => {
		const r = spawnSync(
			process.execPath,
			[
				fileURLToPath(new URL("../scripts/marketplace.mjs", import.meta.url)),
				flag,
			],
			options,
		);
		assert.equal(r.status, ok ? 0 : 1, r.stderr);
		return r.stdout;
	};
	git("init", "-q", "-b", "main");
	git("config", "user.name", "Fixture");
	git("config", "user.email", "fixture@example.test");
	git("init", "--bare", "-q", remote);
	git("remote", "add", "origin", remote);
	const version = "0.2.0";
	put(cwd, ".gitignore", "dist/\n");
	put(cwd, "package.json", { version });
	for (const file of [".agents/plugins/marketplace.json", "LICENSE"]) {
		put(cwd, file, "fixture");
		put(join(cwd, "dist/marketplace"), file, "fixture");
	}
	const claude = ".claude-plugin/marketplace.json";
	const remoteCatalog = { plugins: [{ source: { source: "git-subdir" } }] };
	const localCatalog = { plugins: [{ source: "./dist/plugin" }] };
	put(cwd, claude, remoteCatalog);
	put(join(cwd, "dist/marketplace"), claude, localCatalog);
	git("add", ".");
	git("commit", "-qm", "source");
	git("worktree", "add", "-q", "-b", "marketplace", dest);
	git("-C", dest, "rm", "-q", ".gitignore", "package.json");
	put(dest, "dist/plugin/build.json", { version: "0.1.0" });
	put(dest, "dist/plugin/obsolete", "old");
	git("-C", dest, "add", ".");
	git("-C", dest, "commit", "-qm", "previous");
	git("push", "-q", "origin", "main", "marketplace");
	const before = git("rev-parse", "marketplace");
	const plugin = join(cwd, "dist/plugin");
	for (const file of ["plugin.json", ".claude-plugin/plugin.json"])
		put(plugin, file, { version });
	put(plugin, "compare.txt", "Line one\r\nLine two\r\n");
	const metadata = {
		files: await bundleFiles(plugin),
		hooks: false,
		sourceRevision: {
			head: git("rev-parse", "HEAD"),
			tree: git("rev-parse", "HEAD^{tree}"),
		},
		version,
	};
	const pack = () => {
		put(plugin, "build.json", metadata);
		cpSync(plugin, join(cwd, "dist/marketplace/dist/plugin"), {
			recursive: true,
		});
	};
	pack();
	git("config", "core.autocrlf", "input");
	run("--local", false);
	git("config", "core.autocrlf", "false");
	assert.match(run("--preview"), /ready/);
	assert.equal(git("rev-parse", "marketplace"), before);
	put(join(cwd, "dist/marketplace"), claude, remoteCatalog);
	run("--preview", false);
	put(join(cwd, "dist/marketplace"), claude, localCatalog);
	put(dest, "other", "untracked");
	run("--local", false);
	rmSync(join(dest, "other"));
	put(cwd, "dist/marketplace/extra", "unexpected");
	run("--publish", false);
	rmSync(join(cwd, "dist/marketplace/extra"));
	run("--local");
	const head = git("rev-parse", "marketplace");
	assert.equal(git("rev-parse", "marketplace^"), before);
	assert.equal(git("rev-parse", "origin/marketplace"), before);
	assert.equal(git("-C", dest, "status", "--porcelain"), "");
	assert.doesNotMatch(git("ls-tree", "-r", "--name-only", head), /obsolete/);
	run("--publish");
	assert.match(run("--publish"), /unchanged/);
	assert.equal(git(`--git-dir=${remote}`, "rev-parse", "marketplace"), head);
	put(dest, "dist/plugin/build.json", { ...metadata, changed: true });
	git("-C", dest, "commit", "-qam", "conflicting release");
	git("push", "-q", "origin", "marketplace");
	const conflict = git("rev-parse", "marketplace");
	put(dest, "dist/plugin/build.json", metadata);
	git("-C", dest, "commit", "-qam", "restore candidate");
	run("--publish", false);
	assert.equal(
		git(`--git-dir=${remote}`, "rev-parse", "marketplace"),
		conflict,
	);
	metadata.changed = true;
	pack();
	assert.match(run("--preview"), /version-conflict/);
	run("--publish", false);
	metadata.sourceRevision.head = before;
	pack();
	run("--local", false);
	assert.equal(git("rev-parse", "marketplace^"), conflict);
});
