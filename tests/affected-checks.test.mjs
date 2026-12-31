import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { affectedChecks, affectedScope } from "../scripts/affected-checks.mjs";
import { testPlan, unitBrowsers } from "../scripts/test-domains.mjs";

test("each test file selects its runner and all applicable browser projects", () => {
	for (const [directory, pattern, runner] of [
		["runtime/tests", /\.test\.[cm]?[jt]s$/, "runtime"],
		["tests", /\.test\.mjs$/, "node"],
		["tests", /^test_.*\.py$/, "python"],
		["tests/e2e", /\.spec\.ts$/, "chromium"],
	]) {
		const files = readdirSync(directory).filter((name) => pattern.test(name));
		assert.ok(files.length);
		for (const file of files) {
			const path = `${directory}/${file}`;
			const plan = testPlan([path]);
			assert.ok(plan?.domains.length, path);
			const native = file === "native-dashboard-appearance.spec.ts";
			assert.ok(plan[native ? "webkit" : runner].includes(path), path);
			assert.equal(
				plan.webkit.includes(path),
				native || file === "sandbox.spec.ts",
				path,
			);
			if (native) assert.deepEqual(plan.chromium, []);
			if (runner === "python") continue;
			const imports = ts.preProcessFile(readFileSync(path, "utf8"), true, true);
			for (const { fileName } of imports.importedFiles) {
				const source = fileName.startsWith("@umpire/runtime/")
					? `${fileName.replace("@umpire/runtime/", "runtime/")}.ts`
					: posix.join(directory, fileName);
				const impact = testPlan([source]);
				if (impact)
					assert.ok(
						Object.values(impact).flat().includes(path),
						`${source} must cover ${path}`,
					);
			}
		}
	}
});

test("user action changes exercise the packaged cards, release and guide lifecycle", () => {
	const plan = testPlan(["runtime/user-actions.ts"]);
	assert.ok(plan.runtime.includes("runtime/tests/user-actions.test.ts"));
	assert.ok(
		plan.runtime.includes("runtime/tests/verification-library.test.ts"),
	);
	assert.ok(plan.chromium.includes("tests/e2e/dashboard.spec.ts"));
	assert.ok(plan.node.includes("tests/release-progress.test.mjs"));
});

test("claim and publication changes keep integration coverage without UI journeys", () => {
	const paths = ["scripts/claim.py", "runtime/publication-git.ts"];
	const plan = testPlan(paths);
	assert.ok(plan.python.includes("tests/test_claim.py"));
	assert.ok(plan.runtime.includes("runtime/tests/publication-git.test.ts"));
	assert.ok(plan.node.includes("tests/pr-flow-integration.test.mjs"));
	assert.deepEqual(plan.chromium, []);
	assert.deepEqual(plan.webkit, []);
	assert.deepEqual(plan, testPlan([paths[1], paths[0], paths[1]]));
	assert.equal(testPlan([...paths, "runtime/service.ts"]), undefined);
	assert.equal(testPlan(["scripts/browser_helpers.mjs"]), undefined);
});

test("guide, appearance and sandbox changes preserve independent browser coverage", () => {
	const guide = testPlan(["runtime/ui/web-guide-input.ts"]);
	assert.ok(guide.chromium.includes("tests/e2e/web-guide.spec.ts"));
	assert.deepEqual(guide.webkit, ["tests/e2e/sandbox.spec.ts"]);
	assert.deepEqual(testPlan(["tests/e2e/web-guide.spec.ts"]).webkit, []);
	assert.ok(
		testPlan(["runtime/web-guide-preview.ts"]).runtime.includes(
			"runtime/tests/publication-git.test.ts",
		),
	);
	assert.equal(testPlan(["runtime/ui/web-guide-library.ts"]).webkit.length, 2);
	const auth = testPlan(["runtime/tests/verify-auth.test.ts"]);
	assert.ok(unitBrowsers(auth).includes("chromium"));
	assert.deepEqual(auth.chromium, []);
	const mixed = testPlan(["runtime/ui/dashboard.ts", "apps/sandbox/site.ts"]);
	assert.ok(mixed.chromium.includes("tests/e2e/dashboard.spec.ts"));
	assert.ok(mixed.chromium.includes("tests/e2e/pull-request.spec.ts"));
	assert.ok(mixed.chromium.includes("tests/e2e/sandbox.spec.ts"));
	assert.deepEqual(mixed.webkit, [
		"tests/e2e/native-dashboard-appearance.spec.ts",
		"tests/e2e/sandbox.spec.ts",
	]);
});

