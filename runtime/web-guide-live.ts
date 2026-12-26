import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { Frame, JSHandle, Locator, Request } from "@playwright/test";
import type {
	GuideObservation,
	GuideTarget,
	WebGuide,
} from "@umpire/contracts/web-guide";
import { TrackingError } from "./tracking-store.ts";

type TargetRect = { x: number; y: number; width: number; height: number };
type LiveInspection = {
	rect?: TargetRect;
	status: "ready" | "missing" | "ambiguous" | "mismatch" | "paused";
	message: string;
};

type ActionListener = {
	binding: string;
	ticket: string;
	event: "click" | "pointermove" | "input" | "keydown";
	expected?: string;
};

function locate(page: Frame, target: GuideTarget) {
	if (target.by === "testId") return page.getByTestId(target.name);
	if (target.by === "label")
		return page.getByLabel(target.name, { exact: true });
	return page.getByRole(target.role, { exact: true, name: target.name });
}

async function matches(locator: Locator, observation: GuideObservation) {
	const options = { timeout: 800 };
	switch (observation.check) {
		case "focused":
			return locator.evaluate(
				(node) => document.activeElement === node || node.matches(":focus"),
				undefined,
				options,
			);
		case "checked":
			return locator.isChecked(options);
		case "value":
			return (await locator.inputValue(options)) === observation.expected;
		case "text": {
			const texts = await locator.allInnerTexts();
			return texts.length === 1 && texts[0] === observation.expected;
		}
		case "hovered":
		case "visible":
			return true;
	}
}

function spotlight({ origin, resize }: { origin: string; resize?: string }) {
	if (location.origin !== origin) throw new Error("The preview changed.");
	const layer = document.createElement("div");
	layer.inert = true;
	layer.setAttribute("aria-hidden", "true");
	layer.style.cssText =
		"all:initial!important;pointer-events:none!important;display:block!important;position:fixed!important;inset:0!important;overflow:clip!important;contain:strict!important;z-index:2147483647!important";
	const ring = document.createElement("div");
	ring.style.cssText =
		"position:absolute;top:0;left:0;pointer-events:none;border-radius:6px;box-shadow:0 0 0 3px #ffca07,0 0 0 5px #110f0c,0 0 0 200vmax #110f0c88";
	layer.attachShadow({ mode: "closed" }).append(ring);
	let frame = 0;
	let watched: Element | undefined;
	let hovered = false;
	let listener: AbortController | undefined;
	function arm(node: Element | Window, action: ActionListener) {
		listener?.abort();
		const controller = new AbortController();
		listener = controller;
		const report = Reflect.get(window, action.binding) as (
			ticket: string,
		) => Promise<void>;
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
					const report = Reflect.get(window, resize) as (
						r: TargetRect,
					) => Promise<void>;
					void report({ height, width, x, y }).catch(() => {});
				}
				rect = { height, width, x, y };
			}
			ring.style.transform = `translate(${x - bounds.x - 8}px,${y - bounds.y - 8}px)`;
			ring.style.width = `${width + 16}px`;
			ring.style.height = `${height + 16}px`;
			frame = requestAnimationFrame(position);
		}
		const problem = position();
		if (problem) return { message: problem, status: "missing" };
		if (action) arm(node, action);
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

