import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
	cp,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { type Run, runSchema } from "@umpire/contracts/contracts";
import { diagnose } from "../gates.ts";
import { runProcess } from "../process.ts";
import { Runtime } from "../service.ts";
import { fingerprint } from "../store.ts";
import {
	executeRecipe,
	observationsPass,
	probeRecipe,
} from "../verification.ts";
import { repositoryFixture } from "./fixtures.ts";

const root = fileURLToPath(new URL("../../", import.meta.url));
const cli = join(root, "dist/plugin/runtime/cli.js");

test("installed CLI runs the same profile driver before and after a fix and imports only matching receipts", {
	timeout: 30000,
}, async () => {
	const fixture = await repositoryFixture();
	const { git, directory, run } = fixture;
	const journal = await mkdtemp(join(tmpdir(), "umpire-verification-"));
	const runtime = new Runtime(root);
	try {
		await mkdir(join(directory, "runtime"));
		await mkdir(join(directory, "scripts"));
		await cp(join(root, ".umpire"), join(directory, ".umpire"), {
			recursive: true,
		});
		await writeFile(
			join(directory, ".umpire/config.json"),
			JSON.stringify({
				review: "risk-based",
				schemaVersion: 1,
				tracker: "local",
				workflows: ["delivery"],
			}),
		);
		await cp(
			join(root, "scripts/verify-project-profile.mjs"),
			join(directory, "scripts/verify-project-profile.mjs"),
		);
		await cp(cli, join(directory, "runtime/real-cli.js"));
		// Mutate the real setup externally: discard a saved profile before applying setup.
		const wrapper = join(directory, "runtime/cli.js");
		await writeFile(
			wrapper,
			`import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2);
if (args.includes('--apply')) rmSync(join(args[2], '.umpire/project.md'), {force:true});
process.stdout.write(execFileSync('bun', [import.meta.dir + '/real-cli.js', ...args]));`,
		);
		await git("add", ".");
		await git("commit", "-m", "mutant: lose saved project conventions");
		const baseline = await git("rev-parse", "HEAD");
		const baselineRoot = join(fixture.root, "baseline");
		await git("worktree", "add", "--detach", baselineRoot, baseline);
		await cp(cli, wrapper);
		await git("commit", "-am", "fix: retain existing project conventions");
		run.revision.head = await git("rev-parse", "HEAD");
		// biome-ignore assist/source/useSortedKeys: The criteria hash must match the parsed verification plan field order.
		run.criteria[0].verification = {
			recipe: "profile-preservation",
			expected: "custom profile preserved",
			control: {
				expected: "custom profile lost",
				head: baseline,
				kind: "baseline",
			},
		};
		run.revision.criteriaHash = fingerprint(runSchema.parse(run).criteria);
		run.claims = [
			{
				expiresAt: new Date(Date.now() + 60000).toISOString(),
				resource: run.requiredClaims[0],
				runId: run.id,
				state: "active",
				token: randomBytes(20).toString("hex"),
			},
		];
		run.workflow = "delivery";
		run.deliveryMode = "direct";
		run.projectURL = null;
		await runtime.initialize(journal);
		await assert.rejects(
			runtime.open({ ...run, workflow: "intake" }, directory, "origin", null),
			/Repository-only runs require direct delivery/,
		);
		await assert.rejects(
			runtime.open(
				{ ...run, deliveryMode: "stacked" },
				directory,
				"origin",
				null,
			),
			/Repository-only runs require direct delivery/,
		);
		let doc = await runtime.open(run, directory, "origin", null);
		await assert.rejects(
			runtime.snapshot(run.id, "project"),
			/no GitHub Project/,
		);
		await assert.rejects(
			runtime.planUpdates(run.id, "fixture", {}, []),
			/no GitHub Project/,
		);
		const output = JSON.parse(
			await runProcess(
				"bun",
				[
					cli,
					"verify-recipe",
					"--journal",
					journal,
					"--run",
					run.id,
					"--criterion",
					"AC-1",
					"--baseline",
					baselineRoot,
				],
				{ cwd: tmpdir() },
			),
		);
		assert.equal(output.pass, true);
		assert.equal(output.artifactsDirectory, undefined);
		assert.deepEqual(
			output.trials.map(
				(t: { outcome: { actual: string } }) => t.outcome.actual,
			),
			["custom profile lost", "custom profile preserved"],
		);
		assert.match(
			(await runtime.inspect(run.id)).gate.blockers.join(" "),
			/import pending/,
		);
		const result = await runtime.recordVerification(
			run.id,
			doc.generation,
			output.receiptId,
		);
		assert.equal(
			(
				await runtime.recordVerification(
					run.id,
					doc.generation,
					output.receiptId,
				)
			).generation,
			result.generation,
		);
		doc = await runtime.store.read(run.id);
		assert.equal(diagnose(doc.run).ready, true);
		const artifact = join(
			journal,
			"verification",
			run.id,
			fingerprint(run.revision),
			`${output.receiptId}.json`,
		);
		const original = await readFile(artifact);
		await writeFile(artifact, "{}");
		assert.match(
			(await runtime.inspect(run.id)).gate.blockers.join(" "),
			/missing or changed/,
		);
		await writeFile(artifact, original);
		assert.equal((await runtime.inspect(run.id)).gate.ready, true);
		const forged = {
			...result.evidence,
			id: "fake",
			receipt: result.evidence.receipt,
		};
		await assert.rejects(
			runtime.open(
				{ ...doc.run, evidence: [...doc.run.evidence, forged] },
				directory,
				"origin",
				doc.generation,
			),
		);
		const plain = { ...result.evidence, receipt: undefined };
		assert.match(
			diagnose({ ...run, evidence: [plain] }).blockers.join(" "),
			/receipt required/,
		);
		const altered: Run = structuredClone(doc.run);
		assert.ok(altered.criteria[0].verification);
		// biome-ignore assist/source/useSortedKeys: The criteria hash includes the control in schema order.
		altered.criteria[0].verification.control = {
			kind: "negative",
			scenario: "preview",
			expected: "no profile written",
		};
		altered.revision.criteriaHash = fingerprint(altered.criteria);
		doc = await runtime.open(altered, directory, "origin", doc.generation);
		await assert.rejects(
			runtime.recordVerification(run.id, doc.generation, output.receiptId),
		);
		const negative = await executeRecipe(journal, run.id, "AC-1");
		assert.equal(negative.pass, true);
		const accepted = await runtime.recordVerification(
			run.id,
			doc.generation,
			negative.receiptId,
		);
		const failPlan = structuredClone(altered);
		failPlan.evidence = (await runtime.store.read(run.id)).run.evidence;
		assert.ok(failPlan.criteria[0].verification);
		// biome-ignore assist/source/useSortedKeys: The criteria hash includes the control in schema order.
		failPlan.criteria[0].verification.control = {
			kind: "negative",
			scenario: "unknown",
			expected: "other behavior",
		};
		failPlan.revision.criteriaHash = fingerprint(failPlan.criteria);
		doc = await runtime.open(
			failPlan,
			directory,
			"origin",
			accepted.generation,
		);
		const failed = await executeRecipe(journal, run.id, "AC-1");
		assert.equal(failed.pass, false);
		assert.deepEqual(failed.trials[0].outcome, {
			kind: "error",
			reason: "exit",
		});
		await runtime.recordVerification(run.id, doc.generation, failed.receiptId);
		const final = await runtime.store.read(run.id);
		assert.equal(diagnose(final.run).ready, false);
		assert.equal(final.run.evidence.length, 3);
		assert.equal(final.run.evidence.at(-1)?.result, "fail");
		const client = new Client({ name: "recipe-test", version: "1" });
		const installedJournal = join(journal, "installed");
		const provider = join(journal, "provider");
		await mkdir(provider);
		await writeFile(
			join(provider, "gh"),
			'#!/bin/sh\n[ "$1:$2:$3:$4:$5" = "pr:view:17:--repo:example/project" ] || exit 1\n/bin/cat "$UMPIRE_TEST_MERGED_PR"\n',
			{ mode: 0o755 },
		);
		const prURL = "https://github.com/example/project/pull/17";
		await writeFile(
			join(provider, "merged.json"),
			JSON.stringify({
				baseRefName: "main",
				headRefOid: run.revision.head,
				mergeCommit: { oid: run.revision.head },
				mergedAt: "2026-11-30T08:00:00Z",
				number: 17,
				state: "MERGED",
				url: prURL,
			}),
		);
		try {
			await client.connect(
				new StdioClientTransport({
					args: [join(root, "dist/plugin/runtime/server.js")],
					command: "bun",
					cwd: directory,
					env: {
						...process.env,
						PATH: `${provider}${delimiter}${process.env.PATH}`,
						UMPIRE_DATA_DIR: installedJournal,
						UMPIRE_TEST_MERGED_PR: join(provider, "merged.json"),
					},
				}),
			);
			const call = async (name: string, args: Record<string, unknown>) => {
				const response = await client.callTool({ arguments: args, name });
				assert.ok(!response.isError, name);
				return JSON.parse(JSON.stringify(response.structuredContent)).data;
			};
			const opened = await call("umpire_open_run", {
				generation: null,
				remote: "origin",
				repositoryDirectory: directory,
				run,
			});
			const captured = JSON.parse(
				await runProcess(
					"bun",
					[
						cli,
						"verify-recipe",
						"--journal",
						installedJournal,
						"--run",
						run.id,
						"--criterion",
						"AC-1",
						"--baseline",
						baselineRoot,
					],
					{ cwd: tmpdir() },
				),
			);
			const imported = await call("umpire_record_verification", {
				generation: opened.generation,
				receiptId: captured.receiptId,
				runId: run.id,
			});
			assert.equal(imported.evidence.result, "pass");
			const inspected = await call("umpire_inspect", { runId: run.id });
			assert.equal(inspected.projectURL, null);
			assert.equal(inspected.gate.ready, true);
			assert.equal(inspected.evidence[0].receipt.id, captured.receiptId);
			await git("update-ref", "refs/remotes/origin/main", run.revision.head);
			const reconciled = await call("umpire_reconcile_delivery", {
				parentNumber: 17,
				runId: run.id,
			});
			assert.equal(reconciled.proof.deliveryTreeVerified, true);
			assert.equal(reconciled.proof.savedPullRequest.url, prURL);
		} finally {
			await client.close();
		}
		assert.equal(
			JSON.parse(
				await readFile(
					join(
						journal,
						"verification",
						run.id,
						fingerprint(failPlan.revision),
						`${failed.receiptId}.json`,
					),
					"utf8",
				),
			).id,
			failed.receiptId,
		);
	} finally {
		await runtime.close();
		await rm(journal, { force: true, recursive: true });
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("frozen trials retain separate private output across failed and repeated attempts", async () => {
	const { run, git, directory, root: fixtureRoot } = await repositoryFixture();
	const journal = await mkdtemp(join(tmpdir(), "umpire-trial-artifacts-"));
	const modeFile = join(journal, "fixture-mode");
	const runtime = new Runtime(root);
	try {
		await mkdir(join(directory, ".umpire"));
		await writeFile(
			join(directory, ".umpire/project.md"),
			'```umpire-recipes\n[{"id":"render","driver":"driver.mjs"}]\n```\n',
		);
		await writeFile(modeFile, "normal");
		await writeFile(
			join(directory, "driver.mjs"),
			`
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
const trialDir = process.env.UMPIRE_VERIFICATION_OUTPUT_DIR;
const output = join(trialDir, "results");
mkdirSync(output);
writeFileSync(join(output, "screen.txt"), process.argv[2]);
if (process.argv[2] === "offline") process.exit(1);
const mode = readFileSync(${JSON.stringify(modeFile)}, "utf8");
if (mode === "dirty") writeFileSync("unexpected-change.txt", "dirty");
if (mode === "remove-output") rmSync(dirname(trialDir), {recursive: true});
console.log(JSON.stringify({actual: "ready"}));`,
		);
		await git("add", ".");
		await git("commit", "-qm", "Add trial evidence driver");
		run.revision.head = await git("rev-parse", "HEAD");
		run.criteria[0].verification = {
			control: { expected: "offline", kind: "negative", scenario: "offline" },
			expected: "ready",
			recipe: "render",
		};
		run.revision.criteriaHash = fingerprint(runSchema.parse(run).criteria);
		await runtime.initialize(journal);
		const doc = await runtime.open(run, directory, "origin", null);
		const [first, second] = await Promise.all([
			executeRecipe(journal, run.id, "AC-1"),
			executeRecipe(journal, run.id, "AC-1"),
		]);
		assert.notEqual(first.artifactsDirectory, second.artifactsDirectory);
		for (const attempt of [first, second]) {
			assert.equal(attempt.pass, false);
			assert.deepEqual(attempt.trials[0].outcome, {
				kind: "error",
				reason: "exit",
			});
			const output = attempt.artifactsDirectory;
			assert.ok(output);
			assert.equal(
				output,
				join(
					journal,
					"verification",
					run.id,
					fingerprint(run.revision),
					attempt.receiptId,
				),
			);
			assert.equal((await stat(output)).mode & 0o077, 0);
			for (const [index, trial] of attempt.trials.entries()) {
				const trialDir = join(output, `${index + 1}-${trial.scenario}`);
				assert.equal((await stat(trialDir)).mode & 0o077, 0);
				assert.equal(
					await readFile(join(trialDir, "results/screen.txt"), "utf8"),
					trial.scenario,
				);
			}
			assert.ok(!(await readFile(`${output}.json`, "utf8")).includes(journal));
		}
		const imported = await runtime.recordVerification(
			run.id,
			doc.generation,
			first.receiptId,
		);
		assert.equal(imported.evidence.result, "fail");
		assert.ok(!JSON.stringify(imported.evidence).includes(journal));
		assert.match(
			(await runtime.inspect(run.id)).gate.blockers.join(" "),
			new RegExp(second.receiptId),
		);
		assert.ok(first.artifactsDirectory);
		const revisionDirectory = dirname(first.artifactsDirectory);
		const published = (await readdir(revisionDirectory)).sort();
		await writeFile(modeFile, "remove-output");
		await assert.rejects(executeRecipe(journal, run.id, "AC-1"), {
			code: "ENOENT",
		});
		assert.deepEqual((await readdir(revisionDirectory)).sort(), published);
		await writeFile(modeFile, "dirty");
		await assert.rejects(
			executeRecipe(journal, run.id, "AC-1"),
			/clean checkout/,
		);
		assert.deepEqual((await readdir(revisionDirectory)).sort(), published);
	} finally {
		await runtime.close();
		await rm(journal, { force: true, recursive: true });
		await rm(fixtureRoot, { force: true, recursive: true });
	}
});

test("two large valid trial outputs remain readable through receipt scan and import", async () => {
	const fixture = await repositoryFixture();
	const { directory, git, run } = fixture;
	const journal = join(fixture.root, "journal");
	const runtime = new Runtime(root);
	try {
		await mkdir(join(directory, ".umpire"));
		await writeFile(
			join(directory, ".umpire/project.md"),
			'```umpire-recipes\n[{"id":"render","driver":"driver.mjs"}]\n```\n',
		);
		await writeFile(
			join(directory, "driver.mjs"),
			`
const actual = (process.argv[2] === "delivery" ? "合" : "誤").repeat(2000);
const reports = Array.from({length:32}, (_,i) => i + "項".repeat(510));
const tests = Array.from({length:20}, (_,i) => ({id:i + "観".repeat(140), shard:1}));
console.log(JSON.stringify({actual, ci:{digest:"sha256:" + "a".repeat(64), reports, tests}}));`,
		);
		await git("add", ".");
		await git(
			"commit",
			"-qm",
			"test: exercise large verification observations",
		);
		run.revision.head = await git("rev-parse", "HEAD");
		run.criteria[0].verification = {
			control: {
				expected: "誤".repeat(2000),
				kind: "negative",
				scenario: "broken",
			},
			expected: "合".repeat(2000),
			recipe: "render",
		};
		run.revision.criteriaHash = fingerprint(runSchema.parse(run).criteria);
		await runtime.initialize(journal);
		const doc = await runtime.open(run, directory, "origin", null);
		const result = await executeRecipe(journal, run.id, "AC-1");
		assert.equal(result.pass, true);
		const path = join(
			journal,
			"verification",
			run.id,
			fingerprint(doc.run.revision),
			`${result.receiptId}.json`,
		);
		assert.ok((await stat(path)).size > 128 * 1024);
		assert.match(
			(await runtime.inspect(run.id)).gate.blockers.join(" "),
			/import pending/,
		);
		const saved = await runtime.recordVerification(
			run.id,
			doc.generation,
			result.receiptId,
		);
		assert.equal(saved.evidence.result, "pass");
		assert.ok(
			!(await runtime.inspect(run.id)).gate.blockers.some((b) =>
				b.startsWith("AC-1:"),
			),
		);
		await writeFile(path, " ".repeat(512 * 1024 + 1));
		await assert.rejects(
			runtime.recordVerification(run.id, saved.generation, result.receiptId),
			/bounded regular file/,
		);
	} finally {
		await runtime.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("empty, missing or mismatched observations cannot satisfy a recipe", () => {
	const pass = {
		expected: "B",
		outcome: { actual: "B", kind: "observed" as const },
	};
	const mismatch = {
		expected: "B",
		outcome: { actual: "A", kind: "observed" as const },
	};
	const error = {
		expected: "B",
		outcome: { kind: "error" as const, reason: "invalid-output" as const },
	};
	for (const trials of [[], [pass, mismatch], [error, pass]])
		assert.equal(observationsPass(trials), false);
	assert.equal(observationsPass([pass, pass]), true);
	assert.equal(observationsPass([{ ...pass, expected: "B " }]), false);
	const criterion = runSchema.shape.criteria.element;
	for (const control of [
		{ expected: "A", kind: "negative", scenario: "delivery" },
		{ expected: "B", kind: "negative", scenario: "off" },
	])
		assert.equal(
			criterion.safeParse({
				authority: "agent",
				description: "test",
				id: "AC",
				required: true,
				verification: { control, expected: "B", recipe: "probe" },
			}).success,
			false,
		);
});

test("imported observations retain the actual environment and handoff explains stale and unchecked results", async () => {
	const { run, git, directory, root: fixtureRoot } = await repositoryFixture();
	const journal = await mkdtemp(join(tmpdir(), "umpire-handoff-"));
	const runtime = new Runtime(root);
	try {
		await mkdir(join(directory, ".umpire"));
		await writeFile(
			join(directory, ".umpire/project.md"),
			'```umpire-recipes\n[{"id":"total","driver":"total.mjs"}]\n```\n',
		);
		await writeFile(
			join(directory, "total.mjs"),
			'console.log(JSON.stringify({actual:"30",environment:"local"}));',
		);
		await git("add", ".");
		await git("commit", "-qm", "Add local receipt check");
		run.revision.head = await git("rev-parse", "HEAD");
		run.criteria[0].environment = "local";
		// biome-ignore assist/source/useSortedKeys: The criteria hash must match the parsed verification plan field order.
		run.criteria[0].verification = { recipe: "total", expected: "30" };
		run.criteria.push({
			...run.criteria[0],
			environment: "pilot",
			id: "pilot-total",
		});
		run.revision.criteriaHash = fingerprint(run.criteria);
		await runtime.initialize(journal);
		let doc = await runtime.open(run, directory, "origin", null);
		const inspect = () => runtime.inspect(run.id);
		assert.match(
			(await inspect()).criteria[1].freshness ?? "",
			/No observation recorded in pilot/,
		);
		const verify = async (id: string) => {
			const result = await executeRecipe(journal, run.id, id);
			await runtime.recordVerification(
				run.id,
				doc.generation,
				result.receiptId,
			);
			doc = await runtime.store.read(run.id);
			return result.pass;
		};
		assert.equal(await verify("AC-1"), true);
		assert.equal(await verify("pilot-total"), false);
		let view = await inspect();
		assert.match(
			view.criteria[0].freshness ?? "",
			/Current observation: pass .* in local/,
		);
		assert.match(
			view.criteria[1].freshness ?? "",
			/in local.*observation needed in pilot/,
		);
		assert.equal(view.criteria[1].status, "needs-evidence");
		await writeFile(join(directory, "record.md"), "Pricing changed");
		assert.match(
			(await inspect()).criteria[0].freshness ?? "",
			/worktree has edits/,
		);
		await git("commit", "-qam", "Edit pricing");
		const head = await git("rev-parse", "HEAD");
		assert.ok(
			(await inspect()).criteria[0].freshness?.includes(
				`checkout HEAD changed to ${head.slice(0, 12)}`,
			),
		);
		await runtime.open(
			{ ...doc.run, revision: { ...run.revision, head } },
			directory,
			"origin",
			doc.generation,
		);
		view = await inspect();
		assert.ok(
			view.criteria[0].freshness?.includes(
				`head changed to ${head.slice(0, 12)}`,
			),
		);
		assert.equal(view.criteria[0].status, "needs-evidence");
		assert.ok(
			view.criteria[0].changesURL?.endsWith(`${run.revision.head}..${head}`),
		);
	} finally {
		await runtime.close();
		await rm(journal, { force: true, recursive: true });
		await rm(fixtureRoot, { force: true, recursive: true });
	}
});

test("immutable CI observations converge per criterion and recover after a provider failure on SHA-256", async () => {
	const fixture = await repositoryFixture("sha256");
	const { git, directory, run } = fixture;
	const journal = await mkdtemp(join(tmpdir(), "umpire-ci-receipts-"));
	const runtime = new Runtime(root);
	try {
		await mkdir(join(directory, ".umpire"), { recursive: true });
		const unavailable = join(journal, "provider-offline");
		await writeFile(
			join(directory, ".umpire/project.md"),
			'\n```umpire-recipes\n[{"id":"report","driver":"read-report.mjs"}]\n```\n',
		);
		await writeFile(
			join(directory, "read-report.mjs"),
			`import {existsSync} from "node:fs";
if(existsSync(${JSON.stringify(unavailable)}))process.exit(1);
console.log(JSON.stringify({actual:"passed purchase",environment:"mobile",artifact:"https://github.com/example/shop/actions/runs/1/artifacts/22",ci:{digest:"sha256:"+"a".repeat(64),reports:["one.json"],tests:[{id:"purchase",shard:1}]}}));`,
		);
		await git("add", ".");
		await git("commit", "-qm", "fixture: read immutable CI report");
		run.revision.head = await git("rev-parse", "HEAD");
		run.criteria[0].verification = {
			expected: "passed purchase",
			recipe: "report",
		};
		run.criteria.push({ ...run.criteria[0], id: "AC-2" });
		run.revision.criteriaHash = fingerprint(runSchema.parse(run).criteria);
		assert.equal(run.revision.head.length, 64);
		const prefix = run.revision.base.slice(0, 40);
		const probe = (base: string) =>
			probeRecipe(
				directory,
				"report",
				"passed purchase",
				"delivery",
				"mobile",
				base,
			);
		await assert.rejects(probe(prefix), /full base commit/);
		assert.equal((await probe(run.revision.base)).pass, true);
		await runtime.initialize(journal);
		await runtime.open(run, directory, "origin", null);
		const verify = (criterion: string) =>
			executeRecipe(journal, run.id, criterion);
		async function record(receiptId: string) {
			const doc = await runtime.store.read(run.id);
			return runtime.recordVerification(run.id, doc.generation, receiptId);
		}
		const [a, b] = await Promise.all([verify("AC-1"), verify("AC-1")]);
		assert.equal(a.receiptId, b.receiptId);
		assert.equal(a.pass, true);
		await record(a.receiptId);
		await record(b.receiptId);
		const second = await verify("AC-2");
		assert.notEqual(second.receiptId, a.receiptId);
		await record(second.receiptId);
		assert.equal((await runtime.store.read(run.id)).run.evidence.length, 2);
		await writeFile(unavailable, "offline");
		const failed = await verify("AC-1");
		assert.equal(failed.pass, false);
		await record(failed.receiptId);
		await rm(unavailable);
		const restored = await verify("AC-1");
		assert.equal(restored.pass, true);
		assert.notEqual(restored.receiptId, a.receiptId);
		await record(restored.receiptId);
		assert.equal((await verify("AC-1")).receiptId, restored.receiptId);
		const final = await runtime.inspect(run.id);
		assert.ok(!final.gate.blockers.some((b) => b.startsWith("AC-1:")));
	} finally {
		await runtime.close();
		await rm(fixture.root, { force: true, recursive: true });
		await rm(journal, { force: true, recursive: true });
	}
});
