import type {
	LibraryAsset,
	LibraryEntry,
	LibraryResult,
} from "@umpire/contracts/verification-library";
import type { GuideAttempt, WebGuide } from "@umpire/contracts/web-guide";
import { createReplay } from "./web-guide-replay.ts";

type Entry = LibraryEntry & {
	journeys: string[];
	screenshots: LibraryAsset[];
	runnable?: boolean;
};
type Library = {
	entries: Entry[];
	targets: { build: string; label: string }[];
};
type Outline = Pick<WebGuide, "fixture" | "role" | "environment"> & {
	journeys: {
		test: string;
		steps: { instruction: string; observations: { question: string }[] }[];
	}[];
};
type Version = ({ guide: WebGuide } | { outline: Outline }) & {
	results: LibraryResult[];
};
type Send = <T>(input: unknown) => Promise<T>;

function node<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	text = "",
	className = "",
) {
	const element = document.createElement(tag);
	element.textContent = text;
	element.className = className;
	return element;
}

function button(label: string, click: () => void, className = "") {
	const action = node("button", label, className);
	action.type = "button";
	action.onclick = click;
	return action;
}

function date(timestamp: string) {
	return new Date(timestamp).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});
}

function resultLabel(result: LibraryResult) {
	const label = node(
		"strong",
		{
			blocked: "Blocked",
			failed: "Failed",
			passed: "Passed",
		}[result.outcome],
	);
	label.dataset.outcome = result.outcome;
	return label;
}

function steps(guide: Outline) {
	const instructions = node("div", "", "library-steps");
	for (const journey of guide.journeys) {
		const list = node("ol");
		for (const step of journey.steps) {
			const item = node("li", step.instruction);
			for (const check of step.observations) {
				item.append(node("small", check.question));
			}
			list.append(item);
		}
		instructions.append(node("strong", journey.test), list);
	}
	return instructions;
}

type Failure = {
	attempt: GuideAttempt;
	cues: { id: string; label: string }[];
	build?: string;
};

function verifyButton(
	dialog: HTMLDialogElement,
	status: HTMLElement,
	open: () => Promise<string>,
) {
	const verify = button(
		"Verify fix in Live preview",
		async () => {
			verify.disabled = true;
			status.textContent = "Opening Live preview…";
			try {
				const url = await open();
				if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/[a-f0-9]{64}$/.test(url))
					throw new Error();
				if (dialog.open && verify.isConnected) location.assign(url);
			} catch {
				status.textContent =
					"Couldn’t open the fix. Check the connected build and retry.";
				verify.disabled = false;
			}
		},
		"primary-action",
	);
	return verify;
}

export function playAttempt(
	attempt: GuideAttempt,
	head: string,
	cues: Failure["cues"],
	sessions?: Parameters<typeof createReplay>[2],
	failure?: {
		result: LibraryResult;
		build?: string;
		open: () => Promise<string>;
	},
) {
	const modal = node("dialog");
	modal.id = "stored-replay";
	modal.setAttribute(
		"aria-label",
		failure ? "Failed regression" : "Saved verification",
	);
	const header = node("div", "", "row");
	const info = node("div");
	info.append(
		node("h2", attempt.test),
		node(
			"small",
			`${failure ? "Failed regression · " : ""}${head.slice(0, 10)} · ${date(failure?.result.recordedAt ?? attempt.recordedAt)}`,
		),
	);
	header.append(
		info,
		button("Close", () => modal.close()),
	);
	const question = node("p", "", "replay-cues");
	question.setAttribute("aria-live", "polite");
	const labels = new Map(
		attempt.frames.map(({ observationId: id }) => {
			const label = node("span", cues.find((c) => c.id === id)?.label);
			question.append(label);
			return [id, label] as const;
		}),
	);
	const stage = node("div");
	modal.append(header, question, stage);
	const player = createReplay(stage, select, sessions);
	function select(id: string) {
		for (const [key, label] of labels)
			label.style.visibility = key === id ? "visible" : "hidden";
	}
	if (failure) {
		modal.classList.add("failed-run");
		modal.classList.toggle("single-frame", attempt.frames.length === 1);
		const footer = node("div", "", "row");
		const status = node(
			"small",
			failure.build
				? `Fix · ${failure.build.slice(0, 10)}`
				: "Connect a matching fix build to verify this failure live.",
		);
		status.setAttribute("role", "status");
		footer.append(status);
		if (failure.build) {
			footer.append(
				verifyButton(modal, status, () => {
					player.stop();
					return failure.open();
				}),
			);
		}
		modal.append(footer);
	}
	document.body.append(modal);
	modal.onkeydown = (event) => event.stopPropagation();
	modal.onclose = () => {
		player.destroy();
		modal.remove();
	};
	modal.showModal();
	const first =
		(failure &&
			attempt.frames.find((f) => f.outcome === "fail")?.observationId) ||
		attempt.frames[0]?.observationId ||
		"";
	select(first);
	player.show(attempt, first);
}