export async function openLive(
	guide: WebGuide,
	options: { root: string; origin: string; build: string; headless?: boolean },
	shell?: string,
) {
	const { origin, build } = options;
	if (shell && new URL(shell).origin === origin)
		throw new TrackingError("The live preview needs its own origin.");
	if (
		origin !== guide.preview.origin ||
		build !== guide.preview.build ||
		build !== guide.revision.head
	)
		throw new TrackingError(
			"Select the approved preview origin and reviewed build.",
		);
	const load = createRequire(resolve(options.root, "package.json"));
	const chromium = () => {
		try {
			return (load("@playwright/test") as typeof import("@playwright/test"))
				.chromium;
		} catch {
			throw new TrackingError(
				"Live guidance needs the component’s Playwright installation. Use the manual review instructions.",
			);
		}
	};
	const browser = await chromium()
		.launch({
			headless: options.headless ?? false,
		})
		.catch(() => {
			throw new TrackingError(
				"Could not start Chromium. Install the component’s browser or use the manual instructions.",
			);
		});
	const page = await browser
		.newPage({ deviceScaleFactor: undefined, viewport: null })
		.catch(async (error) => {
			await browser.close();
			throw error;
		});
	let preview = shell ? undefined : page.mainFrame();
	let current: string | undefined;
	let activeStep: string | undefined;
	const binding = `__${randomUUID().replaceAll("-", "")}`;
	let armed: { stepId: string; ticket: string; done: boolean } | undefined;
	const resize = shell ? `__${randomUUID().replaceAll("-", "")}` : undefined;
	try {
		await page.exposeBinding(binding, ({ frame }, ticket: unknown) => {
			if (frame === preview && armed && armed.ticket === ticket)
				armed.done = true;
		});
		if (resize)
			await page.exposeBinding(resize, async ({ frame }, rect: TargetRect) => {
				if (
					frame !== preview ||
					!verified ||
					page.url() !== shell ||
					!mask ||
					!rect
				)
					return;
				const { x, y, width, height } = rect;
				if (
					![x, y, width, height].every(Number.isFinite) ||
					width <= 0 ||
					height <= 0
				)
					return;
				await page.evaluate(
					(detail) =>
						window.dispatchEvent(new CustomEvent("umpire-target", { detail })),
					{ height, width, x, y },
				);
			});
	} catch (error) {
		await browser.close();
		throw error;
	}
	function performed(stepId: string) {
		return armed?.stepId === stepId && armed.done;
	}
	let verified = false;
	let pending: Request | undefined;
	let approvedDocument: string | undefined;
	let mask: JSHandle<ReturnType<typeof spotlight>> | undefined;
	page.on("request", (request) => {
		if (request.isNavigationRequest() && request.frame() === preview) {
			pending = request;
			approvedDocument = undefined;
			verified = false;
		}
	});
	page.on("response", (response) => {
		if (
			response.request() === pending &&
			response.status() === 200 &&
			new URL(response.url()).origin === origin &&
			response.headers()["x-umpire-build"] === build
		)
			approvedDocument = response.url();
	});
	page.on("requestfailed", (request) => {
		if (pending === request) {
			pending = undefined;
			approvedDocument = undefined;
		}
	});
	async function hide() {
		if (!mask) return;
		const previous = mask;
		mask = undefined;
		await previous.evaluate((layer) => layer.hide()).catch(() => {});
		await previous.dispose().catch(() => {});
	}
	page.on("framenavigated", (frame) => {
		if (frame !== preview) return;
		if (pending) {
			verified = approvedDocument === frame.url().split("#")[0];
			pending = undefined;
			approvedDocument = undefined;
		}
		void hide();
	});
	page.on("framedetached", (frame) => {
		if (frame !== preview) return;
		preview = undefined;
		current = undefined;
		verified = false;
		armed = undefined;
		void hide();
	});
	async function start(journeyId: string) {
		const journey = guide.journeys.find((j) => j.id === journeyId);
		if (!journey) throw new TrackingError("Choose a journey in this guide.");
		const url = new URL(journey.route, origin);
		if (url.origin !== origin)
			throw new TrackingError("The journey must start on the approved origin.");
		armed = undefined;
		await hide();
		current = journeyId;
		verified = false;
		if (shell && !preview && page.url() === shell)
			preview = page
				.mainFrame()
				.childFrames()
				.find((frame) => frame.name() === "umpire-preview");
		if (!preview || (shell && page.url() !== shell)) return;
		await preview
			.goto(url.href, { timeout: 15000, waitUntil: "domcontentloaded" })
			.catch(() => {
				verified = false;
			});
	}
	async function inspect(
		journeyId: string,
		stepId: string,
		observationId?: string,
	): Promise<LiveInspection> {
		const journey = guide.journeys.find((j) => j.id === journeyId);
		const step = journey?.steps.find((s) => s.id === stepId);
		const observation = step?.observations.find((o) => o.id === observationId);
		if (!journey || !step || (observationId !== undefined && !observation))
			throw new TrackingError("Choose a checkpoint in this guide.");
		try {
			if (current !== journeyId) await start(journeyId);
			if (!observation || armed?.stepId !== stepId) armed = undefined;
			const app = preview;
			if (
				!app ||
				!verified ||
				new URL(app.url()).origin !== origin ||
				page.isClosed() ||
				(shell && page.url() !== shell)
			) {
				await hide();
				return {
					message:
						"Check preview access, framing permission and X-Umpire-Build. Restart the journey or review manually.",
					status: "paused",
				};
			}
			const url = new URL(app.url());
			const route =
				journey.steps
					.slice(0, journey.steps.indexOf(step) + (observation ? 1 : 0))
					.findLast((s) => s.route)?.route ?? journey.route;
			if (url.pathname !== new URL(route, origin).pathname) {
				await hide();
				return {
					message: "The expected page is not open yet.",
					status: "mismatch",
				};
			}
			const target =
				observation?.target ??
				("target" in step.action ? step.action.target : undefined);
			let action: ActionListener | undefined;
			if (!observation && step.action.kind !== "observe") {
				const ticket = randomUUID();
				armed = { done: false, stepId, ticket };
				const planned = step.action;
				if (planned.kind === "press")
					action = {
						binding,
						event: "keydown",
						expected: planned.key === "Space" ? " " : planned.key,
						ticket,
					};
				else if (planned.kind === "fill")
					action = { binding, event: "input", expected: planned.value, ticket };
				else
					action = {
						binding,
						event: planned.kind === "click" ? "click" : "pointermove",
						ticket,
					};
			}
			if (!target) {
				await hide();
				if (action) {
					mask = await app.evaluateHandle(spotlight, { origin, resize });
					await mask.evaluate(
						(layer, action) => layer.arm(window, action),
						action,
					);
					if (!verified || app.url() !== url.href)
						throw new Error("The preview changed.");
					activeStep = stepId;
				}
				return { message: step.instruction, status: "ready" };
			}
			const locator = locate(app, target);
			if (shell)
				await locator
					.first()
					.waitFor({ state: "attached", timeout: 1500 })
					.catch(() => {});
			const count = await locator.count();
			if (count !== 1) {
				await hide();
				return count
					? {
							message:
								"More than one target matches. Refine the guide or verify manually.",
							status: "ambiguous",
						}
					: {
							message: "No matching target. Retry or leave this check pending.",
							status: "missing",
						};
			}
			if (!verified || app.url() !== url.href)
				throw new Error("The preview changed.");
			mask ??= await app.evaluateHandle(spotlight, { origin, resize });
			let hover: "track" | "check" | undefined;
			if (observation?.check === "hovered") hover = "check";
			else if (
				!observation &&
				(step.action.kind === "hover" || step.action.kind === "move")
			)
				hover = "track";
			const result = await locator.evaluate(
				(node, { layer, reset, hover, action }) =>
					layer.show(node, reset, hover, action),
				{ action, hover, layer: mask, reset: activeStep !== stepId },
				{ timeout: 800 },
			);
			activeStep = stepId;
			const differs =
				result.status === "ready" &&
				observation &&
				!(await matches(locator, observation));
			if (!verified || app.url() !== url.href)
				throw new Error("The preview changed.");
			if (differs)
				return {
					message: "The highlighted result differs from the expected state.",
					rect: result.rect,
					status: "mismatch",
				};
			return result;
		} catch {
			if (!observation) armed = undefined;
			await hide();
			return {
				message: "The preview changed. Retry once it is ready.",
				status: "paused",
			};
		}
	}
	return {
		close: () => browser.close(),
		hide,
		inspect,
		page,
		performed,
		start,
	};
}
