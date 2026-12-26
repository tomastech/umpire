import { join } from "node:path";
import {
	evidenceSchema,
	type Run,
	sameRevision,
} from "@umpire/contracts/contracts";
import {
	checkpoints,
	type GuideSession,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { z } from "zod";
import { boundJournal, journalDirectory } from "./journal.ts";
import { readBoundedText } from "./project-profile.ts";
import { fingerprint, parseVerificationJournal } from "./store.ts";
import { TrackingError } from "./tracking-store.ts";
import { outcome, parseReview, safe } from "./web-guide-feedback.ts";
import {
	privateReviewDirectory,
	withReviewLock,
	writePrivate,
} from "./web-guide-session.ts";
import { reviewSource } from "./web-guide-source.ts";

type Decisions = GuideSession["decisions"];
type Source = Awaited<ReturnType<typeof reviewSource>>;
export function proposeEvidence(
	guide: WebGuide,
	decisions: Decisions,
	source: Source,
	run: Run,
) {
	if (
		run.repo !== guide.repo ||
		!sameRevision(run.revision, guide.revision) ||
		fingerprint(run.criteria) !== guide.revision.criteriaHash
	)
		throw new TrackingError("Select the matching run and revision.");
	const all = checkpoints(guide);
	if (!source.verified || !outcome(guide, decisions).startsWith("Approve"))
		return [];
	const evidence: Run["evidence"] = [];
	for (const criterionId of new Set(all.map((c) => c.observation.human))) {
		const mapped = decisions.filter((d) =>
			all.some(
				(c) =>
					c.observation.id === d.observationId &&
					c.observation.human === criterionId,
			),
		);
		const id = `guided-${fingerprint([source.source, criterionId, guide.guideId, mapped])}`;
		const current = run.evidence.filter(
			(e) =>
				e.criterionId === criterionId &&
				sameRevision(e.revision, guide.revision),
		);
		if (current.some((e) => e.id !== id))
			throw new TrackingError(
				"Resolve conflicting evidence on this revision before accepting another review.",
			);
		if (!current.length)
			evidence.push(
				evidenceSchema.parse({
					acceptedBy: source.author,
					actor: "human",
					conditions: `Guided live review ${guide.guideId} · ${mapped.length} confirmed observations.`,
					criterionId,
					environment: guide.environment,
					id,
					observedAt: mapped
						.map((d) => d.observedAt)
						.sort()
						.at(-1),
					result: "pass",
					revision: guide.revision,
					schemaVersion: 1,
					source: source.source,
				}),
			);
	}
	return evidence;
}
async function currentRun(id: string, journal?: string) {
	const dir = await boundJournal(
		journalDirectory(journal ? { UMPIRE_DATA_DIR: journal } : process.env),
	);
	const doc = JSON.parse(
		await readBoundedText(
			join(dir, `${z.uuid().parse(id)}.json`),
			2 * 1024 * 1024,
		),
	);
	const { run } = parseVerificationJournal(doc);
	if (run.id !== id)
		throw new TrackingError("The journal belongs to another run.");
	return {
		generation: z.number().int().nonnegative().parse(doc.generation),
		run,
	};
}
function singleFinding(guide: WebGuide, observationId: string, text: string) {
	if (!text.trim() || text.includes("UMPIRE-REVIEW/"))
		throw new TrackingError("Select one short plain text finding.");
	const note = text.trim();
	if (
		note.length > 800 ||
		!checkpoints(guide).some((c) => c.observation.id === observationId)
	)
		throw new TrackingError(
			"Select one known check and at most 800 characters.",
		);
	safe(note);
	return { decisions: [] as Decisions, finding: observationId };
}
export async function receive(
	guide: WebGuide,
	options: {
		feedback?: string;
		source?: string;
		reviewer?: string;
		root?: string;
		observation?: string;
		session?: string;
		save?: string;
		run?: string;
		journal?: string;
	},
) {
	if (
		!!options.feedback === !!options.source ||
		(options.source && !options.root) ||
		(options.save && !options.session)
	)
		throw new TrackingError(
			"Select a feedback file or a GitHub permalink and repository root. Saving requires a private session directory.",
		);
	const source =
		options.source && options.root
			? await reviewSource(
					guide,
					options.root,
					options.source,
					options.reviewer,
				)
			: undefined;
	const text =
		source?.body ?? (await readBoundedText(options.feedback ?? "", 60000));
	const { decisions, finding } = options.observation
		? singleFinding(guide, options.observation, text)
		: parseReview(guide, text);
	const run = options.run
		? await currentRun(options.run, options.journal)
		: undefined;
	const evidence =
		run && source && !finding
			? proposeEvidence(guide, decisions, source, run.run)
			: [];
	const checks = checkpoints(guide);
	const preview = {
		acceptance: "Pending explicit run update",
		author: source?.author ?? "Unverified sender",
		decisions,
		generation: run?.generation,
		guideId: guide.guideId,
		mapping: (options.observation
			? [{ attemptId: undefined, observationId: options.observation }]
			: decisions
		).map((d) => {
			const c = checks.find((c) => c.observation.id === d.observationId);
			if (!c) throw new TrackingError("Unknown observation.");
			return {
				attemptId: d.attemptId,
				criterion: c.observation.human,
				expected: c.observation.expected ?? c.observation.check,
				id: d.observationId,
				journey: c.journey.id,
				step: c.step.id,
			};
		}),
		message: options.observation ? text.trim() : undefined,
		proposedEvidence: evidence,
		review: finding ? "Single finding" : outcome(guide, decisions),
		revision: guide.revision,
		run: options.run,
		source: source?.source,
		verified: !finding && !!source?.verified,
	};
	const digest = fingerprint(preview);
	const response = { ...preview, digest, saved: false };
	if (!options.session) return response;

	if (!options.save) return response;
	if (options.save !== digest)
		throw new TrackingError(
			"The feedback, source or run changed. Preview the mapping again.",
		);
	const dir = await privateReviewDirectory(options.session);
	const path = join(dir, `${guide.guideId}.feedback.json`);
	return withReviewLock(path, async () => {
		let prior: (typeof response)[] = [];
		try {
			prior = z
				.array(
					z
						.object({
							decisions: z.array(
								z
									.object({ observationId: z.string(), verdict: z.string() })
									.passthrough(),
							),
							digest: z.string(),
						})
						.passthrough(),
				)
				.parse(
					JSON.parse(await readBoundedText(path, 4 * 1024 * 1024)),
				) as typeof prior;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		}
		if (prior.some((r) => r.digest === digest))
			return { ...response, saved: true };
		if (
			prior.some((r) =>
				r.decisions.some((a) =>
					decisions.some(
						(b) =>
							a.observationId === b.observationId && a.verdict !== b.verdict,
					),
				),
			)
		)
			throw new TrackingError(
				"Conflicting verdicts. Preserve the prior review and resolve with the reviewer.",
			);
		if (
			run &&
			(await currentRun(run.run.id, options.journal)).generation !==
				run.generation
		)
			throw new TrackingError("Run generation changed.");
		response.saved = true;
		if (
			Buffer.byteLength(JSON.stringify([...prior, response])) >
			4 * 1024 * 1024
		)
			throw new TrackingError("Archive the private feedback history first.");
		await writePrivate(path, [...prior, response]);
		return response;
	});
}
