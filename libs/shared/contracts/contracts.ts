// biome-ignore-all assist/source/useSortedKeys: Zod shape order determines serialized keys in existing run and operation fingerprints.
import { z } from "zod";

export const requestMode = z.enum([
	"intake",
	"delivery",
	"intake-then-delivery",
]);
export const deliveryMode = z.enum(["direct", "stacked"]);
export const version = z.literal(1);
export const identifier = z
	.string()
	.regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/);
export const sha = z.string().regex(/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/);
export const repo = z.string().regex(/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/);
export const text = z.string().trim().min(1).max(2000);
export const publicURL = z
	.url()
	.max(2048)
	.refine((v) => {
		const u = new URL(v);
		return u.protocol === "https:" && !u.username && !u.password && !u.search;
	}, "Use an HTTPS evidence URL without credentials or query parameters");
export const revisionSchema = z
	.strictObject({
		head: sha,
		base: sha,
		criteriaHash: z.string().regex(/^[a-f0-9]{64}$/),
	})
	.refine(
		({ head, base }) => head.length === base.length,
		"Use one Git object format for head and base.",
	);
export const roleSchema = z.enum([
	"scout",
	"researcher",
	"evidence-checker",
	"implementer",
	"operator",
]);
export const phaseSchema = z.enum([
	"preparing",
	"implementing",
	"verifying",
	"integrating",
	"handoff",
	"reconciling",
	"complete",
	"blocked",
]);
// Preserve whitespace and empty strings when they are the observable product output.
export const observableValue = z.string().max(2000);
export const verificationPlan = z
	.strictObject({
		recipe: identifier,
		expected: observableValue,
		control: z
			.discriminatedUnion("kind", [
				z.strictObject({
					kind: z.literal("baseline"),
					head: sha,
					expected: observableValue,
				}),
				z.strictObject({
					kind: z.literal("negative"),
					scenario: identifier,
					expected: observableValue,
				}),
			])
			.optional(),
	})
	.superRefine((plan, ctx) => {
		if (
			plan.control?.expected === plan.expected ||
			(plan.control?.kind === "negative" &&
				plan.control.scenario === "delivery")
		)
			ctx.addIssue({
				code: "custom",
				message:
					"The control must distinguish the broken or alternate behavior",
			});
	});
export const criterionSchema = z.strictObject({
	id: identifier,
	description: text,
	authority: z.enum(["agent", "human"]),
	required: z.boolean(),
	environment: identifier.optional(),
	verification: verificationPlan.optional(),
	independentReview: z.strictObject({ producer: identifier }).optional(),
});
export const evidenceLimit = 500;
export const evidenceSchema = z.strictObject({
	schemaVersion: version,
	id: identifier,
	criterionId: identifier,
	revision: revisionSchema,
	result: z.enum(["pass", "fail", "pending", "skipped"]),
	actor: z.enum(["agent", "human"]),
	environment: identifier.optional(),
	receipt: z
		.strictObject({
			id: z.uuid(),
			digest: z.string().regex(/^[a-f0-9]{64}$/),
			recipe: identifier,
		})
		.optional(),
	acceptedBy: z.string().trim().min(1).max(200).optional(),
	source: publicURL,
	conditions: text,
	observedAt: z.iso.datetime(),
});
export const claimSchema = z.strictObject({
	resource: z.string().regex(/^[a-z0-9][a-z0-9-]{0,127}$/),
	runId: z.uuid(),
	token: sha,
	state: z.enum(["active", "released"]),
	expiresAt: z.iso.datetime(),
});
export const queueMember = z.strictObject({
	number: z.number().int().positive(),
	head: sha,
	groupHead: sha,
});
export const queueMembers = z.array(queueMember).min(1).max(32);
const queuePolicy = z.strictObject({
	enqueuer: z.string().regex(/^[a-zA-Z0-9-]{1,39}(?:\[bot\])?$/),
	workflows: z
		.array(z.number().int().positive())
		.min(1)
		.max(20)
		.refine((ids) => new Set(ids).size === ids.length),
});
const targetBranch = z
	.string()
	.min(1)
	.max(200)
	.refine(
		(value) =>
			value !== "HEAD" &&
			!value.startsWith("refs/") &&
			!value.endsWith(".") &&
			!value.includes("..") &&
			value
				.split("/")
				.every(
					(part) =>
						/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(part) &&
						!part.endsWith(".lock"),
				),
	);

