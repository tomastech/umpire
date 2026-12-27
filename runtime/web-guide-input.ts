import type { Page } from "@playwright/test";
import type { ProjectInput, WebGuide } from "@umpire/contracts/web-guide";
import {
	guardedPreview,
	ProtectedAction,
	privateSelector,
} from "./web-guide-action.ts";
import { previewRoutes } from "./web-guide-live.ts";

type Point = { x: number; y: number };
type Key = Extract<ProjectInput, { kind: "key" }>;

function blocked(): never {
	throw new ProtectedAction(
		"This input is unavailable in the read-only preview.",
	);
}

function shortcut({ key, shift, control, meta, alt }: Key, editable: boolean) {
	if (alt || (control && meta) || (shift && key === "Delete")) blocked();
	const command = control || meta;
	if (command) {
		if (
			!editable ||
			(shift && /^[aAyY]$/.test(key)) ||
			!/^(?:[azyAZY]|Arrow(?:Left|Right|Up|Down)|Home|End|Backspace|Delete)$/.test(
				key,
			)
		)
			blocked();
		if (key.length === 1) key = key.toLowerCase();
		if (key === "y") return "ControlOrMeta+Shift+z";
	} else if (key === " ") key = "Space";
	else if (
		!/^(?:Enter|Tab|Escape|Space|Arrow(?:Left|Right|Up|Down)|Home|End|Backspace|Delete|PageUp|PageDown)$/.test(
			key,
		) &&
		!(editable && /^[!-~]$/.test(key))
	)
		blocked();
	return `${command ? "ControlOrMeta+" : ""}${shift ? "Shift+" : ""}${key}`;
}

export function manualInput(page: Page, guide: WebGuide) {
	const routes = [...previewRoutes(guide)];
	let held: (Point & { count: number }) | undefined;
	let last: (Point & { time: number }) | undefined;
	let needsFocus = false;
	function checkPage() {
		if (!guardedPreview(page, guide)) blocked();
	}
	async function check(point?: Point, key?: string) {
		checkPage();
		const result = await page.evaluate(
			({ point, key, sensitive, routes }) => {
				const node = point
					? document.elementFromPoint(point.x, point.y)
					: document.activeElement;
				if (!node || node.shadowRoot || node.closest(sensitive))
					return "blocked";
				const label = node.closest("label");
				const control =
					label?.control ??
					node.closest("button, input, select, textarea") ??
					node;
				if (
					control.closest(sensitive) ||
					control.closest(
						":disabled, [inert], [aria-disabled=true], [download], [formaction], [formtarget], button[type=submit], button[type=reset], input[type=submit], input[type=image], input[type=reset], [autocomplete~=username i], [autocomplete~=webauthn i]",
					) ||
					(control instanceof HTMLButtonElement &&
						control.form &&
						control.type !== "button")
				)
					return "blocked";
				const link = node.closest("a[href], area[href]");
				let destination: string | undefined;
				if (link) {
					if (
						!(link instanceof HTMLAnchorElement) ||
						link.hasAttribute("ping") ||
						link.hasAttribute("download")
					)
						return "blocked";
					const target = link.target || document.querySelector("base")?.target;
					if (target && target !== "_self") return "blocked";
					const url = new URL(link.href);
					destination = url.href;
					url.hash = "";
					if (!routes.includes(url.href)) return "blocked";
				}
				if (
					control instanceof HTMLInputElement ||
					control instanceof HTMLTextAreaElement
				) {
					if (
						control.form?.querySelector(
							"input[type=password], [autocomplete~=username i]",
						) ||
						Array.from(control.labels ?? []).some(
							(el) =>
								el.closest(sensitive) ||
								/password|passcode|secret|token|api[ _-]?key|one[ -]time code/i.test(
									el.textContent ?? "",
								),
						)
					)
						return "blocked";
					if (
						control instanceof HTMLInputElement &&
						control.form &&
						key === "Enter" &&
						control.type !== "button"
					)
						return "blocked";
					if (
						control === node &&
						!control.readOnly &&
						(control instanceof HTMLTextAreaElement ||
							["text", "search", "email", "url", "tel", "number"].includes(
								control.type,
							))
					)
						return "editable";
				}
				return destination ? { destination } : "safe";
			},
			{ key, point, routes, sensitive: privateSelector },
		);
		checkPage();
		if (result === "blocked") blocked();
		return result;
	}
	async function settle(target: Awaited<ReturnType<typeof check>>) {
		if (typeof target === "object")
			await page
				.waitForURL(target.destination, {
					timeout: 4000,
					waitUntil: "domcontentloaded",
				})
				.catch(checkPage);
	}
	async function reset() {
		last = undefined;
		if (!held) return;
		held = undefined;
		if (page.isClosed()) return;
		await page.mouse.move(-1, -1);
		await page.mouse.up({ clickCount: 0 });
	}
	function nearby(a: Point, b: Point) {
		return Math.abs(a.x - b.x) <= 3 && Math.abs(a.y - b.y) <= 3;
	}
	async function down(point: Point, count: number) {
		await check(point);
		held = { ...point, count };
		await page.mouse.down({ clickCount: count });
	}
	async function up(point: Point) {
		if (!held) blocked();
		const target = await check(point);
		await page.mouse.up({ clickCount: held.count });
		last =
			held.count === 1 && nearby(held, point)
				? { ...point, time: performance.now() }
				: undefined;
		held = undefined;
		await settle(target);
	}
	async function dispatch(event: ProjectInput) {
		if (event.kind === "key" || event.kind === "text") {
			last = undefined;
			if (held || needsFocus) blocked();
			if (event.kind === "text") {
				if (
					!event.text ||
					event.text.length > 2048 ||
					(await check()) !== "editable"
				)
					blocked();
				await page.keyboard.insertText(event.text);
			} else {
				const target = await check(undefined, event.key);
				await page.keyboard.press(shortcut(event, target === "editable"));
				if (event.key === "Enter") await settle(target);
			}
			return;
		}
		const { x, y } = event;
		const point = { x, y };
		const viewport = page.viewportSize();
		if (
			!Number.isInteger(x) ||
			!Number.isInteger(y) ||
			x < 0 ||
			y < 0 ||
			(viewport && (x >= viewport.width || y >= viewport.height)) ||
			(held && event.kind !== "move" && event.kind !== "up") ||
			(!held && event.kind === "up")
		)
			blocked();
		await check(point);
		await page.mouse.move(x, y);
		switch (event.kind) {
			case "move":
				return;
			case "wheel":
				last = undefined;
				if (
					![event.deltaX, event.deltaY].every(
						(value) => Number.isInteger(value) && Math.abs(value) <= 4096,
					)
				)
					blocked();
				await page.mouse.wheel(event.deltaX, event.deltaY);
				return;
			case "down":
				return down(
					point,
					last && nearby(point, last) && performance.now() - last.time <= 500
						? 2
						: 1,
				);
			case "up":
				return up(point);
			case "click":
			case "double":
				await down(point, 1);
				await up(point);
				if (event.kind === "double") {
					await down(point, 2);
					await up(point);
				}
		}
	}
	return {
		async apply(event: ProjectInput) {
			const pointing =
				event.kind === "click" ||
				event.kind === "down" ||
				event.kind === "up" ||
				event.kind === "double";
			try {
				await dispatch(event);
				if (pointing) needsFocus = false;
			} catch (error) {
				if (pointing) needsFocus = true;
				await reset();
				throw error;
			}
		},
		reset,
	};
}
