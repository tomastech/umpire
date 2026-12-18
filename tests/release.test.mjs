import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { nextRelease } from "../scripts/release.mjs";

test("minor and major releases require explicit selection and reset lower components", () => {
	const source = '\n{\n\t"version": "0.9.4"\n}\n';
	const major = nextRelease(source, "major");
	assert.equal(major.contents, source.replace("0.9.4", "1.0.0"));
	assert.equal(nextRelease(source).version, "0.9.5");
	assert.equal(nextRelease(major.contents).version, "1.0.1");
	const minor = nextRelease(source, "minor");
	assert.equal(minor.contents, source.replace("0.9.4", "0.10.0"));
	assert.equal(nextRelease(major.contents, "minor").version, "1.1.0");
	assert.throws(() => nextRelease(source, "other"), /patch, minor or major/);
	assert.throws(
		() => nextRelease(source.replace("0.9.4", "1.0.0-rc.1"), "major"),
		/stable/,
	);
});

const release = fileURLToPath(
	new URL("../scripts/release.mjs", import.meta.url),
);

test("release tracks merged pull requests since the current version and commits only the bump", (t) => {
	const root = mkdtempSync(join(tmpdir(), "umpire-release-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	const cwd = join(root, "checkout");
	const bin = join(root, "bin");
	mkdirSync(cwd);
	mkdirSync(bin);
	const git = (...args) =>
		execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
	git("init", "-b", "main");
	git("config", "user.name", "Release Test");
	git("config", "user.email", "release@example.test");
	const commit = (subject, version, name) => {
		writeFileSync(
			join(cwd, "package.json"),
			`${JSON.stringify({ name, version }, null, "\t")}\n`,
		);
		git("add", "package.json");
		git("commit", "-m", subject);
		return git("rev-parse", "HEAD");
	};
	commit("Initial version", "1.0.0", "fixture");
	const previous = commit("Previous release", "1.0.1", "fixture");
	const feature = commit(
		"Change without a PR reference",
		"1.0.1",
		"fixture-new",
	);
	writeFileSync(join(cwd, "README.md"), "# Direct change\n");
	git("add", "README.md");
	git("commit", "-m", "Direct commit (#999)");
	const base = git("rev-parse", "HEAD");
	const remote = join(root, "origin.git");
	git("init", "--bare", remote);
	git("remote", "add", "origin", remote);
	git("push", "origin", "main");

	const pr = (number, title, merge_commit_sha, ref = "main") => ({
		base: { ref },
		merge_commit_sha,
		merged_at: "2026-01-01",
		number,
		title,
	});
	const pages = {
		[previous]: [[pr(208, "Previous release", previous)]],
		[feature]: [
			[
				pr(210, "Add apply task", feature),
				pr(211, "Wrong branch", feature, "other"),
			],
			[pr(210, "Add apply task", feature)],
		],
		[base]: [[pr(210, "Add apply task", feature)]],
	};
	writeFileSync(
		join(bin, "gh"),
		`#!/usr/bin/env node
const pages = ${JSON.stringify(pages)};
const sha = process.argv.at(-1).split("/").at(-2);
if (process.env.FIXTURE_TITLE) for (const page of pages[sha] ?? []) for (const pr of page) pr.title = process.env.FIXTURE_TITLE;
if (!pages[sha]) process.exit(1);
process.stdout.write(JSON.stringify(pages[sha]));
`,
		{ mode: 0o755 },
	);
	const run = (title, ...args) =>
		execFileSync("bun", [release, ...args], {
			cwd,
			encoding: "utf8",
			env: {
				...process.env,
				FIXTURE_TITLE: title,
				PATH: `${bin}${delimiter}${process.env.PATH}`,
			},
			stdio: "pipe",
		});
	assert.equal(
		run("", "notes", base).trim(),
		"## Included pull requests\n\n- Add apply task (#210)",
	);
	const title = "Review example.png";
	const notes = `## Included pull requests\n\n- ${title} (#210)`;
	const held = (...args) => {
		let digest = "";
		assert.throws(
			() => run(title, ...args),
			(error) => {
				digest = /review digest ([a-f0-9]{64})/.exec(error.stderr)?.[1] ?? "";
				return (
					Boolean(digest) && !error.stderr.includes(title) && !error.stdout
				);
			},
		);
		return digest;
	};
	const releaseDigest = held("notes", base);
	assert.equal(
		run(title, "notes", base, "--reviewed", releaseDigest).trim(),
		notes,
	);
	assert.throws(
		() =>
			run("Changed example.png", "notes", base, "--reviewed", releaseDigest),
		/review digest/,
	);
	const commitDigest = held("--reviewed", releaseDigest);
	const credential = `ghp_${"A".repeat(36)}`;
	for (const args of [
		["--reviewed", commitDigest],
		["notes", base, "--reviewed", releaseDigest],
	]) {
		assert.throws(
			() => run(credential, ...args),
			(error) =>
				error.status === 1 &&
				error.stderr.includes("Publication blocked") &&
				!error.stderr.includes(credential) &&
				!error.stdout,
		);
		assert.equal(git("branch", "--show-current"), "main");
		assert.equal(git("status", "--porcelain"), "");
	}
	assert.throws(() => run("", "--worktree"), /linked worktree/);
	assert.throws(() => run("", "--major", "--minor"), /Usage/);
	const linked = join(root, "reserved");
	git("worktree", "add", "-b", "reserved", linked, base);
	const invoke = (file, ...args) =>
		execFileSync("bun", [file, ...args], {
			cwd: linked,
			encoding: "utf8",
			env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` },
			stdio: "pipe",
		});
	const minor = invoke(release, "--minor", "--worktree");
	assert.match(minor, /chore\(release\): bump Umpire to 1\.1\.0/);
	assert.equal(
		JSON.parse(readFileSync(join(linked, "package.json"), "utf8")).version,
		"1.1.0",
	);
	git("-C", linked, "restore", "--", "package.json");
	const proposed = invoke(release, "--worktree", "--major");
	assert.match(proposed, /chore\(release\): bump Umpire to 2\.0\.0/);
	assert.equal(git("branch", "--show-current"), "main");
	assert.equal(git("-C", linked, "branch", "--show-current"), "reserved");
	assert.equal(git("-C", linked, "rev-parse", "HEAD"), base);
	assert.equal(
		JSON.parse(readFileSync(join(linked, "package.json"), "utf8")).version,
		"2.0.0",
	);
	git("-C", linked, "commit", "-am", proposed);
	const verifier = fileURLToPath(
		new URL("../scripts/verify-release.mjs", import.meta.url),
	);
	assert.throws(
		() => invoke(verifier, base),
		/only the package version to change to 1.0.2/,
	);
	assert.throws(
		() => invoke(verifier, base, "minor"),
		/only the package version to change to 1.1.0/,
	);
	writeFileSync(join(linked, "README.md"), "Unrelated edit");
	git("-C", linked, "commit", "-am", "Edit documentation");
	assert.throws(
		() => invoke(verifier, base, "major"),
		/modify only package.json/,
	);
	run(title, "--reviewed", commitDigest);
	assert.equal(git("branch", "--show-current"), "release/v1.0.2");
	assert.equal(git("rev-parse", "HEAD^"), base);
	assert.equal(git("rev-parse", "main"), base);
	assert.equal(git("diff", "--name-only", base, "HEAD"), "package.json");
	assert.equal(JSON.parse(git("show", "HEAD:package.json")).version, "1.0.2");
	assert.equal(
		git("log", "-1", "--format=%B"),
		`chore(release): bump Umpire to 1.0.2\n\n${notes}`,
	);
	assert.equal(git("status", "--porcelain"), "");
});
