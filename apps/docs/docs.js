const root = document.documentElement;
const byId = (id) => document.getElementById(id);
const languageKey = "umpire-docs-language";
const enhanced = location.protocol !== "file:" && window.navigation;
let text, entries, theme, lookup, query, results;
function preference(lang) {
	try {
		if (lang === null) localStorage.removeItem(languageKey);
		else if (lang) localStorage.setItem(languageKey, lang);
		return localStorage.getItem(languageKey);
	} catch {
		return null;
	}
}
function suggestLanguage() {
	const stored = preference();
	const forget = byId("forget");
	if (forget) {
		forget.disabled = !stored;
		forget.onclick = () => {
			preference(null);
			suggestLanguage();
		};
	}
	const candidates = navigator.languages?.length
		? navigator.languages
		: [navigator.language];
	const links = [...byId("languages").children];
	for (const link of links) link.removeAttribute("data-hint");
	for (const tag of [stored, ...candidates, "en"]) {
		if (!tag) continue;
		try {
			const code = new Intl.Locale(tag).language;
			const link = links.find((item) => item.lang === code);
			if (!link) continue;
			if (code !== root.lang) link.dataset.hint = text.suggested;
			break;
		} catch {}
	}
}
function setupLanguage() {
	const picker = byId("language");
	const panel = picker.parentElement;
	panel.onkeydown = (event) => {
		if (event.key === "Escape") {
			panel.open = false;
			picker.focus();
		}
	};
	panel.onfocusout = (event) => {
		if (event.relatedTarget && !panel.contains(event.relatedTarget))
			panel.open = false;
	};
	for (const link of byId("languages").children) {
		link.setAttribute("aria-label", link.textContent);
		link.onclick = (event) => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
				return;
			if (link.lang === root.lang) {
				event.preventDefault();
				panel.open = false;
				picker.focus();
			} else if (enhanced) return;
			else if (!canLeave()) {
				event.preventDefault();
				return;
			}
			preference(link.lang);
		};
	}
	suggestLanguage();
}
document.addEventListener("click", (event) => {
	const panel = byId("language").parentElement;
	if (!panel.contains(event.target)) panel.open = false;
	if (!event.target.closest("#menu"))
		byId("menu").setAttribute("aria-expanded", "false");
});
function canLeave() {
	return (
		!document.querySelector("#examples [data-edited]") ||
		window.confirm(text.leave)
	);
}
document.addEventListener("input", ({ target }) => {
	if (target.matches("#examples [name]")) target.dataset.edited = "";
});
document.addEventListener("reset", ({ target }) => {
	for (const field of target.querySelectorAll("[data-edited]"))
		delete field.dataset.edited;
});
function carryEdits(next) {
	for (const field of document.querySelectorAll("#examples [data-edited]")) {
		const to = next
			.getElementById(field.form.id)
			?.elements.namedItem(field.name);
		if (!to) continue;
		to.dataset.edited = "";
		if (field.type === "checkbox") to.checked = field.checked;
		else if (field.tagName === "SELECT") to.selectedIndex = field.selectedIndex;
		else to.value = field.value;
	}
	for (const item of document.querySelectorAll("main details[id]")) {
		const to = next.getElementById(item.id);
		if (to) to.open = item.open;
	}
}
const site = new URL(".", document.currentScript.src);

const offline = location.protocol === "file:";
let choice = initialChoice;
function applyTheme() {
	const value = resolvedTheme(choice);
	root.dataset.theme = value;
	const dark = value === "dark";
	theme.setAttribute("aria-pressed", String(dark));
	theme.querySelector("use").setAttribute("href", dark ? "#sun" : "#moon");
	const followDevice = byId("device-theme");
	if (followDevice) followDevice.disabled = choice === null;
	for (const source of document.querySelectorAll("picture source")) {
		source.media = dark ? "all" : "not all";
	}
	for (const link of document.querySelectorAll("a.enlarge")) {
		link.href = link.href.replace(/-(light|dark)\.webp$/, `-${value}.webp`);
	}
	if (byId("diagram"))
		showDiagram(document.querySelector("[data-file][aria-current]"));
}
function chooseTheme(value) {
	choice = value;
	try {
		if (value === null) localStorage.removeItem(themeKey);
		else localStorage.setItem(themeKey, value);
	} catch {
		/* Keep the choice in memory when storage is disabled. */
	}
	applyTheme();
}

