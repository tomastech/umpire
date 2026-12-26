import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("aggregate reports bind the clean release to its package and preserve failed observations", (t) => {
	const root = mkdtempSync(join(tmpdir(), "umpire-report-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	const path = (name) => join(root, name);
	const put = (name, value) => writeFileSync(path(name), value);
	const read = (name) => JSON.parse(readFileSync(path(name), "utf8"));
	const env = {
		GIT_ALLOW_PROTOCOL: "file",
		GIT_CONFIG_NOSYSTEM: "1",
		HOME: path("dist"),
		PATH: process.env.PATH,
	};
	const git = (...args) =>
		execFileSync("git", args, { cwd: root, encoding: "utf8", env }).trim();
	for (const dir of ["scripts", "runtime", "benchmarks", "dist/plugin"])
		mkdirSync(path(dir), { recursive: true });
	for (const name of [
		"benchmarks/report.mjs",
		"scripts/build-app.mjs",
		"scripts/bundle-files.mjs",
		"runtime/publication.ts",
	])
		copyFileSync(new URL(`../${name}`, import.meta.url), path(name));
	symlinkSync(
		new URL("../node_modules", import.meta.url),
		path("node_modules"),
		"junction",
	);
	put(".gitignore", "dist/\nnode_modules\n");
	put("package.json", '{"version":"1.0.1"}');
	put(
		"benchmarks/run.mjs",
		`export function runBenchmark(){
  return {checkout:{dirty:false,version:"1.0.1",revision:process.env.HEAD_FIXTURE},
          repeat:Number(process.env.UMPIRE_BENCHMARK_REPEAT),
          results:{test:{medianMs:2,p95Ms:3,samplesMs:[2,3]}}};
 }`,
	);
	put(
		"benchmarks/model.mjs",
		"export const benchmarkModel = () => { const rules = {matched:1,total:1}; return {passed:true,rules,challenge:{rules}}; };",
	);
	put(
		"benchmarks/workflows.mjs",
		`export function workflowChecks(){
   if(process.env.FAIL) throw Object.assign(new Error("private diagnostic"),{results:{verification:{passed:false}}});
   return {verification:{passed:true}};
 }`,
	);
	put(
		"benchmarks/skill_evals.py",
		`import sys
assert sys.argv[1:] == ["check"]
print('{"documents":3,"cases":4,"decisions":8}')`,
	);
	put(
		"scripts/verify-concurrent-delivery.py",
		`print('{"actual":"concurrent delivery verified"}')`,
	);
	git("init", "-q", "--template=");
	git("add", ".");
	git(
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.invalid",
		"commit",
		"-qm",
		"Fixture",
	);
	const head = git("rev-parse", "HEAD");
	const version = "1.0.1";
	const digest = (value) => createHash("sha256").update(value).digest("hex");
	const manifest = JSON.stringify({
		files: { "plugin.json": digest("fixture") },
		hooks: false,
		sourceRevision: { head, tree: git("rev-parse", "HEAD^{tree}") },
		version,
	});
	put("dist/plugin/build.json", manifest);
	put("dist/plugin/plugin.json", "fixture");
	const run = (option, extra = {}) =>
		spawnSync("bun", ["--no-env-file", "benchmarks/report.mjs", option], {
			cwd: root,
			encoding: "utf8",
			env: { ...env, HEAD_FIXTURE: head, RELEASE_SHA: head, ...extra },
			timeout: 10000,
		});
	const quick = run("--quick", { FAIL: "yes" });
	assert.equal(quick.status, 1, quick.stderr);
	const dir = "dist/benchmarks";
	const [file] = readdirSync(path(dir));
	const partial = read(join(dir, file));
	assert.equal(partial.passed, false);
	assert.equal(partial.repeat, 1);
	assert.equal(partial.checks.timings, "pass");
	assert.equal(partial.checks.skillGraders, "pass");
	assert.equal(partial.skillGraders.decisions, 8);
	assert.equal(partial.checks.concurrency, "skipped");
	assert.equal(partial.checks.workflows, "fail");
	assert.equal(partial.workflows.verification.passed, false);
	assert.doesNotMatch(
		JSON.stringify(partial) + quick.stdout + quick.stderr,
		/private diagnostic/,
	);
	const name = "dist/umpire-benchmarks-1.0.1.json";
	const release = run("--release");
	assert.equal(release.status, 0, release.stderr);
	const result = read(name);
	assert.equal(result.passed, true);
	assert.equal(result.repeat, 20);
	assert.equal(result.checks.concurrency, "pass");
	assert.equal(result.checkout.revision, head);
	assert.equal(result.bundleDigest, digest(manifest));
	assert.equal(result.sourceRevision.tree, git("rev-parse", "HEAD^{tree}"));
	assert.match(release.stdout, /1\/1 challenge cases/);
	for (const mismatch of [{ RELEASE_SHA: "0".repeat(40) }, {}]) {
		rmSync(path(name));
		if (!mismatch.RELEASE_SHA) put("dist/plugin/plugin.json", "changed");
		const failure = run("--release", mismatch);
		assert.equal(failure.status, 1, failure.stderr);
		assert.equal(read(name).checks.package, "fail");
		assert.equal(read(name).checks.timings, "skipped");
	}
});
