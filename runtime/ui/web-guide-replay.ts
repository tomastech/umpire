import type { GuideAttempt } from "@umpire/contracts/web-guide";

function clock(ms: number) {
	const total = Math.round(ms);
	return `${Math.floor(total / 60000)}:${String(Math.floor(total / 1000) % 60).padStart(2, "0")}.${String(total % 1000).padStart(3, "0")}`;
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
) {
	container.classList.add("guide-replay");
	const summary = add(container, "div", "replay-summary");
	const evidence = add(summary, "span", "replay-source");
	const failure = add(summary, "button", "secondary-action");
	const stage = add(container, "div", "replay-stage");
	const screen = add(stage, "div", "replay-screen");
	const picture = add(screen, "img", "replay-picture");
	const highlight = add(screen, "span", "replay-highlight");
	const cursor = add(screen, "span", "replay-cursor");
	const unavailable = add(stage, "span", "replay-gap");
	unavailable.setAttribute("role", "status");
	const caption = add(container, "div", "replay-caption");
	const result = add(caption, "strong", "replay-result");
	result.setAttribute("role", "status");
	const motion = add(caption, "span", "replay-motion");
	const zoom = add(caption, "button", "secondary-action", "Enlarge target");
	const controls = add(container, "div", "replay-controls");
	const previous = add(controls, "button", "", "Previous");
	const play = add(controls, "button", "primary-action", "Play");
	const next = add(controls, "button", "", "Next");
	previous.setAttribute("aria-label", "Previous frame");
	next.setAttribute("aria-label", "Next frame");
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
	function ready() {
		return (
			!animation &&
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
		motion.textContent = "Virtual cursor · hidden";
		zoom.textContent = "Show full frame";
	};

	function stop() {
		if (!animation) return;
		cancelAnimationFrame(animation);
		animation = 0;
		play.textContent = "Play";
		if (attempt) drawPointer(attempt);
		changed();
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
		const message = `Virtual cursor · ${label}`;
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
			result.textContent = "No frame yet";
			gap("Waiting for the first recorded checkpoint.");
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
		result.textContent = `Frame ${at + 1} of ${record.frames.length} at ${clock(frame.time)} · ${assertion}${visible ? "" : " · Target unavailable"}`;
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
		timeline.value = String(ms);
		timecode.textContent = `${clock(ms)} / ${clock(duration)}`;
		timeline.setAttribute("aria-valuetext", timecode.textContent);
		if (index !== at || !notify) {
			index = at;
			showFrame(attempt, at);
			if (notify && at >= 0) select(attempt.frames[at].observationId);
		} else if (reduced.matches && animation) return;
		drawPointer(attempt);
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
		play.textContent = "Pause";
		function tick(now: number) {
			seek(Math.min(duration, Math.max(0, now - start)));
			if (time >= duration) stop();
			else animation = requestAnimationFrame(tick);
		}
		animation = requestAnimationFrame(tick);
		changed();
	};
	reduced.addEventListener("change", () => {
		stop();
		if (attempt && index >= 0 && !screen.style.transform) drawPointer(attempt);
	});

	function show(record: GuideAttempt | undefined, observationId: string) {
		stop();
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
			const { viewport, browser, retry, status } = record;
			evidence.textContent = `Sampled frames · ${record.project && record.project !== browser ? `${record.project} / ` : ""}${browser} · ${viewport.width} × ${viewport.height} · Attempt ${retry + 1} ${status}`;
			screen.style.setProperty(
				"--ratio",
				String(viewport.width / viewport.height),
			);
		}
		caption.hidden = controls.hidden = !record || at < 0;
		cursor.hidden = true;
		if (!record || at < 0) {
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
	return { ready, show, stop };
}
