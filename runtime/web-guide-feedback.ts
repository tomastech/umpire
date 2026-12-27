import {
	canApproveNative,
	checkpoints,
	type GuideApproval,
	type GuideSession,
	guideApproval,
	guideSession,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { z } from "zod";
import { assertPublishable } from "./publication.ts";
import { fingerprint } from "./store.ts";
import { remoteTextFlagged } from "./tracking-review.ts";
import { TrackingError } from "./tracking-store.ts";

type Decisions = GuideSession["decisions"];
const marker = "UMPIRE-REVIEW/1 ";
const maximum = 60000;
function hold(): never {
	throw new TrackingError(
		"Review held. Check the original report, privacy, size and reviewed revision.",
	);
}
export function safe(value: unknown) {
	assertPublishable(value);
	const content = JSON.stringify(value);
	if (
		remoteTextFlagged(content) ||
		/[<>@\x60]|:\/\/|\bdata:|\p{Cf}/iu.test(content)
	)
		hold();
}
export function outcome(
	guide: WebGuide,
	decisions: Decisions,
	approval?: GuideApproval,
) {
	const total = checkpoints(guide).length;
	const rejected = decisions.filter((d) => d.verdict === "reject").length;
	if (rejected && !approval)
		return rejected === total && !guide.manual.length
			? "Reject all checks"
			: "Request changes";
	if (approval) {
		const approved = Date.parse(approval.approvedAt);
		const checked = Date.parse(approval.checkedAt);
		if (
			!canApproveNative(guide, decisions) ||
			approval.guideId !== guide.guideId ||
			approved > Date.now() ||
			checked > approved ||
			approved - checked > 30 * 60_000 ||
			decisions.some((d) => Date.parse(d.observedAt) > approved)
		)
			hold();
	} else if (
		!total ||
		guide.manual.length ||
		decisions.length !== total ||
		decisions.some(
			(d) =>
				d.verdict !== "confirm" ||
				d.mode !== "live" ||
				d.actual !== "ready" ||
				!d.attemptId,
		)
	)
		return "Incomplete";
	return decisions.some((d) => d.note.trim())
		? "Approve with comments"
		: "Approve";
}
export function draftReview(
	guide: WebGuide,
	answers: Decisions,
	options: {
		id?: string;
		format: "text" | "markdown";
		omit?: boolean;
		approval?: GuideApproval;
	},
) {
	const checks = checkpoints(guide).filter(
		(c) => !options.id || c.observation.id === options.id,
	);
	const decisions = guideSession.shape.decisions.parse(
		answers
			.filter((d) => !options.id || d.observationId === options.id)
			.map((d) => (options.omit ? { ...d, note: "" } : d)),
	);
	const seen = new Set(checks.map((c) => c.observation.id));
	if (
		(options.id && !checks.length) ||
		decisions.some(
			(d) =>
				!seen.delete(d.observationId) ||
				Date.parse(d.observedAt) > Date.now() ||
				(d.mode === "native"
					? d.actual !== "unverified" || !!d.attemptId
					: d.verdict === "confirm" &&
						(!d.attemptId ||
							d.actual !== (d.mode === "live" ? "ready" : "pass"))),
		)
	)
		hold();
	const approval = options.id ? undefined : options.approval;
	const packageData = {
		...(approval ? { approval } : {}),
		build: guide.preview.build,
		decisions,
		environment: guide.environment,
		finding: options.id,
		guideId: guide.guideId,
		provenance: "Local draft",
		pullRequest: guide.pullRequest,
		repo: guide.repo,
		revision: guide.revision,
		schemaVersion: 1,
	};
	const verdict = options.id
		? "Single finding"
		: outcome(guide, decisions, approval);
	const markdown = options.format === "markdown";
	const lines = [
		`${verdict} · ${guide.repo}${guide.pullRequest ? ` #${guide.pullRequest}` : ""} · ${guide.head.slice(0, 12)}`,
	];
	if (approval)
		lines.push(
			`Integrated review approved · Playwright passed · ${approval.checkedAt} · ${approval.attemptId}`,
		);
	for (const { observation: o, journey, step } of checks) {
		const d = decisions.find((a) => a.observationId === o.id);
		lines.push(
			[
				`${journey.id}/${step.id}/${o.id}`,
				o.human,
				step.action.kind === "press" ? step.action.key : step.action.kind,
				step.instruction,
				o.question,
				o.target.name,
				o.check +
					(o.expected !== undefined ? ` ${JSON.stringify(o.expected)}` : ""),
				d
					? approval
						? "Human confirmed · Playwright passed"
						: `${d.mode} ${d.actual} → ${d.verdict}`
					: "pending",
				d?.note.trim(),
			]
				.filter(Boolean)
				.join(" · ")
				.replaceAll(/\s+/gu, " "),
		);
	}
	if (!options.id)
		for (const m of guide.manual)
			lines.push(`${m.criterionId} · Pending manual check`);
	safe([packageData, ...lines]);
	const payload =
		marker +
		JSON.stringify({ ...packageData, digest: fingerprint(packageData) });
	const fence = "\x60\x60\x60";
	const report = markdown
		? `## ${lines[0]}\n\n${lines
				.slice(1)
				.map((l) => `- ${l.replaceAll(/([\\[\]_*~|])/g, "\\$1")}`)
				.join("\n")}\n\n${fence}text\n${payload}\n${fence}`
		: [...lines, "", payload].join("\n");
	if (Buffer.byteLength(report) > maximum) hold();
	return report;
}

export function parseReview(guide: WebGuide, input: string) {
	const report = input.trim().replaceAll("\r\n", "\n");
	const lines = report.split("\n").filter((l) => l.startsWith(marker));
	if (Buffer.byteLength(input) > maximum || lines.length !== 1) hold();
	try {
		const { decisions, finding, approval } = z
			.object({
				approval: guideApproval.optional(),
				decisions: guideSession.shape.decisions,
				finding: z.string().optional(),
			})
			.parse(JSON.parse(lines[0].slice(marker.length)));
		if (
			report !==
			draftReview(guide, decisions, {
				approval,
				format: report.startsWith("## ") ? "markdown" : "text",
				id: finding,
			})
		)
			hold();
		return { approval, decisions, finding };
	} catch {
		hold();
	}
}
