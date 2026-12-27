import { z } from "zod";
import { identifier, sha } from "./contracts.ts";
import { replayEvents, target, targetRect } from "./web-guide.ts";
import {
	interaction,
	regressionInput,
	regressionResult,
} from "./web-guide-regression.ts";

const time = z.number().min(0).max(86_400_000);
const id = z.uuid();
export const pin = z.strictObject({
	label: z.string().max(400),
	rect: targetRect,
	target: target.optional(),
});
export const mark = z.strictObject({
	id,
	kind: z.enum([
		"start",
		"retry",
		"ready",
		"confirm",
		"reject",
		"pending",
		"flag",
		"gap",
		"pause",
		"restart",
		"mismatch",
	]),
	note: z.string().max(800).optional(),
	observationId: identifier,
	pin: pin.optional(),
	related: z.boolean().optional(),
	time,
});
export type Mark = z.infer<typeof mark>;
export const clip = z.strictObject({
	complete: z.boolean(),
	duration: time,
	events: replayEvents.optional(),
	id,
	interactions: z.array(interaction).max(500),
	journeyId: identifier,
	marks: z.array(mark).min(1).max(400),
	viewport: targetRect.pick({ height: true, width: true }),
});
export type Clip = z.infer<typeof clip>;
export const clipInfo = clip
	.omit({ events: true, interactions: true })
	.extend({ bytes: z.number(), created: z.number(), recorded: z.boolean() });
export type ClipInfo = z.infer<typeof clipInfo>;
export const regressionRecord = z.strictObject({
	input: regressionInput,
	mark: id,
	original: regressionResult.optional(),
	result: regressionResult,
});
export type RegressionRecord = z.infer<typeof regressionRecord>;
export const historySchema = z.strictObject({
	clips: z.array(clipInfo).max(160),
	tests: z.array(regressionRecord).max(80),
});
export type History = z.infer<typeof historySchema>;
export const historyRequest = z.discriminatedUnion("action", [
	z.strictObject({
		action: z.literal("history"),
		reviewer: z.string().max(100).optional(),
	}),
	z.strictObject({ action: z.literal("capture"), clip }),
	z.strictObject({
		action: z.literal("clip"),
		id,
		reviewer: z.string().max(100).optional(),
	}),
	z.strictObject({ action: z.literal("discard"), id }),
	z.strictObject({
		action: z.literal("regression"),
		build: sha.optional(),
		check: regressionInput.shape.check,
		expected: regressionInput.shape.expected,
		id,
		mark: id,
		pinned: z.boolean(),
	}),
	z.strictObject({
		action: z.literal("submit"),
		generation: z.int().nonnegative(),
		share: z.boolean(),
	}),
	z.strictObject({ action: z.literal("comparison") }),
	z.strictObject({ action: z.literal("independent") }),
]);
export type HistoryRequest = z.infer<typeof historyRequest>;
