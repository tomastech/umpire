import { pathToFileURL } from "node:url";
import { createChecks, runWorkflow } from "../runtime/delivery/pr-checks.mjs";

export { optIn } from "../runtime/delivery/pr-checks.mjs";

// The contributor commands opt into these defaults. Installed commands use
// the same checks with their own profile.
const jobs = {
	"Dependency audits": [
		"cli",
		"workspace",
		"workspace-angular",
		"workspace-react",
	].map((x) => `audit (${x})`),
	Onboarding: [
		"scope",
		"first-action",
		...["macos-15", "ubuntu-24.04", "windows-2025"].map(
			(x) => `first-action (${x})`,
		),
	],
	// Keep the table readable by the default branch. The final gate covers both shards.
	Verify: ["plan", "suite", "browser", "formal", "verify"],
};
export const umpireChecks = {
	allowSkipped: [],
	// Scope-dependent jobs may never appear on a contributor PR.
	allowSkippedIfPresent: [
		"Verify / suite",
		"Verify / runtime",
		"Verify / browser",
		"Verify / browser-2",
		"Verify / formal",
		"Onboarding / first-action",
	],
	baseBranch: "main",
	repo: "tomastech/umpire",
	required: [
		"Verify / plan",
		"Verify / verify",
		...jobs["Dependency audits"].map((x) => `Dependency audits / ${x}`),
	],
	workflows: jobs,
};

export const { repo, gates, classify, inspect, refresh, postRun } =
	createChecks(umpireChecks);

if (
	import.meta.url.endsWith("/umpire-checks.mjs") &&
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	runWorkflow(umpireChecks);
}
