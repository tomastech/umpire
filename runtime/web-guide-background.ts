import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type {
	BackgroundCheck,
	GuideAttempt,
	TargetRect,
	WebGuide,
} from "@umpire/contracts/web-guide";
import { TrackingError } from "./tracking-store.ts";
import type { LoginSession } from "./verify-login.ts";
import {
	guardPreview,
	performStep,
	RequiresUser,
	StepBlocked,
	verifySignedInRoutes,
} from "./web-guide-action.ts";
import { failureFrames } from "./web-guide-failure.ts";
import { openLive, previewRoutes } from "./web-guide-live.ts";

type RegressionSummary = {
	message: string;
	outcome: "passed" | "blocked" | "failed";
};

type BackgroundOptions = {
	login?: LoginSession;
	report?: (
		result: BackgroundCheck,
		blocked?: boolean,
		failedObservationId?: string,
	) => void;
	readOnly?: boolean;
	captureFailure?: (attempt: GuideAttempt) => void;
	regressions?: () => Promise<RegressionSummary>;
	authorized?: ReadonlySet<string>;
};

export function backgroundCheck(
	guide: WebGuide,
	root: string,
	{
		report,
		login,
		readOnly = false,
		captureFailure,
		regressions,
		authorized,
	}: BackgroundOptions = {},
) {
	let state: BackgroundCheck = {
		message: "Checking with Playwright…",
		status: "running",
	};
	let active: Awaited<ReturnType<typeof openLive>> | undefined;
	let closed = false;
	let pass: { attemptId: string; checkedAt: string } | undefined;

	async function run(): Promise<void> {
		pass = undefined;
		state = { message: "Checking with Playwright…", status: "running" };
		let issue =
			"Playwright could not start. Check the component’s Chromium installation.";
		let failure: string | undefined;
		let waitingFor: string | undefined;
		let failedObservationId: string | undefined;
		let restricted = false;
		try {
			for (const journey of guide.journeys) {
				if (closed) return;
				const live = await openLive(guide, {
					...guide.preview,
					headless: true,
					login,
					readOnly,
					root,
				});
				active = live;
				let denied: (() => boolean) | undefined;
				let snapshot: ReturnType<typeof failureFrames>;
				let checkpoint: string | undefined;
				let stepId: string | undefined;
				let rect: TargetRect | undefined;
				try {
					if (closed) return;
					const { page } = live;
					await page.setViewportSize({ height: 960, width: 1440 });
					await page.emulateMedia({ reducedMotion: "reduce" });
					page.setDefaultTimeout(4000);
					if (readOnly && captureFailure)
						snapshot = failureFrames(
							page,
							guide.guideId,
							journey,
							guide.preview,
						);
					if (readOnly) denied = await guardPreview(page, guide);
					else
						await page.context().route("**/*", (route) => {
							const request = route.request();
							return request.isNavigationRequest() &&
								new URL(request.url()).origin !== guide.preview.origin
								? route.abort()
								: route.continue();
						});
					issue = "Playwright could not verify the preview and its build.";
					await live.start(journey.id);
					if (!live.verified() || denied?.()) throw new Error();
					for (const step of journey.steps) {
						if (closed) return;
						stepId = step.id;
						checkpoint = step.observations[0].id;
						rect = undefined;
						issue = `Playwright could not perform “${step.instruction}”`;
						await performStep(live, journey, step, {
							closed: () => closed,
							denied,
							manual: authorized?.has(step.id),
							onTarget: (target) => {
								rect = target;
							},
						});
						for (const observation of step.observations) {
							checkpoint = observation.id;
							rect = undefined;
							issue = `Playwright could not confirm “${observation.question}”`;
							const until = Date.now() + 2500;
							for (;;) {
								const result = await live.inspect(
									journey.id,
									step.id,
									observation.id,
								);
								rect = result.rect;
								if (denied?.() || result.status === "paused") {
									checkpoint = undefined;
									throw new Error();
								}
								if (result.status === "ready") break;
								if (
									closed ||
									Date.now() >= until ||
									!["missing", "mismatch"].includes(result.status)
								)
									throw new Error();
								await delay(80);
							}
							if (snapshot && !denied?.() && !closed) {
								await live.hide();
								await snapshot(observation.id, "pass", rect);
							}
						}
					}
					if (denied?.()) throw new Error();
				} catch (error) {
					if (denied?.()) {
						issue = "A request was blocked or failed during the read-only run.";
					} else if (error instanceof StepBlocked) {
						if (error instanceof RequiresUser) waitingFor = stepId;
						restricted = true;
						issue = error.message;
					} else if (checkpoint && live.verified() && !closed) {
						failedObservationId = checkpoint;
						if (snapshot) {
							await live.hide();
							const attempt = await snapshot(checkpoint, "fail", rect);
							if (attempt && !denied?.() && !closed) captureFailure?.(attempt);
							if (denied?.()) failedObservationId = undefined;
						}
					}
					throw error;
				} finally {
					await live.close();
					active = undefined;
				}
			}
		} catch {
			failure = issue;
		}
		if (closed) return;
		let suite: RegressionSummary | undefined;
		try {
			suite = await regressions?.();
		} catch {
			suite = {
				message: "Playwright could not run the regression tests.",
				outcome: "blocked",
			};
		}
		if (closed) return;
		if (
			waitingFor &&
			authorized?.has(waitingFor) &&
			(!suite || suite.outcome === "passed")
		)
			return run();
		if (failure || (suite && suite.outcome !== "passed")) {
			state = {
				message:
					[failure, suite?.message].filter(Boolean).join(" · ") ||
					"Regression tests did not pass.",
				status: "failed",
			};
		} else {
			pass = { attemptId: randomUUID(), checkedAt: new Date().toISOString() };
			state = {
				message: suite?.message || "Playwright passed",
				status: "passed",
			};
		}
		report?.(
			state,
			restricted || (!failure && suite?.outcome === "blocked"),
			failedObservationId,
		);
	}
	async function approval() {
		if (!pass || state.status !== "passed")
			throw new TrackingError("Wait for Playwright to pass.");
		const proof = pass;
		try {
			const checked = Date.parse(proof.checkedAt);
			const deadline = checked + 30 * 60_000;
			if (Date.now() > deadline) throw new Error();
			if (login)
				await verifySignedInRoutes(guide, root, login, previewRoutes(guide));
			else
				for (const route of previewRoutes(guide)) {
					const url = new URL(route);
					if (url.origin !== guide.preview.origin) throw new Error();
					const response = await fetch(url, {
						cache: "no-store",
						credentials: "omit",
						redirect: "error",
						signal: AbortSignal.timeout(4000),
					});
					void response.body?.cancel();
					if (
						response.status !== 200 ||
						response.headers.get("X-Umpire-Build") !== guide.preview.build
					)
						throw new Error();
				}
			const approved = Date.now();
			if (approved < checked || approved > deadline) throw new Error();
			return {
				...proof,
				approvedAt: new Date(approved).toISOString(),
				guideId: guide.guideId,
			};
		} catch {
			pass = undefined;
			state = {
				message:
					"The build changed or the check expired. Run Playwright again.",
				status: "failed",
			};
			throw new TrackingError(state.message);
		}
	}
	const finished = run();
	return {
		approval,
		close: () => {
			closed = true;
			void active?.close();
		},
		finished,
		retry: () => {
			if (state.status === "failed") void run();
		},
		status: () => state,
	};
}
