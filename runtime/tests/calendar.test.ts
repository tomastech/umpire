import assert from "node:assert/strict";
import { test } from "node:test";
import { nextFriday } from "@umpire/contracts/calendar";
import {
	summarizeWorkload,
	summarizeWorkloadCard,
} from "../workload-summary.ts";

test("next Friday is strictly after the local calendar date", () => {
	assert.equal(nextFriday(new Date(2027, 0, 4)), "2027-01-08");
	assert.equal(nextFriday(new Date(2027, 0, 6, 23, 59)), "2027-01-08");
	assert.equal(nextFriday(new Date(2027, 0, 8, 0, 1)), "2027-01-15");
	assert.equal(nextFriday(new Date(2027, 0, 9)), "2027-01-15");
	assert.equal(nextFriday(new Date(2027, 11, 31)), "2028-01-07");
});

test("workload separates Sunday from next Monday and preserves preview totals", () => {
	const entries = Array.from({ length: 15 }, (_, index) => ({
		completedAt: null,
		dueDate:
			index === 0 ? "2027-01-04" : index === 1 ? "2027-01-10" : "2027-01-11",
		id: String(index),
		owner: null,
		reference: `U-${index}`,
		status: "ready",
		title: "Scheduled task",
	}));
	const now = new Date(2027, 0, 4, 12);
	const report = summarizeWorkload(entries, now);
	const card = summarizeWorkloadCard(entries, "Fixture", now);
	assert.equal(report.today.due.count, 1);
	assert.equal(card.today.due, 1);
	assert.equal(report.week.due.count, 2);
	assert.equal(card.week.due, 2);
	assert.equal(report.upcoming.count, 13);
	assert.equal(report.upcoming.items.length, 12);
	assert.equal(card.upcoming.count, 13);
	assert.equal(card.upcoming.items.length, 13);
	assert.ok(card.upcoming.items.every(({ date }) => date === "2027-01-11"));
});

test("workload uses local week boundaries and keeps totals for long lists", () => {
	const previous = process.env.TZ;
	process.env.TZ = "Europe/Paris";
	try {
		const old = {
			completedAt: "2026-11-29T22:55:00.000Z",
			dueDate: "2026-11-29",
			id: "old",
			owner: null,
			reference: "U-OLD",
			status: "done",
			title: "Completed on Sunday in Paris",
		};
		const closed = Array.from({ length: 12 }, (_, index) => ({
			...old,
			dueDate: "2026-11-30",
			id: `closed-${index}`,
		}));
		const items = Array.from({ length: 19 }, (_, index) => ({
			...old,
			completedAt: null,
			dueDate: "2026-11-30",
			id: String(index),
			reference: `U-${index}`,
			status: "ready",
		}));
		const entries = [
			...closed,
			...items,
			old,
			{ ...old, completedAt: "2026-11-29T23:05:00.000Z", id: "new" },
		];
		const now = new Date("2026-11-29T23:30:00.000Z");
		const report = summarizeWorkload(entries, now);
		assert.equal(report.timeZone, "Europe/Paris");
		assert.equal(report.week.start, "2026-11-30");
		assert.equal(report.week.end, "2026-12-06");
		assert.deepEqual(
			report.today.completed.items.map(({ id }) => id),
			["new"],
		);
		assert.equal(report.today.due.count, 31);
		assert.deepEqual(report.today.due.items, closed);
		const card = summarizeWorkloadCard(entries, "Fixture", now);
		assert.equal(card.today.due, 31);
		assert.equal(card.today.completed.count, 1);
		assert.equal(card.today.completed.items[0]?.date, "2026-11-30");
		assert.equal(card.week.open.count, 19);
		assert.deepEqual(
			card.week.open.items.map(({ reference }) => reference),
			items.map(({ reference }) => reference),
		);
	} finally {
		if (previous === undefined) delete process.env.TZ;
		else process.env.TZ = previous;
	}
});
