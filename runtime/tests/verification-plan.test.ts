import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { connectedDashboardProjects } from "../dashboard-projects.ts";
import { guidedSetup } from "../guided-setup.ts";
import { runProcess } from "../process.ts";
import { runProjectSetup } from "../project-setup.ts";
import { probeRecipe, recipeInterpreter } from "../verification.ts";
import { verificationCommand } from "../verification-plan.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

async function sample() {
	const root = await realpath(
		await mkdtemp(join(tmpdir(), "umpire-portable-")),
	);
	await runProcess("git", ["init", "-q"], { cwd: root });
	const directory = join(root, "web");
	await mkdir(directory);
	await writeFile(join(root, "bun.lock"), "");
	const manifest = (script: string) =>
		writeFile(
			join(directory, "package.json"),
			JSON.stringify({ scripts: { "test:unit": script } }),
		);
	const args = ["--root", directory];
	const discover = async () => {
		const result = await verificationCommand(args);
		assert("proposals" in result);
		return result;
	};
	return { args, directory, discover, manifest, root };
}

test("Bun-only projects can validate and replay a new recipe without Node", async (t) => {
	const root = await realpath(await mkdtemp(join(tmpdir(), "umpire-bun-")));
	const bin = join(root, "bin");
	const path = process.env.PATH;
	t.after(async () => {
		process.env.PATH = path;
		await rm(root, { force: true, recursive: true });
	});
	await mkdir(bin);
	await symlink(
		process.execPath,
		join(bin, process.platform === "win32" ? "bun.exe" : "bun"),
	);
	process.env.PATH = bin;
	const args = ["--root", root];
	await writeFile(
		join(root, "package.json"),
		JSON.stringify({
			packageManager: "bun@1.4.4",
			scripts: { "test:unit": "bun --version" },
		}),
	);
	await runProcess("bun", ["run", "test:unit"], { cwd: root });
	const plan = await verificationCommand(args);
	assert("proposals" in plan);
	const [p] = plan.proposals;
	assert.equal(recipeInterpreter(p.driver), "bun");
	assert.ok(!plan.tools.some((tool) => tool.id === "node"));
	const validated = await verificationCommand([
		...args,
		"--id",
		p.id,
		"--validate",
		p.digest,
	]);
	assert("pass" in validated && validated.pass);
	await mkdir(join(root, "scripts"));
	await mkdir(join(root, ".umpire"), { recursive: true });
	await writeFile(join(root, p.driver), validated.driverSource);
	await writeFile(
		join(root, ".umpire/project.md"),
		"```umpire-recipes\n" +
			JSON.stringify([validated.registration]) +
			"\n```\n",
	);
	assert.ok((await probeRecipe(root, p.id, p.expected)).pass);
	assert.equal(recipeInterpreter("old.mjs"), "node");
	assert.equal(recipeInterpreter("old.py"), "python3");
});

test("setup discovers and validates a local command without CI and the registered recipe can be replayed", async (t) => {
	const { root, directory, manifest, discover, args } = await sample();
	t.after(() => rm(root, { force: true, recursive: true }));
	await manifest("node check.cjs");
	await writeFile(
		join(directory, "check.cjs"),
		'require("node:fs").writeFileSync("observed","yes")',
	);
	const setup = await runProjectSetup(args);
	assert("verification" in setup);
	const plan = await discover();
	assert.deepEqual(plan, setup.verification);
	assert.equal(plan.hostedCI, "unobserved");
	assert.ok(plan.tools.some((tool) => tool.id === "node"));
	assert.deepEqual(plan.workflows, []);
	const p = plan.proposals[0];
	assert.deepEqual(p.argv, ["bun", "run", "test:unit"]);
	assert.equal(p.cwd, "web");
	const select = [...args, "--id", p.id];
	const draft = await verificationCommand(select);
	assert("driverSource" in draft);
	assert.equal(existsSync(join(directory, "observed")), false);
	const previous = await readFile(join(directory, "check.cjs"));
	await writeFile(join(directory, "check.cjs"), "process.exit(1)");
	await assert.rejects(
		verificationCommand([...select, "--validate", p.digest]),
		/changed proposal/,
	);
	await writeFile(join(directory, "check.cjs"), previous);
	assert.equal(existsSync(join(root, ".umpire/project.md")), false);
	const result = await verificationCommand([...select, "--validate", p.digest]);
	assert("pass" in result && result.pass);
	assert.equal(await readFile(join(directory, "observed"), "utf8"), "yes");
	await mkdir(join(root, "scripts"));
	await mkdir(join(root, ".umpire"), { recursive: true });
	await writeFile(join(root, p.driver), draft.driverSource);
	const profile = `Custom profile\n\`\`\`umpire-recipes\n${JSON.stringify([draft.registration])}\n\`\`\`\n`;
	await writeFile(join(root, ".umpire/project.md"), profile);
	assert.equal((await probeRecipe(root, p.id, p.expected)).pass, true);
	assert.deepEqual((await discover()).proposals, []);
	assert.equal(
		await readFile(join(root, ".umpire/project.md"), "utf8"),
		profile,
	);
});

