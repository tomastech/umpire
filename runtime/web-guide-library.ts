import { readFile, stat } from "node:fs/promises";
import { basename } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { sha } from "@umpire/contracts/contracts";
import type { LibraryResult } from "@umpire/contracts/verification-library";
import {
	checkpoints,
	type GuideAttempt,
	type WebGuide,
	webGuide,
} from "@umpire/contracts/web-guide";
import { clip, regressionRecord } from "@umpire/contracts/web-guide-history";
import { z } from "zod";
import { TrackingError } from "./tracking-store.ts";
import {
	openLibrary,
	readLibrary,
	type VerificationLibrary,
} from "./verification-library.ts";
import type { LoginSession } from "./verify-login.ts";
import { backgroundCheck } from "./web-guide-background.ts";
import type { reviewHistory } from "./web-guide-history.ts";
import { runRegression } from "./web-guide-regression.ts";

const id = webGuide.shape.guideId;
const runId = z.number().int().positive();
const asset = z.string().min(1).max(128);
export function screenshotMime(bytes: Uint8Array) {
	return bytes[0] === 137
		? "image/png"
		: bytes[0] === 82
			? "image/webp"
			: "image/jpeg";
}
export const libraryRequest = z.discriminatedUnion("action", [
	z.strictObject({ action: z.literal("library") }),
	z.strictObject({ action: z.literal("version"), id }),
	z.strictObject({ action: z.literal("failure"), id, run: runId }),
	z.strictObject({ action: z.literal("verify-fix"), id, run: runId }),
	z.strictObject({
		action: z.literal("asset"),
		asset,
		id,
		taskImage: z.boolean(),
	}),
	z.strictObject({ action: z.literal("remove-session"), asset, id }),
	z.strictObject({ action: z.literal("retain-clip"), clip: z.uuid() }),
	z.strictObject({ action: z.literal("run-guide"), build: sha, id }),
]);

export async function registerGuide(
	db: VerificationLibrary,
	task: string,
	guide: WebGuide,
	attempts: GuideAttempt[],
	prerelease: boolean,
	screenshots: string[] = [],
) {
	if (guide.authentication && (attempts.length || screenshots.length))
		throw new TrackingError(
			"Authenticated reviews cannot attach recordings or screenshots.",
		);
	const images = await Promise.all(
		screenshots.map(async (path) => {
			const file = await stat(path);
			if (!file.isFile() || file.size > 16 * 1024 * 1024)
				throw new TrackingError("Select a task screenshot up to 16 MiB.");
			return { bytes: await readFile(path), name: basename(path) };
		}),
	);
	db.atomic(() => {
		db.register(task, guide, prerelease);
		for (const { name, bytes } of images) db.screenshot(task, name, bytes);
		for (const attempt of attempts) {
			db.put(
				guide.guideId,
				"attempt",
				`${attempt.test.replace(/[\p{Cc}\\/]/gu, " ").slice(0, 200)} · ${attempt.status}`,
				Buffer.from(JSON.stringify(attempt)),
			);
			for (const frame of attempt.frames)
				db.put(
					guide.guideId,
					"screenshot",
					`${frame.observationId} · ${frame.outcome}.jpg`,
					Buffer.from(frame.image, "base64"),
				);
		}
	});
}

export type OpenFix = (
	target: WebGuide,
	source: { id: string; run: number; task: string; observationId: string },
) => Promise<string>;

export function dashboardLibrary(active?: {
	signIn?: () => Promise<LoginSession>;
	openFix?: OpenFix;
	root: string;
	guide: WebGuide;
	fix?: WebGuide;
	synthetic?: boolean;
}) {
	let running = false;
	return async (project: string, input: unknown) => {
		const request = libraryRequest.parse(input);
		const target = active?.root === project ? active : undefined;
		const run = request.action === "run-guide";
		if (running && request.action === "verify-fix") throw new Error();
		if (
			!run &&
			request.action !== "library" &&
			request.action !== "version" &&
			request.action !== "failure" &&
			request.action !== "verify-fix"
		)
			throw new Error();
		if (
			run &&
			(running ||
				!target ||
				(target.guide.head !== request.build &&
					target.fix?.head !== request.build))
		)
			throw new Error();
		if (run) running = true;
		let db: VerificationLibrary | undefined;
		try {
			db = run ? await openLibrary(project) : await readLibrary(project);
			if (!db) {
				if (request.action === "library") return { entries: [], targets: [] };
				throw new Error();
			}
			const access = libraryAccess(
				db,
				project,
				target?.guide,
				target?.fix,
				"dashboard",
				target?.openFix,
				target?.guide.guideId,
				!!target?.synthetic,
				run ? await target?.signIn?.() : undefined,
			);
			return await access(request);
		} finally {
			if (run) running = false;
			db?.close();
		}
	};
}

function compatible(guide: WebGuide, target: WebGuide) {
	return (
		guide.repo === target.repo &&
		guide.environment === target.environment &&
		guide.authentication === target.authentication &&
		guide.role === target.role &&
		guide.fixture === target.fixture &&
		guide.journeys.length > 0
	);
}

