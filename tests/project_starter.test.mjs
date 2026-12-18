import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	chmod,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";

const cli = fileURLToPath(
	new URL("../dist/plugin/runtime/cli.js", import.meta.url),
);
const starterLint = new ESLint({
	cwd: fileURLToPath(new URL("..", import.meta.url)),
});
const commentRule = "umpire/no-code-comments";
const lintSource = async (source, name) =>
	(
		await starterLint.lintText(source, {
			filePath: `skills/umpire/assets/workspace/${name}`,
		})
	)[0];

async function assertCommentFree(root) {
	const paths = await readdir(root, { recursive: true, withFileTypes: true });
	for (const entry of paths) {
		if (!entry.isFile() || !/\.(?:[cm]?[jt]s|[jt]sx)$/u.test(entry.name))
			continue;
		const path = join(entry.parentPath, entry.name);
		const result = await lintSource(await readFile(path, "utf8"), entry.name);
		assert.equal(
			result.errorCount,
			0,
			`${path}: ${JSON.stringify(result.messages)}`,
		);
	}
}
const git = (cwd, ...args) =>
	execFileSync(
		"git",
		[
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.test",
			...args,
		],
		{ cwd, encoding: "utf8" },
	).trim();
async function put(path, value) {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, value);
}
async function fixture(t) {
	const dir = await mkdtemp(join(tmpdir(), "umpire-first-pr-"));
	t.after(() => rm(dir, { force: true, recursive: true }));
	const org = join(dir, "organization"),
		template = join(org, "templates", "notes"),
		dest = join(dir, "product");
	await mkdir(org);
	git(org, "init", "-qb", "main");
	await mkdir(dest);
	const profile =
		'# Notes\n\n[Manifest](../package.json) · [CI](../.github/workflows/notes.yml#L2)\n\n```umpire-recipes\n[{"id":"reload","driver":"recipe.mjs"}]\n```\n';
	await put(join(template, ".umpire/project.md"), profile);
	await put(join(template, ".github/workflows/notes.yml"), "name: Notes\n");
	await put(
		join(template, ".agents/skills/notes/SKILL.md"),
		"---\nname: notes\ndescription: Test the note store\n---\n",
	);
	await put(
		join(template, "package.json"),
		JSON.stringify({
			name: "notes",
			private: true,
			scripts: { test: "node --test notes.test.mjs" },
		}),
	);
	await put(
		join(template, "package-lock.json"),
		JSON.stringify({ lockfileVersion: 3, name: "notes", packages: {} }),
	);
	await put(
		join(template, "notes.mjs"),
		`// Approved team template note.
import { readFileSync,writeFileSync } from "node:fs";
const [action,path,value]=process.argv.slice(2);
if(action==="save") writeFileSync(path,value);
if(action==="read") process.stdout.write(readFileSync(path,"utf8"));`,
	);
	await put(
		join(template, "notes.test.mjs"),
		`import assert from "node:assert/strict";import {test} from "node:test";import {execFileSync} from "node:child_process";import {mkdtempSync,rmSync} from "node:fs";import {join} from "node:path";import {tmpdir} from "node:os";import {randomUUID} from "node:crypto";
test("a second process reads the saved note",t=>{const folder=mkdtempSync(join(tmpdir(),"notes-native-"));t.after(()=>rmSync(folder,{force:true,recursive:true}));const path=join(folder,"note");const value=randomUUID();execFileSync(process.execPath,["notes.mjs","save",path,value]);assert.equal(execFileSync(process.execPath,["notes.mjs","read",path],{encoding:"utf8"}),value);});`,
	);
	await put(
		join(template, "recipe.mjs"),
		`import {spawnSync} from "node:child_process";const result=spawnSync(process.execPath,["--test","--test-reporter=tap","notes.test.mjs"],{encoding:"utf8"});if(result.error||result.status===null||!result.stdout.includes("# tests 1"))throw new Error("suite did not run");console.log(JSON.stringify({actual:result.status===0?"note persisted":"native check failed",environment:"local-cli"}));`,
	);
	await put(join(template, "bin/tool"), "#!/bin/sh\nexit 0\n");
	await chmod(join(template, "bin/tool"), 0o755);
	await put(join(template, "fixture.bin"), Buffer.from([0, 255, 13, 10]));
	await put(
		join(org, "private-sibling"),
		"Never part of the selected starter.\n",
	);
	git(org, "add", ".");
	git(org, "commit", "-qm", "org starter");
	const revision = git(org, "rev-parse", "HEAD");
	function call(sub, root, args = [], status = 0) {
		const env = {
			...process.env,
			UMPIRE_TRACKING_HOME: join(dir, "private"),
			XDG_CONFIG_HOME: join(dir, "config"),
			XDG_STATE_HOME: join(dir, "state"),
		};
		delete env.NODE_TEST_CONTEXT;
		const result = spawnSync("bun", [cli].concat(sub, "--root", root, args), {
			cwd: dir,
			encoding: "utf8",
			env,
		});
		assert.equal(result.status, status, result.stderr || result.stdout);
		return result.stdout ? JSON.parse(result.stdout) : result.stderr;
	}
	const starter = (root, args = [], status = 0) =>
		call(
			"starter",
			root,
			["--template", template, "--revision", revision, ...args],
			status,
		);
	return { call, dest, dir, org, profile, revision, starter, template };
}

