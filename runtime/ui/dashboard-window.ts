export function workloadWindow(root: HTMLElement | null = null) {
	const pages = new Map<
		Element,
		{ viewport: (visible: boolean) => void; enter: (reverse: boolean) => void }
	>();
	let sizes = new Map<string, number>();
	const mounted = new Set<string>();
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries)
				pages.get(entry.target)?.viewport(entry.isIntersecting);
		},
		{ root, rootMargin: "600px" },
	);

	function forget(page: Element) {
		observer.unobserve(page);
		pages.delete(page);
	}
	function reset() {
		const previous = new Map<string, number>();
		mounted.clear();
		for (const page of pages.keys()) {
			const key = page.getAttribute("data-page");
			if (!key) continue;
			if (page.childElementCount) mounted.add(key);
			previous.set(key, page.getBoundingClientRect().height);
		}
		sizes = previous;
		observer.disconnect();
		pages.clear();
	}
	function append<T>(
		parent: HTMLElement,
		items: T[],
		render: (item: T) => HTMLElement,
		options: {
			key: string;
			height: number | ((item: T) => number);
			pinned: (item: T) => boolean;
			batch?: number;
		},
	) {
		const batch = options.batch ?? 24;
		if (items.length <= batch) {
			parent.append(...items.map(render));
			return;
		}
		for (let start = 0; start < items.length; start += batch) {
			const rows = items.slice(start, start + batch);
			const key = `${options.key}/${start}`;
			const page = document.createElement("div");
			page.dataset.page = key;
			page.className = "work-page";
			page.setAttribute("role", "group");
			page.setAttribute(
				"aria-label",
				`Items ${start + 1}–${start + rows.length} of ${items.length}`,
			);
			function show() {
				if (page.childElementCount) return;
				page.removeAttribute("tabindex");
				page.style.height = "";
				page.append(...rows.map(render));
			}
			function hide() {
				if (
					page.matches(":focus-within") ||
					page.querySelector(".drag-source") ||
					rows.some(options.pinned)
				)
					return;
				if (page.childElementCount) {
					sizes.set(key, page.getBoundingClientRect().height);
					for (const child of page.querySelectorAll(".work-page"))
						forget(child);
					page.replaceChildren();
				}
				page.tabIndex = 0;
				const height = options.height;
				const estimate =
					typeof height === "number"
						? rows.length * height
						: rows.reduce((sum, item) => sum + height(item), 0);
				page.style.height = sizes.get(key)
					? `${sizes.get(key)}px`
					: `${estimate}rem`;
			}
			let nearby = false;
			function enter(reverse: boolean) {
				show();
				const targets = page.querySelectorAll<HTMLElement>(
					"button, input:enabled, [tabindex='0']",
				);
				const target = targets[reverse ? targets.length - 1 : 0];
				if (!target) return;
				const nested = pages.get(target);
				if (nested) nested.enter(reverse);
				else target.focus();
			}
			page.addEventListener("focus", (event) => {
				enter(
					event.relatedTarget instanceof Node &&
						Boolean(
							page.compareDocumentPosition(event.relatedTarget) &
								Node.DOCUMENT_POSITION_FOLLOWING,
						),
				);
			});
			page.addEventListener("focusout", () =>
				queueMicrotask(() => {
					if (!nearby && pages.has(page)) hide();
				}),
			);
			parent.append(page);
			if (mounted.has(key) || rows.some(options.pinned)) show();
			else hide();
			pages.set(page, {
				enter,
				viewport(visible) {
					nearby = visible;
					if (visible) show();
					else hide();
				},
			});
			observer.observe(page);
		}
	}
	return { append, reset };
}
