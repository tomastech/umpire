import type { workloadCard } from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { metadataCaption, stageLabels } from "./widget-metadata.ts";

type Report = z.infer<typeof workloadCard>["data"];
type Rows = Report["overdue"];

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
	const item = document.createElement(tag);
	item.textContent = text;
	return item;
}

export const dates = new Intl.DateTimeFormat(undefined, {
	dateStyle: "medium",
	timeZone: "UTC",
});
export function renderGroups(container: HTMLElement, groups: [string, Rows][]) {
	for (const [index, [label, rows]] of groups.entries()) {
		const previous = container.children[index];
		const next = workGroup(label, rows);
		if (
			previous instanceof HTMLDetailsElement &&
			next instanceof HTMLDetailsElement
		) {
			next.open = previous.open;
		}
		const focused = previous?.contains(document.activeElement);
		if (previous) previous.replaceWith(next);
		else container.append(next);
		if (focused) {
			const target = next.querySelector("summary") ?? next;
			if (target === next) target.tabIndex = -1;
			target.focus({ preventScroll: true });
		}
	}
}

function workGroup(label: string, { count: total, items }: Rows) {
	const title = node(total ? "summary" : "p", label);
	title.append(" ", node("strong", String(total)));
	if (!total) return title;

	const details = document.createElement("details");
	const list = document.createElement("ul");
	for (const item of items) {
		const line = document.createElement("li");
		const meta = [
			item.reference,
			item.date && dates.format(new Date(item.date)),
			Object.hasOwn(stageLabels, item.status)
				? stageLabels[item.status as keyof typeof stageLabels]
				: item.status.replaceAll("-", " "),
		].filter(Boolean);
		line.append(node("span", item.title), metadataCaption(meta.join(" · ")));
		list.append(line);
	}
	details.append(title, list);
	if (total > items.length) {
		const limit = node("p", `Showing the first ${items.length} of ${total}.`);
		limit.className = "limit";
		details.append(limit);
	}
	return details;
}
