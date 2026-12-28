import { realpath } from "node:fs/promises";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { sameRevision } from "@umpire/contracts/contracts";
import {
	guideInput,
	type WebGuide,
	webGuide,
} from "@umpire/contracts/web-guide";
import { cleanRevision } from "./pr-verification.ts";
import { readBoundedText } from "./project-profile.ts";
import { fingerprint } from "./store.ts";
import { TrackingError } from "./tracking-store.ts";
import { openLibrary } from "./verification-library.ts";
import { authCommand, authUsage, guideLogin } from "./verify-auth.ts";
import { startDashboardReview } from "./web-guide-dashboard.ts";
import { parseReview } from "./web-guide-feedback.ts";
import { receive } from "./web-guide-import.ts";
import { registerGuide } from "./web-guide-library.ts";
import { recheck } from "./web-guide-recheck.ts";
import { readAttempt, startGuide } from "./web-guide-session.ts";

export function planGuide(input: unknown): WebGuide {
	const parsed = guideInput.safeParse(input);
	if (!parsed.success)
		throw new TrackingError(
			"Invalid web guide. Check revision, criteria, unique checkpoint IDs and targets.",
		);
	const plan = parsed.data;
	const covered = new Set(
		plan.journeys.flatMap((j) =>
			j.steps.flatMap((s) => [
				s.automated,
				...s.observations.map((o) => o.human),
			]),
		),
	);
	return {
		...plan,
		guideId: fingerprint(plan),
		manual: [
			...(plan.unmapped ?? []),
			...plan.criteria
				.filter(
					(c) =>
						!covered.has(c.id) &&
						!plan.unmapped?.some((p) => p.criterionId === c.id),
				)
				.map((c) => ({
					criterionId: c.id,
					reason:
						"Proposed manual check. Supply a mapped journey and a unique visible target.",
				})),
		],
		revision: {
			base: plan.base,
			criteriaHash: fingerprint(plan.criteria),
			head: plan.head,
		},
	};
}
export async function readGuide(file: string) {
	const { guideId, revision, manual, ...input } = webGuide.parse(
		JSON.parse(await readBoundedText(file, 1024 * 1024)),
	);
	const plan = planGuide(input);
	if (
		plan.guideId !== guideId ||
		!sameRevision(plan.revision, revision) ||
		!isDeepStrictEqual(plan.manual, manual)
	)
		throw new TrackingError(
			"The web guide changed. Regenerate it for the reviewed revision.",
		);
	return plan;
}
export const verifyUsage = `umpire verify plan --input FILE [--root DIR]
${authUsage}
umpire verify review --guide FILE --session DIR [--attempt FILE] [--start OBSERVATION]
umpire verify library --root DIR [--task ID --guide FILE]
umpire verify import --guide FILE --feedback FILE
umpire verify recheck --previous FILE --guide FILE --feedback FILE [--affected JOURNEY]`;

