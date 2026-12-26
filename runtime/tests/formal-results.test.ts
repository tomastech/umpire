import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { formalPresentation } from "@umpire/contracts/dashboard-model";
import {
	captureFormalInputs,
	formalCommand,
	observedFormalTool,
	recordFormalCheck,
} from "../formal-results.ts";
import {
	formalRows,
	publishedSummaryBase,
	verificationBody,
} from "../pr-verification.ts";
import { TrackingStore } from "../tracking-store.ts";
import { repositoryFixture } from "./fixtures.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

test("only bounded, target-specific tool versions leave the runner output", () => {
	const stdout = [
		'  "umpireFormalTool": "Node 26.13.0"',
		"UMPIRE_FORMAL_TOOL=TLC 2.19",
		"unrelated private output",
	].join("\n");
	assert.equal(observedFormalTool("verify:operations", stdout), "Node 26.13.0");
	assert.equal(observedFormalTool("verify:tla", stdout), "TLC 2.19");
	assert.equal(observedFormalTool("verify:tlc", stdout), "TLC 2.19");
	assert.equal(observedFormalTool("verify:lean", stdout), undefined);
	const lean = "UMPIRE_FORMAL_TOOL=Lean 4.34.1";
	assert.equal(observedFormalTool("verify:lean", lean), "Lean 4.34.1");
	assert.equal(observedFormalTool("verify:lean", `${lean} private`), undefined);
	assert.equal(
		observedFormalTool("verify:lean", `${lean}\n${"x".repeat(4096)}`),
		undefined,
	);
});

test("formal evidence is task-scoped, reviewable and pinned to the checked source", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const target = "verify:lean";
	const file = join(root, "Rule.lean");
	await mkdir(join(root, ".umpire"));
	await writeFile(
		join(root, ".umpire/formal.json"),
		JSON.stringify({
			[target]: {
				expected: "The rule holds.",
				files: ["Rule.lean"],
				property: "Accept a nonempty receipt",
				tool: "Lean 4",
			},
		}),
	);
	await writeFile(file, "theorem valid : True := by trivial\n");
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: pin rule");
	const head = await fixture.git("rev-parse", "HEAD");
	const revision = { base: fixture.run.revision.head, head };
	const store = await TrackingStore.open(root);
	t.after(() => store.close());
	const creator = "Umpire Fixture";
	const task = store.save(
		undefined,
		"issue",
		{ planning: { owner: creator }, title: "Proof" },
		{ creator, creatorEmail: "fixture@example.invalid" },
	).id;
	const inputs = await captureFormalInputs(root, target);
	const check = { head, inputs, root, status: "pass" as const, target, task };
	await recordFormalCheck(check);
	const args = [
		"--root",
		root,
		"--task",
		task,
		"--origin",
		"actions",
		"--target",
		target,
	];
	await formalCommand([
		...args,
		"--head",
		head,
		"--status",
		"fail",
		"--observed-tool",
		"Lean 4.34.1",
		"--reason",
		"The negative control compiled.",
	]);
	const rows = await formalRows(root, task, head);
	assert.deepEqual(
		rows.map((x) => x.status),
		["fail", "pass"],
	);
	assert.equal(
		rows[1].proofs?.[0].url,
		`https://github.com/example/project/blob/${head}/Rule.lean`,
	);
	let digest: string | undefined;
	assert.throws(
		() => verificationBody("Test", revision, rows),
		(error: Error) => {
			digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1];
			return !!digest;
		},
	);
	const visible = verificationBody("Test", revision, rows, digest);
	assert.ok(
		visible.includes(
			`[Rule.lean](<https://github.com/example/project/blob/${head}/Rule.lean>)`,
		),
	);
	assert.equal(publishedSummaryBase(visible, head), revision.base);
	assert.equal(store.get(task).body, "");
	assert.equal(store.get(task).revision, 1);
	assert.ok(
		(await formalRows(root, task, revision.base)).every(
			(row) => row.status === "blocked",
		),
	);
	const hidden = await formalRows(root, task, head, "other/project");
	assert.equal(hidden[1].proofs?.length, 0);
	const rendered = verificationBody("Test", revision, hidden);
	assert.equal(publishedSummaryBase(rendered, head), revision.base);
	assert.match(rendered, /The negative control compiled/);
	assert.match(rendered, /Observed tool · Lean 4\.34\.1/);
	assert.match(rendered, /Declared tool · Lean 4/);
	assert.match(rendered, /Proof inputs unavailable/);
	await writeFile(file, "private changed input");
	const changed = await captureFormalInputs(root, target);
	await writeFile(file, "unrelated edit");
	await recordFormalCheck({ ...check, inputs: changed });
	const detail = store.formalResults(task);
	assert.equal(detail[1].sources[0].pinned, false);
	assert.match(
		formalPresentation(detail[1], head).warning ?? "",
		/Inputs differ/,
	);
	assert.equal((await formalRows(root, task, head))[1].status, "blocked");
	assert.doesNotMatch(JSON.stringify(detail), /private changed input/);
	assert.equal(
		store.formalInput(
			task,
			{ email: "fixture@example.invalid", name: creator },
			target,
			"local",
			"Rule.lean",
		).source,
		"private changed input",
	);
	assert.throws(
		() =>
			store.formalInput(task, { name: "Other" }, target, "local", "Rule.lean"),
		/Claim/,
	);
	await assert.rejects(
		recordFormalCheck({ ...check, status: "skipped" }),
		/Describe/,
	);
	await assert.rejects(
		recordFormalCheck({ ...check, reason: "Internal only" }),
		/held/,
	);
	await formalCommand([
		...args,
		"--head",
		head,
		"--status",
		"skipped",
		"--reason",
		"Only documentation changed.",
	]);
	assert.equal(
		store.formalResults(task)[0].reason,
		"Only documentation changed.",
	);
	assert.equal(store.formalResults(task)[0].sources.length, 0);
	assert.equal((await formalRows(root, task, head))[0].status, "skipped");
});

