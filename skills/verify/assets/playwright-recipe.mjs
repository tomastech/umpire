import { spawnSync } from "node:child_process";
import { closeSync, openSync } from "node:fs";
import { mkdir, mkdtemp, readFile } from "node:fs/promises";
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

export async function runPlaywrightRecipe({
	args,
	cwd = process.cwd(),
	outputDirectory = tmpdir(),
	env = {},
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
	const reportFile = join(folder, "report.json");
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
					PLAYWRIGHT_JSON_OUTPUT_FILE: reportFile,
				},
				stdio: ["ignore", log, log],
			},
		);
	} finally {
		closeSync(log);
	}
	if (run.error) throw run.error;
	if (run.signal) throw new Error(`Playwright interrupted by ${run.signal}`);
	const report = JSON.parse(await readFile(reportFile, "utf8"));
	const tests = report.suites.flatMap(suiteTests);
	if (report.errors.length || !tests.length) {
		throw new Error(
			`Playwright did not complete a test selection. See ${folder}`,
		);
	}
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
