import type { Page } from "@playwright/test";
import type { GuideJourney } from "@umpire/contracts/web-guide";
import type { InspectFrame } from "@umpire/contracts/web-guide-inspect";

export function exploration(sensitive: string) {
	const recent: string[] = [];
	const controller = new AbortController();
	function remember(event: Event) {
		if (
			!event.isTrusted ||
			!(event.target instanceof Element) ||
			event.target.closest(sensitive)
		)
			return;
		let action: string;
		if (event instanceof KeyboardEvent) {
			if (event.repeat || event.key !== "Escape") return;
			action = "Press Escape";
		} else {
			const target = event.target.closest(
				"[data-testid],button,input,textarea,select,summary,a,[role],[aria-label]",
			);
			if (!target || target.querySelector(sensitive)) return;
			const name =
				target.getAttribute("data-testid") ||
				target.getAttribute("aria-label") ||
				target.getAttribute("title") ||
				(target.matches("button,summary") && target.textContent) ||
				target.localName;
			action = `${event.type === "input" ? "Edit" : "Select"} ${name
				.replace(/[\s\p{Cc}]+/gu, " ")
				.trim()
				.slice(0, 140)}`;
		}
		if (event.type === "input" && recent.at(-1) === action) return;
		recent.push(action);
		if (recent.length > 12) recent.shift();
	}
	for (const event of ["click", "input", "keydown"])
		window.addEventListener(event, remember, {
			capture: true,
			passive: true,
			signal: controller.signal,
		});
	return { recent, stop: () => controller.abort() };
}

export function inspectTargets(sensitive: string) {
	const width = innerWidth,
		height = innerHeight;
	const blocked: InspectFrame["blocked"] = [];
	const targets: InspectFrame["targets"] = [];
	function clip(node: Element) {
		const r = node.getBoundingClientRect();
		const x = Math.max(0, r.left),
			y = Math.max(0, r.top);
		const w = Math.min(r.right, width) - x,
			h = Math.min(r.bottom, height) - y;
		if (w > 0 && h > 0) return { height: h, width: w, x, y };
	}
	for (const node of Array.from(document.querySelectorAll(sensitive))) {
		const r = clip(node);
		if (r) blocked.push(r);
	}
	for (const node of Array.from(
		document.querySelectorAll(
			"[data-testid],button,input,textarea,select,a[href],summary,label,[role],[aria-label],h1,h2,h3,h4,p,li,img,svg,canvas,th,td",
		),
	)) {
		if (targets.length === 500) break;
		if (
			node.closest(sensitive) ||
			node.querySelector(sensitive) ||
			!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })
		)
			continue;
		const rect = clip(node);
		if (
			!rect ||
			rect.width < 3 ||
			rect.height < 3 ||
			!node.contains(
				document.elementFromPoint(
					rect.x + rect.width / 2,
					rect.y + rect.height / 2,
				),
			)
		)
			continue;
		const clean = (s: string | null) =>
			s
				?.replace(/[\s\p{Cc}]+/gu, " ")
				.trim()
				.slice(0, 160);
		const testId = clean(node.getAttribute("data-testid")) || undefined;
		const role = (
			clean(node.getAttribute("role")) ||
			(node.matches('input[type="search"]') ? "searchbox" : node.localName)
		).slice(0, 48);
		const label =
			clean(
				node.getAttribute("aria-label") ||
					node.getAttribute("alt") ||
					node.getAttribute("title"),
			) ||
			testId ||
			clean(
				Array.from(node.childNodes)
					.filter((c) => c.nodeType === 3)
					.map((c) => c.textContent)
					.join(" "),
			) ||
			role;
		targets.push({ label, rect, role, testId });
	}
	targets.sort(
		(a, b) => a.rect.width * a.rect.height - b.rect.width * b.rect.height,
	);
	return { blocked, height, targets, width };
}

export const maskStyle = (page: Page, journey: GuideJourney) =>
	page.evaluate(
		(searches) => {
			const allowed = searches.flatMap(({ name, value }) => {
				const selector = `input[type="search"][aria-label="${CSS.escape(name)}"]`;
				const matches = document.querySelectorAll<HTMLInputElement>(selector);
				return matches.length === 1 && matches[0].value === value
					? [selector]
					: [];
			});
			const skip = ["[type=button]", "[type=submit]", ...allowed].join(",");
			return `input:not(${skip}),textarea,select{-webkit-text-security:disc!important;text-shadow:none!important}`;
		},
		journey.steps.flatMap(({ action }) =>
			action.kind === "fill" &&
			action.target.by === "role" &&
			action.target.role === "searchbox"
				? [{ name: action.target.name, value: action.value }]
				: [],
		),
	);
