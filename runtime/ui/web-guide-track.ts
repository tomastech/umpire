import type { TargetRect } from "@umpire/contracts/web-guide";

function anchors(a: number, b: number, c: number, d: number, gap: number) {
	if (b <= c) return [b, c];
	if (d <= a) return [a, d];
	const start = Math.max(a, c);
	const end = Math.min(b, d);
	const center = (start + end) / 2;
	const tilt = Math.sign(c + d - a - b) * Math.min((end - start) / 3, gap / 4);
	return [center - tilt, center + tilt];
}

function connector(target: TargetRect, box: DOMRect) {
	if (target.width <= 0 || target.height <= 0) return;
	const left = Math.max(0, target.x - 13);
	const top = Math.max(0, target.y - 13);
	const right = Math.min(innerWidth, target.x + target.width + 13);
	const bottom = Math.min(innerHeight, target.y + target.height + 13);
	if (left >= right || top >= bottom) return;
	const gap = Math.max(
		box.left - right,
		left - box.right,
		box.top - bottom,
		top - box.bottom,
	);
	if (gap < 16) return;
	const [x, u] = anchors(left, right, box.left, box.right, gap);
	const [y, v] = anchors(top, bottom, box.top, box.bottom, gap);
	const distance = Math.hypot(u - x, v - y);
	const dx = (u - x) / distance;
	const dy = (v - y) / distance;
	return {
		distance,
		x1: x + dx * 5,
		x2: u - dx * 7,
		y1: y + dy * 5,
		y2: v - dy * 7,
	};
}

function displacement(
	start: number,
	size: number,
	oldCenter: number,
	viewport: number,
) {
	const from = Math.max(0, Math.min(viewport - size, oldCenter - size / 2));
	return from - start;
}

export function guideTrack(dock: HTMLElement) {
	const ns = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(ns, "svg");
	svg.id = "guide-track";
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("focusable", "false");
	const line = document.createElementNS(ns, "line");
	svg.append(line);
	dock.before(svg);
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const title = dock.querySelector("#title");
	let target: TargetRect | undefined;
	let layout: TargetRect | undefined;
	let visible: DOMRect | undefined;
	let phase = "";
	let motion: Animation | undefined;
	let frame = 0;
	function draw() {
		frame = 0;
		visible = dock.getBoundingClientRect();
		const path =
			target &&
			!dock.matches(
				".paused,.picking,.controlling,[data-phase=complete],[data-phase=blocked],[data-phase=preparing]",
			)
				? connector(target, visible)
				: undefined;
		if (path) {
			for (const key of ["x1", "y1", "x2", "y2"] as const)
				line.setAttribute(key, String(path[key]));
			const short = path.distance < 50;
			svg.toggleAttribute("data-short", short);
			line.style.strokeDashoffset =
				short || reduced.matches
					? String(-((path.distance - 13) % 24) / 2)
					: "";
		}
		svg.toggleAttribute("data-visible", !!path);
		if (motion?.playState === "running") frame = requestAnimationFrame(draw);
	}
	function refresh() {
		cancelAnimationFrame(frame);
		if (!dock.matches(".dock") || !dock.offsetWidth || !dock.offsetHeight) {
			motion?.cancel();
			layout = visible = target = undefined;
			svg.removeAttribute("data-visible");
			return;
		}
		const next = {
			height: dock.offsetHeight,
			width: dock.offsetWidth,
			x: dock.offsetLeft,
			y: dock.offsetTop,
		};
		const state = [
			dock.dataset.phase,
			title?.textContent,
			dock.classList.contains("paused"),
			dock.classList.contains("expanded"),
			dock.classList.contains("controlling"),
		].join("|");
		const resized =
			!layout || layout.width !== next.width || layout.height !== next.height;
		const travel = layout
			? Math.hypot(layout.x - next.x, layout.y - next.y)
			: 0;
		const moved = resized || travel > 0;
		if (reduced.matches) motion?.cancel();
		else if (resized || travel > 12 || phase !== state) {
			motion?.cancel();
			const style = getComputedStyle(dock);
			const duration = Number.parseFloat(
				style.getPropertyValue(moved ? "--motion-expand" : "--motion-feedback"),
			);
			const dx = visible
				? displacement(
						next.x,
						next.width,
						visible.x + visible.width / 2,
						innerWidth,
					)
				: 0;
			const dy = visible
				? displacement(
						next.y,
						next.height,
						visible.y + visible.height / 2,
						innerHeight,
					)
				: 8;
			if (duration > 0)
				motion = dock.animate(
					[
						{
							opacity: layout ? 0.88 : 0.2,
							transform: `translate(${dx}px,${dy}px) scale(${layout ? 0.988 : 0.965})`,
						},
						{ opacity: 1, transform: "none" },
					],
					{ duration, easing: style.getPropertyValue("--motion-ease").trim() },
				);
		}
		phase = state;
		layout = next;
		draw();
	}
	new ResizeObserver(refresh).observe(dock);
	const observer = new MutationObserver(refresh);
	observer.observe(dock, {
		attributeFilter: ["class", "data-phase", "hidden"],
		attributes: true,
	});
	if (title) observer.observe(title, { childList: true });
	reduced.addEventListener("change", refresh);
	return (next?: TargetRect) => {
		target = next;
		refresh();
	};
}
