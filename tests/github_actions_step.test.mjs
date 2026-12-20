import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("a packaged project recipe reuses only the selected successful Actions step", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-actions-recipe-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const git = (...args) =>
		execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
	const packaged = new URL("../dist/plugin/", import.meta.url);
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	await mkdir(join(root, ".umpire"));
	await mkdir(join(root, "bin"));
	await writeFile(join(root, ".github/workflows/verify.yml"), "name: verify\n");
	git("init", "-q", "-b", "trunk");
	git("remote", "add", "origin", "https://github.com/example/shop.git");
	git("add", ".github/workflows/verify.yml");
	git(
		"-c",
		"user.name=Test",
		"-c",
		"user.email=test@example.org",
		"commit",
		"-qm",
		"fixture",
	);
	const head = git("rev-parse", "HEAD");
	const options = {
		branch: "trunk",
		job: "Checkout",
		repository: "example/shop",
		step: "Purchase",
		workflow: "verify.yml",
		workflowBlob: git("rev-parse", "HEAD:.github/workflows/verify.yml"),
	};
	for (const file of ["github-actions-step.mjs", "github-actions-artifact.mjs"])
		await copyFile(
			new URL(`skills/umpire/assets/${file}`, packaged),
			join(root, file),
		);
	const driver = `import {githubActionsStep} from "./github-actions-step.mjs";
console.log(JSON.stringify(await githubActionsStep(${JSON.stringify(options)})));`;
	await writeFile(
		join(root, ".umpire/project.md"),
		'\n```umpire-recipes\n[{"id":"actions","driver":"driver.mjs"}]\n```\n',
	);
	const repo = { full_name: options.repository };
	const passed = { conclusion: "success", status: "completed" };
	const run = {
		...passed,
		event: "push",
		head_branch: "trunk",
		head_repository: repo,
		head_sha: head,
		id: 17,
		path: ".github/workflows/verify.yml",
		repository: repo,
		run_attempt: 1,
	};
	const step = { ...passed, name: options.step };
	const job = {
		...passed,
		head_sha: head,
		id: 21,
		name: options.job,
		run_attempt: 1,
		run_id: 17,
		steps: [step],
	};
	const fixture = join(root, "provider.json");
	await writeFile(
		join(root, "bin/gh"),
		`#!/usr/bin/env node
const fs=require("node:fs");
const args=process.argv.slice(2);
const file=process.env.ACTIONS_FIXTURE;
const queue=JSON.parse(fs.readFileSync(file));
const entry=queue.shift();
if (!entry || JSON.stringify(args)!==JSON.stringify(["api","--hostname","github.com",entry.path])) process.exit(2);
fs.writeFileSync(file,JSON.stringify(queue));
console.log(JSON.stringify(entry.response));
`,
		{ mode: 0o700 },
	);
	const jobsPath =
		"repos/example/shop/actions/runs/17/attempts/1/jobs?per_page=100";
	const expected = "Checkout / Purchase passed";
	async function probe(change = () => {}, reuse) {
		const branch = reuse ? "main" : options.branch;
		const runPath = `repos/example/shop/actions/workflows/verify.yml/runs?branch=${branch}&event=push&head_sha=${head}&per_page=1`;
		const runs = {
			total_count: 1,
			workflow_runs: [structuredClone({ ...run, head_branch: branch })],
		};
		const jobs = { jobs: [structuredClone(job)], total_count: 1 };
		const final = structuredClone(runs);
		change(runs, jobs, final);
		const queue = [
			{ path: runPath, response: runs },
			{ path: jobsPath, response: jobs },
		];
		if (reuse)
			queue.push({
				path: "repos/example/shop/actions/runs/17/artifacts?name=pages&per_page=2",
				response: reuse.listing,
			});
		await writeFile(join(root, "driver.mjs"), reuse?.driver ?? driver);
		await writeFile(
			fixture,
			JSON.stringify([...queue, { path: runPath, response: final }]),
		);
		const result = spawnSync(
			"bun",
			[
				fileURLToPath(new URL("runtime/cli.js", packaged)),
				"probe-recipe",
				"--root",
				root,
				"--recipe",
				"actions",
				"--expect",
				reuse?.expected ?? expected,
				"--environment",
				"github-actions",
			],
			{
				cwd: root,
				encoding: "utf8",
				env: {
					...process.env,
					ACTIONS_FIXTURE: fixture,
					PATH: `${join(root, "bin")}:${process.env.PATH}`,
				},
			},
		);
		return { report: JSON.parse(result.stdout), status: result.status };
	}
	const positive = await probe();
	assert.equal(positive.status, 0);
	assert.deepEqual(positive.report.outcome, {
		actual: expected,
		artifact: "https://github.com/example/shop/actions/runs/17/job/21",
		environment: "github-actions",
		kind: "observed",
	});
	const failures = {
		"ambiguous job": (_, j) => {
			j.jobs.push(j.jobs[0]);
			j.total_count = 2;
		},
		"ambiguous step": (_, j) => {
			j.jobs[0].steps.push(step);
		},
		"changed during read": (_, __, f) => {
			f.workflow_runs[0].run_attempt = 2;
		},
		"failed run": (r) => {
			r.workflow_runs[0].conclusion = "failure";
		},
		"missing job page": (_, j) => {
			j.total_count = 2;
		},
		"missing run": (r) => {
			r.workflow_runs = [];
			r.total_count = 0;
		},
		"missing step": (_, j) => {
			j.jobs[0].steps = [];
		},
		rerun: (r) => {
			r.workflow_runs[0].run_attempt = 2;
		},
		"skipped step": (_, j) => {
			j.jobs[0].steps[0].conclusion = "skipped";
		},
		"wrong job attempt": (_, j) => {
			j.jobs[0].run_attempt = 2;
		},
		"wrong revision": (r) => {
			r.workflow_runs[0].head_sha = "0".repeat(40);
		},
		"wrong source": (r) => {
			r.workflow_runs[0].head_repository = { full_name: "elsewhere/shop" };
		},
		"wrong workflow": (r) => {
			r.workflow_runs[0].path = ".github/workflows/other.yml";
		},
	};
	for (const [label, change] of Object.entries(failures)) {
		const failure = await probe(change);
		assert.equal(failure.status, 1, label);
		assert.equal(failure.report.pass, false, label);
	}
	git("remote", "set-url", "origin", "https://github.com/other/shop");
	assert.equal((await probe()).status, 1);
	git("remote", "set-url", "origin", "https://github.com/example/shop");
	await t.test(
		"artifact reuse binds the manual approval, run and archive bytes",
		async () => {
			const archive = "bytes";
			const digest = `sha256:${createHash("sha256").update(archive).digest("hex")}`;
			const policy = {
				...options,
				allowReuse: true,
				approver: "publisher",
				artifact: "pages",
				branch: "main",
			};
			const approval = {
				approver: policy.approver,
				artifactId: 31,
				decision: "approved",
				digest,
				head,
				repository: policy.repository,
				runId: run.id,
			};
			const item = {
				digest,
				expired: false,
				id: 31,
				name: "pages",
				size_in_bytes: archive.length,
				workflow_run: { head_branch: "main", head_sha: head, id: run.id },
			};
			function verify(change = {}) {
				return probe(undefined, {
					driver: `import {githubActionsArtifact} from "./github-actions-artifact.mjs";
const {policy,approval,archive} = ${JSON.stringify({ approval, archive, policy, ...change })};
console.log(JSON.stringify(await githubActionsArtifact(policy,approval,Buffer.from(archive))));`,
					expected: `verified ${digest}`,
					listing: { artifacts: [item], total_count: 1, ...change.listing },
				});
			}
			const valid = await verify();
			assert.equal(valid.status, 0);
			assert.equal(
				valid.report.outcome.artifact,
				"https://github.com/example/shop/actions/runs/17/artifacts/31",
			);
			for (const change of [
				{ policy: { ...policy, allowReuse: false } },
				{ approval: { ...approval, decision: "pending" } },
				{ approval: { ...approval, approver: "other" } },
				{ approval: { ...approval, head: "a".repeat(40) } },
				{ approval: { ...approval, artifactId: 32 } },
				{ approval: { ...approval, digest: `sha256:${"0".repeat(64)}` } },
				{ listing: { artifacts: [{ ...item, expired: true }] } },
				{
					listing: {
						artifacts: [
							{ ...item, workflow_run: { ...item.workflow_run, id: 18 } },
						],
					},
				},
				{ listing: { total_count: 2 } },
				{ archive: "other" },
			])
				assert.equal((await verify(change)).status, 1, JSON.stringify(change));
		},
	);
	await writeFile(
		join(root, ".github/workflows/verify.yml"),
		"name: changed\n",
	);
	git("add", ".github/workflows/verify.yml");
	git(
		"-c",
		"user.name=Test",
		"-c",
		"user.email=test@example.org",
		"commit",
		"-qm",
		"changed definition",
	);
	assert.equal((await probe()).status, 1);
});