export function suiteCheck(
	db: VerificationLibrary,
	root: string,
	source: string,
	plan: WebGuide,
	{
		saved,
		login,
		synthetic,
		authorized,
	}: {
		saved?: (value: LibraryResult) => void;
		login?: LoginSession;
		synthetic: boolean;
		authorized?: ReadonlySet<string>;
	},
) {
	const build = plan.head;
	let failure: GuideAttempt | undefined;
	function capture(attempt: GuideAttempt) {
		failure ??=
			attempt.guideId === plan.guideId
				? { ...attempt, guideId: source }
				: attempt;
	}
	return backgroundCheck(plan, root, {
		authorized,
		captureFailure: synthetic ? capture : undefined,
		login,
		readOnly: true,
		async regressions() {
			const marks = new Set<string>();
			let failed = 0,
				blocked = 0;
			for (const file of db.findings(source)) {
				const record = regressionRecord.parse(
					JSON.parse(Buffer.from(db.get(file.guideId, file.id)).toString()),
				);
				if (!record.original || marks.has(record.mark)) continue;
				marks.add(record.mark);
				if (!synthetic) {
					blocked++;
					continue;
				}
				const original = db.guide(file.guideId);
				const result = await runRegression(
					original,
					root,
					{
						...record.input,
						build: build === original.head ? undefined : build,
					},
					record.original,
					synthetic,
					plan.preview,
					capture,
				);
				if (result.status === "manual") blocked++;
				else if (result.failures) failed++;
			}

			if (blocked && !synthetic)
				return {
					message: `${blocked} blocked · Generated regression tests require a synthetic preview.`,
					outcome: "blocked",
				};
			return {
				message: marks.size
					? `${marks.size} regression tests, ${failed} failed, ${blocked} blocked`
					: "",
				outcome: failed ? "failed" : blocked ? "blocked" : "passed",
			};
		},
		report(check, blocked, failedObservationId) {
			const outcome = blocked
				? "blocked"
				: check.status === "passed"
					? "passed"
					: "failed";
			const replay = outcome === "failed" ? failure : undefined;
			failure = undefined;
			try {
				let result: LibraryResult;
				try {
					result = db.result(
						source,
						build,
						outcome,
						check.message,
						"suite",
						replay,
						!synthetic && outcome === "failed"
							? failedObservationId
							: undefined,
					);
				} catch (error) {
					if (!replay) throw error;
					result = db.result(source, build, outcome, check.message);
				}
				saved?.(result);
			} catch {
				console.error(
					"Could not save this regression run to the local library.",
				);
			}
		},
	});
}