test("starter lint rejects source comments and accepts targeted lint suppressions", async () => {
	const bad = await lintSource(
		[
			"/* eslint-disable */",
			"/* eslint umpire/no-code-comments: off */",
			"/** Explains the component. */",
			"export const view = <div>{/* placeholder */}</div>; // trailing",
			"// ignore",
			"// biome-ignore lint/notARealRule: This repo uses ESLint.",
			"// eslint-disable-next-line umpire/no-code-comments -- hide this",
			"// ordinary comment",
		].join("\n"),
		"fixture.tsx",
	);
	assert.deepEqual(
		bad.messages
			.filter((message) => message.ruleId === commentRule)
			.map((message) => message.line),
		[1, 2, 3, 4, 4, 5, 6, 7, 8],
	);
	const good = await lintSource(
		[
			"#!/usr/bin/env node",
			'export const address = "https://example.test/a";',
			"export const glob = /\\/\\*literal/;",
			"export const example = `// text only`;",
			"// eslint-disable-next-line no-console -- This CLI writes its result.",
			"console.log(address);",
		].join("\n"),
		"fixture.ts",
	);
	assert.equal(good.errorCount, 0, JSON.stringify(good.messages));
});

test("in-place setup supports the first local task without a starter or Git", async (t) => {
	const { call, dest, dir } = await fixture(t);
	const preview = call("setup", dest);
	assert.equal(preview.state, "needs-setup");
	assert.deepEqual(await readdir(dest), []);
	const saved = call("setup", dest, ["--apply"]);
	assert.equal(saved.profile.content, preview.profile.content);
	assert.match(saved.profile.content, /libs\/domains/);
	assert.deepEqual(await readdir(dest), [".umpire"]);
	assert.deepEqual(call(["track", "list"], dest), []);

	const body = join(dir, "outcome.md");
	await put(body, "Reopen the scene and verify the saved camera angle.");
	const issue = call(["track", "create", "issue"], dest, [
		"--local-only",
		"--title",
		"Save the camera angle",
		"--body-file",
		body,
	]);
	await put(join(dest, "project.godot"), "config_version=5\n");
	const resumed = call("setup", dest, ["--apply"]);
	assert.equal(resumed.profile.state, "existing");
	assert.ok(resumed.profileRefresh.additions.includes("project.godot"));
	const items = call(["track", "list"], dest);
	assert.deepEqual(
		items.map((item) => item.id),
		[issue.id],
	);
	const task = call(["track", "show", issue.id], dest);
	assert.equal(task.body, await readFile(body, "utf8"));
	assert.deepEqual(task.bindings, []);
});

test("the packaged workspace starter previews and runs its native tests without Nx", async (t) => {
	const { call, dest, dir, template } = await fixture(t);
	const attributes = join(dir, "config", "git", "attributes");
	await put(attributes, "*.md filter=reject\n");
	await put(
		join(dir, "config", "git", "config"),
		`[core]\n  attributesFile = ${JSON.stringify(attributes)}\n[filter "reject"]\n  clean = exit 1\n  smudge = exit 1\n  required = true\n`,
	);
	const preview = call("starter", dest);
	assert.equal(preview.state, "preview");
	assert.equal(preview.templatePath, "workspace");
	assert.deepEqual(await readdir(dest), []);
	call("starter", dest, ["--template", template], 1);
	call("starter", dest, ["--revision", "a".repeat(40)], 1);
	const applied = call("starter", dest, ["--apply"]);
	assert.equal(applied.state, "created");
	assert.equal(applied.templateTree, preview.templateTree);
	assert.ok(
		applied.nativeChecks.checks.some((check) => check.target === "test"),
	);
	assert.ok(
		applied.componentWorkflow.sources.configuration.includes("nx.json"),
	);
	await assertCommentFree(dest);

	const env = { ...process.env, npm_config_cache: join(dir, "npm-cache") };
	delete env.NODE_TEST_CONTEXT;
	const npm = (args) =>
		execFileSync("npm", args, { cwd: dest, encoding: "utf8", env });
	npm(["ci", "--offline", "--ignore-scripts", "--no-audit", "--no-fund"]);
	assert.match(npm(["test"]), /the CLI runs the domain feature/);

	const readme = join(dest, "README.md");
	assert.equal(
		await readFile(readme, "utf8"),
		await readFile(
			new URL(
				"../dist/plugin/skills/umpire/assets/workspace/README.md",
				import.meta.url,
			),
			"utf8",
		),
	);
	await writeFile(readme, "Team-owned README\n");
	call("starter", dest, ["--apply"], 1);
	assert.equal(await readFile(readme, "utf8"), "Team-owned README\n");
});

