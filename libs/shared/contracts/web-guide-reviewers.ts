import { z } from "zod";
import { identifier } from "./contracts.ts";
import { guideApproval } from "./web-guide.ts";

export const reviewerName = z
	.string()
	.normalize("NFKC")
	.trim()
	.min(1)
	.max(80)
	.regex(/^[^\p{Cc}\p{Cf}]+$/u);

export const reviewSubmission = z.strictObject({
	approval: guideApproval.optional(),
	approved: z.boolean(),
	decisions: z
		.array(
			z.strictObject({
				observationId: identifier,
				verdict: z.enum(["confirm", "reject"]),
			}),
		)
		.min(1)
		.max(400),
	evidence: z.array(identifier).max(200),
	id: identifier,
	name: reviewerName,
	named: z.boolean(),
	shared: z.boolean(),
	submittedAt: z.iso.datetime(),
});

export type ReviewSubmission = z.infer<typeof reviewSubmission>;
export type ReviewSummary = {
	approvals: number;
	approved: boolean;
	configured: boolean;
	id: string;
	name: string;
	named: boolean;
	required: number;
	reviews: ReviewSubmission[];
	submitted: boolean;
};
