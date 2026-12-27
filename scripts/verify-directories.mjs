import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readdir, readFile, rename, rm, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { bundleFiles } from "./bundle-files.mjs";

const MiB = 1024 * 1024;
const repository = "https://github.com/tomastech/umpire";

function field(name, value, limit, multiline = false) {
	assert.ok(typeof value === "string" && value.trim(), name);
	assert.ok([...value].length <= limit, `${name} exceeds ${limit} characters`);
	assert.doesNotMatch(
		multiline ? value.replaceAll("\n", "") : value,
		/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u,
		name,
	);
}

export async function checkDirectories(root) {
	const read = (file) => readFile(join(root, file), "utf8");
	const files = await bundleFiles(root);
	delete files["build.json"];
	const build = JSON.parse(await read("build.json"));
	assert.deepEqual(
		Object.keys(files).sort(),
		Object.keys(build.files).sort(),
		"Unexpected plugin contents",
	);
	for (const [file, hash] of Object.entries(files))
		assert.equal(hash, build.files[file], `Stale build: ${file}`);
	const paths = [...Object.keys(files), "build.json"];
	const review = [];
	if (paths.length > 512) review.push("more than 512 files");
	const normalized = new Set();
	const directories = new Set();
	let size = 0;
	for (const file of paths) {
		const parts = file.split("/");
		assert.ok(parts.length <= 20, file);
		for (let i = 1; i < parts.length; i++)
			directories.add(parts.slice(0, i).join("/"));
		for (const part of parts) {
			assert.equal(part, part.trim(), file);
			assert.doesNotMatch(
				part,
				/[\\:]|\.$|^(?:\.DS_Store|Thumbs\.db|desktop\.ini|__MACOSX|\.gitattributes)$|^(?:con|nul|prn|aux|com[1-9]|lpt[1-9])(?:\.|$)/i,
				file,
			);
		}
		const key = file.normalize("NFC").toLowerCase();
		assert.ok(!normalized.has(key), `Duplicate archive path: ${file}`);
		normalized.add(key);
		assert.doesNotMatch(
			file,
			/^(?:hooks\/|\.app\.json$|\.mcp\.json$|\.codex-plugin\/)/i,
			file,
		);
		const bytes = (await stat(join(root, file))).size;
		assert.ok(bytes < 5 * MiB, `Claude requires files under 5 MiB: ${file}`);
		size += bytes;
		if (
			bytes >= 256 * 1024 &&
			!/\.(png|webp|gif|jpe?g|woff2?|ttf|otf)$/i.test(file)
		)
			review.push(file);
	}
	assert.ok(paths.length + directories.size <= 5000, "OpenAI ZIP entry limit");
	assert.ok(size < 256 * MiB, "Claude unpacked size limit");
	assert.equal(build.hooks, false, "Use the standard build");
	const plugin = JSON.parse(await read("plugin.json"));
	const claude = JSON.parse(await read(".claude-plugin/plugin.json"));
	assert.equal(
		plugin.$schema,
		"https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
		"Plugin schema",
	);
	assert.equal(plugin.name, "umpire");
	assert.match(plugin.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
	assert.equal(plugin.version, build.version);
	for (const name of [
		"name",
		"version",
		"description",
		"author",
		"license",
		"homepage",
	])
		assert.deepEqual(claude[name], plugin[name], name);
	assert.equal(plugin.license, "MIT");
	field("description", plugin.description, 1024, true);
	field("author", plugin.author.name, 120);
	const settings = plugin.extensions["com.openai"];
	for (const manifest of [plugin, settings, claude])
		for (const key of ["hooks", "apps"]) assert.ok(!(key in manifest), key);
	const ui = settings.interface;
	field("displayName", ui.displayName, 30);
	field("shortDescription", ui.shortDescription, 30);
	field("developerName", ui.developerName, 80);
	field("longDescription", ui.longDescription, 4000, true);
	assert.equal(ui.category, "Developer Tools");
	assert.equal(ui.websiteURL, repository);
	assert.equal(plugin.homepage, repository);
	assert.equal(claude.documentationUrl, `${repository}/blob/main/INSTALL.md`);
	for (const [key, path] of Object.entries({
		privacyPolicy: "blob/main/PRIVACY.md",
		support: "issues",
		termsOfService: "blob/main/README.md#terms-of-use",
	})) {
		assert.equal(ui[`${key}URL`], `${repository}/${path}`, key);
		assert.equal(claude[`${key}Url`], ui[`${key}URL`], key);
	}
	for (const path of ["INSTALL.md", "LICENSE", "PRIVACY.md", "SECURITY.md"])
		assert.ok((await read(path)).trim(), path);
	const readme = await read("README.md");
	assert.ok(
		readme
			.replace(/```.*?```/gs, "")
			.trim()
			.split(/\s+/).length >= 40,
		"README too short",
	);
	assert.match(readme, /^### Terms of use$/m);
	assert.match(readme, /\]\(PRIVACY\.md\)/);
	assert.doesNotMatch(readme, /<img\b/i, "Use Markdown for bundled images");
	assert.equal(claude.icon, ui.logo, "Claude icon and OpenAI logo differ");
	for (const icon of new Set([
		ui.logo,
		ui.composerIcon,
		ui.logoDark,
		ui.composerIconDark,
	])) {
		assert.ok(
			icon?.startsWith("./") && Object.hasOwn(files, icon.slice(2)),
			"Missing bundled icon",
		);
		const image = new Bun.Image(await readFile(join(root, icon)));
		const { format, width, height } = await image.metadata();
		assert.ok(
			format === "png" && width === height && width >= 48 && width <= 4096,
			icon,
		);
		await image.resize(1, 1).png().bytes();
	}
	assert.equal(settings.onboardingSkill, "./skills/umpire/SKILL.md");
	const skills = paths.filter((path) => /(^|\/)SKILL\.md$/i.test(path)).sort();
	assert.deepEqual(
		skills,
		["review", "umpire", "verify"].map((name) => `skills/${name}/SKILL.md`),
		"Unexpected or nested skill",
	);
	for (const path of skills) {
		const match = /^---\r?\n(.*?)\r?\n---\r?\n(.+)$/s.exec(await read(path));
		assert.ok(match?.[2].trim(), path);
		const skill = Bun.YAML.parse(match[1]);
		assert.equal(skill.name, path.split("/")[1], path);
		field(path, skill.description, 1024, true);
		const agent = Bun.YAML.parse(
			await read(`skills/${skill.name}/agents/openai.yaml`),
		);
		for (const key of ["display_name", "short_description"])
			assert.ok(agent.interface[key]?.trim(), key);
	}
	const portable = JSON.parse(await read("mcp.json"));
	assert.equal(
		portable.$schema,
		"https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
		"MCP schema",
	);
	for (const [manifest, args] of [
		[portable, [`\${PLUGIN_ROOT}/runtime/server.js`]],
		[claude, ["--no-install", `\${CLAUDE_PLUGIN_ROOT}/runtime/server.js`]],
	]) {
		assert.deepEqual(Object.keys(manifest.mcpServers), ["umpire"]);
		const server = manifest.mcpServers.umpire;
		assert.equal(server.type, "stdio");
		assert.equal(server.command, "bun");
		assert.deepEqual(server.args, args);
	}
	assert.ok(files["runtime/server.js"]);
	return { fileCount: paths.length, review, version: plugin.version };
}

export async function packageDirectories(root, output) {
	const { version, fileCount, review } = await checkDirectories(root);
	const stage = await mkdtemp(join(output, ".directory-"));
	const name = `umpire-openai-${version}.zip`;
	try {
		const archive = resolve(stage, name);
		const zip = (...args) =>
			execFileSync("python3", ["-I", "-m", "zipfile", ...args], {
				cwd: root,
				encoding: "utf8",
			});
		zip("-c", archive, ...(await readdir(root)).sort());
		assert.ok(
			(await stat(archive)).size <= 100_000_000,
			"OpenAI ZIP size limit",
		);
		assert.equal(zip("-t", archive).trim(), "Done testing");
		await rename(archive, join(output, name));
	} finally {
		await rm(stage, { force: true, recursive: true });
	}
	console.log(
		`Checked ${fileCount} files. Prepared ${name} for desktop review.`,
	);
	console.log(
		"Claude reviewer checks include the JavaScript MCP server and large files:",
		review,
	);
	console.log(
		"OpenAI local MCP submission requires partner approval and manual review of operation tools.",
	);
}

if (import.meta.main) await packageDirectories("dist/plugin", "dist");
