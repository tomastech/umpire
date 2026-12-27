import type { GuideJourney, WebGuide } from "@umpire/contracts/web-guide";
import { type Clip, type Mark, pin } from "@umpire/contracts/web-guide-history";
import { interaction } from "@umpire/contracts/web-guide-regression";

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
	document.getElementById(id) as T;
const button = (id: string) => el<HTMLButtonElement>(id);
const dialog = (id: string) => el<HTMLDialogElement>(id);
const uuid = () => crypto.randomUUID();

export function captureLive(opts: {
	guide: WebGuide;
	limits: { days: number; mib: number };
	send: <T>(input: unknown) => Promise<T>;
	current: () => { journey: GuideJourney; observation: { id: string } };
	suspend: () => Promise<void>;
	resume: () => Promise<void>;
	active: () => boolean;
	openFinding: (id: string) => Promise<void>;
}) {
	const frame = el<HTMLIFrameElement>("umpire-preview");
	const { origin, build } = opts.guide.preview;
	const dock = el("guide");
	const status = el("capture-status");
	const record = button("record");
	const consent = dialog("consent");
	const finding = dialog("finding");
	const description = el<HTMLTextAreaElement>("description");
	let channel: MessagePort | undefined;
	let current: Clip | undefined;
	let epoch = 0;
	let picked: Mark["pin"];
	let flagTime = 0;
	let dirty = false;
	let paused = false;
	let stopAck: (() => void) | undefined;
	let queue = Promise.resolve(true);
	let timer = 0;
	let saving = false;
	const elapsed = () => Math.min(Date.now() - epoch, 86400000);
	const message = (text: string) => {
		status.textContent = text;
	};
	function create(): Clip {
		const { journey } = opts.current();
		epoch = Date.now();
		return {
			complete: false,
			duration: 0,
			id: uuid(),
			interactions: [],
			journeyId: journey.id,
			marks: [],
			viewport: { height: frame.clientHeight, width: frame.clientWidth },
		};
	}
	function render() {
		record.textContent = current ? "● Pause" : paused ? "Resume" : "Record";
		record.setAttribute(
			"aria-label",
			current
				? "Pause recording"
				: paused
					? "Resume recording"
					: record.textContent,
		);
		record.setAttribute("aria-pressed", String(!!current));
	}
	function persist(clip: Clip) {
		clip.duration = Math.max(
			elapsed(),
			clip.events?.at(-1)?.timestamp ?? 0,
			...clip.marks.map((m) => m.time),
		);
		const snapshot = {
			...clip,
			events:
				(clip.events?.length ?? 0) >= 3 ? clip.events?.slice() : undefined,
			interactions: clip.interactions.slice(),
			marks: clip.marks.slice(),
		};
		dirty = false;
		queue = queue.then(async () => {
			try {
				const result = await opts.send<{ saved?: boolean; full?: boolean }>({
					action: "capture",
					clip: snapshot,
				});
				if (result.saved) return true;
				message(
					"Recording limit reached. Delete an old clip in History to continue.",
				);
			} catch {
				message("Could not save this recording. Keep reviewing or try again.");
			}
			if (current === clip) {
				channel?.postMessage({ action: "stop" });
				current = undefined;
				clearInterval(timer);
				render();
			}
			return false;
		});
		return queue;
	}
	function mark(kind: Mark["kind"], note?: string) {
		if (!current) return;
		if (
			kind === "ready" &&
			current.marks.at(-1)?.kind === "ready" &&
			current.marks.at(-1)?.observationId === opts.current().observation.id
		)
			return;
		current.marks.push({
			id: uuid(),
			kind,
			note,
			observationId: opts.current().observation.id,
			time: elapsed(),
		});
		dirty = true;
		if (kind !== "start" && kind !== "gap" && kind !== "pause") {
			channel?.postMessage({ action: "flush" });
			void persist(current);
		}
	}
	async function finish(gap?: string) {
		clearInterval(timer);
		const clip = current;
		if (!clip) return;
		mark(gap ? "gap" : "pause", gap);
		clip.complete = true;
		current = undefined;
		paused = true;
		render();
		message(gap ? `${gap} Capture paused.` : "Recording paused.");
		await persist(clip);
	}
	async function stop() {
		if (current) {
			if (!stopAck) {
				const ack = new Promise<void>((resolve) => {
					stopAck = resolve;
				});
				channel?.postMessage({ action: "stop" });
				await Promise.race([
					ack,
					new Promise((resolve) => setTimeout(resolve, 900)),
				]);
				if (stopAck) {
					stopAck = undefined;
					await finish("Missing final recording events.");
				}
			} else await finish();
		}
		await queue;
	}
	const cancelPick = async () => {
		channel?.postMessage({ action: "cancel" });
		dock.classList.remove("picking");
		el("picking").hidden = true;
		await opts.resume();
	};
	function annotate(point?: Mark["pin"]) {
		channel?.postMessage({ action: "cancel" });
		picked = point;
		el("subject").textContent = point?.label ?? "Current step";
		el("attachment").textContent = current
			? "Includes the preceding recorded interactions."
			: "Recording is off. Only the note and target will be saved.";
		el("flag-error").textContent = "";
		description.value = "";
		el<HTMLInputElement>("separate").checked = false;
		finding.showModal();
		description.focus();
	}
	function connect() {
		if (channel) return Promise.resolve(channel);
		const { port1, port2 } = new MessageChannel();
		return new Promise<MessagePort>((resolve, reject) => {
			const fail = () => {
				port1.close();
				reject(new Error());
			};
			const timeout = setTimeout(fail, 4000);
			port1.onmessage = ({ data }) => {
				if (channel !== port1) {
					clearTimeout(timeout);
					if (
						!data?.ready ||
						data.build !== build ||
						!opts
							.current()
							.journey.steps.some(
								(s) => (s.route ?? opts.current().journey.route) === data.path,
							)
					)
						return fail();
					channel = port1;
					resolve(port1);
					return;
				}
				if (data.gap || data.stopped) {
					const ack = stopAck;
					stopAck = undefined;
					const resize = current && data.gap?.includes("resize");
					void finish(data.gap).then(() => {
						ack?.();
						if (resize)
							setTimeout(() => {
								if (!current && opts.active() && !document.hidden) void begin();
							}, 500);
					});
					if (data.gap) {
						channel = undefined;
						port1.close();
						if (dock.classList.contains("picking")) void cancelPick();
					}
				} else if (data.picked && dock.classList.contains("picking")) {
					annotate(pin.safeParse(data.picked).data);
				} else if (data.cancelled) void cancelPick();
				else if (current && Array.isArray(data.events)) {
					current.events ??= [];
					current.events.push(...data.events);
					dirty = true;
				} else if (current && data.interaction) {
					const item = interaction.safeParse(data.interaction);
					if (item.success) {
						current.interactions.push(item.data);
						dirty = true;
					}
				}
			};
			frame.contentWindow?.postMessage("umpire-capture", origin, [port2]);
		});
	}
	function scope() {
		const { steps } = opts.current().journey;
		return {
			searches: steps.flatMap(({ action: a }) =>
				a.kind === "fill" ? [{ name: a.target.name, value: a.value }] : [],
			),
			targets: steps.flatMap((s) => [
				...("target" in s.action ? [s.action.target] : []),
				...s.observations.map((o) => o.target),
			]),
		};
	}
	async function begin() {
		if (current || !opts.active() || document.hidden) return;
		record.disabled = true;
		try {
			const port = await connect();
			if (!opts.active() || document.hidden) return;
			current = create();
			mark("start");
			port.postMessage({ action: "start", ...scope() });
			timer = window.setInterval(() => {
				if (current && dirty && !saving) {
					saving = true;
					void persist(current).finally(() => {
						saving = false;
					});
				}
			}, 3500);
			render();
			message("");
		} catch {
			message(
				"Capture unavailable. Check this preview’s build and recording integration.",
			);
		} finally {
			record.disabled = false;
		}
	}

	record.onclick = () => {
		if (current) void stop();
		else if (paused) void begin();
		else consent.showModal();
	};
	el("limits").textContent =
		"Local storage limit " +
		opts.limits.mib +
		" MiB. Clips expire after " +
		opts.limits.days +
		" day(s).";
	button("allow").onclick = () => {
		consent.close();
		void begin();
	};
	button("decline").onclick = () => consent.close();
	button("flag").onclick = async () => {
		flagTime = current ? elapsed() : 0;
		dock.classList.add("picking");
		el("picking").hidden = false;
		await opts.suspend();
		try {
			const port = await connect();
			if (!dock.classList.contains("picking")) return;
			port.postMessage({ action: "pick", ...scope() });
			frame.focus({ preventScroll: true });
		} catch {
			if (dock.classList.contains("picking")) annotate();
		}
	};
	button("whole-page").onclick = () => annotate();
	button("cancel-pick").onclick = cancelPick;
	button("discard-flag").onclick = () => finding.close();
	finding.onclose = () => void cancelPick();
	button("save-flag").onclick = async () => {
		const note = description.value.trim();
		if (!note) {
			el("flag-error").textContent = "Describe the finding first.";
			description.focus();
			return;
		}
		const clip = current ?? create();
		const item: Mark = {
			id: uuid(),
			kind: "flag",
			note,
			observationId: opts.current().observation.id,
			pin: picked,
			related: !el<HTMLInputElement>("separate").checked,
			time: current ? flagTime : 0,
		};
		clip.marks.push(item);
		if (!current) clip.complete = true;
		button("save-flag").disabled = true;
		const saved = await persist(clip);
		button("save-flag").disabled = false;
		if (saved) {
			message("Finding saved. ");
			const view = document.createElement("button");
			view.className = "secondary-action";
			view.textContent = current ? "Replay finding" : "View finding";
			view.onclick = () => void opts.openFinding(item.id);
			status.append(view);
			finding.close();
		} else {
			clip.marks = clip.marks.filter((m) => m !== item);
			el("flag-error").textContent =
				"Unable to save. Keep this note or retry without the recording.";
		}
	};
	frame.addEventListener("load", () => {
		if (current) void finish("Preview reloaded.");
		channel?.close();
		channel = undefined;
	});
	document.addEventListener("visibilitychange", () => {
		if (document.hidden && current) void stop();
		if (
			!document.hidden &&
			opts.active() &&
			!document.querySelector("dialog[open]") &&
			!dock.classList.contains("picking")
		)
			void opts.resume();
	});
	window.addEventListener("pagehide", () => {
		if (current) void finish("Review closed.");
	});
	render();
	return { mark, stop };
}