test("packaged web presets select one framework and include the native Notes workflow", async (t) => {
	const { call, dest, dir, revision, template } = await fixture(t);
	call("starter", dest, ["--preset", "unknown"], 1);
	call(
		"starter",
		dest,
		["--preset", "react", "--template", template, "--revision", revision],
		1,
	);
	for (const preset of ["angular", "react"]) {
		const project = join(dir, preset);
		await mkdir(project);
		git(project, "init", "-qb", "main");
		const args = ["--preset", preset];
		const preview = call("starter", project, args);
		assert.equal(preview.templatePath, preset);
		assert.deepEqual(await readdir(project), [".git"]);
		const applied = call("starter", project, [...args, "--apply"]);
		assert.equal(applied.templateTree, preview.templateTree);
		await assertCommentFree(project);
		await readFile(join(project, "scripts", "no-code-comments.mjs"));
		const { dependencies, scripts } = JSON.parse(
			await readFile(join(project, "package.json"), "utf8"),
		);
		assert.ok(scripts.lint.includes("lint:comments"));
		assert.ok(scripts.check.includes("lint:comments"));
		await readFile(join(project, "scripts", "lint-code-comments.mjs"));
		assert.equal(
			Object.hasOwn(dependencies, "@angular/core"),
			preset === "angular",
		);
		assert.equal(Object.hasOwn(dependencies, "react"), preset === "react");
		assert.ok(
			applied.componentWorkflow.sources.configuration.includes(
				"package-lock.json",
			),
		);
		const profile = join(project, ".umpire", "project.md");
		const contents = await readFile(profile, "utf8");
		assert.match(contents, /notes-reload/);
		await readFile(join(project, "scripts", "playwright-recipe.mjs"));
		const setup = call("setup", project, ["--apply"]);
		assert.equal(setup.state, "configured");
		assert.equal(await readFile(profile, "utf8"), contents);
		const checks = call("native-checks", join(project, "apps", "notes-e2e"));
		assert.ok(
			checks.checks.some(
				(check) =>
					check.target === "notes-e2e:lint" && check.runner === "eslint",
			),
		);
		assert.ok(
			checks.checks.some(
				(check) =>
					check.target === "notes-e2e:e2e" && check.runner === "playwright",
			),
		);
		assert.ok(checks.skills.includes(".agents/skills/verify-notes/SKILL.md"));
	}
});

