import { setTimeout as delay } from "node:timers/promises";
import type { ElementHandle, Page } from "@playwright/test";
import type {
	GuideJourney,
	GuideStep,
	TargetRect,
	WebGuide,
} from "@umpire/contracts/web-guide";
import type { LoginSession } from "./verify-login.ts";
import { locate, openLive, previewRoutes } from "./web-guide-live.ts";

const previews = new WeakMap<Page, (guide: WebGuide) => boolean>();

export async function verifySignedInRoutes(
	guide: WebGuide,
	root: string,
	login: LoginSession,
	routes: Iterable<string>,
) {
	const live = await openLive(guide, {
		...guide.preview,
		headless: true,
		login,
		readOnly: true,
		root,
	});
	try {
		const denied = await guardPreview(live.page, guide);
		live.page.setDefaultTimeout(4000);
		for (const route of routes) {
			await live.page.goto(route, { waitUntil: "domcontentloaded" });
			await login.checkRole(live.page);
			if (
				denied() ||
				!guardedPreview(live.page, guide) ||
				live.page.url() !== route
			)
				throw new Error("The signed-in preview changed.");
		}
	} finally {
		await live.close();
	}
}

export function guardedPreview(page: Page, guide: WebGuide) {
	return !page.isClosed() && previews.get(page)?.(guide) === true;
}

export async function guardPreview(page: Page, guide: WebGuide) {
	let denied = false;
	let approvedDocument = false;
	const { origin } = guide.preview;
	const documents = previewRoutes(guide);
	page.on("request", (request) => {
		if (request.isNavigationRequest() && request.frame() === page.mainFrame())
			approvedDocument = false;
	});
	const context = page.context();
	context.on("page", (popup) => {
		denied = true;
		void popup.close().catch(() => {});
	});
	page.on("download", (download) => {
		denied = true;
		void download.cancel().catch(() => {});
	});
	page.on("filechooser", () => {
		denied = true;
	});
	page.on("dialog", (dialog) => {
		denied = true;
		void dialog.dismiss().catch(() => {});
	});
	await context.routeWebSocket("**/*", (socket) => {
		denied = true;
		void socket.close();
	});
	await context.route("**/*", async (route) => {
		try {
			const request = route.request();
			const url = new URL(request.url());
			if (
				!denied &&
				!url.username &&
				!url.password &&
				url.origin === origin &&
				request.method() === "GET" &&
				request.frame() === page.mainFrame() &&
				(!request.isNavigationRequest() || documents.has(url.href))
			) {
				const response = await route.fetch({ maxRedirects: 0, timeout: 4000 });
				const approved = request.isNavigationRequest()
					? response.status() === 200 &&
						response.headers()["x-umpire-build"] === guide.preview.build
					: response.status() < 300 || response.status() >= 400;
				if (!denied && approved) {
					if (request.isNavigationRequest()) approvedDocument = true;
					return await route.fulfill({ response });
				}
			}
		} catch {}
		denied = true;
		await route.abort().catch(() => {});
	});
	previews.set(page, (plan) => {
		if (!approvedDocument || denied || guide.guideId !== plan.guideId)
			return false;
		const url = new URL(page.url());
		url.search = url.hash = "";
		return documents.has(url.href);
	});
	return () => denied;
}

export const privateSelector = [
	"[data-umpire-private]",
	"[contenteditable]",
	"iframe",
	"frame",
	"object",
	"embed",
	"input[type=password]",
	"input[type=hidden]",
	"input[type=file]",
	'[autocomplete~="username" i]',
	'[autocomplete~="webauthn" i]',
	'[autocomplete~="one-time-code" i]',
	'[autocomplete*="cc-" i]',
	...[
		"password",
		"passwd",
		"passcode",
		"secret",
		"token",
		"api_key",
		"apikey",
		"api-key",
		"api key",
		"otp",
		"credit-card",
	].flatMap((key) =>
		[
			"name",
			"id",
			"data-testid",
			"autocomplete",
			"aria-label",
			"placeholder",
		].map(
			(attribute) => `:is(input,textarea,select)[${attribute}*="${key}" i]`,
		),
	),
].join(",");

export class StepBlocked extends Error {}
export class RequiresUser extends StepBlocked {}
export class ProtectedAction extends StepBlocked {}

