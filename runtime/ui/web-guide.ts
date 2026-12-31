import {
	type BackgroundCheck,
	canApproveNative,
	checkpoints,
	type GuideAttempt,
	type GuideSession,
	guideAttempt,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { clip } from "@umpire/contracts/web-guide-history";
import type { InspectFrame } from "@umpire/contracts/web-guide-inspect";
import type { ReviewSummary } from "@umpire/contracts/web-guide-reviewers";
import { actionList, surface } from "@umpire/contracts/widgets";
import { captureLive } from "./web-guide-capture.ts";
import { archive } from "./web-guide-history.ts";
import { inspectFindings } from "./web-guide-inspect.ts";
import { interactions } from "./web-guide-interactions.ts";
import { openLibrary, playAttempt } from "./web-guide-library.ts";
import { nativePreview } from "./web-guide-native.ts";
import { people } from "./web-guide-people.ts";
import { projectSurface } from "./web-guide-project.ts";
import { createReplay } from "./web-guide-replay.ts";
import { guideTrack } from "./web-guide-track.ts";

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
const accessKey = `${location.pathname}/reviewer`;
async function send<T>(input: unknown): Promise<T> {
	const payload = input as { action: string };
	const reply = await fetch("/review", {
		body: JSON.stringify({
			...payload,
			credential: sessionStorage.getItem(accessKey) ?? undefined,
		}),
		headers: {
			"content-type": "application/json",
			"x-umpire-review": token,
			...(payload.action === "capture" ? { "x-umpire-clip": "1" } : {}),
			...(payload.action === "save-finding" ? { "x-umpire-finding": "1" } : {}),
		},
		method: "POST",
	});
	if (!reply.ok) throw new Error();
	return reply.json();
}
async function start() {
	const login = el<HTMLDialogElement>("login");
	function signIn() {
		sessionStorage.removeItem(accessKey);
		if (!login.open) login.showModal();
		login.oncancel = (e) => e.preventDefault();
		button("access").onclick = () => {
			sessionStorage.setItem(
				accessKey,
				el<HTMLInputElement>("access-code").value.trim(),
			);
			void start().catch(() => {
				sessionStorage.removeItem(accessKey);
				set("access-error", "Check your private reviewer code.");
			});
		};
	}
	const data = await send<{
		login?: boolean;
		library?: boolean;
		findings?: { days: number };
		dashboard?: string;
		retest?: number;
		retestObservation?: string;
		start?: string;
		widgets?: unknown[];
		projectObservation?: string;
		libraryGuide?: string;
		fix?: string;
		capture?: { days: number; mib: number };
		reviewer?: ReviewSummary;
		guide: WebGuide;
		state: GuideSession;
		recordings: GuideAttempt[];
		missing: number;
		live: boolean;
		native?: boolean;
		background?: BackgroundCheck;
	}>({ action: "load" });
	if (data.login) return signIn();
	login.close();
	el<HTMLInputElement>("access-code").value = "";
	const { guide, recordings } = data;
	const requests = new Set(
		(data.widgets ?? []).flatMap((message) => {
			const { components, dataModel } = surface.parse(message).createSurface;
			if (components[0].component !== "VerifyStep") return [];
			return actionList
				.parse(dataModel.data)
				.actions.flatMap(({ request }) =>
					request.component === "VerifyStep" &&
					request.data.guideId === guide.guideId
						? [request.data.observationId]
						: [],
				);
		}),
	);
	const locked = !!data.reviewer?.submitted;
	if (data.dashboard) {
		const link = data.dashboard;
		if (data.retest) set("task-link", "← Back to library");
		button("task-link").hidden = false;
		button("task-link").onclick = async () => {
			replay.stop();
			await capture?.stop();
			location.assign(link);
		};
	}
	let capture: ReturnType<typeof captureLive> | undefined;
	const native = data.native
		? nativePreview(preview, guide, () => {
				ready = false;
				if (
					live &&
					!busy &&
					!dock.classList.contains("exploring") &&
					dock.dataset.phase !== "complete" &&
					!dock.classList.contains("paused")
				)
					void perform(() => goTo(index));
				enable();
			})
		: undefined;
	async function hide() {
		if (native) native.hide();
		else await send({ action: "hide" });
	}
	const checks = checkpoints(guide);
	const fixCheck = checks.findIndex(
		(c) =>
			c.observation.id === (data.projectObservation ?? data.retestObservation),
	);
	let state = data.state;
	const key = (name: string) =>
		[
			guide.guideId,
			data.retest,
			data.reviewer?.id === "local" ? undefined : data.reviewer?.id,
			name,
		]
			.filter(Boolean)
			.join("/");
	const remembered = sessionStorage.getItem(key("current"));
	let index = Math.min(state.position, checks.length - 1);
	const resume = checks.findIndex((c) => c.observation.id === remembered);
	let live =
		data.live &&
		(!!data.retest ||
			!!data.projectObservation ||
			sessionStorage.getItem(key("mode")) !== "replay");
	if (!data.start && resume >= 0 && !(live && data.background)) index = resume;
	let ready = false;
	let busy = false;
	let background = data.background;
	const project = data.projectObservation
		? projectSurface(
				send,
				() => state.generation,
				() =>
					live &&
					!busy &&
					dock.dataset.phase !== "complete" &&
					!document.querySelector("dialog[open]"),
				(value, rect) => {
					if (dock.dataset.phase === "complete") return;
					const i = checks.findIndex(
						(c) => c.observation.id === value.observationId,
					);
					if (i < 0) throw new Error();
					if (value.background) background = value.background;
					if (index !== i) render(i);
					preview.hidden = true;
					const input = value.status === "input";
					const manual = value.status === "manual";
					const watching = value.status === "watching";
					const controlling = manual || watching;
					const preparing = value.status === "preparing";
					const blocked = value.status === "paused";
					if (!manual) dock.classList.remove("exploring");
					const mismatch = value.status === "mismatch";
					ready = value.status === "ready";
					if (
						(controlling && !dock.classList.contains("controlling")) ||
						watching ||
						blocked
					) {
						expand(false);
						dock.style.removeProperty("--room");
						dock.classList.remove("paused");
						set("pause", "Hide guide");
					}
					dock.classList.toggle("controlling", controlling);
					button("move-control").hidden = !controlling;
					const control = button("control");
					control.classList.toggle(
						"primary-action",
						manual && !value.automatic,
					);
					const group = el(controlling || preparing ? "actions" : "tools");
					if (control.parentElement !== group) group.prepend(control);
					dock.dataset.phase = preparing
						? "preparing"
						: controlling
							? value.status
							: blocked
								? "blocked"
								: input
									? "action"
									: "result";
					dock.classList.toggle("retry", mismatch);
					el("project-help").hidden = !(blocked || input);
					el("continue-step").hidden = !(input || blocked);
					el("take-over").hidden = !!guide.authentication || !blocked;
					set("continue-step", blocked ? "Replay setup" : "Continue");
					el("manual-preview").hidden =
						!!guide.authentication || blocked || input;
					el("live-status").hidden = !value.message;
					if (el("live-status").textContent !== value.message)
						set("live-status", value.message);
					el("recovery").hidden = true;
					set("result", "Check again");
					set("restart", "Replay setup");
					project?.hotspot.setAttribute(
						"aria-label",
						checks[i].step.instruction,
					);
					target = rect;
					place();
					if (
						(preparing || input) &&
						checks[i].step.action.kind === "press" &&
						document.activeElement === document.body
					)
						el("playwright-preview").focus({ preventScroll: true });
					enable();
				},
			)
		: undefined;
	function verification() {
		if (!background) return;
		const complete = dock.dataset.phase === "complete";
		const eligible = canApproveNative(guide, state.decisions);
		const status = project?.current()?.status;
		const exploring = dock.classList.contains("exploring");
		const canInspect = !!data.findings && live && !locked;
		button("inspect-live").hidden =
			!canInspect ||
			complete ||
			status === "watching" ||
			status === "paused" ||
			dock.dataset.phase === "preparing";
		button("findings").hidden = !canInspect || status === "watching";
		button("explore").hidden = !canInspect || !complete;
		button("end-exploring").hidden = !exploring;
		if (exploring) {
			set("title", "Exploring");
			set("native-feedback", "Review saved");
			button("move-control").hidden = false;
			return;
		}
		const waiting = status === "input";
		const failed = !waiting && background.status === "failed";
		const approved = !!state.approval && background.status === "passed";
		const submitted = data.reviewer?.submitted;
		const rejected =
			state.decisions.some(
				(d) => d.mode === "native" && d.verdict === "reject",
			) &&
			checks.every((c) =>
				state.decisions.some(
					(d) =>
						d.mode === "native" &&
						d.verdict !== "pending" &&
						d.observationId === c.observation.id,
				),
			);
		button("record").hidden = button("flag").hidden =
			!capture ||
			!live ||
			locked ||
			complete ||
			dock.dataset.phase === "preparing";
		const liveLabel =
			status &&
			{
				input: "Waiting for you",
				manual: project?.current()?.automatic
					? "Exploring · Resumes on match"
					: "You’re in control · Shift + Esc for controls",
				mismatch: "Live result differs",
				paused: "Preview paused",
				preparing: "Running setup…",
				ready: "",
				watching: "Watching live",
			}[status];
		el("native-feedback").dataset.status = liveLabel
			? status === "mismatch"
				? "failed"
				: "waiting"
			: background.status;
		set(
			"native-feedback",
			liveLabel ||
				(failed
					? "Playwright failed"
					: background.status === "passed"
						? "Playwright passed"
						: "Playwright running"),
		);
		el("verification").hidden =
			!live ||
			!(
				complete ||
				(failed && !data.fix) ||
				(dock.classList.contains("expanded") && (eligible || failed))
			);
		button("approve").hidden = locked || approved || !eligible || failed;
		button("approve").disabled = busy || background.status !== "passed";
		button("rerun").hidden = !failed;
		button("rerun").disabled = busy;
		if (complete && live)
			set(
				"title",
				approved
					? data.reviewer?.configured
						? "Your approval saved"
						: "Review approved"
					: eligible && background.status === "passed"
						? "Ready to approve"
						: index === fixCheck
							? "Fix check saved"
							: "Review saved",
			);
		set(
			"verification-status",
			failed
				? background.message
				: submitted
					? "Submitted. Open Reviews to compare decisions."
					: rejected
						? "Changes requested. Submit your decisions in Reviews to compare results."
						: approved
							? data.reviewer?.configured
								? "Open Reviews to submit your approval for comparison."
								: "Your approval is saved for this build."
							: !eligible
								? complete && index === fixCheck
									? "Review the other checks to approve the full guide. Automatic setup leaves them pending."
									: "Review the remaining checks before approving."
								: background.status === "running"
									? "Your checks are saved. Waiting for Playwright…"
									: `You confirmed all ${checks.length} checks. Approve this build when you’re ready.`,
		);
	}
	async function poll() {
		if (background?.status !== "running") return;
		try {
			background = await send<BackgroundCheck>({ action: "background" });
			verification();
			if (background.status === "running") setTimeout(poll, 500);
		} catch {
			set("error", "Playwright status is unavailable. Reload to reconnect.");
		}
	}
	button("rerun").onclick = () =>
		perform(async () => {
			background = await send<BackgroundCheck>({
				action: "rerun",
				generation: state.generation,
			});
			void poll();
		});
	button("approve").onclick = () =>
		perform(async () => {
			try {
				state = await send<GuideSession>({
					action: "approve",
					generation: state.generation,
				});
			} catch (error) {
				background = await send<BackgroundCheck>({ action: "background" });
				if (background.status !== "failed") throw error;
				return;
			}
			await completeReview();
		});
	type Rect = Pick<DOMRect, "x" | "y" | "width" | "height">;
	let target: Rect | undefined;
	const track = guideTrack(dock);
	function place() {
		if (
			!live ||
			!target ||
			dock.matches(".paused,.controlling,.picking,[data-phase=complete]")
		) {
			dock.removeAttribute("data-placed");
			dock.style.removeProperty("--room");
			track();
			return;
		}
		const { x, y, width, height } = target;
		const view = window.visualViewport;
		const left = (view?.offsetLeft ?? 0) + 12;
		const top = (view?.offsetTop ?? 0) + 12;
		const right = left + (view?.width ?? innerWidth) - 24;
		const bottom = top + (view?.height ?? innerHeight) - 24;
		const w = Math.min(384, right - left);
		dock.style.setProperty("--guide-width", `${w}px`);
		dock.setAttribute("data-placed", "");
		const full = dock.scrollHeight + dock.offsetHeight - dock.clientHeight;
		const below = bottom - y - height;
		const above = y - top;
		const after = right - x - width;
		const before = x - left;
		const vertical = Math.max(above, below);
		const horizontal = Math.max(before, after);
		const space = 40;
		const side =
			horizontal >= w + space &&
			(vertical < full + 68 || horizontal - w > vertical - full);
		const room = side
			? bottom - top
			: Math.min(bottom - top, Math.max(84, vertical - space));
		const h = Math.min(full, room);
		const gap = Math.min(
			118,
			Math.max(space, side ? horizontal - w : vertical - h),
		);
		const clamp = (n: number, min: number, max: number) =>
			Math.max(min, Math.min(n, max));
		const px = side
			? after >= before
				? x + width + gap
				: x - w - gap
			: x + width / 2 - w / 2;
		const py = side
			? y + height / 2 - h / 2
			: below >= above
				? y + height + gap
				: y - h - gap;
		dock.style.setProperty("--room", `${room}px`);
		dock.style.setProperty(
			"--guide-x",
			`${Math.round(clamp(px, left, right - w))}px`,
		);
		dock.style.setProperty(
			"--guide-y",
			`${Math.round(clamp(py, top, bottom - h))}px`,
		);
		track(target);
	}
	window.addEventListener("umpire-target", (event) => {
		target = (event as CustomEvent<Rect>).detail;
		place();
	});
	new ResizeObserver(() => requestAnimationFrame(place)).observe(dock);
	window.addEventListener("resize", place);
	window.visualViewport?.addEventListener("resize", place);
	window.visualViewport?.addEventListener("scroll", place);
	function expand(open: boolean) {
		button("options").setAttribute("aria-expanded", String(open));
		set("options", open ? "Less" : "More");
		dock.classList.toggle("expanded", open);
		verification();
	}
	const selected = () => checks[index];
	const decision = (id: string) =>
		state.decisions.find((d) => d.observationId === id);
	const labels = {
		confirm: "Confirmed",
		pending: "Pending",
		reject: "Rejected",
	};
	const replay = createReplay(
		el("replay"),
		(id) => {
			const i = checks.findIndex((c) => c.observation.id === id);
			if (i >= 0 && !live && i !== index) render(i, false);
		},
		interactions,
	);
	function enable() {
		for (const id of ["inspect-live", "findings", "explore", "end-exploring"])
			button(id).disabled = busy;
		button("confirm").disabled =
			locked || busy || !(live ? ready : replay.ready());
		button("reject").disabled = button("pending").disabled = locked || busy;
		if (locked) {
			set(
				"policy",
				"Submitted review. Open Reviews to compare or verify independently.",
			);
			note.readOnly = true;
		}
		button("result").disabled = busy;
		button("continue-step").disabled = busy;
		if (project) {
			project.hotspot.disabled = busy;
			project.control.disabled = busy;
		}
		verification();
	}
	el("replay").addEventListener("replaychange", enable);
	async function perform(task: () => Promise<void>) {
		if (busy) return;
		busy = true;
		set("error", "");
		enable();
		try {
			await project?.idle();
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
				await goTo(i);
				if (document.activeElement !== preview)
					el(
						live && dock.dataset.phase === "action" ? "instruction" : "prompt",
					).focus();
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
					? labels[saved.verdict] + (saved.mode === "replay" ? " · Replay" : "")
					: "Pending";
		});
		const count = state.decisions.filter((d) =>
			live && !native
				? d.mode === "live" && d.verdict === "confirm"
				: d.verdict !== "pending",
		).length;
		dock.style.setProperty(
			"--progress",
			`${(100 * count) / (checks.length || 1)}%`,
		);
		set(
			"progress",
			`${count} of ${checks.length} ${live && !native ? "confirmed live" : "reviewed"}`,
		);
	}
	function render(i: number, show = true) {
		index = i;
		delete dock.dataset.phase;
		ready = false;
		target = undefined;
		place();
		dock.classList.toggle("dock", live);
		dock.toggleAttribute("data-first", i === 0);
		preview.hidden = !live || !!project?.current();
		if (!live) el("workspace").before(el("activity"));
		else el("capture-status").before(el("activity"));
		set("confirm", live && native && !background ? "Looks right" : "Confirm");
		el("native-feedback").hidden = !(live && native);
		const modes = el(live ? "actions" : "modes");
		if (button("watch").parentElement !== modes) modes.prepend(button("watch"));
		const tools = el(live ? "tools" : "actions");
		if (button("draft").parentElement !== tools) tools.append(button("draft"));
		expand(false);
		set(
			"title",
			live
				? `${data.retest ? "Verify fix · " : ""}Check ${i + 1} of ${checks.length}`
				: "Guided verification",
		);
		summary();
		const { observation: o, journey, step } = selected();
		sessionStorage.setItem(key("current"), o.id);
		sessionStorage.setItem(key("mode"), live ? "live" : "replay");
		const saved = decision(o.id);
		note.value =
			sessionStorage.getItem(key(`note/${o.id}`)) ?? saved?.note ?? "";
		el<HTMLDetailsElement>("feedback").open = !!note.value;
		set("pending", saved && saved.verdict !== "pending" ? "Undo" : "Skip");
		set(
			"previous",
			saved
				? `Saved · ${labels[saved.verdict]} in ${saved.mode === "native" ? "Live preview" : saved.mode}`
				: "",
		);
		set(
			"count",
			requests.has(o.id) && (!saved || saved.verdict === "pending")
				? "Needs you · Verify this step"
				: live
					? "Check the result"
					: `Check ${i + 1} of ${checks.length}`,
		);
		set("prompt", o.question);
		set(
			"expected",
			o.expected === undefined || o.question.includes(`“${o.expected}”`)
				? ""
				: `Expected “${o.expected}”`,
		);
		set("context", [guide.fixture, guide.role, guide.environment].join(" · "));
		set("instruction", step.instruction);
		if (step.action.kind === "press") {
			const key = document.createElement("kbd");
			key.textContent = step.action.key;
			const at = step.instruction.indexOf(step.action.key);
			if (at >= 0)
				el("instruction").replaceChildren(
					step.instruction.slice(0, at),
					key,
					step.instruction.slice(at + step.action.key.length),
				);
			else el("instruction").append(" ", key);
		}
		set("recorded-action", step.instruction);
		set("recovery", step.recovery);
		set("live-status", "");
		set(
			"policy",
			live
				? "Skip leaves this check pending. Undo clears a saved decision."
				: data.live
					? "Replay is feedback only. Use Live preview to try the step yourself."
					: "Replay is feedback only.",
		);
		button("watch").setAttribute("aria-pressed", String(!live));
		button("try").setAttribute("aria-pressed", String(live));
		button("watch").hidden = live && !!project && !recordings.length;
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
	let resumeCheck: number | undefined;
	async function exitProject() {
		if (!project) return;
		el("project-help").hidden = el("manual-preview").hidden = true;
		set("restart", "Restart journey");
		await project.release();
	}
	async function goTo(i: number) {
		if (live && project && guide.authentication)
			return prepareProject(false, i);
		if (project) await exitProject();
		resumeCheck = undefined;
		const { journey, step } = checks[i];
		if (live && native) {
			const done = journey.steps.findIndex((s) => s.id === native.performed());
			const wanted = journey.steps.indexOf(step);
			const next = journey.steps
				.slice(done + 1, wanted)
				.find((s) => s.action.kind !== "observe");
			if (next) {
				resumeCheck = i;
				i = checks.findIndex((c) => c.step === next);
			}
		}
		render(i);
		if (live) await inspect(true);
	}
	async function completeReview() {
		await capture?.stop();
		await hide();
		target = undefined;
		dock.dataset.phase = "complete";
		dock.classList.remove("controlling", "exploring", "top", "left");
		button("move-control").hidden = true;
		place();
		for (const row of rows) row.removeAttribute("aria-current");
		dock.style.removeProperty("--room");
		set("title", "Review saved");
		expand(true);
	}
	let inspection = 0;
	window.addEventListener("umpire-performed", async (event) => {
		const current = inspection;
		const step = (event as CustomEvent<string>).detail;
		if (
			!live ||
			selected()?.step.id !== step ||
			dock.dataset.phase !== "action"
		)
			return;
		await new Promise(requestAnimationFrame);
		while (busy && current === inspection)
			await new Promise(requestAnimationFrame);
		if (
			live &&
			current === inspection &&
			!dock.classList.contains("paused") &&
			!dialog.open
		)
			await perform(() => inspect(true, "auto"));
	});
	async function inspect(
		result: boolean,
		reason?: "restart" | "auto" | "retry",
	): Promise<void> {
		inspection++;
		const restart = reason === "restart";
		ready = false;
		dock.classList.remove("retry");
		result ||= selected().step.action.kind === "observe";
		dock.dataset.phase = result ? "result" : "action";
		dock.scrollTop = 0;
		if (!result) {
			el("live-status").hidden = false;
			set("live-status", "Locating the target…");
		}
		const check = () =>
			native
				? native.inspect(
						selected(),
						result,
						restart,
						reason === "retry" ? "retry" : undefined,
					)
				: send<{ status: string; message: string; rect?: Rect }>({
						action: restart ? "restart" : "inspect",
						id: selected().observation.id,
						result,
					});
		let status = await check();
		if (result && status.status === "action") return inspect(false, reason);
		if (
			reason === "auto" &&
			(status.status === "missing" || status.status === "mismatch")
		) {
			await new Promise((resolve) => setTimeout(resolve, 250));
			status = await check();
		}
		if (
			reason === "retry" &&
			result &&
			(status.status === "missing" || status.status === "mismatch") &&
			selected().step.action.kind !== "observe" &&
			!selected().step.route
		) {
			const { journey, step } = selected();
			const previous = journey.steps[journey.steps.indexOf(step) - 1];
			if (
				native &&
				step.action.kind === "press" &&
				previous?.action.kind === "click" &&
				!previous.route
			) {
				resumeCheck = index;
				render(checks.findIndex((c) => c.step === previous));
			}
			return inspect(false, "retry");
		}
		if (resumeCheck !== undefined && result && status.status === "ready")
			return goTo(resumeCheck);
		set("result", result ? "Check again" : "Guide me");
		set("live-status", status.message);
		el("recovery").hidden = !["missing", "mismatch"].includes(status.status);
		if (data.fix && status.status === "mismatch") {
			if (capture)
				set("recovery", "Choose Flag, then select the affected control.");
			else if (data.findings)
				set("recovery", "Choose Inspect to pin the affected control.");
		}
		ready = result && status.status === "ready";
		if (ready) capture?.mark("ready");
		else if (result && ["missing", "mismatch"].includes(status.status))
			capture?.mark("mismatch");
		dock.classList.toggle("retry", status.status !== "ready");
		el("live-status").hidden =
			status.status === "ready" &&
			(!result || selected().observation.check !== "hovered");
		target = status.rect;
		if (!target) dock.style.removeProperty("--room");
		place();
		if (
			!result &&
			(selected().step.action.kind === "press" || reason === "retry") &&
			document.activeElement !== preview
		)
			preview.focus({ preventScroll: true });
	}
	async function pause() {
		await capture?.stop();
		ready = false;
		if (project?.current()) {
			if (!project.current()?.image || project.current()?.status === "watching")
				return;
			await project.update("take");
			if (project.current()?.status !== "manual") return;
		} else await hide();
		dock.classList.add("paused");
		place();
		set("pause", "Resume guide");
		if (document.activeElement !== preview) button("pause").focus();
	}
	button("pause").onclick = () =>
		perform(async () => {
			if (!dock.classList.contains("paused")) return pause();
			dock.classList.remove("paused");
			set("pause", "Hide guide");
			if (project?.current())
				return project.update(
					project.current()?.status === "manual" ? "resume" : "refresh",
				);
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
			!document.querySelector("dialog[open]") &&
			!dock.classList.contains("picking") &&
			!dock.classList.contains("paused") &&
			event.key === "Escape"
		) {
			if (project?.current()?.status === "manual") {
				el("playwright-preview").focus({ preventScroll: true });
				return;
			}
			if (project?.current()?.status !== "watching") void perform(pause);
		}
	});
	button("options").onclick = () =>
		expand(!dock.classList.contains("expanded"));
	button("result").onclick = (event) =>
		perform(async () => {
			expand(false);
			if (project?.current()) return project.update("refresh");
			capture?.mark("retry");
			await inspect(true, "retry");
			if (!event.detail && dock.dataset.phase === "result")
				el("prompt").focus();
		});
	button("restart").onclick = () =>
		perform(async () => {
			if (project?.current()) return prepareProject();
			resumeCheck = undefined;
			capture?.mark("restart");
			await capture?.stop();
			render(checks.findIndex((c) => c.journey.id === selected().journey.id));
			await inspect(false, "restart");
		});
	button("try").disabled = !data.live;
	async function prepareProject(
		resume = false,
		position = guide.authentication ? index : fixCheck,
	) {
		if (!project) return;
		if (!resume) {
			await exitProject();
			render(position);
		}
		ready = false;
		preview.hidden = true;
		dock.dataset.phase = "preparing";
		dock.classList.remove("retry");
		el("live-status").hidden = false;
		set("live-status", "Opening the check…");
		enable();
		try {
			await project.update(
				resume ? "continue" : "prepare",
				guide.authentication ? checks[position].observation.id : undefined,
			);
		} catch {
			dock.dataset.phase = "blocked";
			el("project-help").hidden = false;
			el("continue-step").hidden = true;
			set(
				"live-status",
				"The session changed. Reopen this check or start manually.",
			);
		}
	}
	button("move-control").onclick = () => {
		dock.classList.toggle("top");
		dock.classList.toggle("left");
		if (project?.current()?.status === "manual")
			el("playwright-preview").focus({ preventScroll: true });
	};
	if (project) {
		project.control.onclick = () => {
			const previous = project.current();
			void perform(async () => {
				if (previous?.view !== project.current()?.view) return;
				const manual = previous?.status === "manual";
				if (manual) dock.classList.remove("top", "left");
				await project.update(manual ? "resume" : "take");
			});
		};
		project.hotspot.onclick = button("continue-step").onclick = () =>
			perform(() => prepareProject(project.current()?.status === "input"));
		button("take-over").onclick = button("manual-preview").onclick = () =>
			perform(() => goTo(fixCheck));
	}
	if (data.findings && native) {
		const { days } = data.findings;
		const { snapshot, explore } = native;
		button("explore").onclick = () =>
			perform(async () => {
				expand(false);
				dock.classList.add("exploring", "controlling");
				dock.dataset.phase = "manual";
				if (project?.current()) {
					await project.update("explore");
				} else {
					explore(true);
					preview.focus({ preventScroll: true });
				}
				place();
			});
		button("end-exploring").onclick = () =>
			perform(async () => {
				if (project?.identity()) await project.update("resume");
				else explore(false);
				await completeReview();
			});
		function findings(pick: boolean) {
			return perform(async () => {
				const session = project?.current();
				const exploring = dock.classList.contains("exploring");
				const { observation, step, journey } = selected();
				const result = dock.dataset.phase === "result";
				const take = pick && session && session.status !== "manual";
				const instructions = [
					`Open ${journey.route}`,
					...journey.steps
						.slice(0, journey.steps.indexOf(step) + Number(result || exploring))
						.filter((item) => item.action.kind !== "observe")
						.map((item) => item.instruction),
				]
					.map((s, i) => `${i + 1}. ${s}`)
					.join("\n")
					.slice(0, 4000);
				if (take) await project?.update("take");
				try {
					await inspectFindings({
						activity: (message) => set("capture-status", message),
						atResult: result || exploring,
						check: observation.id,
						dashboard: data.dashboard,
						days,
						exploring,
						generation: state.generation,
						instructions,
						project: project?.identity,
						send,
						snapshot: !pick
							? undefined
							: session
								? () =>
										send<InspectFrame>({
											action: "freeze",
											generation: state.generation,
											...project?.identity(),
										})
								: () =>
										snapshot().finally(async () => {
											if (!exploring) await inspect(result);
										}),
					});
				} finally {
					if (take && project?.identity()) await project.update("resume");
				}
			});
		}
		button("inspect-live").onclick = () => findings(true);
		button("findings").onclick = () => findings(false);
	}
	async function prepareFix() {
		if (!native) return;
		const { journey } = checks[fixCheck];
		render(fixCheck);
		dock.dataset.phase = "preparing";
		el("live-status").hidden = false;
		set("live-status", "Replaying the steps before this check…");
		enable();
		for (
			let i = checks.findIndex((c) => c.journey === journey);
			i <= fixCheck;
			i++
		) {
			const point = checks[i];
			const { step } = point;
			if (checks[i - 1]?.step !== step && step.action.kind !== "observe") {
				const setup = await native.inspect(point, false, false, "prepare");
				if (setup.status !== "ready") {
					render(i);
					if (i !== fixCheck) resumeCheck = fixCheck;
					return inspect(false);
				}
			}
			if (step === checks[fixCheck].step) break;
			const earlier = await native.inspect(point, true, false);
			if (earlier.status !== "ready") {
				render(i);
				resumeCheck = fixCheck;
				return inspect(true, "auto");
			}
		}
		await inspect(true, "auto");
	}
	async function openLive() {
		replay.stop();
		live = true;
		if (
			native &&
			background &&
			(locked ||
				(state.position === checks.length &&
					canApproveNative(guide, state.decisions)))
		) {
			render(index);
			if (!guide.authentication && !preview.hasAttribute("src"))
				await native.inspect(checks[0], false, false);
			await completeReview();
		} else if (project) await prepareProject();
		else if (fixCheck >= 0 && native && !preview.hasAttribute("src"))
			await prepareFix();
		else await goTo(index);
	}
	button("try").onclick = () => perform(openLive);
	button("watch").onclick = () =>
		perform(async () => {
			await capture?.stop();
			await exitProject();
			if (live) await hide();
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

	for (const verdict of ["confirm", "reject", "pending"] as const) {
		button(verdict).onclick = () =>
			perform(async () => {
				replay.stop();
				const { observation, step } = selected();
				const session = project?.current();
				if (live && session && verdict === "confirm") {
					if (!ready) return;
				} else if (live && native && verdict === "confirm") {
					await inspect(true);
					if (!ready) return;
				}
				note.readOnly = true;
				try {
					const approved = !!state.approval;
					state = await send<GuideSession>({
						action: "decide",
						attemptId: live ? undefined : attempt.value || undefined,
						generation: state.generation,
						id: observation.id,
						mode: live ? (native ? "native" : "live") : "replay",
						note: note.value,
						verdict,
						view: session?.view,
					});
					if (session) {
						if (!data.findings) project?.stop(true);
						el("manual-preview").hidden = true;
						set("restart", "Restart journey");
					}
					if (approved && background) {
						background = await send<BackgroundCheck>({ action: "background" });
						void poll();
					}
					if (live) capture?.mark(verdict);
					sessionStorage.removeItem(key(`note/${observation.id}`));
				} finally {
					note.readOnly = false;
				}
				if (
					session &&
					guide.authentication &&
					index + 1 < checks.length &&
					!canApproveNative(guide, state.decisions)
				)
					return goTo(index + 1);
				if (
					index + 1 < checks.length &&
					!session &&
					!(live && index === fixCheck) &&
					!(live && background && canApproveNative(guide, state.decisions))
				) {
					render(index + 1);
					if (live) await inspect(step === selected().step);
					if (document.activeElement !== preview)
						el(
							!live || dock.dataset.phase === "result"
								? "prompt"
								: "instruction",
						).focus();
				} else {
					render(index);
					if (session) preview.hidden = true;
					if (live) await completeReview();
					if (button("approve").hidden) button("draft").focus();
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
	if (data.reviewer || data.library) {
		el("activity").hidden = false;
		const watch = archive(guide, send, data.library);
		if (data.fix) dock.dataset.fix = data.fix;
		const stop = async () => {
			replay.stop();
			await capture?.stop();
		};
		if (data.library) {
			el("retention").hidden = false;
			button("library").hidden = false;
			button("library").onclick = async () => {
				await stop();
				await openLibrary(send, {
					current: data.libraryGuide ?? guide.guideId,
					replay(kind, raw, plan) {
						if (kind === "session")
							return void watch(undefined, clip.parse(raw), plan);
						const attempt = guideAttempt.parse(raw);
						if (attempt.guideId !== plan.guideId) throw new Error();
						playAttempt(
							attempt,
							plan.head,
							checkpoints(plan).map(({ step, observation }) => ({
								id: observation.id,
								label: `${step.instruction} ${observation.question}`,
							})),
							interactions,
						);
					},
				});
			};
		}
		if (data.capture) {
			button("history").hidden = false;
			button("history").onclick = async () => {
				await stop();
				await watch();
			};
			capture = captureLive({
				active: () =>
					live &&
					!locked &&
					dock.dataset.phase !== "complete" &&
					!dock.classList.contains("paused"),
				current: selected,
				guide,
				limits: data.capture,
				openFinding: async (id) => {
					await stop();
					await watch(undefined, undefined, undefined, id);
				},
				resume: () =>
					perform(async () => {
						if (live && dock.dataset.phase !== "complete") await inspect(true);
					}),
				send,
				suspend: hide,
			});
		}
		if (data.reviewer)
			people({
				capture: !!capture,
				guide,
				async rerun() {
					background = await send<BackgroundCheck>({
						action: "rerun",
						generation: state.generation,
					});
					verification();
					void poll();
				},
				reviewer: data.reviewer,
				send,
				state: () => state,
				stop,
				watch,
			});
	}
	if (index >= 0) {
		el("workspace").hidden = false;
		void poll();
		if (live) await perform(openLive);
		else render(index);
		if (data.library && location.hash === "#library") {
			history.replaceState(history.state, "", location.pathname);
			button("library").click();
		}
	} else summary();
}
start().catch(() => {
	if (sessionStorage.getItem(accessKey)) {
		sessionStorage.removeItem(accessKey);
		location.reload();
		return;
	}
	set(
		"error",
		"Unable to load the review. Reopen the private link from Umpire.",
	);
});
