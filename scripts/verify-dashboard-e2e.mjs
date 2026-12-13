import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { runPlaywrightRecipe } from "../skills/verify/assets/playwright-recipe.mjs";

const scenarios = new Map([
	[
		"delivery",
		{
			checks: 31,
			observation: "dashboard preview journeys and visual checks passed",
		},
	],
	[
		"outside-week",
		{ checks: 1, observation: "next week excludes the dated task" },
	],
	[
		"workload-summary",
		{
			checks: 1,
			observation: "packaged workload summary shows the full open week inline",
		},
	],
	[
		"native-projects",
		{
			checks: 1,
			observation: "the Codex entry opens and switches connected projects",
		},
	],
	[
		"native-appearance",
		{
			browser: "webkit",
			checks: 1,
			observation: "manual dashboard appearance changes WebKit palette colors",
		},
	],
]);
const scenario = process.argv[2] ?? "delivery";
const selection = scenarios.get(scenario);
if (!selection) throw new Error("Unknown dashboard scenario.");
const browser = selection.browser ?? "chromium";

// A baseline comparison uses the frozen suite with the target checkout's build.
const target = process.cwd();
execFileSync("bun", ["run", "build"], { cwd: target, timeout: 120_000 });
const result = await runPlaywrightRecipe({
	args: ["--grep", `@umpire-${scenario}\\b`, "--project", browser],
	cwd: resolve(import.meta.dirname, ".."),
	env: { UMPIRE_E2E_TARGET: target },
	outputDirectory: resolve(target, "dist/e2e/runs"),
});
if (
	result.total !== selection.checks ||
	result.projects.length !== 1 ||
	result.projects[0] !== browser
)
	throw new Error(
		`Incomplete dashboard test selection. See ${result.outputDirectory}`,
	);
console.log(
	JSON.stringify({
		actual: result.ok ? selection.observation : result.actual,
		environment: result.projects[0],
	}),
);
