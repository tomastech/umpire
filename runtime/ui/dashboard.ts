import { App } from "@modelcontextprotocol/ext-apps";
import { nextFriday } from "@umpire/contracts/calendar";
import {
	type DashboardGuide,
	dashboardArchive,
	dashboardDestination,
	dashboardGitAuthor,
	dashboardProjectPicker,
	dashboardDetail as detailSchema,
	formalPresentation,
	dashboardCards as inlineCardSchema,
	proofURL,
	dashboardSummary as snapshotSchema,
	type dashboardItem as summary,
	taskSyncAction,
	workloadCard,
} from "@umpire/contracts/dashboard-model";
import { workloadStage } from "@umpire/contracts/tracking-plan";
import type { BugCommand } from "@umpire/contracts/web-guide-bug";
import {
	type ActionList,
	type ActionRecord,
	actionCard,
	actionList,
	actionTickets,
	surface,
} from "@umpire/contracts/widgets";
import { z } from "zod";
import { renderActions } from "./action-cards.ts";
import {
	element,
	issueKey,
	node,
	planningLabel,
	recordKind,
	replaceOptions,
	syncLabel,
	workloadBoard,
} from "./dashboard-board.ts";
import { bugPanel } from "./dashboard-bug.ts";
import { commandPalette } from "./dashboard-commands.ts";
import type { ScheduleMany } from "./dashboard-dates.ts";
import { resizeDrawer } from "./dashboard-resize.ts";
import { reviewDialog } from "./dashboard-review.ts";
import { syncSettingsDialog } from "./dashboard-sync.ts";
import {
	cardAction,
	cardState,
	createCardPanel,
	type InlineItem,
	inlineStage,
	stateBadge,
} from "./inline-card.ts";
import { taskEditor } from "./task-editor.ts";
import { openLibrary } from "./web-guide-library.ts";
import { compactWorkload, readWidget } from "./widget-catalog.ts";
import { metadataList, stageLabels } from "./widget-metadata.ts";

type Snapshot = z.infer<typeof snapshotSchema>["data"];
type Item = z.infer<typeof summary>;
type Detail = z.infer<typeof detailSchema>["data"];

type ProjectPicker = z.infer<typeof dashboardProjectPicker>;

function setStatus(target: HTMLElement, message: string, error = false) {
	target.textContent = message;
	target.dataset.error = String(error);
	target.hidden = !message;
}

