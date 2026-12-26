import { randomUUID } from "node:crypto";
import {
	mkdir,
	readFile,
	realpath,
	rename,
	stat,
	unlink,
	writeFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import {
	checkpoints,
	type GuideAttempt,
	type GuideSession,
	guideAttempt,
	guideSession,
	reviewRequest,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { readBoundedText } from "./project-profile.ts";
import { serveLocalView } from "./setup-http.ts";
import { TrackingError } from "./tracking-store.ts";
import { draftReview } from "./web-guide-feedback.ts";
import { openLive } from "./web-guide-live.ts";

const lifetime = 7 * 24 * 60 * 60 * 1000;
export async function readAttempt(guide: WebGuide, file: string) {
	const result = guideAttempt.parse(
		JSON.parse(await readBoundedText(file, 16 * 1024 * 1024)),
	);
	const journey = guide.journeys.find((j) => j.id === result.journeyId);
	const age = Date.now() - Date.parse(result.recordedAt);
	const ids = new Set(
		journey?.steps.flatMap((s) => s.observations.map((o) => o.id)),
	);
	if (
		result.guideId !== guide.guideId ||
		!journey ||
		journey.test !== result.test ||
		age < 0 ||
		age >= lifetime ||
		result.frames.some(
			(f, i) =>
				!ids.delete(f.observationId) ||
				f.time < (result.frames[i - 1]?.time ?? 0),
		) ||
		result.pointer.some((p, i) => p.time < (result.pointer[i - 1]?.time ?? 0))
	)
		throw new TrackingError(
			"This attempt is expired or does not match the guide.",
		);
	return result;
}

export async function privateReviewDirectory(path: string) {
	const dir = resolve(path);
	await mkdir(dir, { mode: 0o700, recursive: true });
	const info = await stat(dir);
	if (
		(await realpath(dir)) !== dir ||
		!info.isDirectory() ||
		(process.platform !== "win32" &&
			((info.mode & 0o077) !== 0 || info.uid !== process.getuid?.()))
	)
		throw new TrackingError(
			"Use a private review directory without symlinks, with mode 0700.",
		);
	return dir;
}

export async function withReviewLock<T>(
	path: string,
	update: () => Promise<T>,
) {
	const lock = `${path}.lock`;
	await writeFile(lock, String(process.pid), { flag: "wx", mode: 0o600 });
	try {
		return await update();
	} finally {
		await unlink(lock);
	}
}
export async function writePrivate(path: string, value: unknown) {
	const temp = `${path}.${randomUUID()}`;
	await writeFile(temp, JSON.stringify(value), { flag: "wx", mode: 0o600 });
	await rename(temp, path);
}
export async function serveGuide(
	guide: WebGuide,
	options: {
		directory: string;
		attempts: string[];
		start?: string;
		live?: Parameters<typeof openLive>[1];
	},
	html: string,
) {
	const dir = await privateReviewDirectory(options.directory);
	const file = join(dir, `${guide.guideId}.json`);
	const checks = checkpoints(guide);
	const start = checks.findIndex((c) => c.observation.id === options.start);
	if (options.start && start < 0)
		throw new TrackingError("Select an observation from this guide.");
	let liveAttempt = randomUUID();
	let activeJourney: string | undefined;
	let inspected: string | undefined;
	const recordings: GuideAttempt[] = [];
	let missing = 0;
	for (const attempt of options.attempts) {
		try {
			const data = await readAttempt(guide, attempt);
			if (recordings.some((a) => a.attemptId === data.attemptId))
				throw new Error();
			recordings.push(data);
		} catch {
			missing++;
		}
	}
	async function readState() {
		let state: GuideSession = {
			decisions: [],
			generation: 0,
			guideId: guide.guideId,
			position: 0,
		};
		try {
			state = guideSession.parse(
				JSON.parse(await readBoundedText(file, 1024 * 1024)),
			);
			if (
				state.guideId !== guide.guideId ||
				state.decisions.some(
					(d) => !checks.some((c) => c.observation.id === d.observationId),
				)
			)
				throw new TrackingError("Mismatched review state.");
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		}
		return state;
	}
	let state = await readState();
	let live: Awaited<ReturnType<typeof openLive>> | undefined;
	if (options.live) {
		const origin = guide.preview.origin;
		if (!/^https?:\/\/[a-zA-Z0-9.:[\]-]+$/.test(origin))
			throw new TrackingError("Select an approved preview origin.");
		html = html.replace(
			"default-src 'none'",
			`default-src 'none'; frame-src ${origin}`,
		);
	}
	let busy = false;
	const { server, url } = await serveLocalView(
		"review",
		html,
		async (input) => {
			const request = reviewRequest.parse(input);
			if (request.action === "load") {
				state = await readState();
				return {
					guide,
					live: !!options.live,
					missing,
					recordings: recordings.filter(
						(a) => Date.now() - Date.parse(a.recordedAt) < lifetime,
					),
					state: start < 0 ? state : { ...state, position: start },
				};
			}
			if (busy) throw new Error("Wait for the current review action.");
			busy = true;
			try {
				if (request.action === "draft") {
					if (
						request.generation !== (await readState()).generation ||
						request.generation !== state.generation
					)
						throw new Error();
					return draftReview(guide, state.decisions, request);
				}
				if (request.action === "hide") {
					inspected = undefined;
					await live?.hide();
					return {};
				}
				const current = checks.find((c) => c.observation.id === request.id);
				if (!current) throw new Error("Unknown observation.");
				const { journey, step, observation } = current;
				const prior = journey.steps.slice(0, journey.steps.indexOf(step));
				const blocked = () =>
					prior.some((s) =>
						s.observations.some(
							(o) =>
								!state.decisions.some(
									(d) =>
										d.observationId === o.id &&
										d.mode === "live" &&
										d.verdict === "confirm" &&
										d.attemptId === liveAttempt,
								),
						),
					);
				const needsAction = () =>
					step.action.kind !== "observe" && !live?.performed(step.id);
				if (request.action === "inspect" || request.action === "restart") {
					if (!live || live.page.isClosed())
						throw new Error("Select the reviewed build.");
					inspected = undefined;
					if (activeJourney !== journey.id || request.action === "restart") {
						liveAttempt = randomUUID();
						activeJourney = journey.id;
						if (request.action === "restart") await live.start(journey.id);
					}
					const inspection = await live.inspect(
						journey.id,
						step.id,
						request.result ? observation.id : undefined,
					);
					if (request.result && inspection.status === "ready") {
						if (blocked())
							return {
								message:
									"Complete the preceding steps live in this attempt, starting with the first unchecked action.",
								rect: inspection.rect,
								status: "paused",
							};
						if (needsAction())
							return {
								message:
									"Choose Show action and perform it in the preview before confirming this result.",
								rect: inspection.rect,
								status: "paused",
							};
						inspected = observation.id;
					}
					return inspection;
				}
				if (
					request.action !== "decide" ||
					request.generation !== state.generation
				)
					throw new Error("Reload this review.");
				const attempt = recordings.find(
					(r) =>
						r.attemptId === request.attemptId &&
						Date.now() - Date.parse(r.recordedAt) < lifetime,
				);
				const recorded = attempt?.frames.find(
					(f) => f.observationId === observation.id,
				);
				const actual =
					request.mode === "live" && activeJourney === journey.id
						? await live?.inspect(journey.id, step.id, observation.id)
						: undefined;
				if (
					(request.mode === "live" && request.attemptId) ||
					(request.mode === "replay" && request.attemptId && !attempt)
				)
					throw new Error();
				if (
					request.verdict === "confirm" &&
					(request.mode === "live"
						? actual?.status !== "ready" ||
							inspected !== observation.id ||
							blocked() ||
							needsAction()
						: recorded?.outcome !== "pass")
				)
					throw new Error("Recheck this result first.");
				const decision = {
					actual: actual?.status ?? recorded?.outcome ?? "unavailable",
					attemptId: request.mode === "live" ? liveAttempt : attempt?.attemptId,
					mode: request.mode,
					note: request.note,
					observationId: observation.id,
					observedAt: new Date().toISOString(),
					verdict: request.verdict,
				};
				const later = new Set(
					journey.steps
						.slice(journey.steps.indexOf(step) + 1)
						.flatMap((s) => s.observations.map((o) => o.id)),
				);
				const next = guideSession.parse({
					...state,
					decisions: [
						...state.decisions
							.filter((d) => d.observationId !== observation.id)
							.map((d) =>
								later.has(d.observationId) &&
								d.verdict === "confirm" &&
								d.mode === "live" &&
								(decision.verdict !== "confirm" ||
									decision.mode !== "live" ||
									d.attemptId !== liveAttempt)
									? { ...d, verdict: "pending" }
									: d,
							),
						decision,
					],
					generation: state.generation + 1,
					position: Math.min(checks.indexOf(current) + 1, checks.length),
				});
				await withReviewLock(file, async () => {
					if ((await readState()).generation !== request.generation)
						throw new Error("Reload this review.");
					await writePrivate(file, next);
				});
				inspected = undefined;
				state = next;
				return state;
			} finally {
				busy = false;
			}
		},
	);
	server.on("close", () => void live?.close());
	if (options.live) {
		try {
			live = await openLive(guide, options.live, url);
		} catch (error) {
			server.close();
			throw error;
		}
		const { page } = live;
		page.on("framenavigated", (frame) => {
			if (frame === page.mainFrame()) {
				activeJourney = undefined;
				inspected = undefined;
			}
		});
		page.once("close", () => server.close());
	}
	return { page: live?.page, server, url };
}

export async function startGuide(
	guide: WebGuide,
	options: Parameters<typeof serveGuide>[1],
) {
	const html = await readFile(
		new URL("./web-guide.html", import.meta.url),
		"utf8",
	);
	const { server, url, page } = await serveGuide(guide, options, html);
	for (const signal of ["SIGINT", "SIGTERM"] as const)
		process.once(signal, () => server.close());
	if (!page) return console.log(url);
	try {
		await page.goto(url, { waitUntil: "domcontentloaded" });
		console.log(
			"Guided verification opened in Chromium. Close the window to end this session.",
		);
	} catch (error) {
		server.close();
		throw error;
	}
}
