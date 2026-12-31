import { z } from "zod";
import {
	decisionSchema,
	evidenceSchema,
	identifier,
	publicURL,
	type Run,
	resultSchema,
	revisionSchema,
} from "./contracts.ts";
export const inspectorSchema = z.object({
	assignments: z
		.array(
			z.object({
				decision: decisionSchema.optional(),
				gaps: z.array(z.string()),
				id: z.uuid(),
				question: z.string(),
				review: resultSchema.shape.review,
				role: z.string(),
				status: z.string(),
				summary: z.string().nullable(),
			}),
		)
		.max(32),
	criteria: z
		.array(
			z.object({
				authority: z.enum(["agent", "human"]),
				changesURL: publicURL.optional(),
				description: z.string(),
				freshness: z.string().max(2000).optional(),
				id: z.string(),
				required: z.boolean(),
				status: z.enum(["optional", "needs-evidence", "satisfied"]),
			}),
		)
		.max(100),
	dependencies: z
		.array(
			z.object({
				accepted: z.boolean(),
				evidence: publicURL.optional(),
				issue: publicURL,
			}),
		)
		.max(100),
	evidence: z
		.array(
			z.object({
				actor: z.string(),
				conditions: z.string(),
				criterionId: z.string(),
				environment: evidenceSchema.shape.environment,
				id: z.string(),
				observedAt: z.iso.datetime(),
				receipt: evidenceSchema.shape.receipt,
				result: z.string(),
				revision: revisionSchema,
				source: publicURL,
			}),
		)
		.max(500),
	gate: z.object(
		// biome-ignore assist/source/useSortedKeys: Delivery readiness fingerprints include this parsed key order.
		{
			ready: z.boolean(),
			authoritative: z.literal(false),
			blockers: z.array(z.string().max(2000)).max(300),
		},
	),
	generation: z.number().int().nonnegative(),
	mainDelivery: z
		.object({
			mergeCommit: z.string(),
			parentURL: publicURL,
			targetBranch: z.string().optional(),
		})
		.nullable(),
	notice: z.string(),
	observedAt: z.iso.datetime(),
	operations: z
		.array(
			z.object({
				attempts: z.number().int(),
				id: z.uuid(),
				kind: z.string(),
				status: z.string(),
			}),
		)
		.max(256),
	ownership: z
		.array(
			z.object({
				expiresAt: z.iso.datetime(),
				resource: z.string(),
				state: z.enum(["active", "released"]),
			}),
		)
		.max(100),
	parentMerge: z.enum(["human", "explicit-protected"]),
	phase: z.string().max(50),
	projectURL: publicURL.nullable(),
	repo: z.string().max(200),
	revision: revisionSchema,
	runId: z.uuid(),
	schemaVersion: z.literal(1),
	scope: z.string().max(2000),
	source: z
		.object({ checkedAt: z.iso.datetime(), matches: z.boolean() })
		.nullable(),
});
export type InspectorSnapshot = z.infer<typeof inspectorSchema>;

// Describe what the observation covers. The gate remains the authority on usability.
export function checkFreshness(
	criterion: Run["criteria"][number],
	evidence: Run["evidence"][number] | undefined,
	revision: Run["revision"],
	sourceIssue: string | undefined,
	blocker: string | undefined,
) {
	const target = criterion.environment ? ` in ${criterion.environment}` : "";
	if (!evidence) return `No observation recorded${target}.`;
	const observed = `${evidence.result} on ${evidence.revision.head.slice(0, 12)}${evidence.environment ? ` in ${evidence.environment}` : ""}`;
	const changes = [];
	if (evidence.revision.head !== revision.head)
		changes.push(`head changed to ${revision.head.slice(0, 12)}`);
	if (evidence.revision.base !== revision.base)
		changes.push(`base changed to ${revision.base.slice(0, 12)}`);
	if (evidence.revision.criteriaHash !== revision.criteriaHash)
		changes.push("acceptance criteria changed");
	if (sourceIssue) changes.push(sourceIssue);
	if (criterion.environment && criterion.environment !== evidence.environment)
		changes.push(`observation needed${target}`);
	if (changes.length)
		return `Recorded ${observed}. Recheck: ${changes.join(", ")}.`;
	if (blocker) return `Recorded ${observed}. ${blocker}.`;
	return `Current observation: ${observed}.`;
}

// Project only intended fields; never forward raw helper output, context paths, ownership tokens or operation payloads.
export function redactInspector(value: unknown): unknown {
	if (typeof value === "string") {
		const redacted = value
			.replace(
				/(?:file|agent-host-session):[^\s]+|\/(?:Users|home|private|tmp)\/[^\s]+/g,
				"[local reference omitted]",
			)
			.replace(
				/(?:sk-|ghp_|github_pat_)[A-Za-z0-9_-]{12,}/g,
				"[credential omitted]",
			);
		if (redacted === value) return value;
		// Inserting prose into a public link or an evidence identifier can invalidate it.
		if (URL.canParse(value) && publicURL.safeParse(value).success)
			return "https://omitted.invalid/";
		if (identifier.safeParse(value).success) return "credential-omitted";
		// Bound expansion of valid text only. Oversized input still fails validation.
		if (value.length <= 2000 && redacted.length > 2000)
			return `${redacted.slice(0, 1999)}…`;
		return redacted;
	}
	if (Array.isArray(value)) return value.map(redactInspector);
	if (value !== null && typeof value === "object") {
		return Object.fromEntries(
			Object.entries(value).map(([key, entry]) => [
				key,
				redactInspector(entry),
			]),
		);
	}
	return value;
}
