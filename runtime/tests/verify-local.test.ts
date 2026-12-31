import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
	mkdir,
	readFile,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { captureFormalInputs } from "../formal-results.ts";
import { formalRows } from "../pr-verification.ts";
import { trackingCommand } from "../tracking-cli.ts";
import { verificationCommand } from "../verification-plan.ts";
import { verifyLocal } from "../verify-local.ts";
import { repositoryFixture } from "./fixtures.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

test("workflow-only checks include their runner without requiring Node for Bun", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	for (const command of ["node --test", "bun test"]) {
		await writeFile(
			join(root, ".github/workflows/test.yml"),
			`jobs:\n  unit:\n    runs-on: ubuntu-latest\n    steps:\n      - run: ${command}\n`,
		);
		const plan = await verifyLocal(["--root", root]);
		assert.ok(plan.checks.some((c) => c.argv.join(" ") === command));
		assert.equal(
			plan.tools.some((t) => t.id === "node"),
			command.startsWith("node"),
		);
		assert.ok(plan.tools.some((t) => t.id === command.split(" ")[0]));
	}
});

test("nested formal checks bind only the component declaration and pinned inputs", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const component = join(root, "web");
	const target = "verify:lean";
	for (const folder of [root, component]) {
		await mkdir(join(folder, ".umpire"), { recursive: true });
		const property = folder === root ? "Root rule" : "Component rule";
		await writeFile(
			join(folder, ".umpire/formal.json"),
			JSON.stringify({
				[target]: {
					expected: "Rule holds.",
					files: ["Rule.lean"],
					property,
					tool: "Lean",
				},
			}),
		);
		await writeFile(join(folder, "Rule.lean"), "-- " + property);
	}
	await writeFile(
		join(component, "package.json"),
		JSON.stringify({
			packageManager: "bun@1.4.4",
			scripts: { [target]: "bun --version" },
		}),
	);
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: pin component rules");
	const head = await fixture.git("rev-parse", "HEAD");
	const args = ["--root", component];
	const task = await trackingCommand([
		"create",
		"issue",
		"--local-only",
		"--root",
		root,
		"--title",
		"Component checks",
	]);
	assert(task && typeof task === "object" && "id" in task);
	const plan = await verifyLocal(args);
	const run = await verifyLocal([
		...args,
		"--task",
		String(task.id),
		"--run",
		plan.digest,
	]);
	assert("pass" in run && run.pass);
	const [row] = await formalRows(root, String(task.id), head);
	assert.match(row.label, /Component rule/);
	const pinned = await captureFormalInputs(root, target, head, "web");
	assert.deepEqual(pinned?.sources, [
		{ contents: "-- Component rule", path: "web/Rule.lean" },
	]);
	await writeFile(join(component, "Rule.lean"), "-- changed");
	assert.notEqual((await verifyLocal(args)).digest, plan.digest);
	assert.deepEqual(
		await captureFormalInputs(root, target, head, "web"),
		pinned,
	);
});

