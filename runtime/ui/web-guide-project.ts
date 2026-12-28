import type {
	ProjectInput,
	ProjectPreview,
	TargetRect,
} from "@umpire/contracts/web-guide";
import { projectInput } from "./web-guide-input.ts";

export function projectSurface(
	send: <T>(input: unknown) => Promise<T>,
	generation: () => number,
	visible: () => boolean,
	display: (value: ProjectPreview, rect?: TargetRect) => void,
) {
	const image = document.getElementById(
		"playwright-preview",
	) as HTMLImageElement;
	const hotspot = document.getElementById(
		"project-target",
	) as HTMLButtonElement;
	const control = document.getElementById("control") as HTMLButtonElement;
	const driver = crypto.randomUUID();
	const events: ProjectInput[] = [];
	let quietUntil = 0;
	const { reset, settled } = projectInput(
		image,
		() =>
			!!current?.image &&
			!image.hidden &&
			current.status !== "watching" &&
			visible(),
		enqueue,
		control,
	);
	let current: ProjectPreview | undefined;
	let timer = 0;
	let pending: Promise<void> | undefined;
	function layout() {
		if (!current) return;
		const { rect } = current;
		let box: TargetRect | undefined;
		if (rect && !image.hidden) {
			const scale = Math.min(
				innerWidth / image.naturalWidth,
				innerHeight / image.naturalHeight,
			);
			box = {
				height: rect.height * scale,
				width: rect.width * scale,
				x: (innerWidth - image.naturalWidth * scale) / 2 + rect.x * scale,
				y: (innerHeight - image.naturalHeight * scale) / 2 + rect.y * scale,
			};
		}
		hotspot.hidden = current.status !== "input" || !box;
		if (box && !hotspot.hidden)
			Object.assign(hotspot.style, {
				height: `${box.height}px`,
				left: `${box.x}px`,
				top: `${box.y}px`,
				width: `${box.width}px`,
			});
		display(current, box);
	}
	window.addEventListener("resize", layout);
	function stop(keepImage = false) {
		clearTimeout(timer);
		reset();
		events.length = 0;
		control.hidden = true;
		image.removeAttribute("data-interactive");
		image.tabIndex = -1;
		current = undefined;
		hotspot.hidden = true;
		if (!keepImage) {
			image.hidden = true;
			image.removeAttribute("src");
		}
	}
	function batch() {
		const paste = events.findIndex((event) => event.kind === "text");
		return events.splice(0, paste < 0 ? 32 : Math.min(32, paste || 1));
	}
	async function update(
		intent:
			| "prepare"
			| "continue"
			| "refresh"
			| "input"
			| "take"
			| "explore"
			| "resume",
		observationId?: string,
	) {
		clearTimeout(timer);
		const request =
			intent === "prepare"
				? {
						action: "prepare",
						colorScheme: matchMedia("(prefers-color-scheme: dark)").matches
							? "dark"
							: "light",
						height: Math.min(1600, Math.max(320, innerHeight)),
						observationId,
						width: Math.min(2560, Math.max(320, innerWidth)),
					}
				: {
						action: "project",
						claim:
							intent === "input" && current?.status !== "manual"
								? current?.observationId
								: undefined,
						driver,
						events: intent === "input" ? batch() : undefined,
						intent,
						settled:
							intent === "refresh" &&
							current?.automatic &&
							settled() &&
							performance.now() >= quietUntil
								? true
								: undefined,
						view: current?.view,
					};
		const next = await send<ProjectPreview>({
			...request,
			generation: generation(),
		});
		if (next.image) {
			if (current?.image !== next.image) {
				image.src = `data:image/jpeg;base64,${next.image}`;
				await image.decode();
			}
			image.hidden = false;
		} else {
			image.hidden = true;
			image.removeAttribute("src");
		}
		const manual = next.status === "manual";
		const entering = manual && current?.status !== "manual";
		const switched =
			current &&
			(current.observationId !== next.observationId ||
				(current.view !== next.view && !next.resumed));
		if (!manual) while (events[0]?.kind === "move") events.shift();
		if (!manual && (switched || !next.image || next.status === "watching")) {
			events.length = 0;
			reset();
		}
		control.hidden = !next.image;
		const label = manual
			? next.automatic
				? "Resume guide"
				: "Hand back"
			: next.status === "watching"
				? "Take control here"
				: "Take control";
		if (control.textContent !== label) control.textContent = label;
		const interactive = !!next.image && next.status !== "watching";
		image.toggleAttribute("data-interactive", interactive);
		image.tabIndex = interactive ? 0 : -1;
		current = next;
		layout();
		if (entering && !next.automatic) image.focus({ preventScroll: true });
		if (next.status !== "paused")
			timer = window.setTimeout(
				refresh,
				next.status === "preparing" ? 65 : manual ? 300 : 850,
			);
	}
	function enqueue(event: ProjectInput) {
		if (
			event.kind === "move" &&
			current?.status !== "manual" &&
			!events.length &&
			settled()
		)
			return;
		if (event.kind !== "move")
			quietUntil =
				performance.now() +
				(event.kind === "key" || event.kind === "text" ? 420 : 180);
		const last = events.at(-1);
		if (event.kind === "move" && last?.kind === "move") events.pop();
		if (
			event.kind === "wheel" &&
			last?.kind === "wheel" &&
			Math.abs(last.deltaX + event.deltaX) <= 4096 &&
			Math.abs(last.deltaY + event.deltaY) <= 4096
		) {
			last.deltaX += event.deltaX;
			last.deltaY += event.deltaY;
			return;
		}
		events.push(event);
		if (!pending) refresh();
	}
	function refresh() {
		if (!current || pending) return;
		if (document.hidden || !visible()) {
			timer = window.setTimeout(refresh, 850);
			return;
		}
		pending = (async () => {
			do {
				try {
					await update(events.length ? "input" : "refresh");
				} catch (error) {
					if (!current?.image) throw error;
					events.length = 0;
					await update("refresh");
				}
			} while (events.length);
		})()
			.catch(() => {
				if (current) {
					events.length = 0;
					control.hidden = true;
					reset();
					current = {
						...current,
						message: "This view has changed. Reopen the check to reconnect.",
						status: "paused",
					};
					image.hidden = true;
					layout();
				}
			})
			.finally(() => {
				pending = undefined;
			});
	}
	return {
		control,
		current: () => current,
		hotspot,
		identity: () =>
			current?.status === "manual" ? { driver, view: current.view } : undefined,
		idle: () => pending,
		async release() {
			const view = current?.view;
			if (view)
				await send({
					action: "project",
					generation: generation(),
					intent: "release",
					view,
				});
			stop();
		},
		stop,
		update,
	};
}
