import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { publicationCheck } from "../publication-cli.ts";
import {
	checkCommits,
	checkStaged,
	distributionScope,
} from "../publication-git.ts";

const fixtureValue = `ghp_${"A".repeat(36)}`;
const blocked = (error: unknown) =>
	error instanceof Error &&
	error.message.includes("Publication blocked") &&
	!error.message.includes(fixtureValue);

async function fixture(t: TestContext, format = "sha1") {
	const root = await mkdtemp(join(tmpdir(), "umpire-publication-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const git = (...args: string[]) =>
		execFileSync("git", args, {
			cwd: root,
			encoding: "utf8",
			stdio: "pipe",
		}).trim();
	git("init", "-b", "main", `--object-format=${format}`);
	git("config", "user.name", "Example");
	git("config", "user.email", "example@example.test");
	git("commit", "--allow-empty", "-m", "Initial");
	const base = git("rev-parse", "HEAD");
	const stage = async (value: string | Buffer, path = "sample") => {
		await writeFile(join(root, path), value);
		git("add", path);
	};
	return { base, git, root, stage };
}

async function pairedFixture(t: TestContext, format = "sha1") {
	const { base, git, root, stage } = await fixture(t, format);
	git("remote", "add", "origin", "https://github.com/acme/site.git");
	const message = join(root, "message");
	await writeFile(message, "Add preview\n\nOne image.\n");
	await stage(Buffer.from([0, 254]), "preview.jpg");
	for (const name of ["GIT_AUTHOR_DATE", "GIT_COMMITTER_DATE"]) {
		const previous = process.env[name];
		process.env[name] = "1700000000 +0100";
		t.after(() => {
			if (previous === undefined) delete process.env[name];
			else process.env[name] = previous;
		});
	}
	const args = [
		"--root",
		root,
		"--base",
		base,
		"--target",
		"acme/site",
		"--commit-and-push",
		"--remote",
		"origin",
	];
	const staged = [...args, "--staged", "--message-file", message];
	let digest = "";
	await assert.rejects(publicationCheck(staged), (error: Error) => {
		digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
		return Boolean(digest);
	});
	const commit = () => git("commit", "-F", message);
	const outgoing = () =>
		publicationCheck([
			...args,
			"--head",
			git("rev-parse", "HEAD"),
			"--reviewed",
			digest,
		]);
	return {
		args,
		base,
		commit,
		digest,
		git,
		message,
		outgoing,
		root,
		stage,
		staged,
	};
}

test("release attribution binds identity, version branch and version-only bytes", async (t) => {
	const { git, stage, staged, commit, args, message, root } =
		await pairedFixture(t);
	git("config", "user.email", "member@company.invalid");
	const manifest = (version: string, dep = "10.13.0") =>
		`${JSON.stringify({ devDependencies: { eslint: dep }, version })}\n`;
	await stage(manifest("1.1.4"), "package.json");
	const scope = ["--release", "v1.2.0", "--version-branch", "bump"];
	let attribution = "",
		digest = "";
	await assert.rejects(
		publicationCheck([...staged, ...scope]),
		(error: Error) => {
			attribution =
				/attribution digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
			digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
			return (
				Boolean(attribution && digest) && !error.message.includes("member@")
			);
		},
	);
	await publicationCheck([...staged, ...scope, "--reviewed", digest]);
	commit();
	git("switch", "-c", "bump");
	const next = [
		...args,
		"--release",
		"v1.2.0",
		"--attribution-review",
		attribution,
	];
	next[next.indexOf("--base") + 1] = git("rev-parse", "HEAD");
	const version = [...next, "--staged", "--message-file", message];
	await writeFile(message, "chore(release): bump Umpire to 1.2.0\n");
	await stage(manifest("1.2.0", "10.13.1"), "package.json");
	await assert.rejects(publicationCheck(version), /version change/);
	await stage(manifest("1.2.0"), "package.json");
	git("config", "user.email", "other@company.invalid");
	await assert.rejects(publicationCheck(version), /approval/);
	git("config", "user.email", "member@company.invalid");
	const receipt = await publicationCheck(version);
	assert.ok(receipt?.expectedHead);
	commit();
	const head = git("rev-parse", "HEAD");
	await publicationCheck([
		...next,
		"--head",
		head,
		"--expected-head",
		receipt.expectedHead,
	]);
	await assert.rejects(
		publicationCheck([
			...next,
			"--head",
			head,
			"--expected-head",
			"0".repeat(40),
		]),
		/approval/,
	);
	await stage(manifest("1.2.0", "10.13.0.1"), "package.json");
	git("config", "user.email", "test@example.test");
	await assert.rejects(
		checkStaged(root, "Review private address"),
		/review digest/,
	);
});

test("one distribution decision binds Git, notes and archive bytes", async (t) => {
	const { git, root, staged, args, base, commit } = await pairedFixture(t);
	git("switch", "-c", "marketplace");
	const notes = join(root, "notes");
	const file = join(root, "bundle.tgz");
	await writeFile(notes, "Release");
	await writeFile(file, "package");
	const distribution = [
		"--release",
		"v1.2.0",
		"--source",
		base,
		"--notes-file",
		notes,
		"--attachment",
		file,
	];
	let digest = "";
	await assert.rejects(
		publicationCheck([...staged, ...distribution]),
		(error: Error) => {
			digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
			return Boolean(digest) && error.message.includes("marketplace");
		},
	);
	await publicationCheck([...staged, ...distribution, "--reviewed", digest]);
	commit();
	const push = [
		...args,
		...distribution,
		"--head",
		git("rev-parse", "HEAD"),
		"--reviewed",
		digest,
	];
	await publicationCheck(push);
	await writeFile(notes, "Changed");
	await assert.rejects(publicationCheck(push), /review digest/);
	await writeFile(notes, "Release");
	await writeFile(file, "changed");
	await assert.rejects(publicationCheck(push), /review digest/);
	await writeFile(file, fixtureValue);
	await assert.rejects(publicationCheck(push), blocked);
});

test("an advance release decision requires the exact source, identity, verified tree, notes and three hashes", async (t) => {
	const { base, git, root, stage, staged, message, commit, args } =
		await pairedFixture(t);
	git("switch", "-c", "marketplace");
	git("remote", "set-url", "origin", "https://github.com/tomastech/umpire.git");
	const notes = join(root, "notes");
	const identity = "Example <example@example.test>";
	const intent = distributionScope(
		base,
		[identity, identity],
		base,
		"v1.2.0",
		"Approved",
	);
	const hash = (text: string) =>
		createHash("sha256").update(text).digest("hex");
	await writeFile(message, "chore(release): package Umpire 1.2.0\n");
	await writeFile(notes, intent.notes);
	for (const name of intent.files) await writeFile(join(root, name), name);
	const release = [
		"--release",
		intent.tag,
		"--source",
		base,
		"--notes-file",
		notes,
		...intent.files.flatMap((name) => ["--attachment", join(root, name)]),
	];
	const approved = {
		approval: hash(JSON.stringify(intent)),
		hashes: intent.files.map(hash),
		tree: git("write-tree"),
	};
	const check = (flags: string[], evidence = approved) =>
		publicationCheck(
			[
				...flags.map((f) => (f === "acme/site" ? intent.target : f)),
				...release,
			],
			evidence,
		);
	await check(staged);
	await assert.rejects(
		check(staged, { ...approved, tree: "a".repeat(40) }),
		/Unexpected distribution/,
	);
	await assert.rejects(
		check(staged, { ...approved, hashes: [] }),
		/Unexpected distribution/,
	);
	await writeFile(notes, "Different");
	await assert.rejects(check(staged), /review digest/);
	await writeFile(notes, intent.notes);
	git("config", "user.email", "another@example.test");
	await assert.rejects(check(staged), /review digest/);
	git("config", "user.email", "example@example.test");
	commit();
	await check([...args, "--head", git("rev-parse", "HEAD")]);
	await stage(fixtureValue);
	await assert.rejects(
		check([
			...args,
			"--base",
			git("rev-parse", "HEAD"),
			"--staged",
			"--message-file",
			message,
		]),
		blocked,
	);
});

for (const format of ["sha1", "sha256"]) {
	test(`one scoped review covers the matching staged and outgoing ${format} commit`, async (t) => {
		const { commit, digest, git, outgoing, staged, root, base } =
			await pairedFixture(t, format);
		await publicationCheck([...staged, "--reviewed", digest]);
		commit();
		await outgoing();
		const head = git("rev-parse", "HEAD");
		await assert.rejects(
			checkCommits(root, base, head, digest, "acme/site"),
			/review digest/,
		);
		git("switch", "-c", "main\u00a0");
		await assert.rejects(outgoing(), /review digest/);
		git("switch", "main");
		git(
			"remote",
			"set-url",
			"--push",
			"origin",
			"https://github.com/acme/other.git",
		);
		await assert.rejects(outgoing(), /remote/);
	});
}

test("changed staged data, message, attribution or extra commits require a fresh review", async (t) => {
	const { commit, digest, git, outgoing, stage, staged } =
		await pairedFixture(t);
	await stage(Buffer.from([0, 255]), "preview.jpg");
	await assert.rejects(
		publicationCheck([...staged, "--reviewed", digest]),
		/review digest/,
	);
	commit();
	await assert.rejects(outgoing(), /review digest/);
	await stage(Buffer.from([0, 254]), "preview.jpg");
	git("commit", "--amend", "-m", "Changed");
	await assert.rejects(outgoing(), /review digest/);
	git(
		"commit",
		"--amend",
		"-F",
		"message",
		"--author",
		"Other <other@example.test>",
	);
	await assert.rejects(outgoing(), /review digest/);
	git("commit", "--allow-empty", "-m", "Extra commit");
	await assert.rejects(outgoing(), /single|one commit/);
});

test("the approved parent, timestamps, checkout state and remote stay fixed", async (t) => {
	const { args, base, commit, digest, git, outgoing, staged } =
		await pairedFixture(t);
	const retry = () => publicationCheck([...staged, "--reviewed", digest]);
	delete process.env.GIT_AUTHOR_DATE;
	await assert.rejects(retry(), /fixed Git/);
	process.env.GIT_AUTHOR_DATE = "1700000001 +0100";
	await assert.rejects(retry(), /review digest/);
	process.env.GIT_AUTHOR_DATE = "1700000000 +0100";
	commit();
	await assert.rejects(retry(), /exact revision/);
	await assert.rejects(
		publicationCheck([...args, "--head", base, "--reviewed", digest]),
		/exact revision/,
	);
	git("remote", "set-url", "origin", "https://github.com/acme/other.git");
	await assert.rejects(outgoing(), /remote/);
	await assert.rejects(
		publicationCheck([
			...args.map((x) => (x === "acme/site" ? "acme/other" : x)),
			"--head",
			git("rev-parse", "HEAD"),
			"--reviewed",
			digest,
		]),
		/review digest/,
	);
	git("switch", "--detach");
	await assert.rejects(outgoing(), /current branch/);
});

test("combined review never clears a credential block in the index or outgoing history", async (t) => {
	const { commit, digest, git, outgoing, stage, staged } =
		await pairedFixture(t);
	await stage(fixtureValue);
	await assert.rejects(
		publicationCheck([...staged, "--reviewed", digest]),
		blocked,
	);
	commit();
	git("revert", "--no-edit", "HEAD");
	await assert.rejects(outgoing(), blocked);
});

test("staged checks read index bytes and the proposed message without echoing credentials", async (t) => {
	const { root, stage } = await fixture(t);
	await stage("safe");
	await writeFile(join(root, "sample"), fixtureValue);
	await checkStaged(root, "docs: update sample");
	await assert.rejects(checkStaged(root, fixtureValue), blocked);
	await stage(fixtureValue);
	await writeFile(join(root, "sample"), "safe");
	await assert.rejects(
		checkStaged(root, "docs: update sample", "0".repeat(64)),
		blocked,
	);
});

test("Swift observer declarations pass while assignments and other files stay protected", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	const path = "Observation.swift";
	const name = "token";
	const observer = `${name}: NSObjectProtocol`;
	const source = `struct Observation {\r\n  let ${observer}\r\n  init(_ ${observer}) { self.token = token }\r\n}`;
	await stage(source, path);
	await checkStaged(root, "feat: register observer");
	git("commit", "-m", "Register observer");
	await checkCommits(root, base, git("rev-parse", "HEAD"));
	await assert.rejects(checkStaged(root, source), blocked);
	for (const content of [
		`let ${observer} = "example"`,
		`let ${observer}Extra`,
		`init(_ ${observer}) { let ${name} = "example" }`,
		`${source}\n${fixtureValue}`,
	]) {
		await stage(content, path);
		await assert.rejects(checkStaged(root, "sample"), blocked);
	}
	await stage(source, path);
	await stage(source, "notes.md");
	await assert.rejects(checkStaged(root, "sample"), blocked);
});

test("the reviewed workflow build requires review and any drift restores credential checks", async (t) => {
	const { root, git, stage, base } = await fixture(t);
	const directory = "dist/plugin/workflow/dist";
	const source = new URL(`../../${directory}/`, import.meta.url);
	await mkdir(join(root, directory), { recursive: true });
	for (const file of await readdir(source))
		await stage(await readFile(new URL(file, source)), `${directory}/${file}`);
	await assert.rejects(checkStaged(root, "Package"), /Publication held/);
	git("commit", "-m", "Package");
	const head = git("rev-parse", "HEAD");
	await assert.rejects(checkCommits(root, base, head), /Publication held/);
	const path = `${directory}/flow.mjs`;
	const bundle = await readFile(new URL("flow.mjs", source));
	await stage(Buffer.concat([bundle, Buffer.from("\n")]), path);
	await assert.rejects(checkStaged(root, "Package"), blocked);
	git("commit", "-m", "Change bundle");
	await assert.rejects(
		checkCommits(root, head, git("rev-parse", "HEAD")),
		blocked,
	);
	await stage(bundle, "copy.mjs");
	await assert.rejects(checkStaged(root, "Package"), blocked);
});

test("the three packaged Bun entry points require review and reject credential substitutions", async (t) => {
	const { root, stage } = await fixture(t);
	const dir = "dist/plugin/runtime";
	await mkdir(join(root, dir), { recursive: true });
	for (const name of ["cli", "server", "scoped-server"]) {
		const path = `${dir}/${name}.js`;
		const source = await readFile(
			new URL(`../../${path}`, import.meta.url),
			"utf8",
		);
		await stage(source, path);
		await assert.rejects(checkStaged(root, "Publish"), /Publication held/);
		const changed = source.replace(
			/password\x3a\s*true,\s*binary:\s*true/,
			"password" + ':"example",binary:true',
		);
		assert.ok(changed !== source);
		await stage(changed, path);
		await assert.rejects(checkStaged(root, "Publish"), blocked);
		await stage(source, path);
	}
});

test("packaged format flags need review and unrecognized SDK content still blocks", async (t) => {
	const { root, git, stage, base } = await fixture(t);
	const prefix = "dist/plugin";
	const dir = join(root, prefix);
	await mkdir(join(dir, "runtime"), { recursive: true });
	await mkdir(join(dir, "workflow/dist"), { recursive: true });
	const name = "password";
	const runtime = `${prefix}/runtime/cli.js`;
	const workflow = `${prefix}/workflow/dist/specialist.mjs`;
	const format =
		'#!/usr/bin/env bun\n// @bun\nconst formats = {double: {type: "number", validate: validateNumber}, ' +
		name +
		": true, binary: true};";
	const banner =
		'import {createRequire as umpireBundleRequire} from "node:module";';
	await stage(format, runtime);
	await assert.rejects(checkStaged(root, "Publish"), /Publication held/);
	git("commit", "-m", "Package");
	const head = git("rev-parse", "HEAD");
	await assert.rejects(checkCommits(root, base, head), /Publication held/);
	await stage(format.replace("true", '"example"'), runtime);
	await assert.rejects(checkStaged(root, "Publish"), blocked);
	await stage(format, runtime);
	let previous = head;
	for (const value of [
		fixtureValue,
		`${name} = "example"`,
		["?token", "sample.token"].join("="),
		`"${name}: options.${name}"`,
		"bearer " + "example-value",
		["-----BEGIN", "PRIVATE KEY-----"].join(" "),
	]) {
		await stage(`${banner}\n${value}`, workflow);
		const reviewed = "a".repeat(64);
		await assert.rejects(checkStaged(root, "Publish", reviewed), blocked);
		git("commit", "-m", "Unrecognized workflow");
		const revision = git("rev-parse", "HEAD");
		await assert.rejects(
			checkCommits(root, previous, revision, reviewed),
			blocked,
		);
		previous = revision;
	}
	await stage(format, "other.js");
	await assert.rejects(checkStaged(root, "Publish"), blocked);
});

test("private thread locations cover staged and removed root files without exposing paths or links", async (t) => {
	const { root, git, stage } = await fixture(t, "sha256");
	const empty = git("rev-parse", "HEAD^{tree}");
	const path = "private-plan.md";
	await stage(
		["Plan\ncodex%3A%2F%2F", "threads/hidden-reference"].join(""),
		path,
	);
	const blob = git("rev-parse", `:${path}`);
	let digest = "";
	const held = (where: string) => (error: Error) => {
		assert(!error.message.includes(path));
		assert(!error.message.includes("hidden-reference"));
		assert(error.message.includes(where));
		assert(error.message.includes(`blob ${blob} line 2`));
		digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
		return Boolean(digest);
	};
	await assert.rejects(checkStaged(root, "Plan"), held("staged"));
	git("commit", "--amend", "-m", "Plan");
	const first = git("rev-parse", "HEAD");
	git("rm", path);
	git("commit", "-m", "Remove plan");
	const head = git("rev-parse", "HEAD");
	await checkCommits(root, first, head);
	await assert.rejects(checkCommits(root, empty, head, digest), held(first));
	await checkCommits(root, empty, head, digest);
	for (const [base, end] of [
		[empty, empty],
		[empty, head.slice(0, 40)],
		[first.slice(0, 40), head],
		[git("rev-parse", `${first}^{tree}`), head],
	]) {
		await assert.rejects(checkCommits(root, base, end), /Cannot inspect/);
	}
});

const workflow = ".github/workflows/pages.yml";
const oidc = ["id", "token"].join("-");
const deploy = [
	"name: Pages",
	"on: workflow_dispatch",
	"jobs:",
	"  deploy:",
	"    runs-on: ubuntu-latest",
	"    permissions:",
	"      pages: write",
	`      '${oidc}': write`,
	"    steps:",
	"      - uses: actions/deploy-pages@v4",
].join("\n");

test("GitHub Actions OIDC grants pass staged and outgoing publication checks", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	await stage(deploy.replaceAll("\n", "\r\n"), workflow);
	await stage(
		`permissions: { ${oidc}: write }\n${deploy.replace(`'${oidc}'`, `"${oidc}"`)}`,
		".github/workflows/release.yaml",
	);
	await checkStaged(root, "ci: deploy Pages");
	git("commit", "-m", "Deploy Pages");
	await checkCommits(root, base, git("rev-parse", "HEAD"));
	await assert.rejects(checkStaged(root, deploy), blocked);
	await stage(deploy);
	await assert.rejects(checkStaged(root, "copy"), blocked);
});

