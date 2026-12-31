import { z } from "zod";
import { identifier, sha } from "./contracts.ts";
import { githubRepo } from "./tracking-target.ts";

const text = (max: number) =>
	z
		.string()
		.min(1)
		.max(max)
		.regex(/^[^\p{Cc}\p{Cf}]+$/u)
		.refine((s) => !!s.trim());
const taskId = z.uuid();
const task = { taskId: taskId.optional() };
const run = z.int().positive();
function component<const N extends string, T extends z.ZodRawShape>(
	name: N,
	fields: T,
) {
	return z.strictObject({
		component: z.literal(name),
		data: z.strictObject(fields),
	});
}

export const actionRequest = z.discriminatedUnion("component", [
	component("DeploymentReview", {
		...task,
		attempt: run,
		environment: text(255),
		runId: run,
	}),
	component("ChoiceRequest", {
		...task,
		options: z
			.array(text(80))
			.min(2)
			.max(6)
			.refine(
				(list) => new Set(list.map((s) => s.trim())).size === list.length,
			),
		question: text(240),
	}),
	component("ConfirmationRequest", {
		...task,
		operation: text(240),
		target: text(240),
	}),
	component("ManualStep", { ...task, instruction: text(320) }),
	component("VerifyStep", {
		guideId: z.string().regex(/^[a-f0-9]{64}$/),
		observationId: identifier,
		taskId,
	}),
]);
export type ActionRequest = z.infer<typeof actionRequest>;
export const actionId = z.uuid();
export const widgetSelection = z.discriminatedUnion("component", [
	component("TaskCard", { taskId }),
	component("PullRequestCard", { pullRequestId: taskId }),
	component("WorkloadSummary", {}),
	component("ActionList", {}),
	...actionRequest.options.map((o) =>
		component(o.shape.component.value, { requestId: actionId }),
	),
]);
export const actionRecord = z.strictObject({
	answer: text(80).optional(),
	createdAt: z.iso.datetime(),
	head: sha.optional(),
	id: actionId,
	question: text(400).optional(),
	repo: githubRepo.optional(),
	request: actionRequest,
	revision: z.int().positive(),
	status: z.enum([
		"pending",
		"blocked",
		"unknown",
		"answered",
		"confirmed",
		"declined",
		"reported",
		"approved",
		"rejected",
		"completed",
		"failed",
		"superseded",
	]),
	updatedAt: z.iso.datetime(),
});
export type ActionRecord = z.infer<typeof actionRecord>;
export function isPending(a: ActionRecord) {
	return ["pending", "blocked", "unknown"].includes(a.status);
}
export function actionTitle({ request, question }: ActionRecord) {
	switch (request.component) {
		case "DeploymentReview":
			return `Review the ${request.data.environment} deployment`;
		case "VerifyStep":
			return question ?? "Resume verification";
		case "ChoiceRequest":
			return request.data.question;
		case "ManualStep":
			return request.data.instruction;
		case "ConfirmationRequest":
			return request.data.operation;
	}
}
export function deploymentLink({ request, repo }: ActionRecord) {
	if (repo && request.component === "DeploymentReview")
		return `https://github.com/${repo}/actions/runs/${request.data.runId}`;
}
export const actionResponse = z.strictObject({
	id: actionId,
	index: z.int().min(0).max(5).optional(),
	response: z.enum([
		"check",
		"confirm",
		"decline",
		"report",
		"blocked",
		"choose",
	]),
	revision: z.int().positive(),
	token: z.string().regex(/^[a-f0-9]{64}$/),
});
export type ActionResponse = z.infer<typeof actionResponse>;
export const actionList = z.strictObject({
	actions: z.array(actionRecord).max(100),
	recent: z.array(actionRecord).max(10),
});
export type ActionList = z.infer<typeof actionList>;
export const actionCard = z.strictObject({
	data: actionList,
	schemaVersion: z.literal(1),
});
export const actionTickets = z.record(
	actionId,
	z.string().regex(/^[a-f0-9]{64}$/),
);

export const catalogId = "https://umpire.tomas.tech/catalogs/v1";
export type Widget = z.infer<typeof widgetSelection>["component"];
export const widgetCatalog = widgetSelection.options.map(
	(s) => s.shape.component.value,
);
const definition = z.strictObject({
	component: z.enum(widgetCatalog),
	id: z.literal("root"),
	value: z.strictObject({ "@path": z.literal("/data") }),
});
export const surface = z.strictObject({
	createSurface: z.strictObject({
		catalogId: z.literal(catalogId),
		components: z.tuple([definition]),
		dataModel: z.strictObject({ data: z.record(z.string(), z.unknown()) }),
		surfaceId: z.string().min(1),
	}),
	version: z.literal("1.0"),
});
export function createSurface(
	component: Widget,
	surfaceId: string,
	data: unknown,
) {
	return surface.parse({
		createSurface: {
			catalogId,
			components: [{ component, id: "root", value: { "@path": "/data" } }],
			dataModel: { data },
			surfaceId,
		},
		version: "1.0",
	});
}
