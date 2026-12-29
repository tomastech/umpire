import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const execute = promisify(execFile);
const repo = fileURLToPath(new URL("../", import.meta.url));
const plugin = join(repo, "dist/plugin");
const cli = join(plugin, "runtime/cli.js");

async function onboarding({ root, invoke }) {
	const setup = async (...flags) =>
		JSON.parse((await invoke("setup", "--root", root, ...flags)).stdout);
	const start = performance.now();
	assert.equal((await setup()).state, "needs-setup");
	assert.deepEqual(await readdir(root), [".git"]);
	const apply = ["--tracker", "local", "--session-start", "off", "--apply"];
	assert.equal((await setup(...apply)).state, "configured");
	const task = JSON.parse(
		(
			await invoke(
				"track",
				"create",
				"issue",
				"--root",
				root,
				"--title",
				"First task",
				"--local-only",
				"--session",
				"codex:benchmark-fixture",
			)
		).stdout,
	);
	const firstTaskMs = Math.round(performance.now() - start);
	const profile = join(root, ".umpire/project.md");
	const custom = "# Project\n\nPreserve the team rules.\n";
	await writeFile(profile, custom);
	assert.equal((await setup(...apply)).profile.content, custom);
	assert.equal(await readFile(profile, "utf8"), custom);
	const [saved, ...rest] = JSON.parse(
		(await invoke("track", "list", "--root", root)).stdout,
	);
	assert.equal(rest.length, 0);
	assert.equal(saved.id, task.id);
	assert.equal(saved.title, "First task");
	assert.deepEqual(saved.bindings, []);
	return { firstTaskMs, profilePreserved: true };
}

async function verification({ home, root, git, invoke }) {
	await git("add", ".umpire");
	await git("commit", "-qm", "Configure fixture");
	const base = await git("rev-parse", "HEAD^");
	const calls = join(home, "starts");
	const input = join(home, "fixture.json");
	const source = `import { appendFileSync, readFileSync } from "node:fs";
	const {delay,status} = JSON.parse(readFileSync(${JSON.stringify(input)},"utf8"));
	appendFileSync(${JSON.stringify(calls)},"x");
	await Bun.sleep(delay);
	process.exit(status);`;
	const configure = async (delay, status) => {
		const value = JSON.stringify({ delay, status });
		await writeFile(input, value);
		const digest = createHash("sha256").update(value).digest("hex");
		return () =>
			invoke(
				"pr-verification",
				"run",
				"--root",
				root,
				"--base",
				base,
				"--evidence-dir",
				home,
				"--id",
				"fixture",
				"--label",
				"Check",
				"--inputs",
				digest,
				"--",
				"bun",
				"--no-env-file",
				"-e",
				source,
			);
	};
	const delayMs = 1200;
	const run = await configure(delayMs, 0);
	const completed = await Promise.allSettled(
		[run(), run()].map(async (job) => {
			const { stderr } = await job;
			return { finished: performance.now(), stderr };
		}),
	);
	const pair = completed.map((job) => {
		assert.equal(job.status, "fulfilled");
		return job.value;
	});
	const joined = pair.filter((r) => r.stderr.includes("Joining"));
	assert.equal(joined.length, 1);
	assert.match(joined[0].stderr, /Reused/);
	const owner = pair.find((r) => r !== joined[0]);
	const start = performance.now();
	assert.match((await run()).stderr, /Reused/);
	const replayMs = Math.round(performance.now() - start);
	const starts = async () => (await readFile(calls)).length;
	const childStarts = await starts();
	assert.equal(childStarts, 1);
	const fresh = await configure(0, 0);
	await fresh();
	assert.equal(await starts(), 2);
	const fail = await configure(0, 3);
	await assert.rejects(fail(), { code: 1 });
	assert.equal(await starts(), 3);
	const prior = await configure(0, 0);
	await assert.rejects(prior(), { code: 1, stderr: /previous result/ });
	assert.equal(await starts(), 3);
	return {
		changedInputRan: true,
		childStarts,
		delayMs,
		joinerLagMs: Math.round(joined[0].finished - owner.finished),
		priorSuccessHeld: true,
		replayMs,
		requests: 3,
	};
}

