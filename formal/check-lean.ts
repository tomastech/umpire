import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { observationsPass } from "../runtime/verification.ts";
import { elanExecutable, leanToolchain, toolEnvironment } from "./setup.mjs";

const cwd = import.meta.dir;
const elan = elanExecutable();
const leanArgs = elan ? ["run", await leanToolchain(), "lean"] : [];
const env = toolEnvironment();
const tool = (args: string[]) =>
	spawnSync(elan ?? "lean", [...leanArgs, ...args], {
		cwd,
		encoding: "utf8",
		env,
		timeout: 120000,
	});
const run = tool(["--run", "Verification.lean"]);
if (run.error)
	throw new Error(
		"Lean is required. Install the version pinned in formal/lean-toolchain.",
		{ cause: run.error },
	);
assert.equal(run.status, 0, run.stderr + run.stdout);
const seen = new Set<string>();
for (const line of run.stdout.trim().split("\n")) {
	const match = /^VECTOR ([pfe]*)=(true|false)$/.exec(line);
	assert.ok(match, line);
	const trials = [...match[1]].map((code) => ({
		expected: "x",
		outcome:
			code === "e"
				? { kind: "error" as const, reason: "exit" as const }
				: { actual: code === "p" ? "x" : "y", kind: "observed" as const },
	}));
	assert.equal(observationsPass(trials), match[2] === "true", line);
	assert.equal(seen.has(match[1]), false, line);
	assert.ok(match[1].length <= 3);
	seen.add(match[1]);
}
assert.equal(seen.size, 40);
const temp = await mkdtemp(join(tmpdir(), "umpire-lean-"));
try {
	const source = await readFile(join(cwd, "Verification.lean"), "utf8");
	const mutant = source.replace(
		"trialMatches t && rest.all trialMatches",
		"trialMatches t || rest.all trialMatches",
	);
	assert.notEqual(mutant, source);
	await writeFile(join(temp, "Mutant.lean"), mutant);
	const result = tool([join(temp, "Mutant.lean")]);
	assert.equal(
		result.status,
		1,
		"Broken acceptance rule unexpectedly compiled",
	);
	assert.match(result.stdout + result.stderr, /unsolved goals/);
	console.log(
		"Lean checked the theorem, 40 runtime vectors and the deliberately broken rule.",
	);
} finally {
	await rm(temp, { force: true, recursive: true });
}
