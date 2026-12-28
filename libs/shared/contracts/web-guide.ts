import { z } from "zod";
import {
	criterionSchema,
	identifier,
	repo,
	revisionSchema,
	sha,
	version,
} from "./contracts.ts";

const label = z
	.string()
	.trim()
	.min(1)
	.max(400)
	.regex(/^[^\p{Cc}]+$/u);
const route = label.regex(/^\/(?!\/)[^?#\\]*$/);
export const target = z.discriminatedUnion("by", [
	z.strictObject({
		by: z.literal("role"),
		name: label,
		role: z.enum([
			"button",
			"link",
			"heading",
			"dialog",
			"searchbox",
			"textbox",
			"region",
			"checkbox",
			"tab",
			"option",
			"combobox",
			"menuitem",
			"img",
			"status",
			"navigation",
			"main",
			"group",
			"listitem",
			"switch",
			"radio",
		]),
	}),
	z.strictObject({ by: z.literal("label"), name: label }),
	z.strictObject({ by: z.literal("testId"), name: label }),
]);
const action = z.discriminatedUnion("kind", [
	z.strictObject({ kind: z.enum(["click", "hover", "move"]), target }),
	z.strictObject({
		key: z.enum([
			"Escape",
			"Enter",
			"Space",
			"Tab",
			"ArrowDown",
			"ArrowUp",
			"ArrowLeft",
			"ArrowRight",
		]),
		kind: z.literal("press"),
	}),
	z.strictObject({
		kind: z.literal("fill"),
		target,
		value: z.string().max(200),
	}),
	z.strictObject({ kind: z.literal("observe") }),
]);
const observation = z
	.strictObject({
		check: z.enum([
			"visible",
			"focused",
			"hovered",
			"value",
			"text",
			"checked",
		]),
		expected: z.string().max(500).optional(),
		human: identifier,
		id: identifier,
		question: label,
		target,
	})
	.refine(
		(o) => ["value", "text"].includes(o.check) === (o.expected !== undefined),
		"Specify the exact expected text or value.",
	);
const step = z.strictObject({
	action,
	automated: identifier,
	id: identifier,
	instruction: label,
	observations: z.array(observation).min(1).max(12),
	recovery: label,
	route: route.optional(),
});
const journey = z.strictObject({
	id: identifier,
	route,
	steps: z.array(step).min(1).max(60),
	test: label,
});
export const preview = z.strictObject({
	build: sha,
	origin: z
		.url()
		.max(512)
		.refine((raw) => {
			try {
				const url = new URL(raw);
				return (
					url.origin === raw &&
					(url.protocol === "https:" ||
						(url.protocol === "http:" &&
							["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
				);
			} catch {
				return false;
			}
		}),
});
const proposal = z.strictObject({
	criterionId: identifier,
	id: identifier,
	reason: label,
});
export const guideInput = z
	.strictObject({
		authentication: z.enum(["dev", "pilot"]).optional(),
		base: sha,
		criteria: z.array(criterionSchema).min(1).max(100),
		environment: identifier,
		fixture: label,
		head: sha,
		journeys: z.array(journey).max(40),
		preview,
		pullRequest: z.number().int().positive().optional(),
		repo,
		role: label,
		schemaVersion: version,
		unmapped: z.array(proposal).max(100).optional(),
	})
	.superRefine((plan, ctx) => {
		const issue = (message: string) =>
			ctx.addIssue({ code: "custom", message });
		if (
			plan.head.length !== plan.base.length ||
			plan.head !== plan.preview.build
		)
			issue("The preview must match the reviewed revision.");
		const byId = new Map(plan.criteria.map((c) => [c.id, c]));
		if (byId.size !== plan.criteria.length) issue("Duplicate criterion.");
		for (const c of plan.criteria) {
			if (
				(c.verification && c.authority === "human") ||
				(c.independentReview && (c.authority !== "agent" || !c.required)) ||
				(c.verification?.control?.kind === "baseline" &&
					c.verification.control.head.length !== plan.head.length)
			)
				issue("Invalid criterion authority or baseline object format.");
		}
		const ids = new Set<string>();
		function unique(id: string) {
			if (ids.has(id)) issue("Duplicate journey, step or observation ID.");
			ids.add(id);
		}
		function checkCriterion(id: string, authority: "human" | "agent") {
			const c = byId.get(id);
			if (
				!c ||
				c.authority !== authority ||
				c.independentReview ||
				(c.environment && c.environment !== plan.environment) ||
				(authority === "human" && c.verification)
			)
				issue("Use distinct matching browser and human criteria.");
		}
		for (const p of plan.unmapped ?? []) {
			unique(p.id);
			if (!byId.has(p.criterionId)) issue("Unknown manual criterion.");
		}
		for (const j of plan.journeys) {
			unique(j.id);
			for (const s of j.steps) {
				unique(s.id);
				checkCriterion(s.automated, "agent");
				for (const o of s.observations) {
					unique(o.id);
					checkCriterion(o.human, "human");
				}
			}
		}
		if (
			plan.journeys.flatMap((j) => j.steps.flatMap((s) => s.observations))
				.length > 400
		)
			issue("Split guides with more than 400 observations.");
	});
export const webGuide = z.strictObject({
	...guideInput.shape,
	guideId: z.string().regex(/^[a-f0-9]{64}$/),
	manual: z
		.array(proposal.omit({ id: true }).extend({ id: identifier.optional() }))
		.max(200),
	revision: revisionSchema,
});
export type GuideInput = z.infer<typeof guideInput>;
export type WebGuide = z.infer<typeof webGuide>;
export type GuideJourney = WebGuide["journeys"][number];
export type GuideStep = GuideJourney["steps"][number];
export type GuideObservation = GuideStep["observations"][number];
export type GuideTarget = GuideObservation["target"];

const position = {
	x: z.number().min(-32768).max(32768),
	y: z.number().min(-32768).max(32768),
};
const time = z.number().min(0).max(86_400_000);
const size = {
	height: z.number().positive().max(32768),
	width: z.number().positive().max(32768),
};
export const targetRect = z.strictObject({ ...position, ...size });
export type TargetRect = z.infer<typeof targetRect>;
export const liveInspection = z.strictObject({
	message: label,
	rect: targetRect.optional(),
	status: z.enum([
		"ready",
		"missing",
		"ambiguous",
		"mismatch",
		"paused",
		"action",
	]),
});
export type LiveInspection = z.infer<typeof liveInspection>;
const generation = z.number().int().nonnegative();
const pointer = {
	x: z.number().int().min(0).max(2559),
	y: z.number().int().min(0).max(1599),
};
const projectInput = z.discriminatedUnion("kind", [
	z.strictObject({
		kind: z.enum(["move", "down", "up", "click", "double"]),
		...pointer,
	}),
	z.strictObject({
		kind: z.literal("wheel"),
		...pointer,
		deltaX: z.number().int().min(-4096).max(4096),
		deltaY: z.number().int().min(-4096).max(4096),
	}),
	z.strictObject({
		alt: z.boolean().optional(),
		control: z.boolean().optional(),
		key: z.string().min(1).max(24),
		kind: z.literal("key"),
		meta: z.boolean().optional(),
		shift: z.boolean().optional(),
	}),
	z.strictObject({
		kind: z.literal("text"),
		text: z.string().min(1).max(2048),
	}),
]);
export type ProjectInput = z.infer<typeof projectInput>;
const projectCommand = z.discriminatedUnion("intent", [
	z.strictObject({
		action: z.literal("project"),
		driver: z.uuid().optional(),
		generation,
		intent: z.enum(["refresh", "continue", "release"]),
		settled: z.literal(true).optional(),
		view: z.uuid(),
	}),
	z.strictObject({
		action: z.literal("project"),
		driver: z.uuid(),
		generation,
		intent: z.enum(["take", "explore", "resume"]),
		view: z.uuid(),
	}),
	z.strictObject({
		action: z.literal("project"),
		claim: identifier.optional(),
		driver: z.uuid(),
		events: z.array(projectInput).min(1).max(32),
		generation,
		intent: z.literal("input"),
		view: z.uuid(),
	}),
]);
export type ProjectCommand = z.infer<typeof projectCommand>;
export type ProjectPreview = {
	automatic?: boolean;
	resumed?: boolean;
	background?: BackgroundCheck;
	observationId: string;
	view: string;
	status:
		| "preparing"
		| "input"
		| "ready"
		| "mismatch"
		| "paused"
		| "manual"
		| "watching";
	message: string;
	image?: string;
	rect?: TargetRect;
};
export const replayEvents = z
	.array(
		z.object({
			data: z.record(z.string(), z.unknown()),
			timestamp: time,
			type: z.literal([2, 3, 4]),
		}),
	)
	.min(3)
	.max(10000)
	.refine(
		(events) =>
			events[0]?.type === 4 &&
			events[0].timestamp === 0 &&
			events[1]?.type === 2 &&
			events.every(
				(e, i) =>
					(i < 2 ||
						(e.type === 3 &&
							[0, 1, 2, 3, 5].includes(e.data.source as number))) &&
					e.timestamp >= (events[i - 1]?.timestamp ?? 0),
			),
	);
export const guideAttempt = z.strictObject({
	attemptId: z.uuid(),
	browser: label,
	frames: z
		.array(
			z.strictObject({
				image: z
					.string()
					.min(1)
					.max(4 * 1024 * 1024)
					.regex(/^[A-Za-z0-9+/]+={0,2}$/),
				observationId: identifier,
				outcome: z.enum(["pass", "fail", "pending"]),
				rect: targetRect.optional(),
				time,
			}),
		)
		.max(100),
	guideId: webGuide.shape.guideId,
	journeyId: identifier,
	pointer: z
		.array(
			z.strictObject({
				time,
				...position,
				kind: z.enum(["move", "down", "up"]),
			}),
		)
		.max(10000),
	project: label.optional(),
	recordedAt: z.iso.datetime(),
	regression: z
		.strictObject({
			check: z.enum([
				...observation.shape.check.options,
				"hidden",
				"unchecked",
			]),
			expected: observation.shape.expected,
		})
		.optional(),
	retry: z.number().int().nonnegative(),
	rrweb: replayEvents.optional().catch(undefined),
	schemaVersion: version,
	status: z.enum(["passed", "failed", "interrupted", "timedOut", "skipped"]),
	test: label,
	viewport: z.strictObject(size),
});
export type GuideAttempt = z.infer<typeof guideAttempt>;
const verdict = z.enum(["confirm", "reject", "pending"]);
const choice = {
	attemptId: z.uuid().optional(),
	mode: z.enum(["live", "replay", "native"]),
	note: z.string().max(800),
	verdict,
};
export const guideDecision = z.strictObject({
	...choice,
	actual: z.enum([
		"ready",
		"missing",
		"ambiguous",
		"mismatch",
		"paused",
		"pass",
		"fail",
		"pending",
		"unavailable",
		"unverified",
	]),
	observationId: identifier,
	observedAt: z.iso.datetime(),
});
export const guideApproval = z.strictObject({
	approvedAt: z.iso.datetime(),
	attemptId: z.uuid(),
	checkedAt: z.iso.datetime(),
	guideId: webGuide.shape.guideId,
});
export type GuideApproval = z.infer<typeof guideApproval>;
export type BackgroundCheck = {
	status: "running" | "passed" | "failed";
	message: string;
};
export const guideSession = z.strictObject({
	approval: guideApproval.optional(),
	decisions: z.array(guideDecision).max(400),
	generation,
	guideId: webGuide.shape.guideId,
	position: z.number().int().nonnegative(),
});
export type GuideSession = z.infer<typeof guideSession>;
export function canApproveNative(
	guide: WebGuide,
	decisions: GuideSession["decisions"],
) {
	const ids = new Set(checkpoints(guide).map((c) => c.observation.id));
	return (
		ids.size > 0 &&
		!guide.manual.length &&
		decisions.length === ids.size &&
		decisions.every(
			(d) =>
				ids.delete(d.observationId) &&
				d.mode === "native" &&
				d.verdict === "confirm" &&
				d.actual === "unverified" &&
				!d.attemptId,
		)
	);
}
export const reviewRequest = z.discriminatedUnion("action", [
	z.strictObject({
		action: z.literal("prepare"),
		colorScheme: z.enum(["light", "dark"]),
		generation,
		height: z.number().int().min(320).max(1600),
		observationId: identifier.optional(),
		width: z.number().int().min(320).max(2560),
	}),
	projectCommand,
	z.strictObject({ action: z.literal("approve"), generation }),
	z.strictObject({ action: z.literal("background") }),
	z.strictObject({ action: z.literal("rerun"), generation }),
	z.strictObject({
		action: z.literal("draft"),
		format: z.enum(["text", "markdown"]),
		generation,
		id: identifier.optional(),
		omit: z.boolean(),
	}),
	z.strictObject({ action: z.literal("load") }),
	z.strictObject({ action: z.literal("hide") }),
	z.strictObject({
		action: z.enum(["inspect", "restart"]),
		id: identifier,
		result: z.boolean(),
	}),
	z.strictObject({
		action: z.literal("decide"),
		generation,
		id: identifier,
		view: z.uuid().optional(),
		...choice,
	}),
]);
export function checkpoints(guide: WebGuide) {
	return guide.journeys.flatMap((journey) =>
		journey.steps.flatMap((step) =>
			step.observations.map((observation) => ({ journey, observation, step })),
		),
	);
}
