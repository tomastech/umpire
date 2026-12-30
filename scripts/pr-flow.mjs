import { pathToFileURL } from "node:url";
import { z } from "zod";
import {
	template as parse,
	main as run,
} from "../runtime/delivery/pr-flow.mjs";
import { umpireChecks } from "./umpire-checks.mjs";
import { versionDiff } from "./verification-scope.mjs";

export {
	awaitRerun,
	requireMergeable,
	watch,
} from "../runtime/delivery/pr-flow.mjs";

const contributorRecipes = {
	affected: ["Affected checks", "bun", "scripts/affected-checks.mjs"],
	browser: ["Chromium and WebKit journeys", "bun", "run", "test:e2e"],
	build: ["Plugin build", "bun", "run", "build"],
	claude: ["Claude Code disposable install", "bun", "run", "test:claude"],
	codex: ["Codex disposable install", "bun", "run", "test:codex"],
	links: ["Documentation links", "bun", "scripts/check-references.mjs"],
	release: [
		"Release package and MCP servers",
		"bun",
		"scripts/verify-release.mjs",
	],
	suite: ["Project checks and tests", "bun", "run", "test"],
	typecheck: ["TypeScript", "bun", "run", "typecheck"],
};
const contributor = {
	...umpireChecks,
	contributor: true,
	local: contributorRecipes,
	remote: "origin",
	selectChecks({ bump, base, head }) {
		const local = {
			...contributorRecipes,
			affected: [...contributorRecipes.affected, base, "--run"],
		};
		if (!bump) return { ...contributor, local };
		let patch;
		try {
			patch = bump === "patch" && versionDiff(base, head) === "patch";
		} catch {
			patch = false;
		}
		const matrix = umpireChecks.workflows.Onboarding.filter((job) =>
			job.startsWith("first-action ("),
		).map((job) => `Onboarding / ${job}`);
		return {
			...contributor,
			local,
			required: [
				...umpireChecks.required,
				"Onboarding / scope",
				...(patch ? [] : matrix),
			],
			requiredFor(checks) {
				const jobs = checks.filter(
					(job) =>
						job.checkSuite?.app?.slug === "github-actions" &&
						job.checkSuite.workflowRun?.event === "pull_request" &&
						job.checkSuite.workflowRun.workflow?.name === "Onboarding",
				);
				if (
					new Set(jobs.map((job) => job.checkSuite.workflowRun.databaseId))
						.size > 1
				)
					throw new Error("Onboarding results belong to different runs");
				const skipped = jobs.some(
					(job) =>
						job.name === "first-action" &&
						job.status === "COMPLETED" &&
						job.conclusion === "SKIPPED",
				);
				return patch &&
					skipped &&
					!jobs.some((job) => job.name.startsWith("first-action ("))
					? []
					: matrix;
			},
		};
	},
};

export const main = (args, project = contributor, ...rest) =>
	run(args, project, ...rest);
export const template = (input) => parse(input, contributor);

if (
	process.argv[1] &&
	import.meta.url.endsWith("/pr-flow.mjs") &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	main(process.argv.slice(2)).catch((error) => {
		const reason =
			error instanceof z.ZodError
				? "Invalid template or flag at " +
					error.issues.map((i) => i.path.join(".")).join(", ")
				: error.cmd
					? "Command failed. Recheck the provider before resuming."
					: error.message;
		console.log(JSON.stringify({ reason, step: "stopped" }));
		process.exitCode = error.approval ? 2 : 1;
	});
}
