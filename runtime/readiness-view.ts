import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { publicURL, sha } from "@umpire/contracts/contracts";
import { z } from "zod";

export const roles = ["scout", "evidence-checker"] as const;
export const specialistInputLimit = 24_000;
export const roleSchema = z.enum(roles);
export type Role = z.infer<typeof roleSchema>;
const factId = z.string().regex(/^[a-z]+-[0-9]{1,3}$/);
export const selectionSchema = z.strictObject({
	citations: z.array(factId).min(1).max(6),
});
// biome-ignore assist/source/useSortedKeys: The schema fixes fact key order in the specialist's serialized input.
export const factSchema = z.strictObject({
	id: factId,
	role: roleSchema,
	text: z.string().min(1).max(500),
	source: publicURL.optional(),
});
export type Fact = z.infer<typeof factSchema>;
export const sourceSchema = z.strictObject({
	blockers: z.array(z.string().min(1).max(500)).max(24),
	facts: z.array(factSchema).min(2).max(40),
	fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
	origin: z.enum(["checkout", "delivery"]),
	projectURL: publicURL.nullable(),
	ready: z.boolean(),
	repository: z.string().min(1).max(200),
	revision: sha,
	runId: z.uuid(),
});
export type ReadinessSource = z.infer<typeof sourceSchema>;
export const reportSchema = z
	.strictObject({
		attempts: z.strictObject({
			"evidence-checker": z.number().int().min(0).max(2),
			scout: z.number().int().min(0).max(2),
		}),
		createdAt: z.iso.datetime(),
		executor: z.enum(["rules", "local-model", "workflow-agent", "host"]),
		findings: z
			.array(
				z.strictObject({
					citations: selectionSchema.shape.citations,
					role: roleSchema,
				}),
			)
			.max(2),
		format: z.literal("umpire.readiness.v1"),
		id: z.uuid(),
		message: z.string().max(500),
		source: sourceSchema,
		state: z.enum([
			"running",
			"awaiting-host",
			"paused",
			"complete",
			"cancelled",
			"stale",
		]),
		updatedAt: z.iso.datetime(),
	})
	.superRefine((report, ctx) => {
		const seen = new Set<Role>();
		for (const finding of report.findings) {
			const allowed = report.source.facts
				.filter((f) => f.role === finding.role)
				.map((f) => f.id);
			if (
				seen.has(finding.role) ||
				new Set(finding.citations).size !== finding.citations.length ||
				finding.citations.some((id) => !allowed.includes(id))
			)
				ctx.addIssue({ code: "custom", message: "Invalid citations" });
			seen.add(finding.role);
		}
		if (
			(report.state === "complete" && seen.size !== roles.length) ||
			new Set(report.source.facts.map((fact) => fact.id)).size !==
				report.source.facts.length
		)
			ctx.addIssue({
				code: "custom",
				message: "Incomplete or ambiguous report",
			});
	});
export type ReadinessReport = z.infer<typeof reportSchema>;

/** Read a same-user, explicitly selected owner publication without acquiring its journal. */
export async function readPublication(path: string): Promise<ReadinessReport> {
	if (!isAbsolute(path) || !path.endsWith(".umpire-run"))
		throw new Error("Choose a published Umpire run.");
	const file = await open(
		path,
		constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
	);
	try {
		const stat = await file.stat();
		if (
			!stat.isFile() ||
			stat.size > 96_000 ||
			stat.mode & 0o077 ||
			(process.getuid && stat.uid !== process.getuid())
		)
			throw new Error("Choose a private, bounded run file.");
		const data = Buffer.alloc(96_001);
		let bytes = 0;
		while (bytes < data.length) {
			const { bytesRead } = await file.read(data, bytes, data.length - bytes);
			if (!bytesRead) break;
			bytes += bytesRead;
		}
		if (bytes === data.length)
			throw new Error("Run exceeds the publication limit.");
		return reportSchema.parse(JSON.parse(data.toString("utf8", 0, bytes)));
	} finally {
		await file.close();
	}
}

export function displayReport(
	report: ReadinessReport,
	ownerConnected: boolean,
) {
	return {
		...report,
		authoritative: false as const,
		historical:
			!ownerConnected ||
			["complete", "cancelled", "stale"].includes(report.state),
		ownerConnected,
	};
}
