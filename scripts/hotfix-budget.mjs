import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { evidence, versionChange } from "./verification-scope.mjs";

const budget = 300;
const repo = process.env.GITHUB_REPOSITORY || "tomastech/umpire";
const run = (tool, ...args) =>
	execFileSync(tool, args, { encoding: "utf8", stdio: "pipe", timeout: 15000 });
const api = (path) => JSON.parse(run("gh", "api", `repos/${repo}/${path}`));

export function measure(
	tag,
	query = api,
	git = (...args) => run("git", ...args),
) {
	if (!/^v\d+\.\d+\.\d+$/.test(tag)) return;
	const release = query(`releases/tags/${tag}`);
	const [head, base, ...extra] = git(
		"rev-list",
		"--parents",
		"-1",
		`refs/tags/${tag}`,
	)
		.trim()
		.split(" ");
	if (
		release.tag_name !== tag ||
		release.draft !== false ||
		release.prerelease !== false ||
		release.target_commitish !== head ||
		extra.length ||
		![head, base].every((sha) => /^[0-9a-f]{40}$/.test(sha)) ||
		git("diff", "--no-renames", "--name-status", base, head) !==
			"M\tpackage.json\n" ||
		git("diff", "--summary", base, head)
	)
		return;
	git("merge-base", "--is-ancestor", head, "refs/remotes/origin/main");
	const before = git("show", `${base}:package.json`);
	const after = git("show", `${head}:package.json`);
	if (
		versionChange(before, after) !== "patch" ||
		`v${JSON.parse(after).version}` !== tag
	)
		return;
	const verified = evidence(query, repo, base, "push");
	if (
		verified?.run.head_branch !== "main" ||
		!verified.steps.has(`Verified main ${base}`)
	)
		return;
	const start = verified.completedAt;
	const end = release.published_at;
	if (
		![start, end].every((stamp) =>
			/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(stamp),
		)
	)
		return;
	const seconds = (Date.parse(end) - Date.parse(start)) / 1000;
	if (!Number.isFinite(seconds) || seconds < 0) return;
	return {
		end,
		runId: verified.run.id,
		seconds,
		start,
		withinBudget: seconds <= budget,
	};
}

if (import.meta.main) {
	const tag = process.argv[2];
	let result;
	try {
		result = measure(tag);
	} catch {
		// Incomplete Git or provider evidence cannot prove a delivery time.
	}
	const url = `https://github.com/${repo}`;
	const summary = result
		? `Hotfix delivery took ${result.seconds}s against a ${budget}s target (${result.withinBudget ? "met" : "missed"}). [Main verified](${url}/actions/runs/${result.runId}) at ${result.start} → [${tag} published](${url}/releases/tag/${tag}) at ${result.end}.`
		: `Hotfix delivery time unknown. Require a published patch-only tag on main and one verified parent run to assess the ${budget}s target.`;
	if (process.env.GITHUB_STEP_SUMMARY)
		appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
	console.log(result?.withinBudget ? summary : `::warning::${summary}`);
}
