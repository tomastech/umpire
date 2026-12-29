import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { availableParallelism, cpus, release, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { z } from "zod";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = join(root, "dist/plugin/runtime/cli.js");
const suiteVersion = 2;
const fixtureEnv = Object.fromEntries(
	Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
);
Object.assign(fixtureEnv, {
	GIT_ALLOW_PROTOCOL: "file",
	GIT_CONFIG_GLOBAL: "/dev/null",
	GIT_CONFIG_NOSYSTEM: "1",
	GIT_OPTIONAL_LOCKS: "0",
});

function command(file, args, cwd = root, env = fixtureEnv) {
	return execFileSync(file, args, {
		cwd,
		encoding: "utf8",
		env,
		stdio: ["ignore", "pipe", "pipe"],
		timeout: 60_000,
	}).trim();
}

function pythonCase(...tests) {
	return () =>
		command(
			"python3",
			["-E", "-B", "-m", "unittest", ...tests],
			join(root, "tests"),
			fixtureEnv,
		);
}

function localIntake() {
	const temp = realpathSync(tmpdir());
	const directory = mkdtempSync(join(temp, "umpire-benchmark-"));
	try {
		command("git", ["init", "--quiet", "--template="], directory);
		const env = {
			...fixtureEnv,
			GIT_COMMITTER_EMAIL: "benchmark@example.invalid",
			GIT_COMMITTER_NAME: "Umpire Benchmark",
			UMPIRE_TRACKING_HOME: join(directory, "state"),
		};
		const track = (...args) =>
			JSON.parse(
				command(
					process.execPath,
					["--no-env-file", cli, "track", ...args, "--root", directory],
					directory,
					env,
				),
			);
		const title = "Benchmark fixture task";
		const created = track(
			"create",
			"issue",
			"--title",
			title,
			"--local-only",
			"--session",
			"codex:benchmark-fixture",
		);
		const items = track("list");
		assert.equal(items.length, 1);
		assert.equal(items[0].id, created.id);
		assert.equal(items[0].title, title);
		assert.equal(items[0].kind, "issue");
		assert.equal(items[0].state, "open");
		assert.equal(items[0].planning.owner, env.GIT_COMMITTER_NAME);
		assert.deepEqual(items[0].bindings, []);
	} finally {
		rmSync(directory, { force: true, recursive: true });
	}
}

const scenarios = {
	"delivery-contended-claim": pythonCase(
		"test_claim.ClaimsTest.test_batch_cas_allocates_one_owner_and_never_partial_claims",
	),
	"delivery-proof": pythonCase(
		"test_delivery_proof.DeliveryProofTest.test_code_only_squash_delivery_proves_accepted_tree",
		"test_delivery_proof.DeliveryProofTest.test_changed_merged_tree_is_rejected",
	),
	"intake-local-task": localIntake,
	"intake-named-issue": pythonCase(
		"test_gh_snapshot.SnapshotsTest.test_named_issue_reads_exact_membership_and_fails_closed",
	),
};

const environmentSchema = z.strictObject({
	arch: z.string(),
	bun: z.string(),
	cpu: z.string(),
	git: z.string(),
	parallelism: z.number().int().positive(),
	platform: z.string(),
	python: z.string(),
	systemRelease: z.string(),
});
const reportSchema = z.object({
	checkout: z.object({
		dirty: z.boolean(),
		revision: z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/),
		version: z.string().regex(/^\d+\.\d+\.\d+$/),
	}),
	environment: environmentSchema,
	passed: z.literal(true).optional(),
	repeat: z.number().int().min(1).max(100),
	results: z.record(
		z.enum(Object.keys(scenarios)),
		z.object({
			samplesMs: z.array(z.number().positive()).min(1).max(100),
		}),
	),
	runId: z.uuid(),
	startedAt: z.iso.datetime(),
	suiteVersion: z.literal(suiteVersion),
	timingSource: z.enum(["local", "github-actions"]).optional(),
});

function summarize(samples) {
	const ordered = samples.toSorted((a, b) => a - b);
	const middle = Math.floor(ordered.length / 2);
	const totalMs = samples.reduce((sum, duration) => sum + duration, 0);
	return {
		medianMs:
			(ordered[middle] + ordered[Math.floor((ordered.length - 1) / 2)]) / 2,
		p95Ms:
			ordered.length >= 20
				? ordered[Math.ceil(ordered.length * 0.95) - 1]
				: null,
		trialsPerSecond: (1000 * samples.length) / totalMs,
	};
}

function readBaseline(path) {
	const baseline = reportSchema.parse(JSON.parse(readFileSync(path, "utf8")));
	assert.ok(
		Object.values(baseline.results).every(
			({ samplesMs }) => samplesMs.length === baseline.repeat,
		),
		"Baseline sample counts do not match its repeat count.",
	);
	return baseline;
}

function measure(run, name, repeat) {
	const samplesMs = [];
	for (let trial = 1; trial <= repeat; trial++) {
		const start = performance.now();
		try {
			run();
		} catch (error) {
			const details = error.stderr?.trim() || error.message;
			throw new Error(`${name} failed on trial ${trial}: ${details}`);
		}
		samplesMs.push(performance.now() - start);
	}
	return { ...summarize(samplesMs), samplesMs };
}

