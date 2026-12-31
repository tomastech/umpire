import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { basename, delimiter } from "node:path";
import { testPlan, unitBrowsers } from "./test-domains.mjs";

const commit = /^[0-9a-f]{40}$/;
const git = (...args) =>
	execFileSync("git", args, {
		encoding: "utf8",
		stdio: "pipe",
		timeout: 10000,
	});
const verification = [
	"verify-local",
	"verification-plan",
	"verification-tools",
	"check-decisions",
];
const tests = [...verification, "check-comparison", "formal-results"].map(
	(name) => `runtime/tests/${name}.test.ts`,
);
const files = new Set([
	...verification.map((name) => `runtime/${name}.ts`),
	...tests,
]);
const releaseHelpers = new Set([
	"scripts/release-flow.mjs",
	"scripts/release-flow/distribution.mjs",
	"tests/release-flow.test.mjs",
	"tests/release-progress.test.mjs",
]);

const screenshot = /^docs\/umpire(?:-[a-z0-9]+)+\.png$/;
const releaseFile = /^docs\/releases\/\d+\.\d+\.\d+\/[\w-]+\.(?:md|png)$/;
const mapping = ".umpire/github-project";
const siteFiles = new Set(
	[
		"README.md",
		"index.html",
		"styles.css",
		"docs.js",
		"examples.js",
		"en.json",
		"fr.json",
		"lt.json",
		"build.mjs",
		"guides.mjs",
		"locales.mjs",
		"pages.mjs",
		"social.mjs",
		"languages.spec.mjs",
		"site.spec.mjs",
	].map((file) => `apps/docs/${file}`),
);
const siteImage =
	/^apps\/docs\/(?:(?:art|screens)\/[\w-]+\.webp|social\/(?:fr\/|lt\/)?[\w-]+\.jpg)$/;
export const copiedDocs = ["INSTALL.md", "PRIVACY.md", "SECURITY.md"];

export async function checkProjectMapping(base, head) {
	if (!git("diff", "--name-only", base, head, "--", mapping)) return;
	const { planGithubProject } = await import("../runtime/project-config.ts");
	const project = await planGithubProject(".umpire", "github", undefined);
	assert.ok(
		project.value,
		"Expected a valid GitHub Project URL in .umpire/github-project",
	);
}

export function releaseScreenshot(path) {
	return path.endsWith(".png") && releaseFile.test(path);
}

export function readmeImage(path) {
	return (
		screenshot.test(path) ||
		path === "docs/umpire.png" ||
		releaseScreenshot(path) ||
		path === "plugin/assets/umpire-dashboard.png"
	);
}

function selection(base, head) {
	if (!commit.test(base) || !(head === "HEAD" || commit.test(head)))
		return "full";
	try {
		git("merge-base", "--is-ancestor", base, head);
		const changes = git(
			"diff",
			"--no-renames",
			"--no-ext-diff",
			"--ignore-submodules=none",
			"--raw",
			"-z",
			base,
			head,
			"--",
		).split("\0");
		if (changes.pop() !== "" || changes.length % 2 !== 0) return "full";
		const scopes = new Set();
		const paths = [];
		const release = changes.some((file) => releaseHelpers.has(file));
		let packaged = false;
		let addedScreenshot = false;
		for (let i = 0; i < changes.length; i += 2) {
			const path = changes[i + 1];
			const site = siteFiles.has(path) || siteImage.test(path);
			const guide =
				/^docs\/(?!lifecycle\/)(?:[\w-]+\/)*[\w-]+\.md$/.test(path) ||
				(path.endsWith(".md") && releaseFile.test(path));
			if (/^:000000 100644 0+ [a-f0-9]+ A$/.test(changes[i])) {
				if (screenshot.test(path)) addedScreenshot = true;
				else if (
					!site &&
					!guide &&
					!releaseScreenshot(path) &&
					path !== mapping
				)
					return "full";
			} else if (!/^:100644 100644 [a-f0-9]+ [a-f0-9]+ M$/.test(changes[i]))
				return "full";
			if (
				release &&
				(releaseHelpers.has(path) ||
					path === "docs/release-flow.md" ||
					path === "docs/development.md")
			)
				scopes.add("release-helper");
			else if (site) scopes.add("site");
			else if (files.has(path)) scopes.add("verification");
			else if (
				path === "README.md" ||
				copiedDocs.includes(path) ||
				readmeImage(path)
			) {
				scopes.add("docs");
				packaged = true;
			} else if (path === "AGENTS.md" || path === mapping || guide)
				scopes.add("docs");
			else paths.push(path);
		}
		if (paths.length) return scopes.size ? "full" : (testPlan(paths) ?? "full");
		if (addedScreenshot && !changes.includes("README.md")) return "full";
		if (packaged && scopes.size === 1) return "packaged-docs";
		return scopes.size === 1 ? [...scopes][0] : "full";
	} catch {
		return "full";
	}
}

export function affectedChecks(base, head) {
	const selected = selection(base, head);
	return typeof selected === "string" ? selected : "domains";
}

export function affectedScope(base, head) {
	return publicScope(affectedChecks(base, head));
}

function publicScope(checks) {
	return checks === "packaged-docs" || checks === "site" ? "docs" : checks;
}

