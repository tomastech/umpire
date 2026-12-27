import type { GuideAttempt } from "@umpire/contracts/web-guide";
import type { interactions } from "./web-guide-interactions.ts";

export function clock(ms: number, precision = true) {
	const total = Math.round(ms);
	const minutes = Math.floor(total / 60000);
	const seconds = String(Math.floor(total / 1000) % 60).padStart(2, "0");
	return `${minutes}:${seconds}${precision ? `.${String(total % 1000).padStart(3, "0")}` : ""}`;
}

const icons = {
	"Next frame": "M17 4h3v16h-3zM4 4v16l12-8z",
	Pause: "M5 4h5v16H5zm9 0h5v16h-5z",
	Play: "M6 3.5v17L20 12z",
	"Previous frame": "M4 4h3v16H4zm16 0L8 12l12 8z",
};

export function mediaButton(
	button: HTMLButtonElement,
	name: keyof typeof icons,
) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
	svg.setAttribute("viewBox", "0 0 24 24");
	svg.setAttribute("aria-hidden", "true");
	path.setAttribute("d", icons[name]);
	svg.append(path);
	button.replaceChildren(svg);
	button.title = name;
	button.setAttribute("aria-label", name);
}

export function updatePosition(
	slider: HTMLInputElement,
	label: HTMLElement,
	ms: number,
	duration: number,
	precision = true,
) {
	slider.value = String(ms);
	slider.style.setProperty(
		"--played",
		`${duration ? (ms / duration) * 100 : 0}%`,
	);
	const text = `${clock(ms, precision)} / ${clock(duration, precision)}`;
	if (text !== label.textContent) {
		label.textContent = text;
		slider.setAttribute("aria-valuetext", text);
	}
}
function add<K extends keyof HTMLElementTagNameMap>(
	parent: HTMLElement,
	tag: K,
	className: string,
	text = "",
) {
	const el = document.createElement(tag);
	el.className = className;
	el.textContent = text;
	parent.append(el);
	return el;
}

