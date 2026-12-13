import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkReferences } from "../../scripts/check-references.mjs";

test("skips generated voting board worktrees only during source validation", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-demo-references-"));
	try {
		const demo = join(root, "artifacts", "voting-board", "worktrees", "demo");
		await mkdir(demo, { recursive: true });
		await writeFile(join(demo, "INSTALL.md"), "[Guide](https://example.test)");
		const readme = join(root, "README.md");
		await writeFile(readme, "# Umpire");
		assert.deepEqual(await checkReferences(root, { source: true }), {
			links: 0,
			pages: 1,
		});
		await assert.rejects(checkReferences(root), /external web links/);
		await writeFile(
			readme,
			"[Generated guide](artifacts/voting-board/worktrees/demo/INSTALL.md)",
		);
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
