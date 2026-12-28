import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Page } from "@playwright/test";
import type { WebGuide } from "@umpire/contracts/web-guide";
import { TrackingError } from "./tracking-store.ts";
import type { Account } from "./verify-auth.ts";

export function playwright(root: string) {
	try {
		return createRequire(resolve(root, "package.json"))(
			"@playwright/test",
		) as typeof import("@playwright/test");
	} catch {
		throw new TrackingError(
			"Live guidance needs the component’s Playwright installation. Use the manual review instructions.",
		);
	}
}

async function restrict(page: Page, origin: string, post?: string[]) {
	const context = page.context();
	let blocked = false;
	context.on("page", (popup) => {
		blocked = true;
		void popup.close().catch(() => {});
	});
	await context.routeWebSocket("**/*", (socket) => socket.close());
	await context.route("**/*", async (route) => {
		try {
			const request = route.request();
			const url = new URL(request.url());
			if (
				blocked ||
				url.origin !== origin ||
				url.username ||
				url.password ||
				request.frame() !== page.mainFrame() ||
				(post &&
					(url.search ||
						!(
							request.method() === "GET" ||
							(request.method() === "POST" && post.includes(url.pathname))
						)))
			)
				throw new Error();
			const response = await route.fetch({ maxRedirects: 0, timeout: 10000 });
			if (response.status() >= 300 && response.status() < 400) {
				const location = response.headers().location;
				if (
					!location ||
					!request.isNavigationRequest() ||
					![301, 302, 303].includes(response.status())
				)
					throw new Error();
				const target = new URL(location, url);
				if (
					target.origin !== origin ||
					target.username ||
					target.password ||
					target.search ||
					target.hash
				)
					throw new Error();
				return await route.fulfill({
					body:
						'<meta http-equiv="refresh" content="0;url=' +
						target.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;") +
						'">',
					contentType: "text/html",
					status: 200,
				});
			}
			return await route.fulfill({ response });
		} catch {
			blocked = true;
			await route.abort().catch(() => {});
			if (post) await page.close().catch(() => {});
		}
	});
	return () => {
		if (blocked || new URL(page.url()).origin !== origin) throw new Error();
	};
}

async function rejectChallenge(page: Page, signingIn = false) {
	const otp = page
		.locator(
			'[autocomplete~="one-time-code" i], [name="otp" i], [id="otp" i], [name="totp" i], [id="totp" i]',
		)
		.or(
			page.getByLabel(
				/\b(?:otp|totp|one[ -]time (?:code|password|passcode)|verification code|authentication code)\b/i,
			),
		);
	const challenge = signingIn
		? otp
		: otp.or(page.locator("input[type=password]"));
	if (await page.locator("input:visible").and(challenge).count())
		throw new Error();
}

async function verifyRole(
	page: Page,
	origin: string,
	flow: Account["flow"],
	signingIn = false,
) {
	await rejectChallenge(page, signingIn);
	await page.locator(`css=${flow.ready}`).waitFor({ state: "visible" });
	if (new URL(page.url()).origin !== origin) throw new Error();
	await rejectChallenge(page);
}

async function ready(page: Page, origin: string, flow: Account["flow"]) {
	await page.waitForURL(origin + flow.landing, {
		waitUntil: "domcontentloaded",
	});
	await verifyRole(page, origin, flow, true);
	if (page.url() !== origin + flow.landing) throw new Error();
}

const isolation = { acceptDownloads: false, serviceWorkers: "block" } as const;

export function browserEnvironment() {
	const env: Record<string, string> = {};
	for (const name of [
		"HOME",
		"USERPROFILE",
		"PATH",
		"SystemRoot",
		"TMP",
		"TEMP",
		"TMPDIR",
		"LANG",
		"DISPLAY",
		"XAUTHORITY",
		"WAYLAND_DISPLAY",
		"XDG_RUNTIME_DIR",
	]) {
		const value = process.env[name];
		if (value) env[name] = value;
	}
	return env;
}

