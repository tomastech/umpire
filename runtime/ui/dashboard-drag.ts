export function attachBoardDrag(
	board: HTMLElement,
	persist: (id: string, destination: string) => Promise<void>,
) {
	let cancel: (() => void) | undefined;
	let busy = false;
	let lastDragged: string | undefined;
	board.addEventListener(
		"click",
		(event) => {
			if (!lastDragged || !(event.target instanceof Element)) return;
			if (
				event.target.closest<HTMLElement>("[data-item]")?.dataset.item ===
				lastDragged
			) {
				event.preventDefault();
				event.stopImmediatePropagation();
			}
			lastDragged = undefined;
		},
		true,
	);
	board.addEventListener("pointerdown", (initial) => {
		if (
			busy ||
			cancel ||
			!initial.isPrimary ||
			initial.button !== 0 ||
			!(initial.target instanceof Element)
		)
			return;
		lastDragged = undefined;
		const hit = initial.target.closest<HTMLButtonElement>(
			"button[data-movable]",
		);
		if (!hit?.dataset.item) return;
		const card: HTMLButtonElement = hit;
		if (initial.pointerType === "touch" && !initial.target.closest(".grip"))
			return;
		const id = hit.dataset.item;
		const pointerId = initial.pointerId;
		const start = card.getBoundingClientRect();
		const owner = card.closest<HTMLElement>("[data-owner]")?.dataset.owner;
		let x = initial.clientX;
		let y = initial.clientY;
		let clone: HTMLElement | undefined;
		let target: HTMLElement | undefined;
		let frame = 0;
		const placeholder = document.createElement("div");
		placeholder.className = "drop-slot";
		function dropTarget(x: number, y: number) {
			const cell = document
				.elementFromPoint(x, y)
				?.closest<HTMLElement>(
					".lane[data-destination], .day[data-destination]",
				);
			return cell &&
				board.contains(cell) &&
				cell.dataset.owner === owner &&
				cell.dataset.destination !== card.dataset.destination
				? cell
				: undefined;
		}
		function frameUpdate() {
			if (!clone) return;
			const clip = board.getBoundingClientRect();
			if (y > clip.top && y < clip.bottom && x > clip.left && x < clip.right) {
				const edge = 34;
				if (x > clip.right - edge) board.scrollLeft += 9;
				else if (x < clip.left + edge) board.scrollLeft -= 9;
				if (y > innerHeight - edge) window.scrollBy(0, 9);
				else if (y < edge) window.scrollBy(0, -9);
			}
			clone.style.transform = `translate3d(${x - initial.clientX + start.left}px,${y - initial.clientY + start.top}px,0) scale(1.025)`;
			const next = dropTarget(x, y);
			if (target !== next) {
				target?.classList.remove("drop-ready");
				placeholder.remove();
				target = next;
				if (target) {
					placeholder.textContent = `Move to ${target.dataset.label}`;
					target.append(placeholder);
					target.classList.add("drop-ready");
				}
			}
			frame = requestAnimationFrame(frameUpdate);
		}
		function move(event: PointerEvent) {
			if (event.pointerId !== pointerId) return;
			x = event.clientX;
			y = event.clientY;
			if (!clone) {
				if (Math.hypot(x - initial.clientX, y - initial.clientY) < 5) return;
				clone = card.cloneNode(true) as HTMLElement;
				clone.removeAttribute("data-item");
				clone.classList.add("drag-ghost");
				clone.setAttribute("aria-hidden", "true");
				clone.inert = true;
				clone.style.width = `${start.width}px`;
				document.body.append(clone);
				card.classList.add("drag-source");
				card.setPointerCapture(pointerId);
				frameUpdate();
			}
			event.preventDefault();
		}
		function cleanup() {
			cancelAnimationFrame(frame);
			if (card.hasPointerCapture(pointerId))
				card.releasePointerCapture(pointerId);
			if (clone) {
				lastDragged = id;
				window.setTimeout(() => {
					if (lastDragged === id) lastDragged = undefined;
				}, 0);
			}
			clone?.remove();
			card.classList.remove("drag-source");
			placeholder.remove();
			target?.classList.remove("drop-ready");
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
			window.removeEventListener("pointercancel", abort);
			window.removeEventListener("blur", cleanup);
			window.removeEventListener("keydown", onEscape);
			cancel = undefined;
		}
		function onEscape(event: KeyboardEvent) {
			if (event.key === "Escape") cleanup();
		}
		function abort(event: PointerEvent) {
			if (event.pointerId === pointerId) cleanup();
		}
		async function up(event: PointerEvent) {
			if (event.pointerId !== pointerId) return;
			const destination =
				clone && dropTarget(event.clientX, event.clientY)?.dataset.destination;
			const release = clone?.getBoundingClientRect();
			cleanup();
			if (!destination || !release) return;
			busy = true;
			try {
				await persist(id, destination);
				const next = board.querySelector<HTMLElement>(
					`[data-item="${CSS.escape(id)}"]`,
				);
				if (!next) return;
				const motion = getComputedStyle(next);
				const duration = Number.parseFloat(
					motion.getPropertyValue("--motion-expand"),
				);
				if (!duration) return;
				const end = next.getBoundingClientRect();
				next.animate(
					[
						{
							transform: `translate(${release.left - end.left}px,${release.top - end.top}px) scale(1.025)`,
						},
						{ transform: "none" },
					],
					{ duration, easing: motion.getPropertyValue("--motion-ease").trim() },
				);
			} finally {
				busy = false;
			}
		}
		cancel = cleanup;
		window.addEventListener("pointermove", move, { passive: false });
		window.addEventListener("pointerup", up);
		window.addEventListener("pointercancel", abort);
		window.addEventListener("blur", cleanup);
		window.addEventListener("keydown", onEscape);
	});
	return () => cancel?.();
}
