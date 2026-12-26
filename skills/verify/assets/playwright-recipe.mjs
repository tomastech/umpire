import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, openSync } from "node:fs";
import {
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rename,
	stat,
	unlink,
	writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function suiteTests(suite) {
	return [
		...suite.specs.flatMap((spec) => spec.tests),
		...(suite.suites ?? []).flatMap(suiteTests),
	];
}

async function recordingIndex(tests, attempts, reportFile) {
	const root = await realpath(attempts);
	const recordings = [];
	const summaries = [];
	for (const test of tests) {
		for (const result of test.results) {
			const id = result.annotations?.find(
				(a) => a.type === "umpire-attempt",
			)?.description;
			if (!id) continue;
			if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(id))
				throw new Error("Invalid recording identity.");
			const file = join(attempts, id, "attempt.json");
			const info = await stat(file);
			if (
				(await realpath(file)) !== join(root, id, "attempt.json") ||
				!info.isFile() ||
				info.nlink !== 1 ||
				info.size > 16 * 1024 * 1024
			)
				throw new Error("Invalid recording path or size.");
			const attempt = JSON.parse(await readFile(file, "utf8"));
			if (attempt.attemptId !== id || attempt.retry !== result.retry)
				throw new Error("Recording does not match test attempt.");
			if (attempt.status !== result.status) {
				attempt.status = result.status;
				const temp = join(attempts, id, randomUUID());
				await writeFile(temp, JSON.stringify(attempt), {
					flag: "wx",
					mode: 0o600,
				});
				await rename(temp, file);
			}
			recordings.push({
				file,
				project: test.projectName,
				trace: result.attachments.find((a) => a.name === "trace")?.path,
			});
			summaries.push({
				attemptId: id,
				retry: result.retry,
				status: result.status,
			});
		}
	}
	await writeFile(reportFile, JSON.stringify({ attempts: summaries }), {
		flag: "wx",
		mode: 0o600,
	});
	return recordings;
}

export async function runPlaywrightRecipe({
	args,
	cwd = process.cwd(),
	outputDirectory = tmpdir(),
	env = {},
	record = false,
}) {
	const cli = createRequire(join(resolve(cwd), "package.json")).resolve(
		"@playwright/test/cli",
	);
	const parent =
		process.env.UMPIRE_VERIFICATION_OUTPUT_DIR ??
		process.env.UMPIRE_E2E_OUTPUT_DIR ??
		outputDirectory;
	await mkdir(parent, { recursive: true });
	const folder = await mkdtemp(join(resolve(parent), "umpire-playwright-"));
	const attempts = join(folder, "attempts");
	if (record) await mkdir(attempts, { mode: 0o700 });
	const reportFile = join(folder, "report.json");
	const nativeReport = record
		? join(attempts, "playwright.private.json")
		: reportFile;
	const log = openSync(join(folder, "runner.log"), "wx");
	console.error(`Playwright artifacts: ${folder}`);
	let run;
	try {
		run = spawnSync(
			process.execPath,
			[
				cli,
				"test",
				...args,
				...(record ? ["--trace", "on"] : []),
				"--forbid-only",
				"--update-snapshots=none",
				"--reporter=json",
				"--output",
				join(folder, "results"),
			],
			{
				cwd,
				env: {
					...process.env,
					...env,
					PLAYWRIGHT_JSON_OUTPUT_FILE: nativeReport,
					UMPIRE_E2E_ATTEMPTS: record ? attempts : "",
				},
				stdio: ["ignore", log, log],
			},
		);
	} finally {
		closeSync(log);
	}
	if (run.error) throw run.error;
	if (run.signal) throw new Error(`Playwright interrupted by ${run.signal}`);
	const report = JSON.parse(await readFile(nativeReport, "utf8"));
	if (record) await unlink(nativeReport);
	const tests = report.suites.flatMap(suiteTests);
	if (report.errors.length || !tests.length) {
		throw new Error(
			`Playwright did not complete a test selection. See ${folder}`,
		);
	}
	const recordings = record
		? await recordingIndex(tests, attempts, reportFile)
		: undefined;
	const passed = tests.filter(
		(test) =>
			test.status === "expected" &&
			test.expectedStatus === "passed" &&
			test.results.length === 1 &&
			test.results[0].status === "passed",
	).length;
	if (run.status !== 0 && passed === tests.length) {
		throw new Error(
			`Playwright exited with status ${run.status}. See ${folder}`,
		);
	}
	return {
		actual: `${passed}/${tests.length} browser checks passed on the first attempt`,
		ok: passed === tests.length && run.status === 0,
		outputDirectory: folder,
		passed,
		projects: [...new Set(tests.map((test) => test.projectName))],
		...(record ? { recordings } : {}),
		total: tests.length,
	};
}

if (
	process.argv[1] &&
	pathToFileURL(resolve(process.argv[1])).href === import.meta.url
) {
	const scenario = process.argv[2] ?? "delivery";
	if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(scenario)) {
		throw new Error("Invalid recipe scenario");
	}
	const tag = scenario.replaceAll(".", "\\.");
	const result = await runPlaywrightRecipe({
		args: ["--grep", `(?:^|\\s)@umpire-${tag}(?=\\s|$)`],
	});
	console.log(JSON.stringify({ actual: result.actual }));
}
