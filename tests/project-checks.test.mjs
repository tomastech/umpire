import assert from "node:assert/strict";
import child from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { createChecks, optIn } from "../runtime/delivery/pr-checks.mjs";
import { verificationWorkflow } from "../runtime/delivery/verification-workflow.mjs";

const profile = {
	allowSkipped: ["Web / lint"],
	baseBranch: "pilot",
	repo: "example/catalog",
	required: ["Web / test"],
	workflows: { API: ["test"], Web: ["test", "lint", "UI | demo"] },
};
const head = "1".repeat(40);
const base = "2".repeat(40);
const body = `${optIn}

<!-- umpire:verification:start -->
## Verification

Head \`${head}\` · base \`${base}\`

| Check | Status | Result |
| --- | --- | --- |
| Local | Pass | Command passed |
<!-- umpire:verification:end -->`;
const event = {
	repository: { default_branch: "master", full_name: profile.repo },
	workflow_run: {
		event: "pull_request",
		head_repository: { full_name: profile.repo },
		head_sha: head,
		id: 42,
		pull_requests: [{ base: { ref: "pilot" }, number: 7 }],
	},
};
function check(workflow, name, conclusion = "SUCCESS") {
	return {
		checkSuite: {
			app: { slug: "github-actions" },
			workflowRun: {
				databaseId: workflow === "Web" ? 42 : 51,
				event: "pull_request",
				workflow: { name: workflow },
			},
		},
		conclusion,
		name,
		status: "COMPLETED",
	};
}

test("the project updater queries, refreshes and reads back only the selected destination", (t) => {
	const checks = createChecks(profile);
	const nodes = [
		check("Web", "test"),
		check("API", "test", "FAILURE"),
		check("Web", "UI | demo"),
		check("Web", "lint", "SKIPPED"),
		check("Unknown", "untrusted"),
	];
	const pr = {
		baseRefName: "master",
		baseRefOid: base,
		body,
		commits: {
			nodes: [
				{
					commit: {
						oid: head,
						statusCheckRollup: {
							contexts: { nodes, totalCount: nodes.length },
						},
					},
				},
			],
		},
		headRefOid: head,
		headRepository: { nameWithOwner: profile.repo },
		number: 7,
		state: "OPEN",
	};
	let writes = 0;
	const mock = t.mock.method(
		child,
		"execFileSync",
		(program, args, options) => {
			assert.equal(program, "gh");
			if (args[3] === "graphql") {
				assert.ok(
					args.includes("owner=example") &&
						args.includes("name=catalog") &&
						args.includes("number=7"),
				);
				assert.match(args.at(-1), /repository\(owner:\$owner,name:\$name\)/);
				return JSON.stringify({ data: { repository: { pullRequest: pr } } });
			}
			if (args[3] === "repos/example/catalog/issues/7") return '{"id":7}';
			if (args[3]?.startsWith("repos/example/catalog/git/matching-refs/"))
				return "[]";
			assert.deepEqual(args.slice(3), [
				"--method",
				"PATCH",
				"repos/example/catalog/pulls/7",
				"--input",
				"-",
			]);
			writes++;
			pr.body = JSON.parse(options.input).body;
		},
	);
	syncBuiltinESMExports();
	t.after(() => {
		mock.mock.restore();
		syncBuiltinESMExports();
	});
	assert.throws(() => checks.inspect(7), /Wrong or incomplete/);
	pr.baseRefName = "pilot";
	assert.equal(checks.postRun(event), "updated");
	assert.equal(checks.postRun(event), "unchanged");
	assert.equal(writes, 1);
	assert.match(
		pr.body,
		/CI · API \/ test \| Fail .*example\/catalog\/actions\/runs\/51/,
	);
	assert.match(
		pr.body,
		/CI · Web \/ test \| Pass .*example\/catalog\/actions\/runs\/42/,
	);
	assert.match(pr.body, /CI · UI &#124; demo/);
	assert.doesNotMatch(pr.body, /untrusted|tomastech/);
	assert.equal(checks.refresh(pr.body, pr, []), body);
	assert.deepEqual(
		checks
			.classify(nodes)
			.filter((r) => r.blocking)
			.map((r) => r.key),
		["API / test"],
	);
	assert.throws(
		() => checks.classify([{ context: "Web / test", state: "SUCCESS" }]),
		/producer/,
	);
	assert.equal(
		createChecks({ ...profile, baseBranch: "master" }).postRun(event),
		"ignored",
	);
	assert.equal(
		createChecks({ ...profile, repo: "example/other" }).postRun(event),
		"ignored",
	);
});

test("configured skippable jobs wait for an explicit skip and honor stricter rules", () => {
	const { classify } = createChecks(profile);
	const key = "Web / lint";
	const row = (jobs, policy) =>
		classify(jobs, policy).find((r) => r.key === key);
	const skipped = check("Web", "lint", "SKIPPED");
	assert.equal(row([]).blocking, true);
	assert.equal(row([skipped]).blocking, false);
	assert.equal(row([skipped], { required: [key] }).blocking, true);
	assert.equal(row([{ ...skipped, isRequired: true }]).blocking, true);
	assert.equal(
		row([check("Web", "lint", "FAILURE")], { optional: [key] }).blocking,
		true,
	);
});

test("the generated workflow includes only trusted check settings and runs only from the default branch", (t) => {
	const yaml = verificationWorkflow({
		...profile,
		local: { unit: ["Private command"] },
		releaseWorkflows: ["private.yml"],
	});
	assert.match(yaml, /workflows: \["API","Web"\]/);
	assert.match(yaml, /github.repository == 'example\/catalog'/);
	assert.match(yaml, /ref: \$\{\{ github.sha \}\}/);
	assert.match(yaml, /node \.github\/umpire\/pr-checks.mjs/);
	assert.doesNotMatch(
		yaml,
		/private|pull_request_target|download-artifact|secrets\.|contents: write/i,
	);
	const config = yaml.match(/UMPIRE_CHECKS_PROFILE: >-\n +(.+)/)[1];
	assert.deepEqual(JSON.parse(config), profile);
	assert.throws(() => verificationWorkflow({ ...profile, workflows: {} }));
	assert.throws(() =>
		verificationWorkflow({
			...profile,
			workflows: { "${{ inputs.workflow }}": ["unit"] },
		}),
	);
	const dir = mkdtempSync(join(tmpdir(), "project-checks-"));
	t.after(() => rmSync(dir, { force: true, recursive: true }));
	const file = join(dir, "event.json");
	writeFileSync(
		file,
		JSON.stringify({
			...event,
			workflow_run: {
				...event.workflow_run,
				head_repository: { full_name: "fork/catalog" },
			},
		}),
	);
	const run = (extra) =>
		child.spawnSync(process.execPath, ["runtime/delivery/pr-checks.mjs"], {
			encoding: "utf8",
			env: {
				GITHUB_EVENT_NAME: "workflow_run",
				GITHUB_EVENT_PATH: file,
				GITHUB_REF: "refs/heads/master",
				GITHUB_REPOSITORY: profile.repo,
				PATH: "",
				UMPIRE_CHECKS_PROFILE: config,
				...extra,
			},
		});
	assert.equal(run().stdout.trim(), "ignored");
	assert.equal(run({ GITHUB_REF: "refs/heads/pilot" }).status, 1);
	assert.equal(run({ GITHUB_REPOSITORY: "example/other" }).status, 1);
	assert.equal(run({ UMPIRE_CHECKS_PROFILE: "" }).status, 1);
});
