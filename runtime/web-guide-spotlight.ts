import type {
	GuideStep,
	LiveInspection,
	TargetRect,
} from "@umpire/contracts/web-guide";

export type ActionListener = {
	binding: string | ((ticket: string) => Promise<void>);
	ticket: string;
	event: "click" | "pointermove" | "input" | "keydown";
	expected?: string;
};
export function actionListener(
	planned: GuideStep["action"],
	binding: ActionListener["binding"],
	ticket: string,
): ActionListener {
	if (planned.kind === "press")
		return {
			binding,
			event: "keydown",
			expected: planned.key === "Space" ? " " : planned.key,
			ticket,
		};
	if (planned.kind === "fill")
		return { binding, event: "input", expected: planned.value, ticket };
	return {
		binding,
		event: planned.kind === "click" ? "click" : "pointermove",
		ticket,
	};
}

export function spotlight({
	origin,
	resize,
}: {
	origin: string;
	resize?: string | ((r: TargetRect) => Promise<void>);
}) {
	if (location.origin !== origin) throw new Error("The preview changed.");
	const layer = document.createElement("div");
	layer.inert = true;
	layer.setAttribute("aria-hidden", "true");
	layer.style.cssText =
		"all:initial!important;pointer-events:none!important;display:block!important;position:fixed!important;inset:0!important;overflow:clip!important;contain:strict!important;z-index:2147483647!important";
	const ring = document.createElement("div");
	ring.style.cssText =
		"position:absolute;top:0;left:0;pointer-events:none;border-radius:6px;box-shadow:0 0 0 3px #ffca07,0 0 0 5px #110f0c,0 0 0 200vmax #110f0c66";
	layer.attachShadow({ mode: "closed" }).append(ring);
	const pointer = document.createElement("div");
	pointer.style.cssText =
		"position:absolute;pointer-events:none;filter:drop-shadow(0 2px 2px #110f0c88);transform-origin:top left";
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.setAttribute("width", "30");
	svg.setAttribute("height", "36");
	const arrow = document.createElementNS(svg.namespaceURI, "path");
	arrow.setAttribute("d", "M3 3 L26 19 L16 20 L22 30 L16 33 L10 23 L3 30 Z");
	arrow.setAttribute("fill", "#ffca07");
	arrow.setAttribute("stroke", "#110f0c");
	arrow.setAttribute("stroke-width", "2.5");
	arrow.setAttribute("stroke-linejoin", "round");
	svg.append(arrow);
	const hint = document.createElement("span");
	hint.style.cssText =
		"position:absolute;top:27px;left:18px;border:2px solid #110f0c;border-radius:4px 12px 12px;padding:3px 9px;background:#ffca07;color:#110f0c;font:700 13px/1.3 system-ui;white-space:nowrap";
	pointer.append(svg, hint);
	let frame = 0;
	let watched: Element | undefined;
	let hovered = false;
	let listener: AbortController | undefined;
	function arm(node: Element | Window, action: ActionListener) {
		listener?.abort();
		const controller = new AbortController();
		listener = controller;
		const report =
			typeof action.binding === "function"
				? action.binding
				: (Reflect.get(window, action.binding) as (
						ticket: string,
					) => Promise<void>);
		node.addEventListener(
			action.event,
			(event: Event) => {
				if (!event.isTrusted || location.origin !== origin) return;
				if (
					action.event === "keydown" &&
					(!(event instanceof KeyboardEvent) ||
						event.key !== action.expected ||
						event.repeat ||
						event.isComposing ||
						event.metaKey ||
						event.altKey ||
						event.ctrlKey ||
						event.shiftKey)
				)
					return;
				if (
					action.event === "input" &&
					(event.target !== node ||
						!("value" in node) ||
						node.value !== action.expected)
				)
					return;
				if (
					action.event === "pointermove" &&
					(!(node instanceof Element) || !node.matches(":hover"))
				)
					return;
				controller.abort();
				pointer.remove();
				void report(action.ticket).catch(() => {});
			},
			{ capture: true, passive: true, signal: controller.signal },
		);
	}
	function remember(event: Event) {
		if (event.isTrusted && watched?.matches(":hover")) hovered = true;
	}
	function watch(node?: Element) {
		if (watched === node) return;
		watched?.removeEventListener("pointermove", remember);
		watched = node;
		hovered = false;
		watched?.addEventListener("pointermove", remember, { passive: true });
	}
	function hide() {
		cancelAnimationFrame(frame);
		pointer.remove();
		listener?.abort();
		watch();
		window.removeEventListener("pagehide", hide);
		layer.remove();
	}
	function show(
		node: Element,
		reset: boolean,
		hover?: "track" | "check",
		action?: ActionListener,
	): LiveInspection {
		cancelAnimationFrame(frame);
		pointer.remove();
		if (reset || action) {
			listener?.abort();
			watch();
		}
		const parent = node.closest(":modal,:popover-open") ?? document.body;
		const geometry = () => {
			const r = node.getBoundingClientRect();
			return [
				r.x,
				r.y,
				r.width,
				r.height,
				scrollX,
				scrollY,
				document.documentElement.scrollWidth,
				document.documentElement.scrollHeight,
			].join();
		};
		if (layer.parentElement !== parent) {
			hide();
			const before = geometry(),
				focus = document.activeElement;
			parent.append(layer);
			if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
				layer.animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 180,
					easing: "cubic-bezier(.2,.8,.2,1)",
				});
			window.addEventListener("pagehide", hide, { once: true });
			if (geometry() !== before || document.activeElement !== focus) {
				hide();
				return {
					message:
						"Highlighting affects this layout. Use the instructions without a mask.",
					status: "paused",
				};
			}
		}
		let rect: TargetRect | undefined;
		function position(): string | undefined {
			const { x, y, width, height } = node.getBoundingClientRect();
			const view = window.visualViewport;
			const left = view?.offsetLeft ?? 0,
				top = view?.offsetTop ?? 0;
			const cx = x + width / 2,
				cy = y + height / 2;
			const hit = document.elementFromPoint(cx, cy);
			if (
				!layer.isConnected ||
				!node.isConnected ||
				!node.checkVisibility({
					opacityProperty: true,
					visibilityProperty: true,
				}) ||
				width === 0 ||
				height === 0
			) {
				hide();
				return "The target is hidden. Retry when it is visible.";
			}
			if (
				cx < left ||
				cy < top ||
				cx > left + (view?.width ?? innerWidth) ||
				cy > top + (view?.height ?? innerHeight)
			) {
				hide();
				const direction =
					cy < top
						? "up"
						: cy > top + (view?.height ?? innerHeight)
							? "down"
							: cx < left
								? "left"
								: "right";
				return `Scroll ${direction} to reveal the target.`;
			}
			if (!node.contains(hit)) {
				hide();
				return "The target is covered. Reveal it to continue.";
			}
			const bounds = layer.getBoundingClientRect();
			if (
				Math.abs(bounds.width - document.documentElement.clientWidth) > 1 ||
				Math.abs(bounds.height - document.documentElement.clientHeight) > 1 ||
				Math.abs(bounds.x) > 1 ||
				Math.abs(bounds.y) > 1
			) {
				hide();
				return "This layout clips the highlight. Use the separate instructions.";
			}
			if (
				!rect ||
				rect.x !== x ||
				rect.y !== y ||
				rect.width !== width ||
				rect.height !== height
			) {
				if (rect && resize) {
					const report =
						typeof resize === "function"
							? resize
							: (Reflect.get(window, resize) as (
									r: TargetRect,
								) => Promise<void>);
					void report({ height, width, x, y }).catch(() => {});
				}
				rect = { height, width, x, y };
			}
			ring.style.transform = `translate(${x - bounds.x - 8}px,${y - bounds.y - 8}px)`;
			ring.style.width = `${width + 16}px`;
			ring.style.height = `${height + 16}px`;
			if (action) {
				const above = y + height + 60 > top + (view?.height ?? innerHeight);
				const flip = cx + 140 > left + (view?.width ?? innerWidth);
				pointer.style.left = `${8 + width / 2}px`;
				pointer.style.top = `${8 + (above ? 4 : height - 6)}px`;
				pointer.style.scale =
					hint.style.scale = `${flip ? -1 : 1} ${above ? -1 : 1}`;
			}
			frame = requestAnimationFrame(position);
		}
		const problem = position();
		if (problem) return { message: problem, status: "missing" };
		if (action) {
			arm(node, action);
			hint.textContent =
				action.event === "input"
					? action.expected && action.expected.length <= 10
						? `Type “${action.expected}”`
						: "Type"
					: action.event === "click"
						? "Click"
						: "Hover";
			ring.append(pointer);
			if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
				pointer.animate(
					[
						{ opacity: 0, transform: "translate(-64px,48px)" },
						{ offset: 0.65, opacity: 1, transform: "translate(0,0)" },
						{ offset: 0.82, transform: "scale(.84)" },
						{ transform: "scale(1)" },
					],
					{ duration: 1050, easing: "ease-out" },
				);
		}
		if (hover) watch(node);
		if (hover === "check" && !node.matches(":hover"))
			return hovered
				? {
						message:
							"Hover observed on this control. Return to the preview to see it again.",
						rect,
						status: "ready",
					}
				: {
						message: "Move the pointer over the highlighted control.",
						rect,
						status: "mismatch",
					};
		return { message: "Inspect the highlighted area.", rect, status: "ready" };
	}
	return { arm, hide, show };
}
