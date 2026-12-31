import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DashboardVerificationAssets } from "@umpire/contracts/dashboard-model";
import { guideAttempt, type WebGuide } from "@umpire/contracts/web-guide";
import { startBrowserDashboard } from "@umpire/dashboard-server";
import { localViewGroup } from "./setup-http.ts";
import {
	TrackingError,
	trackingPath,
	trackingSource,
} from "./tracking-database.ts";
import { pendingVerifyActions } from "./user-actions.ts";
import { readLibrary } from "./verification-library.ts";
import { dashboardBugs } from "./web-guide-bug.ts";
import { dashboardLibrary, screenshotMime } from "./web-guide-library.ts";
import { serveGuide } from "./web-guide-session.ts";

type Options = Parameters<typeof serveGuide>[1];
type Active = { guide: WebGuide; options: Options };

export function dashboardVerification(active?: Active) {
	const group = localViewGroup();
	const sessions = new Map<string, ReturnType<typeof serveGuide>>();
	function live(project: string, task: string, guide: WebGuide) {
		const plan = active?.guide;
		return (
			!!plan &&
			active.options.background === project &&
			(!!active.options.capture ||
				(task === active.options.task && guide.guideId === plan.guideId)) &&
			guide.head === plan.head &&
			guide.preview.origin === plan.preview.origin &&
			guide.repo === plan.repo &&
			guide.environment === plan.environment &&
			guide.authentication === plan.authentication &&
			guide.role === plan.role &&
			guide.fixture === plan.fixture &&
			guide.journeys.length > 0
		);
	}
	function launch(project: string, guide: WebGuide, options: Options) {
		const key = JSON.stringify([
			project,
			guide.guideId,
			options.task ?? options.archive?.task,
			options.start,
		]);
		let current = sessions.get(key);
		if (!current) {
			current = readFile(new URL("./verify.html", import.meta.url), "utf8")
				.then((html) => serveGuide(guide, { ...options, group }, html))
				.catch((error) => {
					sessions.delete(key);
					throw error;
				});
			sessions.set(key, current);
		}
		return current;
	}
	return {
		bug: dashboardBugs(
			active?.options.background
				? {
						fix: active.options.fix,
						guide: active.guide,
						root: active.options.background,
						synthetic: !!active.options.capture,
					}
				: undefined,
		),
		catalog: dashboardLibrary(
			active?.options.background
				? {
						fix: active.options.fix,
						guide: active.guide,
						async openFix(target, source) {
							if (!active.options.background) throw new Error();
							const { openFix } = await launch(
								active.options.background,
								active.guide,
								active.options,
							);
							if (!openFix) throw new Error();
							return openFix(target, source);
						},
						root: active.options.background,
						signIn: active.options.signIn,
						synthetic: !!active.options.capture,
					}
				: undefined,
		),
		close() {
			for (const session of sessions.values())
				void session
					.then(({ server }) => {
						if (server.listening) server.close();
					})
					.catch(() => {});
		},
		async image(project: string, task: string, imageId: string) {
			const db = await readLibrary(project);
			if (!db) throw new TrackingError("No screenshots saved.");
			try {
				const bytes = Buffer.from(db.image(task, imageId));
				return `data:${screenshotMime(bytes)};base64,${bytes.toString("base64")}`;
			} finally {
				db.close();
			}
		},
		launch,
		async list(
			project: string,
			task: string,
		): Promise<DashboardVerificationAssets> {
			const db = await readLibrary(project);
			if (!db) return { guides: [], screenshots: [] };
			try {
				const guides = db
					.list(task)
					.filter((entry) => entry.latest)
					.map((entry) => {
						const guide = db.guide(entry.guideId);
						return {
							guideId: entry.guideId,
							head: guide.head,
							live: live(project, task, guide),
							name:
								guide.journeys
									.map((j) => j.test)
									.join(" · ")
									.slice(0, 200) || guide.fixture,
							prerelease: entry.prerelease,
							result:
								entry.result?.build === guide.head
									? entry.result.outcome
									: undefined,
						};
					});
				return {
					...(db.bug(task) && { bug: true }),
					guides,
					screenshots: db
						.screenshots(task)
						.map(({ id, name }) => ({ id, name })),
				};
			} finally {
				db.close();
			}
		},
		async open(
			project: string,
			task: string,
			id: string,
			origin: string,
			observationId?: string,
		) {
			const db = await readLibrary(project);
			if (!db) throw new TrackingError("No verifications saved.");
			try {
				const entry = db.list(task).find((e) => e.guideId === id && e.latest);
				if (!entry) throw new TrackingError("Refresh this task.");
				const guide = db.guide(id);
				const retained = entry.assets
					.filter((a) => a.kind === "attempt")
					.slice(-6)
					.map((a) =>
						guideAttempt.parse(
							JSON.parse(Buffer.from(db.get(id, a.id)).toString()),
						),
					);
				const owner =
					active && live(project, task, guide) ? active.options : undefined;
				const directory =
					owner?.directory ??
					join(
						dirname(
							await trackingPath((await trackingSource(project)).primary),
						),
						"dashboard-reviews",
					);
				const options: Options = {
					archive: owner ? undefined : { root: project, task },
					attempts: [],
					dashboard: `${origin}/#task=${encodeURIComponent(task)}`,
					directory,
					retained,
					...(owner && {
						background: owner.background,
						capture: owner.capture,
						fix: id === active?.guide.guideId ? owner.fix : undefined,
						native: true,
						prerelease: entry.prerelease,
						signIn: owner.signIn,
						suiteTarget: owner.fix,
						task,
					}),
					start: observationId ?? (owner?.signIn ? owner.start : undefined),
				};
				return (await launch(project, guide, options)).url;
			} finally {
				db.close();
			}
		},
		pending:
			active?.options.task && active.options.background
				? async (project: string) => {
						if (project !== active.options.background || !active.options.task)
							return [];
						return pendingVerifyActions(
							project,
							active.options.task,
							active.guide.guideId,
						);
					}
				: undefined,
	};
}

export async function startDashboardReview(guide: WebGuide, options: Options) {
	const project = options.background;
	if (!project || !options.task || !options.native || options.reviewers)
		throw new TrackingError(
			"Use --dashboard with --native --background and a local task without reviewer codes.",
		);
	const verification = dashboardVerification({ guide, options });
	const dashboard = await startBrowserDashboard({
		port: 0,
		project,
		runtimeDirectory: fileURLToPath(new URL("./", import.meta.url)),
		verification,
	});
	try {
		const task = `${dashboard.url}/#task=${encodeURIComponent(options.task)}`;
		const { server, url } = await verification.launch(project, guide, {
			...options,
			dashboard: task,
		});
		server.once("close", () => void dashboard.close());
		for (const signal of ["SIGINT", "SIGTERM"] as const)
			process.once(signal, () => verification.close());
		console.log(JSON.stringify({ dashboard: task, url }));
	} catch (e) {
		await dashboard.close();
		throw e;
	}
}
