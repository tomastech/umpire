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
import { parseReview } from "./web-guide-feedback.ts";
import { receive } from "./web-guide-import.ts";
import { recheck } from "./web-guide-recheck.ts";
import { startGuide } from "./web-guide-session.ts";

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
export async function webGuideCommand([operation, ...args]: string[]) {
	const file = { type: "string" } as const;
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
			throw new TrackingError("Use web-guide plan --input FILE.");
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
	if (operation === "review") {
		const { values } = parseArgs({
			args,
			options: {
				attempt: { multiple: true, type: "string" },
				build: { type: "string" },
				guide: { type: "string" },
				preview: { type: "string" },
				root: { type: "string" },
				session: { type: "string" },
				start: { type: "string" },
			},
		});
		if (!values.guide || !values.session || (values.attempt?.length ?? 0) > 6)
			throw new TrackingError(
				"Use web-guide review --guide FILE --session PRIVATE_DIRECTORY with up to six --attempt files.",
			);
		const plan = await readGuide(values.guide);
		const live =
			values.preview && values.root && values.build
				? {
						build: values.build,
						origin: values.preview,
						root: await realpath(values.root),
					}
				: undefined;
		if (
			(values.preview || values.root || values.build) &&
			(!live || live.origin !== plan.preview.origin || live.build !== plan.head)
		)
			throw new TrackingError(
				"For live review supply --root, --preview and --build matching the independently verified deployment.",
			);
		await startGuide(plan, {
			attempts: values.attempt ?? [],
			directory: values.session,
			live,
			start: values.start,
		});
		return;
	}
	throw new TrackingError("Choose a web-guide operation.");
}