test("local verification shares commands with CI, reuses passes across sessions and leaves hosted coverage independent", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const args = ["--root", root];
	const count = join(fixture.root, "calls");
	await writeFile(
		join(root, "package.json"),
		JSON.stringify({
			scripts: {
				deploy: "node deployment.cjs",
				lint: "node lint.cjs",
				test: "node unit.cjs",
			},
		}),
	);
	await writeFile(
		join(root, "unit.cjs"),
		"require('node:fs').appendFileSync('../calls','x')",
	);
	await writeFile(join(root, "lint.cjs"), "process.exit(1)");
	const task = await trackingCommand([
		"create",
		"issue",
		"--local-only",
		...args,
		"--title",
		"Verify",
	]);
	assert(task && typeof task === "object" && "id" in task);
	const standalone = await verifyLocal(args);
	assert.equal(standalone.checks.length, 2);
	const path = join(root, ".github/workflows");
	await mkdir(path, { recursive: true });
	const source = join(path, "verify.yml");
	const workflow =
		"jobs:\n  verify:\n    runs-on: ubuntu-latest\n    steps:\n      - run: npm test\n      - run: npm run deploy\n      - run: npm test && echo unreviewed\n";
	await writeFile(source, workflow);
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: pin definitions");
	const preview = await verifyLocal(args);
	assert.deepEqual(
		preview.checks.map((c) => c.target),
		["test"],
	);
	assert(preview.hostedOnly.includes(".github/workflows/verify.yml#verify:2"));
	const run = [...args, "--task", String(task.id), "--run", preview.digest];
	const local = await verifyLocal(run);
	assert("pass" in local && local.pass);
	assert.equal(local.hostedCI, "unobserved");
	const resumed = await verifyLocal(run);
	assert("results" in resumed && resumed.results[0].action === "reuse");
	assert.equal(await readFile(count, "utf8"), "x");
	const other = join(fixture.root, "linked");
	await fixture.git("worktree", "add", "--detach", other, "HEAD");
	const otherArgs = ["--root", other];
	const proposal = preview.checks[0];
	await assert.rejects(
		verificationCommand([
			...otherArgs,
			"--id",
			proposal.id,
			"--validate",
			proposal.digest,
		]),
		/changed proposal/,
	);
	const linked = await verifyLocal(otherArgs);
	assert.notEqual(linked.digest, preview.digest);
	const reused = await verifyLocal([
		...otherArgs,
		"--task",
		String(task.id),
		"--run",
		linked.digest,
	]);
	assert("results" in reused && reused.results[0].action === "reuse");
	assert.equal(await readFile(count, "utf8"), "x");
	await writeFile(source, workflow.replace("ubuntu-latest", "macos-15"));
	await assert.rejects(verifyLocal(run), /Review/);
	const fresh = await verifyLocal(args);
	const changed = await verifyLocal([...run.slice(0, -1), fresh.digest]);
	assert("results" in changed && changed.results[0].action === "run");
	assert.equal(await readFile(count, "utf8"), "xx");
});

test("changed contracts invalidate unselected passes and changed environments cannot borrow them", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const args = ["--root", root];
	await writeFile(
		join(root, "package.json"),
		JSON.stringify({ scripts: { lint: "node -v", test: "node -v" } }),
	);
	await writeFile(join(root, ".gitignore"), "node_modules/");
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: pin checks");
	const task = await trackingCommand([
		"create",
		"issue",
		"--local-only",
		...args,
		"--title",
		"Verify both",
	]);
	assert(task && typeof task === "object" && "id" in task);
	const run = async (id?: string) => {
		const selection = id ? [...args, "--id", id] : args;
		const preview = await verifyLocal(selection);
		const result = await verifyLocal([
			...selection,
			"--run",
			preview.digest,
			"--task",
			String(task.id),
		]);
		assert("results" in result && result.pass);
		return result.results.map((r) => r.action);
	};
	const preview = await verifyLocal(args);
	assert.deepEqual(await run(), ["run", "run"]);
	await trackingCommand([
		"edit",
		String(task.id),
		...args,
		"--local-only",
		"--title",
		"Changed task",
	]);
	for (const c of preview.checks) assert.deepEqual(await run(c.id), ["run"]);
	assert.deepEqual(await run(), ["reuse", "reuse"]);
	process.env.UMPIRE_TEST_LOCAL_ENV = "changed";
	try {
		assert.notEqual((await verifyLocal(args)).digest, preview.digest);
	} finally {
		delete process.env.UMPIRE_TEST_LOCAL_ENV;
	}
	await mkdir(join(root, "node_modules"));
	await writeFile(join(root, "node_modules", "dependency.js"), "changed");
	assert.equal((await verifyLocal(args)).checks[0].inputs, null);
});