export async function login(
	root: string,
	origin: string,
	profile: string,
	account: Account,
) {
	const { flow } = account;
	const { chromium, request } = playwright(root);
	const browser = await chromium
		.launch({ env: browserEnvironment(), headless: true })
		.catch(() => {
			throw new TrackingError(
				"Install the component’s Playwright Chromium browser before signing in.",
			);
		});
	try {
		const page = await browser.newPage(isolation);
		page.setDefaultTimeout(10000);
		const check = await restrict(page, origin, flow.post);
		await page.goto(origin + flow.entry, { waitUntil: "domcontentloaded" });
		async function click(selector: string) {
			check();
			await rejectChallenge(page, true);
			await page.locator(`css=${selector}`).click();
		}
		async function fill(selector: string, field: "username" | "password") {
			const input = page.locator(`css=${selector}`);
			await input.waitFor({ state: "visible" });
			check();
			await rejectChallenge(page, true);
			const element = await input.elementHandle();
			if (
				!element ||
				!(await element.evaluate(
					(node, options) =>
						location.origin === options.origin &&
						node instanceof HTMLInputElement &&
						(options.field === "password"
							? node.type === "password"
							: ["text", "email", "tel"].includes(node.type)),
					{ field, origin },
				))
			)
				throw new Error();
			await element.fill(account[field]);
		}
		if (flow.open) await click(flow.open);
		await fill(flow.userField, "username");
		if (flow.next) await click(flow.next);
		await fill(flow.passwordField, "password");
		await click(flow.submit);
		await ready(page, origin, flow);
		check();
		const state = await page.context().storageState();
		if (state.origins.some((item) => item.origin !== origin)) throw new Error();
		const expires = Date.now() + 30 * 60_000;
		return {
			async build(url: URL, head: string) {
				const api = await request.newContext({
					storageState: this.storage(root, url.origin),
				});
				try {
					const response = await api.get(url.href, {
						maxRedirects: 0,
						timeout: 4000,
					});
					return (
						response.status() === 200 &&
						response.headers()["x-umpire-build"] === head
					);
				} finally {
					await api.dispose();
				}
			},
			async checkRole(page: Page) {
				if (Date.now() >= expires) throw new Error();
				await verifyRole(page, origin, flow);
			},
			landing: origin + flow.landing,
			storage(project: string, destination: string, guide?: WebGuide) {
				if (
					project !== root ||
					destination !== origin ||
					Date.now() >= expires ||
					(guide &&
						(guide.preview.origin !== origin ||
							profile !== `${guide.authentication}/${guide.role}`))
				)
					throw new TrackingError(
						"Test session expired or mismatched. Restart with the approved profile.",
					);
				return state;
			},
			async verify(page: Page) {
				await ready(page, origin, flow);
			},
		};
	} catch {
		throw new TrackingError(
			"Sign-in stopped. Check the trusted origin, login steps, account and role. Complete MFA manually outside the guide.",
		);
	} finally {
		await browser.close();
	}
}

export type LoginSession = Awaited<ReturnType<typeof login>>;

export async function useSession(
	root: string,
	origin: string,
	session: LoginSession,
	headed: boolean,
	script?: string,
) {
	const browser = await playwright(root).chromium.launch({
		env: browserEnvironment(),
		headless: !headed,
	});
	try {
		const page = await browser.newPage({
			...isolation,
			storageState: session.storage(root, origin),
		});
		page.setDefaultTimeout(10000);
		const check = await restrict(page, origin);
		await page.goto(session.landing, { waitUntil: "domcontentloaded" });
		await session.verify(page);
		check();
		if (script) {
			const test = await import(pathToFileURL(script).href);
			await test.default(page);
			check();
			await rejectChallenge(page);
		}
		if (headed) await page.waitForEvent("close", { timeout: 0 });
	} catch {
		throw new TrackingError(
			"Authenticated check failed. Verify the signed-in page, project script and origin. Complete MFA manually outside the guide.",
		);
	} finally {
		await browser.close();
	}
}
