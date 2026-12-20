import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { nativeChecks } from "../native-checks.ts";
import { runProcess } from "../process.ts";
import { planWork } from "../work-plan.ts";

test("component rules, host invocation controls and native targets drive the work plan", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-native-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const component = join(root, "apps/web");
	const skills = [
		".agents/skills/publish-pr/SKILL.md",
		".claude/skills/publish-pr/SKILL.md",
	];
	for (const folder of [
		component,
		join(component, ".claude/rules"),
		join(root, ".umpire"),
		join(root, ".agents/skills/publish-pr/agents"),
		join(root, ".claude/skills/publish-pr"),
	])
		await mkdir(folder, { recursive: true });
	await runProcess("git", ["init", "-q"], { cwd: root });
	const put = (file: string, value: string) =>
		writeFile(join(root, file), value);
	await put(
		"apps/web/package.json",
		JSON.stringify({ scripts: { "test:e2e": "cypress run" } }),
	);
	await put(
		"apps/web/AGENTS.md",
		"Use .agents/skills/publish-pr/SKILL.md for publication.",
	);
	for (const skill of skills)
		await put(skill, "---\ndescription: Open a pull request\n---\n");
	await put(
		".agents/skills/publish-pr/agents/openai.yaml",
		"policy:\n  allow_implicit_invocation: false\n",
	);
	const first = await nativeChecks(component);
	assert.deepEqual(first.skills, [skills[0]]);
	assert.equal(first.operations[0].state, "unresolved");
	assert.equal(
		planWork(
			{
				criterionId: "AC",
				risks: [],
				surface: "web",
				unknownOwner: false,
				work: "feature",
			},
			first,
		).e2e?.runner,
		"cypress",
	);
	await rm(join(root, skills[1]));
	await put(
		skills[0],
		"---\ndescription: On explicit request, backports a change and opens a pull request.\n---\n",
	);
	assert.equal(
		(await nativeChecks(component)).operations[0].state,
		"unresolved",
	);
	await put(skills[1], "---\ndescription: Open a pull request\n---\n");
	const operations = [{ operation: "publish-pr", owner: skills[0], skills }];
	await put(
		".umpire/project.md",
		`\n\`\`\`umpire-native\n${JSON.stringify({ consumers: [{ covers: ["purchase.cy.ts"], project: "checkout", target: "e2e" }], operations })}\n\`\`\`\n`,
	);
	assert.equal(
		(await nativeChecks(component)).operations[0].state,
		"requires-user",
	);
	await put("apps/web/.claude/rules/check.md", "Check purchase.");
	const a = await nativeChecks(component);
	await put("apps/web/.claude/rules/check.md", "Check purchase and refund.");
	assert.notEqual((await nativeChecks(component)).fingerprint, a.fingerprint);
	await put(
		".agents/skills/publish-pr/agents/openai.yaml",
		"policy:\n  allow_implicit_invocation: true\n",
	);
	assert.equal((await nativeChecks(component)).operations[0].state, "selected");
	const broader = await nativeChecks(component, "0".repeat(40));
	assert.ok(
		"affected" in broader &&
			broader.affected?.mode === "broader" &&
			broader.affected.consumers.length === 1,
	);
	assert.deepEqual(
		JSON.parse(await readFile(join(component, "package.json"), "utf8")),
		{ scripts: { "test:e2e": "cypress run" } },
	);
});

test("affected planning uses the exact installed Nx package across package-manager shims", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-affected-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	for (const sub of [".umpire", "node_modules/nx/bin", "node_modules/.bin"])
		await mkdir(join(root, sub), { recursive: true });
	const put = (file: string, content: string) =>
		writeFile(join(root, file), content);
	const git = (...args: string[]) => runProcess("git", args, { cwd: root });
	await git("init", "-q", "--object-format=sha256");
	await put(".gitignore", "node_modules/\n");
	await put("package.json", '{"devDependencies":{"nx":"24.0.3"}}');
	await put(
		"node_modules/nx/package.json",
		'{"version":"24.0.3","bin":{"nx":"bin/nx.cjs"}}',
	);
	await put("node_modules/.bin/nx", "#!/bin/sh\nexit 3\n");
	// Emulate only Nx's public JSON responses. Real workspace qualification uses the installed Nx CLI.
	await put(
		"node_modules/nx/bin/nx.cjs",
		`const [,cmd,name]=process.argv.slice(2);console.log(JSON.stringify(cmd==="projects"?["tokens","stories","checkout"]:{name,targets:{visual:{},e2e:{}}}));`,
	);
	const consumers = ["stories", "checkout", "other"].map((project) => ({
		covers: [`${project}.spec.ts`],
		project,
		target: project === "stories" ? "visual" : "e2e",
	}));
	await put(
		".umpire/project.md",
		"\n```umpire-native\n" +
			JSON.stringify({ consumers, graphInputsReviewed: true }) +
			"\n```\n",
	);
	await git("add", ".");
	await git(
		"-c",
		"user.name=Test",
		"-c",
		"user.email=test@example.test",
		"commit",
		"-qm",
		"initial graph",
	);
	const base = await git("rev-parse", "HEAD");
	await put("token.ts", "export default 1;");
	await git("add", "token.ts");
	await git(
		"-c",
		"user.name=Test",
		"-c",
		"user.email=test@example.test",
		"commit",
		"-qm",
		"change shared token",
	);
	const selection = async (revision = base) => {
		const result = await nativeChecks(root, revision);
		if (!("affected" in result) || !result.affected)
			throw new Error("Expected affected plan");
		return result.affected;
	};
	const actual = await selection();
	assert.equal(actual.mode, "affected");
	assert.equal((await selection(base.slice(0, 40))).mode, "broader");
	assert.deepEqual(actual.consumers, consumers.slice(0, 2));
	await put(
		"node_modules/nx/package.json",
		'{"version":"20.8.2","bin":{"nx":"bin/nx.cjs"}}',
	);
	assert.equal((await selection()).mode, "broader");
});
