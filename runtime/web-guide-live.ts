import { randomUUID } from "node:crypto";
import type { Frame, JSHandle, Locator, Request } from "@playwright/test";
import type {
	GuideObservation,
	GuideStep,
	GuideTarget,
	LiveInspection,
	TargetRect,
	WebGuide,
} from "@umpire/contracts/web-guide";
import { TrackingError } from "./tracking-store.ts";
import {
	browserEnvironment,
	type LoginSession,
	playwright,
} from "./verify-login.ts";
import {
	type ActionListener,
	actionListener,
	spotlight,
} from "./web-guide-spotlight.ts";

export function locate(page: Frame, target: GuideTarget) {
	if (target.by === "testId") return page.getByTestId(target.name);
	if (target.by === "label")
		return page.getByLabel(target.name, { exact: true });
	return page.getByRole(target.role, { exact: true, name: target.name });
}

export function previewRoutes(guide: WebGuide) {
	const routes = new Set<string>();
	for (const journey of guide.journeys) {
		routes.add(new URL(journey.route, guide.preview.origin).href);
		for (const { route } of journey.steps)
			if (route) routes.add(new URL(route, guide.preview.origin).href);
	}
	return routes;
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

export async function openLive(
	guide: WebGuide,
	options: {
		root: string;
		origin: string;
		build: string;
		headless?: boolean;
		readOnly?: boolean;
		login?: LoginSession;
	},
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
	if (
		!!guide.authentication !== !!options.login ||
		(options.login && (!options.readOnly || shell))
	)
		throw new TrackingError(
			"Use a private, read-only preview with the matching test profile.",
		);
	const storageState = options.login?.storage(options.root, origin, guide);
	const browser = await playwright(options.root)
		.chromium.launch({
			env: options.login ? browserEnvironment() : undefined,
			headless: options.headless ?? false,
		})
		.catch(() => {
			throw new TrackingError(
				"Could not start Chromium. Install the component’s browser or use the manual instructions.",
			);
		});
	const page = await browser
		.newPage({
			deviceScaleFactor: undefined,
			storageState,
			viewport: null,
			...(options.readOnly
				? ({ acceptDownloads: false, serviceWorkers: "block" } as const)
				: {}),
		})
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
		await page.exposeBinding(binding, async ({ frame }, ticket: unknown) => {
			if (frame !== preview || !armed || armed.ticket !== ticket || armed.done)
				return;
			armed.done = true;
			if (shell && page.url() === shell)
				await page.evaluate(
					(detail) =>
						window.dispatchEvent(
							new CustomEvent("umpire-performed", { detail }),
						),
					armed.stepId,
				);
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
	async function resultVisible(
		observation: GuideObservation,
		step?: GuideStep,
	) {
		if (!preview || !verifiedPage()) return false;
		try {
			const target = locate(preview, observation.target);
			const visible =
				(await target.count()) === 1 &&
				(await target.evaluate(
					(node, hovered) => {
						const box = node.getBoundingClientRect();
						const x = box.x + box.width / 2;
						const y = box.y + box.height / 2;
						return (
							node.checkVisibility({
								opacityProperty: true,
								visibilityProperty: true,
							}) &&
							node.contains(document.elementFromPoint(x, y)) &&
							(!hovered || node.matches(":hover"))
						);
					},
					observation.check === "hovered",
					{ timeout: 200 },
				));
			if (!visible || !(await matches(target, observation))) return false;
			if (step?.action.kind === "fill" && !step.route) {
				const field = locate(preview, step.action.target);
				if ((await field.inputValue({ timeout: 200 })) !== step.action.value)
					return false;
			}
			return verifiedPage();
		} catch {
			return false;
		}
	}
	async function armManual(step: GuideStep) {
		await hide();
		armed = undefined;
		if (!preview || !verifiedPage() || step.action.kind === "observe") return;
		const target =
			"target" in step.action ? locate(preview, step.action.target) : undefined;
		if (target && (await target.count()) !== 1) return;
		const ticket = randomUUID();
		armed = { done: false, stepId: step.id, ticket };
		const action = actionListener(step.action, binding, ticket);
		mask = await preview.evaluateHandle(spotlight, { origin });
		if (target)
			await target.evaluate(
				(node, { layer, action }) => layer.arm(node, action),
				{ action, layer: mask },
				{ timeout: 800 },
			);
		else
			await mask.evaluate((layer, action) => layer.arm(window, action), action);
	}
	let verified = false;
	const routes = options.readOnly ? previewRoutes(guide) : undefined;
	page.on("crash", () => {
		verified = false;
	});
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
	function verifiedPage() {
		if (!verified || !preview || preview.isDetached() || page.isClosed())
			return false;
		const url = new URL(preview.url());
		return (
			url.origin === origin &&
			(!routes || routes.has(url.origin + url.pathname)) &&
			(url.protocol === "https:" || url.protocol === "http:") &&
			!url.username &&
			!url.password &&
			(!shell || page.url() === shell)
		);
	}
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
		if (options.login && verifiedPage()) await options.login.checkRole(page);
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
			if (shell && app && observation && step.route && performed(stepId))
				await app
					.waitForURL(new URL(step.route, origin).href, {
						timeout: 1500,
						waitUntil: "domcontentloaded",
					})
					.catch(() => {});
			if (!app || !verifiedPage()) {
				await hide();
				return {
					message:
						"Check preview access, framing permission and X-Umpire-Build. Restart the journey or review manually.",
					status: "paused",
				};
			}
			await options.login?.checkRole(page);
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
				action = actionListener(step.action, binding, ticket);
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
			if (options.readOnly && (await locator.isVisible()))
				await locator.scrollIntoViewIfNeeded({ timeout: 800 });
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
		armManual,
		close: () => browser.close(),
		hide,
		inspect,
		page,
		performed,
		resultVisible,
		start,
		verified: verifiedPage,
	};
}