test("only actual OIDC permission keys are exempt, even with review approval", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	const grant = `'${oidc}': write`;
	const secret = ["DEPLOY", "TOKEN"].join("_");
	for (const text of [
		deploy.replace(grant, `${oidc}: unexpected`),
		deploy.replace(grant, `${oidc}: "wr\\x69te"`),
		deploy.replace(grant, `${grant}\n      ${grant}`),
		deploy.replace("permissions:", "permissions: {}\n    permissions:"),
		`${deploy.replace("permissions:", "permissions: &grant")}\n    env: *grant`,
		deploy.replace("permissions:", "env:"),
		`${deploy}\n    env: { ${grant} }`,
		`${deploy}\n      - run: |\n          permissions:\n            ${grant}`,
		`${deploy}\n# ${grant}`,
		`${deploy}\ninvalid: [`,
		deploy.replace(grant, `${grant} # ${fixtureValue}`),
		deploy.replace(grant, `${grant} # ${fixtureValue.replaceAll("_", "%5F")}`),
		`${deploy}\n    env:\n      ${secret}: synthetic-value`,
	]) {
		await stage(text, workflow);
		await assert.rejects(checkStaged(root, "deploy", "0".repeat(64)), blocked);
	}
	git("commit", "-m", "Add fixture");
	await stage(deploy, workflow);
	git("commit", "-m", "Remove fixture");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("binary review is bound to the exact staged object and cannot approve embedded credentials", async (t) => {
	const { root, stage } = await fixture(t);
	await stage(Buffer.from([0, 255]));
	let digest = "";
	await assert.rejects(checkStaged(root, "sample"), (error: Error) => {
		digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
		return Boolean(digest);
	});
	await checkStaged(root, "sample", digest);
	await assert.rejects(checkStaged(root, "changed", digest), /review digest/);
	await stage(Buffer.from([0, 254]));
	await assert.rejects(checkStaged(root, "sample", digest), /review digest/);
	await stage(Buffer.from(`\0${fixtureValue}`));
	await assert.rejects(checkStaged(root, "sample", digest), blocked);
});

test("batched publication keeps byte boundaries and rejects a missing blob", async (t) => {
	const { root, git, stage } = await fixture(t);
	await stage(Buffer.from([0, 255, 10]), "a");
	await stage("café\n", "b");
	await stage("", "c");
	await assert.rejects(checkStaged(root, "sample"), /review digest/);
	await stage(fixtureValue, "d");
	await assert.rejects(checkStaged(root, "sample"), blocked);
	git("update-index", "--add", "--cacheinfo", `100644,${"1".repeat(40)},b`);
	await assert.rejects(checkStaged(root, "sample"), /Cannot inspect/);
});

test("outgoing history includes reverted blobs and commit messages", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	await stage(fixtureValue);
	git("commit", "-m", "Add sample");
	git("revert", "--no-edit", "HEAD");
	const reverted = git("rev-parse", "HEAD");
	await assert.rejects(checkCommits(root, base, reverted), blocked);
	git("commit", "--allow-empty", "-m", fixtureValue);
	await assert.rejects(
		checkCommits(root, reverted, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("merge resolutions are checked even when both parents are safe", async (t) => {
	const { root, git, base, stage } = await fixture(t);
	git("switch", "-c", "topic");
	git("commit", "--allow-empty", "-m", "Topic");
	git("switch", "main");
	git("commit", "--allow-empty", "-m", "Main");
	await checkCommits(root, base, git("rev-parse", "HEAD"));
	git("merge", "--no-commit", "topic");
	await stage(fixtureValue);
	git("commit", "-m", "Merge");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("incomplete Git reads fail closed without printing the input", async (t) => {
	const { root, base } = await fixture(t);
	await assert.rejects(
		checkCommits(root, base, fixtureValue),
		(error: Error) =>
			error.message.includes("Cannot inspect") &&
			!error.message.includes(fixtureValue),
	);
});

test("modified files retain credential checks on inherited lines", async (t) => {
	const { root, git, stage } = await fixture(t);
	await stage(`${fixtureValue}\nold\n`);
	git("commit", "-m", "Existing fixture");
	const base = git("rev-parse", "HEAD");
	await stage(`${fixtureValue}\nnew\n`);
	await assert.rejects(checkStaged(root, "update"), blocked);
	git("commit", "-m", "Update");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
	await stage("safe");
	await checkStaged(root, "remove");
});

test("oversized staged content fails closed", async (t) => {
	const { root, stage } = await fixture(t);
	await stage(Buffer.alloc(16 * 1024 * 1024, 65));
	await assert.rejects(checkStaged(root, "sample"), /Cannot inspect/);
});

test("large publications inspect every blob, including the root and content after a hold", async (t) => {
	const { root, git, stage } = await fixture(t);
	const empty = git("rev-parse", "HEAD^{tree}");
	const content = Buffer.alloc(9 * 1024 * 1024, 32);
	await stage(content, "one");
	await stage(content, "two");
	await checkStaged(root, "large");
	git("commit", "--amend", "-m", "Large publication");
	await checkCommits(root, empty, git("rev-parse", "HEAD"));
	await stage("attachment: sample", "one");
	await stage(fixtureValue, "two");
	await assert.rejects(checkStaged(root, "sample"), blocked);
	git("commit", "--amend", "-m", "Conflict");
	assert.equal(git("rev-list", "--count", "HEAD"), "1");
	await assert.rejects(
		checkCommits(root, empty, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("Bun locks distinguish resolved dependency versions from credential assignments", async (t) => {
	const { root, git, stage } = await fixture(t);
	const name = "registry-auth-token";
	const lock = (value: string, extra = "") => `{
		"lockfileVersion": 2,
		"packages": {
			"update-check": ["update-check@1.5.4", "", { "dependencies": { "${name}": "${value}" } }, "sha512-AAAA"],
			"${name}": ["${name}@3.3.2", "", {}, "sha512-BBBB"],
		},
		${extra}
	}`;
	const valid = lock("3.3.2");
	await stage(valid, "bun.lock");
	git("commit", "-m", "Original lock");
	const base = git("rev-parse", "HEAD");
	await stage(lock("3.3.2", '"configVersion": 1,'), "bun.lock");
	await checkStaged(root, "Change unrelated setting");
	git("commit", "-m", "Change unrelated setting");
	await checkCommits(root, base, git("rev-parse", "HEAD"));
	await stage(valid.replaceAll(name, "@example/api-token"), "bun.lock");
	await checkStaged(root, "Scoped dependency");
	for (const text of [
		lock("unexpected"),
		lock("3.3.3"),
		lock("3.3.2", `"${name}": "3.3.2"`),
		lock("3.3.2", `"note": "${fixtureValue}"`),
		valid.replace("dependencies", "headers"),
		valid.replace('"packages"', '"packages": {}, "packages"'),
		valid.replace("@3.3.2", "@4.0.0"),
		valid.replace(`"${name}": [`, `"missing": [`),
		valid.replace("sha512-AAAA", "invalid"),
		valid.replace(`"${name}": [`, `"update-check/${name}": [], "${name}": [`),
		`${valid}invalid`,
	]) {
		await stage(text, "bun.lock");
		await assert.rejects(checkStaged(root, "Check lock"), blocked);
	}
	await stage(valid, "bun.lock");
	await stage(valid, "other.lock");
	await assert.rejects(checkStaged(root, "Other file"), blocked);
	await stage("safe", "other.lock");
	await stage(lock("unexpected"), "bun.lock");
	git("commit", "-m", "Unsafe lock");
	await assert.rejects(
		checkCommits(root, base, git("rev-parse", "HEAD")),
		blocked,
	);
});

test("scoped package versions in npm locks leave credential checks intact", async (t) => {
	const { root, stage } = await fixture(t);
	const name = "@example/" + "password";
	const lock = (value: string) =>
		JSON.stringify(
			{
				lockfileVersion: 3,
				packages: {
					"": { dependencies: { [name]: value } },
					[`node_modules/${name}`]: { version: "1.2.3" },
				},
			},
			null,
			2,
		);
	await stage(lock("^1.2.3"), "package-lock.json");
	await checkStaged(root, "dependencies");
	const unrelated = {
		...JSON.parse(lock("^1.2.3")),
		metadata: { [name]: "1.2.3" },
	};
	await stage(JSON.stringify(unrelated, null, 2), "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(
		lock("^1.2.3").replaceAll("@example", `@${fixtureValue}`),
		"package-lock.json",
	);
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(lock(fixtureValue), "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(lock("synthetic-value"), "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(`${lock("^1.2.3")}\ninvalid`, "package-lock.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
	await stage(lock("^1.2.3"), "package-lock.json");
	await stage(lock("^1.2.3"), "other.json");
	await assert.rejects(checkStaged(root, "dependencies"), blocked);
});

test("outgoing review covers attribution and the selected repository", async (t) => {
	const { root, git, base } = await fixture(t);
	git(
		"commit",
		"--allow-empty",
		"--author",
		"Example <private@sample.invalid>",
		"-m",
		"Change",
	);
	const head = git("rev-parse", "HEAD");
	let digest = "";
	await assert.rejects(
		checkCommits(root, base, head, undefined, "org/first"),
		(error: Error) => {
			digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1] ?? "";
			return (
				Boolean(digest) && !error.message.includes("private@sample.invalid")
			);
		},
	);
	await checkCommits(root, base, head, digest, "org/first");
	await assert.rejects(
		checkCommits(root, base, head, digest, "org/second"),
		/review digest/,
	);
});

test("only reviewed Verify and WebRTC assets distinguish SDK fields from credentials", async (t) => {
	const { root, git, stage, base } = await fixture(t);
	const prefix = "dist/plugin/runtime";
	await mkdir(join(root, prefix), { recursive: true });
	for (const name of [
		"verify.html",
		"verify-recorder.js",
		"verify-preview.js",
		"sync-guest.js",
		"sync-s3nqzq6b.js",
		"sync-nwhx8fw0.js",
	]) {
		const path = `${prefix}/${name}`;
		const bundle = await readFile(
			new URL(`../../${path}`, import.meta.url),
			"utf8",
		);
		await stage(bundle, path);
		await assert.rejects(checkStaged(root, "Publish"), /Publication held/);
		await stage(bundle + "\n", path);
		await assert.rejects(checkStaged(root, "Publish"), blocked);
		await stage(bundle + fixtureValue, path);
		await assert.rejects(checkStaged(root, "Publish"), blocked);
		await stage(bundle, path);
		await stage(bundle, "misplaced.js");
		await assert.rejects(checkStaged(root, "Publish"), blocked);
		await stage("", "misplaced.js");
	}
	git("commit", "-m", "Package");
	const head = git("rev-parse", "HEAD");
	await assert.rejects(checkCommits(root, base, head), /Publication held/);
	await stage(await readFile(join(root, prefix, "verify.html")), "copy.html");
	await assert.rejects(checkStaged(root, "Publish"), blocked);
	git("commit", "-m", "Move file");
	await assert.rejects(
		checkCommits(root, head, git("rev-parse", "HEAD")),
		blocked,
	);
});
