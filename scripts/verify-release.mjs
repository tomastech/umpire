import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { nextRelease } from "./release.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const [base, bump = "patch", ...extra] = process.argv.slice(2);
assert.equal(
	extra.length,
	0,
	"Usage: verify-release.mjs BASE_SHA [patch|minor|major]",
);
assert.match(base ?? "", /^[a-f0-9]{40}$/, "Supply the fetched main commit");
assert.equal(
	git("rev-parse", "--show-prefix").trim(),
	"",
	"Run at the project root",
);
assert.equal(
	git("status", "--porcelain", "--untracked-files=normal"),
	"",
	"Release checkout must be clean",
);
const head = git("rev-parse", "HEAD").trim();
const tree = git("rev-parse", "HEAD^{tree}").trim();
git("merge-base", "--is-ancestor", base, head);
assert.equal(
	git("diff", "--no-renames", "--name-status", base, head),
	"M\tpackage.json\n",
	"Release must modify only package.json",
);
assert.equal(git("diff", "--summary", base, head), "", "File metadata changed");

const original = git("show", `${base}:package.json`);
const current = git("show", `${head}:package.json`);
const { contents, version } = nextRelease(original, bump);
assert.ok(
	current === contents && JSON.parse(current).version === version,
	`Expected only the package version to change to ${version}`,
);

execFileSync("bun", ["run", "build"], { stdio: "inherit" });
for (const path of [
	"build.json",
	"plugin.json",
	".claude-plugin/plugin.json",
]) {
	const metadata = JSON.parse(readFileSync(`dist/plugin/${path}`, "utf8"));
	assert.equal(metadata.version, version, path);
	if (path === "build.json") {
		assert.deepEqual(metadata.sourceRevision, { head, tree });
	}
}
const tests = spawnSync(
	"bun",
	[
		"test",
		"--timeout",
		"30000",
		"--test-name-pattern",
		"packaged manifests|packaged MCP server runs outside checkout|copied transport exposes",
		"./runtime/tests/plugin.test.ts",
		"./runtime/tests/scoped-server.test.ts",
	],
	{ encoding: "utf8" },
);
if (tests.error) throw tests.error;
process.stdout.write(tests.stdout);
process.stderr.write(tests.stderr);
assert.equal(tests.status, 0, "Focused package tests failed");
assert.match(tests.stderr, /^\s*3 pass$/m, "All three package tests must run");
execFileSync("bun", ["scripts/verify-directories.mjs"], { stdio: "inherit" });
assert.equal(git("rev-parse", "HEAD").trim(), head, "Release head changed");
assert.equal(
	git("status", "--porcelain", "--untracked-files=normal"),
	"",
	"Release checkout changed",
);
console.log(JSON.stringify({ base, head, tree, version }));
