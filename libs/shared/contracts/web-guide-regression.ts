import { z } from "zod";
import { identifier, sha } from "./contracts.ts";
import { guideAttempt, webGuide } from "./web-guide.ts";

const step = webGuide.shape.journeys.element.shape.steps.element;
const observation = step.shape.observations.element.shape;
export const interaction = z.strictObject({
	key: z.string().max(12).optional(),
	kind: z.enum(["click", "fill", "press", "hover"]),
	target: observation.target.optional(),
	time: z.number().min(0).max(86_400_000),
	value: z.string().max(200).optional(),
});
export type Interaction = z.infer<typeof interaction>;

export const regressionInput = z.strictObject({
	build: sha.optional(),
	check: guideAttempt.shape.regression.unwrap().shape.check.optional(),
	expected: observation.expected,
	interactions: z.array(interaction).max(500),
	observationId: identifier,
	target: observation.target.optional(),
	viewport: z
		.strictObject({
			height: z.int().positive().max(4096),
			width: z.int().positive().max(4096),
		})
		.optional(),
});
export type RegressionInput = z.infer<typeof regressionInput>;

export const regressionResult = z.strictObject({
	build: sha,
	failures: z.int().nonnegative(),
	message: z.string().max(500),
	source: z.string().max(128 * 1024),
	status: z.enum([
		"reproduced",
		"intermittent",
		"manual",
		"not-reproduced",
		"protected",
	]),
	trials: z.int().nonnegative(),
});
export type RegressionResult = z.infer<typeof regressionResult>;