async function publication({ home, root, git, invoke }) {
	const path = "workflow/dist/flow.mjs";
	const bundle = await readFile(join(plugin, path));
	const message = join(home, "message");
	await writeFile(message, "Package");
	await mkdir(join(root, "dist/plugin/workflow/dist"), { recursive: true });
	const file = join(root, "dist/plugin", path);
	const check = async (bytes, stderr) => {
		await writeFile(file, bytes);
		await git("add", file);
		await assert.rejects(
			invoke(
				"publication-check",
				"--root",
				root,
				"--staged",
				"--message-file",
				message,
			),
			{ code: 1, stderr },
		);
	};
	await check(bundle, /Publication held/);
	await check(
		Buffer.concat([bundle, Buffer.from("\n")]),
		/Publication blocked/,
	);
	return { changedBundle: "blocked", reviewedBundle: "held" };
}

async function providers({ env }) {
	const pattern = [
		"direct publication resumes a lost GitHub response without creating a second PR",
		"tracked verification survives a merge with (manual|automatic) sync and protects independent edits",
		"Jira sync verifies mapped workflow names and holds concurrent status changes",
		"Jira only confirms a fresh or recovered create for the authenticated immutable creator",
	];
	const { stdout, stderr } = await execute(
		"bun",
		[
			"--no-env-file",
			"test",
			"--timeout",
			"60000",
			"--test-name-pattern",
			`^(${pattern.join("|")})$`,
			"./runtime/tests/tracking.test.ts",
		],
		{
			cwd: repo,
			env: { ...env, UMPIRE_BENCHMARK_PROVIDERS: "1" },
			timeout: 180000,
		},
	);
	assert.match(stderr, /^\s*5 pass$/m);
	const measurements = {};
	for (const [name, writes] of Object.entries({
		githubRecovery: 0,
		jiraConflict: 0,
		jiraRecovery: 0,
		"prSync-automatic": 1,
		"prSync-manual": 1,
	})) {
		const [row, ...rest] = stdout
			.split("\n")
			.filter((line) => line.startsWith(`provider ${name} `));
		assert.equal(rest.length, 0);
		const [elapsedMs, providerCalls, writeCalls, directCreates] = row
			.split(" ")
			.slice(2)
			.map(Number);
		assert.ok(Number.isSafeInteger(elapsedMs) && elapsedMs >= 0);
		assert.ok(Number.isSafeInteger(providerCalls) && providerCalls > 0);
		assert.equal(writeCalls, writes);
		measurements[name] = { elapsedMs, providerCalls, writeCalls };
		if (name === "githubRecovery") {
			assert.equal(directCreates, 1);
			measurements[name].directCreates = directCreates;
		}
	}
	return measurements;
}

export function failedWorkflow(error, elapsedMs) {
	const reason =
		error?.killed || error?.code === "ETIMEDOUT"
			? "timeout"
			: error?.code === "ERR_ASSERTION"
				? "outcome-mismatch"
				: Number.isInteger(error?.code)
					? "command-failed"
					: "fixture-error";
	return { elapsedMs: Math.round(elapsedMs), passed: false, reason };
}

export async function workflowChecks() {
	const home = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-workflows-")),
	);
	const root = join(home, "project");
	const env = {
		GIT_ALLOW_PROTOCOL: "file",
		GIT_CONFIG_GLOBAL: devNull,
		GIT_CONFIG_NOSYSTEM: "1",
		HOME: home,
		NO_COLOR: "1",
		PATH: process.env.PATH,
		TMPDIR: tmpdir(),
		UMPIRE_TRACKING_HOME: join(home, "tracking"),
		XDG_STATE_HOME: join(home, "state"),
	};
	const options = { cwd: root, env, timeout: 15000 };
	const invoke = (...args) =>
		execute("bun", ["--no-env-file", cli, ...args], options);
	const git = async (...args) =>
		(await execute("git", args, options)).stdout.trim();
	const results = {};
	try {
		await mkdir(root);
		await git("init", "-q", "--template=");
		await git("config", "user.name", "Benchmark");
		await git("config", "user.email", "benchmark@example.invalid");
		await git("commit", "--allow-empty", "-qm", "Base");
		for (const check of [onboarding, verification, publication, providers]) {
			const name = check.name;
			const start = performance.now();
			try {
				results[name] = {
					passed: true,
					...(await check({ env, git, home, invoke, root })),
				};
			} catch (error) {
				results[name] = failedWorkflow(error, performance.now() - start);
				throw Object.assign(new Error(`Benchmark failed: ${name}`), {
					results,
				});
			}
		}
		return results;
	} finally {
		await rm(home, { force: true, recursive: true });
	}
}
