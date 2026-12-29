import {
	copyFileSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { guides } from "./guides.mjs";
import { pages } from "./pages.mjs";

const source = import.meta.dirname;
const output = resolve(source, "../../dist/pages");
const ui = "../../runtime/ui/";
const diagrams = "../../docs/lifecycle/";

const base = new URL(
	process.env.PAGES_URL || "https://tomastech.github.io/umpire/",
);
if (
	base.protocol !== "https:" ||
	base.username ||
	base.password ||
	base.search ||
	base.hash
)
	throw new Error("Expected an HTTPS Pages URL");
if (!base.pathname.endsWith("/")) base.pathname += "/";
const absolute = (path) => new URL(path, base).href;
function copy(from, to = from) {
	const file = join(output, to);
	mkdirSync(dirname(file), { recursive: true });
	copyFileSync(join(source, from), file);
}

rmSync(output, { force: true, recursive: true });
copy("styles.css");
for (const art of new Set(pages.map((page) => page.art))) {
	copy(`art/${art}.webp`);
	copy(`art/${art}-small.webp`);
}
for (const { id } of pages) copy(`social/${id}.jpg`);
for (const { id } of guides) {
	for (const theme of ["light", "dark"]) copy(`screens/${id}-${theme}.webp`);
}
for (const name of [
	"theme.css",
	"assets/archivo.woff2",
	"assets/archivo-black.woff2",
	"assets/archivo-OFL.txt",
	"assets/archivo-black-OFL.txt",
	"assets/umpire.webp",
	"assets/umpire-wordmark.webp",
	"assets/umpire-icon.png",
]) {
	copy(ui + name, `ui/${name}`);
}
const notices = new Set();
for (const name of ["umpire-map.html", "umpire.html"]) {
	copy(diagrams + name, `diagrams/${name}`);
	const diagram = readFileSync(join(source, diagrams, name), "utf8");
	let notice = "";
	new HTMLRewriter()
		.on("#archify-software-notices", {
			text(chunk) {
				notice += chunk.text;
			},
		})
		.transform(diagram);
	notices.add(JSON.parse(notice));
}
writeFileSync(join(output, "diagrams/notices.txt"), [...notices].join("\n\n"));
const license = readFileSync(join(source, "../../LICENSE"), "utf8");
const html = readFileSync(join(source, "index.html"), "utf8")
	.replaceAll(ui, "ui/")
	.replaceAll(diagrams, "diagrams/");
// Each distinct screen has a canonical directory. Deep links to a heading
// or an installation choice share the parent page's search and social identity.
const routes = new Map();
const targets = new Map();
const entries = [];
for (const page of pages) {
	const { id, section = id, panel } = page;
	const path =
		id === "overview" ? "" : section === id ? `${id}/` : `${section}/${id}/`;
	routes.set(path, { focus: panel, page, section });
	targets.set(panel ?? id, path);
	if (section === id) targets.set(id, path);
}

let section;
const stack = [];
new HTMLRewriter()
	.on("main > section", {
		element(el) {
			section = el.getAttribute("id");
		},
	})
	.on("article, #overview details, [data-file], #installation > div", {
		element(el) {
			const id = el.getAttribute("id") ?? el.getAttribute("href").slice(1);
			if (!targets.has(id)) {
				const parent = targets.get(section);
				const path = `${parent}${id}/`;
				routes.set(path, { ...routes.get(parent), focus: id });
				targets.set(id, path);
			}
			const host = {
				claude: "Claude Code",
				codex: "Codex",
				terminal: "Terminal",
			}[id];
			const entry = {
				id,
				path: targets.get(id),
				text: "",
				title: host ? `Install Umpire · ${host}` : "",
			};
			entries.push(entry);
			stack.push(entry);
			el.onEndTag(() => {
				stack.pop();
			});
		},
		text(chunk) {
			if (stack.length) stack.at(-1).text += chunk.text;
		},
	})
	.on("article h2, #overview summary, [data-file]", {
		text(chunk) {
			stack.at(-1).title += chunk.text;
		},
	})
	.transform(html);
for (const item of entries) {
	item.title = item.title.trim();
	item.text =
		item.id === "installation"
			? "portable skills MCP Unsloth Studio"
			: item.text.trim().replace(/\s+/g, " ");
	const guide = guides.find((guide) => guide.id === item.id);
	if (guide)
		item.text += ` ${[guide.example, ...guide.steps, guide.recovery].join(" ")}`;
}
for (const { id, title, section } of pages) {
	if (!section)
		entries.push({
			id,
			path: targets.get(id),
			text: id,
			title: title.split(" | ")[0],
		});
}
const script = ["examples.js", "docs.js"]
	.map((file) => readFileSync(join(source, file), "utf8"))
	.join("\n");
writeFileSync(
	join(output, "docs.js"),
	`const entries=${JSON.stringify(entries)};\n${script}`,
);

function metadata({ id, title, description, lines }, url, primaryImage) {
	const image = absolute(`social/${id}.jpg`);
	const alt = `Umpire Docs — ${lines.join(" ")}`;
	const site = {
		"@id": absolute("#website"),
		"@type": "WebSite",
		name: "Umpire Docs",
		url: base.href,
	};
	const page = {
		"@id": `${url}#webpage`,
		"@type": "WebPage",
		description,
		inLanguage: "en",
		isPartOf: { "@id": site["@id"] },
		name: title,
		primaryImageOfPage: {
			"@type": "ImageObject",
			url: primaryImage,
		},
		url,
	};
	const graph = JSON.stringify({
		"@context": "https://schema.org",
		"@graph": [site, page],
	}).replaceAll("<", "\\u003c");
	const tags = {
		author: "Tomas Jurkevičius",
		description,
		"og:description": description,
		"og:image": image,
		"og:image:alt": alt,
		"og:image:height": "630",
		"og:image:type": "image/jpeg",
		"og:image:width": "1200",
		"og:locale": "en_US",
		"og:site_name": "Umpire Docs",
		"og:title": title,
		"og:type": "website",
		"og:url": url,
		robots: "max-image-preview:large",
		"twitter:card": "summary_large_image",
		"twitter:description": description,
		"twitter:image": image,
		"twitter:image:alt": alt,
		"twitter:title": title,
	};
	return [
		`<title>${Bun.escapeHTML(title)}</title>`,
		`<link rel="canonical" href="${Bun.escapeHTML(url)}">`,
		...Object.entries(tags).map(
			([name, value]) =>
				`<meta ${name.startsWith("og:") ? "property" : "name"}="${name}" content="${Bun.escapeHTML(value)}">`,
		),
		`<script type="application/ld+json">${graph}</script>`,
	].join("\n\t");
}

const screens = {
	dashboard: [
		1152,
		960,
		"The weekly calendar and board show three Design tasks across Ready, In progress and Needs Review.",
	],
	delivery: [
		1080,
		1160,
		"The delivery inspector shows an outstanding assignment, pending human acceptance and missing merge evidence.",
	],
	guest: [
		850,
		420,
		"Open review reserves the invitation for this browser tab.",
	],
	hosts: [
		1080,
		640,
		"The Integrated hosts node connects your agent to shared skills and the Umpire runtime.",
	],
	intake: [
		720,
		456,
		"New task records the expected owner filter after closing the colour proof with Escape.",
	],
	profiles: [
		1280,
		960,
		"In Fieldnotes, a Reader can inspect Juniper Studio details while Edit client stays disabled.",
	],
	reviews: [
		700,
		260,
		"The review card shows the pull request, reviewer request, author and branches.",
	],
	sync: [
		720,
		364,
		"Manual sync is selected for the sample GitHub destination example/print-studio.",
	],
	verification: [
		1280,
		908,
		"Live preview highlights the matching colour proof and asks the reviewer to confirm it.",
	],
};
function picture(guide, prefix) {
	const [width, height, caption] = screens[guide.id];
	const path = `${prefix}screens/${guide.id}`;
	return `<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.webp"><img src="${path}-light.webp" loading="lazy" width="${width}" height="${height}" alt="${Bun.escapeHTML(caption)}"></picture>`;
}
function featureEntry(guide, prefix) {
	const heading =
		guide.id === "guest"
			? `${guide.name} <small>Experimental</small>`
			: guide.name;
	return `<a class="topic-link" href="${prefix}${targets.get(guide.id)}">
		<div><h2>${heading}</h2><p>${Bun.escapeHTML(guide.description)}</p><span>Read guide <svg class="link-icon" aria-hidden="true"><use href="#arrow"/></svg></span></div>
		${picture(guide, prefix)}</a>`;
}
function walkthrough(guide, prefix) {
	return `<figure><a class="enlarge" href="${prefix}screens/${guide.id}-light.webp" target="_blank" rel="noopener">${picture(guide, prefix)}</a>
		<figcaption>${Bun.escapeHTML(screens[guide.id][2])} <a class="enlarge" href="${prefix}screens/${guide.id}-light.webp" target="_blank" rel="noopener">View full size <svg class="link-icon" aria-hidden="true"><use href="#external"/></svg></a></figcaption></figure>
		<h2>${Bun.escapeHTML(guide.exampleTitle)}</h2>
		<pre>${Bun.escapeHTML(guide.example)}</pre>
		<ol>${guide.steps.map((step) => `<li>${Bun.escapeHTML(step)}</li>`).join("")}</ol>
		<h2>Troubleshooting</h2><p>${Bun.escapeHTML(guide.recovery)}</p>`;
}
const sitemap = [];
for (const [path, { page, section, focus }] of routes) {
	const canonical = targets.get(page.panel ?? page.id);
	const url = absolute(canonical);
	const prefix = "../".repeat(path.split("/").length - 1);
	const active = ["codex", "claude", "terminal"].includes(focus)
		? focus
		: page.panel;
	const guide = page.section === "features";
	const primaryImage = absolute(
		guide ? `screens/${page.id}-light.webp` : `art/${page.art}.webp`,
	);
	const document = new HTMLRewriter()
		.on("#mit", {
			element(el) {
				el.setInnerContent(license);
			},
		})
		.on("head > title", {
			element(el) {
				el.replace(metadata(page, url, primaryImage), { html: true });
			},
		})
		.on("main > section", {
			element(el) {
				if (el.getAttribute("id") !== section) el.remove();
				else if (focus && focus !== active)
					el.setAttribute("data-focus", focus);
			},
		})
		.on("#examples article", {
			element(el) {
				if (el.getAttribute("id") !== active) el.remove();
			},
		})
		.on("#features > h1", {
			element(el) {
				if (guide)
					el.replace(
						`<a class="back" href="${prefix}features/#${page.id}">← All features</a>`,
						{ html: true },
					);
			},
		})
		.on("#features > .intro", {
			element(el) {
				if (guide) el.remove();
			},
		})
		.on("#features article", {
			element(el) {
				const id = el.getAttribute("id");
				if (page.id === "features")
					el.setInnerContent(
						featureEntry(
							guides.find((item) => item.id === id),
							prefix,
						),
						{ html: true },
					);
				else if (id !== active) el.remove();
				else {
					el.setAttribute("class", "guide");
					el.append(walkthrough(page, prefix), { html: true });
				}
			},
		})
		.on("#features article h2", {
			element(el) {
				if (guide) el.tagName = "h1";
			},
		})
		.on("#installation > div", {
			element(el) {
				if (el.getAttribute("id") !== active) el.setAttribute("hidden", "");
			},
		})
		.on("details", {
			element(el) {
				if (el.getAttribute("id") === focus) el.setAttribute("open", "");
			},
		})
		.on('[src], link[href], [data-file], .full, a[href$=".txt"]', {
			element(el) {
				for (const key of ["src", "href", "data-file"]) {
					const value = el.getAttribute(key);
					if (value && !value.startsWith("#"))
						el.setAttribute(key, prefix + value);
				}
				if (el.hasAttribute("srcset"))
					el.setAttribute(
						"srcset",
						el.getAttribute("srcset").replaceAll("art/", `${prefix}art/`),
					);
				if (el.getAttribute("class") === "full" && active === "lifecycle")
					el.setAttribute("href", `${prefix}diagrams/umpire.html`);
			},
		})
		.on("a[href^='#']", {
			element(el) {
				const target = el.getAttribute("href").slice(1);
				if (target === "content") return;
				if (page.id === "features" && guides.some((item) => item.id === target))
					return;
				if (!targets.has(target))
					throw new Error(`Unknown destination ${target}`);
				el.setAttribute("href", prefix + targets.get(target) || "./");
				if (
					(target === section && section !== "overview") ||
					target === active ||
					target === focus
				)
					el.setAttribute("aria-current", "page");
			},
		})
		.transform(html);
	mkdirSync(join(output, path), { recursive: true });
	writeFileSync(join(output, path, "index.html"), document);
	if (path === canonical)
		sitemap.push(
			`<url><loc>${Bun.escapeHTML(url)}</loc><image:image><image:loc>${Bun.escapeHTML(primaryImage)}</image:loc></image:image></url>`,
		);
}
writeFileSync(
	join(output, "sitemap.xml"),
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemap.join("\n")}
</urlset>\n`,
);
