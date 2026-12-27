import type { InspectFrame } from "@umpire/contracts/web-guide-inspect";
import { inspectTargets } from "./web-guide-targets.ts";

type Search = { name: string; value: string };

export async function nativeSnapshot(
	privateSelector: string,
	searches: Search[],
): Promise<InspectFrame> {
	const viewport = inspectTargets(privateSelector);
	const { width, height, blocked } = viewport;
	if (width > 4096 || height > 4096) throw new Error();
	const pathname = location.pathname;
	const doc = document.implementation.createHTMLDocument();
	const copy = doc.importNode(document.documentElement, true);
	const nodes = document.documentElement.querySelectorAll("*");
	const clones = copy.querySelectorAll("*");
	for (const [index, node] of clones.entries()) {
		const source = nodes[index];
		if (source.matches("script,meta,link,base,noscript,template,style")) {
			node.remove();
			continue;
		}
		if (source.matches(privateSelector)) {
			node.replaceChildren();
			node.removeAttribute("value");
			const size = getComputedStyle(source);
			node.setAttribute(
				"style",
				`${source.getAttribute("style") ?? ""};opacity:0!important;width:${size.width};height:${size.height}`,
			);
			continue;
		}
		if (node instanceof HTMLElement && source === document.activeElement) {
			const style = getComputedStyle(source);
			node.style.outline = style.outline;
			node.style.outlineOffset = style.outlineOffset;
			node.style.boxShadow = style.boxShadow;
		}
		if (source instanceof HTMLInputElement) {
			const { value, type } = source;
			const planned =
				type === "search" &&
				searches.some(
					(s) =>
						source.getAttribute("aria-label") === s.name && value === s.value,
				);
			node.setAttribute("value", planned ? value : value ? "••••" : "");
			node.toggleAttribute("checked", source.checked);
		}
		if (source instanceof HTMLTextAreaElement)
			node.textContent = source.value ? "••••" : "";
		if (
			source instanceof HTMLSelectElement &&
			node instanceof HTMLSelectElement
		) {
			const placeholder = doc.createElement("option");
			placeholder.textContent = "••••";
			node.replaceChildren(placeholder);
			node.style.width = getComputedStyle(source).width;
		}
		if (source.matches(":modal,:popover-open") && node instanceof HTMLElement) {
			const { x, y, width, height } = source.getBoundingClientRect();
			Object.assign(node.style, {
				boxSizing: "border-box",
				display: getComputedStyle(source).display,
				height: `${height}px`,
				inset: `${y}px auto auto ${x}px`,
				margin: "0",
				position: "fixed",
				width: `${width}px`,
				zIndex: "2147483647",
			});
		}
	}
	const css = doc.createElement("style");
	css.textContent =
		[...document.styleSheets, ...document.adoptedStyleSheets]
			.map((sheet) => {
				try {
					return Array.from(sheet.cssRules, (r) => r.cssText).join("\n");
				} catch {
					return "";
				}
			})
			.join("\n") +
		"\n* { animation:none!important; transition:none!important }";
	copy.prepend(css);
	const scheme = getComputedStyle(document.documentElement).colorScheme;
	copy.style.colorScheme =
		scheme === "light dark" || scheme === "dark light"
			? matchMedia("(prefers-color-scheme: dark)").matches
				? "dark"
				: "light"
			: scheme;
	copy.style.width = `${document.documentElement.clientWidth}px`;
	copy.style.margin = `${-scrollY}px 0 0 ${-scrollX}px`;
	const html = new XMLSerializer().serializeToString(copy);
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
	const image = new Image();
	image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
	await image.decode();
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (!context) throw new Error();
	context.drawImage(image, 0, 0);
	await new Promise((resolve) =>
		requestAnimationFrame(() => requestAnimationFrame(resolve)),
	);
	context.fillStyle = "white";
	context.fillRect(0, 0, width, height);
	context.drawImage(image, 0, 0);
	context.fillStyle = "#36332c";
	for (const rect of blocked)
		context.fillRect(rect.x - 1, rect.y - 1, rect.width + 2, rect.height + 2);
	return {
		...viewport,
		image: canvas.toDataURL("image/jpeg", 0.86).split(",")[1],
		pathname,
	};
}
