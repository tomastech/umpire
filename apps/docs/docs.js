const root = document.documentElement;
const byId = (id) => document.getElementById(id);
const theme = byId("theme");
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
	if (full.href !== url.href) frame.contentWindow.location.replace(url.href);
	full.href = url.href;
}

const destination = (path) =>
	new URL(offline ? `${path}index.html` : path, site).href;
if (offline) {
	for (const link of document.querySelectorAll("a[href]")) {
		if (link.protocol === "file:" && link.pathname.endsWith("/"))
			link.pathname += "index.html";
	}
}
function updateIndex() {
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
	const match = entries.find((item) => item.id === location.hash.slice(1));
	if (match) location.replace(destination(match.path));
}

theme.onclick = () =>
	chooseTheme(root.dataset.theme === "dark" ? "light" : "dark");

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
		copy.textContent = "Copy";
		copy.className = "copy";
		const box = document.createElement("div");
		box.className = "snippet";
		pre.replaceWith(box);
		box.append(pre, copy);
		copy.onclick = async () => {
			try {
				await navigator.clipboard.writeText(pre.textContent);
				copy.textContent = "Copied";
			} catch {
				const range = document.createRange();
				range.selectNodeContents(pre);
				getSelection().removeAllRanges();
				getSelection().addRange(range);
				copy.textContent = "Use Ctrl/Cmd+C";
			}
			setTimeout(() => {
				copy.textContent = "Copy";
			}, 1800);
		};
	}
}

const lookup = byId("lookup");
const query = lookup.querySelector("input");
const results = byId("results");
function search() {
	const terms = query.value.toLowerCase().trim().split(/\s+/);
	results.scrollTop = 0;
	results.replaceChildren();
	for (const entry of entries) {
		const searchable = `${entry.title} ${entry.text}`.toLowerCase();
		if (!terms.every((term) => searchable.includes(term))) continue;
		const link = document.createElement("a");
		link.textContent = entry.title;
		link.href = destination(entry.path);
		link.onclick = () => lookup.close();
		results.append(link);
	}
	if (!results.childElementCount)
		results.textContent = "No matches. Try “task”, “sync” or “review”.";
}
byId("find").onclick = () => {
	if (document.activeElement === document.body)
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
function mount(event) {
	const page = document.querySelector("main > section");
	const followDevice = byId("device-theme");
	if (followDevice) followDevice.onclick = () => chooseTheme(null);
	updateIndex();
	applyTheme();
	setupCopyButtons();
	if (page.id === "examples") window.setupExamples();
	const topic = byId(page.dataset.focus);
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
if (!offline && window.navigation) {
	const routes = new Set(entries.map((entry) => destination(entry.path)));
	const metadata =
		"title, link[rel=canonical], meta[name]:not([name=viewport]), meta[property], script[type='application/ld+json']";
	// Keep the persistent header and shared resources rooted at the site.
	for (const el of document.querySelectorAll(
		"head link[href], header img, header a",
	)) {
		const key = el.tagName === "IMG" ? "src" : "href";
		el.setAttribute(key, el[key]);
	}
	window.navigation.addEventListener("navigate", (event) => {
		const url = new URL(event.destination.url);
		url.hash = "";
		if (
			!event.canIntercept ||
			event.hashChange ||
			event.downloadRequest != null ||
			event.navigationType === "reload" ||
			!routes.has(url.href)
		)
			return;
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
					if (!next.querySelector("main#content > section"))
						throw new Error("Missing documentation");
					function swap() {
						if (event.signal.aborted) return;
						lookup.close();
						for (const el of document.head.querySelectorAll(metadata))
							el.remove();
						document.head.append(...next.head.querySelectorAll(metadata));
						for (const link of document.querySelectorAll("header nav a")) {
							if (url.href.startsWith(link.href))
								link.setAttribute("aria-current", "page");
							else link.removeAttribute("aria-current");
						}
						for (const selector of ["main", "footer"]) {
							document
								.querySelector(selector)
								.replaceWith(next.querySelector(selector));
						}
						mount(event);
					}
					if (
						document.startViewTransition &&
						matchMedia("(prefers-reduced-motion: no-preference)").matches
					)
						await document.startViewTransition(swap).updateCallbackDone;
					else swap();
				} catch {
					if (!event.signal.aborted) location.reload();
				}
			},
			scroll: "manual",
		});
	});
}
