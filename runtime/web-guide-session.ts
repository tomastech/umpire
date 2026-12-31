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
import { resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
	canApproveNative,
	checkpoints,
	type GuideAttempt,
	type GuideSession,
	guideAttempt,
	guideSession,
	reviewRequest,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import {
	historyRequest,
	regressionRecord,
} from "@umpire/contracts/web-guide-history";
import { inspectRequest } from "@umpire/contracts/web-guide-inspect";
import { createSurface } from "@umpire/contracts/widgets";
import { readBoundedText } from "./project-profile.ts";
import {
	type LocalViewGroup,
	localViewGroup,
	serveLocalView,
} from "./setup-http.ts";
import { TrackingError } from "./tracking-store.ts";
import { pendingVerifyActions, recordVerifyActions } from "./user-actions.ts";
import { openLibrary } from "./verification-library.ts";
import type { LoginSession } from "./verify-login.ts";
import { backgroundCheck } from "./web-guide-background.ts";
import { draftReview } from "./web-guide-feedback.ts";
import { reviewFindings } from "./web-guide-findings.ts";
import { reviewHistory } from "./web-guide-history.ts";
import {
	libraryAccess,
	libraryRequest,
	type OpenFix,
	registerGuide,
	suiteCheck,
} from "./web-guide-library.ts";
import { openLive } from "./web-guide-live.ts";
import { projectPreview } from "./web-guide-project.ts";
import { createReviewers, type Reviewer } from "./web-guide-reviewers.ts";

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
	if (result.rrweb) {
		const meta = result.rrweb[0].data;
		if (
			meta.width !== result.viewport.width ||
			meta.height !== result.viewport.height
		)
			delete result.rrweb;
	}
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
// 400 decisions with 800 UTF-16 units per note, up to six JSON bytes per unit, plus IDs and metadata.
const sessionLimit = 2 * 1024 * 1024;
export async function readReviewState(path: string) {
	return guideSession.parse(
		JSON.parse(await readBoundedText(path, sessionLimit)),
	);
}
export async function writePrivate(
	path: string,
	value: unknown,
	limit?: number,
) {
	const content = JSON.stringify(value);
	if (limit !== undefined && Buffer.byteLength(content) > limit)
		throw new TrackingError("Review exceeds the saved state limit.");
	const temp = `${path}.${randomUUID()}`;
	await writeFile(temp, content, { flag: "wx", mode: 0o600 });
	await rename(temp, path);
}
export async function serveGuide(
	guide: WebGuide,
	options: {
		directory: string;
		attempts: string[];
		start?: string;
		live?: Parameters<typeof openLive>[1];
		signIn?: () => Promise<LoginSession>;
		background?: string;
		native?: boolean;
		reviewPort?: number;
		capture?: { days: number; mib: number };
		reviewers?: string;
		fix?: WebGuide;
		task?: string;
		prerelease?: boolean;
		group?: LocalViewGroup;
		dashboard?: string;
		retained?: GuideAttempt[];
		archive?: { root: string; task: string };
		suiteTarget?: WebGuide;
		retest?: Parameters<OpenFix>[1];
	},
	html: string,
) {
	const dir = await privateReviewDirectory(options.directory);
	const group = options.group ?? localViewGroup();
	const template = html;

	const checks = checkpoints(guide);
	if (options.signIn) {
		if (
			!options.background ||
			!options.native ||
			!guide.authentication ||
			options.capture ||
			options.reviewers ||
			options.attempts.length ||
			options.retained?.length
		)
			throw new TrackingError(
				"Select an authenticated project check without shared access or recordings.",
			);
	} else if (
		guide.authentication &&
		(options.live || options.native || options.attempts.length)
	)
		throw new TrackingError(
			"Start this review with the matching private test profile.",
		);
	const start = checks.findIndex((c) => c.observation.id === options.start);
	if (options.start && start < 0)
		throw new TrackingError("Select an observation from this guide.");
	let liveAttempt = randomUUID();
	let activeJourney: string | undefined;
	let inspected: string | undefined;
	const recordings: GuideAttempt[] = [...(options.retained ?? [])];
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
	if (
		options.background &&
		(!options.native || guide.environment !== "chromium" || !checks.length)
	)
		throw new TrackingError(
			"Select native review with a Chromium journey for background verification.",
		);
	let live: Awaited<ReturnType<typeof openLive>> | undefined;
	if (options.live && options.native)
		throw new TrackingError("Choose one preview mode.");
	if ((options.live || options.native) && !options.signIn) {
		const origin = guide.preview.origin;
		if (!/^https?:\/\/[a-zA-Z0-9.:[\]-]+$/.test(origin))
			throw new TrackingError("Select an approved preview origin.");
		html = html.replace(
			"default-src 'none'",
			`default-src 'none'; frame-src ${origin}`,
		);
	}

	if ((options.reviewers || options.capture) && !options.background)
		throw new TrackingError("Select native background checks first.");
	if (
		options.capture &&
		!/^http:\/\/127\.0\.0\.1:\d+$/.test(guide.preview.origin)
	)
		throw new TrackingError(
			"Recording requires a disposable loopback fixture.",
		);
	const fix = options.fix;
	if (
		fix &&
		(!options.background ||
			(!options.capture && !options.task) ||
			fix.head === guide.head ||
			fix.head.length !== guide.head.length ||
			fix.repo !== guide.repo ||
			fix.environment !== guide.environment ||
			fix.role !== guide.role ||
			fix.authentication !== guide.authentication ||
			(!!options.signIn && fix.preview.origin !== guide.preview.origin) ||
			fix.fixture !== guide.fixture ||
			!isDeepStrictEqual(fix.journeys, guide.journeys) ||
			(options.capture &&
				!/^http:\/\/127\.0\.0\.1:\d+$/.test(fix.preview.origin)))
	)
		throw new TrackingError(
			"Select a distinct fix with the same project, fixture, role and journey for a task or synthetic review.",
		);
	if (options.task && (!options.background || options.reviewers))
		throw new TrackingError(
			"Use a local native background review without reviewer codes to open a task library.",
		);
	const reviewers = await createReviewers(guide, dir, options.reviewers);
	const login = await options.signIn?.();
	if (login && options.background)
		login.storage(options.background, guide.preview.origin, guide);
	const db =
		options.task && options.background
			? await openLibrary(options.background)
			: options.archive
				? await openLibrary(options.archive.root)
				: undefined;
	if (db && options.task && !options.retest) {
		try {
			await registerGuide(
				db,
				options.task,
				guide,
				recordings,
				!!options.prerelease,
			);
		} catch (e) {
			db.close();
			throw e;
		}
	}
	const fixes = new Map<number, Promise<string>>();
	const openFix: OpenFix | undefined =
		options.task && options.background && !options.retest
			? async (plan, source): Promise<string> => {
					let current = fixes.get(source.run);
					if (!current) {
						current = serveGuide(
							plan,
							{
								attempts: [],
								background: options.background,
								capture: options.capture,
								dashboard: options.dashboard
									? new URL("/#library", options.dashboard).href
									: `${url}#library`,
								directory: resolve(dir, `fix-${source.run}`),
								group,
								native: true,
								retest: source,
								signIn: options.signIn,
								task: source.task,
							},
							template,
						)
							.then((view) => view.url)
							.catch((error) => {
								fixes.delete(source.run);
								throw error;
							});
						fixes.set(source.run, current);
					}
					return current;
				}
			: undefined;
	const source = options.retest?.id ?? guide.guideId;
	const access =
		db && options.background
			? libraryAccess(
					db,
					options.background,
					guide,
					fix ?? options.suiteTarget,
					undefined,
					openFix,
					source,
					!!options.capture,
					login,
				)
			: db && options.archive
				? libraryAccess(
						db,
						options.archive.root,
						guide,
						undefined,
						options.archive,
					)
				: undefined;
	const sessions = new Map<string, ReturnType<typeof openSession>>();
	async function openSession(user: Reviewer) {
		const { file } = user;
		const library = user.id === "local" ? db : undefined;
		const findings =
			!login && options.task && options.native && library && options.background
				? reviewFindings(
						file,
						guide,
						library,
						options.task,
						options.capture?.days ?? 7,
						source,
					)
				: undefined;
		let target =
			options.retest?.observationId ??
			options.start ??
			(login ? checks[0].observation.id : undefined);
		let project =
			target && options.background && !options.capture
				? projectPreview(guide, options.background, target, login)
				: undefined;
		let preparedReview = !!project;
		const startBackground = (root: string) =>
			library && options.retest
				? suiteCheck(library, root, options.retest.id, guide, {
						authorized: project?.authorized,
						login,
						synthetic: !!options.capture,
					})
				: backgroundCheck(guide, root, {
						authorized: project?.authorized,
						login,
						readOnly: !options.capture && (!!options.task || !!project),
						report: library
							? (check) => {
									try {
										library.result(
											guide.guideId,
											guide.head,
											check.status === "passed" ? "passed" : "failed",
											check.message,
											"background",
										);
									} catch {
										console.error(
											"The background result could not be retained in the task library.",
										);
									}
								}
							: undefined,
					});
		const history =
			options.capture && options.background
				? reviewHistory(
						guide,
						file,
						options.background,
						options.capture,
						fix?.preview,
					)
				: undefined;
		async function readState() {
			let state: GuideSession = {
				decisions: [],
				generation: 0,
				guideId: guide.guideId,
				position:
					login && options.retest
						? checks.findIndex(
								(c) => c.observation.id === options.retest?.observationId,
							)
						: 0,
			};
			try {
				state = await readReviewState(file);
				if (
					state.guideId !== guide.guideId ||
					state.decisions.some(
						(d) => !checks.some((c) => c.observation.id === d.observationId),
					)
				)
					throw new TrackingError("Mismatched review state.");
				if (options.background) {
					const expired = state.decisions.filter(
						(d) =>
							d.mode === "native" &&
							d.verdict === "confirm" &&
							Date.now() - Date.parse(d.observedAt) >= lifetime,
					);
					if (expired.length) {
						for (const d of expired) d.verdict = "pending";
						state.position = checks.findIndex((c) =>
							expired.some((d) => d.observationId === c.observation.id),
						);
						state.approval = undefined;
					}
					if (
						state.approval &&
						Date.now() - Date.parse(state.approval.checkedAt) >= lifetime
					)
						state.approval = undefined;
				}
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
			}
			return state;
		}
		let state = await readState();
		async function save(generation: number, next: GuideSession) {
			await withReviewLock(file, async () => {
				if (
					(await readState()).generation !== generation ||
					(options.background && (await reviewers.summary(user)).submitted)
				)
					throw new Error("Reload this review.");
				await writePrivate(file, next, sessionLimit);
				if (library) {
					const task = options.task ?? options.archive?.task;
					const root = options.background ?? options.archive?.root;
					if (root && task && !options.retest) {
						try {
							await recordVerifyActions(
								root,
								task,
								guide.guideId,
								next.decisions,
							);
						} catch {
							console.error(
								"The review was saved. Check the pending request in the dashboard.",
							);
						}
					}
					const decisions = next.decisions.map(
						({ note, ...decision }) => decision,
					);
					try {
						library.put(
							source,
							"evidence",
							`Review · ${next.generation}.json`,
							Buffer.from(JSON.stringify({ ...next, decisions })),
						);
					} catch {
						console.error(
							"The review was saved but could not be copied to the task library.",
						);
					}
				}
			});
			inspected = undefined;
			state = next;
			return state;
		}
		let background: ReturnType<typeof backgroundCheck> | undefined;
		let busy = false;
		async function respond(input: unknown) {
			if (findings) {
				const command = inspectRequest.safeParse(input);
				if (command.success) {
					const req = command.data;
					if (
						"generation" in req &&
						(busy || req.generation !== state.generation)
					)
						throw new Error("Stale review");
					if (req.action === "freeze") {
						if (!project) throw new Error("No live preview");
						return project.snapshot(req.view, req.driver);
					}
					if (
						req.action === "save-finding" &&
						(req.project
							? !project?.owns(req.project.view, req.project.driver)
							: preparedReview)
					)
						throw new Error("The view changed");
					return findings.handle(req);
				}
			}
			if (library && access) {
				const request = libraryRequest.safeParse(input);
				if (request.success) return access(request.data, history);
			}
			if (options.background) {
				const extra = historyRequest.safeParse(input);
				if (extra.success) {
					const req = extra.data;
					if (req.action === "independent")
						return { token: await reviewers.independent() };
					if (req.action === "comparison") return reviewers.summary(user);
					if (req.action === "submit") {
						if (req.generation !== state.generation) throw new Error();
						const ids =
							req.share && history
								? (await history.prune()).clips
										.filter((c) => c.complete)
										.map((c) => c.id)
								: [];
						return reviewers.submit(user, state, req.share, ids);
					}
					if (!history || !options.capture) throw new Error();
					if (
						(req.action === "clip" || req.action === "history") &&
						req.reviewer
					) {
						const shared = await reviewers.sharedFile(user, req.reviewer);
						return reviewHistory(
							guide,
							shared.file,
							options.background,
							options.capture,
						).handle(req, shared.evidence);
					}
					if (
						req.action === "capture" &&
						(await reviewers.summary(user)).submitted
					)
						throw new Error();
					const result = await history.handle(req);
					if (library && req.action === "regression") {
						library.atomic(() => {
							const test = regressionRecord.parse(result);
							const name = `${test.input.observationId} · ${test.result.status}`;
							library.put(
								source,
								"finding",
								`${name}.json`,
								Buffer.from(JSON.stringify(test)),
							);
							if (test.result.source)
								library.put(
									source,
									"regression",
									`${test.input.observationId}.spec.mjs`,
									Buffer.from(test.result.source),
								);
						});
					}
					return result;
				}
			}
			const request = reviewRequest.parse(input);
			if (request.action === "background" && background)
				return background.status();
			if (busy) throw new Error("Wait for the current review action.");
			if (request.action === "load") {
				state = await readState();
				const root = options.background ?? options.archive?.root;
				const task = options.task ?? options.archive?.task;
				const requests =
					library && root && task && !options.retest
						? await pendingVerifyActions(root, task, guide.guideId)
						: [];
				if (options.background && !state.approval)
					background ??= startBackground(options.background);
				return {
					background:
						options.background && state.approval
							? { message: "Saved Playwright result", status: "passed" }
							: background?.status(),
					capture: options.capture,
					dashboard: user.id === "local" ? options.dashboard : undefined,
					findings: findings ? { days: options.capture?.days ?? 7 } : undefined,
					fix: fix?.head,
					guide,
					library: !!library && !!access,
					...(requests.length && {
						widgets: requests.map((a) =>
							createSurface("VerifyStep", a.id, { actions: [a], recent: [] }),
						),
					}),
					libraryGuide: options.retest?.id,
					live: !!options.live || !!options.native,
					missing,
					native: !!options.native,
					projectObservation: project ? target : undefined,
					recordings: recordings.filter(
						(a) =>
							options.retained?.includes(a) ||
							Date.now() - Date.parse(a.recordedAt) < lifetime,
					),
					retest: options.retest?.run,
					retestObservation: options.retest?.observationId,
					reviewer: options.background
						? await reviewers.summary(user)
						: undefined,
					state: start < 0 ? state : { ...state, position: start },
					...(options.start && { start: options.start }),
				};
			}
			busy = true;
			try {
				if (request.action === "background") throw new Error();
				if (request.action === "prepare" || request.action === "project") {
					if (
						!project ||
						request.generation !== state.generation ||
						(await reviewers.summary(user)).submitted
					)
						throw new Error();
					if (request.action === "prepare") {
						if (request.observationId && request.observationId !== target) {
							if (!login || !options.background) throw new Error();
							const next = projectPreview(
								guide,
								options.background,
								request.observationId,
								login,
								project.authorized,
							);
							project.close();
							project = next;
							target = request.observationId;
						}
						preparedReview = true;
						const frame = await project.start(
							{
								height: request.height,
								width: request.width,
							},
							request.colorScheme,
						);
						return { ...frame, background: background?.status() };
					}
					if (request.intent === "explore" && !findings)
						throw new Error("No local review");
					const authorized = project.authorized.size;
					const frame = await project.control(request);
					if (request.intent === "release") {
						preparedReview = false;
						return {};
					}
					if (
						project.authorized.size > authorized &&
						background?.status().status === "failed"
					)
						background.retry();
					return { ...frame, background: background?.status() };
				}
				if (request.action === "rerun" || request.action === "approve") {
					if (
						request.action === "rerun" &&
						!background &&
						options.background &&
						request.generation === state.generation &&
						request.generation === (await readState()).generation
					) {
						background = startBackground(options.background);
						return background.status();
					}
					if (
						!background ||
						request.generation !== state.generation ||
						request.generation !== (await readState()).generation
					)
						throw new Error();
					if (request.action === "rerun") {
						background.retry();
						return background.status();
					}
					const fresh = (at: number) =>
						state.decisions.every((d) => {
							const age = at - Date.parse(d.observedAt);
							return age >= 0 && age < lifetime;
						});
					if (
						state.approval ||
						!canApproveNative(guide, state.decisions) ||
						!fresh(Date.now())
					)
						throw new Error();
					const approval = await background.approval();
					if (!fresh(Date.parse(approval.approvedAt))) throw new Error();
					return await save(
						request.generation,
						guideSession.parse({
							...state,
							approval,
							generation: request.generation + 1,
							position: checks.length,
						}),
					);
				}
				if (request.action === "draft") {
					if (
						request.generation !== (await readState()).generation ||
						request.generation !== state.generation
					)
						throw new Error();
					return draftReview(guide, state.decisions, {
						...request,
						approval: state.approval,
					});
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
					if (request.result && needsAction())
						return { message: step.instruction, status: "action" };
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
						inspected = observation.id;
					}
					return inspection;
				}
				if (
					request.action !== "decide" ||
					request.generation !== state.generation
				)
					throw new Error("Reload this review.");
				if (
					request.view ||
					((preparedReview || login) && request.mode === "native")
				) {
					if (!project || request.mode !== "native" || !request.view)
						throw new Error("Recheck this result first.");
					await project.validate(
						request.view,
						request.id,
						request.verdict === "confirm",
					);
				}
				const attempt = recordings.find(
					(r) =>
						r.attemptId === request.attemptId &&
						(options.retained?.includes(r) ||
							Date.now() - Date.parse(r.recordedAt) < lifetime),
				);
				const recorded = attempt?.frames.find(
					(f) => f.observationId === observation.id,
				);
				const actual =
					request.mode === "live" && activeJourney === journey.id
						? await live?.inspect(journey.id, step.id, observation.id)
						: undefined;
				if (
					(request.mode === "native" &&
						(!options.native || request.attemptId)) ||
					(request.mode === "live" && options.native) ||
					(request.mode === "live" && request.attemptId) ||
					(request.mode === "replay" && request.attemptId && !attempt)
				)
					throw new Error();
				if (
					request.verdict === "confirm" &&
					request.mode !== "native" &&
					(request.mode === "live"
						? actual?.status !== "ready" ||
							inspected !== observation.id ||
							blocked() ||
							needsAction()
						: recorded?.outcome !== "pass")
				)
					throw new Error("Recheck this result first.");
				const decision = {
					actual:
						request.mode === "native"
							? "unverified"
							: (actual?.status ?? recorded?.outcome ?? "unavailable"),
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
					approval: undefined,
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
				if (options.background && canApproveNative(guide, next.decisions))
					next.position = checks.length;
				const saved = await save(request.generation, next);
				if (request.view) {
					if (!findings) project?.close();
					preparedReview = false;
				}
				if (options.background)
					background ??= startBackground(options.background);
				return saved;
			} finally {
				busy = false;
			}
		}
		let pending = Promise.resolve();
		return {
			close() {
				project?.close();
				background?.close();
			},
			prune: () => Promise.all([history?.prune(), findings?.prune()]),
			respond(input: unknown) {
				if (!project) return respond(input);
				const result = pending.then(() => respond(input));
				pending = result.then(
					() => {},
					() => {},
				);
				return result;
			},
		};
	}
	const { server, url } = await serveLocalView(
		"review",
		html,
		async (input) => {
			if (!input || typeof input !== "object") throw new Error();
			const { credential, ...request } = input as {
				credential?: unknown;
				action?: unknown;
			};
			if (credential !== undefined && typeof credential !== "string")
				throw new Error();
			if (reviewers.configured && !credential && request.action === "load")
				return { login: true };
			const user = await reviewers.resolve(credential);
			let session = sessions.get(user.id);
			if (!session) {
				session = openSession(user);
				sessions.set(user.id, session);
			}
			return (await session).respond(request);
		},
		options.reviewPort,
		!!options.capture,
		group,
		!!options.task && !!options.native && !!options.background,
	);
	const cleanup = setInterval(
		() => {
			for (const session of sessions.values())
				void session.then((s) => s.prune()).catch(() => {});
		},
		60 * 60 * 1000,
	);
	cleanup.unref();
	server.on("close", () => {
		clearInterval(cleanup);
		db?.close();
		for (const session of sessions.values())
			void session.then((s) => s.close()).catch(() => {});
		void live?.close();
	});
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
	return { openFix, page: live?.page, server, url };
}

export async function startGuide(
	guide: WebGuide,
	options: Parameters<typeof serveGuide>[1],
) {
	const html = await readFile(
		new URL("./verify.html", import.meta.url),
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
