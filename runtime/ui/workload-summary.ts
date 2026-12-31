import { App } from "@modelcontextprotocol/ext-apps";
import { workloadCard } from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { readWidget } from "./widget-catalog.ts";
import { dates, renderGroups } from "./workload-groups.ts";

type Report = z.infer<typeof workloadCard>["data"];

function element(id: string) {
	const node = document.getElementById(id);
	if (!node) throw new Error("Workload summary template is incomplete");
	return node;
}

const app = new App(
	{ name: "Umpire workload summary", version: "1.0.0" },
	{},
	{ autoResize: true, strict: true },
);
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
	if (
		result.isError ||
		!parsed.success ||
		readWidget(result, "WorkloadSummary") !== "WorkloadSummary"
	)
		showError();
	else render(parsed.data.data);
};
app.addEventListener("hostcontextchanged", applyTheme);
app.addEventListener("toolcancelled", showError);
window.addEventListener("pagehide", () => void app.close(), { once: true });

if (window.parent === window) showError();
else void app.connect().then(applyTheme, showError);