export function libraryAccess(
	db: VerificationLibrary,
	root: string,
	active?: WebGuide,
	fix?: WebGuide,
	view?: "dashboard" | { task: string },
	openFix?: OpenFix,
	source = active?.guideId,
	synthetic = false,
	login?: LoginSession,
) {
	const catalog = view === "dashboard";
	const archiveTask = catalog ? undefined : view?.task;
	const plans = archiveTask || !active ? [] : fix ? [active, fix] : [active];
	let running = false;
	function sameTask(guide: WebGuide, plan: WebGuide) {
		const task = source && db.task(source);
		const owner = db.task(plan.guideId);
		return (
			!!task && db.task(guide.guideId) === task && (!owner || owner === task)
		);
	}
	function runnable(guide: WebGuide) {
		if (synthetic) return true;
		return (
			(source === guide.guideId ||
				plans.some((p) => p.guideId === guide.guideId)) &&
			plans.length > 0 &&
			plans.every(
				(plan) =>
					compatible(guide, plan) &&
					isDeepStrictEqual(guide.journeys, plan.journeys) &&
					sameTask(guide, plan),
			)
		);
	}
	function fixFor(guide: WebGuide, result: LibraryResult) {
		const plan = fix ?? active;
		if (
			openFix &&
			active &&
			plan &&
			plan.head !== result.build &&
			compatible(guide, plan) &&
			sameTask(guide, plan) &&
			isDeepStrictEqual(guide.journeys, plan.journeys) &&
			(synthetic || isDeepStrictEqual(guide.journeys, active.journeys))
		)
			return plan;
	}
	function withFix(guide: WebGuide, result: LibraryResult) {
		if (
			!result.replay &&
			result.outcome === "failed" &&
			result.scope === "suite"
		) {
			const target = fixFor(guide, result);
			const failed = target && db.failedCheck(guide.guideId, result.id);
			if (
				failed &&
				checkpoints(guide).some(
					({ observation }) => observation.id === failed.observationId,
				)
			)
				return { ...result, fixBuild: target.head };
		}
		return result;
	}
	async function run(guide: WebGuide, target: WebGuide) {
		if (!compatible(guide, target))
			return db.result(
				guide.guideId,
				target.head,
				"blocked",
				"Choose a matching project, browser, fixture and role with runnable steps.",
			);
		let result: LibraryResult | undefined;
		const check = suiteCheck(
			db,
			root,
			guide.guideId,
			{
				...guide,
				head: target.head,
				preview: target.preview,
				revision: { ...guide.revision, head: target.head },
			},
			{
				login,
				saved(value) {
					result = value;
				},
				synthetic,
			},
		);
		await check.finished;
		if (!result) throw new Error();
		return withFix(guide, result);
	}
	return async (
		request: z.infer<typeof libraryRequest>,
		history?: ReturnType<typeof reviewHistory>,
	) => {
		if (
			archiveTask &&
			request.action !== "library" &&
			((request.action !== "asset" &&
				request.action !== "version" &&
				request.action !== "failure") ||
				!db.list(archiveTask).some((entry) => entry.guideId === request.id))
		)
			throw new Error();
		if (request.action === "retain-clip") {
			if (!source || !synthetic) throw new Error();
			const saved = clip.parse(
				await history?.handle({ action: "clip", id: request.clip }),
			);
			if (!saved.complete) throw new Error();
			db.put(
				source,
				"session",
				`Session · ${saved.id.slice(0, 8)}`,
				Buffer.from(JSON.stringify(saved)),
			);
			return { saved: true };
		}
		if (request.action === "library")
			return {
				entries: db.list(archiveTask).map((entry) => {
					const guide = db.guide(entry.guideId);
					return {
						...entry,
						...(entry.result ? { result: withFix(guide, entry.result) } : {}),
						...(plans.length && !runnable(guide) ? { runnable: false } : {}),
						assets: catalog ? [] : entry.assets,
						journeys: guide.journeys.map((j) => j.test),
						screenshots: catalog ? [] : db.screenshots(entry.task),
					};
				}),
				targets: plans.map((p, i) => ({
					build: p.head,
					label: i ? "Fixed build" : "Current preview",
				})),
			};
		const guide = db.guide(request.id);
		if (request.action === "failure" || request.action === "verify-fix") {
			const check =
				request.action === "verify-fix"
					? db.failedCheck(request.id, request.run)
					: undefined;
			const replay = check ? undefined : db.failure(request.id, request.run);
			const result = check?.result ?? replay?.result;
			if (!result) throw new Error();
			const target =
				!replay || isDeepStrictEqual(replay.guide.journeys, guide.journeys)
					? fixFor(guide, result)
					: undefined;
			if (request.action === "failure") {
				if (!replay) throw new Error();
				const { attempt, guide: recorded } = replay;
				const regression = attempt.regression;
				const cues = checkpoints(recorded).map(({ step, observation }) => ({
					id: observation.id,
					label: regression
						? `Generated regression · Expected ${regression.check}${regression.expected === undefined ? "" : ` “${regression.expected}”`}`
						: `${step.instruction} ${observation.question}`,
				}));
				return {
					attempt: { ...attempt, rrweb: undefined },
					build: target?.head,
					cues,
				};
			}
			const observationId =
				check?.observationId ??
				replay?.attempt.frames.find((frame) => frame.outcome === "fail")
					?.observationId;
			const task = db.task(request.id);
			if (
				!task ||
				!observationId ||
				!target ||
				!openFix ||
				running ||
				!checkpoints(target).some(
					({ observation }) => observation.id === observationId,
				)
			)
				throw new Error();
			return {
				url: await openFix(target, {
					id: request.id,
					observationId,
					run: request.run,
					task,
				}),
			};
		}
		if (request.action === "version") {
			const { fixture, role, environment, journeys } = guide;
			const results = db
				.results(request.id)
				.map((result) => withFix(guide, result));
			if (!catalog) return { guide, results };
			return {
				outline: {
					environment,
					fixture,
					journeys: journeys.map(({ test, steps }) => ({
						steps: steps.map(({ instruction, observations }) => ({
							instruction,
							observations: observations.map(({ question }) => ({ question })),
						})),
						test,
					})),
					role,
				},
				results,
			};
		}
		if (request.action === "run-guide") {
			const target = plans.find((p) => p.head === request.build);
			if (!target || running || !runnable(guide)) throw new Error();
			running = true;
			try {
				return await run(guide, target);
			} finally {
				running = false;
			}
		}
		const entry = db.list().find((e) => e.guideId === request.id);
		if (!entry) throw new Error();
		const taskImage = request.action === "asset" && request.taskImage;
		const file = (taskImage ? db.screenshots(entry.task) : entry.assets).find(
			(a) => a.id === request.asset,
		);
		if (!file) throw new Error();
		if (request.action === "remove-session") {
			if (file.kind !== "session") throw new Error();
			db.deleteAsset(request.id, file.id);
			return {};
		}
		const bytes = Buffer.from(
			taskImage ? db.image(entry.task, file.id) : db.get(request.id, file.id),
		);
		const mime =
			file.kind === "screenshot"
				? screenshotMime(bytes)
				: file.kind === "regression"
					? "text/plain"
					: "application/json";
		return { base64: bytes.toString("base64"), mime };
	};
}