test("guided setup inventories formal checks in the selected component without executing them", async (t) => {
	const { root, directory } = await sample();
	t.after(() => rm(root, { force: true, recursive: true }));
	const targets = ["verify:lean", "verify:tla", "verify:operations"];
	await writeFile(
		join(directory, "package.json"),
		JSON.stringify({
			scripts: Object.fromEntries(
				[...targets, "setup:formal"].map((name) => [name, "touch ran"]),
			),
		}),
	);
	const preview = await guidedSetup(directory, {});
	assert.equal(preview.component, directory);
	assert.equal(preview.root, root);
	assert.deepEqual(
		preview.verification?.proposals,
		targets.map((name) => `web · bun run ${name}`),
	);
	assert.ok(
		preview.verification?.tools.some(
			(tool) => tool.id === "lean" && !tool.required,
		),
	);
	assert.ok(preview.revision, preview.error);
	assert.ok((await guidedSetup(root, { apply: preview.revision })).stale);
	const saved = await guidedSetup(directory, { apply: preview.revision });
	assert.ok(saved.applied, saved.error);
	assert.deepEqual(
		(await connectedDashboardProjects()).projects.map((p) => p.root),
		[root],
	);
	assert.deepEqual(
		saved.verification?.proposals,
		preview.verification?.proposals,
	);
	assert.ok(existsSync(join(root, ".umpire/config.json")));
	assert.ok(!existsSync(join(directory, ".umpire/config.json")));
	assert.ok(!existsSync(join(directory, "ran")));
});

test("verification reports a component's own browser runner without launching it", async (t) => {
	const { root, directory, manifest, discover } = await sample();
	t.after(() => rm(root, { force: true, recursive: true }));
	await manifest("cypress run");
	const status = async () =>
		(await discover()).tools.find((tool) => tool.id === "cypress")?.status;
	assert.equal(await status(), "needs-attention");
	const bin = join(directory, "node_modules/.bin");
	await mkdir(bin, { recursive: true });
	await writeFile(join(bin, "cypress"), "#!/bin/sh\ntouch ran\n", {
		mode: 0o700,
	});
	assert.equal(await status(), "ready");
	assert.ok(!existsSync(join(directory, "ran")));
});

test("changed scripts, failing commands, ambiguous runners and malformed profiles cannot pass discovery", async (t) => {
	const { root, directory, manifest, discover, args } = await sample();
	t.after(() => rm(root, { force: true, recursive: true }));
	await manifest("node --version");
	const p = (await discover()).proposals[0];
	await manifest('node -e "process.exit(1)"');
	const select = [...args, "--id", p.id, "--validate"];
	await assert.rejects(
		verificationCommand([...select, p.digest]),
		/changed proposal/,
	);
	const trial = await verificationCommand([
		...select,
		(await discover()).proposals[0].digest,
	]);
	assert("pass" in trial && !trial.pass);
	await writeFile(join(directory, "package-lock.json"), "");
	await writeFile(join(directory, "yarn.lock"), "");
	assert.equal((await discover()).incomplete, true);
	assert.deepEqual((await discover()).proposals, []);
	await mkdir(join(root, ".umpire"), { recursive: true });
	await writeFile(
		join(root, ".umpire/project.md"),
		"```umpire-recipes\ninvalid\n```\n",
	);
	assert.equal((await discover()).incomplete, true);
});

test("Make and Nx proposals stay local and workflow files are not proof", async (t) => {
	const { root, directory, discover, args } = await sample();
	await mkdir(join(root, "node_modules/nx/dist/bin"), { recursive: true });
	await writeFile(
		join(root, "package.json"),
		JSON.stringify({ devDependencies: { nx: "24.0.2" } }),
	);
	await writeFile(
		join(root, "node_modules/nx/package.json"),
		JSON.stringify({ bin: { nx: "./dist/bin/nx.js" }, version: "24.0.2" }),
	);
	await writeFile(
		join(root, "node_modules/nx/dist/bin/nx.js"),
		'process.exit(process.argv[3] === "web:test" ? 0 : 1)',
	);
	await writeFile(join(directory, "GNUmakefile"), "check:\n\tfalse\n");
	t.after(() => rm(root, { force: true, recursive: true }));
	await mkdir(join(root, ".github/workflows"), { recursive: true });
	await writeFile(join(root, ".github/workflows/test.yml"), "name: Test");
	await writeFile(join(directory, "Makefile"), "check:\n\techo ok\n");
	await writeFile(
		join(directory, "project.json"),
		JSON.stringify({ name: "web", targets: { test: {} } }),
	);
	const plan = await discover();
	assert.deepEqual(plan.workflows, [".github/workflows/test.yml"]);
	assert.equal(plan.hostedCI, "unobserved");
	assert.deepEqual(
		plan.proposals.map((p) => p.argv),
		[
			["node", "node_modules/nx/dist/bin/nx.js", "run", "web:test"],
			["make", "-f", "Makefile", "check"],
		],
	);
	for (const p of plan.proposals) {
		const trial = await verificationCommand([
			...args,
			"--id",
			p.id,
			"--validate",
			p.digest,
		]);
		assert("pass" in trial && trial.pass);
	}
});
