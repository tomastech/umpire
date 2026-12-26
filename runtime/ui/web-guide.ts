import {
	checkpoints,
	type GuideAttempt,
	type GuideSession,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { createReplay } from "./web-guide-replay.ts";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const select = (id: string) => el<HTMLSelectElement>(id);
const token =
	document.querySelector<HTMLMetaElement>('meta[name="umpire-review-token"]')
		?.content ?? "";
const dialog = document.querySelector("dialog") as HTMLDialogElement;
const dock = el("guide");
const preview = el<HTMLIFrameElement>("umpire-preview");
const note = el<HTMLTextAreaElement>("note");
const attempt = select("attempt");
const output = el<HTMLTextAreaElement>("output");
const set = (id: string, text: string) => {
	el(id).textContent = text;
};
async function send<T>(input: unknown): Promise<T> {
	const reply = await fetch("/review", {
		body: JSON.stringify(input),
		headers: { "content-type": "application/json", "x-umpire-review": token },
		method: "POST",
	});
	if (!reply.ok) throw new Error();
	return reply.json();
}
async function start() {
	const data = await send<{
		guide: WebGuide;
		state: GuideSession;
		recordings: GuideAttempt[];
		missing: number;
		live: boolean;
	}>({ action: "load" });
	const { guide, recordings } = data;
	const checks = checkpoints(guide);
	let state = data.state;
	const key = (name: string) => `${guide.guideId}/${name}`;
	const remembered = sessionStorage.getItem(key("current"));
	let index = Math.min(state.position, checks.length - 1);
	const resume = checks.findIndex((c) => c.observation.id === remembered);
	if (resume >= 0) index = resume;
	let live = data.live && sessionStorage.getItem(key("mode")) !== "replay";
	let ready = false;
	let busy = false;
	type Rect = Pick<DOMRect, "x" | "y" | "width" | "height">;
	let target: Rect | undefined;
	function place() {
		if (!live || !target || dock.classList.contains("paused")) return;
		const { x, y, width, height } = target;
		const box = dock.getBoundingClientRect();
		if (
			!dock.style.getPropertyValue("--room") &&
			(box.right < x - 16 ||
				box.left > x + width + 16 ||
				box.bottom < y - 16 ||
				box.top > y + height + 16)
		)
			return;
		const right = innerWidth - x - width;
		if (Math.max(x, right) >= box.width + 28) {
			dock.classList.toggle("left", x > right);
			dock.style.removeProperty("--room");
			return;
		}
		const below = innerHeight - y - height;
		dock.classList.toggle("top", y > below);
		dock.style.setProperty("--room", `${Math.max(y, below) - 28}px`);
	}
	window.addEventListener("umpire-target", (event) => {
		target = (event as CustomEvent<Rect>).detail;
		place();
	});
	new ResizeObserver(place).observe(dock);
	window.addEventListener("resize", place);
	function expand(open: boolean) {
		button("options").setAttribute("aria-expanded", String(open));
		dock.classList.toggle("expanded", open);
	}
	const selected = () => checks[index];
	const decision = (id: string) =>
		state.decisions.find((d) => d.observationId === id);
	const labels = {
		confirm: "Confirmed",
		pending: "Pending",
		reject: "Rejected",
	};
	const replay = createReplay(el("replay"), (id) => {
		const i = checks.findIndex((c) => c.observation.id === id);
		if (i >= 0 && !live && i !== index) render(i, false);
	});
	function enable() {
		button("confirm").disabled = busy || !(live ? ready : replay.ready());
		button("reject").disabled = button("pending").disabled = busy;
		button("result").disabled = button("highlight").disabled = busy;
	}
	el("replay").addEventListener("replaychange", enable);
	async function perform(task: () => Promise<void>) {
		if (busy) return;
		busy = true;
		set("error", "");
		enable();
		try {
			await task();
		} catch {
			ready = false;
			set(
				"error",
				"Could not complete the request. Recheck the preview or reload to resume saved decisions.",
			);
		} finally {
			busy = false;
			enable();
		}
	}
	const rows = checks.map(({ observation }, i) => {
		const row = document.createElement("button");
		row.append(
			`${String(i + 1).padStart(2, "0")} · `,
			document.createTextNode(observation.question),
			document.createElement("strong"),
		);
		row.onclick = () =>
			perform(async () => {
				render(i);
				if (live) await inspect(true);
				if (document.activeElement !== preview) el("prompt").focus();
			});
		el("list").append(row);
		return row;
	});
	function summary() {
		rows.forEach((row, i) => {
			const saved = decision(checks[i].observation.id);
			row.dataset.verdict = saved?.verdict ?? "pending";
			row.setAttribute("aria-current", i === index ? "step" : "false");
			const status = row.querySelector("strong");
			if (status)
				status.textContent = saved
					? labels[saved.verdict] + (saved.mode === "replay" ? " · replay" : "")
					: "Pending";
		});
		const count = state.decisions.filter(
			(d) => d.mode === "live" && d.verdict === "confirm",
		).length;
		set("progress", `${count} of ${checks.length} confirmed live`);
	}
	function render(i: number, show = true) {
		index = i;
		ready = false;
		target = undefined;
		dock.classList.toggle("dock", live);
		preview.hidden = !live;
		note.rows = live ? 1 : 3;
		const modes = el(live ? "tools" : "modes");
		if (button("watch").parentElement !== modes) modes.prepend(button("watch"));
		expand(false);
		set(
			"title",
			live ? `Check ${i + 1} of ${checks.length}` : "Guided verification",
		);
		summary();
		const { observation: o, journey, step } = selected();
		sessionStorage.setItem(key("current"), o.id);
		sessionStorage.setItem(key("mode"), live ? "live" : "replay");
		const saved = decision(o.id);
		note.value =
			sessionStorage.getItem(key(`note/${o.id}`)) ?? saved?.note ?? "";
		set(
			"previous",
			saved ? `Saved · ${labels[saved.verdict]} in ${saved.mode}` : "",
		);
		set("count", `Check ${i + 1} of ${checks.length} · ${o.id}`);
		set("prompt", o.question);
		set("cue", o.question);
		set(
			"expected",
			live
				? o.expected === undefined
					? ""
					: `Expected “${o.expected}”`
				: `${o.target.name} · ${o.check}${o.expected !== undefined ? ` “${o.expected}”` : ""}`,
		);
		set(
			"context",
			[
				guide.environment,
				guide.role,
				guide.fixture,
				live ? guide.preview.origin : step.instruction,
			].join(" · "),
		);
		set("journey", journey.test);
		set("instruction", step.instruction);
		el("key").hidden = step.action.kind !== "press";
		set("key", step.action.kind === "press" ? step.action.key : "");
		set("recovery", step.recovery);
		set("live-status", "");
		set(
			"policy",
			live
				? "Only confirm what you saw in the preview. Leave pending to undo a decision."
				: "Replay feedback cannot grant live approval. Leave pending to undo a decision.",
		);
		button("watch").setAttribute("aria-pressed", String(!live));
		button("try").setAttribute("aria-pressed", String(live));
		el("live").hidden = !live;
		el("replay").hidden = live;
		attempt.hidden = live || !recordings.length;
		if (!live && show) {
			const matching = recordings.filter((a) => a.journeyId === journey.id);
			const current =
				sessionStorage.getItem(key(`attempt/${journey.id}`)) ??
				saved?.attemptId;
			attempt.replaceChildren(
				...matching.map(
					(a) =>
						new Option(
							`Attempt ${a.retry + 1} · ${a.status} · ${a.attemptId.slice(0, 8)}`,
							a.attemptId,
						),
				),
			);
			if (current && matching.some((a) => a.attemptId === current))
				attempt.value = current;
			attempt.hidden = !matching.length;
			replay.show(
				matching.find((a) => a.attemptId === attempt.value),
				o.id,
			);
		}
		enable();
	}
	async function inspect(result: boolean, restart = false) {
		ready = false;
		dock.dataset.phase = result ? "result" : "action";
		dock.scrollTop = 0;
		el("live-status").hidden = false;
		set("live-status", "Locating the target…");
		const status = await send<{ status: string; message: string; rect?: Rect }>(
			{
				action: restart ? "restart" : "inspect",
				id: selected().observation.id,
				result,
			},
		);
		set("live-status", status.message);
		ready = result && status.status === "ready";
		dock.classList.toggle(
			"located",
			status.status === "ready" || !!status.rect,
		);
		el("live-status").hidden =
			status.status === "ready" &&
			(!result || selected().observation.check !== "hovered");
		target = status.rect;
		if (!target) dock.style.removeProperty("--room");
		place();
		if (
			!result &&
			selected().step.action.kind === "press" &&
			document.activeElement !== preview
		)
			preview.focus({ preventScroll: true });
	}
	async function pause() {
		ready = false;
		await send({ action: "hide" });
		dock.classList.add("paused");
		set("pause", "Resume guide");
		if (document.activeElement !== preview) button("pause").focus();
	}
	button("pause").onclick = () =>
		perform(async () => {
			if (!dock.classList.contains("paused")) return pause();
			dock.classList.remove("paused");
			set("pause", "Hide guide");
			if (dock.dataset.phase !== "complete")
				await inspect(dock.dataset.phase === "result");
		});
	dock.addEventListener("mousedown", (event) => {
		if (
			live &&
			document.activeElement === preview &&
			event.target instanceof HTMLButtonElement
		)
			event.preventDefault();
	});
	document.addEventListener("keydown", (event) => {
		if (
			live &&
			!dialog.open &&
			!dock.classList.contains("paused") &&
			event.key === "Escape"
		)
			void perform(pause);
	});
	button("options").onclick = () =>
		expand(!dock.classList.contains("expanded"));
	button("highlight").onclick = () => perform(() => inspect(false));
	button("result").onclick = (event) =>
		perform(async () => {
			await inspect(true);
			if (!event.detail) el("prompt").focus();
		});
	button("restart").onclick = () =>
		perform(async () => {
			render(checks.findIndex((c) => c.journey.id === selected().journey.id));
			await inspect(false, true);
		});
	button("try").disabled = !data.live;
	button("try").onclick = () =>
		perform(async () => {
			replay.stop();
			live = true;
			render(index);
			await inspect(selected().step.action.kind === "observe");
		});
	button("watch").onclick = () =>
		perform(async () => {
			if (live) await send({ action: "hide" });
			live = false;
			render(index);
		});
	attempt.onchange = () => {
		sessionStorage.setItem(
			key(`attempt/${selected().journey.id}`),
			attempt.value,
		);
		render(index);
	};
	note.oninput = () =>
		sessionStorage.setItem(
			key(`note/${selected().observation.id}`),
			note.value,
		);

	for (const verdict of ["confirm", "reject", "pending"]) {
		button(verdict).onclick = () =>
			perform(async () => {
				replay.stop();
				const { observation, step } = selected();
				note.readOnly = true;
				try {
					state = await send<GuideSession>({
						action: "decide",
						attemptId: live ? undefined : attempt.value || undefined,
						generation: state.generation,
						id: observation.id,
						mode: live ? "live" : "replay",
						note: note.value,
						verdict,
					});
					sessionStorage.removeItem(key(`note/${observation.id}`));
				} finally {
					note.readOnly = false;
				}
				if (index + 1 < checks.length) {
					render(index + 1);
					if (live)
						await inspect(
							step === selected().step ||
								selected().step.action.kind === "observe",
						);
					if (document.activeElement !== preview)
						el(
							!live || dock.dataset.phase === "result"
								? "prompt"
								: "instruction",
						).focus();
				} else {
					render(index);
					if (live) {
						await send({ action: "hide" });
						dock.dataset.phase = "complete";
						dock.style.removeProperty("--room");
						set("title", "Review saved");
						expand(true);
					}
					button("draft").focus();
				}
			});
	}
	let serial = 0;
	async function draft() {
		replay.stop();
		const seq = ++serial;
		if (!dialog.open) dialog.showModal();
		set("copied", "");
		output.value = "";
		button("copy").disabled = true;
		try {
			const text = await send<string>({
				action: "draft",
				format: select("format").value,
				generation: state.generation,
				id:
					select("scope").value === "one"
						? selected()?.observation.id
						: undefined,
				omit: el<HTMLInputElement>("omit").checked,
			});
			if (seq !== serial) return;
			output.value = text;
			button("copy").disabled = false;
		} catch {
			if (seq === serial)
				set(
					"copied",
					"Check for sensitive values or a long review. Remove notes or share one finding.",
				);
		}
	}
	button("draft").onclick = draft;
	dialog.onchange = draft;
	button("back").onclick = () => dialog.close();
	button("copy").onclick = async () => {
		try {
			await navigator.clipboard.writeText(output.value);
			set("copied", "Copied");
		} catch {
			output.select();
			set("copied", "Use your keyboard to copy the selected text.");
		}
	};
	set(
		"change",
		`${guide.repo + (guide.pullRequest ? ` · #${guide.pullRequest}` : " · Local")} · ${guide.head.slice(0, 12)}`,
	);
	el("change").title = guide.head;
	set(
		"missing",
		[
			data.missing
				? `${data.missing} unavailable, expired or mismatched recordings.`
				: "",
			data.live ? "" : "Live review needs a verified build.",
		]
			.join(" ")
			.trim(),
	);
	for (const item of guide.manual) {
		const p = document.createElement("p");
		p.textContent = `${item.criterionId} · Pending · ${item.reason}`;
		el("manual").append(p);
	}
	if (index >= 0) {
		el("workspace").hidden = false;
		render(index);
		if (live)
			await perform(() => inspect(selected().step.action.kind === "observe"));
	} else summary();
}
start().catch(() =>
	set(
		"error",
		"Unable to load the review. Reopen the private link from Umpire.",
	),
);
