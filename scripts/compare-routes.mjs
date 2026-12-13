// Read paired, operator-observed runs. Keep the two routes on identical inputs.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const label = z.string().trim().min(1);
const ids = z
	.array(label)
	.refine(
		(values) => new Set(values).size === values.length,
		"Duplicate finding ID",
	);
const observation = z.strictObject({
	costUSD: z.number().nonnegative().nullable(),
	elapsedSeconds: z.number().positive(),
	incorrectBlocks: ids,
	missedDefects: ids,
	verified: z.boolean(),
});
const cases = z
	.array(
		z.strictObject({
			base: z.string().regex(/^[0-9a-f]{40}$/),
			baseline: observation,
			checks: label,
			id: label,
			model: label,
			routed: observation,
			tools: label,
			work: z.enum(["feature", "bug-fix", "maintenance"]),
		}),
	)
	.min(1)
	.refine(
		(rows) => new Set(rows.map((row) => row.id)).size === rows.length,
		"Duplicate replay case",
	);

export function compareRoutes(input) {
	const rows = cases.parse(input);
	const report = [];
	for (const work of new Set(rows.map((row) => row.work))) {
		const group = rows.filter((row) => row.work === work);
		for (const route of ["baseline", "routed"]) {
			const observations = group.map((row) => row[route]);
			const accepted = observations.filter((item) => item.verified);
			const paired = group.filter(
				(row) => row.baseline.verified && row.routed.verified,
			);
			const measuredCost = observations.every((item) => item.costUSD !== null);
			report.push({
				accepted: accepted.length,
				attempts: group.length,
				costUSDPerAccepted:
					accepted.length && measuredCost
						? observations.reduce((sum, item) => sum + item.costUSD, 0) /
							accepted.length
						: null,
				incorrectBlocks: observations.reduce(
					(sum, item) => sum + item.incorrectBlocks.length,
					0,
				),
				meanSecondsToVerifiedHandoff: paired.length
					? paired.reduce((sum, row) => sum + row[route].elapsedSeconds, 0) /
						paired.length
					: null,
				missedDefects: observations.reduce(
					(sum, item) => sum + item.missedDefects.length,
					0,
				),
				pairedVerified: paired.length,
				route,
				work,
			});
		}
	}
	return report;
}
if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	const rows = JSON.parse(await readFile(process.argv[2], "utf8"));
	console.log(JSON.stringify(compareRoutes(rows), null, 2));
}
