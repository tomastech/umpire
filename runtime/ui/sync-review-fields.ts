import { z } from "zod";

export const expected = z.string().min(1).max(500);
export const reviewFields = {
	build: z.string().regex(/^[a-f0-9]{40,64}$/),
	criteria: z
		.array(
			z.strictObject({ criterion: z.string().regex(/^c[1-9]\d?$/), expected }),
		)
		.min(1)
		.max(64)
		.refine(
			(items) =>
				new Set(items.map((item) => item.criterion)).size === items.length,
		),
	expires: z.iso.datetime(),
	snapshot: z.int().positive(),
	summary: z.string().max(800),
	title: z.string().min(1).max(200),
};
export const result = z.enum(["passed", "failed", "blocked", "uncertain"]);
export const receipt = z.strictObject({
	receipt: z.uuid(),
	status: z.enum(["received", "historical"]),
});

export function reviewTime(expires: string) {
	return new Date(expires).toLocaleString(undefined, {
		dateStyle: "medium",
		timeStyle: "short",
	});
}
