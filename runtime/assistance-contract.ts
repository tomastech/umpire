import { sha } from "@umpire/contracts/contracts";
import { planningSchema } from "@umpire/contracts/tracking-plan";
import { z } from "zod";
import { assertPublishable } from "./publication.ts";

const text = z.string().trim().min(1).max(2000);
const title = z
	.string()
	.trim()
	.min(1)
	.max(160)
	.regex(/^[^\r\n]+$/);
const candidateId = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/);
const candidate = z.strictObject({ id: candidateId, title });
export const assistanceRequest = z.discriminatedUnion("operation", [
	z.strictObject({ operation: z.literal("classify"), text }),
	z.strictObject({
		candidates: z.array(candidate).min(1).max(20),
		operation: z.literal("duplicates"),
		text,
	}),
	z.strictObject({ operation: z.literal("refine"), text }),
	z.strictObject({
		check: title,
		head: sha,
		observed: text,
		operation: z.literal("failure"),
		status: z.literal("fail"),
	}),
]);
export type AssistanceRequest = z.infer<typeof assistanceRequest>;

export const instructions = {
	classify:
		"Select the planning type. Use bug for a regression, research for an investigation, umbrella for a multi-task outcome and task for other work.",
	duplicates:
		"List at most three supplied IDs that describe the same problem. Return an empty list if there is no match.",
	failure:
		"Summarize only the observed failure. Do not infer a root cause, change status, or recommend commands.",
	refine:
		"Suggest a concise task title and one observable acceptance criterion. Preserve scope. Do not invent dates, owners or implementation decisions.",
};
export const outputs = {
	classify: z.strictObject({ type: planningSchema.shape.type.unwrap() }),
	duplicates: z.strictObject({ ids: z.array(candidateId).max(3) }),
	failure: z.strictObject({ summary: text.max(500) }),
	refine: z.strictObject({ criterion: title, title }),
};

export function checkedRequest(input: unknown) {
	const request = assistanceRequest.parse(input);
	if (
		request.operation === "duplicates" &&
		new Set(request.candidates.map((c) => c.id)).size !==
			request.candidates.length
	)
		throw new Error("Ambiguous candidates");
	if (Buffer.byteLength(JSON.stringify(request)) > 12000)
		throw new Error("Request too large");
	assertPublishable(request);
	return request;
}

export function checkedSuggestion(request: AssistanceRequest, value: unknown) {
	const suggestion = outputs[request.operation].parse(value);
	if ("ids" in suggestion) {
		if (
			request.operation !== "duplicates" ||
			new Set(suggestion.ids).size !== suggestion.ids.length ||
			suggestion.ids.some((id) => !request.candidates.some((c) => c.id === id))
		)
			throw new Error("Invalid duplicate selection");
	}
	assertPublishable(suggestion);
	return suggestion;
}

export function configuredModel() {
	const origin = process.env.UMPIRE_READINESS_MODEL_ORIGIN;
	const model = process.env.UMPIRE_READINESS_MODEL;
	if (!origin && !model) return { status: "unconfigured" } as const;
	if (
		!origin ||
		!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) ||
		Number(origin.split(":").at(-1)) > 65535 ||
		(model !== "Qwen3.8-27B" && model !== "Qwen3.8-27B-4bit")
	)
		return { status: "invalid" } as const;
	return {
		model,
		origin: new URL(origin).origin,
		status: "configured",
	} as const;
}

export function modelEnvironment() {
	return {
		ALL_PROXY: "",
		all_proxy: "",
		HTTP_PROXY: "",
		http_proxy: "",
		NO_PROXY: "127.0.0.1",
		NODE_USE_ENV_PROXY: "0",
		no_proxy: "127.0.0.1",
	};
}

export function modelStatus() {
	const config = configuredModel();
	return { connection: "untested", model: config.model, status: config.status };
}
