import type {
	archiveEntry,
	archiveFilters,
	dashboardArchive,
	dashboardItem,
} from "@umpire/contracts/dashboard-model";
import type { z } from "zod";

type Entry = z.infer<typeof archiveEntry>;
type Filters = z.infer<typeof archiveFilters>;
type Item = z.infer<typeof dashboardItem>;
export type ReadArchive = (
	filters: Filters,
	after?: Entry,
) => Promise<z.infer<typeof dashboardArchive>["data"]>;

const dayLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "full" });

function precedes(entry: Entry, boundary: Entry) {
	if (entry.completedAt === boundary.completedAt) return entry.id > boundary.id;
	return (entry.completedAt ?? "") > (boundary.completedAt ?? "");
}

export function archiveTimeline(
	read: ReadArchive,
	card: (item: Item) => HTMLElement,
) {
	const list = document.createElement("section");
	list.className = "archive-list";
	list.dataset.lane = "closed";
	const more = document.createElement("button");
	more.type = "button";
	const days = new Map<string, HTMLDetailsElement>();
	const collapsed = new Set<string>();
	let items = new Map<string, Item>();
	let filters: Filters = {};
	let signature: string | undefined;
	let generation = 0;
	let loading = false;
	let replace = true;
	let after: Entry | undefined;
	const loaded = new Set<string>();

	function groupFor(entry: Entry) {
		const day = entry.completedAt
			? dayLabel.format(new Date(entry.completedAt))
			: "Completion date unknown";
		const existing = days.get(day);
		if (existing) return existing;
		const group = document.createElement("details");
		const summary = document.createElement("summary");
		summary.textContent = day;
		summary.dataset.day = day;
		group.append(summary);
		group.open = !collapsed.has(day);
		group.addEventListener("toggle", () => {
			if (days.get(day) !== group) return;
			if (group.open) collapsed.delete(day);
			else collapsed.add(day);
		});
		days.set(day, group);
		list.insertBefore(group, more);
		return group;
	}
	const observer = new IntersectionObserver((entries) => {
		if (entries.some((entry) => entry.isIntersecting)) void load();
	});
	function clearRows() {
		days.clear();
		loaded.clear();
		list.replaceChildren(more);
	}

	async function load() {
		if (loading || !more.isConnected) return;
		const version = generation;
		loading = true;
		observer.unobserve(more);
		more.setAttribute("aria-disabled", "true");
		more.textContent = "Loading completed work…";
		try {
			const entries: Entry[] = [];
			let cursor = replace ? undefined : after;
			let hasMore: boolean;
			do {
				const page = await read(filters, cursor);
				if (version !== generation) return;
				entries.push(...page.entries);
				cursor = page.entries.at(-1);
				hasMore = page.hasMore && !!cursor;
			} while (
				replace &&
				hasMore &&
				(entries.length < loaded.size ||
					(after && cursor && precedes(cursor, after)))
			);

			const focus = list.contains(document.activeElement)
				? document.activeElement
				: null;
			const anchor =
				replace && list.getBoundingClientRect().top < 0
					? [
							...list.querySelectorAll<HTMLElement>("[data-item], [data-day]"),
						].find((el) => {
							const rect = el.getBoundingClientRect();
							return rect.bottom > 0 && rect.top < innerHeight;
						})
					: undefined;
			const anchorTop = anchor?.getBoundingClientRect().top;
			const findAgain = (el: Element | null | undefined) => {
				if (!(el instanceof HTMLElement)) return;
				const attr = el.dataset.item ? "data-item" : "data-day";
				const value = el.getAttribute(attr);
				return value
					? list.querySelector<HTMLElement>(`[${attr}="${CSS.escape(value)}"]`)
					: undefined;
			};
			if (replace) clearRows();
			let firstNew: HTMLElement | undefined;
			for (const entry of entries) {
				const item = items.get(entry.id);
				if (!item || loaded.has(entry.id)) continue;
				const group = groupFor(entry);
				const button = card(item);
				group.append(button);
				loaded.add(entry.id);
				firstNew ??= group.open
					? button
					: (group.querySelector("summary") ?? undefined);
			}
			if (anchorTop !== undefined) {
				const next = findAgain(anchor);
				if (next)
					window.scrollBy(0, next.getBoundingClientRect().top - anchorTop);
			}
			if (focus === more) firstNew?.focus();
			else if (replace) findAgain(focus)?.focus({ preventScroll: true });
			replace = false;
			after = cursor;
			if (hasMore && loaded.size < items.size) {
				more.textContent = "Load older items";
				observer.observe(more);
			} else {
				more.remove();
			}
		} catch {
			if (version === generation)
				more.textContent = "Could not load completed work. Retry";
		} finally {
			if (version === generation) {
				loading = false;
				more.removeAttribute("aria-disabled");
			}
		}
	}
	more.addEventListener("click", () => void load());

	return {
		reset() {
			generation++;
			signature = undefined;
			after = undefined;
			observer.disconnect();
			collapsed.clear();
			clearRows();
			list.replaceChildren();
		},
		show(nextItems: Item[], nextFilters: Filters) {
			const changedScope =
				JSON.stringify(filters) !== JSON.stringify(nextFilters);
			const next = JSON.stringify(nextItems);
			if (changedScope || signature !== next) {
				generation++;
				signature = next;
				filters = nextFilters;
				replace = true;
				loading = false;
				observer.disconnect();
				items = new Map(nextItems.map((item) => [item.id, item]));
				if (changedScope || !items.size) {
					after = undefined;
					clearRows();
				}
				if (items.size) {
					if (more.parentElement !== list) list.append(more);
					more.textContent = "Load completed work";
					more.removeAttribute("aria-disabled");
					if (loaded.size && list.isConnected) void load();
					else observer.observe(more);
				} else {
					const empty = document.createElement("p");
					empty.textContent = "No completed items match this view.";
					list.replaceChildren(empty);
				}
			}
			return list;
		},
	};
}
