import assert from "node:assert/strict";
import { readdir, readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { readmeImage, releaseScreenshot } from "./affected-checks.mjs";

const generatedDirectories = new Set([
	".git",
	".nx",
	"node_modules",
	"dist",
	".well-known",
	".swc",
	"__pycache__",
]);

// Use the Markdown renderer so code examples are ignored and reference-style links,
// table cells, images and repeated heading IDs are checked as a reader sees them.
export async function checkReferences(
	directory,
	{ source = false, readmeImages } = {},
) {
	const root = await realpath(directory);
	const pages = new Map();
	let checked = 0;
	const errors = [];
	function inside(path) {
		const rel = relative(root, path);
		return rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
	}
	function isGeneratedSourcePath(path) {
		return relative(root, path)
			.split(sep)
			.some((part) => generatedDirectories.has(part));
	}
	async function visit(folder) {
		for (const entry of await readdir(folder, { withFileTypes: true })) {
			const path = join(folder, entry.name);
			if (entry.isDirectory()) {
				if (!source || !isGeneratedSourcePath(path)) await visit(path);
			} else if (entry.isFile() && /\.md$/i.test(entry.name)) {
				const ids = new Set();
				const links = [];
				const html = Bun.markdown.html(await readFile(path, "utf8"), {
					autolinks: true,
					headings: { ids: true },
					tables: true,
				});
				await new HTMLRewriter()
					.on("[id]", {
						element: (el) => {
							ids.add(el.getAttribute("id"));
						},
					})
					.on("a[href]", {
						element: (el) => {
							links.push(el.getAttribute("href"));
						},
					})
					.on("img[src]", {
						element: (el) => {
							const src = el.getAttribute("src");
							links.push(src);
							if (path === join(root, "README.md")) readmeImages?.add(src);
						},
					})
					.transform(new Response(html))
					.text();
				pages.set(path, { ids, links });
			}
		}
	}
	await visit(root);
	for (const [page, { links }] of pages) {
		for (const link of links) {
			if (/^(?:https?:|\/\/)/i.test(link)) {
				if (
					page !== join(root, "README.md") &&
					page !== join(root, "INSTALL.md")
				) {
					errors.push(
						`${relative(root, page)} -> ${link} (external web links belong in the root README.md or INSTALL.md)`,
					);
				}
				continue;
			}
			if (/^mailto:/i.test(link)) continue;
			checked++;
			try {
				const [location, fragment] = link.split(/#(.*)/s);
				const pathname = decodeURIComponent(location.split("?")[0]);
				if (isAbsolute(pathname) || /^\w+:/.test(pathname))
					throw new Error("nonportable path");
				const target = pathname ? resolve(dirname(page), pathname) : page;
				if (!inside(target)) throw new Error("outside the project");
				const actual = await realpath(target);
				if (!inside(actual)) throw new Error("outside the project");
				if (source && isGeneratedSourcePath(actual))
					throw new Error("generated or dependency-owned target");
				if (
					fragment &&
					pages.has(actual) &&
					!pages.get(actual).ids.has(decodeURIComponent(fragment))
				)
					throw new Error("missing heading");
			} catch (error) {
				const reason = error.code === "ENOENT" ? "missing file" : error.message;
				errors.push(`${relative(root, page)} -> ${link} (${reason})`);
			}
		}
	}
	if (errors.length) throw new Error(errors.sort().join("\n"));
	return { links: checked, pages: pages.size };
}

export async function checkReadmeImages(root, output, readme, changed) {
	const rendered = new Set();
	const images = new Set(changed.filter((path) => path.endsWith(".png")));
	await new HTMLRewriter()
		.on("img[src]", {
			element: (el) => {
				const target = el.getAttribute("src");
				rendered.add(target);
				const path = target.replace(/^assets\//, "plugin/assets/");
				if (readmeImage(path)) images.add(path);
			},
		})
		.transform(new Response(Bun.markdown.html(readme)))
		.text();
	for (const path of images) {
		const target = path.replace(/^plugin\//, "");
		const bytes = await readFile(join(root, path));
		if (rendered.has(target)) {
			assert.ok(
				bytes.equals(await readFile(join(output, target))),
				`Packaged image differs: ${path}`,
			);
		} else {
			assert.ok(
				releaseScreenshot(path),
				`Packaged README must render ${target}`,
			);
		}
		assert.ok(
			bytes
				.subarray(-12)
				.equals(Buffer.from("0000000049454e44ae426082", "hex")),
			`Invalid PNG ending: ${path}`,
		);
		const image = new Bun.Image(bytes);
		const { format, width, height } = await image.metadata();
		assert.equal(format, "png", path);
		assert.ok(width * height <= 32_000_000, `Oversized screenshot: ${path}`);
		await image.resize(1, 1).png().bytes();
	}
}

if (import.meta.main) {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const result = await checkReferences(root, { source: true });
	console.log(
		`Source: ${result.pages} Markdown files, ${result.links} local links.`,
	);
}
