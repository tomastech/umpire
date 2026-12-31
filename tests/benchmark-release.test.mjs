import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, matchesGlob } from "node:path";
import { test } from "node:test";
import { testPlan } from "../scripts/test-domains.mjs";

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

test("CI selects the project Node version before switching to historical revisions", () => {
	const root = new URL("../", import.meta.url);
	const version = readFileSync(new URL(".node-version", root), "utf8").trim();
	assert.match(version, /^26\.\d+\.\d+$/);
	const formal = JSON.parse(readFileSync(new URL(".umpire/formal.json", root)));
	assert.equal(formal["verify:operations"].tool, `Node ${version}`);
	for (const file of readdirSync(new URL(".github/workflows/", root))) {
		if (!file.endsWith(".yml")) continue;
		for (const { steps = [] } of Object.values(
			workflow(file.slice(0, -4)).jobs,
		)) {
			for (const [index, step] of steps.entries()) {
				if (!step.uses?.startsWith("actions/setup-node@")) continue;
				assert.equal(step.with["node-version-file"], ".node-version", file);
				assert.equal(step.with["node-version"], undefined, file);
				assert.ok(
					!steps.slice(0, index).some((s) => s.run?.includes("git switch")),
					file,
				);
			}
		}
	}
});

test("benchmarks require manual dispatch and release timing stays independent", () => {
	for (const name of ["benchmarks", "release-benchmarks", "benchmark-readme"]) {
		assert.deepEqual(
			Object.keys(workflow(name).on),
			["workflow_dispatch"],
			name,
		);
	}
	const agents = workflow("benchmark-agents");
	assert.deepEqual(Object.keys(agents.on).sort(), [
		"workflow_call",
		"workflow_dispatch",
	]);
	assert.match(
		agents.jobs.compare.if,
		/github.event_name == 'workflow_dispatch'/,
	);
	assert.match(agents.jobs.compare.if, /github.ref == 'refs\/heads\/main'/);
	const timer = workflow("hotfix-budget");
	assert.deepEqual(timer.on.release.types, ["published"]);
	assert.doesNotMatch(JSON.stringify(timer), /benchmarks?\//);
	assert.match(
		workflow("benchmark-readme").jobs.refresh.if,
		/github.ref == 'refs\/heads\/main'/,
	);
});

test("manual release measurement targets the published tag and preserves existing assets", () => {
	const draft = workflow("release");
	assert.doesNotMatch(JSON.stringify(draft), /benchmark|umpire-agents/);
	assert.match(JSON.stringify(draft), /scripts\/verify-release\.mjs/);
	assert.match(JSON.stringify(draft), /scripts\/pack\.mjs/);
	const steps = draft.jobs.draft.steps;
	const gate = steps.findIndex((step) =>
		step.run?.includes("claude plugin validate dist/plugin"),
	);
	assert.ok(
		gate > 0 &&
			gate < steps.findIndex((step) => step.run?.includes("gh release create")),
	);
	for (const required of [
		"--profile directory --strict",
		"bun run test:claude",
		"bun run test:codex",
		"umpire-openai-",
	])
		assert.ok(steps[gate].run.includes(required), required);
	assert.match(
		readFileSync("scripts/verify-release.mjs", "utf8"),
		/scripts\/verify-directories\.mjs/,
	);
	const published = workflow("release-benchmarks");
	assert.match(published.env.TAG, /^\$\{\{ inputs\.tag \}\}$/);
	assert.equal(published.on.workflow_dispatch.inputs.tag.required, true);
	assert.equal(published.permissions.contents, "read");
	const { measure, agents, attach } = published.jobs;
	assert.match(measure.if, /github.ref == 'refs\/heads\/main'/);
	const run = measure.steps.find((s) => s.run?.includes("report.mjs")).run;
	assert.match(
		run,
		/git switch --detach "\$RELEASE_SHA"[\s\S]*report\.mjs --release/,
	);
	assert.match(agents.with.revision, /needs\.measure\.outputs\.revision/);
	assert.equal(agents.uses, "./.github/workflows/benchmark-agents.yml");
	assert.equal(attach.permissions.contents, "write");
	assert.equal(attach.steps[0].with.ref, "main");
	assert.deepEqual(attach.needs, ["measure", "agents"]);
	assert.doesNotMatch(JSON.stringify(attach), /--clobber/);
});

test("npm publication requires a reviewed stable release from main", (t) => {
	const draft = JSON.stringify(workflow("release"));
	assert.match(draft, /umpire-npm-/);
	assert.doesNotMatch(draft, /npm publish|id-token/);
	const npm = workflow("npm");
	assert.deepEqual(Object.keys(npm.on), ["workflow_dispatch"]);
	const { publish } = npm.jobs;
	assert.match(publish.if, /github.ref == 'refs\/heads\/main'/);
	assert.equal(publish.environment, "npm");
	assert.deepEqual(Object.entries(publish.permissions).sort(), [
		["contents", "read"],
		["id-token", "write"],
	]);
	assert.match(
		publish.steps.at(-1).run,
		/npm publish \.\/umpire.tgz --access public --ignore-scripts --provenance/,
	);
	const verify = publish.steps.at(-2).run;
	assert.doesNotMatch(verify, /npm publish/);
	const cwd = mkdtempSync(join(tmpdir(), "umpire-release-"));
	t.after(() => rmSync(cwd, { force: true, recursive: true }));
	const git = (...args) =>
		execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
	const save = (file, data) =>
		writeFileSync(join(cwd, file), JSON.stringify(data));
	const version = "1.0.0";
	save("package.json", { version });
	git("init", "-q");
	git("add", "package.json");
	git(
		"-c",
		"user.name=Tester",
		"-c",
		"user.email=test@example.com",
		"-c",
		"commit.gpgsign=false",
		"commit",
		"-qm",
		"fixture",
	);
	git("tag", "v1.0.0");
	mkdirSync(join(cwd, "package"));
	save("package/package.json", {
		name: "@tomastech/umpire",
		publishConfig: { access: "public" },
		version,
	});
	const head = git("rev-parse", "HEAD");
	const tree = git("rev-parse", "HEAD^{tree}");
	const check = (revision, overrides = {}) => {
		save("package/build.json", {
			sourceRevision: { head: revision, tree },
			version,
		});
		execFileSync("tar", ["-czf", "umpire.tgz", "package"], { cwd });
		const digest = createHash("sha256")
			.update(readFileSync(join(cwd, "umpire.tgz")))
			.digest("hex");
		const release = {
			assets: [{ digest: `sha256:${digest}`, name: "umpire-npm-1.0.0.tgz" }],
			isDraft: false,
			isPrerelease: false,
			tagName: "v1.0.0",
		};
		return spawnSync(
			"bash",
			[
				"-eo",
				"pipefail",
				"-c",
				`
gh() {
  case "$2" in
    view) echo "$RELEASE" ;;
    download) if [[ -n "$CORRUPT" ]]; then echo changed >> umpire.tgz; fi ;;
    *) exit 1 ;;
  esac
}
${verify}`,
			],
			{
				cwd,
				encoding: "utf8",
				env: {
					GITHUB_SHA: head,
					PATH: process.env.PATH,
					RELEASE: JSON.stringify({
						...release,
						isDraft: Boolean(overrides.DRAFT),
					}),
					RUNNER_TEMP: cwd,
					SHA256: digest,
					TAG: "v1.0.0",
					...overrides,
				},
			},
		);
	};
	const valid = check(head);
	assert.equal(valid.status, 0, valid.stderr);
	for (const invalid of [
		{ TAG: "v1.0.0-rc" },
		{ GITHUB_SHA: "0".repeat(40) },
		{ DRAFT: "yes" },
		{ SHA256: "0".repeat(64) },
		{ CORRUPT: "yes" },
	])
		assert.notEqual(check(head, invalid).status, 0, JSON.stringify(invalid));
	assert.notEqual(check("0".repeat(40)).status, 0);
});

test("local suites share a build and hosted verification splits both heavy jobs", () => {
	const root = JSON.parse(
		readFileSync(new URL("../package.json", import.meta.url)),
	);
	const runtime = JSON.parse(
		readFileSync(new URL("../runtime/package.json", import.meta.url)),
	);
	const { boundaries } = root.nx.targets;
	assert.equal(boundaries.cache, true);
	assert.deepEqual(boundaries.outputs, []);
	assert.deepEqual(
		boundaries.inputs.filter((item) => typeof item === "string"),
		[
			"{workspaceRoot}/**/*",
			"!{workspaceRoot}/docs/**/*.md",
			"!{workspaceRoot}/README.md",
		],
	);
	assert.equal(runtime.nx.targets.test.cache, undefined);
	for (const target of ["test", "typecheck"]) {
		assert.ok(
			root.scripts[target].includes(`nx run-many -t ${target} --parallel=2`),
		);
	}
	for (const project of [root, runtime]) {
		assert.deepEqual(project.nx.targets.test.dependsOn, [
			{ projects: ["plugin"], target: "build" },
		]);
	}
	assert.equal(
		runtime.nx.targets.test.command,
		"bun test --parallel=3 --timeout=30000 ./runtime/tests/",
	);
	const { jobs } = workflow("verify");
	assert.equal(
		jobs.runtime.steps.at(-1).run,
		"bun x --no-install nx run runtime:test",
	);
	assert.equal(jobs.suite.steps.at(-1).run, "bun run test --exclude=runtime");
	const shards = [jobs.browser, jobs["browser-2"]];
	assert.deepEqual(
		shards.map((job) => job.env.SHARD),
		[1, 2],
	);
	for (const { steps } of shards) {
		assert.equal(
			steps.find((step) => step.id === "playwright").run,
			'bun x --no-install playwright test --workers=2 --shard="$SHARD/2"',
		);
		assert.equal(steps.at(-1).with.name, `playwright-report-\${{ env.SHARD }}`);
	}
});

test("onboarding follows shipped entry points and package inputs", () => {
	const paths = workflow("onboarding").on.pull_request.paths;
	const included = (path) =>
		paths.reduce((enabled, rule) => {
			const excluded = rule.startsWith("!");
			return matchesGlob(path, excluded ? rule.slice(1) : rule)
				? !excluded
				: enabled;
		}, false);
	for (const path of [
		"runtime/tests/plugin.test.ts",
		"apps/sandbox/site.ts",
		"apps/docs/guides.mjs",
	])
		assert.equal(included(path), false, path);
	for (const path of [
		"runtime/cli.ts",
		"apps/dashboard/main.ts",
		"apps/sandbox/package.json",
		"bun.lock",
	])
		assert.equal(included(path), true, path);
});

test("the final gate requires all selected jobs, even on failure or cancellation", () => {
	const { jobs } = workflow("verify");
	const { plan, verify, suite } = jobs;
	const parallel = ["browser", "browser-2", "formal", "runtime", "suite"];
	assert.deepEqual(verify.needs.sort(), [...parallel, "plan"].sort());
	assert.match(verify.if, /always/);
	for (const name of parallel) {
		const job = jobs[name];
		assert.equal(job.needs, "plan");
		assert.match(job.if, /scope == 'full'/);
	}
	const focused = plan.steps.find(
		(step) => step.name === "Run affected checks",
	);
	assert.equal(focused.run, 'bun scripts/affected-checks.mjs "$BASE" --run');
	for (const scope of ["docs", "verification", "release-helper", "domains"])
		assert.ok(focused.if.includes(JSON.stringify(scope)));
	const selector = plan.steps.find((step) => step.id === "plan").run;
	assert.ok(
		selector.includes(
			'git diff --quiet "$BASE" HEAD -- scripts runtime/publication.ts .github bunfig.toml',
		),
	);
	const leaves = readdirSync(new URL("../scripts/", import.meta.url), {
		recursive: true,
	})
		.map((file) => `scripts/${file.replaceAll("\\", "/")}`)
		.filter((file) => file !== "scripts/release.mjs" && testPlan([file]));
	assert.deepEqual(
		Array.from(
			selector.matchAll(/':\(exclude\)([^']+)'/g),
			(match) => match[1],
		).sort(),
		["package.json", ...leaves.sort()],
	);
	assert.match(
		selector,
		/exclude\)scripts\/release-flow\.mjs.*exclude\)scripts\/release-flow\/distribution\.mjs'; then\s+unset GH_TOKEN\s+bun --no-env-file scripts\/verification-scope\.mjs/,
	);
	const commands = suite.steps.map((step) => step.run);
	const install = commands.indexOf(
		"bun x --no-install playwright install chromium",
	);
	assert.ok(
		install >= 0 &&
			install < commands.indexOf("bun run test --exclude=runtime"),
	);
	const check = (scope, status, overrides = {}) =>
		spawnSync("bash", ["-ec", verify.steps[0].run], {
			env: {
				BROWSER: status,
				BROWSER_2: status,
				FORMAL: status,
				GITHUB_EVENT_NAME: "pull_request",
				PLAN: "success",
				RUNTIME: status,
				SCOPE: scope,
				SUITE: status,
				...overrides,
			},
		}).status;
	assert.equal(check("full", "success"), 0);
	for (const status of ["failure", "skipped", "cancelled"]) {
		for (const job of [
			"PLAN",
			"SUITE",
			"RUNTIME",
			"BROWSER",
			"BROWSER_2",
			"FORMAL",
		])
			assert.notEqual(check("full", "success", { [job]: status }), 0);
	}
	for (const scope of [
		"docs",
		"verification",
		"release-helper",
		"domains",
		"patch",
		"minor",
		"major",
	]) {
		assert.equal(check(scope, "skipped"), 0);
		assert.notEqual(check(scope, "skipped", { PLAN: "failure" }), 0);
	}
	assert.notEqual(
		check("domains", "skipped", { GITHUB_EVENT_NAME: "push" }),
		0,
	);
	for (const status of ["success", "failure", "cancelled"])
		assert.notEqual(check("domains", "skipped", { SUITE: status }), 0);
	assert.notEqual(check("delivered", "skipped"), 0);
	assert.equal(check("delivered", "skipped", { GITHUB_EVENT_NAME: "push" }), 0);
	assert.notEqual(check("", "skipped"), 0);
	assert.equal(
		workflow("onboarding").jobs["first-action"].if,
		"needs.scope.outputs.checks != 'patch'",
	);
});
