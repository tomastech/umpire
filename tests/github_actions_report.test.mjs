import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("packaged report recipes bind native assertions, shards, viewport and owner decision", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "umpire-report-"));
	t.after(() => rm(dir, { force: true, recursive: true }));
	const run = (cmd, ...args) =>
		execFileSync(cmd, args, { cwd: dir, encoding: "utf8" }).trim();
	const put = (file, value) =>
		writeFile(
			join(dir, file),
			typeof value === "string" ? value : JSON.stringify(value),
		);
	const packaged = new URL("../dist/plugin/", import.meta.url);
	for (const folder of [
		".umpire",
		".github/workflows",
		"bin",
		"files",
		"files/images",
	])
		await mkdir(join(dir, folder), { recursive: true });
	for (const file of ["github-actions-step.mjs", "github-actions-report.mjs"])
		await cp(
			new URL(`skills/umpire/assets/${file}`, packaged),
			join(dir, file),
		);
	await put(".github/workflows/ci.yml", "name: browser\n");
	// Real PNGs in a provider ZIP exercise the packaged adapter's byte, baseline and size checks.
	run(
		"python3",
		"-c",
		`import struct,zlib,pathlib
def png(rgb):
 def chunk(k,v):return struct.pack(">I",len(v))+k+v+struct.pack(">I",zlib.crc32(k+v))
 return b"\\x89PNG\\r\\n\\x1a\\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",320,640,8,2,0,0,0))+chunk(b"IDAT",zlib.compress((b"\\0"+bytes(rgb)*320)*640))+chunk(b"IEND",b"")
for name,rgb in [("baseline",(255,255,255)),("actual",(0,255,0)),("diff",(255,0,0))]:pathlib.Path("files/images/"+name+".png").write_bytes(png(rgb))`,
	);
	await cp(join(dir, "files/images/baseline.png"), join(dir, "baseline.png"));
	run("git", "init", "-qb", "main", "--object-format=sha256");
	run("git", "remote", "add", "origin", "https://github.com/example/shop");
	run("git", "add", "baseline.png", ".github");
	run(
		"git",
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.test",
		"commit",
		"-qm",
		"baseline",
	);
	const head = run("git", "rev-parse", "HEAD"),
		blob = run("git", "rev-parse", "HEAD:baseline.png");
	const options = {
		artifact: "reports",
		branch: "main",
		job: "Report",
		project: "mobile",
		reports: ["one.json", "two.json"],
		repository: "example/shop",
		step: "Upload",
		testIds: ["purchase"],
		workflow: "ci.yml",
		workflowBlob: run("git", "rev-parse", "HEAD:.github/workflows/ci.yml"),
	};
	const success = { conclusion: "success", status: "completed" };
	const repo = { full_name: options.repository };
	const providerRun = {
		...success,
		event: "push",
		head_branch: "main",
		head_repository: repo,
		head_sha: head,
		id: 11,
		path: ".github/workflows/ci.yml",
		repository: repo,
		run_attempt: 1,
	};
	const job = {
		...success,
		head_sha: head,
		id: 30,
		name: "Report",
		run_attempt: 1,
		run_id: 11,
		steps: [{ ...success, name: "Upload" }],
	};
	const hash = (b) => createHash("sha256").update(b).digest("hex");
	const review = {
		commit_id: head,
		id: 83,
		state: "APPROVED",
		user: { login: "designer", type: "User" },
	};
	const ref = (attachment, member) => ({
		attachment,
		member: `images/${member}.png`,
	});
	const visual = {
		actual: ref("view-actual.png", "actual"),
		baseline: {
			blob,
			expected: ref("view-expected.png", "baseline"),
			path: "baseline.png",
		},
		diff: ref("view-diff.png", "diff"),
		height: 640,
		testId: "purchase",
		width: 320,
	};
	const pngAttachments = [
		visual.actual,
		visual.baseline.expected,
		visual.diff,
	].map((x) => ({
		contentType: "image/png",
		name: x.attachment,
		path: `/ci/results/${x.member}`,
	}));
	const measured = (width) => ({
		body: Buffer.from(
			JSON.stringify({ deviceScaleFactor: 1, height: 640, width }),
		).toString("base64"),
		contentType: "application/json",
		name: "umpire-viewport",
	});
	function report(current, id) {
		return {
			config: {
				metadata: { gitCommit: { hash: head } },
				projects: [{ id: "mobile" }],
				shard: { current, total: 2 },
			},
			errors: [],
			suites: [
				{
					specs: [
						{
							id,
							tests: [
								{
									expectedStatus: "passed",
									projectId: "mobile",
									results: [
										{
											attachments: [...pngAttachments, measured(320)],
											retry: 0,
											status: "passed",
										},
									],
									status: "expected",
								},
							],
						},
					],
				},
			],
		};
	}
	await put(
		".umpire/project.md",
		'\n```umpire-recipes\n[{"id":"report","driver":"driver.mjs"}]\n```\n',
	);
	await put(
		"driver.mjs",
		`import {readFileSync} from "node:fs";import {githubActionsReport} from "./github-actions-report.mjs";console.log(JSON.stringify(await githubActionsReport(JSON.parse(readFileSync("options.json")))));`,
	);
	await put(
		"bin/gh",
		`#!/usr/bin/env node
const fs=require("node:fs"),p=process.argv[5],r=JSON.parse(fs.readFileSync("provider.json"));
if(process.argv.length!==6||process.argv.slice(2,5).join(" ")!=="api --hostname github.com"||!Object.hasOwn(r,p))process.exit(1);
if(r[p]==="archive")process.stdout.write(fs.readFileSync("report.zip"));else console.log(JSON.stringify(r[p]));`,
	);
	run("chmod", "+x", "bin/gh");
	const originalActual = await readFile(join(dir, "files/images/actual.png"));
	const originalExpected = await readFile(join(dir, "baseline.png"));
	review.body = `Approve visual purchase at ${head} 320x640 baseline ${blob} actual ${hash(originalActual)} diff ${hash(await readFile(join(dir, "files/images/diff.png")))}`;
	async function probe({
		select = options,
		expect = "passed purchase",
		change = () => {},
		reviews = [review],
		failed = false,
		badDigest = false,
	} = {}) {
		const reports = [report(1, "purchase"), report(2, "stories")];
		change(reports);
		await put("files/one.json", reports[0]);
		await put("files/two.json", reports[1]);
		run(
			"python3",
			"-c",
			'import zipfile,pathlib\nwith zipfile.ZipFile("report.zip","w") as z:\n for p in pathlib.Path("files").rglob("*"):\n  if p.is_file():z.write(p,p.relative_to("files"))',
		);
		const archive = await readFile(join(dir, "report.zip"));
		const item = {
			digest: `sha256:${badDigest ? "0".repeat(64) : hash(archive)}`,
			expired: false,
			id: 22,
			name: "reports",
			size_in_bytes: archive.length,
			workflow_run: { head_sha: head, id: 11 },
		};
		const prefix = "repos/example/shop/";
		await put("provider.json", {
			[`${prefix}actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=${head}&per_page=1`]:
				{
					total_count: 1,
					workflow_runs: [
						{ ...providerRun, conclusion: failed ? "failure" : "success" },
					],
				},
			[`${prefix}actions/runs/11/attempts/1/jobs?per_page=100`]: {
				jobs: [job],
				total_count: 1,
			},
			[`${prefix}actions/runs/11/artifacts?name=reports&per_page=2`]: {
				artifacts: [item],
				total_count: 1,
			},
			[`${prefix}actions/artifacts/22/zip`]: "archive",
			[`${prefix}pulls/9/reviews?per_page=100`]: reviews,
		});
		await put("options.json", select);
		const result = spawnSync(
			"bun",
			[
				fileURLToPath(new URL("runtime/cli.js", packaged)),
				"probe-recipe",
				"--root",
				dir,
				"--recipe",
				"report",
				"--expect",
				expect,
				"--environment",
				"mobile",
			],
			{
				cwd: dir,
				encoding: "utf8",
				env: {
					...process.env,
					PATH: `${join(dir, "bin")}:${process.env.PATH}`,
				},
			},
		);
		assert.ok(result.stdout, result.stderr);
		return JSON.parse(result.stdout);
	}
	assert.equal((await probe()).pass, true);
	assert.equal(
		(
			await probe({
				expect: "passed stories",
				select: { ...options, testIds: ["stories"] },
			})
		).pass,
		true,
	);
	const first = (report) => report[0].suites[0].specs[0].tests[0];
	for (const change of [
		(r) => {
			r[0].suites[0].specs[0].id = "same-count-other-test";
		},
		(r) => {
			r[1].config.shard.current = 1;
		},
		(r) => {
			first(r).status = "skipped";
		},
		(r) => {
			first(r).results[0].retry = 1;
		},
		(r) => {
			r[0].config.metadata.gitCommit.hash = "f".repeat(40);
		},
		(r) => {
			r[0].errors = ["global error"];
		},
		(r) => {
			first(r).projectId = "desktop";
		},
	])
		assert.equal((await probe({ change })).pass, false);
	assert.equal(
		(await probe({ select: { ...options, reports: ["one.json"] } })).pass,
		false,
	);
	assert.equal((await probe({ badDigest: true })).pass, false);
	const visualProbe = (v, expect, overrides = {}) =>
		probe({ expect, select: { ...options, visual: v }, ...overrides });
	assert.equal(
		(await visualProbe({ ...visual, baseline: undefined }, "visual captured"))
			.pass,
		true,
	);
	assert.equal(
		(await visualProbe(visual, "visual changed")).outcome.ci.visual
			.baselineBlob,
		blob,
	);
	const approval = { ...visual, approval: { owner: "designer", pr: 9 } };
	assert.equal(
		(await visualProbe(approval, "visual owner-approved")).outcome.ci.visual
			.owner,
		"designer",
	);
	assert.equal(
		(
			await visualProbe(approval, "visual owner-approved", {
				reviews: [review, { ...review, state: "CHANGES_REQUESTED" }],
			})
		).pass,
		false,
	);
	const failedTest = (r) => {
		first(r).status = "unexpected";
		first(r).results[0].status = "failed";
	};
	assert.equal(
		(
			await visualProbe(approval, "visual owner-approved", {
				change: failedTest,
				failed: true,
			})
		).pass,
		false,
	);
	await writeFile(join(dir, "files/images/baseline.png"), originalActual);
	assert.equal((await visualProbe(visual, "visual changed")).pass, false);
	await writeFile(join(dir, "files/images/baseline.png"), originalExpected);
	await writeFile(join(dir, "files/images/actual.png"), originalExpected);
	assert.equal(
		(await visualProbe(visual, "visual baseline-matched")).pass,
		true,
	);
	assert.equal(
		(
			await visualProbe(visual, "visual baseline-matched", {
				change: failedTest,
				failed: true,
			})
		).pass,
		false,
	);
	assert.equal(
		(
			await visualProbe(visual, "visual baseline-matched", {
				change: (r) => {
					first(r).results[0].attachments.splice(-1, 1, measured(1440));
				},
			})
		).pass,
		false,
	);
});
