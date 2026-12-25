import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { publishedSummaryBase, verificationBody } from "../pr-verification.ts";
import { repositoryFixture } from "./fixtures.ts";

const cli = fileURLToPath(new URL("../cli.ts", import.meta.url));

test("requires objective outcomes and reasons without disclosing rejected notes", () => {
	const revision = { base: "a".repeat(40), head: "b".repeat(40) };
	const render = (
		status: "pass" | "fail" | "blocked" | "skipped",
		result?: string,
	) => verificationBody("", revision, [{ label: "Browser", result, status }]);
	assert.throws(
		() =>
			render(
				"pass",
				"Locally I verified this, but something did not work, so I did that instead.",
			),
		/observed result/,
	);
	assert.throws(
		() =>
			verificationBody("", revision, [
				{ label: "I tried another runner", result: "Passed", status: "pass" },
			]),
		/observed result/,
	);
	assert.throws(() => render("pass"), /observed result/);
	assert.throws(() => render("fail"), /observed result/);
	assert.throws(() => render("blocked"), /reason/);
	assert.throws(() => render("skipped", "Skipped"), /reason/);
	assert.throws(
		() => render("pass", "I tried restarting the private runner"),
		/^Error: Describe the observed result\. Keep personal troubleshooting notes private\.$/,
	);
	assert.match(
		render("fail", "Two assertions failed"),
		/Fail \| Two assertions failed/,
	);
});

test("checks unescaped cells, links and the final author text before returning Markdown", () => {
	const revision = { base: "a".repeat(40), head: "b".repeat(40) };
	const sampleCredential = `ghp_${"A".repeat(36)}`;
	const entry = {
		label: "Browser",
		result: "12 assertions passed",
		status: "pass" as const,
	};
	for (const [body, item] of [
		[sampleCredential, entry],
		["", { ...entry, label: sampleCredential }],
		["", { ...entry, result: sampleCredential }],
		[
			"",
			{ ...entry, link: `https://example.com/?${"token"}=${sampleCredential}` },
		],
	] as const)
		assert.throws(
			() => verificationBody(body, revision, [item], "a".repeat(64)),
			(error: Error) =>
				error.message.includes("blocked") &&
				!error.message.includes(sampleCredential),
		);
});

async function journalRenderer(
	fixture: Awaited<ReturnType<typeof repositoryFixture>>,
) {
	const { directory, run } = fixture;
	const draft = join(fixture.root, "draft.md");
	await writeFile(draft, "## Summary\n\nTyped delivery.");
	const journalFile = join(fixture.root, `${run.id}.json`);
	const result = (head: string) => ({
		actor: "agent",
		conditions: "/Users/example/private/evidence.txt",
		criterionId: "AC-1",
		id: "evidence-1",
		observedAt: new Date().toISOString(),
		result: "pass",
		revision: { ...run.revision, head },
		schemaVersion: 1,
		source: "https://example.com/private-observation",
	});
	const render = () =>
		spawnSync(
			"bun",
			[
				cli,
				"pr-verification",
				"render",
				"--root",
				directory,
				"--base",
				run.revision.base,
				"--evidence-dir",
				fixture.root,
				"--body-file",
				draft,
				"--repo",
				run.repo,
				"--journal",
				fixture.root,
				"--run",
				run.id,
			],
			{ cwd: directory, encoding: "utf8" },
		);
	return { journalFile, render, result, run };
}

