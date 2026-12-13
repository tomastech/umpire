import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("the CLI runs the domain feature", () => {
	const entry = fileURLToPath(new URL("./main.mjs", import.meta.url));
	const output = execFileSync(process.execPath, [entry, " Ada "], {
		encoding: "utf8",
	});
	assert.equal(output.trim(), "Hello, Ada!");
});