function showDiagram(link) {
	const full = document.querySelector(".full");
	const frame = byId("diagram");
	const url = new URL(link.dataset.file, document.baseURI);
	url.searchParams.set("theme", root.dataset.theme);
	if (full.href === url.href) return;
	full.href = url.href;
	frame.setAttribute("aria-busy", "true");
	frame.onload = async () => {
		if (frame.contentDocument?.URL === "about:blank") return;
		try {
			await frame.contentWindow.Archify?.layoutStability?.whenStable();
		} catch {
			// Local file previews can block access to the viewer.
		}
		if (full.href === url.href) frame.removeAttribute("aria-busy");
	};
	frame.contentWindow.location.replace(url.href);
}

const destination = (path, lang = root.lang) =>
	new URL(
		(lang === "en" ? "" : lang + "/") + (offline ? `${path}index.html` : path),
		site,
	).href;
if (offline) {
	for (const link of document.querySelectorAll("a[href]")) {
		if (link.protocol === "file:" && link.pathname.endsWith("/"))
			link.pathname += "index.html";
	}
}
function updateIndex() {
	for (const link of byId("languages").children) link.hash = location.hash;
	for (const link of document.querySelectorAll(
		"#features:has(.topic-link) .index a",
	)) {
		if (link.hash === location.hash)
			link.setAttribute("aria-current", "location");
		else link.removeAttribute("aria-current");
	}
}
window.addEventListener("hashchange", updateIndex);
if (byId("overview") && location.hash) {
	const match = indexes[root.lang].find(
		(item) => item.id === location.hash.slice(1),
	);
	if (match) location.replace(destination(match.path));
}

deviceTheme.addEventListener("change", () => {
	if (choice === null) applyTheme();
});
function syncTheme() {
	choice = readTheme();
	applyTheme();
}
window.addEventListener("storage", (event) => {
	if (event.key === themeKey || event.key === null) syncTheme();
});
window.addEventListener("pageshow", (event) => {
	if (event.persisted) syncTheme();
});
window.addEventListener("message", ({ source, data }) => {
	const frame = byId("diagram");
	if (
		!frame ||
		source !== frame.contentWindow ||
		!["light", "dark"].includes(data?.theme)
	)
		return;
	const active = [...document.querySelectorAll("[data-file]")].find(
		(link) => link.dataset.file.split("/").pop() === data.page,
	);
	if (!active) return;
	if (!active.hasAttribute("aria-current")) {
		location.replace(active.href);
		return;
	}
	document.querySelector(".full").href =
		`${active.dataset.file}?theme=${data.theme}`;
	if (data.theme !== root.dataset.theme) chooseTheme(data.theme);
});

function setupCopyButtons() {
	for (const pre of document.querySelectorAll("pre")) {
		const copy = document.createElement("button");
		copy.type = "button";
		copy.textContent = text.copy;
		copy.className = "copy";
		const box = document.createElement("div");
		box.className = "snippet";
		pre.replaceWith(box);
		box.append(pre, copy);
		copy.onclick = async () => {
			try {
				await navigator.clipboard.writeText(pre.textContent);
				copy.textContent = text.copied;
			} catch {
				const range = document.createRange();
				range.selectNodeContents(pre);
				getSelection().removeAllRanges();
				getSelection().addRange(range);
				copy.textContent = text.manualCopy;
			}
			setTimeout(() => {
				copy.textContent = text.copy;
			}, 1800);
		};
	}
}