test("only changes to a single known group select focused verification", (t) => {
	const before = process.cwd();
	const root = mkdtempSync(join(tmpdir(), "umpire-affected-"));
	process.chdir(root);
	t.after(() => {
		process.chdir(before);
		rmSync(root, { force: true, recursive: true });
	});
	const git = (...args) =>
		execFileSync("git", args, { encoding: "utf8" }).trim();
	git("init", "-q");
	git("config", "user.name", "Umpire Fixture");
	git("config", "user.email", "test@example.invalid");
	function commit() {
		git("add", "-A");
		git("commit", "-qm", "fixture");
		return git("rev-parse", "HEAD");
	}
	const docs = "docs/development.md",
		source = "runtime/verify-local.ts",
		unit = "runtime/tests/check-comparison.test.ts";
	for (const file of [
		docs,
		source,
		unit,
		"AGENTS.md",
		"INSTALL.md",
		"PRIVACY.md",
		"README.md",
		"SECURITY.md",
		"docs/umpire.png",
		"docs/umpire-delivery.png",
		"plugin/assets/umpire-dashboard.png",
		"plugin/assets/umpire.png",
		"docs/lifecycle/plan.md",
		"runtime/service.ts",
		"scripts/claim.py",
		"tests/e2e/sandbox.spec.ts",
		"runtime/tests/core.test.ts",
	]) {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, "before\n");
	}
	mkdirSync(".umpire");
	writeFileSync(
		"package.json",
		JSON.stringify({
			scripts: {
				build: "bun --version",
				check: "bun --version",
				typecheck: "bun --version",
			},
		}),
	);
	writeFileSync(
		"scripts/check-references.mjs",
		'import {writeFileSync} from "node:fs"; writeFileSync("unexpected", "changed");',
	);
	const base = commit();
	const command = fileURLToPath(
		new URL("../scripts/affected-checks.mjs", import.meta.url),
	);
	const cli = (start = base, ...args) =>
		execFileSync("bun", [command, start, ...args], {
			encoding: "utf8",
			env: { ...process.env, GITHUB_STEP_SUMMARY: "" },
			stdio: "pipe",
		}).trim();
	assert.equal(affectedScope(base, "HEAD"), "full");
	mkdirSync("apps/docs/art", { recursive: true });
	writeFileSync("apps/docs/index.html", "page");
	writeFileSync("apps/docs/art/proof.webp", "picture");
	const site = commit();
	assert.equal(affectedChecks(base, site), "site");
	assert.equal(cli(), "docs");
	writeFileSync("apps/docs/index.html", "new page");
	assert.equal(affectedChecks(site, commit()), "site");
	writeFileSync("apps/docs/package.json", "{}");
	assert.equal(affectedScope(base, commit()), "full");
	rmSync("apps/docs/package.json");
	writeFileSync(source, "shared");
	assert.equal(affectedScope(base, commit()), "full");
	writeFileSync(source, "before\n");
	rmSync("apps/docs", { recursive: true });
	commit();
	writeFileSync("scripts/claim.py", "changed\n");
	writeFileSync("tests/e2e/sandbox.spec.ts", "changed\n");
	assert.equal(cli(), "full");
	const combined = commit();
	assert.equal(affectedScope(base, combined), "domains");
	writeFileSync("scripts/claim.py", "before\n");
	writeFileSync("tests/e2e/sandbox.spec.ts", "before\n");
	const core = "runtime/tests/core.test.ts";
	writeFileSync(
		core,
		'import { test } from "bun:test"; test("selected", () => {});',
	);
	const passing = commit();
	assert.match(
		cli(base, "--run"),
		/runtime \(1\) runtime\/tests\/core.test.ts/,
	);
	writeFileSync(core, 'throw Error("selected failure");');
	commit();
	assert.throws(() => cli(passing, "--run"), /Runtime tests failed/);
	writeFileSync(core, "before\n");
	commit();
	writeFileSync(docs, "changed\n");
	writeFileSync("AGENTS.md", "changed\n");
	const docHead = commit();
	assert.equal(cli(), "docs");
	assert.equal(affectedChecks(base, docHead), "docs");
	assert.throws(
		() => cli(base, "--run"),
		/Checkout changed during verification/,
	);
	assert.equal(cli(), "full");
	rmSync("unexpected");
	writeFileSync(source, "changed\n");
	writeFileSync(unit, "changed\n");
	const verified = commit();
	assert.equal(affectedScope(docHead, verified), "verification");
	assert.equal(affectedScope(base, verified), "full");
	assert.equal(affectedScope(verified, docHead), "full");
	assert.equal(affectedScope("f".repeat(40), verified), "full");
	git("update-index", "--chmod=+x", source);
	git("commit", "-qm", "mode change");
	assert.equal(affectedScope(verified, "HEAD"), "full");
	git("restore", source);
	const releases = "docs/releases";
	for (const version of ["1.0.0", "12.34.56"]) {
		const dir = `${releases}/${version}`;
		mkdirSync(dir, { recursive: true });
		const parent = git("rev-parse", "HEAD");
		writeFileSync(`${dir}/README.md`, "![Preview](new-view.png)\n");
		const guide = commit();
		assert.equal(affectedChecks(parent, guide), "docs");
		const image = `${dir}/new-view.png`;
		writeFileSync(image, "added");
		const added = commit();
		assert.equal(affectedChecks(guide, added), "packaged-docs");
		writeFileSync(image, "updated");
		assert.equal(affectedChecks(added, commit()), "packaged-docs");
	}
	for (const file of ["docs/added.md", `${releases}/1.0.0/notes.md`]) {
		const parent = git("rev-parse", "HEAD");
		writeFileSync(file, "guide\n");
		assert.equal(affectedChecks(parent, commit()), "docs", file);
	}
	for (const file of ["INSTALL.md", "PRIVACY.md", "SECURITY.md"]) {
		const parent = git("rev-parse", "HEAD");
		writeFileSync(file, "updated\n");
		assert.equal(affectedChecks(parent, commit()), "packaged-docs", file);
	}
	for (const file of [
		"docs/lifecycle/plan.md",
		"docs/lifecycle/added.md",
		`${releases}/1.0.0/script.js`,
		`${releases}/1.0.0/active.svg`,
		`${releases}/unversioned.png`,
		"runtime/service.ts",
		".umpire/project.md",
		".umpire/config.json",
	]) {
		const parent = git("rev-parse", "HEAD");
		writeFileSync(file, "after\n");
		assert.equal(affectedScope(parent, commit()), "full");
	}
	const parent = git("rev-parse", "HEAD");
	renameSync(docs, "docs/other.md");
	const renamed = commit();
	assert.equal(affectedScope(parent, renamed), "full");
	symlinkSync("other.md", docs);
	const linked = commit();
	rmSync(docs);
	symlinkSync("added.md", docs);
	assert.equal(affectedScope(linked, commit()), "full");
	const beforeReadme = git("rev-parse", "HEAD");
	writeFileSync("README.md", "![Filter](docs/umpire-filter.png)\n");
	const readme = commit();
	assert.equal(affectedScope(beforeReadme, readme), "docs");
	assert.equal(affectedChecks(beforeReadme, readme), "packaged-docs");
	const screenshot = "docs/umpire-filter.png";
	writeFileSync(screenshot, "added");
	const added = commit();
	assert.equal(affectedScope(beforeReadme, added), "docs");
	assert.equal(affectedChecks(beforeReadme, added), "packaged-docs");
	assert.equal(affectedScope(readme, added), "full");
	for (const file of [
		"docs/umpire.png",
		"docs/umpire-delivery.png",
		"plugin/assets/umpire-dashboard.png",
		screenshot,
		docs,
	]) {
		writeFileSync(file, "updated");
		assert.equal(affectedScope(added, commit()), "docs", file);
		assert.equal(affectedChecks(added, "HEAD"), "packaged-docs", file);
	}
	const images = git("rev-parse", "HEAD");
	for (const file of [
		"plugin/assets/umpire.png",
		"docs/umpire-filter.svg",
		"docs/other.png",
		"docs/lifecycle/umpire-filter.png",
		"scripts/build.mjs",
		"plugin/package.json",
		".node-version",
		source,
	]) {
		const previous = git("rev-parse", "HEAD");
		writeFileSync(file, "changed again");
		writeFileSync("README.md", file);
		assert.equal(affectedScope(previous, commit()), "full", file);
	}
	assert.equal(affectedScope(added, "HEAD"), "full");
	git("checkout", "-q", "--detach", images);
	git("update-index", "--chmod=+x", screenshot);
	git("commit", "-qm", "executable screenshot");
	assert.equal(affectedScope(images, "HEAD"), "full");
	rmSync(screenshot);
	symlinkSync("umpire.png", screenshot);
	assert.equal(affectedScope(images, commit()), "full");
	rmSync(screenshot);
	assert.equal(affectedScope(images, commit()), "full");
	writeFileSync("scripts/check-references.mjs", "");
	const beforeProject = commit();
	const mapping = ".umpire/github-project";
	writeFileSync(mapping, "https://github.com/users/example/projects/7\n");
	const project = commit();
	assert.equal(affectedChecks(beforeProject, project), "docs");
	assert.match(cli(beforeProject, "--run"), /^docs\b/);
	writeFileSync(mapping, "https://github.com/orgs/team/projects/1\n");
	assert.equal(affectedChecks(project, commit()), "docs");
	assert.match(cli(project, "--run"), /^docs\b/);
	for (const invalid of [
		"https://example.invalid/projects/7",
		"https://github.com/users/example/projects/7".padStart(513, " "),
	]) {
		writeFileSync(mapping, invalid);
		commit();
		assert.throws(() => cli(project, "--run"), /valid GitHub Project URL/);
	}
	writeFileSync("README.md", "packaged change\n");
	assert.equal(affectedChecks(project, commit()), "packaged-docs");
	assert.throws(
		() =>
			execFileSync(
				"bun",
				[join(before, "scripts/verify-packaged-content.mjs"), project],
				{ stdio: "pipe" },
			),
		/valid GitHub Project URL/,
	);
	writeFileSync(source, "shared change\n");
	const mixed = commit();
	assert.equal(affectedScope(project, mixed), "full");
	rmSync(mapping);
	symlinkSync("../README.md", mapping);
	assert.equal(affectedScope(mixed, commit()), "full");
});

