import { z } from "zod";

const singleLine = z
	.string()
	.trim()
	.min(1)
	.max(160)
	.regex(/^[^\r\n]+$/);
const unique = <T>(values: T[]) => new Set(values).size === values.length;
const activeStages = ["ready", "in-progress", "in-review", "blocked"] as const;
export const planningStage = z.enum(["backlog", ...activeStages]);
export const moveDestination = z.enum([...activeStages, "done"]);
export const planningPriority = z.enum(["low", "normal", "high", "urgent"]);
const issueType = z.enum(["task", "bug", "research", "umbrella"]);
const planningLabel = singleLine.max(50);
const planningLabels = z
	.array(planningLabel)
	.max(20)
	.refine((values) => unique(values.map((value) => value.toLowerCase())));
const planningCriterion = z.strictObject({
	authority: singleLine.optional(),
	id: z.string().regex(/^[A-Z][A-Z0-9-]{0,31}$/),
	outcome: singleLine,
	verification: singleLine.optional(),
});
export const planningSchema = z.strictObject({
	assignments: z
		.strictObject({
			github: z
				.string()
				.regex(/^[a-zA-Z0-9][a-zA-Z0-9-]{0,38}$/)
				.nullable()
				.optional(),
			jira: z
				.string()
				.regex(/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/)
				.nullable()
				.optional(),
		})
		.optional(),
	blockedBy: z.array(z.uuid()).max(32).refine(unique).optional(),
	criteria: z
		.array(planningCriterion)
		.max(20)
		.refine((values) => unique(values.map((value) => value.id)))
		.optional(),
	dueDate: z.iso.date().nullable().optional(),
	labels: planningLabels.optional(),
	owner: singleLine.optional(),
	parent: z.uuid().nullable().optional(),
	priority: planningPriority.optional(),
	stage: planningStage.optional(),
	storyPoints: z.number().int().nonnegative().optional(),
	type: issueType.optional(),
});
export type Planning = z.infer<typeof planningSchema>;
export function workloadStage(
	item: { kind: string; state: string; pullRequest?: { draft?: boolean } },
	stage?: Planning["stage"],
) {
	if (item.state === "closed") return "done";
	return (
		stage ??
		(item.kind === "pull_request" && !item.pullRequest?.draft
			? "in-review"
			: "backlog")
	);
}
export const planningTitle = "## Plan";
export const planningMarker = "<!-- plan fields -->";
export const planningHeading = `${planningTitle}\n\n${planningMarker}`;

export function planningBody(
	body: string,
	plan: Planning | undefined,
	reference: (id: string) => string,
) {
	if (!plan) return body;
	const lines = [
		plan.type && `- Type: ${plan.type}`,
		plan.stage && `- Stage: ${plan.stage}`,
		plan.priority && `- Priority: ${plan.priority}`,
		plan.storyPoints !== undefined && `- Story points: ${plan.storyPoints}`,
		plan.dueDate && `- Due: ${plan.dueDate}`,
		!!plan.labels?.length &&
			(plan.labels.some((label) => label.includes(","))
				? `- Labels:\n  - ${plan.labels.join("\n  - ")}`
				: `- Labels: ${plan.labels.join(", ")}`),
		plan.parent && `- Parent: ${reference(plan.parent)}`,
		!!plan.blockedBy?.length &&
			`- Blocked by: ${plan.blockedBy.map(reference).join(", ")}`,
		...(plan.criteria ?? []).map((criterion) =>
			[
				`- ${criterion.id}: ${criterion.outcome}`,
				criterion.verification && `  - Verify: ${criterion.verification}`,
				criterion.authority && `  - Authority: ${criterion.authority}`,
			]
				.filter(Boolean)
				.join("\n"),
		),
	].filter(Boolean);
	return lines.length
		? [body, planningHeading, lines.join("\n")].filter(Boolean).join("\n\n")
		: body;
}