test("TLC preserves both configurations and reports missing controls separately", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const target = "verify:tla";
	assert.equal(await captureFormalInputs(root, target), undefined);
	await mkdir(join(root, ".umpire"));
	const files = ["Dispatch.tla", "Normal.cfg", "Replay.cfg"];
	await writeFile(
		join(root, ".umpire/formal.json"),
		JSON.stringify({
			[target]: {
				expected: "The guard held.",
				files,
				property: "Single dispatch",
				tool: "TLC",
			},
		}),
	);
	for (const name of files) await writeFile(join(root, name), `${name}\n`);
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: store model and configurations");
	const head = await fixture.git("rev-parse", "HEAD");
	await rm(join(root, "Replay.cfg"));
	const local = await captureFormalInputs(root, target);
	assert.equal(local?.sources[2].contents, null);
	const pinned = await captureFormalInputs(root, target, head);
	assert.deepEqual(
		pinned?.sources.map(({ contents }) => contents),
		files.map((name) => `${name}\n`),
	);
	const store = await TrackingStore.open(root);
	t.after(() => store.close());
	const creator = "Umpire Fixture";
	const task = store.save(
		undefined,
		"issue",
		{ planning: { owner: creator }, title: "Verify dispatch" },
		{ creator, creatorEmail: "fixture@example.invalid" },
	).id;
	const check = { head, root, target, task };
	await recordFormalCheck({ ...check, inputs: local, status: "pass" });
	const incomplete = store.formalResults(task)[0];
	assert.deepEqual(incomplete.missing, ["Replay.cfg"]);
	assert.equal(incomplete.status, "pass");
	assert.equal(formalPresentation(incomplete, head).status, "blocked");
	const [row] = await formalRows(root, task, head);
	assert.equal(row.status, "blocked");
	assert.match(
		row.result ?? "",
		/Recorded pass · Missing declared proof inputs/,
	);
	assert.equal(row.proofs?.length, 2);
	await writeFile(join(root, "Replay.cfg"), "Replay.cfg\n");
	await recordFormalCheck({
		...check,
		reason: "The checker failed.",
		status: "fail",
	});
	const draft = join(fixture.root, "draft.md");
	await writeFile(draft, "Test");
	const rendered = spawnSync(
		"bun",
		[
			fileURLToPath(new URL("../cli.ts", import.meta.url)),
			"pr-verification",
			"render",
			"--root",
			root,
			"--task",
			task,
			"--base",
			fixture.run.revision.head,
			"--body-file",
			draft,
			"--evidence-dir",
			fixture.root,
		],
		{ cwd: root, encoding: "utf8" },
	);
	assert.equal(rendered.status, 0, rendered.stderr);
	assert.match(
		rendered.stdout,
		/Blocked \| Recorded fail · No proof inputs captured/,
	);
	assert.match(rendered.stdout, /The checker failed/);
	assert.equal(
		publishedSummaryBase(rendered.stdout, head),
		fixture.run.revision.head,
	);
	await recordFormalCheck({ ...check, inputs: pinned, status: "pass" });
	assert.equal((await formalRows(root, task, head))[0].status, "pass");
});