export const runSchema = z
	.strictObject({
		schemaVersion: version,
		id: z.uuid(),
		repo,
		projectURL: publicURL.nullable(),
		scope: text,
		workflow: requestMode.optional(),
		deliveryMode: deliveryMode.optional(),
		targetBranch: targetBranch.optional(),
		mergeQueue: queuePolicy.optional(),
		deliveryBranch: z
			.string()
			.min(1)
			.max(200)
			.regex(/^[a-zA-Z0-9][a-zA-Z0-9/_.-]+$/)
			.refine((v) => v !== "main" && !v.includes("..") && !v.endsWith(".lock")),
		phase: phaseSchema,
		revision: revisionSchema,
		authority: z.strictObject({
			instruction: text,
			editingWorkers: z.boolean(),
			parentMerge: z.enum(["human", "explicit-protected"]),
		}),
		capabilities: z.strictObject({
			namedAgents: z.boolean(),
			subagents: z.boolean(),
			notifications: z.boolean(),
			browser: z.boolean(),
			apps: z.boolean(),
			hooks: z.boolean(),
		}),
		criteria: z.array(criterionSchema).min(1).max(100),
		evidence: z.array(evidenceSchema).max(evidenceLimit),
		requiredClaims: z.array(claimSchema.shape.resource).min(1).max(100),
		claims: z.array(claimSchema).max(100),
		dependencies: z
			.array(
				z.strictObject({
					issue: publicURL,
					accepted: z.boolean(),
					evidence: publicURL.optional(),
				}),
			)
			.max(100),
		mainDelivery: z
			.strictObject({
				parentURL: publicURL,
				acceptedRevision: revisionSchema,
				mergeCommit: sha,
				fetchedMain: sha.optional(),
				fetchedTarget: sha.optional(),
				targetBranch: targetBranch.optional(),
				proofSource: publicURL,
				queue: z
					.strictObject({
						base: sha,
						groupHead: sha,
						members: queueMembers,
						queueId: z.string().min(1).max(200),
						activityId: z.number().int().positive(),
						entries: z
							.array(
								z.object({
									number: z.number().int().positive(),
									enqueueId: z.string().min(1).max(200),
									enqueuer: z.string().min(1).max(100),
								}),
							)
							.min(1)
							.max(32),
						checks: z
							.array(
								z.object({
									workflow: z.number().int().positive(),
									run: z.number().int().positive(),
									attempt: z.number().int().positive(),
									url: publicURL,
								}),
							)
							.min(1)
							.max(20),
					})
					.optional(),
			})
			.optional(),
	})
	.superRefine((run, ctx) => {
		if (
			run.projectURL === null &&
			(run.workflow !== "delivery" || run.deliveryMode !== "direct")
		)
			ctx.addIssue({
				code: "custom",
				message: "Repository-only runs require direct delivery.",
				path: ["projectURL"],
			});
		const target = run.targetBranch ?? "main";
		if (
			run.mainDelivery &&
			Boolean(run.mergeQueue) !== Boolean(run.mainDelivery.queue)
		)
			ctx.addIssue({
				code: "custom",
				message: "Recorded delivery must match the frozen queue policy",
			});
		if (
			target === run.deliveryBranch ||
			(run.mainDelivery &&
				((run.mainDelivery.targetBranch ?? "main") !== target ||
					!(
						run.mainDelivery.fetchedTarget ??
						(target === "main" && run.mainDelivery.fetchedMain)
					)))
		)
			ctx.addIssue({
				code: "custom",
				message:
					"Integration branch or fetched delivery proof does not match the run",
			});
		for (const [name, values] of [
			["criteria", run.criteria.map((v) => v.id)],
			["evidence", run.evidence.map((v) => v.id)],
			["claims", run.claims.map((v) => v.resource)],
			["requiredClaims", run.requiredClaims],
		] as const) {
			if (new Set(values).size !== values.length)
				ctx.addIssue({
					code: "custom",
					path: [name],
					message: "Duplicate identity",
				});
		}
		if (run.criteria.some((c) => c.verification && c.authority === "human"))
			ctx.addIssue({
				code: "custom",
				path: ["criteria"],
				message: "Use distinct criteria for recipe and HITL acceptance",
			});
		if (
			run.criteria.some(
				({ verification }) =>
					verification?.control?.kind === "baseline" &&
					verification.control.head.length !== run.revision.head.length,
			)
		)
			ctx.addIssue({
				code: "custom",
				path: ["criteria"],
				message: "Use the delivery Git object format for the baseline.",
			});
		if (
			run.criteria.some(
				(c) => c.independentReview && (!c.required || c.authority !== "agent"),
			)
		)
			ctx.addIssue({
				code: "custom",
				path: ["criteria"],
				message: "Use a required agent criterion for independent review",
			});
		for (const e of run.evidence) {
			if (!run.criteria.some((c) => c.id === e.criterionId)) {
				ctx.addIssue({
					code: "custom",
					path: ["evidence"],
					message: "Unknown criterion",
				});
			}
		}
	});