export function createReplay(
	container: HTMLElement,
	select: (observationId: string) => void,
	sessions?: typeof interactions,
) {
	container.classList.add("guide-replay");
	const summary = add(container, "div", "replay-summary");
	const sources = add(summary, "div", "replay-sources");
	sources.setAttribute("role", "group");
	sources.setAttribute("aria-label", "Replay source");
	const detailed = add(sources, "button", "", "Sessions");
	detailed.title = "Replay captured interactions";
	const frames = add(sources, "button", "", "Frames");
	frames.title = "Review captured checkpoints";
	const evidence = add(summary, "span", "replay-source");
	const failure = add(summary, "button", "secondary-action");
	const stage = add(container, "div", "replay-stage");
	const screen = add(stage, "div", "replay-screen");
	const picture = add(screen, "img", "replay-picture");
	const scene = add(screen, "div", "replay-scene");
	scene.inert = true;
	scene.hidden = true;
	const highlight = add(screen, "span", "replay-highlight");
	const cursor = add(screen, "span", "replay-cursor");
	const unavailable = add(stage, "span", "replay-gap");
	unavailable.setAttribute("role", "status");
	const controls = add(container, "div", "replay-controls playback");
	const caption = add(container, "div", "replay-caption");
	const result = add(caption, "strong", "replay-result");
	result.setAttribute("role", "status");
	const motion = add(caption, "span", "replay-motion");
	const zoom = add(caption, "button", "secondary-action", "Enlarge target");
	const previous = add(controls, "button", "secondary-action");
	const play = add(controls, "button", "primary-action");
	const next = add(controls, "button", "secondary-action");
	mediaButton(play, "Play");
	mediaButton(previous, "Previous frame");
	mediaButton(next, "Next frame");
	const timeline = add(controls, "input", "replay-timeline");
	timeline.type = "range";
	timeline.setAttribute("aria-label", "Replay position");
	timeline.step = "1";
	timeline.min = "0";
	const timecode = add(controls, "span", "replay-time");
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	let attempt: GuideAttempt | undefined;
	let index = -1;
	let time = 0;
	let duration = 0;
	let animation = 0;
	let player: ReturnType<typeof interactions>;
	let preferDetails = true;
	function comparing() {
		return !!player && preferDetails;
	}
	function sync() {
		if (!attempt) return;
		const { viewport, browser, project } = attempt;
		if (player && (preferDetails || !scene.hidden)) {
			try {
				player.render(time, preferDetails && !!animation);
			} catch {
				player.destroy();
				player = undefined;
			}
		}
		sources.hidden = !player;
		scene.hidden = !comparing();
		if (index < 0) unavailable.hidden = comparing();
		detailed.setAttribute("aria-pressed", String(comparing()));
		frames.setAttribute("aria-pressed", String(!comparing()));
		evidence.textContent = `${player ? "" : "Sampled frames · "}${project && project !== browser ? `${project} / ` : ""}${browser} · ${viewport.width} × ${viewport.height}`;
		screen.classList.toggle(
			"between",
			comparing() && (!!animation || time !== attempt.frames[index]?.time),
		);
		changed();
	}
	detailed.onclick = frames.onclick = (event) => {
		preferDetails = event.currentTarget === detailed;
		sync();
	};
	function ready() {
		return (
			!animation &&
			(!comparing() || time === attempt?.frames[index]?.time) &&
			!picture.hidden &&
			!highlight.hidden &&
			attempt?.frames[index]?.outcome === "pass"
		);
	}
	function changed() {
		container.dispatchEvent(new Event("replaychange"));
	}

	function fullFrame() {
		screen.style.transform = "";
		screen.style.removeProperty("--magnification");
		zoom.textContent = "Enlarge target";
	}
	zoom.onclick = () => {
		stop();
		if (comparing() && time !== attempt?.frames[index]?.time) jump(index);
		const rect = attempt?.frames[index]?.rect;
		if (!attempt || !rect) return;
		if (screen.style.transform) {
			fullFrame();
			drawPointer(attempt);
			return;
		}
		const { width, height } = attempt.viewport;
		const x = (100 * (rect.x + rect.width / 2)) / width;
		const y = (100 * (rect.y + rect.height / 2)) / height;
		const scale = Math.min(
			5,
			(0.84 * width) / rect.width,
			(0.84 * height) / rect.height,
		);
		screen.style.transformOrigin = `${x}% ${y}%`;
		screen.style.setProperty("--magnification", String(scale));
		screen.style.transform = `translate(${50 - x}%,${50 - y}%) scale(${scale})`;
		cursor.hidden = true;
		motion.textContent = "Pointer hidden";
		zoom.textContent = "Show full frame";
	};

	function stop() {
		if (!animation) return;
		cancelAnimationFrame(animation);
		animation = 0;
		mediaButton(play, "Play");
		if (attempt) drawPointer(attempt);
		sync();
	}

	function drawPointer(record: GuideAttempt) {
		const {
			pointer,
			viewport: { width, height },
		} = record;
		const i = pointer.findLastIndex((p) => p.time <= time);
		const a = pointer[i];
		const b = pointer[i + 1];
		cursor.hidden = !a;
		if (!a) {
			motion.textContent = pointer.length
				? "Awaiting pointer sample"
				: "No pointer samples";
			return;
		}
		const moving =
			b &&
			b.kind === "move" &&
			b.time - a.time <= 100 &&
			time > a.time &&
			!reduced.matches &&
			(a.x !== b.x || a.y !== b.y);
		const ratio = moving ? (time - a.time) / (b.time - a.time) : 0;
		const x = moving ? a.x + (b.x - a.x) * ratio : a.x;
		const y = moving ? a.y + (b.y - a.y) * ratio : a.y;
		cursor.style.left = `${(100 * x) / width}%`;
		cursor.style.top = `${(100 * y) / height}%`;
		cursor.dataset.kind = a.kind;
		const label = moving
			? "interpolated"
			: a.kind === "down"
				? "pressed"
				: a.kind === "up"
					? "released"
					: "recorded";
		const message = `Pointer · ${label}`;
		if (motion.textContent !== message) motion.textContent = message;
	}

	function gap(reason: string) {
		fullFrame();
		zoom.disabled = true;
		picture.onload = picture.onerror = null;
		picture.removeAttribute("src");
		picture.hidden = highlight.hidden = true;
		unavailable.hidden = false;
		unavailable.textContent = reason;
		changed();
	}

	function showFrame(record: GuideAttempt, at: number) {
		fullFrame();
		zoom.disabled = true;
		const frame = record.frames[at];
		previous.disabled = at <= 0;
		next.disabled = at >= record.frames.length - 1;
		if (!frame) {
			result.textContent = "Before the first check";
			result.removeAttribute("title");
			delete result.dataset.outcome;
			gap(
				`First frame at ${clock(record.frames[0].time)}. Choose Next to jump there.`,
			);
			unavailable.hidden = comparing();
			return;
		}
		const { width, height } = record.viewport;
		const { rect, observationId, outcome } = frame;
		const visible =
			rect &&
			rect.x < width &&
			rect.x + rect.width > 0 &&
			rect.y < height &&
			rect.y + rect.height > 0;
		const assertion = { fail: "Failed", pass: "Passed", pending: "Pending" }[
			outcome
		];
		result.textContent = `Frame ${at + 1} of ${record.frames.length} · ${assertion}${visible ? "" : " · Target unavailable"}`;
		result.title = `Captured at ${clock(frame.time)}`;
		result.dataset.outcome = outcome;
		picture.hidden = highlight.hidden = unavailable.hidden = true;
		picture.alt = `Recorded checkpoint ${observationId}`;
		picture.onload = () => {
			if (picture.naturalWidth !== width || picture.naturalHeight !== height) {
				gap("Frame size differs from the recording. Check this step live.");
				return;
			}
			picture.hidden = false;
			if (visible) {
				zoom.disabled =
					rect.width >= width * 0.84 || rect.height >= height * 0.84;
				highlight.style.left = `${(rect.x * 100) / width}%`;
				highlight.style.top = `${(rect.y * 100) / height}%`;
				highlight.style.width = `${(rect.width * 100) / width}%`;
				highlight.style.height = `${(rect.height * 100) / height}%`;
				highlight.hidden = false;
			}
			changed();
		};
		picture.onerror = () =>
			gap("This frame could not be read. Check this step live.");
		picture.src = `data:image/jpeg;base64,${frame.image}`;
		changed();
	}

	function seek(
		ms: number,
		at = attempt?.frames.findLastIndex((f) => f.time <= ms) ?? -1,
		notify = true,
	) {
		if (!attempt) return;
		time = ms;
		updatePosition(timeline, timecode, ms, duration);
		if (index !== at || !notify) {
			index = at;
			showFrame(attempt, at);
			if (notify && (at >= 0 || player))
				select(attempt.frames[Math.max(0, at)].observationId);
		} else if (reduced.matches && animation) return;
		drawPointer(attempt);
		if (!animation) sync();
	}

	function jump(at: number) {
		stop();
		fullFrame();
		const frame = attempt?.frames[at];
		if (frame) seek(frame.time, at);
	}
	previous.onclick = () => jump(index - 1);
	next.onclick = () => jump(index + 1);
	timeline.oninput = () => {
		stop();
		fullFrame();
		seek(timeline.valueAsNumber);
	};
	play.onclick = () => {
		if (animation) return stop();
		fullFrame();
		if (time >= duration) seek(0);
		const start = performance.now() - time;
		mediaButton(play, "Pause");
		function tick(now: number) {
			seek(Math.min(duration, Math.max(0, now - start)));
			if (time >= duration) stop();
			else animation = requestAnimationFrame(tick);
		}
		animation = requestAnimationFrame(tick);
		sync();
	};
	function motionChange() {
		stop();
		if (attempt && index >= 0 && !screen.style.transform) drawPointer(attempt);
	}
	reduced.addEventListener("change", motionChange);

	function show(record: GuideAttempt | undefined, observationId: string) {
		stop();
		if (record !== attempt) {
			player?.destroy();
			player = undefined;
			scene.hidden = sources.hidden = true;
		}
		attempt = record;
		index = -1;
		const at =
			record?.frames.findIndex((f) => f.observationId === observationId) ?? -1;
		const firstFailure =
			record?.frames.findIndex((frame) => frame.outcome === "fail") ?? -1;
		failure.hidden = firstFailure < 0;
		failure.textContent = `First failure · frame ${firstFailure + 1}`;
		failure.onclick = () => {
			const failed = record?.frames[firstFailure];
			if (!failed) return;
			if (at >= 0) jump(firstFailure);
			else {
				show(record, failed.observationId);
				select(failed.observationId);
			}
		};
		summary.hidden = !record;
		if (record) {
			const { viewport } = record;
			if (at >= 0 && record.rrweb) player ??= sessions?.(scene, record);
			screen.style.setProperty(
				"--ratio",
				String(viewport.width / viewport.height),
			);
		}
		caption.hidden = controls.hidden = !record || at < 0;
		cursor.hidden = true;
		if (!record || at < 0) {
			scene.hidden = sources.hidden = true;
			evidence.textContent = "";
			gap(
				record
					? "No recorded frame for this check. Try another attempt or verify live."
					: "No recording available. Verify this check live.",
			);
			return;
		}
		duration = Math.max(
			record.frames.at(-1)?.time ?? 0,
			record.pointer.at(-1)?.time ?? 0,
		);
		play.disabled = timeline.disabled = !duration;
		timeline.max = String(duration);
		seek(record.frames[at].time, at, false);
	}
	return {
		destroy() {
			show(undefined, "");
			reduced.removeEventListener("change", motionChange);
		},
		ready,
		show,
		stop,
	};
}
