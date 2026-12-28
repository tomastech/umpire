import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";

test("the built CLI configures, previews and observes a project without Umpire sources", {
	skip: process.platform === "win32",
}, (t) => {
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "umpire-flow-cli-")));
	t.after(() => rmSync(dir, { force: true, recursive: true }));
	const root = join(dir, "consumer");
	mkdirSync(root);
	const env = {
		GH_CONFIG_DIR: dir,
		HOME: dir,
		PATH: dir + delimiter + process.env.PATH,
	};
	const git = (...args) =>
		execFileSync("git", args, { cwd: root, encoding: "utf8", env }).trim();
	git("init", "-q", "--template=", "--initial-branch=feature");
	git("remote", "add", "origin", "https://github.com/Acme/Demo.git");
	const commit = (message) =>
		git(
			"-c",
			"user.name=Test",
			"-c",
			"user.email=test@example.invalid",
			"commit",
			"-qm",
			message,
			"--allow-empty",
		);
	commit("fixture");
	env.BASE = git("rev-parse", "HEAD");
	git("update-ref", "refs/remotes/origin/pilot", env.BASE);
	commit("feature");
	env.HEAD = git("rev-parse", "HEAD");
	const cfg = join(dir, "delivery.json");
	writeFileSync(
		cfg,
		JSON.stringify({
			local: { test: ["Run tests", "npm", "test"] },
			releaseWorkflows: ["publish.yml"],
			workflows: { Build: ["compile"] },
		}),
		{ mode: 0o600 },
	);
	writeFileSync(
		join(dir, "gh"),
		`#!/usr/bin/env node
 const [api,flag,host,path,...args]=process.argv.slice(2);
 if(api!=="api" || flag!=="--hostname" || host!=="github.com" || args.includes("--method"))process.exit(1);
 const result=data=>console.log(JSON.stringify(data));
 if(path==="repos/Acme/Demo") result({full_name:"Acme/Demo",default_branch:"master"});
 else if(path==="repos/Acme/Demo/branches/pilot") result({name:"pilot"});
 else if(path==="graphql" && args.includes("owner=Acme") && args.includes("name=Demo") && args.includes("number=2")){
  const job={name:"compile",status:"COMPLETED",conclusion:"SUCCESS",checkSuite:{app:{slug:"github-actions"},workflowRun:{databaseId:42,event:"pull_request",workflow:{name:"Build"}}}};
  const pr={number:2,headRepository:{nameWithOwner:"Acme/Demo"},headRefOid:process.env.HEAD,baseRefOid:process.env.BASE,headRefName:"feature",baseRefName:"pilot",state:"OPEN",isDraft:true,commits:{nodes:[{commit:{oid:process.env.HEAD,statusCheckRollup:{contexts:{nodes:[job],totalCount:1}}}}]}};
  result({data:{repository:{pullRequest:pr}}});
 } else process.exit(1);
`,
		{ mode: 0o700 },
	);
	const cli = resolve("dist/plugin/runtime/cli.js");
	const invoke = (...args) =>
		spawnSync("bun", ["--no-env-file", cli, ...args], {
			cwd: root,
			encoding: "utf8",
			env,
			timeout: 15000,
		});
	const run = (...args) => {
		const r = invoke(...args);
		assert.equal(r.status, 0, r.stdout + r.stderr);
		return r.stdout.trim();
	};
	const setup = [
		"setup",
		"delivery",
		"--root",
		root,
		"--config",
		cfg,
		"--base-branch",
		"pilot",
		"--install-workflow",
	];
	assert.equal(JSON.parse(run(...setup)).applied, false);
	assert.equal(existsSync(join(root, ".github")), false);
	assert.equal(
		JSON.parse(run(...setup, "--apply")).profile.baseBranch,
		"pilot",
	);
	const yaml = readFileSync(
		join(root, ".github/workflows/umpire-verification.yml"),
		"utf8",
	);
	assert.match(yaml, /Acme\/Demo/);
	assert.doesNotMatch(yaml, /npm|publish\.yml/);
	assert.ok(existsSync(join(root, ".github/umpire/pr-checks.mjs")));
	const pr = JSON.parse(run("flow", "pr", "--template"));
	assert.equal(pr.repo, "Acme/Demo");
	assert.equal(pr.baseBranch, "pilot");
	assert.equal(pr.base, env.BASE);
	const file = join(dir, "plan.json");
	const save = (obj) =>
		writeFileSync(file, JSON.stringify(obj), { mode: 0o600 });
	Object.assign(pr, {
		areas: ["site"],
		body: ["Align site header."],
		run: randomUUID(),
		title: "[WEB-42] Align header",
	});
	save(pr);
	assert.deepEqual(JSON.parse(run("flow", "pr", file)).gates, [
		"Build / compile",
	]);
	const lines = run("flow", "pr", file, "--watch", "2", "--once")
		.split("\n")
		.map((line) => JSON.parse(line));
	assert.equal(lines.at(-1).step, "verified");
	assert.equal(lines[0].changed[0].key, "Build / compile");
	assert.equal(invoke("flow", "pr", file, "--apply").status, 1);
	for (const change of [
		{ repo: "Acme/Other" },
		{ title: "feat: describe the change" },
		{ body: ["Describe what changed and why."] },
		{ baseBranch: "master" },
		{ local: ["unknown"] },
		{ checks: { optional: ["Build / compile"] } },
	]) {
		save({ ...pr, ...change });
		assert.equal(invoke("flow", "pr", file).status, 1);
	}
	const release = JSON.parse(run("flow", "release", "--template"));
	save({
		...release,
		notes: ["Ship the header."],
		tag: "v1.0.0",
		title: "First release",
	});
	assert.match(run("flow", "release", file), /publish\.yml/);
	git("remote", "set-url", "origin", "https://github.com/acme/other");
	assert.equal(invoke("flow", "release", file).status, 1);
});
