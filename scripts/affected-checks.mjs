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

const screenshot = /^docs\/umpire(?:-[a-z0-9]+)+\.png$/;
export function readmeImage(path) {
	return (
		screenshot.test(path) ||
		path === "docs/umpire.png" ||
		path === "docs/releases/1.3.0/live-preview.png" ||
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
		let packaged = false;
		let added = false;
		for (let i = 0; i < changes.length; i += 2) {
			const path = changes[i + 1];
			if (
				/^:000000 100644 0+ [a-f0-9]+ A$/.test(changes[i]) &&
				screenshot.test(path)
			)
				added = true;
			else if (!/^:100644 100644 [a-f0-9]+ [a-f0-9]+ M$/.test(changes[i]))
				return "full";
			if (files.has(path)) scopes.add("verification");
			else if (path === "README.md" || readmeImage(path)) {
				scopes.add("docs");
				packaged = true;
			} else if (
				path === "AGENTS.md" ||
				/^docs\/(?!lifecycle\/)(?:[\w-]+\/)*[\w-]+\.md$/.test(path)
			)
				scopes.add("docs");
			else return "full";
		}
		if (added && !changes.includes("README.md")) return "full";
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
				bun("run", "check");
				bun("scripts/check-references.mjs");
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
