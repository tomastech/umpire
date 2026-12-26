import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";

function workflow(name) {
	return JSON.parse(
		execFileSync(
			"bun",
			[
				"--no-env-file",
				"-e",
				"console.log(JSON.stringify(Bun.YAML.parse(await Bun.stdin.text())))",
			],
			{
				input: readFileSync(
					new URL(`../.github/workflows/${name}.yml`, import.meta.url),
				),
			},
		),
	);
}

test("measurement runs only after publication and README refresh waits for success", () => {
	const draft = workflow("release");
	assert.doesNotMatch(JSON.stringify(draft), /benchmark|umpire-agents/);
	assert.match(JSON.stringify(draft), /scripts\/verify-release\.mjs/);
	assert.match(JSON.stringify(draft), /scripts\/pack\.mjs/);
	const published = workflow("release-benchmarks");
	assert.deepEqual(published.on.release.types, ["published"]);
	assert.equal(published.on.workflow_dispatch.inputs.tag.required, true);
	assert.equal(published.permissions.contents, "read");
	const { measure, agents, attach } = published.jobs;
	assert.match(measure.if, /!github.event.release.prerelease/);
	const run = measure.steps.find((s) => s.run?.includes("report.mjs")).run;
	assert.match(
		run,
		/git switch --detach "\$RELEASE_SHA"[\s\S]*report\.mjs --release/,
	);
	assert.match(agents.with.revision, /needs\.measure\.outputs\.revision/);
	assert.match(
		workflow("benchmark-agents").jobs.compare.if,
		/inputs.revision == github.sha/,
	);
	assert.equal(attach.permissions.contents, "write");
	assert.equal(attach.steps[0].with.ref, "main");
	assert.deepEqual(attach.needs, ["measure", "agents"]);
	assert.doesNotMatch(JSON.stringify(attach), /--clobber/);
	const readme = workflow("benchmark-readme");
	assert.deepEqual(readme.on.workflow_run.workflows, [published.name]);
	assert.match(readme.jobs.refresh.if, /workflow_run.conclusion == 'success'/);
});

test("the final gate requires all selected jobs, even on failure or cancellation", () => {
	const { plan, verify, suite, browser, formal } = workflow("verify").jobs;
	assert.deepEqual(verify.needs.sort(), ["browser", "formal", "plan", "suite"]);
	assert.match(verify.if, /always/);
	for (const job of [suite, browser, formal]) {
		assert.equal(job.needs, "plan");
		assert.match(job.if, /scope == 'full'/);
	}
	assert.match(JSON.stringify(plan), /affected-checks/);
	const commands = suite.steps.map((step) => step.run);
	const install = commands.indexOf(
		"bun x --no-install playwright install chromium",
	);
	assert.ok(install >= 0 && install < commands.indexOf("bun run test"));
	const check = (scope, status, overrides = {}) =>
		spawnSync("bash", ["-ec", verify.steps[0].run], {
			env: {
				BROWSER: status,
				FORMAL: status,
				GITHUB_EVENT_NAME: "pull_request",
				PLAN: "success",
				SCOPE: scope,
				SUITE: status,
				...overrides,
			},
		}).status;
	assert.equal(check("full", "success"), 0);
	for (const status of ["failure", "skipped", "cancelled"]) {
		for (const job of ["PLAN", "SUITE", "BROWSER", "FORMAL"])
			assert.notEqual(check("full", "success", { [job]: status }), 0);
	}
	for (const scope of ["docs", "verification", "patch", "minor", "major"]) {
		assert.equal(check(scope, "skipped"), 0);
		assert.notEqual(check(scope, "skipped", { PLAN: "failure" }), 0);
	}
	assert.notEqual(check("delivered", "skipped"), 0);
	assert.equal(check("delivered", "skipped", { GITHUB_EVENT_NAME: "push" }), 0);
	assert.notEqual(check("", "skipped"), 0);
	assert.equal(workflow("benchmarks").on.pull_request, undefined);
	assert.equal(
		workflow("onboarding").jobs["first-action"].if,
		"needs.scope.outputs.checks != 'patch'",
	);
});
