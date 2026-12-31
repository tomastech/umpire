import { dateKey, dayAfter } from "@umpire/contracts/calendar";
import type {
	dashboardItem,
	dashboardSummary,
} from "@umpire/contracts/dashboard-model";
import { workloadStage } from "@umpire/contracts/tracking-plan";
import type { z } from "zod";

import { archiveTimeline, type ReadArchive } from "./dashboard-archive.ts";
import { dateActions, type ScheduleMany } from "./dashboard-dates.ts";
import { attachBoardDrag } from "./dashboard-drag.ts";
import { workloadWindow } from "./dashboard-window.ts";
import { stageLabels } from "./widget-metadata.ts";

type Item = z.infer<typeof dashboardItem>;
type Snapshot = z.infer<typeof dashboardSummary>["data"];

export function element<T extends HTMLElement>(id: string): T {
	const result = document.getElementById(id);
	if (!result) throw new Error("Dashboard template is incomplete");
	return result as T;
}
export function node<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	value?: string,
	style?: string,
) {
	const result = document.createElement(tag);
	if (value !== undefined) result.textContent = value;
	if (style) result.className = style;
	return result;
}

const columns = {
	closed: { destination: "done", label: stageLabels.done },
	progress: { destination: "in-progress", label: stageLabels["in-progress"] },
	review: { destination: "in-review", label: stageLabels["in-review"] },
	todo: { destination: "ready", label: stageLabels.ready },
} as const;
type Lane = keyof typeof columns;
export type Destination = (typeof columns)[Lane]["destination"] | "blocked";
const lanes: Lane[] = ["todo", "progress", "review", "closed"];
const unowned = " ";
const noSprint = "unassigned";
function lane(item: Item): Lane {
	const stage = workloadStage(item, item.stage);
	if (stage === "done") return "closed";
	if (stage === "in-progress") return "progress";
	if (stage === "in-review") return "review";
	return "todo";
}
export function issueKey(item: Pick<Item, "bindings" | "id" | "kind">) {
	const binding = item.bindings.find(({ key }) => key);
	if (binding?.key)
		return binding.target.startsWith("github:")
			? `#${binding.key}`
			: binding.key;
	return `${item.kind === "milestone" ? "M" : item.kind === "pull_request" ? "PR" : "U"}-${item.id.slice(0, 8).toUpperCase()}`;
}
function initials(owner: string) {
	const words = owner
		.trim()
		.split(/[\s._-]+/)
		.filter(Boolean);
	return (
		words.length > 1
			? (words[0]?.[0] ?? "") + (words.at(-1)?.[0] ?? "")
			: owner.trim().slice(0, 2)
	).toUpperCase();
}
export function planningLabel(value = "") {
	return value.charAt(0).toUpperCase() + value.slice(1);
}
export function recordKind(kind: Item["kind"]) {
	return kind === "pull_request"
		? "Pull request"
		: kind === "issue"
			? "Task"
			: "Milestone";
}
export function syncLabel(binding?: Item["bindings"][number]) {
	if (!binding) return "Local only";
	return {
		conflict: "Sync conflict",
		flagged: "Human review required",
		modified: "Local changes",
		pending: "Pending sync",
		synced: "Synced",
	}[binding.status ?? (binding.pending ? "pending" : "synced")];
}
function avatar(owner: string, operator?: string) {
	const result = node("span", initials(owner), "avatar");
	let color = 0;
	for (const character of owner)
		color = (Math.imul(37, color) + character.charCodeAt(0)) >>> 0;
	result.dataset.color = String(color % 5);
	result.dataset.operator = String(owner === operator);
	result.title = owner === operator ? `${owner} (you)` : owner;
	result.setAttribute("aria-label", result.title);
	return result;
}
function issueType(item: Item) {
	const type = item.kind === "issue" ? (item.type ?? "task") : item.kind;
	const mark = {
		bug: "!",
		milestone: "⚑",
		pull_request: "PR",
		research: "?",
		task: "✓",
		umbrella: "▥",
	}[type];
	const icon = node("span", mark, "type-icon");
	const label =
		item.kind === "issue" ? planningLabel(type) : recordKind(item.kind);
	icon.dataset.kind = item.kind;
	icon.setAttribute("aria-label", label);
	icon.title = label;
	return icon;
}
const shortDate = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
});
const weekRange = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
	year: "numeric",
});
const weekdays = new Intl.DateTimeFormat(undefined, { weekday: "short" });
function recordCountLabel(items: Item[]) {
	const noun = items.some((item) => item.kind === "pull_request")
		? "item"
		: "task";
	return items.length === 1 ? noun : `${noun}s`;
}
export function replaceOptions(
	select: HTMLSelectElement,
	entries: HTMLOptionElement[],
	previous = select.value,
) {
	select.replaceChildren(...entries);
	if ("HTMLSelectedContentElement" in window) {
		const label = node("button");
		label.type = "button";
		label.append(document.createElement("selectedcontent"));
		select.prepend(label);
	}
	select.value = entries.some(({ value }) => value === previous)
		? previous
		: "";
}

