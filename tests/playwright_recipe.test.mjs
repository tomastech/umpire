import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
	mkdtemp,
	readdir,
	readFile,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { runPlaywrightRecipe } from "../skills/verify/assets/playwright-recipe.mjs";

test("the Playwright recipe counts only tests that actually passed on their first attempt", async () => {
	const cwd = await mkdtemp(join(tmpdir(), "umpire-recipe-test-"));
	const recipe = fileURLToPath(
		new URL("../skills/verify/assets/playwright-recipe.mjs", import.meta.url),
	);
	try {
		await symlink(
			fileURLToPath(new URL("../node_modules", import.meta.url)),
			join(cwd, "node_modules"),
			"dir",
		);
		await writeFile(
			join(cwd, "playwright.config.cjs"),
			"module.exports = { retries: 1, workers: 1 };",
		);
		await writeFile(
			join(cwd, "journey.spec.cjs"),
			`
			const { test, expect } = require("@playwright/test");
			test("receipt @umpire-delivery", async () => expect(42).toBe(42));
			test("broken", async () => expect(42).toBe(7));
			test("retry", async ({}, info) => expect(info.retry).toBe(1));
			test.skip("missing", async () => {});
			test.fail("known failure", async () => expect(42).toBe(7));
		`,
		);
		const evidence = join(cwd, "evidence");
		const selected = execFileSync(process.execPath, [recipe, "delivery"], {
			cwd,
			encoding: "utf8",
			env: { ...process.env, UMPIRE_E2E_OUTPUT_DIR: evidence },
		});
		assert.deepEqual(JSON.parse(selected), {
			actual: "1/1 browser checks passed on the first attempt",
		});
		const [trial] = await readdir(evidence);
		const report = JSON.parse(
			await readFile(join(evidence, trial, "report.json"), "utf8"),
		);
		assert.equal(report.stats.expected, 1);
		const frozen = join(cwd, "frozen");
		execFileSync(process.execPath, [recipe, "delivery"], {
			cwd,
			env: {
				...process.env,
				UMPIRE_E2E_OUTPUT_DIR: evidence,
				UMPIRE_VERIFICATION_OUTPUT_DIR: frozen,
			},
		});
		const [frozenTrial] = await readdir(frozen);
		assert.ok(
			(await readdir(join(frozen, frozenTrial))).includes("report.json"),
		);
		assert.deepEqual(await readdir(evidence), [trial]);
		const result = await runPlaywrightRecipe({
			args: [],
			cwd,
			outputDirectory: cwd,
		});
		assert.equal(result.ok, false);
		assert.equal(result.passed, 1);
		assert.equal(result.total, 5);
		await assert.rejects(
			runPlaywrightRecipe({
				args: ["--grep", "nothing-matches", "--pass-with-no-tests"],
				cwd,
				outputDirectory: cwd,
			}),
			/did not complete a test selection/,
		);
	} finally {
		await rm(cwd, { force: true, recursive: true });
	}
});