export const decisionPhases = [
	"implementing",
	"verifying",
	"integrating",
	"handoff",
	"reconciling",
	"complete",
] as const;
export const decisionSchema = z.strictObject({
	id: identifier,
	before: z.enum(decisionPhases),
	required: z.boolean(),
	interaction: z.enum(["one-shot", "follow-up"]),
	criterionId: identifier.optional(),
	review: z.literal(true).optional(),
	dependsOn: z
		.array(
			z.strictObject({ id: identifier, criterionId: identifier.optional() }),
		)
		.min(1)
		.max(32)
		.optional(),
});

export const assignmentSchema = z.strictObject({
	schemaVersion: version,
	id: z.uuid(),
	runId: z.uuid(),
	role: roleSchema,
	revision: revisionSchema,
	question: text,
	resources: z.array(publicURL).max(50),
	access: z.enum(["read", "write"]),
	output: text,
	stopConditions: z.array(text).min(1).max(20),
	deadline: z.iso.datetime(),
	decision: decisionSchema.optional(),
});
export const resultSchema = z.strictObject({
	schemaVersion: version,
	assignmentId: z.uuid(),
	runId: z.uuid(),
	revision: revisionSchema,
	status: z.enum(["completed", "blocked", "cancelled"]),
	summary: text,
	sources: z.array(publicURL).max(50),
	checks: z
		.array(
			z.strictObject({
				name: text,
				result: z.enum(["pass", "fail", "skipped"]),
				source: publicURL.optional(),
			}),
		)
		.max(50),
	gaps: z.array(text).max(50),
	review: z
		.strictObject({
			reviewer: identifier,
			verdict: z.enum(["pass", "changes-requested", "blocked"]),
		})
		.optional(),
});
const claimOperation = z.strictObject({
	kind: z.literal("claim"),
	action: z.enum(["acquire", "renew", "release"]),
	remote: identifier,
	resource: claimSchema.shape.resource,
	expect: sha.nullable(),
	scopes: z
		.array(
			z
				.string()
				.min(1)
				.max(200)
				.refine(
					(v) =>
						!v.startsWith("/") &&
						!v.startsWith("~") &&
						!v.startsWith("file:") &&
						!/^[A-Za-z]:/.test(v) &&
						!v.includes("..") &&
						!v.includes("://") &&
						!v.includes("\\\\"),
				),
		)
		.max(30),
});
export const operationPayloadSchema = z.discriminatedUnion("kind", [
	claimOperation,
	claimOperation.omit({ resource: true, expect: true }).extend({
		kind: z.literal("claim-batch"),
		claims: z
			.array(
				z.strictObject({
					resource: claimSchema.shape.resource,
					expect: sha.nullable(),
				}),
			)
			.min(1)
			.max(100)
			.refine(
				(claims) =>
					new Set(claims.map((claim) => claim.resource)).size === claims.length,
				"Each claim resource must be unique",
			),
	}),
	z.strictObject({
		kind: z.literal("project-update"),
		projectId: identifier,
		itemId: identifier,
		fieldId: identifier,
		fromOptionId: identifier.nullable(),
		toOptionId: identifier,
		contentURL: publicURL,
		fieldName: text,
		optionName: text,
	}),
]);
export const observationSchema = z.discriminatedUnion("kind", [
	z.strictObject({
		kind: z.literal("claim"),
		resource: claimSchema.shape.resource,
		token: sha.nullable(),
		state: z.enum(["active", "released", "absent"]),
		expiresAt: claimSchema.shape.expiresAt.optional(),
		runId: z.uuid().nullable(),
		observedAt: z.iso.datetime(),
	}),
	z.strictObject({
		kind: z.literal("claim-batch"),
		batchId: z.uuid().nullable(),
		claims: z.array(claimSchema).max(100),
		leaseGap: z.boolean(),
		observedAt: z.iso.datetime(),
	}),
	z.strictObject({
		kind: z.literal("project-update"),
		projectId: identifier,
		itemId: identifier,
		fieldId: identifier,
		optionId: identifier.nullable(),
		observedAt: z.iso.datetime(),
	}),
]);
export const operationSchema = z.strictObject({
	schemaVersion: version,
	id: z.uuid(),
	runId: z.uuid(),
	revision: revisionSchema,
	kind: z.enum(["claim", "claim-batch", "project-update"]),
	payload: operationPayloadSchema,
	payloadHash: z.string().regex(/^[a-f0-9]{64}$/),
	status: z.enum([
		"prepared",
		"running",
		"succeeded",
		"failed",
		"cancelled",
		"uncertain",
	]),
	attempts: z.number().int().min(0).max(1),
	expected: text,
	observation: observationSchema.optional(),
	updatedAt: z.iso.datetime(),
});
export const handoffSchema = z
	.strictObject({
		schemaVersion: version,
		runId: z.uuid(),
		from: z.uuid(),
		to: z.uuid(),
		revision: revisionSchema,
		released: z.array(claimSchema).min(1).max(100),
		nextAction: text,
		evidence: z.array(publicURL).max(50),
	})
	.refine(
		(v) =>
			v.from !== v.to &&
			v.released.every((c) => c.runId === v.from && c.state === "released"),
		"Distinct owners and released claims are required; receiver must acquire independently",
	);