test("the release helper scope runs its fixtures and rejects mixed or changed inputs", (t) => {
	const root = mkdtempSync(join(tmpdir(), "umpire-helper-"));
	const cwd = process.cwd();
	t.after(() => {
		process.chdir(cwd);
		rmSync(root, { force: true, recursive: true });
	});
	process.chdir(root);
	const git = (...args) =>
		execFileSync("git", args, { encoding: "utf8" }).trim();
	git("init", "-q");
	git("config", "user.name", "Fixture");
	git("config", "user.email", "fixture@example.invalid");
	const commit = () => {
		git("add", ".");
		git("commit", "-qm", "fixture");
		return git("rev-parse", "HEAD");
	};
	const helpers = [
		"scripts/release-flow.mjs",
		"scripts/release-flow/distribution.mjs",
		"tests/release-flow.test.mjs",
		"tests/release-progress.test.mjs",
	];
	const mixed = [
		".github/workflows/release.yml",
		"scripts/affected-checks.mjs",
		"scripts/pack.mjs",
		"runtime/publication.ts",
		"docs/other.md",
		"README.md",
	];
	for (const file of [
		...helpers,
		...mixed,
		"docs/release-flow.md",
		"docs/development.md",
		"scripts/check-references.mjs",
		"tests/project-release.test.mjs",
		"tests/release.test.mjs",
		"tests/benchmark-release.test.mjs",
		"runtime/tests/publication.test.ts",
		"runtime/tests/publication-git.test.ts",
	]) {
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, "");
	}
	writeFileSync(
		"package.json",
		JSON.stringify({
			scripts: {
				check: "bun --version",
				pack: "bun --version",
				typecheck: "bun --version",
			},
		}),
	);
	const base = commit();
	for (const path of helpers) {
		const previous = git("rev-parse", "HEAD");
		writeFileSync(path, "export {};");
		assert.equal(affectedScope(previous, commit()), "release-helper");
	}
	writeFileSync("docs/development.md", "a");
	writeFileSync("docs/release-flow.md", "b");
	const scoped = commit();
	assert.equal(affectedScope(base, scoped), "release-helper");
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	const run = () =>
		execFileSync(
			"bun",
			[join(cwd, "scripts/affected-checks.mjs"), base, "--run"],
			{ encoding: "utf8", env, stdio: "pipe" },
		);
	assert.match(run(), /^release-helper\b/);
	for (const fixture of [
		"tests/release-flow.test.mjs",
		"tests/release-progress.test.mjs",
	]) {
		writeFileSync(fixture, 'throw Error("broken fixture");');
		assert.equal(affectedScope(base, commit()), "release-helper");
		assert.throws(run, (error) => error.stdout.includes("broken fixture"));
		git("restore", "--source", scoped, fixture);
	}
	for (const path of mixed) {
		writeFileSync(path, "changed");
		assert.equal(affectedScope(base, commit()), "full", path);
		git("restore", "--source", scoped, path);
	}
});
