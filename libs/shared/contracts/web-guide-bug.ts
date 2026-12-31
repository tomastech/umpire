import { z } from "zod";
import { identifier, sha } from "./contracts.ts";
import { type GuideTarget, guideAttempt, webGuide } from "./web-guide.ts";
import { finding } from "./web-guide-inspect.ts";
import { regressionInput, regressionResult } from "./web-guide-regression.ts";

export const bugRecipe = z
	.strictObject({
		atResult: z.boolean(),
		build: sha,
		check: identifier,
		exploring: z.boolean(),
		guideId: webGuide.shape.guideId,
		height: finding.shape.height,
		pathname: finding.shape.pathname.optional(),
		pin: finding.shape.pin,
		separate: z.boolean(),
		width: finding.shape.width,
	})
	.refine(
		({ pin: { rect }, width, height }) =>
			rect.x >= 0 &&
			rect.y >= 0 &&
			rect.x + rect.width <= width + 0.01 &&
			rect.y + rect.height <= height + 0.01,
	);
export type BugRecipe = z.infer<typeof bugRecipe>;
const run = z.strictObject({
	attempt: guideAttempt.optional(),
	created: z.iso.datetime(),
	input: regressionInput,
	result: regressionResult,
});
export type BugRun = z.infer<typeof run>;
export const bugRecord = z.strictObject({
	fix: run.optional(),
	original: run.optional(),
	recipe: bugRecipe,
});
export type BugRecord = z.infer<typeof bugRecord>;

const revision = webGuide.shape.guideId;
const assertion = z.strictObject({
	check: regressionInput.shape.check.unwrap(),
	expected: regressionInput.shape.expected,
	observationId: identifier,
	target: z.number().int().min(0).max(500),
});
export type BugAssertion = z.infer<typeof assertion>;
export const bugCommand = z.discriminatedUnion("action", [
	z.strictObject({ action: z.literal("load") }),
	z.strictObject({ action: z.literal("reproduce"), assertion, revision }),
	z.strictObject({ action: z.literal("verify"), revision }),
	z.strictObject({
		action: z.literal("replay"),
		revision,
		side: z.enum(["original", "fix"]),
	}),
]);
export type BugCommand = z.infer<typeof bugCommand>;
export type BugView = {
	revision: string;
	recipe: BugRecipe;
	steps: { instruction: string; id: string }[];
	targets: GuideTarget[];
	assertion?: BugAssertion;
	reason?: string;
	fixBuild?: string;
	original?: Omit<BugRun, "attempt" | "input"> & { replay: boolean };
	fix?: Omit<BugRun, "attempt" | "input"> & { replay: boolean };
};
