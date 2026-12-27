import { z } from "zod";
import { identifier } from "./contracts.ts";
import { targetRect } from "./web-guide.ts";

const label = z
	.string()
	.trim()
	.min(1)
	.max(180)
	.regex(/^[^\p{Cc}]+$/u);
const pin = z.strictObject({
	label,
	rect: targetRect,
	role: label.max(48),
	testId: label.optional(),
});
const dimensions = {
	height: z.int().positive().max(4096),
	pathname: z
		.string()
		.max(1024)
		.regex(/^\/(?!\/)[^?#\\\p{Cc}]*$/u),
	width: z.int().positive().max(4096),
};
export const inspectFrame = z.strictObject({
	recent: z.array(label).max(12).optional(),
	...dimensions,
	blocked: z.array(targetRect).max(1000),
	image: z
		.string()
		.min(4)
		.max(5 * 1024 * 1024)
		.base64(),
	targets: z.array(pin).max(500),
});
export type InspectFrame = z.infer<typeof inspectFrame>;
export type InspectTarget = z.infer<typeof pin>;
export const finding = z
	.strictObject({
		...dimensions,
		atResult: z.boolean().optional(),
		check: identifier,
		exploring: z.boolean(),
		id: z.uuid(),
		note: z.string().trim().min(1).max(1200),
		pin,
		screenshot: z
			.string()
			.min(64)
			.max(8 * 1024 * 1024)
			.base64(),
		separate: z.boolean(),
		steps: z.string().trim().min(1).max(4000),
	})
	.refine(
		({ pin: { rect: r }, width, height }) =>
			r.x >= 0 &&
			r.y >= 0 &&
			r.x + r.width <= width + 0.01 &&
			r.y + r.height <= height + 0.01,
	);
export type Finding = z.infer<typeof finding>;
export const retainedFinding = z.strictObject({
	created: z.iso.datetime(),
	data: finding,
	task: z.strictObject({ id: z.uuid(), key: label }).optional(),
});
export type RetainedFinding = z.infer<typeof retainedFinding>;
export type FindingSummary = Omit<RetainedFinding, "data"> & {
	id: string;
	note: string;
	separate: boolean;
};
const view = z.strictObject({ driver: z.uuid(), view: z.uuid() });
const generation = z.int().nonnegative();
export const inspectRequest = z.discriminatedUnion("action", [
	z.strictObject({ action: z.literal("freeze"), generation, ...view.shape }),
	z.strictObject({
		action: z.literal("save-finding"),
		data: finding,
		generation,
		project: view.optional(),
	}),
	z.strictObject({ action: z.literal("findings") }),
	z.strictObject({
		action: z.enum(["get-finding", "remove-finding", "create-regression-task"]),
		id: z.uuid(),
	}),
]);
export type InspectRequest = z.infer<typeof inspectRequest>;
