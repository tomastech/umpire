import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join } from "node:path";
import { tlcDigest } from "../runtime/tlc.ts";
import { javaExecutable, tlcJarPath, toolEnvironment } from "./setup.mjs";

const jar = process.env.TLA2TOOLS || tlcJarPath;
if (!isAbsolute(jar)) throw new Error("TLA2TOOLS must be an absolute path");
const info = await stat(jar).catch(() => null);
if (!info?.isFile())
	throw new Error(
		`TLC JAR not found at ${jar}. Run bun run setup:formal or set TLA2TOOLS to an existing JAR.`,
	);
if (info.size > 4 * 1024 * 1024) throw new Error("TLC JAR exceeds size limit");
const bytes = await readFile(jar);
if (createHash("sha256").update(bytes).digest("hex") !== tlcDigest)
	throw new Error("TLC JAR checksum mismatch");
const java = javaExecutable();
if (!java) throw new Error("Java is required. Run bun run setup:formal.");
const env = toolEnvironment();

await import("./check-operations.mjs");
const cwd = await mkdtemp(join(tmpdir(), "umpire-tlc-"));
try {
	// Execute the verified bytes even if a shared cache entry is replaced.
	const verified = join(cwd, "tla2tools.jar");
	await writeFile(verified, bytes, { flag: "wx" });
	for (const file of [
		"OperationRecovery.tla",
		"OperationRecovery.cfg",
		"OperationReplay.cfg",
	])
		await cp(new URL(`./${file}`, import.meta.url), join(cwd, file));
	for (const [cfg, broken] of [
		["OperationRecovery.cfg", false],
		["OperationReplay.cfg", true],
	]) {
		const run = spawnSync(
			java,
			[
				"-cp",
				verified,
				"tlc2.TLC",
				"-workers",
				"1",
				"-config",
				cfg,
				"OperationRecovery.tla",
			],
			{ cwd, encoding: "utf8", env, timeout: 120000 },
		);
		if (run.error) throw run.error;
		const output = run.stdout + run.stderr;
		if (broken) {
			assert.notEqual(run.status, 0);
			assert.match(output, /Invariant AtMostOnce is violated/);
			assert.match(output, /Redispatch/);
		} else {
			assert.equal(run.status, 0, output);
			assert.match(output, /No error has been found/);
			const version = /^TLC2 Version (\d+\.\d+(?:\.\d+)?)\s/m.exec(output)?.[1];
			if (version) console.log(`UMPIRE_FORMAL_TOOL=TLC ${version}`);
		}
	}
	console.log(
		"TLC checked the normal model and reported the expected replay counterexample.",
	);
} finally {
	await rm(cwd, { force: true, recursive: true });
}
