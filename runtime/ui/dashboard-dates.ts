import { dateKey, dayAfter } from "@umpire/contracts/calendar";
import type { dashboardItem } from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { element, issueKey, node } from "./dashboard-board.ts";
import { stageLabels } from "./widget-metadata.ts";

type Item = z.infer<typeof dashboardItem>;
export type ScheduleMany = (
	items: Item[],
	dueDate: string,
	progress: (message: string) => void,
	signal: AbortSignal,
) => Promise<
	| {
			saved: Set<string>;
			unchanged: number;
			failed: string[];
			unsynced: string[];
			refreshed: boolean;
	  }
	| undefined
>;

const shortDay = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
	weekday: "short",
});
const fullDate = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
	year: "numeric",
});

export function dateActions(save: ScheduleMany) {
	const panel = element("date-actions");
	const controls = element<HTMLFieldSetElement>("date-selection");
	const all = element<HTMLInputElement>("select-dates");
	const count = element("selected-count");
	const week = element<HTMLButtonElement>("schedule-week");
	const date = element<HTMLInputElement>("schedule-date");
	const apply = element<HTMLButtonElement>("schedule-apply");
	const stop = element<HTMLButtonElement>("schedule-stop");
	const result = element("schedule-result");
	const errors = element<HTMLDetailsElement>("schedule-errors");
	const selected = new Map<string, Item>();
	let editable = new Map<string, Item>();
	let generation = 0;
	let pending: AbortController | undefined;
	stop.addEventListener("click", () => {
		pending?.abort();
		stop.disabled = true;
	});
	element("groups").addEventListener("focusin", (event) => {
		const target = event.target;
		if (panel.hidden || !(target instanceof HTMLElement)) return;
		requestAnimationFrame(() => {
			if (document.activeElement !== target) return;
			const offset =
				target.getBoundingClientRect().top -
				panel.getBoundingClientRect().bottom -
				4;
			if (offset < 0) window.scrollBy(0, offset);
		});
	});

	function report(message: string) {
		result.textContent = message;
		result.hidden = !message;
	}
	function update() {
		controls.hidden = !editable.size;
		controls.disabled = !!pending;
		stop.hidden = !pending;
		all.checked = !!editable.size && selected.size === editable.size;
		all.indeterminate = !!selected.size && !all.checked;
		count.textContent = `${selected.size} selected`;
		week.disabled = !selected.size;
		apply.disabled = !selected.size || !date.value;
		for (const box of document.querySelectorAll<HTMLInputElement>(
			"[data-select-date]",
		)) {
			box.checked = selected.has(box.value);
			box.disabled = !!pending || !editable.has(box.value);
		}
	}
	all.addEventListener("change", () => {
		selected.clear();
		if (all.checked) for (const [id, item] of editable) selected.set(id, item);
		update();
	});
	date.addEventListener("input", update);
	week.addEventListener("click", () => void submit(week.value));
	apply.addEventListener("click", () => {
		if (date.reportValidity()) void submit(date.value);
	});
	async function submit(destination: string) {
		if (pending || !selected.size) return;
		const version = generation;
		pending = new AbortController();
		stop.disabled = false;
		errors.hidden = true;
		update();
		const items = [...selected.values()];
		const outcome = await save(
			items,
			destination,
			(text) => {
				if (generation === version) report(text);
			},
			pending.signal,
		).catch(() => undefined);
		if (generation !== version) return;
		pending = undefined;
		if (!outcome) {
			report(
				"Scheduling could not be confirmed. Refresh and check dates before retrying.",
			);
			update();
			return;
		}
		const { saved, unchanged, failed, unsynced, refreshed } = outcome;
		for (const id of saved) selected.delete(id);
		const skipped = items.length - saved.size - failed.length;
		const label = fullDate.format(new Date(`${destination}T12:00:00`));
		report(
			[
				`${saved.size - unchanged} rescheduled for ${label}`,
				unchanged &&
					(refreshed
						? `${unchanged} already due on that date`
						: `${unchanged} skipped based on the displayed date`),
				skipped && `${skipped} not attempted`,
				failed.length && `${failed.length} could not be confirmed`,
				unsynced.length &&
					`${unsynced.length} need${unsynced.length === 1 ? "s" : ""} sync`,
				!refreshed && "Refresh to check the latest dates",
			]
				.filter(Boolean)
				.join(" · "),
		);
		errors.hidden = !failed.length && !unsynced.length;
		errors
			.querySelector("ul")
			?.replaceChildren(
				...[
					...failed.map((title) =>
						node("li", `${title} — Check the current date before retrying.`),
					),
					...unsynced.map((title) =>
						node("li", `${title} — Saved locally. Check sync.`),
					),
				],
			);
		update();
		if (document.activeElement === document.body)
			result.focus({ preventScroll: true });
	}
	return {
		reset() {
			generation++;
			pending?.abort();
			pending = undefined;
			stop.hidden = true;
			selected.clear();
			editable.clear();
			date.value = "";
			panel.hidden = errors.hidden = true;
			report("");
		},
		row(item: Item, button: HTMLButtonElement) {
			const row = node("div", undefined, "date-row");
			const box = node("input");
			box.type = "checkbox";
			box.className = "work-check";
			box.value = item.id;
			box.dataset.selectDate = item.id;
			box.setAttribute("aria-label", `Select ${item.title}`);
			box.checked = selected.has(item.id);
			box.disabled = !!pending || !editable.has(item.id);
			box.addEventListener("change", () => {
				if (box.checked) selected.set(item.id, item);
				else selected.delete(item.id);
				update();
			});
			const due = node(
				"time",
				fullDate.format(new Date(`${item.dueDate}T12:00:00`)),
			);
			due.dateTime = item.dueDate ?? "";
			const stage = item.stage
				? stageLabels[item.stage]
				: item.kind === "pull_request" && !item.pullRequest?.draft
					? stageLabels["in-review"]
					: stageLabels.backlog;
			button.className = "date-item";
			button.append(
				due,
				node("strong", item.title),
				node(
					"span",
					`${issueKey(item)} · ${stage} · ${item.owner ?? "Unassigned"}`,
					"muted",
				),
			);
			row.append(box, button);
			return row;
		},
		show(items: Item[], canSchedule: boolean, now: Date) {
			panel.hidden = false;
			const friday = dayAfter(now, Math.max(0, 4 - ((now.getDay() + 6) % 7)));
			week.value = dateKey(friday);
			week.textContent = `Move to this week · ${shortDay.format(friday)}`;
			editable = new Map(
				items
					.filter((item) => canSchedule && item.canEdit)
					.map((item) => [item.id, item]),
			);
			for (const [id, item] of selected)
				if (editable.get(id)?.revision !== item.revision) selected.delete(id);
			update();
		},
	};
}
