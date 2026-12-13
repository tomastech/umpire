import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { constants } from "node:fs";
import {
	access,
	cp,
	mkdir,
	mkdtemp,
	readFile,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import project from "../package.json" with { type: "json" };
import { bundleFiles, sourceFilter } from "../scripts/bundle-files.mjs";

test("private files stay out of recursively copied plugin sources", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "umpire-private-"));
	t.after(() => rm(directory, { force: true, recursive: true }));
	const source = join(directory, "skills");
	for (const file of [
		".env",
		"nested/.env.local",
		"nested/key.pem",
		".umpire/tracking/state.json",
		"state.sqlite-wal",
		".DS_Store",
		".npmrc",
		"test-results/trace.zip",
		"playwright-report/index.html",
		".playwright-mcp/tab.png",
		".umpire/project.md",
	]) {
		const path = join(source, file);
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, "fixture");
	}
	const output = join(directory, "output");
	await cp(source, output, {
		filter: sourceFilter(directory),
		recursive: true,
	});
	assert.deepEqual(Object.keys(await bundleFiles(output)), [
		".umpire/project.md",
	]);
	execFileSync("git", ["init", "-q"], { cwd: directory });
	execFileSync(
		"git",
		["add", "-f", "skills/.umpire/project.md", "skills/nested/key.pem"],
		{ cwd: directory },
	);
	await writeFile(join(source, "private-notes.md"), "fixture");
	const tracked = join(directory, "tracked");
	await cp(source, tracked, {
		filter: sourceFilter(directory),
		recursive: true,
	});
	assert.deepEqual(Object.keys(await bundleFiles(tracked)), [
		".umpire/project.md",
	]);
});

test("pack rejects files added after the build without printing private paths", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "umpire-pack-"));
	t.after(() => rm(directory, { force: true, recursive: true }));
	await mkdir(join(directory, "scripts"));
	for (const file of [
		"package.json",
		"scripts/pack.mjs",
		"scripts/bundle-files.mjs",
	])
		await cp(file, join(directory, file));
	const plugin = join(directory, "dist/plugin");
	await mkdir(plugin, { recursive: true });
	await writeFile(
		join(plugin, "build.json"),
		JSON.stringify({ files: {}, version: project.version }),
	);
	await writeFile(join(plugin, "private-notes.txt"), "fixture");
	assert.throws(
		() =>
			execFileSync("bun", ["scripts/pack.mjs"], {
				cwd: directory,
				stdio: "pipe",
			}),
		(error) =>
			/Plugin contents changed after build/.test(error.message) &&
			!error.message.includes("private-notes"),
	);
});

test("packed catalogs contain the built plugin and Bun installs the CLI into an empty project", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "umpire-distribution-"));
	t.after(() => rm(directory, { force: true, recursive: true }));
	execFileSync("bun", ["scripts/pack.mjs"]);
	execFileSync("tar", [
		"-xzf",
		`dist/umpire-marketplace-${project.version}.tgz`,
		"-C",
		directory,
	]);
	const expected = await readFile("dist/plugin/build.json", "utf8");
	for (const [name, prefix, extra] of [
		[
			"umpire-marketplace",
			"dist/plugin/",
			[
				"LICENSE",
				".agents/plugins/marketplace.json",
				".claude-plugin/marketplace.json",
			],
		],
		["umpire", "package/", ["package/package.json"]],
	]) {
		const files = execFileSync(
			"tar",
			["-tzf", `dist/${name}-${project.version}.tgz`],
			{ encoding: "utf8" },
		)
			.trim()
			.split(/\r?\n/)
			.filter((path) => !path.endsWith("/"))
			.map((path) => path.replace(/^\.\//, ""));
		assert.deepEqual(
			files.sort(),
			[
				...extra,
				`${prefix}build.json`,
				...Object.keys(JSON.parse(expected).files).map((path) => prefix + path),
			].sort(),
		);
	}
	assert.equal(
		await readFile(join(directory, "LICENSE"), "utf8"),
		await readFile("LICENSE", "utf8"),
	);
	assert.match(
		await readFile("LICENSE", "utf8"),
		/Copyright \(c\) 2026 Tomas Jurkevičius/,
	);
	assert.equal(project.license, "MIT");
	assert.equal(project.author, "Tomas Jurkevičius");
	for (const catalog of [
		".claude-plugin/marketplace.json",
		".agents/plugins/marketplace.json",
	]) {
		const metadata = JSON.parse(
			await readFile(join(directory, catalog), "utf8"),
		);
		const { plugins, owner } = metadata;
		assert.equal(metadata.name, "umpire");
		assert.equal(plugins[0].name, "umpire");
		if (catalog.startsWith(".claude")) assert.equal(owner.name, project.author);
		else assert.equal(metadata.interface.displayName, "Umpire");
		const source = plugins[0].source;
		const path = typeof source === "string" ? source : source.path;
		assert.equal(
			await readFile(join(directory, path, "build.json"), "utf8"),
			expected,
		);
	}
	const consumer = join(directory, "consumer");
	await mkdir(consumer);
	await writeFile(
		join(consumer, "package.json"),
		'{"name":"consumer","private":true}\n',
	);
	execFileSync(
		"bun",
		[
			"add",
			"--offline",
			"--ignore-scripts",
			"--cache-dir",
			join(directory, "bun-cache"),
			resolve(`dist/umpire-${project.version}.tgz`),
		],
		{ cwd: consumer },
	);
	for (const root of [
		join(directory, "dist/plugin"),
		join(consumer, "node_modules/umpire"),
	]) {
		await assert.rejects(access(join(root, "NOTICES.md")), { code: "ENOENT" });
		for (const [file, source] of [
			["LICENSE", "LICENSE"],
			["SECURITY.md", "SECURITY.md"],
			["archivo-OFL.txt", "runtime/ui/assets/archivo-OFL.txt"],
			["archivo-black-OFL.txt", "runtime/ui/assets/archivo-black-OFL.txt"],
			["assets/milkdown-MIT.txt", "plugin/assets/milkdown-MIT.txt"],
		]) {
			assert.deepEqual(
				await readFile(join(root, file)),
				await readFile(source),
			);
		}
	}
	for (const file of [
		"dist/plugin/plugin.json",
		"dist/plugin/.claude-plugin/plugin.json",
		"consumer/node_modules/umpire/package.json",
	]) {
		const metadata = JSON.parse(await readFile(join(directory, file), "utf8"));
		assert.equal(metadata.author.name ?? metadata.author, project.author);
		assert.equal(metadata.license, project.license);
		if (file.endsWith("plugin.json"))
			assert.equal(metadata.homepage, "https://github.com/tomastech/umpire");
		if (file === "dist/plugin/plugin.json") {
			const ui = metadata.extensions["com.openai"].interface;
			assert.equal(ui.displayName, "Umpire");
			assert.equal(ui.developerName, project.author);
			assert.equal(
				metadata.extensions["com.openai"].onboardingSkill,
				"./skills/umpire/SKILL.md",
			);
			assert.equal(ui.websiteURL, metadata.homepage);
		}
	}
	for (const name of ["umpire", "umpire-mcp", "umpire-scoped-mcp"])
		await access(join(consumer, "node_modules/.bin", name), constants.X_OK);
	const result = execFileSync(
		join(consumer, "node_modules/.bin/umpire"),
		["doctor", "--root", consumer, "--tracker", "local"],
		{ cwd: consumer, encoding: "utf8" },
	);
	assert.equal(JSON.parse(result).workflows.local.ready, true);
});