export function compareTimings(
	{ checkout, environment, repeat, results, timingSource },
	baseline,
) {
	const environmentMatches = Object.keys(environment).every(
		(key) => environment[key] === baseline.environment[key],
	);
	const reasons = [];
	if (timingSource !== "local" || baseline.timingSource !== "local")
		reasons.push("hosted or unidentified measurements");
	if (!environmentMatches) reasons.push("environment mismatch");
	if (repeat !== baseline.repeat) reasons.push("trial count mismatch");
	if (checkout.dirty || baseline.checkout.dirty) reasons.push("dirty checkout");
	const deltaPercent = reasons.length
		? null
		: Object.fromEntries(
				Object.entries(results).map(([name, current]) => {
					const previous = summarize(baseline.results[name].samplesMs);
					const delta = (key) => 100 * (current[key] / previous[key] - 1);
					return [
						name,
						{
							medianMs: delta("medianMs"),
							p95Ms: repeat >= 20 ? delta("p95Ms") : null,
							trialsPerSecond: delta("trialsPerSecond"),
						},
					];
				}),
			);
	return {
		checkout: baseline.checkout,
		deltaPercent,
		environmentMatches,
		reasons,
		repeat: baseline.repeat,
		runId: baseline.runId,
	};
}

export function runBenchmark() {
	const { UMPIRE_BENCHMARK_BASELINE, UMPIRE_BENCHMARK_REPEAT = "10" } =
		process.env;
	assert.match(
		UMPIRE_BENCHMARK_REPEAT,
		/^(?:[1-9][0-9]?|100)$/,
		"Set UMPIRE_BENCHMARK_REPEAT to an integer from 1 through 100.",
	);
	const repeat = Number(UMPIRE_BENCHMARK_REPEAT);
	const baseline =
		UMPIRE_BENCHMARK_BASELINE === undefined
			? undefined
			: readBaseline(UMPIRE_BENCHMARK_BASELINE);
	const startedAt = new Date().toISOString();
	const checkout = {
		dirty:
			command("git", ["status", "--porcelain", "--untracked-files=normal"]) !==
			"",
		revision: command("git", ["rev-parse", "HEAD"]),
		version: JSON.parse(readFileSync(join(root, "package.json"), "utf8"))
			.version,
	};
	const environment = {
		arch: process.arch,
		bun: process.versions.bun,
		cpu: cpus()[0]?.model ?? "unknown",
		git: command("git", ["--version"]),
		parallelism: availableParallelism(),
		platform: process.platform,
		python: command("python3", ["-E", "--version"]),
		systemRelease: release(),
	};
	const results = Object.fromEntries(
		Object.entries(scenarios).map(([name, run]) => [
			name,
			measure(run, name, repeat),
		]),
	);
	const report = {
		checkout,
		environment,
		repeat,
		results,
		runId: randomUUID(),
		startedAt,
		suiteVersion,
		timingSource:
			process.env.GITHUB_ACTIONS === "true" ? "github-actions" : "local",
	};
	if (baseline) report.comparison = compareTimings(report, baseline);
	return report;
}

function main() {
	const report = runBenchmark();
	const { checkout, comparison, repeat, results, runId, startedAt } = report;
	const directory = join(root, "dist/benchmarks");
	mkdirSync(directory, { recursive: true });
	const path = join(
		directory,
		`${checkout.version}-${startedAt.replaceAll(":", "-")}-${runId}.json`,
	);
	writeFileSync(path, `${JSON.stringify(report, null, 2)}\n`, { flag: "wx" });

	console.log(
		`Umpire ${checkout.version} at ${checkout.revision.slice(0, 12)} (${checkout.dirty ? "dirty" : "clean"})`,
	);
	console.table(
		Object.entries(results).map(([scenario, result]) => {
			const delta = comparison?.deltaPercent?.[scenario];
			return {
				"Median ms": result.medianMs.toFixed(2),
				"P95 ms": repeat >= 20 ? result.p95Ms.toFixed(2) : "n < 20",
				scenario,
				"Trials/s": result.trialsPerSecond.toFixed(2),
				...(delta && {
					"Median Δ%": delta.medianMs.toFixed(1),
					"P95 Δ%": delta.p95Ms?.toFixed(1) ?? "n < 20",
					"Trials/s Δ%": delta.trialsPerSecond.toFixed(1),
				}),
			};
		}),
	);
	if (comparison) {
		console.log(
			`Baseline ${comparison.checkout.version} at ${comparison.checkout.revision.slice(0, 12)} (${comparison.checkout.dirty ? "dirty" : "clean"}, ${comparison.repeat} trials)`,
		);
		if (comparison.reasons.length)
			console.log(`Deltas withheld due to ${comparison.reasons.join(", ")}.`);
	}
	console.log(`Saved ${path}`);
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	try {
		main();
	} catch (error) {
		console.error(error.message);
		process.exitCode = 1;
	}
}
