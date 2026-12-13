import { App } from "@modelcontextprotocol/ext-apps";
import { workloadCard } from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { metadataCaption, stageLabels } from "./widget-metadata.ts";

type Report = z.infer<typeof workloadCard>["data"];
type Rows = Report["overdue"];

function element(id: string) {
	const node = document.getElementById(id);
	if (!node) throw new Error("Workload summary template is incomplete");
	return node;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: string) {
	const item = document.createElement(tag);
	item.textContent = text;
	return item;
}

const app = new App(
	{ name: "Umpire workload summary", version: "1.0.0" },
	{},
	{ autoResize: true, strict: true },
);
const dates = new Intl.DateTimeFormat(undefined, {
	dateStyle: "medium",
	timeZone: "UTC",
});
const status = element("connection");
const view = element("report");

function applyTheme() {
	const theme = app.getHostContext()?.theme;
	if (theme) document.documentElement.dataset.theme = theme;
}

function renderPeriod(
	id: string,
	label: string,
	period: Report["today"] | Report["week"],
) {
	const { due, open, completed } = period;
	const closed = due - open.count;
	element(`${id}-counts`).textContent = due
		? `${due} due ${label}${closed ? `, including ${closed} already closed` : ""}.`
		: `Nothing due ${label}.`;
	renderGroups(element(`${id}-items`), [
		["Still open", open],
		[`Completed ${label}`, completed],
	]);
}

function renderGroups(container: HTMLElement, groups: [string, Rows][]) {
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

function render({
	project,
	timeZone,
	today,
	week,
	overdue,
	upcoming,
	unscheduled,
}: Report) {
	const scope = element("scope");
	scope.textContent = `${project} · ${timeZone}`;
	scope.hidden = false;
	element("today-date").textContent = dates.format(new Date(today.date));
	renderPeriod("today", "today", today);
	element("week-date").textContent = dates.formatRange(
		new Date(week.start),
		new Date(week.end),
	);
	renderPeriod("week", "this week", week);
	renderGroups(element("planning"), [
		["Overdue", overdue],
		["Due after this week", upcoming],
		["Unscheduled", unscheduled],
	]);
	status.hidden = true;
	view.hidden = false;
}

function showError() {
	status.hidden = false;
	status.textContent = view.hidden
		? "Could not load the workload summary. Run $umpire summary again."
		: "Could not refresh these figures. Run $umpire summary again for the latest counts.";
}

app.ontoolresult = (result) => {
	const parsed = workloadCard.safeParse(result.structuredContent);
	if (result.isError || !parsed.success) showError();
	else render(parsed.data.data);
};
app.addEventListener("hostcontextchanged", applyTheme);
app.addEventListener("toolcancelled", showError);
window.addEventListener("pagehide", () => void app.close(), { once: true });

if (window.parent === window) showError();
else void app.connect().then(applyTheme, showError);
