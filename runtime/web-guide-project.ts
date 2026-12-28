import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { JSHandle } from "@playwright/test";
import {
	checkpoints,
	type LiveInspection,
	type ProjectCommand,
	type ProjectPreview,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { inspectFrame } from "@umpire/contracts/web-guide-inspect";
import type { LoginSession } from "./verify-login.ts";
import {
	guardPreview,
	ProtectedAction,
	performStep,
	privateSelector,
	RequiresUser,
	verifySignedInRoutes,
} from "./web-guide-action.ts";
import { manualInput } from "./web-guide-input.ts";
import { locate, openLive, previewRoutes } from "./web-guide-live.ts";
import { exploration, inspectTargets, maskStyle } from "./web-guide-targets.ts";

class InvalidCommand extends Error {}

export function projectPreview(
	guide: WebGuide,
	root: string,
	stop: string,
	login?: LoginSession,
	authorized = new Set<string>(),
) {
	const points = checkpoints(guide);
	const target = points.find((c) => c.observation.id === stop);
	if (!target) throw new Error("Unknown project check.");
	const { journey } = target;
	const first = points.findIndex((c) => c.journey === journey);
	const last = points.indexOf(target);
	const viewers = new Set<string>();
	let index = first;
	let live: Awaited<ReturnType<typeof openLive>> | undefined;
	let denied = () => true;
	let view: string = randomUUID();
	let phase: "setup" | "input" | "result" = "setup";
	let owner: string | undefined;
	let automatic = false;
	let changed = false;
	let input: ReturnType<typeof manualInput> | undefined;
	let trail: JSHandle<ReturnType<typeof exploration>> | undefined;
	async function endTrail() {
		const previous = trail;
		trail = undefined;
		if (!previous) return;
		await previous.evaluate((log) => log.stop()).catch(() => {});
		await previous.dispose().catch(() => {});
	}
	let warning = "";
	let ready = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let ended = false;
	function extend() {
		clearTimeout(timer);
		timer = setTimeout(close, 10 * 60_000);
		timer.unref();
	}
	function rotate() {
		viewers.add(view);
		view = randomUUID();
	}
	function close() {
		clearTimeout(timer);
		viewers.clear();
		ended = true;
		ready = false;
		owner = input = undefined;
		trail = undefined;
		automatic = false;
		warning = "";
		void live?.close().catch(() => {});
		live = undefined;
	}
	function paused(message: string): ProjectPreview {
		close();
		return {
			message,
			observationId: points[index].observation.id,
			status: "paused",
			view,
		};
	}
	function current() {
		if (!live || denied() || !live.verified())
			throw new Error("Preview unavailable.");
		return live;
	}
	async function checkBuild() {
		const location = current().page.url();
		const url = new URL(location);
		url.search = url.hash = "";
		if (!previewRoutes(guide).has(url.href))
			throw new Error("Unverified route.");
		if (login) {
			await login.checkRole(current().page);
			if (
				!(await login.build(url, guide.head)) ||
				current().page.url() !== location
			)
				throw new Error("The preview changed.");
			return;
		}
		const response = await fetch(url, {
			cache: "no-store",
			credentials: "omit",
			redirect: "error",
			signal: AbortSignal.timeout(4000),
		});
		void response.body?.cancel();
		if (
			response.status !== 200 ||
			response.headers.get("X-Umpire-Build") !== guide.head ||
			current().page.url() !== location
		)
			throw new Error("The preview changed.");
	}
	async function inspect(settle: boolean) {
		const browser = current();
		const { observation, step } = points[index];
		const until = Date.now() + 2500;
		let result: LiveInspection;
		do {
			result = await browser.inspect(
				journey.id,
				step.id,
				phase === "input" ? undefined : observation.id,
			);
			if (
				!settle ||
				!["missing", "mismatch"].includes(result.status) ||
				Date.now() >= until
			)
				break;
			await delay(80);
		} while (!denied());
		if (result.status === "paused" || denied()) throw new Error();
		if (
			phase !== "input" &&
			result.status === "ready" &&
			(await locate(browser.page.mainFrame(), observation.target).evaluate(
				(el, selector) => !!el.closest(selector),
				privateSelector,
			))
		)
			throw new ProtectedAction();
		return result;
	}
	async function frame(
		status: ProjectPreview["status"],
		message = "",
		rect?: LiveInspection["rect"],
		style?: string,
	): Promise<ProjectPreview> {
		const { page } = current();
		await login?.checkRole(page);
		const url = page.url();
		const rootElement = await page.evaluateHandle(
			() => document.documentElement,
		);
		try {
			const image = await page.screenshot({
				caret: owner ? "initial" : "hide",
				mask: [page.locator(privateSelector)],
				quality: 86,
				scale: "css",
				style,
				timeout: 2500,
				type: "jpeg",
			});
			if (
				image.length > 3 * 1024 * 1024 ||
				current().page.url() !== url ||
				!(await rootElement.evaluate((el) => el.isConnected))
			)
				throw new Error();
			ready = status === "ready";
			return {
				automatic: (automatic && status === "manual") || undefined,
				image: image.toString("base64"),
				message,
				observationId: points[index].observation.id,
				rect,
				status,
				view,
			};
		} finally {
			await rootElement.dispose().catch(() => {});
		}
	}
	function failure(error: unknown) {
		if (denied() && live)
			return paused(
				"The preview requested access outside this read-only run. Continue manually.",
			);
		if (error instanceof ProtectedAction)
			return paused(
				"This step needs a private or protected control. Continue manually.",
			);
		return paused(
			"Playwright could not verify this step. Check the preview and build, or continue manually.",
		);
	}
	function manualFrame(driver?: string) {
		if (driver !== owner)
			return frame("watching", "Another view is controlling this page.");
		return frame(
			"manual",
			warning ||
				(phase === "result"
					? automatic
						? points[index].observation.question
						: ""
					: points[index].step.instruction +
						(phase === "input"
							? " Completing it also allows the independent check."
							: "")),
		);
	}
	async function progress() {
		await current().hide();
		return frame("preparing", points[index].step.instruction);
	}
	async function result(settle: boolean): Promise<ProjectPreview> {
		const checked = await inspect(settle);
		if (phase === "input")
			return frame(
				"input",
				checked.status === "ready"
					? "Use the highlighted control or Continue to allow this step for this review."
					: checked.message,
				checked.rect,
			);
		if (checked.status !== "ready")
			return frame("mismatch", checked.message, checked.rect);
		if (index === last) return frame("ready", "", checked.rect);
		const previous = points[index++].step;
		if (points[index].step === previous) return result(true);
		phase = "setup";
		return progress();
	}
	async function advance(allowed = false, completed = false) {
		const { step } = points[index];
		if (!completed) {
			try {
				await performStep(current(), journey, step, {
					closed: () => ended,
					denied,
					manual: allowed,
				});
			} catch (error) {
				if (error instanceof ProtectedAction || denied() || !live?.verified())
					throw error;
				phase = "input";
				if (!(error instanceof RequiresUser))
					return frame(
						"input",
						"Complete this step in the preview or restore the page to try again.",
					);
				return result(false);
			}
		}
		if (allowed) authorized.add(step.id);
		phase = "result";
		if (step === points[last].step) index = last;
		return result(true);
	}
	async function refresh(driver?: string) {
		if (owner) return manualFrame(driver);
		return phase === "setup" ? advance() : result(false);
	}
	async function take(driver: string, direct: boolean) {
		if (!input) throw new InvalidCommand("No active preview.");
		await endTrail();
		await checkBuild();
		await input.reset();
		if (!owner) {
			changed = !ready;
			if (phase === "result") await current().hide();
			else await current().armManual(points[index].step);
		}
		rotate();
		extend();
		automatic = direct;
		owner = driver;
		warning = "";
	}
	async function resume() {
		await endTrail();
		await input?.reset();
		await checkBuild();
		owner = undefined;
		automatic = false;
		rotate();
		extend();
		if (phase !== "result" && current().performed(points[index].step.id))
			return advance(phase === "input", true);
		return refresh();
	}
	async function completed() {
		const { step } = points[index];
		const pending = phase !== "result" && step.action.kind !== "observe";
		if (pending && !current().performed(step.id)) return false;
		const point = step === points[last].step ? points[last] : points[index];
		const matches = await current().resultVisible(
			point.observation,
			pending ? step : undefined,
		);
		if (!matches) changed = true;
		return matches && (pending || changed);
	}
	async function drive(request: ProjectCommand) {
		const { view: ticket, driver, intent } = request;
		if (
			intent === "refresh" &&
			live &&
			(ticket === view || viewers.has(ticket))
		) {
			if (
				automatic &&
				owner &&
				owner === driver &&
				ticket === view &&
				request.intent === "refresh" &&
				request.settled &&
				!warning &&
				(await completed())
			)
				return { ...(await resume()), resumed: true };
			return refresh(driver);
		}
		if (view !== ticket) throw new InvalidCommand("Stale preview.");
		if (intent === "refresh")
			return paused("This preview expired. Replay setup to resume.");
		if ((intent === "take" || intent === "explore") && input) {
			await take(driver, false);
			if (intent === "explore")
				trail = await current().page.evaluateHandle(
					exploration,
					privateSelector,
				);
			return manualFrame(driver);
		}
		if (request.intent === "input" && request.claim) {
			if (
				owner ||
				request.claim !== points[index].observation.id ||
				request.events[0].kind === "move"
			)
				throw new InvalidCommand("The preview changed.");
			await take(request.driver, true);
		}
		if (owner) {
			if (!input || owner !== driver)
				throw new InvalidCommand("Inactive controller.");
			if (request.intent === "input") {
				if (!request.claim) await checkBuild();
				extend();
				warning = "";
				try {
					const { step } = points[index];
					if (
						automatic &&
						!request.claim &&
						phase !== "result" &&
						!current().performed(step.id)
					)
						await current().armManual(step);
					for (const event of request.events) {
						current();
						await input.apply(event);
					}
					if (automatic && phase === "result" && !changed) await completed();
				} catch (error) {
					if (!(error instanceof ProtectedAction)) throw error;
					warning =
						"Restricted in this preview. Click a public control to continue.";
				}
				return manualFrame(driver);
			}
			if (intent !== "resume")
				throw new InvalidCommand("Hand back control first.");
			return resume();
		}
		if (intent === "release") {
			close();
			return {};
		}
		if (intent !== "continue" || phase !== "input" || !live)
			throw new InvalidCommand("No pending action.");
		await checkBuild();
		rotate();
		extend();
		return advance(true);
	}
	return {
		authorized,
		close,
		async control(request: ProjectCommand) {
			try {
				return await drive(request);
			} catch (error) {
				if (error instanceof InvalidCommand) throw error;
				return failure(error);
			}
		},
		owns(ticket: string, driver: string) {
			return !!live && view === ticket && owner === driver;
		},
		async snapshot(ticket: string, driver: string) {
			if (!owner || owner !== driver || view !== ticket || !live)
				throw new InvalidCommand("Inactive preview.");
			await checkBuild();
			const { page } = current();
			const path = new URL(page.url()).pathname;
			const fields = await page.evaluate(inspectTargets, privateSelector);
			const style = await maskStyle(page, journey);
			const { image } = await frame("manual", "", undefined, style);
			if (
				style !== (await maskStyle(page, journey)) ||
				path !== new URL(current().page.url()).pathname ||
				JSON.stringify(fields) !==
					JSON.stringify(await page.evaluate(inspectTargets, privateSelector))
			)
				throw new InvalidCommand("The preview changed.");
			extend();
			const recent = await trail?.evaluate((log) => log.recent).catch(() => []);
			return inspectFrame.parse({ ...fields, image, pathname: path, recent });
		},
		async start(
			viewport: { width: number; height: number },
			colorScheme: "dark" | "light",
		) {
			if (live) {
				try {
					return await refresh();
				} catch (error) {
					return failure(error);
				}
			}
			index = first;
			phase = "setup";
			if (!login) authorized.clear();
			view = randomUUID();
			ended = false;
			try {
				const browser = await openLive(guide, {
					...guide.preview,
					headless: true,
					login,
					readOnly: true,
					root,
				});
				if (ended) {
					await browser.close();
					throw new Error();
				}
				live = browser;
				extend();
				const { page } = browser;
				page.setDefaultTimeout(4000);
				await page.setViewportSize(viewport);
				await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
				denied = await guardPreview(page, guide);
				await browser.start(journey.id);
				input = manualInput(page, guide);
				return await progress();
			} catch (error) {
				return failure(error);
			}
		},
		async validate(ticket: string, id: string, confirm: boolean) {
			if (
				view !== ticket ||
				id !== points[index].observation.id ||
				!live ||
				owner ||
				phase !== "result"
			)
				throw new Error("Stale preview.");
			if (!confirm) return;
			if (!ready || id !== stop) throw new Error("Recheck this result first.");
			try {
				await checkBuild();
				if (login)
					await verifySignedInRoutes(guide, root, login, [
						current().page.url(),
					]);
				if ((await inspect(false)).status !== "ready")
					throw new Error("The result changed.");
			} catch (error) {
				close();
				throw error;
			}
		},
	};
}