function history(
	results: LibraryResult[],
	message: (result: LibraryResult) => HTMLElement,
) {
	const group = node("details");
	group.append(node("summary", `Run history (${results.length})`));
	for (const result of results) {
		const item = node("div", "", "library-result");
		item.append(
			resultLabel(result),
			node(
				"small",
				`${result.scope === "background" ? "Background check" : "Regression run"} · ${result.build.slice(0, 10)} · ${date(result.recordedAt)}`,
			),
			message(result),
		);
		group.append(item);
	}
	return group;
}

const imageExtensions = new Map([
	["image/png", "png"],
	["image/jpeg", "jpg"],
	["image/webp", "webp"],
]);

function download(
	asset: LibraryAsset,
	mime: string,
	bytes: Uint8Array<ArrayBuffer>,
) {
	const extension =
		imageExtensions.get(mime) ??
		(asset.kind === "regression"
			? "spec.mjs"
			: mime === "application/json"
				? "json"
				: "txt");
	const link = node("a");
	link.href = URL.createObjectURL(
		new Blob([bytes], { type: "application/octet-stream" }),
	);
	link.download = `umpire-${asset.kind}-${asset.id.slice(0, 12)}.${extension}`;
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function openLibrary(
	send: Send,
	review?: {
		current: string;
		replay(kind: "attempt" | "session", raw: unknown, guide: WebGuide): void;
	},
	share?: (
		task: string,
		guideId: string,
		trigger: HTMLButtonElement,
	) => Promise<void>,
) {
	const dialog = node("dialog");
	dialog.id = "verification-library";
	const heading = node("div", "", "row");
	const title = node("h2", "Verification library");
	title.id = "library-title";
	dialog.setAttribute("aria-labelledby", title.id);
	const close = button("Close", () => dialog.close());
	heading.append(title, close);
	const status = node("p", "Loading guides…");
	status.setAttribute("role", "status");
	dialog.append(heading, status);
	dialog.onkeydown = (event) => event.stopPropagation();
	dialog.onclose = () => dialog.remove();
	document.body.append(dialog);
	dialog.showModal();

	let library: Library;
	try {
		library = await send<Library>({ action: "library" });
	} catch {
		status.textContent =
			"Couldn’t load the local library. Check your review access and try again.";
		return;
	}
	if (!dialog.open) return;
	const { entries, targets } = library;
	if (!entries?.length) {
		status.textContent = "No guides saved for this project yet.";
		return;
	}

	function evidence(entry: Entry, guide: WebGuide) {
		const assets = node("details");
		const label = node("summary");
		assets.append(label);
		const count = () => {
			label.textContent = `Evidence (${assets.childElementCount - 1})`;
		};
		function add(asset: LibraryAsset, taskImage: boolean) {
			const item = node("div", "", "library-asset row");
			const name = node("div", asset.name);
			name.append(
				node(
					"small",
					`${taskImage ? "Task screenshot" : asset.kind} · ${date(asset.recordedAt)} · ${Math.ceil(asset.bytes / 1024)} KB`,
				),
			);
			const error = node("p");
			error.setAttribute("role", "alert");
			item.append(name);
			const key = { asset: asset.id, id: entry.guideId };
			function action(text: string, task: () => Promise<void>) {
				const control = button(text, async () => {
					control.disabled = true;
					error.textContent = "";
					try {
						await task();
					} catch {
						error.textContent =
							"Couldn’t access this item. Reopen the library to refresh.";
					} finally {
						control.disabled = false;
					}
				});
				control.setAttribute("aria-label", `${text} · ${asset.name}`);
				item.append(control);
				return control;
			}
			const read = () =>
				send<{ base64: string; mime: string }>({
					action: "asset",
					...key,
					taskImage,
				});
			async function bytes() {
				const { mime, base64 } = await read();
				const binary = atob(base64);
				const data = new Uint8Array(binary.length);
				for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
				return { data, mime };
			}
			if (asset.kind === "screenshot") {
				const image = node("img");
				image.alt = asset.name;
				image.hidden = true;
				const view = action("View", async () => {
					if (!image.src) {
						const { base64, mime } = await read();
						if (!imageExtensions.has(mime)) throw new Error();
						image.src = `data:${mime};base64,${base64}`;
					}
					if (image.hidden) await image.decode();
					image.hidden = !image.hidden;
					view.textContent = image.hidden ? "View" : "Hide";
					view.setAttribute(
						"aria-label",
						`${view.textContent} · ${asset.name}`,
					);
					view.setAttribute("aria-expanded", String(!image.hidden));
				});
				view.setAttribute("aria-expanded", "false");
				item.append(image);
			}
			const kind = asset.kind;
			if (review && (kind === "attempt" || kind === "session")) {
				action("Replay", async () => {
					const { data } = await bytes();
					if (!dialog.open || !item.isConnected) return;
					review.replay(
						kind,
						JSON.parse(new TextDecoder().decode(data)),
						guide,
					);
				});
			}
			action("Download", async () => {
				const { data, mime } = await bytes();
				if (dialog.open && item.isConnected) download(asset, mime, data);
			});
			if (asset.kind === "session" && targets.length) {
				const confirm = node("div", "", "row library-confirm");
				confirm.hidden = true;
				const remove = button(
					"Remove",
					() => {
						confirm.hidden = false;
						cancel.focus();
					},
					"secondary-action",
				);
				const cancel = button("Cancel", () => {
					confirm.hidden = true;
					remove.focus();
				});
				const erase = action("Delete session", async () => {
					await send({ action: "remove-session", ...key });
					item.remove();
					count();
					label.focus();
				});
				confirm.append(
					node("strong", "Delete the session copy pinned to this task?"),
					cancel,
					erase,
				);
				item.append(remove, confirm);
			}
			item.append(error);
			assets.append(item);
		}
		for (const asset of entry.assets) add(asset, false);
		for (const image of entry.screenshots) add(image, true);
		count();
		return assets;
	}

	const filters = node("div", "", "row library-filters");
	const search = node("input");
	search.type = "search";
	search.placeholder = "Find a guide or task";
	search.setAttribute("aria-label", search.placeholder);
	const scopes = {
		"All versions": () => true,
		Latest: (entry: Entry) => entry.latest,
		"Pre-release": (entry: Entry) => entry.latest && entry.prerelease,
	};
	let scope: keyof typeof scopes = "Latest";
	const tabs = node("div", "", "row");
	tabs.setAttribute("role", "group");
	tabs.setAttribute("aria-label", "Guide versions");
	const choices = (["Latest", "Pre-release", "All versions"] as const).map(
		(name) =>
			button(name, () => {
				scope = name;
				filter();
			}),
	);
	tabs.append(...choices);
	filters.append(tabs, search);
	const list = node("div", "", "library-list");
	const empty = node("p", "No matching guides.");
	const target = node("select");
	target.setAttribute("aria-label", "Target build");
	for (const { build, label } of targets) {
		target.add(new Option(`${label} · ${build.slice(0, 10)}`, build));
	}
	target.hidden = !targets.length;
	const footer = node("div", "", "row library-footer");
	const field = node("label", "Run against ");
	field.append(target);
	field.hidden = !targets.length;
	const hint = node("small");
	const runAll = button("", () => void run(runnable()), "primary-action");
	runAll.hidden = !targets.length;
	let stopping = false;
	const stop = button("Stop after guide", () => {
		stopping = true;
		stop.disabled = true;
	});
	stop.hidden = true;
	footer.append(status, field, stop, runAll, hint);
	dialog.append(filters, list, footer);

	function row(entry: Entry) {
		const item = node("article", "", "library-entry");
		const details = node("details");
		const summary = node("summary");
		const task = entry.title || entry.fixture;
		const title = entry.journeys[0] || task;
		const more = entry.journeys.length - 1;
		const key = `U-${entry.task.slice(0, 8).toUpperCase()}`;
		const meta = [
			key,
			entry.head.slice(0, 10),
			date(entry.recordedAt),
			...(entry.latest ? [] : ["Historical"]),
			...(entry.prerelease ? ["Pre-release"] : []),
			...(entry.guideId === review?.current ? ["Current guide"] : []),
		];
		summary.append(node("strong", title + (more > 0 ? ` + ${more} more` : "")));
		if (task !== title) summary.append(node("span", task));
		summary.append(node("small", meta.join(" · ")));
		const detail = node("div", "", "library-detail");
		const result = node("div", "Not run", "library-latest");
		const message = node("p", "", "row");
		function summaryMessage(value: LibraryResult) {
			const text = node("p", value.message, "row");
			const key = { id: entry.guideId, run: value.id };
			const open = async () =>
				(await send<{ url: string }>({ action: "verify-fix", ...key })).url;
			if (value.replay) {
				const error = node("span");
				error.setAttribute("role", "alert");
				const show = button("Replay failure", async () => {
					show.disabled = true;
					error.textContent = "";
					try {
						const { attempt, cues, build } = await send<Failure>({
							action: "failure",
							...key,
						});
						if (!dialog.open || !show.isConnected) return;
						playAttempt(attempt, value.build, cues, undefined, {
							build,
							open,
							result: value,
						});
					} catch {
						error.textContent =
							"Couldn’t read this run’s replay. Run the guide again to capture a new one.";
					} finally {
						show.disabled = false;
					}
				});
				text.prepend(show);
				text.append(error);
			} else if (value.fixBuild) {
				const status = node("small", `Fix · ${value.fixBuild.slice(0, 10)}`);
				status.setAttribute("role", "status");
				text.prepend(verifyButton(dialog, status, open));
				text.append(status);
			} else if (value.scope === "suite" && value.outcome === "failed") {
				text.append(node("small", "No replay was captured for this run."));
			}
			return text;
		}
		const single = button("Run", () => void run([view]));
		single.hidden = !targets.length || entry.runnable === false;
		single.setAttribute(
			"aria-label",
			`Run ${title} · ${key} · ${entry.head.slice(0, 10)}`,
		);
		const actions = node("div", "", "row library-actions");
		actions.append(result, single);
		details.append(summary, detail);
		item.append(details, actions, message);
		list.append(item);
		let saved: LibraryResult[] | undefined;
		let loading = false;
		const log = node("div");
		function update(value: LibraryResult) {
			entry.result = value;
			const build = targets.find((plan) => plan.build === value.build);
			result.replaceChildren(
				resultLabel(value),
				build ? ` · ${build.label}` : "",
				node(
					"small",
					`${value.scope === "suite" ? "Regression" : "Background"} · ${value.build.slice(0, 10)}`,
				),
				node("small", date(value.recordedAt)),
			);
			result.title = `${date(value.recordedAt)} · ${value.message}`;
			message.replaceChildren(
				...(value.outcome === "passed" ? [] : summaryMessage(value).childNodes),
			);
			if (saved) {
				saved.unshift(value);
				const group = history(saved, summaryMessage);
				group.open = !!log.querySelector("details[open]");
				log.replaceChildren(group);
			}
		}
		if (entry.result) update(entry.result);
		details.ontoggle = async () => {
			if (!details.open || saved || loading) return;
			loading = true;
			detail.textContent = "Loading guide…";
			try {
				const version = await send<Version>({
					action: "version",
					id: entry.guideId,
				});
				if (!details.open) return;
				const guide = "guide" in version ? version.guide : version.outline;
				const { results } = version;
				saved = results;
				if (entry.result && !results.some((r) => r.id === entry.result?.id)) {
					saved.unshift(entry.result);
				}
				if (saved.length) log.append(history(saved, summaryMessage));
				detail.replaceChildren(
					node(
						"small",
						`${guide.fixture} · ${guide.role} · ${guide.environment}`,
					),
					steps(guide),
					log,
				);
				if ("guide" in version) detail.append(evidence(entry, version.guide));
				if (entry.latest && share) {
					const invite = button("Share review", async () => {
						if (invite.ariaDisabled === "true") return;
						invite.ariaDisabled = "true";
						try {
							await share(entry.task, entry.guideId, invite);
						} catch {
							status.textContent =
								"Couldn’t open this review. Reopen the library and select a current guide.";
						} finally {
							invite.ariaDisabled = null;
						}
					});
					invite.setAttribute("aria-haspopup", "dialog");
					detail.append(invite);
				}
			} catch {
				detail.textContent =
					"Couldn’t load the guide. Collapse and reopen to retry.";
			} finally {
				loading = false;
			}
		};
		const view = {
			entry,
			item,
			message,
			query: [
				task,
				entry.task,
				key,
				entry.fixture,
				entry.head,
				...entry.journeys,
			]
				.join(" ")
				.toLowerCase(),
			result,
			single,
			title,
			update,
		};
		return view;
	}
	const rows = entries.map(row);
	const visible = () => rows.filter(({ item }) => !item.hidden);
	const runnable = () =>
		visible().filter(({ entry }) => entry.runnable !== false);
	function filter() {
		for (const tab of choices)
			tab.setAttribute("aria-pressed", String(tab.textContent === scope));
		const term = search.value.trim().toLowerCase();
		for (const { item, entry, query } of rows) {
			item.hidden = !scopes[scope](entry) || !query.includes(term);
		}
		const selected = visible();
		const eligible = runnable();
		const count = eligible.length;
		const totals = { blocked: 0, failed: 0, "not run": 0, passed: 0 };
		for (const { entry } of selected)
			totals[entry.result?.outcome ?? "not run"]++;
		status.textContent = Object.entries(totals)
			.filter(([, count]) => count)
			.map(([label, count]) => `${count} ${label}`)
			.join(" · ");
		empty.hidden = selected.length > 0;
		runAll.textContent = `Run ${count} guide${count === 1 ? "" : "s"}`;
		runAll.disabled = !count || !target.value;
		for (const { single } of rows) single.disabled = !target.value;
		const mismatch = eligible.some(({ entry }) => entry.head !== target.value);
		hint.textContent = !target.value
			? "A verified preview build is required to run guides."
			: count !== selected.length
				? "Only connected guides can run on this preview."
				: mismatch
					? "Some guides were saved on a different build. Playwright will test the selected build."
					: scope === "Pre-release"
						? "Only the latest pre-release guides are included."
						: "Playwright runs each guide without changing review decisions.";
		list.scrollTop = 0;
	}
	search.oninput = filter;
	target.onchange = filter;
	list.append(empty);
	filter();

	async function run(selected: typeof rows) {
		const build = target.value;
		if (runAll.disabled || !build || !selected.length) return;
		const controls = [
			search,
			target,
			...choices,
			...rows.map(({ single }) => single),
			runAll,
		];
		for (const control of controls) control.disabled = true;
		stop.hidden = selected.length === 1;
		stop.disabled = false;
		const previousHint = hint.textContent;
		if (!stop.hidden)
			hint.textContent = "Closing the library skips the remaining guides.";
		stopping = false;
		let passed = 0;
		let completed = 0;
		for (const view of selected) {
			if (!dialog.open || stopping) break;
			status.textContent = `Running ${completed + 1} of ${selected.length} · ${view.title}`;
			view.result.textContent = "Running…";
			view.result.removeAttribute("title");
			view.message.textContent = "";
			try {
				const value = await send<LibraryResult>({
					action: "run-guide",
					build,
					id: view.entry.guideId,
				});
				view.update(value);
				if (value.outcome === "passed") passed++;
			} catch {
				view.result.textContent = "Unavailable";
				view.message.textContent =
					"Couldn’t confirm the run. Reopen the library to check its outcome.";
			}
			completed++;
			if (completed === selected.length - 1) stop.hidden = true;
		}
		status.textContent = `${passed} of ${completed} passed · ${build.slice(0, 10)}${completed < selected.length ? ` · ${selected.length - completed} skipped` : ""}`;
		stop.hidden = true;
		hint.textContent = previousHint;
		for (const control of controls) control.disabled = false;
	}
}
