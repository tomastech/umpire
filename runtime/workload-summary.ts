import { dateKey, dayAfter } from "@umpire/contracts/calendar";
import {
	type workloadCard,
	workloadCardPageSize,
} from "@umpire/contracts/dashboard-model";
import type { z } from "zod";
import { TrackingStore, trackingSource } from "./tracking-store.ts";

type Entry = ReturnType<TrackingStore["summaryEntries"]>[number];

function preview<T>(items: T[], limit = 12) {
	return { count: items.length, items: items.slice(0, limit) };
}

function workload(entries: Entry[], now: Date) {
	const today = dateKey(now);
	const monday = dayAfter(now, -((now.getDay() + 6) % 7));
	const start = dateKey(monday);
	const end = dateKey(dayAfter(monday, 6));
	const dated = entries
		.filter((entry) => entry.dueDate !== null)
		.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
	const open = dated.filter((entry) => entry.status !== "done");
	const completed = entries
		.flatMap((entry) => {
			if (!entry.completedAt) return [];
			const date = dateKey(new Date(entry.completedAt));
			return date >= start && date <= today ? [{ ...entry, date }] : [];
		})
		.sort((a, b) => b.date.localeCompare(a.date));
	return {
		overdue: open.filter((entry) => (entry.dueDate ?? "") < today),
		timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
		today: {
			completed: completed.filter((entry) => entry.date === today),
			date: today,
			due: dated.filter((entry) => entry.dueDate === today),
		},
		unscheduled: entries.filter(
			(entry) => entry.status !== "done" && entry.dueDate === null,
		),
		upcoming: open.filter((entry) => (entry.dueDate ?? "") > end),
		week: {
			completed,
			due: dated.filter((entry) => {
				const date = entry.dueDate ?? "";
				return date >= start && date <= end;
			}),
			end,
			start,
		},
	};
}

export function summarizeWorkload(entries: Entry[], now = new Date()) {
	const { overdue, timeZone, today, unscheduled, upcoming, week } = workload(
		entries,
		now,
	);
	return {
		overdue: preview(overdue),
		timeZone,
		today: {
			...today,
			completed: preview(today.completed),
			due: preview(today.due),
		},
		unscheduled: preview(unscheduled),
		upcoming: preview(upcoming),
		week: {
			...week,
			completed: preview(week.completed),
			due: preview(week.due),
		},
	};
}

function cardRows(entries: (Entry & { date?: string })[]) {
	const { count, items } = preview(entries, workloadCardPageSize);
	return {
		count,
		items: items.map(({ date, dueDate, reference, status, title }) => ({
			date: date ?? dueDate,
			reference,
			status,
			title,
		})),
	};
}

function cardPeriod({
	completed,
	due,
}: ReturnType<typeof workload>["today" | "week"]) {
	return {
		completed: cardRows(completed),
		due: due.length,
		open: cardRows(due.filter(({ status }) => status !== "done")),
	};
}

export function summarizeWorkloadCard(
	entries: Entry[],
	project: string,
	now = new Date(),
): z.infer<typeof workloadCard>["data"] {
	const { overdue, timeZone, today, unscheduled, upcoming, week } = workload(
		entries,
		now,
	);
	return {
		overdue: cardRows(overdue),
		project,
		timeZone,
		today: { ...cardPeriod(today), date: today.date },
		unscheduled: cardRows(unscheduled),
		upcoming: cardRows(upcoming),
		week: { ...cardPeriod(week), end: week.end, start: week.start },
	};
}

export async function readWorkloadSummary(root: string) {
	const { primary } = await trackingSource(root);
	const store = await TrackingStore.openReadOnly(primary);
	try {
		return summarizeWorkload(store?.summaryEntries() ?? []);
	} finally {
		store?.close();
	}
}
