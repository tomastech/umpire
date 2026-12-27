import type { ProjectInput } from "@umpire/contracts/web-guide";

type Point = { x: number; y: number };
const editing = new Set([
	"ArrowLeft",
	"ArrowRight",
	"ArrowUp",
	"ArrowDown",
	"Home",
	"End",
	"PageUp",
	"PageDown",
	"Backspace",
	"Delete",
]);

export function projectInput(
	image: HTMLImageElement,
	active: () => boolean,
	enqueue: (event: ProjectInput) => void,
	controls: HTMLButtonElement,
) {
	if (!image.hasAttribute("tabindex")) image.tabIndex = -1;
	let pointer: { id: number; last: Point; tap: boolean } | undefined;
	let composing = false;
	function coordinates(event: MouseEvent, clamp = false) {
		const { naturalWidth: width, naturalHeight: height } = image;
		const rect = image.getBoundingClientRect();
		if (!width || !height || !rect.width || !rect.height) return;
		const scale = Math.min(rect.width / width, rect.height / height);
		const x =
			(event.clientX - rect.left - (rect.width - width * scale) / 2) / scale;
		const y =
			(event.clientY - rect.top - (rect.height - height * scale) / 2) / scale;
		if (!clamp && (x < 0 || y < 0 || x >= width || y >= height)) return;
		return {
			point: {
				x: Math.max(0, Math.min(width - 1, Math.floor(x))),
				y: Math.max(0, Math.min(height - 1, Math.floor(y))),
			},
			scale,
		};
	}
	function release() {
		const previous = pointer;
		pointer = undefined;
		if (previous && image.hasPointerCapture(previous.id))
			image.releasePointerCapture(previous.id);
	}
	function cancel() {
		if (pointer && !pointer.tap && active())
			enqueue({ kind: "up", ...pointer.last });
		release();
	}
	image.addEventListener("pointerdown", (event) => {
		if (
			!event.isTrusted ||
			!event.isPrimary ||
			event.button !== 0 ||
			pointer ||
			!active()
		)
			return;
		const position = coordinates(event);
		if (!position) return;
		event.preventDefault();
		image.focus({ preventScroll: true });
		image.setPointerCapture(event.pointerId);
		pointer = {
			id: event.pointerId,
			last: position.point,
			tap: event.pointerType === "touch",
		};
		if (!pointer.tap) enqueue({ kind: "down", ...pointer.last });
	});
	image.addEventListener("pointermove", (event) => {
		if (!event.isTrusted || !event.isPrimary || !active()) return;
		if (
			pointer
				? pointer.id !== event.pointerId
				: event.buttons || event.pointerType === "touch"
		)
			return;
		const position = coordinates(event, !!pointer);
		if (!position) return;
		const { point, scale } = position;
		if (pointer?.tap) {
			if (
				Math.hypot(point.x - pointer.last.x, point.y - pointer.last.y) * scale <
				6
			)
				return;
			pointer.tap = false;
			enqueue({ kind: "down", ...pointer.last });
		}
		if (pointer) pointer.last = point;
		enqueue({ kind: "move", ...point });
	});
	image.addEventListener("pointerup", (event) => {
		if (!event.isTrusted || pointer?.id !== event.pointerId) return;
		const { tap, last } = pointer;
		release();
		if (!active()) return;
		const point = coordinates(event, !tap)?.point;
		if (point || !tap)
			enqueue({ kind: tap ? "click" : "up", ...(point ?? last) });
	});
	for (const type of ["pointercancel", "lostpointercapture"] as const) {
		image.addEventListener(type, (event) => {
			if (event.isTrusted && pointer?.id === event.pointerId) cancel();
		});
	}
	image.addEventListener(
		"wheel",
		(event) => {
			if (
				!event.isTrusted ||
				!active() ||
				pointer ||
				event.ctrlKey ||
				event.metaKey
			)
				return;
			const position = coordinates(event);
			if (!position) return;
			event.preventDefault();
			const unit =
				event.deltaMode === WheelEvent.DOM_DELTA_PAGE
					? image.naturalHeight
					: event.deltaMode === WheelEvent.DOM_DELTA_LINE
						? 16
						: 1 / position.scale;
			const delta = (n: number) =>
				Math.max(-4096, Math.min(4096, Math.round(n * unit)));
			const deltaX = delta(event.deltaX);
			const deltaY = delta(event.deltaY);
			if (deltaX || deltaY)
				enqueue({ kind: "wheel", ...position.point, deltaX, deltaY });
		},
		{ passive: false },
	);
	const focused = () => active() && document.activeElement === image;
	function insert(text: string) {
		const value = text.slice(0, 2048).replace(/[\uD800-\uDBFF]$/, "");
		if (!pointer && value) enqueue({ kind: "text", text: value });
	}
	image.addEventListener("paste", (event) => {
		if (!event.isTrusted || !focused()) return;
		event.preventDefault();
		insert(event.clipboardData?.getData("text/plain") ?? "");
	});
	image.addEventListener("compositionstart", (event) => {
		if (event.isTrusted && focused()) composing = true;
	});
	image.addEventListener("compositionend", (event) => {
		if (!event.isTrusted || !composing) return;
		composing = false;
		if (focused()) insert(event.data);
	});
	image.addEventListener("keydown", (event) => {
		if (!event.isTrusted || !focused()) return;
		event.stopPropagation();
		const {
			key,
			shiftKey: shift,
			ctrlKey: control,
			metaKey: meta,
			altKey: alt,
		} = event;
		if (event.isComposing || composing || key === "Dead" || key === "Process")
			return;
		if (key === "Escape" && shift) {
			event.preventDefault();
			(controls.offsetWidth
				? controls
				: document.getElementById("pause")
			)?.focus({ preventScroll: true });
			return;
		}
		if (pointer) return;
		const printable = Array.from(key).length === 1;
		if (
			printable &&
			(event.getModifierState("AltGraph") || key.charCodeAt(0) > 126)
		) {
			event.preventDefault();
			insert(key);
			return;
		}
		if (alt || (control && meta)) return;
		if (control || meta) {
			if (
				key.startsWith("Page") ||
				(!editing.has(key) && !/^[ayz]$/i.test(key))
			)
				return;
		} else if (
			!printable &&
			!editing.has(key) &&
			!["Tab", "Enter", "Escape"].includes(key)
		)
			return;
		event.preventDefault();
		enqueue({ alt, control, key, kind: "key", meta, shift });
	});
	image.addEventListener("blur", () => {
		composing = false;
		cancel();
	});
	return {
		reset() {
			composing = false;
			release();
		},
		settled: () => !composing && !pointer,
	};
}
