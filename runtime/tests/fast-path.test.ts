import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { improve } from "../fast-path.ts";

const cli = fileURLToPath(
	new URL("../../dist/plugin/runtime/cli.js", import.meta.url),
);
const candidate = {
	component: "apps/shop",
	expected: "Total matches the fixture.",
	fallback: "Run the full checkout test.",
	id: "cart-total",
	route: "/checkout/cart",
	steps: ["Open the seeded cart."],
	trigger: "Check the seeded cart total",
};
function invoke(args: string[], input?: unknown) {
	return JSON.parse(
		execFileSync("bun", [cli, ...args], {
			encoding: "utf8",
			input: input === undefined ? undefined : JSON.stringify(input),
			stdio: ["pipe", "pipe", "pipe"],
		}),
	);
}
test("a maintenance request selects one current control, fixture, origin and native scenario", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-control-"));
	const other = await mkdtemp(join(tmpdir(), "umpire-other-"));
	const feature = {
		aliases: ["Buy now"],
		control: "Place order",
		environment: "local",
		fixture: "fixture.ts",
		name: "Cart",
		sources: ["cart.ts"],
		tag: "@cart",
		test: "cart.spec.ts",
	};
	try {
		for (const name of ["cart.ts", "fixture.ts", "cart.spec.ts"])
			await writeFile(join(root, name), "@cart");
		await improve(root, { ...candidate, feature }, true);
		const select = (directory: string, env = "local", ...extra: string[]) =>
			invoke([
				"fast-path",
				"--root",
				directory,
				"--control",
				"  BUY  now ",
				"--origin",
				"http://localhost:8000",
				"--environment",
				env,
				...extra,
			]);
		const match = select(root);
		assert.equal(match.decision, "focused");
		assert.equal(match.url, "http://localhost:8000/checkout/cart");
		assert.deepEqual(match.recipe.feature, feature);
		assert.equal(select(other).decision, "fallback");
		assert.equal(select(root, "production").decision, "fallback");
		await writeFile(join(root, "cart.spec.ts"), "@cart-abandoned");
		assert.equal(select(root).decision, "fallback");
		await writeFile(join(root, "cart.spec.ts"), "@cart");
		await improve(
			root,
			{
				...candidate,
				feature: { ...feature, name: "Counter" },
				id: "second-cart",
			},
			true,
		);
		assert.match(select(root).reason, /Multiple/);
		assert.equal(
			select(root, "local", "--feature", "Cart").decision,
			"focused",
		);
		await rm(join(root, "cart.ts"));
		assert.equal(
			select(root, "local", "--feature", "Cart").decision,
			"fallback",
		);
	} finally {
		await Promise.all(
			[root, other].map((path) => rm(path, { force: true, recursive: true })),
		);
	}
});
test("installed improve previews, saves unstaged, and a teammate can reuse one path across three origins", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-improve-"));
	const project = join(root, "shop");
	const clone = join(root, "teammate");
	const git = (...args: string[]) =>
		execFileSync("git", ["-C", project, ...args], {
			encoding: "utf8",
			stdio: "pipe",
		});
	try {
		await mkdir(project);
		git("init", "-q");
		const args = ["improve", "--root", project];
		const preview = invoke(args, candidate);
		assert.equal(preview.state, "preview");
		assert.deepEqual(await readdir(project), [".git"]);
		assert.equal(invoke([...args, "--apply"], candidate).state, "created");
		assert.equal(invoke([...args, "--apply"], candidate).state, "existing");
		assert.throws(() =>
			invoke([...args, "--apply"], { ...candidate, expected: "Changed." }),
		);
		assert.deepEqual(
			JSON.parse(await readFile(join(project, preview.path), "utf8")),
			candidate,
		);
		assert.equal(
			git("status", "--porcelain", "-uall").trimEnd(),
			`?? ${preview.path}`,
		);
		git("add", "--", preview.path);
		git(
			"-c",
			"user.name=Fixture",
			"-c",
			"user.email=fixture@example.test",
			"commit",
			"-qm",
			"Share cart check",
		);
		git("clone", "-q", "--local", project, clone);
		const resolve = ["fast-path", "--root", clone, "--id", candidate.id];
		for (const origin of [
			"http://localhost:4200",
			"https://pilot.example.test",
			"https://shop.example.test",
		]) {
			assert.equal(
				invoke([...resolve, "--origin", origin]).url,
				origin + candidate.route,
			);
		}
		assert.throws(() => invoke(resolve));
		const privateOrigin = new URL("https://example.test");
		privateOrigin.username = "fixture";
		privateOrigin.password = randomUUID();
		assert.throws(() => invoke([...resolve, "--origin", privateOrigin.href]));
		assert.throws(() =>
			invoke(["fast-path", "--root", root, "--id", candidate.id]),
		);
		const { route, ...manual } = candidate;
		invoke(["improve", "--root", clone, "--apply"], {
			...manual,
			id: "manual-cart",
		});
		assert.equal(
			invoke(["fast-path", "--root", clone, "--id", "manual-cart"]).url,
			undefined,
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("invalid and concurrent candidates preserve project boundaries and existing files", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-fast-boundaries-"));
	try {
		const query = new URLSearchParams();
		query.set("token", randomUUID());
		for (const route of [
			"//another.test",
			"/\\another.test",
			"https://another.test",
			`/cart?${query}`,
			"/x#session",
		]) {
			await assert.rejects(improve(root, { ...candidate, route }, true));
		}
		await assert.rejects(
			improve(root, { ...candidate, id: "../outside" }, true),
		);
		assert.deepEqual(await readdir(root), []);
		const attempts = await Promise.all([
			improve(root, candidate, true),
			improve(root, candidate, true),
		]);
		assert.deepEqual(attempts.map((a) => a.state).sort(), [
			"created",
			"existing",
		]);
		const other = join(root, "other");
		await mkdir(other);
		await symlink(join(root, ".umpire"), join(other, ".umpire"));
		await assert.rejects(
			improve(other, { ...candidate, id: "external" }, true),
		);
		assert.deepEqual(await readdir(join(root, ".umpire/fast-paths")), [
			"cart-total.json",
		]);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("installed resolver widens verification for the changed input or environment and explains why", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-check-selection-"));
	const git = (...args: string[]) =>
		execFileSync("git", ["-C", root, ...args], {
			encoding: "utf8",
			stdio: "pipe",
		}).trim();
	try {
		git("init", "-q", "--object-format=sha256");
		git("config", "user.name", "Fixture");
		git("config", "user.email", "fixture@example.test");
		const change = {
			...candidate,
			fallbackOn: { environments: ["production"], paths: ["pricing"] },
			reviewOnFallback: "Which consumers use the total?",
		};
		invoke(["improve", "--root", root, "--apply"], change);
		await mkdir(join(root, "pricing"));
		await writeFile(join(root, "pricing/amount"), "1");
		git("add", ".");
		git("commit", "-qm", "Baseline");
		const base = git("rev-parse", "HEAD");
		const select = (env?: string, revision?: string) =>
			invoke([
				"fast-path",
				"--root",
				root,
				"--id",
				candidate.id,
				"--origin",
				"https://shop.example.test",
				...(env ? ["--environment", env] : []),
				...(revision ? ["--base", revision] : []),
			]);
		assert.equal(select("pilot", base).decision, "focused");
		assert.equal(select("pilot", base.slice(0, 40)).decision, "fallback");
		assert.equal(select("pilot", base).projectReviewQuestion, undefined);
		assert.equal(
			select("production", base).projectReviewQuestion,
			change.reviewOnFallback,
		);
		assert.match(select("production", base).reason, /production/);
		assert.match(select(undefined, base).reason, /environment is unknown/);
		assert.match(select("pilot").reason, /base is unknown/);
		assert.equal(select("pilot", "0".repeat(40)).decision, "fallback");
		await writeFile(join(root, "pricing-copy"), "unrelated");
		assert.equal(select("pilot", base).decision, "focused");
		await writeFile(join(root, "pricing/new input"), "2");
		assert.match(select("pilot", base).reason, /pricing\/new input/);
		await rm(join(root, "pricing/new input"));
		await writeFile(join(root, "pricing/amount"), "2");
		assert.equal(select("pilot", base).next, candidate.fallback);
		git("add", "pricing/amount");
		await writeFile(join(root, "pricing/amount"), "1"); // Net worktree content equals the base.
		assert.equal(select("pilot", base).decision, "fallback");
		git("restore", "pricing/amount");
		git("commit", "-qm", "Change price");
		assert.match(select("pilot", base).reason, /pricing\/amount/);
		const updated = git("rev-parse", "HEAD");
		git("mv", "pricing/amount", "amount");
		assert.match(select("pilot", updated).reason, /pricing\/amount/);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