test("projects a current typed observation without private journal content", async () => {
	const fixture = await repositoryFixture();
	try {
		const { journalFile, render, result, run } = await journalRenderer(fixture);
		await writeFile(
			journalFile,
			JSON.stringify({
				run: { ...run, evidence: [result(run.revision.head)] },
			}),
		);
		const current = render();
		assert.equal(current.status, 0, current.stderr);
		assert.match(
			current.stdout,
			/Observation for AC-1 \| Pass \| Recorded agent observation/,
		);
		assert.doesNotMatch(current.stdout, /private|example\.com/);
		const observed = result(run.revision.head);
		const failed = {
			...observed,
			id: "evidence-2",
			observedAt: "2025-01-01T00:00:00.000Z",
			result: "fail",
		};
		await writeFile(
			journalFile,
			JSON.stringify({ run: { ...run, evidence: [failed, observed] } }),
		);
		assert.match(
			render().stdout,
			/Pass \| Recorded agent observation · Earlier attempts — Fail × 1/,
		);
		await writeFile(
			journalFile,
			JSON.stringify({
				run: {
					...run,
					evidence: [{ ...failed, observedAt: observed.observedAt }, observed],
				},
			}),
		);
		assert.match(
			render().stdout,
			/Blocked \| Simultaneous observations.*Fail × 1/,
		);
		const pass = { ...observed, observedAt: "2025-01-01T00:00:00Z" };
		for (const evidence of [
			[pass, failed],
			[failed, pass],
		]) {
			await writeFile(
				journalFile,
				JSON.stringify({ run: { ...run, evidence } }),
			);
			assert.match(
				render().stdout,
				/Blocked \| Simultaneous observations.*Fail × 1/,
			);
		}
		await writeFile(
			journalFile,
			JSON.stringify({ run: { ...run, evidence: [result("a".repeat(40))] } }),
		);
		assert.match(
			render().stdout,
			/Observation for AC-1 \| Pending \| Current observation due/,
		);
	} finally {
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("PR observations surface outstanding acceptance requirements without private details", async () => {
	const fixture = await repositoryFixture();
	try {
		const { journalFile, render, result, run } = await journalRenderer(fixture);
		const criterion = run.criteria[0];
		const verification = { expected: "ok", recipe: "build" };
		const criteria = [
			{ ...criterion, authority: "human", id: "human" },
			{ ...criterion, id: "recipe", verification },
			{ ...criterion, environment: "staging", id: "environment" },
			{ ...criterion, id: "future" },
			{ ...criterion, id: "artifact", verification },
			{
				...criterion,
				id: "review",
				independentReview: { producer: "private-name" },
			},
			{ ...criterion, authority: "human", id: "accepted" },
		];
		const receipt = {
			digest: "a".repeat(64),
			id: randomUUID(),
			recipe: "build",
		};
		const evidence = criteria.map(({ id }) => ({
			...result(run.revision.head),
			criterionId: id,
			id,
			...(id === "future" && { observedAt: "2999-01-01T00:00:00Z" }),
			...(id === "artifact" && { receipt }),
			...(id === "environment" && { environment: "private-development" }),
			...(id === "accepted" && {
				acceptedBy: "private-reviewer",
				actor: "human",
			}),
		}));
		await writeFile(
			journalFile,
			JSON.stringify({ run: { ...run, criteria, evidence } }),
		);
		const rendered = render();
		assert.equal(rendered.status, 0, rendered.stderr);
		assert.match(
			rendered.stdout,
			/human \| Blocked \| Agent reported a pass.*named reviewer/,
		);
		assert.match(
			rendered.stdout,
			/recipe \| Blocked \| Agent reported a pass.*executed recipe receipt required/,
		);
		assert.match(
			rendered.stdout,
			/environment \| Blocked \| Agent reported a pass.*required environment/,
		);
		assert.match(
			rendered.stdout,
			/future \| Blocked \| Agent reported a pass.*in the future/,
		);
		assert.match(
			rendered.stdout,
			/artifact \| Blocked \| Recipe build.*verification receipt/,
		);
		assert.match(
			rendered.stdout,
			/review \| Blocked \| Agent reported a pass.*review/,
		);
		assert.match(
			rendered.stdout,
			/accepted \| Pass \| Recorded human observation/,
		);
		assert.doesNotMatch(rendered.stdout, /private|example\.com/);
		assert(!rendered.stdout.includes(receipt.id));
	} finally {
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("PR summaries credit only a current independent review and omit the private decision", async () => {
	const fixture = await repositoryFixture();
	try {
		const { journalFile, render, result, run } = await journalRenderer(fixture);
		run.criteria[0].independentReview = { producer: "private-name" };
		const shared = { revision: run.revision, runId: run.id, schemaVersion: 1 };
		const assignment = {
			...shared,
			access: "read",
			deadline: "2999-01-01T00:00:00Z",
			decision: {
				before: "integrating",
				criterionId: "AC-1",
				id: "private-check",
				interaction: "one-shot",
				required: true,
				review: true,
			},
			id: randomUUID(),
			output: "Review verdict",
			question: "Does this satisfy acceptance?",
			resources: [],
			role: "evidence-checker",
			stopConditions: ["Unavailable source"],
		};
		const source = "https://example.com/private-check";
		const reviewed = {
			...shared,
			assignmentId: assignment.id,
			checks: [{ name: "Acceptance", result: "pass", source }],
			gaps: [],
			review: { reviewer: "private-reviewer", verdict: "pass" },
			sources: [source],
			status: "completed",
			summary: "Private review",
		};
		const stale = { ...run.revision, head: "a".repeat(40) };
		const renderReview = async (
			review: typeof reviewed,
			revision = run.revision,
		) => {
			await writeFile(
				journalFile,
				JSON.stringify({
					delegations: [
						{ assignment: { ...assignment, revision }, result: review },
					],
					run: { ...run, evidence: [result(run.revision.head)] },
				}),
			);
			return render();
		};
		for (const revision of [run.revision, stale]) {
			const rendered = await renderReview({ ...reviewed, revision }, revision);
			assert.equal(rendered.status, 0, rendered.stderr);
			assert.match(
				rendered.stdout,
				revision === run.revision ? /AC-1 \| Pass/ : /AC-1 \| Blocked/,
			);
			assert.doesNotMatch(rendered.stdout, /private/i);
		}
		for (const invalid of [
			{ ...reviewed, revision: stale },
			{ ...reviewed, assignmentId: randomUUID() },
			{ ...reviewed, runId: randomUUID() },
			{ ...reviewed, checks: [] },
			{ ...reviewed, sources: [] },
			{ ...reviewed, review: { ...reviewed.review, reviewer: "private-name" } },
		]) {
			const rejected = await renderReview(invalid);
			assert.equal(rejected.status, 1);
			assert.equal(rejected.stdout, "");
			assert.doesNotMatch(rejected.stderr, /private/i);
		}
	} finally {
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("renders one section without changing author text outside its markers", () => {
	const revision = { base: "a".repeat(40), head: "b".repeat(40) };
	const text = "## Summary\n\nPreserve this.\n";
	const first = verificationBody(text, revision, [
		{
			label: "Lean | <tag>",
			link: "https://github.com/example/repo/actions/runs/10",
			result: "Theorem and 40 vectors",
			status: "pass",
		},
	]);
	const withNotes = `${first}\n## Review\n\nKeep these notes.\n`;
	const second = verificationBody(withNotes, revision, [
		{
			label: "Lean",
			result: "Setup unavailable",
			status: "blocked",
		},
	]);
	assert.ok(first.startsWith(text));
	assert.equal(publishedSummaryBase(first, revision.head), revision.base);
	assert.throws(
		() => publishedSummaryBase(first, revision.base),
		/selected PR head/,
	);
	assert.throws(
		() => publishedSummaryBase(first + first, revision.head),
		/ambiguous verification markers/,
	);
	assert.match(first, /Lean &#124; &#60;tag&#62; \| Pass/);
	assert.match(first, /Theorem and 40 vectors · \[Evidence\]/);
	assert.ok(second.endsWith("\n## Review\n\nKeep these notes.\n"));
	assert.equal(second.match(/## Verification/g)?.length, 1);
	assert.match(second, /Lean \| Blocked/);
	assert.doesNotMatch(second, /40 vectors/);
	assert.throws(
		() => verificationBody(first + first, revision, []),
		/ambiguous verification markers/,
	);
	const identity =
		"<!-- umpire-tracking:01234567-89ab-cdef-0123-456789abcdef -->";
	assert.ok(
		verificationBody(`${text}\n${identity}`, revision, []).endsWith(
			`\n\n${identity}`,
		),
	);
	const currentIdentity = identity.replace("umpire-tracking", "local-record");
	assert.ok(
		verificationBody(`${text}\n${currentIdentity}`, revision, []).endsWith(
			`\n\n${currentIdentity}`,
		),
	);
});

test("publication requires one visible summary with checks for this revision", () => {
	const revision = { base: "a".repeat(40), head: "b".repeat(40) };
	const preview = verificationBody("", revision, []);
	const draft = verificationBody("~~~md\n## Verification\n~~~", revision, [
		{ label: "Browser", result: "Runner unavailable", status: "blocked" },
		{ label: "CI", result: "Starts after publication", status: "pending" },
	]);
	assert.equal(
		publishedSummaryBase(draft.replaceAll("\n", "\r\n"), revision.head),
		revision.base,
	);
	for (const body of [
		"Draft without a summary",
		draft.replace(revision.base, "a".repeat(64)),
		draft.replace(revision.base, "a".repeat(41)),
		preview,
		draft.replace(/\| Browser [\s\S]*?<!--/, "<!--"),
		draft.replace("Runner unavailable", ""),
		draft.replace("Starts after publication", ""),
		draft.replace("| Browser |", "|  |"),
		draft.replace("| Blocked |", "| Done |"),
		draft.replace("| Check |", "| Test |"),
		`${draft}\n## Verification\n`,
		`~~~\n${draft.slice(draft.indexOf("<!--"))}~~~\n`,
	]) {
		assert.throws(
			() => publishedSummaryBase(body, revision.head),
			/verification summary/i,
		);
	}
});

test("records exact SHA-256 local results and combines them with an exact GitHub PR snapshot", async () => {
	const scratch = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-pr-verification-")),
	);
	try {
		const root = join(scratch, "repo");
		const evidence = join(scratch, "evidence");
		const bin = join(scratch, "bin");
		await Promise.all([mkdir(root), mkdir(evidence), mkdir(bin)]);
		const git = (...args: string[]) => {
			const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
			assert.equal(result.status, 0, result.stderr);
			return result.stdout.trim();
		};
		git("init", "--quiet", "--object-format=sha256");
		git("config", "user.email", "fixture@example.test");
		git("config", "user.name", "Fixture");
		git(
			"-c",
			"core.hooksPath=/dev/null",
			"commit",
			"--allow-empty",
			"-qm",
			"base",
		);
		const base = git("rev-parse", "HEAD");
		git(
			"-c",
			"core.hooksPath=/dev/null",
			"commit",
			"--allow-empty",
			"-qm",
			"change",
		);
		const head = git("rev-parse", "HEAD");
		assert.equal(head.length, 64);
		const draft = join(scratch, "draft.md");
		await writeFile(draft, "## Summary\n\nA revision-bound test.");
		const cliArgs = (action: string, ...args: string[]) => [
			cli,
			"pr-verification",
			action,
			"--root",
			root,
			"--base",
			base,
			"--evidence-dir",
			evidence,
			...args,
		];
		const env = {
			...process.env,
			GIT_DIR: join(root, "unrelated-git"),
			PATH: bin + delimiter + process.env.PATH,
		};
		const run = (action: string, ...args: string[]) =>
			spawnSync("bun", cliArgs(action, ...args), {
				cwd: root,
				encoding: "utf8",
				env,
			});
		const local = (id: string, label: string, source: string) =>
			run("run", "--id", id, "--label", label, "--", "bun", "-e", source);
		assert.equal(
			local(
				"lean",
				"Lean",
				'if (process.env.GIT_DIR) process.exit(1); console.log("private output")',
			).status,
			0,
		);
		assert.equal(local("tlc", "TLC", "process.exit(7)").status, 1);
		assert.equal(
			run(
				"run",
				"--id",
				"browser",
				"--label",
				"Browser",
				"--",
				join(bin, "unavailable"),
			).status,
			1,
		);
		assert.equal(
			run(
				"record",
				"--id",
				"visual",
				"--label",
				"Visual",
				"--status",
				"skipped",
				"--result",
				"No visible changes",
			).status,
			0,
		);
		assert.equal(
			run(
				"record",
				"--id",
				"release",
				"--label",
				"Release smoke",
				"--status",
				"pending",
			).status,
			0,
		);
		const render = () => run("render", "--body-file", draft);
		assert.notEqual(
			run(
				"record",
				"--id",
				"missing",
				"--label",
				"Missing",
				"--status",
				"blocked",
			).status,
			0,
		);
		await writeFile(draft, "Evidence in /Users/private/project");
		const held = render();
		assert.notEqual(held.status, 0);
		assert.equal(held.stdout, "");
		assert.doesNotMatch(held.stderr, /\/Users\/private/);
		const digest = /review digest ([a-f0-9]{64})/.exec(held.stderr)?.[1];
		assert.ok(digest, held.stderr);
		const reviewed = () =>
			run("render", "--body-file", draft, "--reviewed", digest);
		assert.equal(reviewed().status, 0);
		await writeFile(draft, "Changed evidence in /Users/private/project");
		assert.notEqual(reviewed().status, 0);
		assert.notEqual(
			run(
				"record",
				"--id",
				"held",
				"--label",
				"Held",
				"--status",
				"pending",
				"--reviewed",
				digest,
			).status,
			0,
		);
		await writeFile(draft, "## Summary\n\nA revision-bound test.");
		const initial = render();
		assert.equal(initial.status, 0, initial.stderr);
		const body = initial.stdout.toString();
		assert.match(body, /Lean \| Pass \| Command passed/);
		assert.match(body, /TLC \| Fail \| Command exited with status 7/);
		assert.match(body, /Browser \| Blocked \| Command could not start/);
		assert.match(body, /Visual \| Skipped \| No visible changes/);
		assert.match(body, /Release smoke \| Pending \| No completion recorded/);
		assert.equal(publishedSummaryBase(body, head), base);
		assert.doesNotMatch(body, /private output|umpire-pr-verification-/);
		assert.ok(body.includes(head));
		assert.ok(body.includes(base));
		assert.equal(local("tlc", "TLC", "process.exit(0)").status, 0);
		assert.match(
			render().stdout.toString(),
			/TLC \| Pass \| Command passed · Earlier attempts — Fail × 1/,
		);
		const older = spawn(
			"bun",
			cliArgs(
				"run",
				"--id",
				"concurrent",
				"--label",
				"Concurrent",
				"--",
				"bun",
				"-e",
				'console.log("started"); await Bun.sleep(2000)',
			),
			{ cwd: root, env },
		);
		const olderExit = new Promise((resolve) => older.once("exit", resolve));
		await new Promise((resolve) => older.stdout.once("data", resolve));
		assert.equal(
			local("concurrent", "Concurrent", "process.exit(8)").status,
			1,
		);
		assert.equal(await olderExit, 0);
		assert.match(
			render().stdout,
			/Concurrent \| Fail \| Command exited with status 8/,
		);

		const joinedArgs = cliArgs(
			"run",
			"--id",
			"joined",
			"--label",
			"Joined",
			"--inputs",
			"a".repeat(64),
			"--",
			"bun",
			"-e",
			"console.log('started');await Bun.sleep(1400)",
		);
		const active = spawn("bun", joinedArgs, { cwd: root, env });
		const done = new Promise((resolve) => active.once("exit", resolve));
		await new Promise((resolve) => active.stdout.once("data", resolve));
		const joined = spawnSync("bun", joinedArgs, {
			cwd: root,
			encoding: "utf8",
			env,
			timeout: 10000,
		});
		assert.equal(await done, 0);
		assert.equal(joined.status, 0, joined.stderr);
		assert.equal(joined.stdout, "");
		assert.match(joined.stderr, /Joining[\s\S]*Reused/);
		const controlled = (
			input: string,
			source = "console.log(42)",
			extra: string[] = [],
		) =>
			run(
				"run",
				"--id",
				"frozen",
				"--label",
				"Frozen",
				"--inputs",
				input.repeat(64),
				...extra,
				"--",
				"bun",
				"-e",
				source,
			);
		assert.match(controlled("a").stdout, /42/);
		const reused = controlled("a");
		assert.equal(reused.status, 0, reused.stderr);
		assert.equal(reused.stdout, "");
		assert.match(reused.stderr, /Reused/);
		assert.match(controlled("b").stdout, /42/);
		assert.equal(controlled("b", "process.exit(2)").status, 1);
		assert.match(controlled("b").stderr, /previous result/);
		assert.match(
			controlled("b", "console.log(42)", [
				"--repeat-reason",
				"Corrected fixture",
			]).stdout,
			/42/,
		);
		const snapshot = {
			baseRefOid: base,
			body: `${body}\n## Maintainer notes\n\nPreserve this remote edit.\n`,
			headRefOid: head,
			statusCheckRollup: [
				{
					__typename: "CheckRun",
					conclusion: "SUCCESS",
					detailsUrl: "https://github.com/example/repo/actions/runs/10/job/12",
					name: "Verify",
					status: "COMPLETED",
				},
				{
					__typename: "StatusContext",
					context: "Deployment",
					state: "PENDING",
					targetUrl: "https://unrelated.example/run",
				},
			],
			url: "https://github.com/example/repo/pull/42",
		};
		const snapshotPath = join(scratch, "snapshot.json");
		await writeFile(snapshotPath, JSON.stringify(snapshot));
		await writeFile(
			join(bin, "gh"),
			`#!/bin/sh\nexec cat ${JSON.stringify(snapshotPath)}\n`,
			{ mode: 0o700 },
		);
		const remote = () => run("render", "--repo", "example/repo", "--pr", "42");
		const refreshed = remote();
		const refreshedBody = refreshed.stdout.toString();
		assert.equal(refreshed.status, 0, refreshed.stderr);
		assert.match(refreshedBody, /CI · Verify \| Pass/);
		assert.match(refreshedBody, /CI · Deployment \| Pending/);
		assert.match(refreshedBody, /actions\/runs\/10>/);
		assert.doesNotMatch(refreshedBody, /unrelated.example/);
		assert.ok(refreshedBody.endsWith("Preserve this remote edit.\n"));
		assert.equal(refreshedBody.match(/## Verification/g)?.length, 1);
		await writeFile(
			snapshotPath,
			JSON.stringify({ ...snapshot, headRefOid: base }),
		);
		assert.match(
			remote().stderr.toString(),
			/pull request or its revision changed/,
		);
		await writeFile(
			snapshotPath,
			JSON.stringify({ ...snapshot, statusCheckRollup: [] }),
		);
		assert.match(
			remote().stdout.toString(),
			/GitHub CI \| Not reported \| No check runs reported/,
		);

		const directory = join(evidence, `${head}-${base}`);
		const leanName = (await readdir(directory)).find((name) =>
			name.startsWith("lean."),
		);
		assert.ok(leanName);
		const receipt = join(directory, leanName);
		const recorded = JSON.parse(await readFile(receipt, "utf8"));
		const tied = join(
			directory,
			`lean.${leanName.split(".")[1]}.${randomUUID()}.json`,
		);
		await writeFile(tied, JSON.stringify(recorded));
		assert.match(render().stdout, /Lean \| Blocked \| Simultaneous attempts/);
		await rm(tied);
		await writeFile(receipt, JSON.stringify({ ...recorded, head: base }));
		assert.match(
			render().stderr.toString(),
			/receipt belongs to a different revision/,
		);
		git(
			"-c",
			"core.hooksPath=/dev/null",
			"commit",
			"--allow-empty",
			"-qm",
			"replacement",
		);
		assert.match(render().stdout.toString(), /No check results are recorded/);
		assert.doesNotMatch(render().stdout.toString(), /Lean \| Pass/);
		await writeFile(join(root, "dirty.txt"), "untracked");
		assert.match(render().stderr.toString(), /clean worktree root/);
	} finally {
		await rm(scratch, { force: true, recursive: true });
	}
});