export function permission(
	node: Element,
	{
		kind,
		key,
		destination,
		sensitive,
	}: {
		kind: GuideStep["action"]["kind"];
		key?: string;
		destination?: string;
		sensitive: string;
	},
) {
	if (
		!node.isConnected ||
		node.getRootNode() !== document ||
		node.closest(sensitive) ||
		node.closest(":disabled, [aria-disabled=true], [inert], [download]")
	)
		return "blocked";
	if (
		(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) &&
		Array.from(node.labels ?? []).some(
			(label) =>
				label.closest(sensitive) ||
				/password|passcode|secret|token|api[ _-]?key|one[ -]time code/i.test(
					label.textContent ?? "",
				),
		)
	)
		return "blocked";
	if (kind === "fill") {
		if (
			!(
				node instanceof HTMLTextAreaElement ||
				(node instanceof HTMLInputElement &&
					["text", "search"].includes(node.type))
			) ||
			node.readOnly
		)
			return "blocked";
		return "safe";
	}
	if (kind === "hover" || kind === "move") return "safe";
	if (kind === "press") {
		if (node !== document.activeElement || node.shadowRoot?.activeElement)
			return "blocked";
		if (key !== "Enter" && key !== "Space") return "safe";
		if (node === document.body) return "blocked";
	}
	if (
		node.closest(
			"label, [formaction], [formtarget], button[type=submit], button[type=reset]",
		) ||
		node.querySelector(sensitive) ||
		node.querySelector(
			"label, form, a[href], button, input, select, textarea, [download]",
		)
	)
		return "blocked";
	const link = node.closest("a[href], area[href]");
	if (
		link &&
		(!(link instanceof HTMLAnchorElement) ||
			link.href !== destination ||
			(link.target && link.target !== "_self") ||
			link.hasAttribute("ping"))
	)
		return "blocked";
	const control = node.closest("button, input");
	if (
		(control instanceof HTMLButtonElement &&
			control.form &&
			control.type !== "button") ||
		(control instanceof HTMLInputElement &&
			["submit", "reset", "image"].includes(control.type))
	)
		return "blocked";
	if (
		node.closest("form, [form]") ||
		(kind === "press" && (key === "Enter" || key === "Space"))
	)
		return (control instanceof HTMLButtonElement ||
			control instanceof HTMLInputElement) &&
			control.type === "button"
			? "manual"
			: "blocked";
	return "safe";
}

export async function performStep(
	live: Awaited<ReturnType<typeof openLive>>,
	journey: GuideJourney,
	step: GuideStep,
	options: {
		denied?: () => boolean;
		closed?: () => boolean;
		onTarget?: (rect?: TargetRect) => void;
		manual?: boolean;
	} = {},
) {
	const { page } = live;
	const { action } = step;
	function checkPage() {
		if (options.closed?.() || options.denied?.() || !live.verified())
			throw new Error("The verified preview is no longer available.");
	}
	checkPage();
	if (action.kind === "observe") return;
	const source = page.url();
	const destination = step.route ? new URL(step.route, source).href : undefined;
	const locator =
		"target" in action ? locate(page.mainFrame(), action.target) : undefined;
	await locator?.first().waitFor({ state: "visible" });
	const cue = await live.inspect(journey.id, step.id);
	options.onTarget?.(cue.rect);
	if (cue.status === "paused") throw new StepBlocked(cue.message);
	if (cue.status !== "ready") throw new Error(cue.message);
	const control: ElementHandle<Element> = locator
		? await locator.elementHandle()
		: await page.evaluateHandle(() => document.activeElement ?? document.body);
	try {
		if (options.denied) {
			const access = await control.evaluate(permission, {
				destination,
				key: action.kind === "press" ? action.key : undefined,
				kind: action.kind,
				sensitive: privateSelector,
			});
			if (access === "manual" && !options.manual)
				throw new RequiresUser("Confirm this action before continuing.");
			if (access !== "safe" && access !== "manual")
				throw new ProtectedAction(
					"This action requires a separate manual review.",
				);
		}
		checkPage();
		if (page.url() !== source)
			throw new StepBlocked("The page changed before this action.");
		if (action.kind === "press") await page.keyboard.press(action.key);
		else if (action.kind === "fill") await control.fill(action.value);
		else if (action.kind === "click") await control.click();
		else await control.hover();
	} finally {
		await control.dispose().catch(() => {});
	}
	if (destination) await page.waitForURL(destination);
	const until = Date.now() + 500;
	while (!live.performed(step.id)) {
		if (options.closed?.() || options.denied?.() || Date.now() >= until)
			throw new Error("Playwright could not confirm the requested action.");
		await delay(15);
	}
	checkPage();
}