function fold(value) {
	return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
function search() {
	const terms = fold(query.value).trim().split(/\s+/);
	results.scrollTop = 0;
	results.replaceChildren();
	for (const entry of entries) {
		const searchable = fold(`${entry.title} ${entry.text}`);
		if (!terms.every((term) => searchable.includes(term))) continue;
		const link = document.createElement("a");
		link.textContent = entry.title;
		link.href = destination(entry.path);
		link.onclick = () => lookup.close();
		results.append(link);
	}
	if (!results.childElementCount) results.textContent = text.noMatches;
}
function setupSearch() {
	lookup = byId("lookup");
	query = lookup.querySelector("input");
	results = byId("results");
	byId("find").onclick = () => {
		byId("language").parentElement.open = false;
		byId("find").focus({ preventScroll: true });
		query.value = "";
		search();
		lookup.showModal();
		query.focus();
	};
	query.oninput = search;
	query.onkeydown = (event) => {
		if (event.isComposing) return;
		if (event.key === "Escape") {
			event.preventDefault();
			lookup.close();
		}
		if (event.key === "Enter") results.querySelector("a")?.click();
	};
	lookup.querySelector("button").onclick = () => lookup.close();
}
document.addEventListener("keydown", (event) => {
	if (
		event.key !== "/" ||
		event.metaKey ||
		event.ctrlKey ||
		event.altKey ||
		event.target.matches("input,textarea,select") ||
		document.querySelector("dialog[open]")
	)
		return;
	event.preventDefault();
	byId("find").click();
});

document.querySelector(".skip").onclick = (event) => {
	event.preventDefault();
	byId("content").focus();
};
const header = document.querySelector("header");
function dock() {
	header.toggleAttribute("data-docked", window.scrollY > 32);
}
window.addEventListener("scroll", dock, { passive: true });
header.onkeydown = (event) => {
	if (
		event.key === "Escape" &&
		byId("menu").getAttribute("aria-expanded") === "true"
	) {
		byId("menu").setAttribute("aria-expanded", "false");
		byId("menu").focus();
	}
};
header.onfocusout = (event) => {
	if (event.relatedTarget && !event.relatedTarget.closest("#menu, #sections"))
		byId("menu").setAttribute("aria-expanded", "false");
};
function setupPlayer(page) {
	const video = page.querySelector("video");
	if (!video) return;
	const watch = page.id === "watch";
	const play = page.querySelector(".play");
	const timeline = page.querySelector(".timeline");
	const current = page.querySelector(".current");
	const links = [...byId("chapters").querySelectorAll("a")];
	const start = () => {
		video.focus({ preventScroll: true });
		video.play().catch(() => {
			play.hidden = true;
			video.removeAttribute("tabindex");
		});
	};
	play.hidden = false;
	if (!watch) video.tabIndex = -1;
	play.onclick = start;
	video.onplay = () => {
		if (!play.hidden) {
			video.removeAttribute("tabindex");
			if (
				!watch &&
				matchMedia("(prefers-reduced-motion: no-preference)").matches
			)
				video.animate(
					{ clipPath: ["circle(7% at 49.5% 45%)", "circle(76% at 49.5% 45%)"] },
					{ duration: 360, easing: "ease-out" },
				);
		}
		play.hidden = true;
	};
	video.onended = () => {
		play.hidden = false;
		if (!watch) video.tabIndex = -1;
		if (document.activeElement === video) play.focus({ preventScroll: true });
	};
	if (watch) {
		const time = Number(new URL(location.href).searchParams.get("t"));
		if (time > 0 && time < 195.1) video.currentTime = time;
	}
	for (const [i, link] of links.entries()) {
		const offset = Number(link.dataset.time);
		link.href = watch ? `?t=${offset}` : `${destination("watch/")}?t=${offset}`;
		const segment = link.cloneNode(false);
		segment.title = link.textContent;
		segment.setAttribute("aria-label", link.textContent);
		segment.style.flexGrow =
			Number(links[i + 1]?.dataset.time ?? 195.1) - offset;
		timeline.append(segment);
		link.onclick = segment.onclick = (event) => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
				return;
			event.preventDefault();
			if (watch && !offline) history.replaceState(history.state, "", link.href);
			video.currentTime = offset;
			video.scrollIntoView({ block: "nearest" });
			start();
		};
	}
	timeline.hidden = false;
	let active;
	video.ontimeupdate = () => {
		const next = links.findLastIndex(
			(link) => Number(link.dataset.time) <= video.currentTime,
		);
		if (next === active || next < 0) return;
		active = next;
		current.textContent = links[active].textContent;
		for (const [i, link] of links.entries()) {
			for (const el of [link, timeline.children[i]]) {
				if (i === active) el.setAttribute("aria-current", "time");
				else el.removeAttribute("aria-current");
			}
		}
	};
	video.ontimeupdate();
}
function mount(event, changingLanguage = false) {
	text = messages[root.lang];
	dock();
	const menu = byId("menu");
	menu.hidden = false;
	menu.onclick = () =>
		menu.setAttribute(
			"aria-expanded",
			menu.getAttribute("aria-expanded") !== "true",
		);
	document.querySelector(".skip").textContent = text.skip;
	entries = indexes[root.lang];
	theme = byId("theme");
	theme.onclick = () =>
		chooseTheme(root.dataset.theme === "dark" ? "light" : "dark");
	setupSearch();
	setupLanguage();
	const page = document.querySelector("main > section");
	const followDevice = byId("device-theme");
	if (followDevice) followDevice.onclick = () => chooseTheme(null);
	updateIndex();
	applyTheme();
	setupCopyButtons();
	if (page.id === "examples") window.setupExamples(text);
	setupPlayer(page);
	const topic = byId(page.dataset.focus);
	if (changingLanguage) {
		byId("language").focus({ preventScroll: true });
		if (location.hash) byId(location.hash.slice(1))?.scrollIntoView();
		return;
	}
	if (event) {
		if (location.hash || event.navigationType === "traverse") event.scroll();
		else window.scrollTo({ behavior: "instant", top: 0 });
		byId("content").focus({ preventScroll: true });
	}
	if (topic) {
		topic.tabIndex = -1;
		topic.focus({ preventScroll: true });
		if (event?.navigationType !== "traverse")
			topic.scrollIntoView({ behavior: "instant" });
	}
}
mount();