export async function runDomains(plan) {
	const started = performance.now();
	const report = (line) => {
		console.log(line);
		if (process.env.GITHUB_STEP_SUMMARY)
			appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
	};
	const run = (command, args, env = process.env) =>
		execFileSync(command, args, { env, stdio: "inherit" });
	const engines = ["chromium", "webkit"].filter(
		(engine) => plan[engine].length,
	);
	const install = [...new Set([...unitBrowsers(plan), ...engines])];
	report(`### Affected tests for ${plan.domains.join(", ")}`);
	for (const group of ["runtime", "node", "python", "chromium", "webkit"]) {
		const files = plan[group];
		report(`- ${group} (${files.length}) ${files.join(", ")}`);
	}
	if (process.env.GITHUB_ACTIONS && install.length)
		run("bun", ["x", "--no-install", "playwright", "install", ...install]);
	for (const task of ["check", "typecheck", "build"]) run("bun", ["run", task]);
	if (plan.domains.includes("claims")) run("bun", ["run", "verify:operations"]);
	const runtime = plan.runtime.length
		? Bun.spawn(
				[
					"bun",
					"test",
					"--parallel=3",
					"--timeout=30000",
					...plan.runtime.map((path) => `./${path}`),
				],
				{ stderr: "inherit", stdout: "inherit" },
			)
		: undefined;
	try {
		if (plan.node.length) run("node", ["--test", ...plan.node]);
		if (plan.python.length)
			run(
				"python3",
				[
					"-B",
					"-m",
					"unittest",
					...plan.python.map((path) => basename(path, ".py")),
				],
				{
					...process.env,
					PYTHONPATH: ["tests", process.env.PYTHONPATH]
						.filter(Boolean)
						.join(delimiter),
				},
			);
	} finally {
		if (runtime) assert.equal(await runtime.exited, 0, "Runtime tests failed");
	}
	if (engines.length)
		run("bun", [
			"x",
			"--no-install",
			"playwright",
			"test",
			"--workers=2",
			...engines.map((engine) => `--project=${engine}`),
			...new Set(
				engines.flatMap((engine) =>
					plan[engine].map((path) => `${path.replaceAll(".", "\\.")}$`),
				),
			),
		]);
	report(
		`\nAffected checks passed in ${((performance.now() - started) / 1000).toFixed(1)} s.`,
	);
}

if (import.meta.main) {
	const [base, action, ...extra] = process.argv.slice(2);
	assert.ok(
		commit.test(base) && (!action || action === "--run") && !extra.length,
		"Usage: bun scripts/affected-checks.mjs BASE_SHA [--run]",
	);
	assert.equal(
		git("rev-parse", "--show-prefix").trim(),
		"",
		"Run at the project root",
	);
	const head = git("rev-parse", "HEAD").trim();
	const dirty = () =>
		git(
			"status",
			"--porcelain",
			"--untracked-files=normal",
			"--ignore-submodules=none",
		);
	const selected = dirty() ? "full" : selection(base, head);
	const scope = typeof selected === "string" ? selected : "domains";
	console.log(publicScope(scope));
	if (action) {
		const bun = (...args) => execFileSync("bun", args, { stdio: "inherit" });
		if (scope === "full") {
			bun("run", "typecheck");
			bun("run", "test");
			bun("x", "--no-install", "playwright", "test");
			bun("run", "verify:lean");
			bun("run", "verify:tla");
		} else {
			execFileSync("git", ["diff", "--check", base, head, "--"], {
				stdio: "inherit",
			});
			if (scope === "domains") await runDomains(selected);
			else if (scope === "packaged-docs")
				bun("scripts/verify-packaged-content.mjs", base);
			else if (scope === "docs" || scope === "site") {
				await checkProjectMapping(base, head);
				bun("run", "check");
				bun("scripts/check-references.mjs");
				if (scope === "site") {
					if (process.env.GITHUB_ACTIONS)
						bun(
							"x",
							"--no-install",
							"playwright",
							"install",
							"chromium",
							"webkit",
						);
					bun("apps/docs/build.mjs");
					for (const engine of ["chromium", "webkit"])
						bun(
							"x",
							"--no-install",
							"playwright",
							"test",
							"--config",
							"apps/docs",
							"--forbid-only",
							"--browser",
							engine,
							"--output",
							"dist/site-results",
						);
				}
			} else if (scope === "release-helper") {
				bun("run", "check");
				bun("run", "typecheck");
				bun("scripts/check-references.mjs");
				bun("run", "pack");
				bun(
					"test",
					"--timeout=30000",
					"runtime/tests/publication.test.ts",
					"runtime/tests/publication-git.test.ts",
				);
				execFileSync(
					"node",
					[
						"--test",
						"tests/release-flow.test.mjs",
						"tests/release-progress.test.mjs",
						"tests/project-release.test.mjs",
						"tests/release.test.mjs",
						"tests/benchmark-release.test.mjs",
					],
					{ stdio: "inherit" },
				);
			} else {
				bun("run", "check");
				bun("run", "typecheck");
				bun("run", "build");
				bun("test", "--timeout=30000", ...tests);
			}
			assert.equal(dirty(), "", "Checkout changed during verification");
		}
		assert.equal(
			git("rev-parse", "HEAD").trim(),
			head,
			"Revision changed during verification",
		);
	}
}
