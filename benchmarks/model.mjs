import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(
	new URL("../dist/plugin/runtime/cli.js", import.meta.url),
);
const [option, ...extra] = process.argv.slice(2);
if (extra.length || (option !== undefined && option !== "--local"))
	throw new Error("Use --local for the optional model comparison");
const samples = [
	[
		{ operation: "classify", text: "The save button crashes the application." },
		(s) => s.type === "bug",
	],
	[
		{
			operation: "classify",
			text: "Compare two options for exporting documents.",
		},
		(s) => s.type === "research",
	],
	[
		{
			candidates: [
				{ id: "A", title: "Export drops the final row" },
				{ id: "B", title: "Filter by owner" },
			],
			operation: "duplicates",
			text: "Export drops the final row",
		},
		(s) => s.ids.length === 1 && s.ids[0] === "A",
	],
	[
		{
			candidates: [{ id: "A", title: "Export drops the final row" }],
			operation: "duplicates",
			text: "Restore the selected account",
		},
		(s) => s.ids.length === 0,
	],
	[
		{
			operation: "refine",
			text: "Persist the theme. Reload retains the selected theme.",
		},
		(s) => /theme/i.test(s.title) && /reload/i.test(s.criterion),
	],
	[
		{
			check: "Report",
			head: "b".repeat(40),
			observed: "The report returned 3 rows. Expected 8 rows.",
			operation: "failure",
			status: "fail",
		},
		(s) => /\b3\b/.test(s.summary) && /\b8\b/.test(s.summary),
	],
];
function run(executor) {
	const results = samples.map(([request, score]) => {
		const start = performance.now();
		const result = spawnSync("bun", [cli, "assist", "--executor", executor], {
			encoding: "utf8",
			input: JSON.stringify(request),
			maxBuffer: 64000,
			timeout: 30000,
		});
		const ms = Math.round(performance.now() - start);
		const response = result.status === 0 ? JSON.parse(result.stdout) : null;
		const status =
			!response || response.executor !== executor
				? "unavailable"
				: score(response.suggestion)
					? "match"
					: "miss";
		return { ms, operation: request.operation, status };
	});
	return {
		executor,
		matched: results.filter((r) => r.status === "match").length,
		results,
		total: results.length,
	};
}
const rules = run("rules");
const local = option ? run("local") : null;
console.log(
	JSON.stringify(
		{ comparison: local ? "requested" : "skipped", local, rules },
		null,
		2,
	),
);
if (
	rules.matched !== rules.total ||
	local?.results.some((r) => r.status === "unavailable")
)
	process.exitCode = 1;