export type Run = z.infer<typeof runSchema>;
export type Revision = z.infer<typeof revisionSchema>;
export type Assignment = z.infer<typeof assignmentSchema>;
export type AgentResult = z.infer<typeof resultSchema>;
export type Operation = z.infer<typeof operationSchema>;

export function sameRevision(a: Revision, b: Revision): boolean {
	return (
		a.head === b.head && a.base === b.base && a.criteriaHash === b.criteriaHash
	);
}

export function dispatch(run: Run, assignment: Assignment, now = Date.now()) {
	assignmentSchema.parse(assignment);
	if (
		assignment.runId !== run.id ||
		!sameRevision(run.revision, assignment.revision)
	) {
		throw new Error("Assignment revision or run mismatch");
	}
	if (Date.parse(assignment.deadline) <= now)
		throw new Error("Assignment expired");
	if (
		assignment.access === "write" &&
		(!run.authority.editingWorkers ||
			!["implementer", "operator"].includes(assignment.role) ||
			(run.workflow === "intake" && assignment.role === "implementer"))
	) {
		throw new Error("Writing role lacks explicit worker authority");
	}
	if (
		assignment.access === "write" &&
		run.requiredClaims.some((resource) => {
			const claim = run.claims.find((v) => v.resource === resource);
			return (
				!claim ||
				claim.runId !== run.id ||
				claim.state !== "active" ||
				Date.parse(claim.expiresAt) <= now
			);
		})
	)
		throw new Error("Writing assignment requires current ownership");
	const decision = assignment.decision;
	const criterion = run.criteria.find((c) => c.id === decision?.criterionId);
	if (decision?.criterionId && !criterion)
		throw new Error("Unknown assignment criterion");
	if (decision && !decision.required && assignment.access === "write")
		throw new Error("A writer must have a required decision");
	if (
		decision?.review &&
		(!decision.required ||
			!criterion?.independentReview ||
			decision.before !== "integrating" ||
			assignment.role !== "evidence-checker" ||
			assignment.access !== "read")
	)
		throw new Error(
			"Bind independent review to its frozen criterion before integration",
		);
	let mode = "local";
	if (run.capabilities.namedAgents) mode = "named";
	if (
		run.capabilities.subagents &&
		(!run.capabilities.namedAgents || decision?.interaction === "one-shot")
	)
		mode = "bounded-subagent";
	if (decision?.review && mode === "local")
		throw new Error("An independent reviewer is unavailable on this host");
	return {
		mode,
		profile: `umpire-${assignment.role}`,
		assignment,
		instruction:
			"Answer only this assignment. Do not start an Umpire run, delegate further, acquire parent claims or change scope. Inherited permissions still apply.",
	};
}

export function collect(run: Run, assignment: Assignment, result: AgentResult) {
	resultSchema.parse(result);
	if (
		result.assignmentId !== assignment.id ||
		result.runId !== run.id ||
		assignment.runId !== run.id ||
		!sameRevision(result.revision, assignment.revision) ||
		!sameRevision(run.revision, result.revision)
	)
		throw new Error("Result identity or revision mismatch");
	if (result.review || assignment.decision?.review) {
		const criterion = run.criteria.find(
			(c) => c.id === assignment.decision?.criterionId,
		);
		if (
			!assignment.decision?.review ||
			!criterion?.independentReview ||
			(result.status === "completed" && !result.review) ||
			(result.review &&
				(result.review.reviewer === criterion.independentReview.producer ||
					(result.status !== "completed" &&
						result.review.verdict !== "blocked")))
		)
			throw new Error(
				"Independent review requires a distinct reviewer and a matching verdict",
			);
		if (
			result.review?.verdict === "pass" &&
			(!result.sources.length ||
				result.gaps.length ||
				!result.checks.length ||
				result.checks.some((check) => check.result !== "pass"))
		)
			throw new Error(
				"A passing review requires cited checks and resolved gaps",
			);
	}
	return {
		usable: result.status === "completed",
		acceptanceGranted: false,
		result,
	};
}

export function decisionAnswered(entry: {
	assignment: Assignment;
	result?: AgentResult;
}) {
	return (
		entry.result?.status === "completed" &&
		(!entry.assignment.decision?.review ||
			entry.result.review?.verdict === "pass")
	);
}
