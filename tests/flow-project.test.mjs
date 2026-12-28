import assert from "node:assert/strict";
import child from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import {
	deliveryProfile,
	deliveryRemote,
	setupDelivery,
} from "../runtime/delivery/flow-project.mjs";

const settings = {
	allowSkipped: ["CI / browser"],
	local: { test: ["Unit tests", "npm", "test"] },
	releaseWorkflows: ["publish.yml"],
	workflows: { CI: ["build", "browser"] },
};
const scripts = resolve("runtime/delivery");
function fixture(t) {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "umpire-delivery-")));
	const exec = child.execFileSync;
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
		rmSync(dir, { force: true, recursive: true });
	});
	t.mock.method(child, "execFileSync", (binary, args, options) => {
		if (binary === "git") return exec(binary, args, options);
		assert.equal(binary, "gh");
		assert.deepEqual(args.slice(0, 3), ["api", "--hostname", "github.com"]);
		const match = /^repos\/([^/]+\/[^/]+)(?:\/branches\/(.+))?$/.exec(args[3]);
		assert(match);
		const [, repo, ref] = match;
		const defaultBranch = repo === "demo/manual" ? "master" : "main";
		const branch = ref && decodeURIComponent(ref);
		if (branch)
			assert([defaultBranch, "pilot", "deploy/test"].includes(branch));
		return JSON.stringify(
			branch
				? { name: branch }
				: { default_branch: defaultBranch, full_name: repo },
		);
	});
	syncBuiltinESMExports();
	const git = (root, ...args) =>
		exec(
			"git",
			[
				"-C",
				root,
				"-c",
				"core.hooksPath=",
				"-c",
				"commit.gpgSign=false",
				...args,
			],
			{ stdio: "pipe" },
		);
	function init(name, remote = "origin") {
		const root = join(dir, name);
		mkdirSync(root);
		git(root, "init", "--template=", "--initial-branch=dev");
		git(root, "remote", "add", remote, `https://github.com/demo/${name}.git`);
		return root;
	}
	const config = join(dir, "trusted.json");
	writeFileSync(config, JSON.stringify(settings), { mode: 0o600 });
	const setup = (root, ...args) =>
		setupDelivery(["--root", root, ...args], scripts);
	return { config, dir, git, init, setup };
}

test("delivery setup discovers GitHub defaults, isolates repositories and shares the selected base across worktrees", async (t) => {
	const { config, dir, git, init, setup } = fixture(t);
	const manual = init("manual");
	const preview = await setup(manual, "--config", config, "--install-workflow");
	assert.equal(preview.applied, false);
	assert.equal(preview.profile.baseBranch, "master");
	assert.deepEqual(preview.profile.required, ["CI / build"]);
	assert.deepEqual(preview.profile.local, { test: "Unit tests" });
	assert(!existsSync(join(manual, ".github")));
	assert.throws(() => deliveryProfile(manual), /setup delivery/);
	await setup(manual, "--config", config, "--apply");
	const web = init("web", "upstream");
	assert.equal(
		(await setup(web, "--remote", "upstream")).profile.baseBranch,
		"main",
	);
	await setup(web, "--remote", "upstream", "--base-branch", "pilot", "--apply");
	assert.equal(deliveryProfile(manual).baseBranch, "master");
	assert.deepEqual(deliveryProfile(manual).local, settings.local);
	assert.deepEqual(deliveryProfile(web).local, {});
	assert.equal(deliveryProfile(web).baseBranch, "pilot");
	assert.equal(deliveryRemote(web, "demo/web"), "upstream");
	assert.equal(deliveryRemote(web, "demo/manual"), "origin");
	assert.equal((await setup(web)).profile.remote, "upstream");
	git(
		web,
		"-c",
		"user.name=Test",
		"-c",
		"user.email=test@example.invalid",
		"commit",
		"--allow-empty",
		"-m",
		"fixture",
	);
	const linked = join(dir, "linked");
	git(web, "worktree", "add", "--detach", linked);
	assert.deepEqual(deliveryProfile(linked), deliveryProfile(web));
	await setup(linked, "--base-branch", "deploy/test", "--apply");
	assert.equal(deliveryProfile(web).baseBranch, "deploy/test");
	await assert.rejects(
		setup(web, "--base-branch", "missing", "--apply"),
		/gh access/,
	);
	assert.equal(deliveryProfile(web).baseBranch, "deploy/test");
	git(
		web,
		"remote",
		"set-url",
		"--push",
		"upstream",
		"git@github.com:demo/other.git",
	);
	assert.throws(() => deliveryProfile(web), /identical/);
});

test("hosted refresh installs only public fields and refuses conflicting files", async (t) => {
	const { config, init, setup } = fixture(t);
	const root = init("web");
	const args = ["--config", config, "--install-workflow", "--apply"];
	const { installed } = await setup(root, ...args);
	const [script, yaml] = installed.map((path) => join(root, path));
	assert.equal(
		readFileSync(script, "utf8"),
		readFileSync(join(scripts, "pr-checks.mjs"), "utf8"),
	);
	const text = readFileSync(yaml, "utf8");
	assert.match(text, /demo\/web/);
	assert.doesNotMatch(text, /Unit tests|publish\.yml|npm/);
	const file = join(root, ".git", "umpire-delivery.json");
	if (process.platform !== "win32")
		assert.equal(statSync(file).mode & 0o077, 0);
	await setup(root, ...args);
	writeFileSync(yaml, "keep me");
	await assert.rejects(
		setup(root, ...args, "--base-branch", "pilot"),
		/Review the existing/,
	);
	assert.equal(readFileSync(yaml, "utf8"), "keep me");
	assert.equal(deliveryProfile(root).baseBranch, "main");
});

test("setup rejects checkout recipes, unknown jobs, unexpected keys and redirected writes", async (t) => {
	const { config, dir, init, setup } = fixture(t);
	const root = init("web");
	const inside = join(root, "settings.json");
	writeFileSync(inside, JSON.stringify(settings));
	await assert.rejects(setup(root, "--config", inside, "--apply"), /outside/);
	for (const bad of [
		{ required: ["CI / unknown"] },
		{ required: ["CI / browser"] },
		{ repo: "demo/foreign" },
		{ local: { test: ["missing command"] } },
	]) {
		writeFileSync(config, JSON.stringify({ ...settings, ...bad }));
		await assert.rejects(
			setup(root, "--config", config, "--apply"),
			/configuration|checks/,
		);
	}
	assert.throws(() => deliveryProfile(root), /setup delivery/);
	if (process.platform !== "win32") {
		writeFileSync(config, JSON.stringify(settings));
		symlinkSync(dir, join(root, ".github"));
		await assert.rejects(
			setup(root, "--config", config, "--install-workflow", "--apply"),
			/real .github/,
		);
		assert(!existsSync(join(dir, "workflows")));
		symlinkSync(config, join(root, ".git", "umpire-delivery.json"));
		assert.throws(() => deliveryProfile(root), /private/);
	}
});