test("dirty formal failures allow a corrected check and cannot attest the clean commit", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const args = ["--root", root];
	await mkdir(join(root, ".umpire"));
	await writeFile(
		join(root, ".umpire/formal.json"),
		JSON.stringify({
			"verify:lean": {
				expected: "Rule holds.",
				files: ["Rule.lean"],
				property: "Rule",
				tool: "Lean",
			},
		}),
	);
	await writeFile(
		join(root, "Rule.lean"),
		"theorem valid : True := by trivial\n",
	);
	await writeFile(
		join(root, "package.json"),
		JSON.stringify({ scripts: { "verify:lean": "node rule.cjs" } }),
	);
	await writeFile(join(root, "rule.cjs"), "process.exit(0)");
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: pin proof");
	const task = await trackingCommand([
		"create",
		"issue",
		"--local-only",
		...args,
		"--title",
		"Check a proof",
	]);
	assert(task && typeof task === "object" && "id" in task);
	for (const code of [1, 0]) {
		await writeFile(join(root, "rule.cjs"), `process.exit(${code});\n`);
		const preview = await verifyLocal(args);
		const result = await verifyLocal([
			...args,
			"--run",
			preview.digest,
			"--task",
			String(task.id),
		]);
		assert("results" in result && result.results[0].action === "run");
		assert.equal(result.pass, code === 0);
	}
	const rows = await formalRows(
		root,
		String(task.id),
		await fixture.git("rev-parse", "HEAD"),
	);
	assert.equal(rows[0].status, "blocked");
	assert.match(rows[0].result ?? "", /Uncommitted/);
	await writeFile(join(root, "rule.cjs"), "require('./untracked.cjs')");
	for (const code of [1, 0]) {
		const source = `process.exit(${code})`;
		await writeFile(join(root, "untracked.cjs"), source);
		const selection = [
			...args,
			"--inputs",
			createHash("sha256").update(source).digest("hex"),
		];
		const preview = await verifyLocal(selection);
		assert.equal(preview.checks[0].inputs, null);
		const result = await verifyLocal([
			...selection,
			"--run",
			preview.digest,
			"--task",
			String(task.id),
		]);
		assert("results" in result && result.results[0].action === "run");
		assert.equal(result.pass, code === 0);
	}
});

test("an untracked dependency can be corrected without reusing dirty results", async (t) => {
	const fixture = await repositoryFixture();
	t.after(() => rm(fixture.root, { force: true, recursive: true }));
	const root = await realpath(fixture.directory);
	const args = ["--root", root];
	await writeFile(
		join(root, "package.json"),
		JSON.stringify({ scripts: { test: "node unit.cjs" } }),
	);
	await writeFile(join(root, "unit.cjs"), "require('./my inputs/value.cjs')");
	await fixture.git("add", ".");
	await fixture.git("commit", "-qm", "test: pin command");
	const task = await trackingCommand([
		"create",
		"issue",
		"--local-only",
		...args,
		"--title",
		"Retry",
	]);
	assert(task && typeof task === "object" && "id" in task);
	const run = (digest: string) =>
		verifyLocal([...args, "--task", String(task.id), "--run", digest]);
	const input = join(root, "my inputs", "value.cjs");
	await mkdir(join(root, "my inputs"));
	await writeFile(input, "process.exit(1)");
	const before = await verifyLocal(args);
	const failed = await run(before.digest);
	assert(
		"results" in failed && !failed.pass && failed.results[0].action === "run",
	);
	const blocked = await run(before.digest);
	assert("results" in blocked && blocked.results[0].action === "block");
	await writeFile(input, "process.exit(0)");
	await assert.rejects(run(before.digest), /Review/);
	const after = await verifyLocal(args);
	assert.equal(after.checks[0].inputs, null);
	for (let i = 0; i < 2; i++) {
		const passed = await run(after.digest);
		assert(
			"results" in passed && passed.pass && passed.results[0].action === "run",
		);
	}
	await symlink(join(root, "unit.cjs"), join(root, "link"));
	await assert.rejects(verifyLocal(args), /--inputs/);
	assert.equal(
		(await verifyLocal([...args, "--inputs", "a".repeat(64)])).checks[0].inputs,
		null,
	);
});
