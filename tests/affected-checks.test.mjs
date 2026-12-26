import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { affectedScope } from "../scripts/affected-checks.mjs";

test("only modifications to a single known group select focused verification", (t) => {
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
	for (const dir of ["docs/lifecycle", "runtime/tests", "scripts"])
		mkdirSync(dir, { recursive: true });
	const docs = "docs/development.md",
		source = "runtime/verify-local.ts",
		unit = "runtime/tests/check-comparison.test.ts";
	for (const file of [
		docs,
		source,
		unit,
		"AGENTS.md",
		"docs/lifecycle/plan.md",
		"runtime/service.ts",
	])
		writeFileSync(file, "before\n");
	writeFileSync(
		"package.json",
		JSON.stringify({ scripts: { check: "bun --version" } }),
	);
	writeFileSync(
		"scripts/check-references.mjs",
		'import {writeFileSync} from "node:fs"; writeFileSync("unexpected", "changed");',
	);
	const base = commit();
	const command = fileURLToPath(
		new URL("../scripts/affected-checks.mjs", import.meta.url),
	);
	const cli = (...args) =>
		execFileSync("bun", [command, base, ...args], {
			encoding: "utf8",
			stdio: "pipe",
		}).trim();
	assert.equal(affectedScope(base, "HEAD"), "full");
	writeFileSync(docs, "changed\n");
	writeFileSync("AGENTS.md", "changed\n");
	const docHead = commit();
	assert.equal(cli(), "docs");
	assert.throws(() => cli("--run"), /Checkout changed during verification/);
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
	for (const file of [
		"docs/lifecycle/plan.md",
		"runtime/service.ts",
		"docs/added.md",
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
});
