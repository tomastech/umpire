export function resizeDrawer(drawer: HTMLDialogElement, handle: HTMLElement) {
	let preferred: number | undefined;
	let offset = 0;
	function resize(requested?: number) {
		const viewport = document.documentElement.clientWidth;
		const min = Math.min(320, Math.round(viewport * 0.875));
		const max = viewport - Math.min(96, Math.round(viewport * 0.075));
		const initial = Math.max(420, viewport / 2);
		const width = Math.round(
			Math.max(min, Math.min(max, requested ?? preferred ?? initial)),
		);
		if (requested !== undefined) preferred = width;
		drawer.style.width = `${width}px`;
		handle.setAttribute("aria-valuemin", String(min));
		handle.setAttribute("aria-valuemax", String(max));
		handle.setAttribute("aria-valuenow", String(width));
		handle.setAttribute("aria-valuetext", `${width} pixels`);
	}
	resize();
	window.addEventListener("resize", () => resize());
	handle.addEventListener("pointerdown", (event) => {
		if (!event.isPrimary || event.button !== 0) return;
		offset = event.clientX - drawer.getBoundingClientRect().left;
		handle.setPointerCapture(event.pointerId);
	});
	handle.addEventListener("pointermove", (event) => {
		if (handle.hasPointerCapture(event.pointerId))
			resize(drawer.getBoundingClientRect().right - event.clientX + offset);
	});
	handle.addEventListener("keydown", (event) => {
		const width = drawer.offsetWidth;
		switch (event.key) {
			case "ArrowLeft":
				resize(width + 16);
				break;
			case "ArrowRight":
				resize(width - 16);
				break;
			case "Home":
				resize(0);
				break;
			case "End":
				resize(window.innerWidth);
				break;
			default:
				return;
		}
		event.preventDefault();
	});
}
