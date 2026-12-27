import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { bundleFiles } from "../../scripts/bundle-files.mjs";
import {
	checkDirectories,
	packageDirectories,
} from "../../scripts/verify-directories.mjs";

test("the desktop ZIP installs the same payload and directory checks reject regressions", async (t) => {
	const temp = await mkdtemp(join(tmpdir(), "umpire-directories-"));
	t.after(() => rm(temp, { force: true, recursive: true }));
	const source = new URL("../../dist/plugin/", import.meta.url);
	const root = join(temp, "plugin");
	await cp(source, root, { recursive: true });
	const inventory = join(root, "build.json");
	const build = JSON.parse(await readFile(inventory, "utf8"));
	const report = await checkDirectories(root);
	assert.ok(report.review.includes("runtime/server.js"));
	await packageDirectories(root, temp);
	const extracted = join(temp, "unpacked");
	execFileSync("python3", [
		"-I",
		"-m",
		"zipfile",
		"-e",
		join(temp, `umpire-openai-${build.version}.zip`),
		extracted,
	]);
	assert.deepEqual(await bundleFiles(extracted), await bundleFiles(root));

	async function reject(file, value, reason) {
		const path = join(root, file);
		const original = build.files[file] ? await readFile(path) : undefined;
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, value);
		const files = await bundleFiles(root);
		delete files["build.json"];
		await writeFile(inventory, JSON.stringify({ ...build, files }));
		await assert.rejects(checkDirectories(root), reason);
		if (original) await writeFile(path, original);
		else await rm(path);
	}
	await reject(
		"workflow/dist/specialist.mjs",
		Buffer.alloc(5 * 1024 * 1024),
		/under 5 MiB/,
	);
	await reject(
		"skills/umpire/assets/notes/SKILL.md",
		"example",
		/nested skill/,
	);
	await reject("hooks/hooks.json", "{}", /hooks/);
	await reject(
		"skills/review/SKILL.md",
		"---\nname: review\n---\nReview",
		/SKILL.md/,
	);
	await reject(
		"assets/umpire.png",
		await readFile(join(root, "runtime/ui/assets/umpire-icon.png")),
		/umpire.png/,
	);
	const manifest = JSON.parse(
		await readFile(join(root, "plugin.json"), "utf8"),
	);
	await reject(
		"plugin.json",
		JSON.stringify({ ...manifest, $schema: undefined }),
		/Plugin schema/,
	);
	const listing = manifest.extensions["com.openai"].interface;
	for (const [key, value, reason] of [
		["shortDescription", "x".repeat(31), /shortDescription/],
		["privacyPolicyURL", "http://example.test", /privacyPolicy/],
		["logo", "./absent.png", /Claude icon and OpenAI logo differ/],
		["logoDark", "./absent.png", /Missing bundled icon/],
	]) {
		const previous = listing[key];
		listing[key] = value;
		await reject("plugin.json", JSON.stringify(manifest), reason);
		listing[key] = previous;
	}
});
