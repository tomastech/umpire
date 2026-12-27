import { randomUUID } from "node:crypto";
import type { Page, Request } from "@playwright/test";
import {
	type GuideAttempt,
	type GuideJourney,
	guideAttempt,
	type TargetRect,
	targetRect,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { privateSelector } from "./web-guide-action.ts";
import { maskStyle } from "./web-guide-targets.ts";

export function failureFrames(
	page: Page,
	guideId: string,
	journey: GuideJourney,
	{ origin, build }: WebGuide["preview"],
	inspect = false,
) {
	const viewport = page.viewportSize();
	if (
		!viewport ||
		!/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?$/.test(origin)
	)
		return;
	const frames: GuideAttempt["frames"] = [];
	const started = performance.now();
	const recordedAt = new Date().toISOString();
	let size = 0;
	let pending: Request | undefined;
	let verified: string | undefined;
	let approved: Request | undefined;
	page.on("request", (request) => {
		if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
			pending = request;
			verified = undefined;
			approved = undefined;
		}
	});
	page.on("response", (response) => {
		if (
			response.request() === pending &&
			response.status() === 200 &&
			new URL(response.url()).origin === origin &&
			response.headers()["x-umpire-build"] === build
		)
			verified = response.url();
	});
	page.on("framenavigated", (frame) => {
		if (frame !== page.mainFrame() || !pending) return;
		if (verified === frame.url().split("#")[0]) approved = pending;
		pending = undefined;
	});
	return async (
		observationId: string,
		outcome: GuideAttempt["frames"][number]["outcome"],
		rect?: TargetRect,
	): Promise<GuideAttempt | undefined> => {
		const document = approved;
		const url = page.url();
		if (!document || new URL(url).origin !== origin) return;
		const time = Math.round(performance.now() - started);
		const style = inspect ? await maskStyle(page, journey) : undefined;
		const image = await page
			.screenshot({
				mask: [
					page.locator(
						inspect
							? privateSelector
							: 'input[type="password"], [data-umpire-private], iframe, frame',
					),
				],
				quality: 76,
				scale: "css",
				style,
				timeout: 1500,
				type: "jpeg",
			})
			.catch(() => undefined);
		if (
			!image ||
			image.length > 3 * 1024 * 1024 ||
			(inspect && style !== (await maskStyle(page, journey))) ||
			approved !== document ||
			page.url() !== url
		)
			return;
		size += image.length;
		while (frames.length >= 100 || size > (inspect ? 8 : 11) * 1024 * 1024) {
			const oldest = frames.shift();
			if (!oldest) return;
			size -= Buffer.byteLength(oldest.image, "base64");
		}
		const box = targetRect.safeParse(rect).data;
		frames.push({
			image: image.toString("base64"),
			observationId,
			outcome,
			rect:
				box &&
				box.x + box.width > 0 &&
				box.y + box.height > 0 &&
				box.x < viewport.width &&
				box.y < viewport.height
					? box
					: undefined,
			time,
		});
		if (outcome === "fail" || (inspect && outcome === "pass"))
			return guideAttempt.safeParse({
				attemptId: randomUUID(),
				browser: "chromium",
				frames,
				guideId,
				journeyId: journey.id,
				pointer: [],
				recordedAt,
				retry: 0,
				schemaVersion: 1,
				status: outcome === "pass" ? "passed" : "failed",
				test: journey.test,
				viewport,
			}).data;
	};
}
