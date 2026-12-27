import type { TargetRect } from "@umpire/contracts/web-guide";
import type {
	Finding,
	FindingSummary,
	InspectFrame,
	InspectTarget,
	RetainedFinding,
} from "@umpire/contracts/web-guide-inspect";

function contains(rect: TargetRect, x: number, y: number) {
	return (
		x >= rect.x &&
		y >= rect.y &&
		x <= rect.x + rect.width &&
		y <= rect.y + rect.height
	);
}
function annotate(
	image: HTMLImageElement,
	{ x, y, width, height }: TargetRect,
) {
	const canvas = document.createElement("canvas");
	const w = image.naturalWidth,
		h = image.naturalHeight;
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error();
	ctx.drawImage(image, 0, 0);
	const ink = "#110f0c",
		yellow = "#ffca07";
	const scale = Math.max(1, w / 1360);
	const pad = 4 * scale;
	const left = Math.max(pad, x - pad),
		top = Math.max(pad, y - pad);
	const right = Math.min(w - pad, x + width + pad),
		bottom = Math.min(h - pad, y + height + pad);
	ctx.lineJoin = "round";
	for (const [color, weight] of [
		[ink, 7],
		[yellow, 3],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = weight * scale;
		ctx.strokeRect(
			left,
			top,
			Math.max(right - left, 1),
			Math.max(bottom - top, 1),
		);
	}
	const r = 15 * scale;
	const cx = Math.max(r + pad, Math.min(w - r - pad, left + r));
	const cy =
		bottom + 2 * r + pad < h
			? bottom + r + pad
			: Math.max(r + pad, top - r - pad);
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.fillStyle = yellow;
	ctx.fill();
	ctx.strokeStyle = ink;
	ctx.stroke();
	ctx.fillStyle = ink;
	ctx.font = `bold ${17 * scale}px sans-serif`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("1", cx, cy);
	return canvas.toDataURL("image/png");
}

type Options = {
	send: <T>(input: unknown) => Promise<T>;
	days: number;
	dashboard?: string;
	snapshot?: () => Promise<InspectFrame>;
	project?: () => { view: string; driver: string } | undefined;
	generation: number;
	check: string;
	atResult: boolean;
	exploring: boolean;
	instructions: string;
	activity: (status: string) => void;
};
export async function inspectFindings(opts: Options) {
	const el = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
		document.getElementById(id) as T;
	const modal = el<HTMLDialogElement>("inspector"),
		grid = el("inspect-grid"),
		detail = el("inspect-detail"),
		list = el("finding-list"),
		frame = el<HTMLImageElement>("inspect-frame"),
		zones = el("inspect-zones");
	const text = (id: string, value: string) => {
		el(id).textContent = value;
	};
	const note = el<HTMLTextAreaElement>("finding-note"),
		steps = el<HTMLTextAreaElement>("finding-steps"),
		separate = el<HTMLInputElement>("finding-separate");
	const save = el("save-inspect"),
		create = el("create-bug"),
		open = el("open-bug"),
		remove = el("remove-finding"),
		repin = el("repin"),
		back = el("all-findings"),
		close = el("close-inspector");
	const { send, days } = opts;
	let current: RetainedFinding | undefined;
	let pending = false;
	let frameData: InspectFrame | undefined;
	let selected: InspectTarget | undefined;
	const id = crypto.randomUUID();
	const finished = new Promise<void>((resolve) => {
		modal.onclose = () => resolve();
	});
	function run(fn: () => Promise<void>) {
		if (pending) return;
		pending = true;
		modal.setAttribute("aria-busy", "true");
		text("inspect-error", "");
		for (const button of [save, create, open, remove, back, close, repin])
			button.disabled = true;
		void fn()
			.catch(() => {
				text(
					"inspect-error",
					current
						? "Could not update this finding. Check local task access and try again."
						: "Could not save this view. Check the build, storage and sensitive content, then retry.",
				);
			})
			.finally(() => {
				pending = false;
				modal.removeAttribute("aria-busy");
				for (const button of [save, create, open, remove, back, close, repin])
					button.disabled = false;
			});
	}
	function show(entry?: RetainedFinding) {
		const data = entry?.data;
		const target = data?.pin ?? selected;
		if (!target) throw new Error();
		current = entry;
		list.hidden = true;
		grid.hidden = detail.hidden = false;
		zones.hidden = true;
		zones.replaceChildren();
		const task = entry?.task;
		text(
			"inspector-title",
			task
				? `Regression task · ${task.key}`
				: entry
					? "Saved finding"
					: "New finding",
		);
		text(
			"inspect-hint",
			task
				? "The local task includes this image and your reproduction steps."
				: entry
					? "Review the annotation before creating a local task."
					: "Check the image for sensitive content and edit the steps before saving.",
		);
		text("inspect-context", `Pin 1 · ${target.role}`);
		text("inspect-target", target.label);
		if (data) {
			frame.src = `data:image/png;base64,${data.screenshot}`;
			size(data);
			note.value = data.note;
			steps.value = data.steps;
			separate.checked = data.separate;
		}
		frame.alt = `Pin 1 on ${target.label}`;
		note.readOnly = steps.readOnly = separate.disabled = !!entry;
		repin.hidden = save.hidden = !!entry;
		open.hidden = !task || !opts.dashboard;
		create.hidden = !!task;
		back.hidden = remove.hidden = !entry;
		remove.textContent = "Remove finding";
		close.textContent = entry ? "Close" : "Cancel";
		text(
			"inspect-privacy",
			task
				? "Removing this review copy keeps the task and its screenshot."
				: `Saved here for ${days} ${days === 1 ? "day" : "days"}. Creating a task keeps a copy in this project. Your verdict stays unchanged.`,
		);
		if (task && opts.dashboard) {
			const url = new URL(opts.dashboard);
			url.hash = `task=${encodeURIComponent(task.id)}`;
			text("open-bug", `Open task ${task.key}`);
			open.onclick = () => location.assign(url.href);
		}
		modal.scrollTop = 0;
		if (!entry) note.focus();
	}
	function size(data: Pick<InspectFrame, "width" | "height">) {
		const stage = el("inspect-stage");
		const ratio = data.width / data.height;
		stage.style.setProperty("--frame-width", `${ratio * 70}dvh`);
		stage.style.setProperty("--small-frame", `${ratio * 32}dvh`);
	}
	async function pick(data: InspectFrame) {
		frameData = data;
		list.hidden = detail.hidden = true;
		grid.hidden = false;
		zones.replaceChildren();
		zones.hidden = false;
		text("inspector-title", "Inspect");
		text(
			"inspect-hint",
			"Choose an element or a point. Use Tab and Enter to pin a control. Escape cancels.",
		);
		frame.alt = "Frozen preview";
		frame.src = `data:image/jpeg;base64,${data.image}`;
		size(data);
		await frame.decode();
		if (
			frame.naturalWidth !== data.width ||
			frame.naturalHeight !== data.height
		)
			throw new Error();
		function select(pin: InspectTarget) {
			if (pending) return;
			text("inspect-error", "");
			selected = pin;
			frame.src = annotate(frame, pin.rect);
			show();
		}
		for (const pin of data.targets.slice().reverse()) {
			const b = document.createElement("button"),
				r = pin.rect;
			b.type = "button";
			b.className = "inspect-zone";
			b.title = pin.label;
			b.setAttribute("aria-label", `Pin ${pin.label}`);
			b.style.left = `${(100 * r.x) / data.width}%`;
			b.style.top = `${(100 * r.y) / data.height}%`;
			b.style.width = `${(100 * r.width) / data.width}%`;
			b.style.height = `${(100 * r.height) / data.height}%`;
			b.onclick = (e) => {
				if (!e.detail) select(pin);
			};
			zones.append(b);
		}
		zones.onclick = (e) => {
			if (!e.detail || pending) return;
			const box = frame.getBoundingClientRect();
			const x = ((e.clientX - box.x) * data.width) / box.width,
				y = ((e.clientY - box.y) * data.height) / box.height;
			if (data.blocked.some((r) => contains(r, x, y))) {
				text("inspect-error", "Private area. Choose another location.");
				return;
			}
			const pin = data.targets.find((t) => contains(t.rect, x, y));
			const width = Math.min(data.width, 28),
				height = Math.min(data.height, 28);
			select(
				pin ?? {
					label: `Point ${Math.round(x)}, ${Math.round(y)}`,
					rect: {
						height,
						width,
						x: Math.min(data.width - width, Math.max(0, x - width / 2)),
						y: Math.min(data.height - height, Math.max(0, y - height / 2)),
					},
					role: "Point",
				},
			);
		};
	}
	async function all() {
		const entries = await send<FindingSummary[]>({ action: "findings" });
		grid.hidden = true;
		list.hidden = false;
		current = undefined;
		list.replaceChildren();
		text("inspector-title", "Review findings");
		text(
			"inspect-hint",
			entries.length
				? "Open a finding to review its evidence or create a regression task."
				: "No findings saved. Use Inspect in Live preview to pin an issue.",
		);
		for (const entry of entries) {
			const item = document.createElement("button"),
				meta = document.createElement("small");
			item.type = "button";
			item.textContent = entry.note;
			meta.textContent = [
				entry.task?.key ?? "Draft",
				entry.separate ? "Separate" : "Related",
				new Date(entry.created).toLocaleString(),
			].join(" · ");
			item.append(meta);
			item.onclick = () =>
				run(async () =>
					show(
						await send<RetainedFinding>({
							action: "get-finding",
							id: entry.id,
						}),
					),
				);
			list.append(item);
		}
		modal.scrollTop = 0;
	}
	async function submit(promote: boolean) {
		if (!current) {
			if (
				!note.reportValidity() ||
				!steps.reportValidity() ||
				!selected ||
				!frameData
			)
				return;
			const { width, height, pathname } = frameData;
			const data: Finding = {
				atResult: opts.atResult,
				check: opts.check,
				exploring: opts.exploring,
				height,
				id,
				note: note.value.trim(),
				pathname,
				pin: selected,
				screenshot: frame.src.split(",")[1],
				separate: separate.checked,
				steps: steps.value.trim(),
				width,
			};
			await send({
				action: "save-finding",
				data,
				generation: opts.generation,
				project: opts.project?.(),
			});
			opts.activity("Saved to Findings");
			if (!promote) {
				modal.close();
				return;
			}
			current = { created: new Date().toISOString(), data };
			show(current);
		}
		const task = await send<NonNullable<RetainedFinding["task"]>>({
			action: "create-regression-task",
			id: current.data.id,
		});
		opts.activity(`Local task ${task.key} created`);
		show({ ...current, task });
	}
	close.onclick = () => modal.close();
	modal.oncancel = (e) => {
		if (pending) e.preventDefault();
	};
	save.onclick = () => run(() => submit(false));
	create.onclick = () => run(() => submit(true));
	back.onclick = () => run(all);
	remove.onclick = () => {
		if (remove.textContent !== "Remove now") {
			remove.textContent = "Remove now";
			return;
		}
		run(async () => {
			await send({ action: "remove-finding", id: current?.data.id });
			opts.activity("Finding removed");
			await all();
		});
	};
	repin.onclick = () => {
		if (frameData) run(() => pick(frameData as InspectFrame));
	};
	note.value = "";
	steps.value = opts.instructions;
	separate.checked = opts.exploring;
	grid.hidden = list.hidden = true;
	text("inspect-error", "");
	text("inspector-title", opts.snapshot ? "Inspect" : "Review findings");
	text(
		"inspect-hint",
		opts.snapshot ? "Preparing a masked preview…" : "Loading findings…",
	);
	close.textContent = opts.snapshot ? "Cancel" : "Close";
	modal.showModal();
	run(async () => {
		if (opts.snapshot) {
			const frame = await opts.snapshot();
			if (frame.recent?.length) {
				const lines = opts.instructions.split("\n");
				for (const action of frame.recent)
					lines.push(`${lines.length + 1}. ${action}`);
				steps.value = lines.join("\n").slice(0, 4000);
			}
			await pick(frame);
		} else await all();
	});
	await finished;
	frameData = current = selected = undefined;
	steps.value = note.value = "";
	frame.removeAttribute("src");
	zones.onclick = null;
	zones.replaceChildren();
	list.replaceChildren();
}
