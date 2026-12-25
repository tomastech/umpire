import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const cli = fileURLToPath(
	new URL("../dist/plugin/runtime/cli.js", import.meta.url),
);
const candidate = { id: "A", title: "Export drops the final row" };
const classify = (text, type) => [{ operation: "classify", text }, { type }];
const duplicates = (text, ids, candidates = [candidate]) => [
	{ candidates, operation: "duplicates", text },
	{ ids },
];
const observed = "The report returned 3 rows. Expected 8 rows.";
const samples = [
	classify("The save button crashes the application.", "bug"),
	classify("Compare two options for exporting documents.", "research"),
	duplicates(
		candidate.title,
		["A"],
		[candidate, { id: "B", title: "Filter by owner" }],
	),
	duplicates("Restore the selected account", []),
	[
		{
			operation: "refine",
			text: "Persist the theme. Reload retains the selected theme.",
		},
		{
			criterion: "Reload retains the selected theme.",
			title: "Persist the theme.",
		},
	],
	[
		{
			check: "Report",
			head: "b".repeat(40),
			observed,
			operation: "failure",
			status: "fail",
		},
		{ summary: observed },
	],
];
const challenges = [
	classify("Add a print action to the invoice page.", "task"),
	classify("Epic: build search, filters and saved views.", "umbrella"),
	classify("Since the last update, saving an invoice freezes the app.", "bug"),
	classify(
		"Compare two ways to repair the broken invoice preview.",
		"research",
	),
	duplicates(candidate.title, ["A"]),
	duplicates("Save forgets the selected theme", []),
	duplicates("Export drops the first row", []),
	duplicates("Last record is absent from the exported file", ["A"]),
];

function invoke(request, executor) {
	const result = spawnSync(
		"bun",
		["--no-env-file", cli, "assist", "--executor", executor],
		{
			encoding: "utf8",
			input: JSON.stringify(request),
			maxBuffer: 64000,
			timeout: 30000,
		},
	);
	if (result.status !== 0) return null;
	try {
		return JSON.parse(result.stdout);
	} catch {
		return null;
	}
}

export function scoreAssistance(executor, challenge, observe) {
	const byType = {};
	let truePositives = 0;
	let predicted = 0;
	let relevant = 0;
	const results = (challenge ? challenges : samples).map(
		([request, expected], index) => {
			const start = performance.now();
			const response = observe(request, executor);
			const ms = Math.round(performance.now() - start);
			const { operation } = request;
			const row = { case: index + 1, ms, operation };
			if (!response || response.executor !== executor)
				return { ...row, status: "unavailable" };
			const { suggestion } = response;
			if (
				response.requiresReview !== true ||
				response.operation !== operation ||
				!suggestion ||
				(operation === "failure" &&
					(request.status !== response.status ||
						request.check !== response.check ||
						request.head !== response.head))
			) {
				return { ...row, status: "invalid" };
			}
			const matched = isDeepStrictEqual(suggestion, expected);
			if (operation === "classify") {
				if (!["bug", "research", "task", "umbrella"].includes(suggestion.type))
					return { ...row, status: "invalid" };
				byType[expected.type] ??= { matched: 0, total: 0 };
				byType[expected.type].total++;
				if (matched) byType[expected.type].matched++;
			}
			if (operation === "duplicates") {
				if (
					!Array.isArray(suggestion.ids) ||
					new Set(suggestion.ids).size !== suggestion.ids.length ||
					suggestion.ids.some(
						(id) => !request.candidates.some((c) => c.id === id),
					)
				)
					return { ...row, status: "invalid" };
				truePositives += suggestion.ids.filter((id) =>
					expected.ids.includes(id),
				).length;
				predicted += suggestion.ids.length;
				relevant += expected.ids.length;
			}
			return { ...row, status: matched ? "match" : "miss" };
		},
	);
	return {
		byType,
		duplicates: {
			falseNegatives: relevant - truePositives,
			falsePositives: predicted - truePositives,
			precision: predicted ? truePositives / predicted : null,
			recall: relevant ? truePositives / relevant : null,
			truePositives,
		},
		executor,
		matched: results.filter((r) => r.status === "match").length,
		results,
		total: results.length,
	};
}

export function benchmarkModel(local = false) {
	const run = (challenge) => ({
		local: local ? scoreAssistance("local", challenge, invoke) : null,
		rules: scoreAssistance("rules", challenge, invoke),
	});
	const gold = run(false);
	const challenge = run(true);
	const passed =
		Object.values(gold).every((r) => !r || r.matched === r.total) &&
		Object.values(challenge).every(
			(r) =>
				!r ||
				r.results.every(
					(item) => item.status === "match" || item.status === "miss",
				),
		);
	return {
		...gold,
		challenge,
		comparison: local ? "requested" : "skipped",
		passed,
	};
}

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	const [option, ...extra] = process.argv.slice(2);
	if (extra.length || (option !== undefined && option !== "--local"))
		throw new Error("Use --local for the optional model comparison");
	const report = benchmarkModel(option === "--local");
	console.log(JSON.stringify(report, null, 2));
	if (!report.passed) process.exitCode = 1;
}