// Only enhance the generated Pages routes. Let the browser handle fragments,
// downloads, other sites and files opened directly from disk.
if (enhanced) {
	const routes = new Set(
		Object.entries(indexes).flatMap(([lang, items]) =>
			items.map((entry) => destination(entry.path, lang)),
		),
	);
	const metadata =
		"title, link[rel=alternate], link[rel=canonical], meta[name]:not([name=viewport]), meta[property], script[type='application/ld+json']";
	for (const el of document.querySelectorAll("head link[href]")) {
		el.setAttribute("href", el.href);
	}
	window.navigation.addEventListener("navigate", (event) => {
		const url = new URL(event.destination.url);
		url.hash = "";
		if (
			!event.canIntercept ||
			event.hashChange ||
			event.downloadRequest != null ||
			event.navigationType === "reload" ||
			// Canceling a failed switch restores the URL and leaves two entries for this page.
			(event.destination.sameDocument &&
				(event.navigationType === "replace" ||
					url.pathname === location.pathname)) ||
			!routes.has(url.href)
		)
			return;
		const previous = location.href;
		const switching = [...byId("languages").children].find(
			(link) => link.lang !== root.lang && link.pathname === url.pathname,
		);
		event.intercept({
			focusReset: "manual",
			async handler() {
				try {
					const response = await fetch(url, {
						redirect: "error",
						signal: event.signal,
					});
					if (!response.ok) throw new Error("Page unavailable");
					const next = new DOMParser().parseFromString(
						await response.text(),
						"text/html",
					);
					if (event.signal.aborted) return;
					if (
						!next.querySelector("main#content > section") ||
						(switching && next.documentElement.lang !== switching.lang)
					)
						throw new Error("Missing documentation");
					function swap() {
						if (event.signal.aborted) return;
						lookup.close();
						for (const el of document.head.querySelectorAll(metadata))
							el.remove();
						document.head.append(...next.head.querySelectorAll(metadata));
						if (switching) carryEdits(next);
						document.querySelector("main video")?.pause();
						root.lang = next.documentElement.lang;
						document
							.querySelector("header")
							.replaceChildren(...next.querySelector("header").childNodes);
						for (const selector of ["main", "footer", "#lookup"]) {
							document
								.querySelector(selector)
								.replaceWith(next.querySelector(selector));
						}
						// Chromium can reject media selected in the inert DOMParser document.
						document.querySelector("main video")?.load();
						if (switching && event.navigationType !== "traverse")
							preference(switching.lang);
						mount(event, Boolean(switching));
					}
					if (
						document.startViewTransition &&
						matchMedia("(prefers-reduced-motion: no-preference)").matches
					)
						await document.startViewTransition(swap).updateCallbackDone;
					else swap();
				} catch {
					if (event.signal.aborted) return;
					if (switching && !canLeave()) {
						history.replaceState(null, "", previous);
						byId("language").parentElement.open = false;
						byId("language").focus();
					} else {
						if (switching && event.navigationType !== "traverse")
							preference(switching.lang);
						location.reload();
					}
				}
			},
			scroll: "manual",
		});
	});
}
