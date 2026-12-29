import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const here = (name) => new URL(name, import.meta.url);
const read = (name) => readFileSync(here(name), "utf8");
const ui = "../../runtime/ui/";
const theme = read(`${ui}theme.css`);
const fonts = theme.slice(0, theme.indexOf(":root {"));
const tokens = theme
	.slice(fonts.length, theme.indexOf(".umpire-brand {"))
	.replaceAll(":root[data-theme", "[data-theme");
assert(
	tokens.includes("--background:") && tokens.includes("--motion-feedback:"),
);

function embed(css) {
	return css.replace(/url\("\.\/assets\/([\w.-]+)"\)/g, (_, file) => {
		const mime = file.endsWith(".woff2") ? "font/woff2" : "image/webp";
		const bytes = readFileSync(here(`${ui}assets/${file}`));
		return `url("data:${mime};base64,${bytes.toString("base64")}")`;
	});
}

const licenses = ["archivo", "archivo-black"].map((name) =>
	read(`${ui}assets/${name}-OFL.txt`).trim(),
);
const fontBlock = `/* Umpire fonts
${licenses.join("\n")}
*/
${embed(fonts)}/* End Umpire fonts */`;
const brand = `<!-- Umpire appearance -->
<style id="umpire-theme">
${embed(tokens)}
${embed(read("diagram.css"))}
</style>
<script>
addEventListener("DOMContentLoaded", () => {
	document.querySelector(".diagram-container").dataset.wideDiagram = "true";
});
if (window.parent !== window) {
	const root = document.documentElement;
	root.classList.add("in-guide");
	const sync = () => window.parent.postMessage({
		page: location.pathname.split("/").pop(), theme: root.dataset.theme
	}, "*");
	new MutationObserver(sync).observe(root, {attributeFilter: ["data-theme"]});
	addEventListener("load", sync);
}
</script>
<!-- End Umpire appearance -->`;

for (const name of ["umpire-map.html", "umpire.html"]) {
	const html = read(name)
		// Retain Umpire's motionHandle name for Archify's two route animation blocks.
		.replace(
			/^ {8}if \((?:journeyOwnerToken && options\.release !== false && Archify\.motionGovernor|Archify\.motionGovernor && Archify\.motionGovernor\.capable)\) \{[\s\S]*?^ {8}\}/gm,
			(block) => block.replace(/\btoken\b/g, "motionHandle"),
		)
		.replace(
			"location.assign(withReaderContext(parent));",
			`var target = new URL('./', location.href);
        var parts = /^([^?#]+)(\\?[^#]*)?(#.*)?$/.exec(withReaderContext(parent));
        target.pathname += parts[1];
        target.search = parts[2] || '';
        target.hash = parts[3] || '';
        location.assign(target.href);`,
		)
		.replace(/^[\t ]+$/gm, "")
		.replace(/\/\* Umpire fonts[\s\S]*?\/\* End Umpire fonts \*\/\n/, "")
		.replace(
			/<!-- Umpire appearance -->[\s\S]*?<!-- End Umpire appearance -->\n/,
			"",
		);
	for (const marker of [
		'<style id="archify-fonts">',
		"</head>",
		"target.pathname += parts[1];",
		String.raw`return /^[A-Za-z0-9][A-Za-z0-9._-]*\.html`,
		'data-preset="classic"',
	])
		assert(html.includes(marker), `${name} needs review. Missing ${marker}`);
	const branded = html
		.replace('<style id="archify-fonts">\n', (tag) => `${tag}${fontBlock}\n`)
		.replace("</head>", () => `${brand}\n</head>`)
		.replace(
			/<svg viewBox=(?=[^>]+aria-labelledby="archify-diagram-title )/,
			'<svg id="umpire-graph" viewBox=',
		)
		.replaceAll(
			'"viewer.preset.classic":"Classic"',
			'"viewer.preset.classic":"Umpire"',
		)
		.replaceAll(
			'"viewer.preset.classic.short":"Classic"',
			'"viewer.preset.classic.short":"Umpire"',
		)
		.replace("<strong>Classic</strong>", "<strong>Umpire</strong>")
		.replaceAll("Stable technical default", "Umpire design system");
	assert(
		branded.includes(fontBlock) && branded.includes('<svg id="umpire-graph"'),
	);
	writeFileSync(here(name), branded);
}
