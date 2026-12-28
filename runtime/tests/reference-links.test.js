import assert from "node:assert/strict";
import {
	mkdir,
	mkdtemp,
	readFile,
	rm,
	symlink,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	checkReadmeImages,
	checkReferences,
} from "../../scripts/check-references.mjs";

test("packaged README screenshots must render, match the source and decode", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-screenshot-"));
	try {
		const output = join(root, "dist");
		await mkdir(join(root, "docs"));
		await mkdir(join(output, "docs"), { recursive: true });
		const path = "docs/umpire-example.png";
		const png = await readFile(
			new URL("../../docs/umpire.png", import.meta.url),
		);
		const readme = `![Example](${path})`;
		await writeFile(join(root, path), png);
		await writeFile(join(output, path), png);
		await checkReadmeImages(root, output, readme, [path]);
		await assert.rejects(
			checkReadmeImages(root, output, `\`${readme}\``, [path]),
			/must render/,
		);
		const broken = Buffer.concat([png.subarray(0, 33), png.subarray(-12)]);
		await writeFile(join(output, path), broken);
		await assert.rejects(
			checkReadmeImages(root, output, readme, [path]),
			/differs/,
		);
		await writeFile(join(root, path), broken);
		await assert.rejects(
			checkReadmeImages(root, output, readme, ["README.md"]),
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("release screenshots are decoded and only root README images require a packaged copy", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "umpire-release-image-"));
	t.after(() => rm(root, { force: true, recursive: true }));
	const output = join(root, "dist");
	const dir = "docs/releases/12.34.56";
	const path = `${dir}/new-view.png`;
	const readme = `![Preview](${path})`;
	const png = await readFile(new URL("../../docs/umpire.png", import.meta.url));
	await mkdir(join(root, dir), { recursive: true });
	await writeFile(join(root, path), png);
	await checkReadmeImages(root, output, "", [path]);
	await assert.rejects(
		checkReadmeImages(root, output, readme, ["README.md"]),
		/ENOENT/,
	);
	await mkdir(join(output, dir), { recursive: true });
	await writeFile(join(output, path), png);
	await checkReadmeImages(root, output, readme, [path]);
	await writeFile(join(root, path), "invalid");
	await assert.rejects(
		checkReadmeImages(root, output, readme, [path]),
		/differs/,
	);
	await assert.rejects(
		checkReadmeImages(root, output, "", [path]),
		/Invalid PNG/,
	);
});

test("skips build output only during source validation", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-reference-"));
	try {
		const dist = join(root, "dist");
		await mkdir(dist);
		await writeFile(join(dist, "INSTALL.md"), "[Guide](https://example.test)");
		const readme = join(root, "README.md");
		await writeFile(readme, "# Umpire");
		assert.deepEqual(await checkReferences(root, { source: true }), {
			links: 0,
			pages: 1,
		});
		await assert.rejects(checkReferences(root), /external web links/);
		await writeFile(readme, "[Generated guide](dist/INSTALL.md)");
		await assert.rejects(
			checkReferences(root, { source: true }),
			/generated or dependency-owned target/,
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("checks root guides, reference definitions, images and headings without treating sample code as links", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-reference-"));
	try {
		await mkdir(join(root, "guides"));
		await writeFile(
			join(root, "guides", "recipe.md"),
			"# Recipe\n\n## Run it\n",
		);
		await writeFile(join(root, "figure.svg"), "<svg/>");
		const valid = [
			"[recipe][guide]",
			"",
			"[guide]: guides/recipe.md#run-it",
			"",
			"![figure](figure.svg)",
			"",
			"```md",
			"[example](absent.md)",
			"```",
		].join("\n");
		const entry = join(root, "DESIGN.md");
		await writeFile(entry, valid);
		assert.deepEqual(await checkReferences(root), { links: 2, pages: 2 });
		for (const [link, error] of [
			["guides/missing.md", /missing file/],
			["guides/recipe.md#absent", /missing heading/],
			["../outside.md", /outside the project/],
		]) {
			await writeFile(entry, `${valid}\n\n[brief](${link})\n`);
			await assert.rejects(checkReferences(root), error);
		}
		await symlink(tmpdir(), join(root, "escape"));
		await writeFile(entry, "[escaped](escape)");
		await assert.rejects(checkReferences(root), /outside the project/);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("only the root README and INSTALL may link to web sources", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-web-links-"));
	try {
		const docs = join(root, "guides");
		await mkdir(docs);
		const url = "https://example.test/guide";
		await writeFile(join(root, "README.md"), `[Guide](${url})`);
		await writeFile(join(root, "INSTALL.md"), `[Guide](${url})`);
		const nested = join(docs, "INSTALL.md");
		await writeFile(nested, `\`\`\`json\n{"example": "${url}"}\n\`\`\``);
		for (const source of [false, true]) {
			assert.deepEqual(await checkReferences(root, { source }), {
				links: 0,
				pages: 3,
			});
		}
		for (const markdown of [
			`[Guide](${url})`,
			`[Guide][ref]\n\n[ref]: ${url}`,
			"![Remote image](//example.test/image.png)",
			`See ${url}`,
			"See www.example.test/guide",
		]) {
			await writeFile(nested, markdown);
			for (const source of [false, true]) {
				await assert.rejects(
					checkReferences(root, { source }),
					/guides[/\\]INSTALL\.md.*external web links/,
				);
			}
		}
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
