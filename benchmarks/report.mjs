import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { assertPublishable } from "../runtime/publication.ts";
import { readSourceRevision } from "../scripts/build-app.mjs";
import { bundleFiles } from "../scripts/bundle-files.mjs";
import { benchmarkModel } from "./model.mjs";
import { runBenchmark } from "./run.mjs";
import { workflowChecks } from "./workflows.mjs";

const [option, ...extra] = process.argv.slice(2);
assert(
	!extra.length && [undefined, "--quick", "--release"].includes(option),
	"Usage: bun benchmarks/report.mjs [--quick|--release]",
);
const release = option === "--release";
const quick = option === "--quick";
const { version } = JSON.parse(await readFile("package.json", "utf8"));
assert.match(version, /^\d+\.\d+\.\d+$/);
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
	encoding: "utf8",
}).trim();
const source = readSourceRevision();
const checkout = { dirty: !source, revision, version };
const report = {
	...(release && process.env.GITHUB_RUN_ID
		? { releaseRunId: process.env.GITHUB_RUN_ID }
		: {}),
	checkout,
	checks: {
		agentComparison: "separate",
		assistance: "skipped",
		concurrency: "skipped",
		package: "pending",
		skillGraders: "skipped",
		timings: "skipped",
		workflows: "skipped",
	},
	mode: release ? "release" : quick ? "quick" : "full",
	reportVersion: 1,
	runId: randomUUID(),
	sourceRevision: source,
	startedAt: new Date().toISOString(),
};

async function verifyBundle() {
	const build = JSON.parse(await readFile("dist/plugin/build.json", "utf8"));
	if (release) assert.equal(process.env.RELEASE_SHA, revision);
	if (release || process.env.GITHUB_ACTIONS === "true") assert(source);
	if (source) assert.deepEqual(build.sourceRevision, source);
	assert.equal(build.version, version);
	assert.equal(build.hooks, false);
	const { "build.json": digest, ...files } = await bundleFiles("dist/plugin");
	assert.deepEqual(files, build.files);
	return digest;
}

async function check(name, run) {
	try {
		await run();
		report.checks[name] = "pass";
	} catch (error) {
		report.checks[name] = "fail";
		if (name === "workflows") report.workflows = error.results;
	}
}

await check("package", async () => {
	report.bundleDigest = await verifyBundle();
});
if (report.checks.package === "pass") {
	await check("skillGraders", () => {
		report.skillGraders = JSON.parse(
			execFileSync(
				"python3",
				["-E", "-B", "benchmarks/skill_evals.py", "check"],
				{
					encoding: "utf8",
					timeout: 30_000,
				},
			),
		);
	});
	await check("timings", () => {
		process.env.UMPIRE_BENCHMARK_REPEAT = quick ? "1" : "20";
		delete process.env.UMPIRE_BENCHMARK_BASELINE;
		const timings = runBenchmark();
		assert.deepEqual(timings.checkout, checkout);
		Object.assign(report, timings);
	});
	await check("assistance", () => {
		report.assistance = benchmarkModel();
		assert.equal(report.assistance.passed, true);
	});
	await check("workflows", async () => {
		report.workflows = await workflowChecks();
	});
	if (!quick)
		await check("concurrency", () => {
			report.concurrency = JSON.parse(
				execFileSync(
					"python3",
					["-E", "-B", "scripts/verify-concurrent-delivery.py"],
					{
						encoding: "utf8",
						env: { ...process.env, GIT_ALLOW_PROTOCOL: "file" },
						stdio: "pipe",
						timeout: 600_000,
					},
				),
			);
			assert.equal(report.concurrency.actual, "concurrent delivery verified");
		});
	await check("package", async () => {
		assert.deepEqual(readSourceRevision(), source);
		assert.equal(await verifyBundle(), report.bundleDigest);
	});
}
report.passed = !Object.values(report.checks).includes("fail");
report.finishedAt = new Date().toISOString();
assertPublishable(report);
const file = release
	? `dist/umpire-benchmarks-${version}.json`
	: `dist/benchmarks/umpire-benchmarks-${version}-${report.runId}.json`;
await mkdir("dist/benchmarks", { recursive: true });
await writeFile(file, `${JSON.stringify(report, null, 2)}\n`, { flag: "wx" });
const summary = [
	`## Umpire ${version} · ${report.mode} benchmarks`,
	`Revision \`${revision}\``,
	"",
	...Object.entries(report.checks).map(
		([name, status]) => `- ${name} — ${status}`,
	),
	"",
];
if (report.skillGraders) {
	const { documents, cases, decisions } = report.skillGraders;
	summary.push(
		`Offline grader checks covered ${decisions} decisions in ${cases} cases across ${documents} documents. No model sessions ran for this check.`,
		"",
	);
}
if (report.assistance) {
	const { rules, challenge } = report.assistance;
	summary.push(
		`Intake rules matched ${rules.matched}/${rules.total} required and ${challenge.rules.matched}/${challenge.rules.total} challenge cases.`,
		"",
	);
}
if (report.results && !quick) {
	if (report.timingSource === "github-actions")
		summary.push(
			"Hosted timings are diagnostic only. Use paired local trials for performance decisions.",
			"",
		);
	summary.push("| Fixture | Median ms | p95 ms |", "| --- | ---: | ---: |");
	for (const [name, result] of Object.entries(report.results))
		summary.push(
			`| ${name} | ${result.medianMs.toFixed(1)} | ${result.p95Ms.toFixed(1)} |`,
		);
}
console.log(summary.join("\n"), "\nSaved", file);
if (process.env.GITHUB_STEP_SUMMARY)
	await appendFile(process.env.GITHUB_STEP_SUMMARY, `${summary.join("\n")}\n`);
if (!report.passed) process.exitCode = 1;