const standalone = !!document.documentElement.dataset.initialTool;
const localDashboard =
	standalone &&
	window.parent === window &&
	location.protocol === "http:" &&
	["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
const app = new App(
	{ name: "Umpire project dashboard", version: "1.0.0" },
	{ availableDisplayModes: ["inline", "fullscreen"] },
	{ autoResize: true, strict: true },
);
const root = element("dashboard");
const workItem = root.classList.contains("inline-view");
const workspace = element("workspace");
const appearance = element<HTMLInputElement>("appearance");
const inlineItem = element("inline-item");
const inlineReply = element("inline-reply");
const inbox = element<HTMLDialogElement>("needs-you");
const notifications = element<HTMLButtonElement>("notifications-open");
resizeDrawer(inbox, element("notifications-resize"));
notifications.addEventListener("click", () => {
	inbox.showModal();
	element("notifications-scroll").scrollTop = 0;
});
element("notifications-close").addEventListener("click", () => inbox.close());
function clearNotifications() {
	inbox.close();
	notifications.hidden = true;
	element("action-list").replaceChildren();
}
const settings = element("dashboard-settings");
const settingsTrigger = element("settings-open");
function closeSettings() {
	settings.hidePopover();
	settingsTrigger.focus();
}
element("sync-settings-open").addEventListener("click", closeSettings);
const commandTrigger = element<HTMLButtonElement>("command-open");
const libraryTrigger = element<HTMLButtonElement>("open-library");
const connection = element("connection");
const refresh = element<HTMLButtonElement>("refresh");
const projectPicker = element("project-picker");
const connectedProjects = element<HTMLSelectElement>("connected-projects");
const projectFolder = element<HTMLInputElement>("project-folder");
const cancelProject = element<HTMLButtonElement>("project-cancel");
const projectSubmit = element<HTMLButtonElement>("project-submit");
const projectHeading = element("project-heading");
const changeProject = element<HTMLSelectElement>("change-project");
const workloadScope = element<HTMLSelectElement>("milestone");
const newSprint = element<HTMLButtonElement>("new-sprint");
const sprintEditor = element<HTMLDialogElement>("sprint-editor");
const sprintTitle = element<HTMLInputElement>("sprint-title");
const sprintEndDate = element<HTMLInputElement>("sprint-end-date");
const sprintEditorStatus = element("sprint-editor-status");
const saveSprint = element<HTMLButtonElement>("save-sprint");
const cancelSprint = element<HTMLButtonElement>("cancel-sprint");
const detail = element<HTMLDialogElement>("detail");
resizeDrawer(detail, element("detail-resize"));
const detailHeading = element("detail-heading");
const detailStatus = element("detail-status");
const detailContent = element("detail-content");
let snapshot: Snapshot | undefined;
let workloadStamp: string | undefined;
let selected: string | undefined;
let projectRoot: string | undefined;
let initialProject: string | undefined;
let connected = false;
let disposed = false;
let refreshing = false;
let checkedInitialDisplayMode = false;
let refreshVersion = 0;
let detailVersion = 0;
let moveToken: string | undefined;
let reviewEnabled = false;
let moving = false;
let scopeVersion = 0;
let returnToCommands = false;
let openerId: string | undefined;
commandTrigger.disabled = true;

const themeKey = "umpire-dashboard-appearance";
const appearances = [
	["light", "Light"],
	["system", "System"],
	["dark", "Dark"],
] as const;
try {
	const saved = localStorage.getItem(themeKey);
	const index = appearances.findIndex(([value]) => value === saved);
	if (index >= 0) appearance.valueAsNumber = index;
} catch {
	// Some hosts isolate the widget from storage.
}
function theme() {
	const [choice, label] =
		appearances[appearance.valueAsNumber] ?? appearances[1];
	appearance.setAttribute("aria-valuetext", label);
	const value = choice === "system" ? app.getHostContext()?.theme : choice;
	if (value === "light" || value === "dark")
		document.documentElement.dataset.theme = value;
	else delete document.documentElement.dataset.theme;
	return choice;
}
appearance.addEventListener("input", () => {
	const choice = theme();
	try {
		localStorage.setItem(themeKey, choice);
	} catch {
		// The choice still applies to this widget.
	}
});
app.addEventListener("hostcontextchanged", theme);
theme();

function argumentsForScope() {
	return projectRoot ? { projectRoot } : {};
}
function readArguments() {
	return {
		...argumentsForScope(),
		...(projectRoot && snapshot?.canEditTasks && moveToken && { moveToken }),
	};
}
function milestoneName(id: string | null) {
	if (!id) return "No milestone";
	return (
		snapshot?.items.find((entry) => entry.id === id)?.title ??
		"Linked milestone"
	);
}
function itemLabel(id: string) {
	return snapshot?.items.find((entry) => entry.id === id)?.title ?? id;
}
type Destination = z.infer<typeof dashboardDestination>;
function openItem(entry: Item) {
	selected = entry.id;
	detailHeading.textContent = entry.title;
	if (!detail.open) detail.showModal();
	detailHeading.focus();
	return loadDetail(entry);
}
function linkedTask() {
	if (!localDashboard || !location.hash.startsWith("#task=")) return;
	return z.uuid().safeParse(location.hash.slice(6)).data;
}
function openLinkedTask() {
	if (
		localDashboard &&
		location.hash === "#library" &&
		!libraryTrigger.hidden &&
		!disposed
	) {
		history.replaceState(history.state, "", location.pathname);
		if (!document.getElementById("verification-library"))
			libraryTrigger.click();
		return;
	}
	const task = linkedTask();
	if (!task || !snapshot || disposed) return;
	const entry = snapshot.items.find((item) => item.id === task);
	if (!entry) {
		setStatus(
			connection,
			"This task is unavailable in the current project.",
			true,
		);
		return;
	}
	openerId = task;
	returnToCommands = false;
	return openItem(entry);
}
function localVerification(path: "library" | "review") {
	const scope = scopeVersion;
	const projectGrant = moveToken;
	return async (input: unknown) => {
		if (disposed || scope !== scopeVersion || projectGrant !== moveToken)
			throw new Error();
		const response = await fetch(`/verification/${path}`, {
			body: JSON.stringify(input),
			cache: "no-store",
			headers: {
				"Content-Type": "application/json",
				...(projectGrant && { "X-Umpire-Project": projectGrant }),
			},
			method: "POST",
			mode: "same-origin",
			redirect: "error",
		});
		if (!response.ok) throw new Error();
		const data = await response.json();
		if (disposed || scope !== scopeVersion || projectGrant !== moveToken)
			throw new Error();
		return data;
	};
}
function shareReview(task: string, guide: DashboardGuide) {
	const send = localVerification("review");
	reviewDialog(guide, (input) =>
		send({ ...input, guideId: guide.guideId, task }),
	);
}
if (localDashboard) {
	libraryTrigger.onclick = () => {
		void openLibrary(localVerification("library"));
	};
	window.addEventListener("hashchange", () => void openLinkedTask());
	window.addEventListener("pageshow", (event) => {
		if (event.persisted) void openLinkedTask();
	});
}
const scheduleMany: ScheduleMany = async (items, dueDate, progress, signal) => {
	if (moving || refreshing || !connected || !snapshot?.canSchedule) return;
	const scope = scopeVersion;
	const initialMoveToken = moveToken;
	const current = () =>
		!disposed &&
		connected &&
		scopeVersion === scope &&
		initialMoveToken === moveToken;
	const args = {
		...argumentsForScope(),
		...(initialMoveToken && { moveToken: initialMoveToken }),
	};
	const saved = new Set<string>();
	const failed: string[] = [];
	const unsynced: string[] = [];
	let unchanged = 0;
	moving = true;
	const locked = root.querySelectorAll<HTMLElement>(
		".appbar, .sprint, .workspace-tools, #groups",
	);
	for (const area of locked) area.inert = true;
	commandTrigger.disabled = true;
	try {
		for (const [index, item] of items.entries()) {
			if (signal.aborted) break;
			if (!current()) return;
			progress(`Scheduling ${index + 1} of ${items.length}…`);
			if (item.dueDate === dueDate) {
				unchanged++;
				saved.add(item.id);
				continue;
			}
			const label = `${issueKey(item)} · ${item.title}`;
			try {
				const result = await app.callServerTool({
					arguments: {
						...args,
						dueDate,
						expectedRevision: item.revision,
						id: item.id,
					},
					name: "umpire_dashboard_schedule",
				});
				const receipt = z
					.object({ data: z.object({ id: z.string() }) })
					.safeParse(result.structuredContent);
				if (result.isError || receipt.data?.data.id !== item.id)
					throw new Error("Unconfirmed schedule change");
				saved.add(item.id);
				if (syncFeedback(result.structuredContent)?.synced === false)
					unsynced.push(label);
			} catch {
				failed.push(label);
			}
		}
		if (!current()) return;
		const refreshed = await readWorkload();
		if (!current()) return;
		if (refreshed) {
			const dates = new Map(
				snapshot.items.map((item) => [item.id, item.dueDate]),
			);
			for (const item of items) {
				if (!saved.has(item.id) || dates.get(item.id) === dueDate) continue;
				saved.delete(item.id);
				if (item.dueDate === dueDate) unchanged--;
				failed.push(`${issueKey(item)} · ${item.title}`);
			}
		}
		return { failed, refreshed: !!refreshed, saved, unchanged, unsynced };
	} finally {
		for (const area of locked) area.inert = false;
		if (scope === scopeVersion) {
			moving = false;
			commandTrigger.disabled = !snapshot;
		}
	}
};
const workload = workloadBoard(
	(entry) => {
		openerId = entry.id;
		returnToCommands = false;
		openItem(entry);
	},
	move,
	(item, dueDate) =>
		saveItem(item, "umpire_dashboard_schedule", { dueDate }, "Due date"),
	scheduleMany,
	async (filters, after) => {
		const result = await app.callServerTool({
			arguments: { ...readArguments(), filters, ...(after && { after }) },
			name: "umpire_dashboard_archive",
		});
		if (result.isError) throw new Error("Archive unavailable");
		return dashboardArchive.parse(result.structuredContent).data;
	},
);
const commands = commandPalette(
	() => snapshot?.items ?? [],
	(entry) => {
		inbox.close();
		returnToCommands = true;
		openItem(entry);
	},
	() => {
		inbox.close();
		closeDrawer(false);
	},
);
const syncForm = syncSettingsDialog(async (settings) => {
	const scope = scopeVersion;
	const result = await app.callServerTool({
		arguments: {
			...argumentsForScope(),
			...(moveToken && { moveToken }),
			settings,
		},
		name: "umpire_dashboard_sync_settings",
	});
	if (result.isError)
		throw new Error(
			"Could not save sync settings. Refresh the project and check the destination.",
		);
	if (scope === scopeVersion && !disposed && !(await readWorkload()))
		throw new Error("Settings saved. Refresh to reload the project.");
});
function syncFeedback(result: unknown) {
	return z
		.object({
			data: z.object({
				sync: z.object({ message: z.string(), synced: z.boolean() }),
			}),
		})
		.safeParse(result).data?.data.sync;
}
const editTask = taskEditor(async (fields, entry) => {
	const version = scopeVersion;
	const result = await app.callServerTool({
		arguments: {
			...argumentsForScope(),
			...(moveToken && { moveToken }),
			...fields,
			...(entry && { expectedRevision: entry.revision, id: entry.id }),
		},
		name: entry ? "umpire_dashboard_edit" : "umpire_dashboard_create",
	});
	if (result.isError) throw new Error("Save failed");
	if (version !== scopeVersion || disposed) return;
	const refreshed = await readWorkload();
	if (version !== scopeVersion || disposed) return;
	const sync = syncFeedback(result.structuredContent);
	if (!refreshed) {
		message(
			["Task saved. Refresh to reload the board.", sync?.message]
				.filter(Boolean)
				.join(" "),
			true,
		);
		return;
	}
	const saved = z
		.object({ data: z.object({ id: z.uuid() }) })
		.safeParse(result.structuredContent);
	if (!entry && saved.success) {
		const created = snapshot?.items.find(
			(item) => item.id === saved.data.data.id,
		);
		if (created) await openItem(created);
	}
	if (version === scopeVersion && !disposed && sync)
		message(`Task saved. ${sync.message}`, !sync.synced);
});

function closeDrawer(restoreFocus = true) {
	const previous = selected;
	if (previous && linkedTask())
		history.replaceState(
			history.state,
			"",
			location.pathname + location.search,
		);
	selected = undefined;
	detailVersion++;
	if (detail.open) detail.close();
	detail.setAttribute("aria-busy", "false");
	setStatus(detailStatus, "");
	if (previous && restoreFocus) {
		if (returnToCommands) commandTrigger.focus();
		else workload.focus(openerId);
	}
}
function message(value: string, error = false) {
	setStatus(detail.open ? detailStatus : connection, value, error);
}
function submitOnEnter(input: HTMLInputElement, button: HTMLButtonElement) {
	// MCP Apps can run in iframes that block native form submission.
	input.addEventListener("keydown", (event) => {
		if (event.key !== "Enter" || event.isComposing) return;
		event.preventDefault();
		button.click();
	});
}
newSprint.addEventListener("click", () => {
	if (moving) return;
	sprintTitle.value = "";
	sprintEndDate.value = "";
	setStatus(sprintEditorStatus, "");
	sprintEditor.showModal();
	sprintTitle.focus();
});
cancelSprint.addEventListener("click", () => sprintEditor.close());
sprintEditor.addEventListener("cancel", (event) => {
	if (saveSprint.disabled) event.preventDefault();
});
submitOnEnter(sprintTitle, saveSprint);
submitOnEnter(sprintEndDate, saveSprint);
saveSprint.addEventListener("click", async () => {
	if (moving || !connected) return;
	sprintTitle.value = sprintTitle.value.trim();
	if (!sprintTitle.reportValidity() || !sprintEndDate.reportValidity()) return;
	const scope = scopeVersion;
	moving = true;
	saveSprint.disabled = cancelSprint.disabled = true;
	setStatus(sprintEditorStatus, "Saving sprint…");
	try {
		const result = await app.callServerTool({
			arguments: {
				...argumentsForScope(),
				...(moveToken && { moveToken }),
				dueDate: sprintEndDate.value || null,
				title: sprintTitle.value,
			},
			name: "umpire_dashboard_create_sprint",
		});
		const saved = z
			.object({ data: z.object({ id: z.uuid() }) })
			.safeParse(result.structuredContent);
		if (result.isError || !saved.success) throw new Error("Save failed");
		if (scope !== scopeVersion || disposed) return;
		const refreshed = await readWorkload();
		if (scope !== scopeVersion || disposed) return;
		sprintEditor.close();
		const id = saved.data.data.id;
		if (
			refreshed &&
			[...workloadScope.options].some((option) => option.value === id)
		) {
			workloadScope.value = id;
			workloadScope.dispatchEvent(new Event("change"));
			workloadScope.focus();
		} else message("Sprint saved. Refresh to reload the board.");
		const sync = syncFeedback(result.structuredContent);
		if (sync) message(`Sprint saved. ${sync.message}`, !sync.synced);
	} catch {
		if (scope === scopeVersion && !disposed)
			setStatus(
				sprintEditorStatus,
				"Save could not be confirmed. Check Scope before trying again.",
				true,
			);
	} finally {
		if (scope === scopeVersion) {
			saveSprint.disabled = cancelSprint.disabled = false;
			moving = false;
		}
	}
});
async function move(item: Item, destination: Destination) {
	if (!snapshot?.canMove) return;
	await saveItem(item, "umpire_dashboard_move", { destination }, "Status");
}
async function saveItem(
	item: Pick<Item, "id" | "revision">,
	name:
		| "umpire_dashboard_move"
		| "umpire_dashboard_assign"
		| "umpire_dashboard_schedule"
		| "umpire_dashboard_set_sprint",
	fields:
		| { destination: Destination }
		| { owner: string | null }
		| { dueDate: string | null }
		| { milestone: string | null },
	label: "Status" | "Assignee" | "Due date" | "Sprint",
) {
	if (moving || !connected) return;
	const scope = scopeVersion;
	moving = detailContent.inert = true;
	message(`Saving ${label.toLowerCase()}…`);
	try {
		const result = await app.callServerTool({
			arguments: {
				...argumentsForScope(),
				...(moveToken ? { moveToken } : {}),
				...fields,
				expectedRevision: item.revision,
				id: item.id,
			},
			name,
		});
		if (scope !== scopeVersion || disposed) return;
		if (result.isError) throw new Error("Change rejected");
		const refreshed = await readWorkload();
		if (scope !== scopeVersion || disposed) return;
		if (!refreshed && selected === item.id) closeDrawer();
		const sync = syncFeedback(result.structuredContent);
		message(
			(refreshed
				? `${label} saved.`
				: `${label} saved. Refresh to reload the board.`) +
				(sync ? ` ${sync.message}` : ""),
			!refreshed || sync?.synced === false,
		);
	} catch {
		if (scope !== scopeVersion || disposed) return;
		const refreshed = await readWorkload();
		if (scope !== scopeVersion || disposed) return;
		message(
			refreshed
				? "The change could not be confirmed. Check the current details before retrying."
				: "The change could not be confirmed. Refresh to check the details.",
			true,
		);
	} finally {
		if (scope === scopeVersion) moving = detailContent.inert = false;
	}
}
function assigneeControl(entry: Detail) {
	const item = snapshot?.items.find(({ id }) => id === entry.id);
	const operator = snapshot?.operator;
	if (
		!snapshot?.canAssign ||
		(projectRoot && !moveToken) ||
		entry.kind === "milestone" ||
		!item?.canClaim ||
		!operator
	)
		return;
	const button = node("button", item.canEdit ? "Unassign task" : "Claim task");
	button.id = "issue-assignee-action";
	button.type = "button";
	button.addEventListener("click", async () => {
		if (moving) return;
		await saveItem(
			entry,
			"umpire_dashboard_assign",
			{ owner: item.canEdit ? null : operator },
			"Assignee",
		);
		if (detail.open && selected === entry.id && !button.isConnected)
			document.getElementById(button.id)?.focus();
	});
	return button;
}
function inlineChange(
	control: HTMLSelectElement | HTMLInputElement,
	save: (value: string) => Promise<void>,
) {
	const original = control.value;
	return async (event?: Event) => {
		const value = control.value;
		if (value === original) return;
		if (moving || !connected) {
			control.value = original;
			return;
		}
		const target =
			event instanceof FocusEvent
				? event.relatedTarget
				: document.activeElement;
		const task = selected;
		await save(value);
		if (control.isConnected) control.value = original;
		if (
			detail.open &&
			selected === task &&
			target instanceof HTMLElement &&
			(document.activeElement === document.body ||
				document.activeElement === detail)
		)
			document.getElementById(target.id)?.focus();
	};
}
function dueDateControl(entry: Detail) {
	const controls = node("div", undefined, "due-editor");
	const input = node("input");
	input.id = "issue-due-date";
	input.type = "date";
	input.setAttribute("aria-label", "Due date");
	input.value = entry.planning?.dueDate ?? "";
	const commit = inlineChange(input, (value) =>
		saveItem(
			entry,
			"umpire_dashboard_schedule",
			{ dueDate: value || null },
			"Due date",
		),
	);
	const dated = !!input.value;
	const shortcut = node("button", dated ? "×" : "Next Friday");
	shortcut.id = "due-shortcut";
	shortcut.type = "button";
	shortcut.title = dated ? "Clear due date" : "Set due date to next Friday";
	if (dated) shortcut.setAttribute("aria-label", shortcut.title);
	shortcut.addEventListener("mousedown", (event) => event.preventDefault());
	shortcut.addEventListener("click", () => {
		input.value = dated ? "" : nextFriday();
		input.focus();
		void commit();
	});
	let typing = false;
	input.addEventListener("keydown", (event) => {
		if (/^(\d|Backspace|Delete|ArrowUp|ArrowDown)$/.test(event.key))
			typing = true;
		if (event.key === "Enter" && input.reportValidity()) {
			typing = false;
			void commit();
		}
	});
	input.addEventListener("pointerdown", () => {
		typing = false;
	});
	input.addEventListener("change", () => {
		if (!typing && input.validity.valid) void commit();
	});
	input.addEventListener("blur", (event) => {
		typing = false;
		if (!moving && input.reportValidity()) void commit(event);
	});
	controls.append(input, shortcut);
	return controls;
}
function sprintControl(entry: Detail, items: Item[]) {
	const select = node("select");
	select.id = "issue-sprint";
	select.setAttribute("aria-label", "Sprint");
	select.replaceChildren(
		new Option("No sprint", ""),
		...items
			.filter(({ kind }) => kind === "milestone")
			.map(({ id, title }) => new Option(title, id)),
	);
	select.value = entry.milestone ?? "";
	select.addEventListener(
		"change",
		inlineChange(select, (value) =>
			saveItem(
				entry,
				"umpire_dashboard_set_sprint",
				{ milestone: value || null },
				"Sprint",
			),
		),
	);
	return select;
}
function statusControl(entry: Detail, item: Item) {
	const current = workloadStage(entry, entry.planning?.stage);
	const select = node("select");
	select.id = "move-destination";
	select.setAttribute("aria-label", "Stage");
	if (current === "backlog") {
		const backlog = new Option(stageLabels.backlog, current);
		backlog.disabled = true;
		select.append(backlog);
	}
	select.append(
		...dashboardDestination.options.map(
			(value) => new Option(stageLabels[value], value),
		),
	);
	select.value = current;
	select.addEventListener(
		"change",
		inlineChange(select, (value) =>
			move({ ...item, revision: entry.revision }, value as Destination),
		),
	);
	return select;
}
function externalLink(link: HTMLAnchorElement, preferCodeReview = false) {
	const url = URL.parse(link.getAttribute("href") ?? "");
	if (url?.protocol !== "https:" && (standalone || url?.protocol !== "http:")) {
		link.removeAttribute("href");
		return;
	}
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	link.addEventListener("click", async (event) => {
		if (
			!connected ||
			!app.getHostCapabilities()?.openLinks ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		event.preventDefault();
		// The widget bridge opens the Codex workspace through its deep-link dispatcher.
		if (
			preferCodeReview &&
			app.getHostVersion()?.name === "chatgpt" &&
			app.getHostContext()?.platform === "desktop"
		) {
			const destination = new URL("codex://code-review");
			destination.searchParams.set("pullRequest", url.href);
			const native = await app
				.openLink({ url: destination.href })
				.catch(() => null);
			if (native && !native.isError) return;
		}
		const result = await app.openLink({ url: url.href }).catch(() => null);
		if (!result || result.isError)
			message("The host could not open this link.", true);
	});
}
function linkIssueReferences(content: HTMLElement, repo: string) {
	const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
	const texts: Text[] = [];
	for (let text = walker.nextNode(); text; text = walker.nextNode()) {
		if (text instanceof Text && !text.parentElement?.closest("a, code, pre"))
			texts.push(text);
	}
	for (const text of texts) {
		const refs = [...text.data.matchAll(/(?<![\w/#])#([1-9]\d{0,9})\b/g)];
		if (!refs.length) continue;
		const linked = document.createDocumentFragment();
		let start = 0;
		for (const ref of refs) {
			const link = node("a", ref[0]);
			link.href = `https://github.com/${repo}/issues/${ref[1]}`;
			linked.append(text.data.slice(start, ref.index), link);
			start = ref.index + ref[0].length;
		}
		linked.append(text.data.slice(start));
		text.replaceWith(linked);
	}
}

function branchLink(ref: string, repo?: string) {
	if (repo === undefined) return document.createTextNode(ref);
	const link = node("a", ref);
	link.href = `https://github.com/${repo}/tree/${encodeURIComponent(ref)}`;
	externalLink(link);
	return link;
}

function description(entry: Pick<Detail, "body" | "bodyHtml">, repo?: string) {
	if (entry.bodyHtml === undefined)
		return node("p", entry.body, "description description-plain");
	const content = node("div", undefined, "description");
	content.innerHTML = entry.bodyHtml;
	if (repo) linkIssueReferences(content, repo);
	for (const link of content.querySelectorAll<HTMLAnchorElement>("a[href]"))
		externalLink(link);
	return content;
}
async function verification(
	body: { task: string } & (
		| { guideId: string; observationId?: string }
		| { imageId: string }
		| { bug: BugCommand }
	),
) {
	const response = await fetch("/verification", {
		body: JSON.stringify(body),
		cache: "no-store",
		headers: { "Content-Type": "application/json" },
		method: "POST",
		mode: "same-origin",
		redirect: "error",
		referrerPolicy: "strict-origin",
	});
	if (!response.ok) throw new Error();
	return response;
}
async function launchGuide(
	task: string,
	guideId: string,
	valid: () => boolean,
	observationId?: string,
) {
	const response = await verification({ guideId, observationId, task });
	const { url } = z
		.strictObject({
			url: z
				.string()
				.regex(/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/[0-9a-f]{64}$/),
		})
		.parse(await response.json());
	if (new URL(url).href !== url) throw new Error();
	if (!valid() || disposed) return;
	const policy = node("meta");
	policy.name = "referrer";
	policy.content = "no-referrer";
	document.head.append(policy);
	history.replaceState(history.state, "", `#task=${task}`);
	location.assign(url);
}
function renderEvidence(entry: Detail) {
	if (!localDashboard) return;
	if (entry.screenshots?.length) {
		const actions = node("div", undefined, "drawer-actions");
		for (const { id, name } of entry.screenshots) {
			const view = node("button", `View screenshot · ${name}`);
			view.type = "button";
			view.setAttribute("aria-haspopup", "dialog");
			view.onclick = async () => {
				const viewer = node("dialog", undefined, "task-screenshot");
				viewer.setAttribute("aria-label", name);
				const bar = node("div", undefined, "drawer-actions");
				const zoom = node("button", "Actual size");
				const close = node("button", "Close");
				const status = node("p", "Loading screenshot…", "status");
				status.setAttribute("role", "status");
				const pane = node("div");
				const image = node("img");
				image.alt = name;
				zoom.disabled = true;
				zoom.onclick = () => {
					const full = pane.classList.toggle("actual-size");
					zoom.textContent = full ? "Fit to window" : "Actual size";
					pane.tabIndex = full ? 0 : -1;
				};
				close.onclick = () => viewer.close();
				viewer.onclose = () => viewer.remove();
				bar.append(node("strong", name), zoom, close);
				viewer.append(bar, status, pane);
				detailContent.append(viewer);
				viewer.showModal();
				try {
					const response = await verification({ imageId: id, task: entry.id });
					const source = await response.text();
					if (!viewer.isConnected || !viewer.open) return;
					if (!/^data:image\/(png|jpeg|webp);base64,/.test(source))
						throw new Error();
					image.src = source;
					await image.decode();
					pane.append(image);
					status.hidden = true;
					zoom.disabled = false;
				} catch {
					setStatus(
						status,
						"Screenshot unavailable. Reopen this task to try again.",
						true,
					);
				}
			};
			actions.append(view);
		}
		detailContent.append(node("h3", "Visual evidence"), actions);
	}
	if (!entry.guides?.length) return;
	const version = detailVersion;
	const list = node("ul", undefined, "task-guides");
	const status = node("p", undefined, "status");
	status.setAttribute("role", "status");
	status.hidden = true;
	for (const guide of entry.guides) {
		const row = node("li");
		const info = node("div");
		const meta = node("p", undefined, "muted");
		if (guide.prerelease) meta.append("Pre-release · ");
		const head = node("code", guide.head.slice(0, 8));
		head.title = guide.head;
		meta.append(head);
		if (guide.result) {
			const result = node("span", `Last run ${guide.result}`);
			result.dataset.result = guide.result;
			meta.append(" · ", result);
		}
		info.append(node("strong", guide.name), meta);
		const label = guide.live ? "Start verification" : "Open replay";
		const button = node("button", label);
		button.type = "button";
		button.setAttribute("aria-label", `${label} · ${guide.name}`);
		if (guide.live) button.className = "start-verification";
		button.addEventListener("click", async () => {
			if (disposed || version !== detailVersion || list.ariaBusy === "true")
				return;
			list.ariaBusy = "true";
			for (const action of list.querySelectorAll("button"))
				action.disabled = true;
			setStatus(
				status,
				guide.live ? "Starting verification…" : "Opening replay…",
			);
			try {
				await launchGuide(
					entry.id,
					guide.guideId,
					() => version === detailVersion,
				);
			} catch {
				if (disposed || version !== detailVersion) return;
				list.ariaBusy = "false";
				for (const action of list.querySelectorAll("button"))
					action.disabled = false;
				setStatus(
					status,
					"Could not open this verification. Try again or refresh the task.",
					true,
				);
				button.focus();
			}
		});
		row.append(info, button);
		if (reviewEnabled) {
			const share = node("button", "Share review");
			share.type = "button";
			share.setAttribute("aria-label", `Share review · ${guide.name}`);
			share.setAttribute("aria-haspopup", "dialog");
			share.onclick = () => shareReview(entry.id, guide);
			row.append(share);
		}
		list.append(row);
	}
	detailContent.append(node("h3", "Guided verification"), list, status);
}
function renderDetail(
	entry: Detail,
	content = detailContent,
	blockerTitles: string[] = [],
) {
	const planning = entry.planning;
	const item =
		content === detailContent &&
		entry.kind !== "milestone" &&
		(!projectRoot || moveToken)
			? snapshot?.items.find(({ id }) => id === entry.id)
			: undefined;
	const editable = item?.canEdit;
	const sprint =
		editable && snapshot?.canManageSprints && entry.kind === "issue"
			? sprintControl(entry, snapshot.items)
			: undefined;
	const inline = content !== detailContent;
	const stage = inline && inlineStage(entry);
	const metadata = metadataList([
		["Kind", inline ? undefined : recordKind(entry.kind)],
		[
			"State",
			inline ? (stage ? "Open" : undefined) : stateBadge(cardState(entry)),
		],
		[
			"Branches",
			entry.pullRequest &&
				`${entry.pullRequest.head} → ${entry.pullRequest.base}`,
		],
		[
			sprint ? "Sprint" : "Milestone",
			sprint ?? (entry.milestone && milestoneName(entry.milestone)),
		],
		[
			"Type",
			inline && planningLabel(planning?.type) === recordKind(entry.kind)
				? undefined
				: planningLabel(planning?.type),
		],
		[
			"Stage",
			editable && snapshot?.canMove && !item.pullRequest?.merged
				? statusControl(entry, item)
				: !stage && entry.state === "open" && planning?.stage
					? stageLabels[planning.stage]
					: undefined,
		],
		[
			"Assignee",
			entry.kind !== "milestone" && !entry.githubIssue
				? (planning?.owner ?? "Unassigned")
				: planning?.owner,
		],
		["Priority", planningLabel(planning?.priority)],
		["Story points", planning?.storyPoints?.toString()],
		[
			"Due date",
			editable && snapshot?.canSchedule
				? dueDateControl(entry)
				: planning?.dueDate,
		],
		["Labels", planning?.labels?.join(", ")],
		["Parent", planning?.parent && itemLabel(planning.parent)],
		[
			"Blocked by",
			planning?.blockedBy
				?.map((id, index) => blockerTitles[index] ?? itemLabel(id))
				.join(", "),
		],
	]);
	content.replaceChildren(metadata);
	if (content === detailContent) {
		detailHeading.textContent = entry.title;
		element("detail-kind").textContent = recordKind(entry.kind);
		const actions = node("div", undefined, "drawer-actions");
		if (snapshot?.canEditTasks && entry.kind === "issue" && editable) {
			const edit = node("button", "Edit task");
			edit.type = "button";
			edit.addEventListener("click", () => editTask(entry));
			actions.append(edit);
		}
		const assign = assigneeControl(entry);
		if (assign) actions.append(assign);
		const expectedSettings = snapshot?.sync?.settings;
		const syncAction = taskSyncAction(entry, expectedSettings);
		if (expectedSettings && syncAction && (!projectRoot || moveToken)) {
			const destination = snapshot?.sync?.destinations.find(
				(entry) => entry.key === expectedSettings.destination,
			);
			detailContent.append(
				node(
					"p",
					`Sync destination · ${destination?.label ?? expectedSettings.destination}${expectedSettings.githubProject ? ` · ${expectedSettings.githubProject}` : ""}`,
					"status",
				),
			);
			if (entry.syncProblem)
				detailContent.append(node("p", entry.syncProblem, "status"));
			const button = node("button", syncAction);
			button.type = "button";
			button.addEventListener("click", async () => {
				if (moving) return;
				const scope = scopeVersion;
				moving = detailContent.inert = button.disabled = true;
				message("Syncing task…");
				try {
					const result = await app.callServerTool({
						arguments: {
							...argumentsForScope(),
							...(moveToken && { moveToken }),
							expectedRevision: entry.revision,
							expectedSettings,
							id: entry.id,
						},
						name: "umpire_dashboard_sync_task",
					});
					const sync = syncFeedback(result.structuredContent);
					if (result.isError || !sync) throw new Error();
					if (scope !== scopeVersion || disposed) return;
					await readWorkload();
					if (scope === scopeVersion && selected === entry.id && !disposed)
						message(sync.message, !sync.synced);
				} catch {
					if (scope === scopeVersion && selected === entry.id && !disposed)
						message(
							"Sync could not be confirmed. Refresh the task and check its destination.",
							true,
						);
				} finally {
					if (scope === scopeVersion)
						moving = detailContent.inert = button.disabled = false;
				}
			});
			actions.append(button);
		}
		if (actions.childElementCount) detailContent.append(actions);
	}
	if (!inline && localDashboard && entry.bug) {
		content.append(
			bugPanel(async (bug) =>
				(await verification({ bug, task: entry.id })).json(),
			),
		);
	}
	if (entry.body) {
		const body = description(entry);
		body.dataset.testid = "task-description";
		content.append(body);
	}
	if (!inline) renderEvidence(entry);
	if (entry.formal?.length) {
		const list = node("ul", undefined, "formal-results");
		for (const result of entry.formal) {
			const { status, warning } = formalPresentation(
				result,
				entry.checkoutHead,
			);
			const origin = result.origin === "local" ? "Local" : "GitHub Actions";
			const row = node("li");
			const details = node("details");
			details.append(
				node("summary", "Review inputs"),
				node("code", result.command),
				node("p", `Declared tool · ${result.tool}`),
			);
			if (result.observedTool)
				details.append(node("p", `Observed tool · ${result.observedTool}`));
			if (!result.sources.length)
				details.append(node("p", "No source snapshot available."));
			if (result.missing?.length)
				details.append(
					node("p", `Missing inputs · ${result.missing.join(", ")}`),
				);
			for (const source of result.sources) {
				const url = proofURL(result, source);
				const line = node("p");
				if (url) {
					const anchor = node("a", source.path);
					anchor.href = url;
					externalLink(anchor);
					line.append(anchor);
				} else line.append(`${source.path} · No published snapshot`);
				line.append(node("small", ` · SHA-256 ${source.digest}`));
				details.append(line);
			}
			row.append(
				node("strong", `${status.toUpperCase()} · ${result.property}`),
				...(warning ? [node("p", warning)] : []),
				node("p", result.reason),
				node(
					"p",
					`${origin} · ${result.head?.slice(0, 12) ?? "Uncommitted"}`,
					"muted",
				),
				details,
			);
			list.append(row);
		}
		content.append(node("h3", "Formal verification"), list);
	}
	if (planning?.criteria?.length) {
		const list = node("ul");
		for (const criterion of planning.criteria) {
			const row = node("li", `${criterion.id} · ${criterion.outcome}`);
			const verification = [criterion.verification, criterion.authority]
				.filter(Boolean)
				.join(" · ");
			if (verification) row.append(node("p", verification, "muted"));
			list.append(row);
		}
		content.append(node("h3", "Acceptance criteria"), list);
	}
	const children =
		snapshot?.items.filter((item) => item.parent === entry.id) ?? [];
	if (children.length) {
		const list = node("ul", undefined, "drawer-list");
		for (const child of children) {
			const li = node("li");
			const button = node("button", `${issueKey(child)} · ${child.title}`);
			button.type = "button";
			button.addEventListener("click", () => openItem(child));
			li.append(button);
			list.append(li);
		}
		content.append(node("h3", "Subtasks"), list);
	}
	if (entry.activity?.length) {
		const log = node("ol", undefined, "activity-log");
		for (const event of entry.activity) {
			const li = node("li");
			const time = node(
				"time",
				new Date(event.at).toLocaleString(undefined, {
					dateStyle: "medium",
					timeStyle: "short",
				}),
			);
			time.dateTime = event.at;
			li.append(node("span", event.action), time);
			log.append(li);
		}
		content.append(node("h3", "Activity"), log);
	} else if (content === detailContent) {
		content.append(
			node("h3", "Activity"),
			node("p", "No activity recorded.", "muted"),
		);
	}
	if (entry.bindings.length) {
		const list = node("ul");
		for (const row of entry.bindings) {
			list.append(
				node(
					"li",
					[row.target, row.key, syncLabel(row)].filter(Boolean).join(" · "),
				),
			);
		}
		content.append(node("h3", "Sync destinations"), list);
	}
}
async function readDetail(id: string) {
	const result = await app.callServerTool({
		arguments: { ...readArguments(), id },
		name: "umpire_dashboard_item",
	});
	const parsed = detailSchema.safeParse(result.structuredContent);
	if (result.isError || !parsed.success || parsed.data.data.id !== id)
		throw new Error("Invalid item");
	return parsed.data.data;
}
async function loadDetail(entry: Item) {
	const version = ++detailVersion;
	detail.setAttribute("aria-busy", "true");
	detailContent.replaceChildren();
	setStatus(detailStatus, "Loading details…");
	try {
		const data = await readDetail(entry.id);
		if (disposed || version !== detailVersion) return;
		renderDetail(data);
		setStatus(detailStatus, "");
	} catch {
		if (version !== detailVersion || disposed) return;
		const retry = node("button", "Retry details");
		retry.type = "button";
		retry.addEventListener("click", () => void loadDetail(entry));
		const reason = node("p", "Item details are unavailable.");
		reason.setAttribute("role", "alert");
		detailContent.replaceChildren(reason, retry);
		setStatus(detailStatus, "");
	} finally {
		if (version === detailVersion && !disposed)
			detail.setAttribute("aria-busy", "false");
	}
}
element("back").addEventListener("click", () => closeDrawer());
detail.addEventListener("cancel", (event) => {
	event.preventDefault();
	closeDrawer();
});
for (const drawer of [detail, inbox]) {
	drawer.addEventListener("click", (event) => {
		if (event.target !== drawer) return;
		const rect = drawer.getBoundingClientRect();
		if (
			event.clientX < rect.left ||
			event.clientX > rect.right ||
			event.clientY < rect.top ||
			event.clientY > rect.bottom
		) {
			if (drawer === detail) closeDrawer();
			else drawer.close();
		}
	});
}
async function followUp(saved: ActionRecord, chat: boolean) {
	const fallback =
		"Reply saved. Send “$umpire resume” in the project chat to follow up.";
	const notice = node(
		"span",
		chat ? "Reply saved. Contacting chat…" : fallback,
	);
	inlineReply.replaceChildren(notice);
	inlineReply.hidden = false;
	if (!chat) return;
	const text = `$umpire Review my ${saved.request.component} response ${saved.id} at revision ${saved.revision} and follow up within existing permissions.`;
	const sent = await app
		.sendMessage({ content: [{ text, type: "text" }], role: "user" })
		.catch(() => undefined);
	notice.textContent = sent && !sent.isError ? "Reply sent to chat." : fallback;
}
function showActions(
	target: HTMLElement,
	list: ActionList,
	meta: Record<string, unknown> | undefined,
	single = false,
) {
	const inline = target === inlineItem;
	const chat = inline && !!app.getHostCapabilities()?.message?.text;
	const version = scopeVersion;
	const current = () => version === scopeVersion && !disposed;
	renderActions(
		target,
		list,
		{
			chat,
			openLink: externalLink,
			respond: app.getHostCapabilities()?.serverTools
				? async (action) => {
						if (!current()) throw new Error();
						const revision = inline ? ++refreshVersion : refreshVersion;
						if (inline) setStatus(inlineReply, "");
						const input = inline
							? { projectRoot: meta?.cardProjectRoot }
							: readArguments();
						const result = await app.callServerTool({
							arguments: { ...input, action },
							name: "umpire_respond_action",
						});
						if (!current()) return;
						if (!inline) {
							if (notifications.disabled) return;
							if (!(await readWorkload()) || result.isError) throw new Error();
							return;
						}
						if (revision !== refreshVersion) return;
						if (result.isError) {
							setStatus(
								inlineReply,
								"Could not confirm your reply. Check the latest request.",
								true,
							);
							await refreshVisible(true);
							return;
						}
						if (action.response !== "check") {
							const { actions, recent } = actionCard.parse(
								result.structuredContent,
							).data;
							const saved = recent[0] ?? actions[0];
							if (
								saved?.id !== action.id ||
								saved.revision !== action.revision + 1
							)
								throw new Error();
							void followUp(saved, chat);
						}
						if (single) await receiveTool(result);
						else {
							const updated = await app.callServerTool({
								arguments: input,
								name: "umpire_pending_actions",
							});
							if (!current() || revision !== refreshVersion || updated.isError)
								throw new Error();
							await receiveTool(updated);
						}
					}
				: undefined,
			tickets: actionTickets.parse(meta?.actionTickets ?? {}),
			verify:
				localDashboard && !libraryTrigger.hidden
					? async (task, guide, observation) => {
							const entry = await readDetail(task);
							if (!current() || !entry.guides?.some((g) => g.guideId === guide))
								throw new Error();
							await launchGuide(task, guide, current, observation);
						}
					: undefined,
		},
		single,
	);
}
async function receive(
	result: {
		structuredContent?: unknown;
		isError?: boolean;
		_meta?: Record<string, unknown>;
	},
	version: number,
	opener = false,
	nextProject = projectRoot,
	background = false,
) {
	if (disposed || version !== refreshVersion) return;
	try {
		if (result.isError) throw new Error("Dashboard unavailable");
		const { moveToken: openedToken, ...next } = snapshotSchema.parse(
			result.structuredContent,
		).data;
		const operator = snapshotSchema.shape.data.shape.operator.safeParse(
			result._meta?.operator,
		);
		if (operator.success) next.operator = operator.data;
		const nextToken = opener ? openedToken : moveToken;
		let stamp =
			typeof result._meta?.workloadStamp === "string"
				? result._meta.workloadStamp
				: undefined;
		if (background && snapshot && stamp && stamp === workloadStamp) {
			setStatus(connection, "");
			return true;
		}
		const total = next.total;
		const pageSize = next.items.length;
		const readPage = (offset: number) =>
			app.callServerTool({
				arguments: {
					...(nextProject && { projectRoot: nextProject }),
					...(nextProject &&
						next.canEditTasks &&
						nextToken && { moveToken: nextToken }),
					offset,
				},
				name: "umpire_dashboard_refresh",
			});
		while (next.items.length < total) {
			if (!pageSize) throw new Error("Missing first page");
			if (!snapshot)
				setStatus(
					connection,
					`Reading workload… ${next.items.length} of ${total}`,
				);
			const offset = next.items.length;
			const pages = [readPage(offset)];
			if (standalone && offset + pageSize < total)
				pages.push(readPage(offset + pageSize));
			for (const page of await Promise.all(pages)) {
				if (disposed || version !== refreshVersion) return;
				if (page.isError) throw new Error("Page unavailable");
				const more = snapshotSchema.parse(page.structuredContent).data;
				if (page._meta?.workloadStamp !== stamp) stamp = undefined;
				if (!next.operator)
					next.operator = snapshotSchema.shape.data.shape.operator.safeParse(
						page._meta?.operator,
					).data;
				const expected = Math.min(pageSize, total - next.items.length);
				if (
					more.items.length < expected ||
					more.project !== next.project ||
					more.total < total
				)
					throw new Error("Project changed");
				next.items.push(...more.items.slice(0, expected));
			}
		}
		if (opener) {
			setProject(nextProject);
			moveToken = nextToken;
			reviewEnabled =
				localDashboard && result._meta?.verificationReview === true;
			libraryTrigger.hidden =
				!localDashboard || result._meta?.verificationLibrary !== true;
		}
		workloadStamp = stamp;
		const view = surface.optional().parse(result._meta?.inbox)?.createSurface;
		const requests =
			view?.components[0].component === "ActionList"
				? actionList.parse(view.dataModel.data)
				: undefined;
		if (requests) {
			const count = requests.actions.length;
			const badge = element("action-count");
			badge.hidden = !count;
			badge.textContent = String(count);
			element("pending-count").textContent = String(count);
			notifications.title = count
				? `Notifications · ${count} pending`
				: "Notifications";
			notifications.setAttribute("aria-label", notifications.title);
			notifications.hidden = false;
			showActions(element("action-list"), requests, result._meta);
		} else clearNotifications();
		if (projectRoot && !moveToken) {
			next.canMove = false;
			next.canSchedule = false;
		}
		if (
			!opener &&
			snapshot &&
			JSON.stringify(next) === JSON.stringify(snapshot)
		) {
			setStatus(connection, "");
			return true;
		}
		commandTrigger.disabled = false;
		snapshot = next;
		if (projectRoot && !moveToken) syncForm.reset();
		else syncForm.update(next.sync, next.syncUnavailable);
		element("new-task").hidden = !next.canEditTasks;
		newSprint.hidden = !next.canManageSprints || !!(projectRoot && !moveToken);
		projectHeading.textContent = next.project;
		projectHeading.title = projectRoot ?? "";
		workspace.hidden = false;
		workload.update(next);
		commands.update();
		setStatus(connection, "");
		const current = next.items.find((entry) => entry.id === selected);
		if (current) await loadDetail(current);
		else if (selected) closeDrawer();
		else if (opener) await openLinkedTask();
		return true;
	} catch {
		if (disposed || version !== refreshVersion) return;
		setStatus(
			connection,
			snapshot
				? "Refresh failed. The previous data is still visible."
				: "Umpire could not read this project. Use Refresh to retry.",
			true,
		);
	} finally {
		if (!disposed && version === refreshVersion)
			root.setAttribute("aria-busy", "false");
	}
}
function finishRefresh() {
	setPickerBusy(false);
	refreshing = false;
	refresh.removeAttribute("aria-disabled");
	refresh.removeAttribute("aria-busy");
	root.setAttribute("aria-busy", "false");
}
async function readWorkload(background = false) {
	if (disposed || !connected) return false;
	const version = ++refreshVersion;
	refreshing = true;
	refresh.setAttribute("aria-disabled", "true");
	root.setAttribute("aria-busy", "true");
	if (!background) refresh.setAttribute("aria-busy", "true");
	try {
		const result = await app.callServerTool({
			arguments: readArguments(),
			name: "umpire_dashboard_refresh",
		});
		return await receive(result, version, false, projectRoot, background);
	} catch {
		await receive({ isError: true }, version);
	} finally {
		if (version === refreshVersion && !disposed) finishRefresh();
	}
}
refresh.addEventListener("click", () => {
	if (refreshing || moving) return;
	if (standalone && !snapshot && connection.dataset.error === "true")
		location.reload();
	else void readWorkload();
});
function setProject(next: string | undefined) {
	if (next === projectRoot) return;
	projectRoot = next;
	clearNotifications();
	detailHeading.textContent = "";
	detailContent.replaceChildren();
	element<HTMLDialogElement>("task-editor").close();
	document.querySelector<HTMLDialogElement>("#share-review")?.close();
	reviewEnabled = false;
	document.querySelector<HTMLDialogElement>("#verification-library")?.close();
	libraryTrigger.hidden = true;
	syncForm.reset();
	sprintEditor.close();
	saveSprint.disabled = cancelSprint.disabled = false;
	refreshVersion++;
	scopeVersion++;
	moving = detailContent.inert = false;
	moveToken = undefined;
	commands.close();
	closeDrawer(false);
	commandTrigger.disabled = true;
	snapshot = undefined;
	workspace.hidden = true;
	workload.reset();
	finishRefresh();
}
function showConnectedProjects(projects: ProjectPicker["projects"] = []) {
	connectedProjects.replaceChildren(
		new Option("Select a connected project", ""),
		...projects.map(({ name, root }) => new Option(`${name} · ${root}`, root)),
	);
	element("connected-projects-label").hidden = projects.length === 0;
	connectedProjects.hidden = projects.length === 0;
}
function offerWorkspace() {
	settings.hidePopover();
	changeProject.hidden = true;
	const prompt = "$umpire dashboard";
	const fallback = () => {
		setStatus(connection, "To open this workspace, send ");
		connection.append(node("code", prompt), " in its project chat.");
	};
	if (!app.getHostCapabilities()?.message?.text) {
		fallback();
		return;
	}
	setStatus(connection, "No saved project is available.");
	const ask = node(
		"button",
		"Ask chat to open this workspace",
		"primary-action",
	);
	connection.append(ask);
	ask.addEventListener("click", async () => {
		ask.disabled = true;
		const version = refreshVersion;
		const result = await app
			.sendMessage({
				content: [{ text: prompt, type: "text" }],
				role: "user",
			})
			.catch(() => undefined);
		if (disposed || version !== refreshVersion || !ask.isConnected) return;
		if (!result || result.isError) fallback();
		else setStatus(connection, "Continue in chat to open this workspace.");
	});
}
function chooseProject(projects?: ProjectPicker["projects"]) {
	if (!standalone) {
		refresh.hidden = true;
		root.setAttribute("aria-busy", "false");
		if (!projects?.length) return offerWorkspace();
		setHeaderProjects(projects, "");
		setStatus(connection, "Select a project to view its board.");
		settings.showPopover();
		changeProject.focus();
		return;
	}
	cancelProject.hidden = !snapshot;
	projectFolder.value = projectRoot ?? "";
	showConnectedProjects(projects);
	refresh.hidden = true;
	changeProject.hidden = true;
	projectPicker.hidden = false;
	root.setAttribute("aria-busy", "false");
	setStatus(connection, "");
	(connectedProjects.hidden ? projectFolder : connectedProjects).focus();
}
function setPickerBusy(busy: boolean) {
	projectFolder.readOnly = busy;
	connectedProjects.disabled = busy;
	projectSubmit.disabled = busy;
	changeProject.disabled = busy;
	workspace.inert = busy;
	notifications.disabled = busy;
	element<HTMLButtonElement>("new-task").disabled = busy;
	commandTrigger.disabled = busy || !snapshot;
}
function closePicker() {
	projectPicker.hidden = true;
	refresh.hidden = false;
	closeSettings();
}

function setHeaderProjects(
	projects: NonNullable<ProjectPicker["projects"]>,
	selected: string,
) {
	replaceOptions(
		changeProject,
		[
			...(!selected ? [new Option("Select project", "")] : []),
			...projects.map(({ name, root }) => {
				const duplicate = projects.some(
					(project) => project.name === name && project.root !== root,
				);
				return new Option(duplicate ? `${name} · ${root}` : name, root);
			}),
		],
		selected,
	);
	changeProject.hidden = false;
}
cancelProject.addEventListener("click", () => {
	refreshVersion++;
	finishRefresh();
	setStatus(connection, "");
	closePicker();
});
async function showProjectSelect() {
	if (!projectRoot || !snapshot) return;
	const active = { name: snapshot.project, root: projectRoot };
	const scope = scopeVersion;
	changeProject.hidden = false;
	if (![...changeProject.options].some(({ value }) => value === active.root))
		changeProject.add(new Option(active.name, active.root));
	changeProject.value = active.root;
	const result = await app
		.callServerTool({ arguments: {}, name: "umpire_open_dashboard" })
		.catch(() => undefined);
	if (disposed || scope !== scopeVersion || result?.isError) return;
	const picker = dashboardProjectPicker.safeParse(result?.structuredContent);
	if (!picker.success) return;
	const available = picker.data.projects ?? [];
	const projects = available.some(({ root }) => root === active.root)
		? available
		: [...available, active];
	setHeaderProjects(projects, active.root);
}
connectedProjects.addEventListener("change", () => {
	if (connectedProjects.value) projectFolder.value = connectedProjects.value;
});
projectFolder.addEventListener("input", () => {
	connectedProjects.value = "";
});
submitOnEnter(projectFolder, projectSubmit);
async function openProject(candidate: string) {
	if (!connected || refreshing || moving) return;
	const version = ++refreshVersion;
	refreshing = true;
	setPickerBusy(true);
	root.setAttribute("aria-busy", "true");
	setStatus(connection, "Opening project…");
	try {
		const result = await app.callServerTool({
			arguments: { projectRoot: candidate },
			name: "umpire_show_dashboard",
		});
		if (await receive(result, version, true, candidate)) {
			void showProjectSelect();
			closePicker();
			return;
		}
	} catch {
		// Keep the current project available after an unsuccessful switch.
	} finally {
		if (!disposed && version === refreshVersion) finishRefresh();
	}
	if (!disposed && version === refreshVersion) {
		setStatus(
			connection,
			"Could not open that project. Check the selection and try again.",
			true,
		);
		if (projectPicker.hidden)
			(settings.matches(":popover-open")
				? changeProject
				: settingsTrigger
			).focus();
	}
}
async function openInitialProject() {
	if (!connected || !initialProject) return;
	const candidate = initialProject;
	initialProject = undefined;
	await openProject(candidate);
}
projectSubmit.addEventListener("click", () => {
	if (projectFolder.reportValidity()) void openProject(projectFolder.value);
});
changeProject.addEventListener("change", () => {
	const candidate = changeProject.value;
	changeProject.value = projectRoot ?? "";
	if (candidate && candidate !== projectRoot) void openProject(candidate);
});
function renderCardContent(
	entry: InlineItem,
	content: HTMLElement,
	authorMeta: unknown,
	blockerTitles: string[],
) {
	if (!("githubPullRequest" in entry))
		return renderDetail(entry, content, blockerTitles);
	const gitAuthor = dashboardGitAuthor.safeParse(authorMeta);
	const author = [entry.author, gitAuthor.data?.name, gitAuthor.data?.email]
		.filter(Boolean)
		.join(" · ");
	const repo = entry.githubPullRequest.repo;
	const branches = document.createDocumentFragment();
	branches.append(
		branchLink(entry.head, entry.headRepository),
		" → ",
		branchLink(entry.base, repo),
	);
	content.replaceChildren(
		metadataList([
			["Author", author],
			["Branches", branches],
		]),
	);
	if (entry.body) content.append(description(entry, repo));
}
let cardInput: Record<string, unknown> | undefined;
let cardTool: string | undefined;
let allMerged = false;
let panels: ReturnType<typeof createCardPanel>[] = [];
const stale = element("inline-stale");
let cardRefreshing: number | undefined;
let cardVisible = false;
let nextCardRefresh = 0;
const cardVisibility = new IntersectionObserver(([entry]) => {
	cardVisible = entry?.isIntersecting === true;
});
cardVisibility.observe(inlineItem);
app.addEventListener("toolinput", ({ arguments: args }) => {
	refreshVersion++;
	setStatus(inlineReply, "");
	if (connection.childElementCount) setStatus(connection, "");
	initialProject = undefined;
	cardInput = args;
	cardTool = undefined;
	allMerged = false;
	panels = [];
	stale.hidden = true;
	inlineItem.replaceChildren();
	inlineItem.hidden = true;
	setProject(
		typeof args?.projectRoot === "string" ? args.projectRoot : undefined,
	);
	if (workItem) {
		settings.hidePopover();
		root.classList.add("inline-view");
		root.setAttribute("aria-busy", "true");
		workspace.hidden = true;
		setStatus(connection, "");
	}
});
async function receiveTool(result: {
	content?: unknown;
	structuredContent?: unknown;
	isError?: boolean;
	_meta?: Record<string, unknown>;
}) {
	const version = ++refreshVersion;
	stale.hidden = true;
	finishRefresh();
	const picker = dashboardProjectPicker.safeParse(result.structuredContent);
	if (!result.isError && picker.success) {
		root.classList.remove("inline-view");
		inlineItem.hidden = true;
		chooseProject(picker.data.projects);
		if (
			!standalone &&
			picker.data.projects?.some(
				({ root }) => root === picker.data.initialProject,
			)
		)
			initialProject = picker.data.initialProject;
		await openInitialProject();
		return;
	}
	projectPicker.hidden = true;
	changeProject.hidden = true;
	refresh.hidden = false;
	if (workItem) settings.hidePopover();
	const widget = readWidget(
		result,
		workloadCard.safeParse(result.structuredContent).success
			? "WorkloadSummary"
			: undefined,
	);
	if (widget === null) {
		inlineItem.replaceChildren();
		setStatus(connection, "Invalid widget. Reopen it in Umpire.", true);
		return;
	}
	const requests = actionCard.safeParse(result.structuredContent);
	if (!result.isError && (requests.success || widget === "WorkloadSummary")) {
		cardTool = undefined;
		root.classList.add("inline-view");
		workspace.hidden = true;
		inlineItem.hidden = false;
		setStatus(connection, "");
		try {
			if (requests.success) {
				const list = requests.data.data;
				const one = list.actions[0] ?? list.recent[0];
				const single = widget
					? widget !== "ActionList"
					: !!(
							cardInput?.widget &&
							"component" in Object(cardInput.widget) &&
							(cardInput.widget as { component: string }).component !==
								"ActionList"
						);
				if (single && (!one || (widget && widget !== one.request.component)))
					throw new Error();
				showActions(inlineItem, list, result._meta, single);
				const path = result._meta?.cardProjectRoot;
				if (typeof path === "string") {
					cardTool = single ? "umpire_show_widget" : "umpire_pending_actions";
					cardInput = single
						? {
								projectRoot: path,
								widget: {
									component: one.request.component,
									data: { requestId: one.id },
								},
							}
						: { projectRoot: path };
					nextCardRefresh = list.actions.length ? 0 : Date.now() + 15000;
				}
			} else
				inlineItem.replaceChildren(compactWorkload(result.structuredContent));
		} catch {
			setStatus(
				connection,
				"Could not display this widget. Reopen it in Umpire.",
				true,
			);
		}
		return;
	}
	const item = inlineCardSchema.safeParse(result.structuredContent);
	if (!result.isError && item.success) {
		const data = item.data.data;
		const entries = "items" in data ? data.items : [data];
		if (
			widget &&
			entries.some(
				(e) =>
					widget !==
					(e.kind === "pull_request" ? "PullRequestCard" : "TaskCard"),
			)
		) {
			setStatus(connection, "Unexpected widget type.", true);
			return;
		}
		const refs = entries.map((entry) =>
			"githubPullRequest" in entry
				? { githubPullRequest: entry.githubPullRequest }
				: entry.githubIssue
					? { githubIssue: entry.githubIssue }
					: { id: entry.id },
		);
		if (typeof result._meta?.cardProjectRoot === "string") {
			const original =
				cardInput &&
				(cardInput.id ||
					cardInput.githubIssue ||
					cardInput.githubPullRequest ||
					cardInput.items);
			cardInput = {
				...(original
					? cardInput
					: entries.length === 1
						? refs[0]
						: { items: refs }),
				projectRoot: result._meta.cardProjectRoot,
			};
		}
		cardTool = entries.every((entry) => entry.kind === "pull_request")
			? "umpire_show_pull_request"
			: "umpire_show_task";
		allMerged = entries.every((entry) => cardState(entry) === "merged");
		const slow =
			cardInput?.githubIssue ||
			cardInput?.githubPullRequest ||
			refs.some((ref) => "githubIssue" in ref || "githubPullRequest" in ref) ||
			entries.every((entry) => ["closed", "merged"].includes(cardState(entry)));
		nextCardRefresh = Date.now() + (slow ? 60_000 : 15_000);
		root.classList.add("inline-view");
		workspace.hidden = true;
		const metadata = Array.isArray(result._meta?.items)
			? result._meta.items
			: [result._meta];
		const focused = document.activeElement;
		const activePanel = panels.find(({ panel }) => panel.contains(focused));
		const focusedLink =
			focused instanceof HTMLAnchorElement ? focused : undefined;
		const matchingLinks = () =>
			Array.from(activePanel?.panel.querySelectorAll("a") ?? []).filter(
				(link) => link.href === focusedLink?.href && !link.closest("[hidden]"),
			);
		const occurrence = focusedLink ? matchingLinks().indexOf(focusedLink) : -1;
		const previous = [...panels];
		panels = entries.map((entry, index) => {
			const action = cardAction(entry);
			const localId = "id" in entry ? entry.id : undefined;
			let match = localId
				? previous.findIndex((card) => card.localId === localId)
				: -1;
			if (match < 0 && action)
				match = previous.findIndex((card) => card.url === action.url);
			const card =
				match < 0
					? createCardPanel(externalLink)
					: previous.splice(match, 1)[0];
			if (!card) throw new Error("Missing inline card panel.");
			card.localId = localId;
			card.url = action?.url;
			const titles =
				z
					.array(z.string().max(256))
					.max(32)
					.safeParse(metadata[index]?.blockerTitles).data ?? [];
			renderCardContent(
				entry,
				card.content,
				metadata[index]?.gitAuthor,
				titles,
			);
			card.update(entry, index, entries.length > 1, action, titles);
			return card;
		});
		if (
			panels.some(({ panel }, index) => inlineItem.children[index] !== panel) ||
			inlineItem.childElementCount !== panels.length
		)
			inlineItem.replaceChildren(...panels.map(({ panel }) => panel));
		if (activePanel && panels.includes(activePanel)) {
			const link = matchingLinks()[occurrence];
			const fallback = activePanel.button.hidden
				? activePanel.panel.querySelector("a")
				: activePanel.button;
			(link ?? fallback)?.focus({ preventScroll: true });
		}
		const held = entries.some((entry) => entry.reviewRequired);
		const offline = metadata.some((meta) => meta?.offline === true);
		setStatus(
			connection,
			held
				? "Provider text is held for human review."
				: offline
					? "GitHub unavailable. Showing the local record."
					: "",
		);
		inlineItem.hidden = false;
		return;
	}
	cardTool = undefined;
	if (workItem) {
		inlineItem.hidden = true;
		root.classList.add("inline-view");
		setStatus(
			connection,
			"Could not display this widget. Reopen it in Umpire.",
			true,
		);
		return;
	}
	root.classList.remove("inline-view");
	inlineItem.hidden = true;
	root.setAttribute("aria-busy", "true");
	const opened = await receive(result, version, true);
	if (disposed || version !== refreshVersion) return;
	if (opened) void showProjectSelect();
	if (checkedInitialDisplayMode || !projectRoot || !opened) return;
	checkedInitialDisplayMode = true;
	const context = app.getHostContext();
	if (
		context?.displayMode === "inline" &&
		context.availableDisplayModes?.includes("fullscreen")
	) {
		void app.requestDisplayMode({ mode: "fullscreen" }).catch(() => {});
	}
}
app.addEventListener("toolresult", receiveTool);
async function refreshVisible(recheckActions = false) {
	if (
		disposed ||
		!connected ||
		document.hidden ||
		refreshing ||
		moving ||
		cardRefreshing === refreshVersion ||
		(!recheckActions &&
			document.querySelector('.user-action[aria-busy="true"]')) ||
		!app.getHostCapabilities()?.serverTools
	)
		return;
	if (inlineItem.hidden) {
		if (
			snapshot &&
			!detail.open &&
			!sprintEditor.open &&
			!element<HTMLDialogElement>("commands").open &&
			projectPicker.hidden
		)
			await readWorkload(true);
		return;
	}
	if (
		!cardTool ||
		!cardInput ||
		typeof cardInput.projectRoot !== "string" ||
		!cardVisible ||
		(!recheckActions && Date.now() < nextCardRefresh) ||
		allMerged
	)
		return;
	const version = refreshVersion;
	cardRefreshing = version;
	nextCardRefresh = Date.now() + 60_000;
	try {
		const result = await app.callServerTool({
			arguments: cardInput,
			name: cardTool,
		});
		if (disposed || version !== refreshVersion) return;
		if (
			!result.isError &&
			(inlineCardSchema.safeParse(result.structuredContent).success ||
				actionCard.safeParse(result.structuredContent).success)
		)
			await receiveTool(result);
		else stale.hidden = false;
	} catch {
		if (!disposed && version === refreshVersion) stale.hidden = false;
	} finally {
		if (cardRefreshing === version) cardRefreshing = undefined;
	}
}
const liveTimer = setInterval(() => void refreshVisible(), 15000);
document.addEventListener("visibilitychange", () => {
	if (inlineItem.querySelector(".user-action")) nextCardRefresh = 0;
	void refreshVisible();
});
window.addEventListener("focus", () => {
	if (!inlineItem.querySelector(".user-action")) return;
	nextCardRefresh = 0;
	void refreshVisible();
});
app.addEventListener("toolcancelled", () => {
	refreshVersion++;
	initialProject = undefined;
	finishRefresh();
	setStatus(connection, "The requested update was cancelled.", true);
});
window.addEventListener("pagehide", (event) => {
	if (localDashboard && event.persisted) return;
	disposed = true;
	clearInterval(liveTimer);
	cardVisibility.disconnect();
	void app.close().catch(() => {});
});

export async function connectDashboard(
	transport?: Parameters<App["connect"]>[0],
) {
	if (!transport && window.parent === window) {
		root.setAttribute("aria-busy", "false");
		setStatus(
			connection,
			workItem
				? "Open this widget in Umpire."
				: "Open the Umpire dashboard in a compatible MCP Apps host.",
			true,
		);
		return;
	}
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			app.connect(transport),
			new Promise<never>((_, reject) => {
				timer = setTimeout(
					() => reject(new Error("Host connection timeout")),
					10_000,
				);
			}),
		]);
		if (disposed) return;
		connected = true;
		theme();
		refresh.disabled = false;
		await openInitialProject();
		if (!standalone && !workItem && !snapshot && !refreshVersion) {
			root.setAttribute("aria-busy", "false");
			setStatus(connection, "Waiting for the selected project.");
		}
	} catch {
		root.setAttribute("aria-busy", "false");
		setStatus(
			connection,
			workItem
				? "Could not connect. Reopen this widget in Umpire."
				: "The dashboard could not connect. Open it again from Umpire.",
			true,
		);
		await app.close().catch(() => {});
	} finally {
		clearTimeout(timer);
	}
}
if (!standalone) void connectDashboard();
