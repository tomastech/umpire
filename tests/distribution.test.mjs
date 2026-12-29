import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { constants } from "node:fs";
import {
	access,
	cp,
	mkdir,
	mkdtemp,
	readFile,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { test } from "node:test";
import project from "../package.json" with { type: "json" };
import manifest from "../plugin/plugin.json" with { type: "json" };
import { createCanonicalTempRoot } from "../scripts/browser_helpers.mjs";
import { bundleFiles, sourceFilter } from "../scripts/bundle-files.mjs";

test("the packaged skill keeps implementation gates ahead of workflow selection", async () => {
	const root = "dist/plugin/skills/umpire";
	const skill = await readFile(join(root, "SKILL.md"), "utf8");
	const routes = skill.indexOf("## Choose a workflow");
	assert.ok(routes > 0);
	const entry = skill.slice(0, routes);
	let offset = 0;
	for (const step of [
		"#find-prior-work",
		"#record-local-work",
		"--session",
		"umpire_show_task",
		"worktree start",
		"track start",
		"umpire_show_pull_request",
		"#finish-implementation",
		"umpire_show_task",
	]) {
		const next = entry.indexOf(step, offset);
		assert.ok(next >= 0, `Missing or out-of-order implementation step ${step}`);
		offset = next + step.length;
	}
});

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

test("pack rejects stale or modified builds without printing private paths", async (t) => {
	const directory = await mkdtemp(join(tmpdir(), "umpire-pack-"));
	t.after(() => rm(directory, { force: true, recursive: true }));
	await mkdir(join(directory, "scripts"));
	for (const file of [
		"package.json",
		"scripts/pack.mjs",
		"scripts/bundle-files.mjs",
		"scripts/verify-directories.mjs",
	])
		await cp(file, join(directory, file));
	const plugin = join(directory, "dist/plugin");
	await mkdir(plugin, { recursive: true });
	await writeFile(
		join(plugin, "build.json"),
		JSON.stringify({ files: {}, version: project.version }),
	);
	const pack = () =>
		execFileSync("bun", ["scripts/pack.mjs"], {
			cwd: directory,
			stdio: "pipe",
		});
	assert.throws(pack, /missing the CLI manifest/);
	await writeFile(join(plugin, "private-notes.txt"), "fixture");
	assert.throws(
		pack,
		(error) =>
			/Plugin contents changed after build/.test(error.message) &&
			!error.message.includes("private-notes"),
	);
});

test("Claude resolves GitHub installs from the release branch and local installs from the build", async () => {
	const catalog = ".claude-plugin/marketplace.json";
	const github = JSON.parse(await readFile(catalog, "utf8"));
	assert.equal(github.plugins.length, 1);
	assert.deepEqual(github.plugins[0].source, {
		path: "dist/plugin",
		ref: "marketplace",
		source: "git-subdir",
		url: "https://github.com/tomastech/umpire.git",
	});
	const local = JSON.parse(await readFile(join("dist", catalog), "utf8"));
	github.plugins[0].source = "./plugin";
	assert.deepEqual(local, github);
	const manifest = join(
		"dist",
		local.plugins[0].source,
		".claude-plugin/plugin.json",
	);
	assert.equal(JSON.parse(await readFile(manifest, "utf8")).name, "umpire");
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
		["umpire", "package/", []],
		[
			"umpire-npm",
			"package/",
			[
				"package/bin/cli.js",
				"package/bin/server.js",
				"package/bin/scoped-server.js",
			],
		],
	]) {
		const archive = `dist/${name}-${project.version}.tgz`;
		assert.ok(
			(await stat(archive)).size <= 16 * 1024 * 1024,
			`${archive} exceeds the 16 MiB release attachment limit`,
		);
		const files = execFileSync("tar", ["-tzf", archive], { encoding: "utf8" })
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
	execFileSync("tar", [
		"-xzf",
		`dist/umpire-npm-${project.version}.tgz`,
		"-C",
		directory,
	]);
	const npm = join(directory, "package");
	const readme = await readFile(join(npm, "README.md"), "utf8");
	const revision =
		JSON.parse(expected).sourceRevision?.head ?? `v${project.version}`;
	const raw = `https://raw.githubusercontent.com/tomastech/umpire/${revision}/`;
	assert.ok(readme.includes(`](${raw}plugin/assets/umpire-dashboard.png)`));
	for (const [, path] of (await readFile("README.md", "utf8")).matchAll(
		/!\[[^\]]*\]\(((?:plugin\/assets|docs)\/[^)]+\.png)\)/g,
	)) {
		assert.ok(readme.includes(`](${raw}${path})`), path);
		assert.deepEqual(
			await readFile(join(npm, path.replace(/^plugin\//, ""))),
			await readFile(path),
			path,
		);
	}
	const metadata = JSON.parse(
		await readFile(join(npm, "package.json"), "utf8"),
	);
	assert.equal(metadata.name, "@tomastech/umpire");
	assert.equal(metadata.description, manifest.description);
	assert.equal(metadata.version, project.version);
	assert.deepEqual(metadata.engines, project.engines);
	assert.deepEqual(metadata.bin, {
		umpire: "bin/cli.js",
		"umpire-mcp": "bin/server.js",
		"umpire-scoped-mcp": "bin/scoped-server.js",
	});
	for (const file of Object.values(metadata.bin))
		assert.ok(
			(await readFile(join(npm, file), "utf8")).startsWith(
				"#!/usr/bin/env node\n",
			),
			file,
		);
	assert.equal(Object.keys(metadata.optionalDependencies).length, 8);
	for (const version of Object.values(metadata.optionalDependencies))
		assert.equal(`bun@${version}`, project.packageManager);
	const inventory = await bundleFiles(npm);
	delete inventory["build.json"];
	assert.deepEqual(
		JSON.parse(await readFile(join(npm, "build.json"), "utf8")),
		{ ...JSON.parse(expected), files: inventory },
	);
	assert.throws(
		() =>
			execFileSync(process.execPath, [join(npm, "bin/cli.js"), "--version"], {
				stdio: "pipe",
			}),
		/--include=optional/,
	);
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
		assert.equal(plugins[0].description, manifest.description);
		if (catalog.startsWith(".claude")) {
			assert.equal(metadata.metadata.description, manifest.description);
			assert.equal(owner.name, project.author);
			assert.equal(plugins[0].source, "./dist/plugin");
			assert.deepEqual(
				JSON.parse(
					await readFile("dist/plugin/scripts/claude-marketplace.json", "utf8"),
				),
				metadata,
			);
		} else assert.equal(metadata.interface.displayName, "Umpire");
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
			["PRIVACY.md", "PRIVACY.md"],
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
		assert.equal(metadata.description, manifest.description);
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

test("the marketplace CLI serves the current project and guided review outside the plugin", async (t) => {
	const home = await createCanonicalTempRoot("umpire-terminal-");
	t.after(() => rm(home, { force: true, recursive: true }));
	const plugin = join(home, "plugin cache");
	await cp("dist/plugin", plugin, { recursive: true });
	const cwd = join(home, "Print Studio");
	await mkdir(cwd);
	const install = join(home, ".bun");
	const bin = join(install, "bin");
	const env = {
		BUN_INSTALL: install,
		HOME: home,
		PATH: bin + delimiter + process.env.PATH,
		UMPIRE_TRACKING_HOME: join(home, "tracking"),
		XDG_STATE_HOME: join(home, "state"),
	};
	const options = { cwd, encoding: "utf8", env, stdio: "pipe", timeout: 15000 };
	const prepare = () =>
		execFileSync(
			"bun",
			[join(plugin, "skills/umpire/scripts/private-marketplace.mjs"), "--cli"],
			{ ...options, cwd: home },
		).trim();
	const source = prepare();
	assert.equal(dirname(source), join(home, ".umpire", "cli"));
	assert.equal(prepare(), source);
	await writeFile(join(plugin, "unexpected.txt"), "fixture");
	assert.throws(prepare, /unchanged prebuilt Umpire plugin/);
	await rm(plugin, { recursive: true });
	execFileSync(
		"bun",
		["add", "--global", "--offline", "--ignore-scripts", source],
		{ ...options, cwd: home },
	);
	for (const name of ["umpire", "umpire-mcp", "umpire-scoped-mcp"])
		await access(join(bin, name), constants.X_OK);
	const cli = (...args) => execFileSync("umpire", args, options);
	assert.equal(cli("--version").trim(), project.version);
	assert.match(cli("--help"), /umpire dashboard.*umpire verify review/s);
	assert.match(cli("dashboard", "--help"), /--port 0/);
	const verify = cli("verify", "--help");
	assert.match(verify, /--guide FILE --session DIR/);
	for (const action of ["plan", "review", "library", "import", "recheck"])
		assert.ok(verify.includes(`umpire verify ${action} `));
	assert.match(verify, /--native --background --root DIR/);
	assert.deepEqual(JSON.parse(cli("verify", "library", "--root", cwd)), []);
	assert.throws(
		() => cli("dashboard", "--projects", "--root", cwd),
		/Choose --projects/,
	);

	async function page(...args) {
		const server = spawn("umpire", args, { cwd, env, timeout: 15000 });
		const exited = once(server, "exit");
		const lines = createInterface({ input: server.stdout });
		try {
			const { value } = await lines[Symbol.asyncIterator]().next();
			const url = value?.replace(/^Umpire dashboard: /, "");
			assert.ok(url?.startsWith("http://127.0.0.1:"));
			const response = await fetch(url);
			assert.equal(response.status, 200);
			return await response.text();
		} finally {
			lines.close();
			server.kill();
			await exited;
		}
	}
	assert.ok(
		(await page("dashboard", "--port", "0")).includes(encodeURIComponent(cwd)),
	);
	const head = "b".repeat(40);
	await writeFile(
		join(cwd, "input.json"),
		JSON.stringify({
			base: "a".repeat(40),
			criteria: [
				{
					authority: "human",
					description: "Check the proof",
					id: "proof",
					required: true,
				},
			],
			environment: "chromium",
			fixture: "Print Studio",
			head,
			journeys: [],
			preview: { build: head, origin: "http://127.0.0.1:8080" },
			repo: "example/studio",
			role: "Design",
			schemaVersion: 1,
		}),
	);
	await writeFile(
		join(cwd, "guide.json"),
		cli("verify", "plan", "--input", "input.json"),
	);
	const session = join(home, "session");
	const review = await page(
		"verify",
		"review",
		"--guide",
		"guide.json",
		"--session",
		session,
	);
	assert.ok(review.includes("<title>Guided verification"));
	const live = [
		"verify",
		"review",
		"--guide",
		"guide.json",
		"--session",
		session,
		"--root",
		cwd,
		"--preview",
		"http://127.0.0.1:8080",
		"--build",
		head,
	];
	assert.ok((await page(...live)).includes("frame-src http://127.0.0.1:8080"));
	assert.throws(
		() => cli(...live, "--external", "--native"),
		/either --external or --native/,
	);
	assert.throws(
		() => cli(...live, "--external", "--background"),
		/Background checks need/,
	);
});
