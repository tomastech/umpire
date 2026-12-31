import {
	dashboardCards,
	workloadCard,
} from "@umpire/contracts/dashboard-model";
import { actionList, surface, type Widget } from "@umpire/contracts/widgets";
import { z } from "zod";
import { node } from "./dashboard-board.ts";
import { dates, renderGroups } from "./workload-groups.ts";

const resource = z.object({
	resource: z.object({
		mimeType: z.literal("application/a2ui+json"),
		text: z.unknown(),
	}),
	type: z.literal("resource"),
});
export function readWidget(
	result: { content?: unknown; structuredContent?: unknown },
	fallback?: Widget,
) {
	const messages = z.array(z.unknown()).safeParse(result.content).data ?? [];
	const embedded = messages
		.map((item) => resource.safeParse(item).data)
		.filter(Boolean);
	if (!embedded.length) return fallback;
	const text = embedded[0]?.resource.text;
	if (
		embedded.length !== 1 ||
		typeof text !== "string" ||
		text.length > 4 * 1024 * 1024
	)
		return null;
	try {
		const { components, dataModel } = surface.parse(
			JSON.parse(text),
		).createSurface;
		const name = components[0].component;
		if (name === "TaskCard" || name === "PullRequestCard") {
			dashboardCards.shape.data.parse(dataModel.data);
		} else if (name === "WorkloadSummary") {
			workloadCard.shape.data.parse(dataModel.data);
		} else {
			const model = z
				.object({ data: actionList })
				.parse(result.structuredContent);
			if (
				JSON.stringify(model.data) !==
				JSON.stringify(actionList.parse(dataModel.data))
			)
				return null;
		}
		return name;
	} catch {
		return null;
	}
}

export function compactWorkload(raw: unknown) {
	const { data } = workloadCard.parse(raw);
	const panel = node("article", undefined, "widget-shell");
	panel.append(
		node("h2", "Workload summary", "widget-title"),
		node("p", `${data.project} · ${data.timeZone}`, "widget-caption"),
		node(
			"p",
			`${dates.format(new Date(data.today.date))} · ${data.today.due} due today`,
		),
		node(
			"p",
			`${dates.formatRange(new Date(data.week.start), new Date(data.week.end))} · ${data.week.due} due this week`,
		),
	);
	const list = node("div", undefined, "groups");
	renderGroups(list, [
		["Still open today", data.today.open],
		["Completed today", data.today.completed],
		["Still open this week", data.week.open],
		["Completed this week", data.week.completed],
		["Overdue", data.overdue],
		["Due after this week", data.upcoming],
		["Unscheduled", data.unscheduled],
	]);
	panel.append(list);
	return panel;
}
