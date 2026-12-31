import {
	copyFileSync,
	mkdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { languages, messages, prefixFor } from "./locales.mjs";
import { pagesFor } from "./pages.mjs";

const source = import.meta.dirname;
const output = resolve(source, "../../dist/pages");
const ui = "../../runtime/ui/";
const diagrams = "../../docs/lifecycle/";

const base = new URL(process.env.PAGES_URL || "https://umpire.tomas.tech/");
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

const originals = pagesFor("en");
const movie = "video/umpire-in-chatgpt.mp4";
const poster = "video/poster.jpg";
const captions = "video/en.vtt";
const transcript = readFileSync(join(source, "video/transcript.txt"), "utf8")
	.trim()
	.split(/\r?\n\s*\r?\n/)
	.map((paragraph) => `<p>${Bun.escapeHTML(paragraph)}</p>`)
	.join("\n");
const uploadDate = new Date(
	process.env.VIDEO_PUBLISHED_AT || statSync(join(source, movie)).mtime,
).toISOString();
rmSync(output, { force: true, recursive: true });
copy("styles.css");
copy("art/proof-camera.webp");
copy("art/proof-camera-small.webp");
copy("art/proof-roller-small.webp");
for (const file of [movie, poster, captions, "video/transcript.txt"])
	copy(file);
for (const art of new Set(originals.map((page) => page.art))) {
	copy(`art/${art}.webp`);
	copy(`art/${art}-small.webp`);
}

for (const { id } of originals.filter((page) => page.section === "features")) {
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
const template = readFileSync(join(source, "index.html"), "utf8")
	.replaceAll(ui, "ui/")
	.replaceAll(diagrams, "diagrams/");
// Each distinct screen has a canonical directory. Deep links to a heading
// or an installation choice share the parent page's search and social identity.
const sitemap = [];
const indexes = {};
for (const lang of Object.keys(languages)) {
	const text = messages[lang];
	const locale = prefixFor(lang);
	const pages = pagesFor(lang);
	const chapters = [
		[0, text.watchPrompt],
		[29, text.watchLanguagePicker],
		[56, text.watchInspect],
		[80, text.watchReplay],
		[100, text.watchCompare],
		[133, text.watchReview],
		[152, text.watchMerge],
		[163, text.watchLive],
	];
	const video = {
		"@id": absolute(`${locale}watch/#video`),
		"@type": "VideoObject",
		contentUrl: absolute(movie),
		description: text.watchDescription,
		duration: "PT3M15.1S",
		hasPart: chapters.map(([startOffset, name], i) => ({
			"@type": "Clip",
			endOffset: chapters[i + 1]?.[0] ?? 195.1,
			name,
			startOffset,
			url: absolute(`${locale}watch/?t=${startOffset}`),
		})),
		inLanguage: "en",
		name: text.watch,
		thumbnailUrl: absolute(poster),
		uploadDate,
	};
	const videoSitemap = `<video:video>
	<video:thumbnail_loc>${Bun.escapeHTML(video.thumbnailUrl)}</video:thumbnail_loc>
	<video:title>${Bun.escapeHTML(video.name)}</video:title>
	<video:description>${Bun.escapeHTML(video.description)}</video:description>
	<video:content_loc>${Bun.escapeHTML(video.contentUrl)}</video:content_loc>
	<video:duration>195</video:duration>
	<video:publication_date>${video.uploadDate}</video:publication_date>
</video:video>`;
	const guides = pages.filter((page) => page.section === "features");
	for (const { id } of pages) copy(`social/${locale}${id}.jpg`);
	const html = template
		.replace('lang="en"', `lang="${lang}"`)
		.replace(/{{(\w+)}}/g, (_, key) => {
			if (!Object.hasOwn(text, key)) throw Error("Unknown message " + key);
			return Bun.escapeHTML(text[key]);
		});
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
		.on("article, .faq details, [data-file], #installation > div", {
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
					terminal: text.terminal,
				}[id];
				const entry = {
					id,
					path: targets.get(id),
					text: "",
					title: host ? `${text.installer} · ${host}` : "",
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
		.on("article h2, .faq summary, [data-file]", {
			text(chunk) {
				stack.at(-1).title += chunk.text;
			},
		})
		.transform(html);
	for (const item of entries) {
		item.title =
			{
				"plan-example": text.plan,
				"review-example": text.review,
				"verify-example": text.verify,
			}[item.id] ?? item.title.trim();
		item.text =
			item.id === "installation"
				? text.portable + " MCP Unsloth Studio"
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
				text:
					id === "watch"
						? `${id} ${text.watchLink} ${text.watchDescription}`
						: id,
				title: title.split(" | ")[0],
			});
	}
	indexes[lang] = entries;
	function metadata({ id, title, description, lines }, url, primaryImage) {
		const image = absolute(`social/${locale}${id}.jpg`);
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
			inLanguage: lang,
			isPartOf: { "@id": site["@id"] },
			name: title,
			primaryImageOfPage: {
				"@type": "ImageObject",
				url: primaryImage,
			},
			url,
		};
		const entities = [site, page];
		if (id === "watch") {
			page.mainEntity = { "@id": video["@id"] };
			entities.push(video);
		}
		const graph = JSON.stringify({
			"@context": "https://schema.org",
			"@graph": entities,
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
			"og:locale": { en: "en_US", fr: "fr_FR", lt: "lt_LT" }[lang],
			"og:site_name": "Umpire Docs",
			"og:title": title,
			"og:type": id === "watch" ? "video.other" : "website",
			"og:url": url,
			robots: "max-image-preview:large",
			"twitter:card": "summary_large_image",
			"twitter:description": description,
			"twitter:image": image,
			"twitter:image:alt": alt,
			"twitter:title": title,
		};
		if (id === "watch") {
			tags["og:video"] = video.contentUrl;
			tags["og:video:type"] = "video/mp4";
		}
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

	function picture(guide, prefix) {
		const [width, height] = guide.size;
		const path = `${prefix}screens/${guide.id}`;
		return `<picture><source media="(prefers-color-scheme: dark)" srcset="${path}-dark.webp"><img src="${path}-light.webp" loading="lazy" width="${width}" height="${height}" alt="${Bun.escapeHTML(guide.caption)}"></picture>`;
	}
	function featureEntry(guide, prefix) {
		const name = Bun.escapeHTML(guide.name);
		const heading =
			guide.id === "guest"
				? `${name} <small>${text.experimental}</small>`
				: name;
		return `<a class="topic-link" href="${prefix}${locale}${targets.get(guide.id)}">
		<div><h2>${heading}</h2><p>${Bun.escapeHTML(guide.description)}</p><span>${text.readGuide} <svg class="link-icon" aria-hidden="true"><use href="#arrow"/></svg></span></div>
		${picture(guide, prefix)}</a>`;
	}
	function walkthrough(guide, prefix) {
		return `<figure><a class="enlarge" href="${prefix}screens/${guide.id}-light.webp" target="_blank" rel="noopener">${picture(guide, prefix)}</a>
		<figcaption>${Bun.escapeHTML(guide.caption)} <a class="enlarge" href="${prefix}screens/${guide.id}-light.webp" target="_blank" rel="noopener">${text.enlarge} <svg class="link-icon" aria-hidden="true"><use href="#external"/></svg></a></figcaption></figure>
		<h2>${Bun.escapeHTML(guide.exampleTitle)}</h2>
		<pre>${Bun.escapeHTML(guide.example)}</pre>
		<ol>${guide.steps.map((step) => `<li>${Bun.escapeHTML(step)}</li>`).join("")}</ol>
		<h2>${text.trouble}</h2><p>${Bun.escapeHTML(guide.recovery)}</p>`;
	}
	function player(prefix, home) {
		const play = Bun.escapeHTML(text.watchPlay);
		const camera = `<img class="hero-art" alt="" width="1408" height="792" fetchpriority="high"
			src="${prefix}art/proof-camera.webp" srcset="${prefix}art/proof-camera-small.webp 800w, ${prefix}art/proof-camera.webp 1408w" sizes="(max-width: 820px) 90vw, min(49vw, 700px)">
			<svg class="lens" aria-hidden="true" viewBox="0 0 160 160">
				<defs><path id="ring" d="M80 80m-61 0a61 61 0 1 1 122 0a61 61 0 1 1 -122 0"/></defs>
				<g>
					<text><textPath href="#ring" startOffset="25%">${play}</textPath></text>
					<text><textPath href="#ring" startOffset="75%">${play}</textPath></text>
					<circle cx="14" cy="80" r="3"/><circle cx="146" cy="80" r="3"/>
				</g>
				<circle cx="80" cy="80" r="47"/>
				<path d="M69 58v44l34-22z"/>
			</svg>`;
		const links = chapters.map(([t, name]) => {
			const time = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
			return `<a data-time="${t}" href="${prefix + movie}#t=${t}">${time} · ${Bun.escapeHTML(name)}</a>`;
		});
		return `<div class="screen">
			<video class="poster" controls playsinline preload="none" width="1600" height="900" aria-label="${Bun.escapeHTML(text.watch)}" src="${prefix + movie}" poster="${prefix + poster}">
				<track kind="captions" src="${prefix + captions}" srclang="en" label="English">
			</video>
			<button class="play" type="button" aria-label="${play}" hidden>${home ? camera : '<svg aria-hidden="true"><use href="#play"/></svg>'}</button>
		</div>
		<div class="timeline" hidden></div>
		<details id="chapters">
			<summary><span>3:15 · ${text.watchLanguage}</span> <span class="current"></span> ${text.watchChapters}</summary>
			<ol>${links.map((link) => `<li>${link}</li>`).join("")}</ol>
		</details>
		<noscript><a class="next" href="${prefix + movie}">${Bun.escapeHTML(text.watchPlay)} (MP4)</a></noscript>`;
	}
	for (const [path, { page, section, focus }] of routes) {
		const canonical = targets.get(page.panel ?? page.id);
		const url = absolute(locale + canonical);
		const prefix = "../".repeat((locale + path).split("/").length - 1);
		const local = prefix + locale;
		const alternate = Object.keys(languages)
			.map(
				(code) =>
					`<link rel="alternate" hreflang="${code}" href="${Bun.escapeHTML(absolute(prefixFor(code) + path))}">`,
			)
			.join("\n");
		const active = ["codex", "claude", "terminal"].includes(focus)
			? focus
			: page.panel;
		const guide = page.section === "features";
		const primaryImage = absolute(
			section === "watch" || section === "overview"
				? poster
				: guide
					? `screens/${page.id}-light.webp`
					: `art/${page.art}.webp`,
		);
		const document = new HTMLRewriter()
			.on("#language", {
				element(el) {
					el.setAttribute("role", "button");
					el.setAttribute("title", text.language + " · " + languages[lang]);
				},
			})
			.on("#languages", {
				element(el) {
					el.setInnerContent(
						Object.entries(languages)
							.map(
								([code, name]) =>
									`<a lang="${code}" dir="auto" hreflang="${code}" href="${prefix + prefixFor(code) + path || "./"}"${code === lang ? ' aria-current="true"' : ""}>${name}</a>`,
							)
							.join(""),
						{ html: true },
					);
				},
			})
			.on("#mit", {
				element(el) {
					el.setInnerContent(license);
				},
			})
			.on("head > title", {
				element(el) {
					el.replace(metadata(page, url, primaryImage) + alternate, {
						html: true,
					});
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
			.on("#features > .page-intro", {
				element(el) {
					if (guide)
						el.replace(
							`<a class="back" href="${local}features/#${page.id}">← ${text.back}</a>`,
							{ html: true },
						);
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
			.on(
				'[src], link[href], [data-file], .full, a[download], a[href$=".txt"]',
				{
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
				},
			)
			.on(".player", {
				element(el) {
					el.setInnerContent(player(prefix, section === "overview"), {
						html: true,
					});
				},
			})
			.on("#transcript > div", {
				element(el) {
					el.setInnerContent(transcript, { html: true });
				},
			})
			.on("a[href^='#']", {
				element(el) {
					const target = el.getAttribute("href").slice(1);
					if (target === "content" || target === "top") return;
					if (
						page.id === "features" &&
						guides.some((item) => item.id === target)
					)
						return;
					if (!targets.has(target))
						throw new Error(`Unknown destination ${target}`);
					el.setAttribute("href", local + targets.get(target) || "./");
					if (
						(target === section && section !== "overview") ||
						target === active ||
						target === focus
					)
						el.setAttribute("aria-current", "page");
				},
			})
			.transform(html);
		mkdirSync(join(output, locale, path), { recursive: true });
		writeFileSync(join(output, locale, path, "index.html"), document);
		if (path === canonical)
			sitemap.push(
				`<url><loc>${Bun.escapeHTML(url)}</loc><image:image><image:loc>${Bun.escapeHTML(primaryImage)}</image:loc></image:image>${section === "watch" ? videoSitemap : ""}</url>`,
			);
	}
}
const script = ["examples.js", "docs.js"]
	.map((file) => readFileSync(join(source, file), "utf8"))
	.join("\n");
writeFileSync(
	join(output, "docs.js"),
	`const indexes=${JSON.stringify(indexes)},messages=${JSON.stringify(messages)};\n${script}`,
);
writeFileSync(
	join(output, "sitemap.xml"),
	`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${sitemap.join("\n")}
</urlset>\n`,
);