export async function verifyCommand([operation, ...args]: string[]) {
	if (!operation || operation === "--help") {
		console.log(`Guided web verification

${verifyUsage}

Plan writes the guide as JSON. Use --root to check the reviewed revision.
Review prints a private URL for the chat’s integrated browser by default.
Keep the session outside the checkout.
Supply up to six --attempt files for Replay. For Live preview, add
--preview ORIGIN --build HEAD. Feedback only unless checks are enabled.
  --native --background --root DIR   Integrated browser with Playwright checks
  --native                           Explicit integrated browser
  --external --root DIR              Separate Chromium window

For integrated review, set a fixed loopback port with --review-port PORT.
With --background, choose --reviewers FILE for independent reviews or
--task ID [--dashboard] [--prerelease] [--fix-guide FILE] for a local task.
Verify fix and --start OBSERVATION use Playwright to prepare a project check.
For a signed-in guide, use --profile dev/ROLE or pilot/ROLE with
--native --background --root DIR. Sign-in requires a private test account.
Use --synthetic only for capture on a disposable loopback fixture.
  --retention-days N (1–7)  --capture-mib N (1–256)

Library lists project verifications. Register one with --task and --guide,
optionally adding --prerelease. Repeat --attempt FILE up to six times and
--screenshot FILE up to twelve times.

Import previews feedback. For a single finding add --observation ID.
For GitHub use --source URL --root DIR [--reviewer LOGIN] instead of --feedback.
Inspect proposed evidence with --run ID --journal DIR. Save locally with
--session DIR --save DIGEST after checking the preview.

Recheck maps the original feedback to a new guide. Use --affected only
for an isolated journey. Pass the returned observation to review --start.`);
		return;
	}
	const file = { type: "string" } as const;
	if (operation === "auth") return authCommand(args);
	if (operation === "import") {
		const { values } = parseArgs({
			args,
			options: {
				feedback: file,
				guide: file,
				journal: file,
				observation: file,
				reviewer: file,
				root: file,
				run: file,
				save: file,
				session: file,
				source: file,
			},
		});
		if (!values.guide) throw new TrackingError("Select the reviewed guide.");
		console.log(
			JSON.stringify(await receive(await readGuide(values.guide), values)),
		);
		return;
	}
	if (operation === "recheck") {
		const { values } = parseArgs({
			args,
			options: { affected: file, feedback: file, guide: file, previous: file },
		});
		if (!values.guide || !values.previous || !values.feedback)
			throw new TrackingError(
				"Select the previous and current guide and the original feedback.",
			);
		const previous = await readGuide(values.previous);
		const { decisions } = parseReview(
			previous,
			await readBoundedText(values.feedback, 60000),
		);
		console.log(
			JSON.stringify(
				recheck(
					previous,
					await readGuide(values.guide),
					decisions,
					values.affected,
				),
			),
		);
		return;
	}
	if (operation === "plan") {
		const { values } = parseArgs({
			args,
			options: { input: { type: "string" }, root: { type: "string" } },
		});
		if (!values.input)
			throw new TrackingError("Use umpire verify plan --input FILE.");
		const guide = planGuide(
			JSON.parse(await readBoundedText(values.input, 768 * 1024)),
		);
		if (
			values.root &&
			(await cleanRevision(await realpath(values.root), guide.base)).head !==
				guide.head
		)
			throw new TrackingError("Select the checkout at the reviewed head.");
		console.log(JSON.stringify(guide));
		return;
	}
	if (operation === "library") {
		const { values } = parseArgs({
			args,
			options: {
				attempt: { multiple: true, type: "string" },
				guide: file,
				prerelease: { type: "boolean" },
				root: file,
				screenshot: { multiple: true, type: "string" },
				task: file,
			},
		});
		if (
			!values.root ||
			!!values.guide !== !!values.task ||
			(!values.task &&
				(values.attempt || values.screenshot || values.prerelease)) ||
			(values.attempt?.length ?? 0) > 6 ||
			(values.screenshot?.length ?? 0) > 12
		)
			throw new TrackingError(
				"Select --root PROJECT to list, or include --task ID and --guide FILE to register a verification with up to six attempts and twelve screenshots.",
			);
		const db = await openLibrary(await realpath(values.root));
		try {
			if (values.guide && values.task) {
				const guide = await readGuide(values.guide);
				const attempts = await Promise.all(
					(values.attempt ?? []).map((path) => readAttempt(guide, path)),
				);
				await registerGuide(
					db,
					values.task,
					guide,
					attempts,
					!!values.prerelease,
					values.screenshot,
				);
			}
			console.log(
				JSON.stringify(
					db.list().map((entry) => ({
						...entry,
						screenshots: db.screenshots(entry.task),
					})),
				),
			);
		} finally {
			db.close();
		}
		return;
	}
	if (operation === "review") {
		const { values } = parseArgs({
			args,
			options: {
				attempt: { multiple: true, type: "string" },
				background: { type: "boolean" },
				build: { type: "string" },
				"capture-mib": file,
				dashboard: { type: "boolean" },
				external: { type: "boolean" },
				"fix-guide": file,
				guide: { type: "string" },
				native: { type: "boolean" },
				prerelease: { type: "boolean" },
				preview: { type: "string" },
				profile: file,
				"retention-days": file,
				"review-port": { type: "string" },
				reviewers: file,
				root: { type: "string" },
				session: { type: "string" },
				start: { type: "string" },
				synthetic: { type: "boolean" },
				task: file,
			},
		});
		if (!values.guide || !values.session || (values.attempt?.length ?? 0) > 6)
			throw new TrackingError(
				"Use umpire verify review --guide FILE --session PRIVATE_DIRECTORY with up to six --attempt files.",
			);
		const plan = await readGuide(values.guide);
		if (values.external && values.native)
			throw new TrackingError("Choose either --external or --native.");
		const native =
			!values.external && !!(values.native || values.preview || values.build);
		const port = values["review-port"];
		if (values.prerelease && !values.task)
			throw new TrackingError("Select --task to mark a pre-release guide.");
		if (
			port !== undefined &&
			(!native ||
				!/^\d{4,5}$/.test(port) ||
				Number(port) < 1024 ||
				Number(port) > 65535)
		)
			throw new TrackingError(
				"Use --review-port with --native and a loopback port from 1024 to 65535.",
			);
		if (values.background && (!native || !values.root))
			throw new TrackingError(
				"Background checks need --native and --root for an authorized disposable preview.",
			);
		if ((values.reviewers || values.synthetic) && !values.background)
			throw new TrackingError(
				"Select native background checks for reviewer access or synthetic capture.",
			);
		const days = Number(values["retention-days"] ?? 7);
		const mib = Number(values["capture-mib"] ?? 64);
		if (
			(!values.synthetic &&
				(values["retention-days"] || values["capture-mib"])) ||
			!Number.isInteger(days) ||
			days < 1 ||
			days > 7 ||
			!Number.isInteger(mib) ||
			mib < 1 ||
			mib > 256
		)
			throw new TrackingError(
				"Use --synthetic with 1–7 retention days and 1–256 MiB per reviewer.",
			);
		const live =
			values.external && values.preview && values.root && values.build
				? {
						build: values.build,
						origin: values.preview,
						root: await realpath(values.root),
					}
				: undefined;
		if (
			(native || values.external || values.root) &&
			((!native && !live) ||
				values.preview !== plan.preview.origin ||
				values.build !== plan.head)
		)
			throw new TrackingError(
				"For live review supply the verified --preview and --build. Add --root for --external.",
			);
		const launch = values.dashboard ? startDashboardReview : startGuide;
		const background =
			values.background && values.root
				? await realpath(values.root)
				: undefined;
		const fix = values["fix-guide"]
			? await readGuide(values["fix-guide"])
			: undefined;
		const profile = values.profile;
		if (
			profile !== undefined &&
			(!profile || !background || !plan.authentication)
		)
			throw new TrackingError(
				"Use the matching --profile and --native --background for a private authenticated guide without recordings or shared reviewers.",
			);
		let session: ReturnType<typeof guideLogin> | undefined;
		await launch(plan, {
			attempts: values.attempt ?? [],
			background,
			capture: values.synthetic ? { days, mib } : undefined,
			directory: values.session,
			fix,
			live,
			native,
			prerelease: values.prerelease,
			reviewers: values.reviewers,
			reviewPort: port ? Number(port) : undefined,
			signIn:
				profile && background
					? () => (session ??= guideLogin(plan, background, profile))
					: undefined,
			start: values.start,
			task: values.task,
		});
		return;
	}
	throw new TrackingError(
		"Choose a verification command. Run umpire verify --help.",
	);
}
