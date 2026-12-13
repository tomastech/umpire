import { readdir, readFile, realpath } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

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
export async function checkReferences(directory, { source = false } = {}) {
	const root = await realpath(directory);
	const pages = new Map();
	let checked = 0;
	const errors = [];
	function inside(path) {
		const rel = relative(root, path);
		return rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
	}
	function isGeneratedSourcePath(path) {
		const parts = relative(root, path).split(sep);
		return (
			(parts[0] === "artifacts" && parts[1] === "voting-board") ||
			parts.some((part) => generatedDirectories.has(part))
		);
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
							links.push(el.getAttribute("src"));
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

if (import.meta.main) {
	const root = fileURLToPath(new URL("../", import.meta.url));
	const result = await checkReferences(root, { source: true });
	console.log(
		`Source: ${result.pages} Markdown files, ${result.links} local links.`,
	);
}
