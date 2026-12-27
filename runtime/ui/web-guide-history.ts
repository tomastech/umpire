import { checkpoints, type WebGuide } from "@umpire/contracts/web-guide";
import type { Clip, History, Mark } from "@umpire/contracts/web-guide-history";
import { interactions } from "./web-guide-interactions.ts";
import { clock, mediaButton, updatePosition } from "./web-guide-replay.ts";
import { editTest } from "./web-guide-test.ts";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const titles = {
	confirm: "Confirmed",
	flag: "Finding",
	gap: "Gap",
	mismatch: "Mismatch",
	pause: "Paused",
	pending: "Skipped",
	ready: "Result",
	reject: "Rejected",
	restart: "Restart",
	retry: "Retry",
	start: "Started",
};
export function quietPeriods(c: Clip) {
	const times = [
		0,
		...c.marks.map((m) => m.time),
		...c.interactions.filter((a) => a.kind !== "hover").map((a) => a.time),
		...(c.events ?? [])
			.filter((e) => e.data.source !== 1)
			.map((e) => e.timestamp),
		c.duration,
	].sort((a, b) => a - b);
	return times.flatMap((time, i) =>
		i && time - times[i - 1] > 8000
			? [{ end: time - 1200, start: times[i - 1] + 1200 }]
			: [],
	);
}
export function archive(
	guide: WebGuide,
	send: <T>(input: unknown) => Promise<T>,
	retain = false,
) {
	const modal = el<HTMLDialogElement>("archive");
	const stage = el("film-stage");
	const status = el("history-status");
	const play = button("play-clip");
	const scrub = el<HTMLInputElement>("scrub");
	const elapsed = el("elapsed");
	const chapters = el("chapters");
	const remove = button("delete-clip");
	const save = button("retain-clip");
	const pin = el("pin-box");
	let player: ReturnType<typeof interactions>;
	let serial = 0;
	let frame = 0;
	let time = 0;
	let duration = 0;
	let steps: { at: number; row: HTMLButtonElement }[] = [];
	let current: HTMLButtonElement | undefined;
	function select(row?: HTMLButtonElement) {
		if (current === row) return;
		current?.removeAttribute("aria-current");
		current = row;
		current?.setAttribute("aria-current", "true");
		const item = current?.parentElement;
		if (item) {
			const box = item.getBoundingClientRect(),
				view = chapters.getBoundingClientRect();
			if (box.top < view.top || box.bottom > view.bottom)
				chapters.scrollTop += box.top - view.top - 12;
		}
	}
	let intervals: ReturnType<typeof quietPeriods> = [];
	function pause() {
		cancelAnimationFrame(frame);
		frame = 0;
		mediaButton(play, "Play");
	}
	function clear() {
		serial++;
		steps = [];
		select();
		pause();
		player?.destroy();
		player = undefined;
		el("film-scene").replaceChildren();
		pin.hidden = true;
	}
	function draw(start = false, focus?: HTMLButtonElement) {
		updatePosition(scrub, elapsed, time, duration, false);
		if (steps.length) select(focus ?? steps.findLast((s) => s.at <= time)?.row);
		if (start || !frame)
			try {
				player?.render(time, !!frame);
			} catch {
				clear();
				el("film").hidden = true;
				status.textContent =
					"Playback unavailable. Saved observations are still available.";
			}
	}
	play.onclick = () => {
		if (frame) {
			pause();
			draw();
			return;
		}
		if (time >= duration) time = 0;
		pin.hidden = true;
		let last = performance.now();
		function tick(now: number) {
			time = Math.min(duration, time + now - last);
			last = now;
			const skip =
				el<HTMLInputElement>("compress").checked &&
				intervals.find((q) => q.start <= time && time < q.end);
			if (skip) time = skip.end;
			if (time >= duration) pause();
			else frame = requestAnimationFrame(tick);
			draw(!!skip);
		}
		frame = requestAnimationFrame(tick);
		mediaButton(play, "Pause");
		draw(true);
	};
	scrub.oninput = () => {
		pause();
		pin.hidden = true;
		time = Number(scrub.value);
		draw();
	};
	function seek(
		viewport: Clip["viewport"],
		at: number,
		focus: HTMLButtonElement,
		mark?: Mark,
	) {
		pause();
		time = at;
		pin.hidden = !mark?.pin;
		if (mark?.pin) {
			const { x, y, width, height } = mark.pin.rect;
			Object.assign(pin.style, {
				height: `${(height / viewport.height) * 100}%`,
				left: `${(x / viewport.width) * 100}%`,
				top: `${(y / viewport.height) * 100}%`,
				width: `${(width / viewport.width) * 100}%`,
			});
		}
		draw(false, focus);
	}
	modal.onclose = clear;
	button("close-history").onclick = () => modal.close();
	button("back-reviews").onclick = () => {
		modal.close();
		button("people").click();
	};
	async function open(
		reviewer?: string,
		saved?: Clip,
		savedGuide?: WebGuide,
		finding?: string,
	) {
		const checks = checkpoints(savedGuide ?? guide);
		clear();
		const id = serial;
		const readOnly = !!reviewer || !!saved;
		status.textContent = "Loading…";
		chapters.replaceChildren();
		el("archive-body").hidden =
			remove.hidden =
			save.hidden =
			el("film").hidden =
				true;
		button("back-reviews").hidden = !reviewer;
		el("archive-title").textContent = saved
			? "Saved review"
			: reviewer
				? "Shared reviewer replay"
				: "Your review history";
		if (!modal.open) modal.showModal();
		try {
			const data = saved
				? undefined
				: await send<History>({ action: "history", reviewer });
			const clips = saved
				? [{ ...saved, recorded: !!saved.events?.length }]
				: (data?.clips ?? []);
			if (id !== serial) return;
			if (!clips.length) {
				status.textContent = reviewer
					? "No shared clips available."
					: "Choose Record in Live preview or flag a finding to start your history.";
				return;
			}
			el("archive-body").hidden = false;
			const retained = new Set<string>();
			async function show(
				c: (typeof clips)[number],
				timeline: typeof steps,
				focus: HTMLButtonElement,
				at: number,
				mark?: Mark,
			) {
				if (timeline === steps && player) {
					delete remove.dataset.confirm;
					remove.textContent = "Delete clip";
					seek(c.viewport, at, focus, mark);
					return;
				}
				clear();
				const seq = serial;
				select(focus);
				remove.hidden = readOnly;
				save.hidden = readOnly || !retain || !c.complete;
				save.disabled = retained.has(c.id);
				save.textContent = save.disabled ? "Pinned to task" : "Pin to task";
				save.onclick = async () => {
					if (readOnly || !retain || !c.complete) return;
					save.disabled = true;
					try {
						const result = await send<{ saved: boolean }>({
							action: "retain-clip",
							clip: c.id,
						});
						if (!result.saved) throw new Error();
						retained.add(c.id);
						if (seq === serial) {
							save.textContent = "Pinned to task";
							status.textContent = "";
						}
					} catch {
						if (seq !== serial) return;
						save.disabled = false;
						status.textContent = "Could not pin this review. Try again.";
					}
				};
				remove.textContent = c.recorded ? "Delete clip" : "Delete finding";
				remove.onclick = async () => {
					if (readOnly) return;
					if (remove.dataset.confirm !== c.id) {
						remove.dataset.confirm = c.id;
						remove.textContent = "Confirm deletion";
						return;
					}
					try {
						await send({ action: "discard", id: c.id });
						await open();
					} catch {
						status.textContent =
							"Unable to delete. Reopen History to try again.";
					}
				};
				delete remove.dataset.confirm;
				status.textContent = c.complete
					? ""
					: "Interrupted recording. The last events may be missing.";
				el("film").hidden = !c.recorded;
				if (!c.recorded) {
					status.textContent ||= "No page recording was saved.";
					return;
				}
				try {
					play.disabled = scrub.disabled = true;
					const recording =
						saved ??
						(await send<Clip>({
							action: "clip",
							id: c.id,
							reviewer,
						}));
					if (seq !== serial) return;
					const { width, height } = c.viewport;
					stage.style.aspectRatio = `${width}/${height}`;
					stage.style.maxWidth = `${(62 * width) / height}dvh`;
					player = interactions(el("film-scene"), {
						rrweb: recording.events,
						viewport: c.viewport,
					});
					if (!player) throw new Error();
					intervals = quietPeriods(recording);
					el("idle").textContent = intervals.length
						? `${intervals
								.map(
									(q) =>
										`${clock(q.start, false)}–${clock(q.end, false)} quiet`,
								)
								.join(" · ")}. Uncheck to watch in real time.`
						: "";
					duration = c.duration;
					scrub.max = String(duration);
					play.disabled = scrub.disabled = duration === 0;
					steps = timeline;
					seek(c.viewport, at, focus, mark);
				} catch {
					if (seq === serial) {
						el("film").hidden = true;
						status.textContent =
							"Clip unavailable. You can still inspect its saved findings.";
					}
				}
			}
			let initial: (() => Promise<void>) | undefined;
			for (const c of clips.slice().reverse()) {
				const group = document.createElement("section");
				const heading = document.createElement("h3");
				heading.textContent =
					"created" in c
						? new Date(c.created).toLocaleString(undefined, {
								dateStyle: "medium",
								timeStyle: "medium",
							})
						: c.recorded
							? "Recording"
							: "Findings";
				if (!c.complete) heading.append(" · Interrupted");
				const list = document.createElement("ol");
				group.append(heading, list);
				const timeline: typeof steps = [];
				function step(at: number, title: string, mark?: Mark) {
					const item = document.createElement("li");
					const stamp = document.createElement("time");
					stamp.textContent = clock(at, false);
					stamp.dateTime = `PT${at / 1000}S`;
					stamp.title = clock(at);
					stamp.id = `time-${c.id}-${timeline.length}`;
					const row = document.createElement("button");
					row.setAttribute("aria-describedby", stamp.id);
					row.dataset.kind = mark?.kind ?? (timeline.length ? "end" : "start");
					const label = document.createElement("strong");
					label.textContent = title;
					row.append(label);
					if (mark) {
						const check = checks.find(
							(p) => p.observation.id === mark.observationId,
						);
						row.append(
							(mark.pin ? `${mark.pin.label} · ` : "") +
								(mark.note ??
									check?.observation.question ??
									mark.observationId),
						);
					}
					const activate = () => show(c, timeline, row, at, mark);
					if (!initial || (finding && mark?.id === finding)) initial = activate;
					row.onclick = () => void activate();
					timeline.push({ at, row });
					item.append(stamp, row);
					list.append(item);
					return item;
				}
				if (c.recorded) step(0, "Start");
				for (const m of c.marks.slice().sort((a, b) => a.time - b.time)) {
					if (m.kind === "start" || m.kind === "pause") continue;
					const item = step(
						m.time,
						m.kind === "flag" && m.related === false
							? "Separate finding"
							: titles[m.kind],
						m,
					);
					if (m.kind === "flag" && !readOnly && c.complete && "created" in c) {
						const generate = document.createElement("button");
						let test = data?.tests.find((t) => t.mark === m.id);
						const label = () => {
							generate.textContent = test
								? `Test · ${test.result.status}`
								: "Create regression test";
						};
						label();
						generate.className = "test-link";
						generate.onclick = () => {
							pause();
							draw();
							editTest(guide, c, m, test, send, (t) => {
								test = t;
								label();
							});
						};
						item.append(generate);
					}
				}
				if (c.recorded || !timeline.length)
					step(c.duration, c.complete ? "End" : "Recording interrupted");
				chapters.append(group);
			}
			await initial?.();
		} catch {
			status.textContent =
				"Cannot load history. Check access and reopen the review.";
		}
	}
	return open;
}