export function workloadBoard(
	open: (item: Item) => void,
	move: (item: Item, destination: Destination) => Promise<void>,
	schedule: (item: Item, dueDate: string) => Promise<void>,
	saveDates: ScheduleMany,
	readArchive: ReadArchive,
) {
	const search = element<HTMLInputElement>("search");
	const owner = element<HTMLSelectElement>("owner");
	const filters = element("filters-open");
	const filterCount = element("filter-count");
	const milestone = element<HTMLSelectElement>("milestone");
	const groupBy = element<HTMLSelectElement>("group-by");
	const groups = element("groups");
	const scheduleToggle = element<HTMLButtonElement>("schedule-toggle");
	const scheduleContent = element("schedule-content");
	const calendar = element("calendar");
	const boardPages = workloadWindow();
	const calendarPages = workloadWindow(element("calendar-scroll"));
	let openedId: string | undefined;
	let focusedId: string | undefined;
	let focusedOwner: string | undefined;
	function pinned(item: Item) {
		return item.id === focusedId || item.id === openedId;
	}
	const dueOnBoard = element<HTMLInputElement>("due-on-board");
	const team = element("team");
	const teamOperator = element("team-operator");
	const teamMore = element<HTMLButtonElement>("team-more");
	const teamMembers = element("team-members");
	const views = ["active", "overdue", "upcoming", "archive"] as const;
	const dates = dateActions(saveDates);
	const timeline = archiveTimeline(readArchive, (item) =>
		card(item, dateKey(new Date())),
	);
	const collapsed = new Set<string>();
	let data: Snapshot | undefined;
	let view: (typeof views)[number] = "active";
	let renderedDay = "";
	let weekOffset = 0;
	let opener: "groups" | "calendar" = "groups";
	let timer: ReturnType<typeof setInterval> | undefined;
	function setCalendarOpen(open: boolean) {
		scheduleToggle.setAttribute("aria-expanded", String(open));
		scheduleContent.inert = !open;
	}
	function scope() {
		return (
			data?.items.filter(
				(item) =>
					!milestone.value ||
					(item.kind === "milestone"
						? item.id
						: (item.milestone ?? noSprint)) === milestone.value,
			) ?? []
		);
	}
	function updateClock() {
		const sprint = data?.items.find((item) => item.id === milestone.value);
		const pill = element("sprint-countdown");
		pill.hidden = !sprint?.dueDate;
		if (!sprint?.dueDate) return;
		const end = dayAfter(new Date(`${sprint.dueDate}T00:00:00`), 1).valueOf();
		const remaining = end - Date.now();
		const days = Math.floor(remaining / 86400000);
		const hours = Math.floor((remaining % 86400000) / 3600000);
		pill.textContent =
			remaining <= 0
				? sprint.state === "closed"
					? "Sprint ended"
					: "Past due"
				: days > 0
					? `${days}d ${hours}h remaining`
					: hours > 0
						? `${hours}h remaining`
						: `${Math.ceil(remaining / 60000)}m remaining`;
		pill.title = `Due ${sprint.dueDate} (local time)`;
	}
	function renderProgress(all: Item[]) {
		updateClock();
		const closed = all.filter((item) => item.state === "closed").length;
		const percent = all.length ? Math.round((closed / all.length) * 100) : 0;
		element<HTMLProgressElement>("sprint-progress").value = percent;
		element("sprint-percent").textContent = `${percent}%`;
		element("sprint-ratio").textContent =
			`${closed} of ${all.length} ${recordCountLabel(all)} done`;
	}
	function renderOwners(all: Item[], initial: boolean) {
		const operator = data?.operator;
		const owners = [
			...new Set(
				all.flatMap((item) =>
					item.owner && item.owner !== operator ? [item.owner] : [],
				),
			),
		].sort((a, b) => a.localeCompare(b));
		const focused = document.activeElement;
		const focusedOwner =
			focused instanceof HTMLElement && team.contains(focused)
				? focused.dataset.owner
				: undefined;
		replaceOptions(owner, [
			new Option("All assignees", ""),
			new Option("Unassigned", unowned),
			...(operator ? [new Option(`${operator} (you)`, operator)] : []),
			...owners.map((name) => new Option(name, name)),
		]);
		if (
			initial &&
			operator &&
			(!data?.canEditTasks || all.some((item) => item.owner === operator))
		)
			owner.value = operator;
		function memberButton(name: string, isOperator: boolean) {
			const button = node(
				"button",
				undefined,
				isOperator ? "avatar-button" : "team-member",
			);
			button.type = "button";
			button.append(avatar(name, operator));
			if (!isOperator) button.append(node("span", name));
			button.dataset.owner = name;
			button.title = `Filter by ${name}`;
			button.setAttribute("aria-label", button.title);
			button.setAttribute("aria-pressed", String(owner.value === name));
			button.addEventListener("click", () => {
				if (!isOperator) {
					teamMembers.hidePopover();
					teamMore.focus({ preventScroll: true });
				}
				owner.value = owner.value === name ? "" : name;
				render();
			});
			return button;
		}
		teamOperator.replaceChildren();
		if (operator) teamOperator.append(memberButton(operator, true));
		else if (!owners.length)
			teamOperator.append(node("span", "No assignees", "muted"));
		teamOperator.hidden = !teamOperator.childElementCount;
		if (!owners.length) teamMembers.hidePopover();
		teamMore.hidden = !owners.length;
		teamMore.textContent = `+${owners.length}`;
		teamMore.setAttribute(
			"aria-label",
			`Show ${owners.length} more team ${owners.length === 1 ? "member" : "members"}`,
		);
		const first = owners.includes(owner.value) ? owner.value : owners[0];
		teamMembers.replaceChildren(
			...owners.map((name) => {
				const button = memberButton(name, false);
				button.autofocus = name === first;
				return button;
			}),
		);
		if (focusedOwner) {
			const button = team.querySelector<HTMLButtonElement>(
				`[data-owner="${CSS.escape(focusedOwner)}"]`,
			);
			(button ?? (teamMore.hidden ? filters : teamMore)).focus({
				preventScroll: true,
			});
		}
	}
	function itemButton(item: Item, inCalendar: boolean) {
		const button = node("button", undefined, inCalendar ? "event" : "card");
		button.type = "button";
		button.dataset.item = item.id;
		button.dataset.lane = lane(item);
		button.setAttribute("aria-controls", "detail");
		button.setAttribute("aria-haspopup", "dialog");
		button.addEventListener("click", () => {
			openedId = item.id;
			opener = inCalendar ? "calendar" : "groups";
			open(item);
		});
		return button;
	}
	function dragGrip() {
		const grip = node("span", "⠿", "grip");
		grip.setAttribute("aria-hidden", "true");
		return grip;
	}
	function card(item: Item, today: string) {
		const button = itemButton(item, false);
		button.dataset.testid = `task-${issueKey(item)}`;
		const blocked = item.state === "open" && item.stage === "blocked";
		button.dataset.destination = blocked
			? "blocked"
			: columns[lane(item)].destination;
		button.title = item.title;
		const head = node("span", undefined, "card-head");
		head.append(issueType(item), node("span", issueKey(item), "issue-key"));
		if (blocked) {
			const flag = node("span", "Blocker", "priority blocked");
			head.append(flag);
		}
		if (item.priority)
			head.append(node("span", item.priority, `priority ${item.priority}`));
		if (
			data?.canMove &&
			item.canEdit &&
			item.kind !== "milestone" &&
			!item.pullRequest?.merged &&
			view !== "archive"
		) {
			button.dataset.movable = "true";
			head.append(dragGrip());
		}
		const title = node("span", item.title, "card-title");
		button.append(head, title);
		const foot = node("span", undefined, "card-foot");
		if (item.labels?.length) {
			for (const label of item.labels.slice(0, 2))
				foot.append(node("span", label, "tag"));
			if (item.labels.length > 2)
				foot.append(node("span", `+${item.labels.length - 2}`, "tag"));
		} else if (item.state === "open" && item.stage === "backlog")
			foot.append(node("span", "Backlog", "tag"));
		if (item.dueDate) {
			const due = node(
				"time",
				shortDate.format(new Date(`${item.dueDate}T12:00:00`)),
				item.state === "open" && item.dueDate < today ? "late" : "due",
			);
			due.dateTime = item.dueDate;
			due.title = `Due ${item.dueDate}`;
			due.setAttribute("aria-label", due.title);
			if (item.state === "open" && item.dueDate < today) {
				due.textContent = `Overdue ${due.textContent}`;
			}
			foot.append(due);
		}
		const person = node("span", undefined, "estimate-owner");
		if (item.storyPoints != null) {
			const points = node("span", String(item.storyPoints), "points");
			points.title = `${item.storyPoints} story points`;
			points.setAttribute("aria-label", points.title);
			person.append(points);
		}
		if (item.owner) person.append(avatar(item.owner, data?.operator));
		for (const binding of item.bindings.length ? item.bindings : [undefined]) {
			const sync = node("span", syncLabel(binding), "tag sync-status");
			sync.title = binding?.target ?? "Stored on this device";
			foot.append(sync);
		}
		if (person.childElementCount) foot.append(person);
		if (foot.childElementCount) button.append(foot);
		return button;
	}
	function canSchedule(item: Item) {
		return (
			data?.canSchedule &&
			item.canEdit &&
			item.kind !== "milestone" &&
			view !== "archive"
		);
	}
	function drawCalendar(
		events: Item[],
		work: Item[],
		now: Date,
		first: Date,
		last: Date,
	) {
		const today = dateKey(now);
		element("calendar-heading").textContent = weekOffset
			? "Due dates"
			: "Due this week";
		const range = weekRange.formatRange(first, last);
		element("week-range").textContent = range;
		element("board-period").textContent =
			view !== "archive" && dueOnBoard.checked
				? `Due ${range}`
				: "All dates, including unscheduled";
		const days = document.createDocumentFragment();
		let scheduled = 0;
		let hasEvents = false;
		for (let index = 0; index < 7; index++) {
			const date = dayAfter(first, index);
			const key = dateKey(date);
			const day = node("div", undefined, "day");
			day.dataset.destination = key;
			day.dataset.label = shortDate.format(date);
			day.classList.toggle("weekend", index >= 5);
			const label = node("time", undefined, "day-label");
			label.dateTime = key;
			label.append(
				node("span", weekdays.format(date)),
				node("strong", String(date.getDate()).padStart(2, "0")),
			);
			if (key === today) {
				day.classList.add("today");
				label.setAttribute("aria-current", "date");
			}
			day.append(label);
			const due = work.filter((item) => item.dueDate === key);
			scheduled += due.length;
			const counts = node("dl", undefined, "day-counts");
			counts.setAttribute("aria-label", `Work due ${shortDate.format(date)}`);
			for (const status of lanes) {
				const count = due.filter((item) => lane(item) === status).length;
				const pair = node("div");
				pair.dataset.lane = status;
				pair.append(
					node("dt", columns[status].label),
					node("dd", String(count)),
				);
				counts.append(pair);
			}
			day.append(counts);
			const scheduledEvents = events.filter((entry) => entry.dueDate === key);
			hasEvents ||= scheduledEvents.length > 0;
			calendarPages.append(
				day,
				scheduledEvents,
				(item) => {
					const event = itemButton(item, true);
					event.textContent = item.title;
					event.title = item.title;
					if (canSchedule(item)) {
						event.dataset.movable = "true";
						event.dataset.destination = key;
						event.prepend(dragGrip());
						event.title = `${item.title} · Drag to another day to change the due date`;
					}
					event.setAttribute(
						"aria-label",
						`${item.title}, due ${shortDate.format(date)}`,
					);
					return event;
				},
				{ height: 2.6, key, pinned },
			);
			days.append(day);
		}
		calendar.replaceChildren(days);
		element("calendar-count").textContent = String(scheduled);
		element("calendar-empty").hidden = scheduled > 0 || hasEvents;
	}

	const cancelMove = attachBoardDrag(groups, async (id, destination) => {
		const current = data?.items.find((item) => item.id === id);
		const target = Object.values(columns).find(
			(column) => column.destination === destination,
		);
		if (
			data?.canMove &&
			current?.canEdit &&
			current.kind !== "milestone" &&
			!current.pullRequest?.merged &&
			target
		)
			await move(current, target.destination);
	});
	const cancelSchedule = attachBoardDrag(
		element("calendar-scroll"),
		async (id, dueDate) => {
			const item = data?.items.find((entry) => entry.id === id);
			if (item && canSchedule(item)) await schedule(item, dueDate);
		},
	);
	function cancelDrag() {
		cancelMove();
		cancelSchedule();
	}
	function row(items: Item[], name: string | undefined, today: string) {
		const section = node("section", undefined, "swimlane");
		if (name !== undefined) {
			const title = name === unowned ? "Unassigned" : name;
			const toggle = node("button", undefined, "swimlane-toggle");
			toggle.type = "button";
			toggle.dataset.owner = name;
			toggle.append(node("span", undefined, "disclosure"));
			if (name !== unowned) toggle.append(avatar(name));
			toggle.append(
				node("span", title),
				node("span", String(items.length), "small-count"),
			);
			toggle.setAttribute("aria-expanded", String(!collapsed.has(name)));
			section.append(toggle);
			toggle.addEventListener("click", () => {
				if (collapsed.has(name)) collapsed.delete(name);
				else collapsed.add(name);
				render();
				groups
					.querySelector<HTMLElement>(
						`.swimlane-toggle[data-owner="${CSS.escape(name)}"]`,
					)
					?.focus({ preventScroll: true });
			});
			if (collapsed.has(name)) return section;
		}
		const grid = node("div", undefined, "lane-grid");
		for (const key of lanes) {
			const info = columns[key];
			const list = node("section", undefined, "lane");
			list.dataset.lane = key;
			list.dataset.owner = name ?? "";
			list.dataset.label = info.label;
			if (data?.canMove) list.dataset.destination = info.destination;
			list.setAttribute(
				"aria-label",
				name?.trim() ? `${name}, ${info.label}` : info.label,
			);
			const records = items.filter((item) => lane(item) === key);
			const heading = node("h3", undefined, "lane-head");
			heading.append(
				node("span", info.label, "lane-name"),
				node("span", String(records.length), "lane-count"),
			);
			list.append(heading);
			boardPages.append(list, records, (item) => card(item, today), {
				height: 6,
				key: JSON.stringify([name, key]),
				pinned,
			});
			if (!records.length) list.append(node("span", "No items", "lane-empty"));
			grid.append(list);
		}
		section.append(grid);
		return section;
	}
	function render(initial = false) {
		if (!data) return;
		cancelDrag();
		const previous =
			document.activeElement instanceof HTMLElement
				? document.activeElement
				: undefined;
		const focusId = previous?.dataset.item ?? previous?.dataset.selectDate;
		focusedId = focusId;
		focusedOwner = previous?.dataset.owner;
		boardPages.reset();
		calendarPages.reset();
		const focusArea =
			previous && calendar.contains(previous) ? calendar : groups;
		const scoped = scope();
		milestone.title = milestone.selectedOptions[0]?.text ?? "";
		const issues = scoped.filter((item) => item.kind !== "milestone");
		renderOwners(issues, initial);
		const query = search.value.trim().toLowerCase();
		const hasMatch = (item: Item) =>
			(!owner.value || (item.owner ?? unowned) === owner.value) &&
			(!query ||
				[
					item.title,
					item.owner,
					issueKey(item),
					...(item.labels ?? []),
					...item.bindings.map((b) => b.key),
				].some((term) => term?.toLowerCase().includes(query)));
		const matched = issues.filter(hasMatch);
		const now = new Date();
		const first = dayAfter(now, -((now.getDay() + 6) % 7) + weekOffset * 7);
		const last = dayAfter(first, 6);
		const earliest = dateKey(first);
		const latest = dateKey(last);
		const period = dueOnBoard.checked
			? matched.filter(
					(item) =>
						item.dueDate && item.dueDate >= earliest && item.dueDate <= latest,
				)
			: matched;
		const closed = matched.filter((item) => item.state === "closed");
		const board = period;
		const today = dateKey(now);
		renderedDay = today;
		const archived = view === "archive";
		const dated = view === "overdue" || view === "upcoming";
		const openDated = matched.filter(
			(item) => item.state === "open" && item.dueDate,
		);
		const lists = {
			active: board,
			archive: closed,
			overdue: openDated.filter((item) => item.dueDate && item.dueDate < today),
			upcoming: openDated.filter(
				(item) => item.dueDate && item.dueDate >= today,
			),
		};
		renderProgress(dated ? matched : period);
		const visible = lists[view];
		for (const name of views) {
			element(`${name}-count`).textContent = String(lists[name].length);
			element(name).setAttribute("aria-pressed", String(view === name));
		}
		element("items-heading").textContent = dated
			? view === "overdue"
				? "Overdue work"
				: "Upcoming work"
			: archived
				? "Completed work"
				: milestone.value && milestone.value !== noSprint
					? "Sprint board"
					: "Work board";
		element("count").textContent =
			`${visible.length} ${recordCountLabel(visible)}`;
		element("schedule").hidden = dated;
		if (dated) {
			calendar.replaceChildren();
			element("board-period").textContent =
				view === "overdue"
					? "Open work due before today"
					: "Open work due today or later";
		} else
			drawCalendar(
				scoped.filter(
					(item) =>
						(archived ? item.state === "closed" : item.state === "open") &&
						hasMatch(item),
				),
				visible,
				now,
				first,
				last,
			);
		const next = document.createDocumentFragment();
		groups.dataset.view = view;
		groupBy.disabled = view !== "active";
		const applied = [
			owner.value && owner.selectedOptions[0]?.text,
			!groupBy.disabled && groupBy.value && "Grouped by assignee",
		].filter(Boolean);
		filterCount.hidden = !applied.length;
		filterCount.textContent = String(applied.length);
		filters.title = applied.length
			? `Filters · ${applied.join(" · ")}`
			: "Filters";
		filters.setAttribute(
			"aria-description",
			applied.join(", ") || "All assignees, no grouping",
		);
		element("board").classList.toggle(
			"full-board",
			view === "active" && groupBy.value !== "owner",
		);
		if (dated) {
			visible.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
			dates.show(visible, !!data.canSchedule, now);
			if (!visible.length) next.append(node("p", "No matching work."));
			const list = node("div", undefined, "date-list");
			next.append(list);
			boardPages.append(
				list,
				visible,
				(item) => dates.row(item, itemButton(item, false)),
				{ height: 4, key: view, pinned },
			);
			groups.replaceChildren(next);
		} else if (archived) {
			const list = timeline.show(closed, {
				...(milestone.value && {
					milestone: milestone.value === noSprint ? null : milestone.value,
				}),
				...(owner.value && {
					owner: owner.value === unowned ? null : owner.value,
				}),
				...(query && { query }),
			});
			if (groups.firstElementChild !== list) groups.replaceChildren(list);
		} else {
			const canvas = node("div", undefined, "kanban");
			if (groupBy.value === "owner" && board.length) {
				const teams = new Map<string, Item[]>();
				for (const item of board) {
					const name = item.owner ?? unowned;
					const team = teams.get(name);
					if (team) team.push(item);
					else teams.set(name, [item]);
				}
				const sorted = [...teams].sort(([a], [b]) => a.localeCompare(b));
				boardPages.append(
					canvas,
					sorted,
					([name, items]) => row(items, name, today),
					{
						batch: 4,
						height: ([name, items]) =>
							collapsed.has(name)
								? 3
								: 6 +
									6 *
										Math.max(
											...lanes.map(
												(key) =>
													items.filter((item) => lane(item) === key).length,
											),
										),
						key: "owners",
						pinned: ([name, items]) =>
							name === focusedOwner || items.some(pinned),
					},
				);
			} else canvas.append(row(board, undefined, today));
			next.append(canvas);
			groups.replaceChildren(next);
		}
		if (focusId) {
			const attr = previous?.dataset.selectDate
				? "data-select-date"
				: "data-item";
			focusArea
				.querySelector<HTMLElement>(`[${attr}="${CSS.escape(focusId)}"]`)
				?.focus({ preventScroll: true });
		}
		focusedId = undefined;
		focusedOwner = undefined;
	}
	for (const name of views)
		element(name).addEventListener("click", () => {
			if (view !== name) dates.reset();
			view = name;
			render();
		});
	scheduleToggle.addEventListener("click", () =>
		setCalendarOpen(scheduleContent.inert),
	);
	for (const [id, step] of [
		["previous-week", -1],
		["this-week", 0],
		["next-week", 1],
	] as const)
		element(id).addEventListener("click", () => {
			weekOffset = step ? weekOffset + step : 0;
			render();
		});
	search.addEventListener("input", () => render());
	dueOnBoard.addEventListener("change", () => render());
	owner.addEventListener("change", () => render());
	groupBy.addEventListener("change", () => render());
	milestone.addEventListener("change", () => {
		collapsed.clear();
		render();
	});
	window.addEventListener(
		"pagehide",
		() => {
			clearInterval(timer);
			cancelDrag();
			boardPages.reset();
			calendarPages.reset();
			timeline.reset();
		},
		{ once: true },
	);
	return {
		focus(id: string | undefined) {
			openedId = undefined;
			(
				(id &&
					element(opener).querySelector<HTMLElement>(
						`[data-item="${CSS.escape(id)}"]`,
					)) ||
				search
			).focus();
		},
		reset() {
			openedId = undefined;
			boardPages.reset();
			calendarPages.reset();
			timeline.reset();
			data = undefined;
			view = "active";
			dates.reset();
			weekOffset = 0;
			dueOnBoard.checked = true;
			search.value = "";
			milestone.value = "";
			owner.value = "";
			groupBy.value = "";
			collapsed.clear();
			clearInterval(timer);
			timer = undefined;
			cancelDrag();
			teamMembers.hidePopover();
			element<HTMLButtonElement>("command-open").disabled = true;
			setCalendarOpen(true);
		},
		update(snapshot: Snapshot) {
			const initial = !data;
			data = snapshot;
			const sprints = snapshot.items
				.filter((item) => item.kind === "milestone")
				.sort(
					(a, b) =>
						(a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
						a.title.localeCompare(b.title),
				);
			replaceOptions(milestone, [
				new Option("All work", ""),
				new Option("No sprint", noSprint),
				...sprints.map((item) => new Option(item.title, item.id)),
			]);
			if (!timer)
				timer = setInterval(
					() =>
						dateKey(new Date()) === renderedDay ? updateClock() : render(),
					30000,
				);
			element<HTMLButtonElement>("command-open").disabled = false;
			render(initial);
		},
	};
}
