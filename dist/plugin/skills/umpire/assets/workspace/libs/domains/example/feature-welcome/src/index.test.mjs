import assert from "node:assert/strict";
import { test } from "node:test";
import { welcome } from "./index.mjs";

test("the domain feature handles a blank name", () => {
	assert.equal(welcome(" "), "Hello, world!");
});
