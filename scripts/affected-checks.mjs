import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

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

export function affectedChecks(base, head) {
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
		const release = changes.some((file) => releaseHelpers.has(file));
		let packaged = false;
		let addedScreenshot = false;
		for (let i = 0; i < changes.length; i += 2) {
			const path = changes[i + 1];
			const guide =
				/^docs\/(?!lifecycle\/)(?:[\w-]+\/)*[\w-]+\.md$/.test(path) ||
				(path.endsWith(".md") && releaseFile.test(path));
			if (/^:000000 100644 0+ [a-f0-9]+ A$/.test(changes[i])) {
				if (screenshot.test(path)) addedScreenshot = true;
				else if (!guide && !releaseScreenshot(path) && path !== mapping)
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
			else return "full";
		}
		if (addedScreenshot && !changes.includes("README.md")) return "full";
		if (packaged && scopes.size === 1) return "packaged-docs";
		return scopes.size === 1 ? [...scopes][0] : "full";
	} catch {
		return "full";
	}
}

export function affectedScope(base, head) {
	const checks = affectedChecks(base, head);
	return checks === "packaged-docs" ? "docs" : checks;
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
	const scope = dirty() ? "full" : affectedChecks(base, head);
	console.log(scope === "packaged-docs" ? "docs" : scope);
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
			if (scope === "packaged-docs")
				bun("scripts/verify-packaged-content.mjs", base);
			else if (scope === "docs") {
				await checkProjectMapping(base, head);
				bun("run", "check");
				bun("scripts/check-references.mjs");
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