test("selected organization subtree flows from an empty base to a verified first change in a clean second clone", async (t) => {
	const { dir, org, template, dest, revision, profile, call, starter } =
		await fixture(t);
	git(dest, "init", "-qb", "main");
	git(dest, "commit", "--allow-empty", "-qm", "empty base for first PR");
	const base = git(dest, "rev-parse", "HEAD");
	git(dest, "switch", "-qc", "first-note");
	await put(join(template, "notes.mjs"), "uncommitted template edit");
	const preview = starter(dest);
	assert.equal(preview.state, "preview");
	assert.deepEqual(await readdir(dest), [".git"]);
	const applied = starter(dest, ["--apply"]);
	assert.equal(
		applied.templateTree,
		git(org, "rev-parse", `${revision}:templates/notes`),
	);
	assert.equal(applied.templatePath, "templates/notes");
	assert.equal(applied.delivery.remoteConfigured, false);
	assert.deepEqual(applied.componentWorkflow.sources.skills, [
		".agents/skills/notes/SKILL.md",
	]);
	assert.deepEqual(applied.componentWorkflow.sources.ci, [
		".github/workflows/notes.yml",
	]);
	assert.ok(
		applied.componentWorkflow.sources.configuration.includes(
			"package-lock.json",
		),
	);
	assert.ok(applied.nativeChecks.checks.some((c) => c.target === "test"));
	git(dest, "add", ".");
	assert.equal(git(dest, "write-tree"), applied.templateTree);
	git(dest, "commit", "-qm", "feat: save and read a note");
	assert.equal(git(dest, "rev-parse", "HEAD^"), base);
	call("setup", dest, ["--apply", "--session-start", "off"]);
	assert.equal(
		await readFile(join(dest, ".umpire/project.md"), "utf8"),
		profile,
	);
	await put(join(dest, "pyproject.toml"), "[project]\nname='new-component'\n");
	const refresh = call("setup", dest);
	assert.ok(refresh.profileRefresh.additions.includes("pyproject.toml"));
	assert.ok(!refresh.profileRefresh.additions.includes("package.json"));
	assert.ok(
		!refresh.profileRefresh.additions.includes(".github/workflows/notes.yml"),
	);
	const before = git(dest, "status", "--porcelain");
	call("setup", dest, ["--apply", "--session-start", "off"]);
	assert.equal(git(dest, "status", "--porcelain"), before);
	git(dest, "add", ".");
	git(dest, "commit", "-qm", "chore: record verified starter settings");
	const clone = join(dir, "clean");
	git(dir, "clone", "-q", "--no-local", dest, clone);
	git(clone, "remote", "remove", "origin");
	assert.equal(git(clone, "status", "--porcelain"), "");
	const args = [
		"--base",
		base,
		"--recipe",
		"reload",
		"--expect",
		"note persisted",
		"--environment",
		"local-cli",
	];
	const result = call("probe-recipe", clone, args);
	assert.equal(result.pass, true);
	assert.deepEqual(result.revision, {
		base,
		head: git(clone, "rev-parse", "HEAD"),
		tree: git(clone, "rev-parse", "HEAD^{tree}"),
	});
	assert.deepEqual(result.delivery, {
		deployment: "unobserved",
		hostedCI: "unobserved",
		localRecipe: "pass",
		pullRequest: "unobserved",
		remoteConfigured: false,
	});
	await put(
		join(clone, "notes.mjs"),
		(await readFile(join(clone, "notes.mjs"), "utf8")).replace(
			"writeFileSync(path,value)",
			"writeFileSync(path,'lost')",
		),
	);
	call("probe-recipe", clone, args, 1);
	git(clone, "commit", "-qam", "mutant: lose saved value");
	const broken = call("probe-recipe", clone, args, 1);
	assert.equal(broken.outcome.actual, "native check failed");
	assert.equal(broken.delivery.localRecipe, "fail");
});
test("interrupted creation repairs only matching partial output and protects unrelated projects", async (t) => {
	const { org, dest, revision, call, starter } = await fixture(t);
	const tree = git(org, "rev-parse", `${revision}:templates/notes`);
	await put(join(dest, ".hidden"), "keep");
	starter(dest, ["--apply"], 1);
	assert.deepEqual(await readdir(dest), [".hidden"]);
	await rm(join(dest, ".hidden"));
	git(dest, "init", "-qb", "team-base");
	const nested = join(org, "empty");
	await mkdir(nested);
	starter(nested, ["--apply"], 1);
	await put(join(dest, ".umpire-starter.lock"), tree);
	await put(join(dest, "fixture.bin"), Buffer.from([0, 255, 13, 10]));
	assert.match(call("setup", dest, [], 1), /unfinished/);
	await put(join(dest, "notes.mjs"), "team edit");
	assert.match(starter(dest, ["--apply"], 1), /differs/);
	assert.equal(await readFile(join(dest, "notes.mjs"), "utf8"), "team edit");
	await rm(join(dest, "notes.mjs"));
	assert.equal(starter(dest, ["--apply"]).state, "created");
	assert.ok(!(await readdir(dest)).includes(".umpire-starter.lock"));
	assert.equal(git(dest, "branch", "--show-current"), "team-base");
	assert.equal(git(dest, "ls-files"), "");
	starter(dest, ["--apply"], 1);
});

test("a template with an unresolved Git LFS object leaves the destination empty", async (t) => {
	const { org, template, dest, call } = await fixture(t);
	await put(
		join(template, "asset.png"),
		`version https://git-lfs.github.com/spec/v1\noid sha256:${"a".repeat(64)}\nsize 10000\n`,
	);
	git(org, "add", ".");
	git(org, "commit", "-qm", "illustrate a large asset pointer");
	assert.match(
		call(
			"starter",
			dest,
			[
				"--template",
				template,
				"--revision",
				git(org, "rev-parse", "HEAD"),
				"--apply",
			],
			1,
		),
		/Git LFS/,
	);
	assert.deepEqual(await readdir(dest), []);
});
