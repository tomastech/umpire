import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { affectedScope } from "./affected-checks.mjs";
import { nextRelease } from "./release.mjs";

const full = "full";
const sha = /^[a-f0-9]{40}$/;
const git = (...args) =>
	execFileSync("git", args, {
		encoding: "utf8",
		stdio: "pipe",
		timeout: 10000,
	});
const api = (path) =>
	JSON.parse(
		execFileSync(
			"gh",
			["api", `repos/${process.env.GITHUB_REPOSITORY}/${path}`],
			{ encoding: "utf8", stdio: "pipe", timeout: 15000 },
		),
	);

export function versionChange(before, after) {
	return ["patch", "minor", "major"].find(
		(kind) => nextRelease(before, kind).contents === after,
	);
}

export function versionDiff(base, head) {
	if (!sha.test(base) || !sha.test(head)) return;
	git("merge-base", "--is-ancestor", base, head);
	if (
		git(
			"diff",
			"--name-status",
			"--no-renames",
			"--ignore-submodules=none",
			base,
			head,
		) === "M\tpackage.json\n" &&
		!git("diff", "--summary", base, head)
	)
		return versionChange(
			git("show", `${base}:package.json`),
			git("show", `${head}:package.json`),
		);
}

export function evidence(query, repo, head, event) {
	const runs = query(
		"actions/workflows/verify.yml/runs?event=" +
			event +
			"&head_sha=" +
			head +
			"&per_page=2",
	);
	if (runs.total_count !== 1 || runs.workflow_runs.length !== 1) return;
	const [run] = runs.workflow_runs;
	if (
		!Number.isSafeInteger(run.id) ||
		run.repository.full_name !== repo ||
		run.head_repository.full_name !== repo ||
		run.event !== event ||
		run.head_sha !== head ||
		run.path !== ".github/workflows/verify.yml" ||
		run.run_attempt !== 1 ||
		run.conclusion !== "success" ||
		run.status !== "completed"
	)
		return;
	const result = query(`actions/runs/${run.id}/jobs`);
	const { jobs } = result;
	if (!Array.isArray(jobs) || result.total_count !== jobs.length) return;
	const job = jobs.find((row) => row.name === "verify");
	if (job?.conclusion !== "success" || !Array.isArray(job.steps)) return;
	if (
		jobs.length === 1 &&
		job.steps.some((step) => step.name.startsWith("Scoped verification "))
	)
		return;
	if (jobs.length !== 1) {
		const names = jobs
			.map((row) => row.name)
			.sort()
			.join(",");
		if (names !== "browser,browser-2,formal,plan,runtime,suite,verify") return;
		const fullRun = job.steps.some(
			(step) =>
				step.name === "All full checks passed" && step.conclusion === "success",
		);
		if (event === "pull_request") {
			const prefix = fullRun ? "Full verification " : "Scoped verification ";
			if (
				!job.steps.some(
					(step) =>
						step.conclusion === "success" && step.name.startsWith(prefix),
				)
			)
				return;
		}
		for (const row of jobs) {
			const required = fullRun || row.name === "plan" || row.name === "verify";
			if (row.conclusion !== (required ? "success" : "skipped")) return;
		}
	}
	if (jobs.some((row) => row.head_sha !== head || row.run_attempt !== 1))
		return;
	return {
		completedAt: job.completed_at,
		run,
		steps: new Set(
			job.steps
				.filter((step) => step.conclusion === "success")
				.map((step) => step.name),
		),
	};
}

export function classify({
	repo,
	event,
	base,
	head,
	prHead,
	tree,
	parents,
	version,
	affected = full,
	query,
}) {
	if (
		!sha.test(base) ||
		!sha.test(head) ||
		!sha.test(tree) ||
		parents[0] !== base
	)
		return full;
	const pushed = event === "push";
	if (
		pushed
			? parents.length !== 1
			: event !== "pull_request" ||
				parents.length !== 2 ||
				!sha.test(prHead) ||
				parents[1] !== prHead
	)
		return full;
	if (!pushed && !version)
		return ["docs", "verification", "release-helper", "domains"].includes(
			affected,
		)
			? affected
			: full;
	if (version) {
		const prior = evidence(query, repo, base, "push");
		if (
			prior?.run.head_branch !== "main" ||
			!prior.steps.has(`Verified main ${base}`)
		)
			return full;
	}
	if (pushed) {
		try {
			if (delivered(query, repo, base, head, tree, version || affected))
				return "delivered";
		} catch (error) {
			if (version || affected !== "docs") throw error;
		}
		if (!version && affected === "docs") return "docs";
	}
	return version || full;
}

function delivered(query, repo, base, head, tree, scope) {
	const matchesMerge = (pr) =>
		Number.isSafeInteger(pr?.number) &&
		pr.number > 0 &&
		typeof pr.merged_at === "string" &&
		pr.merged_at.length > 0 &&
		pr.merge_commit_sha === head &&
		pr.base?.ref === "main" &&
		pr.base.sha === base &&
		pr.base.repo?.full_name === repo &&
		pr.head?.repo?.full_name === repo &&
		sha.test(pr.head.sha);
	const prs = query(`commits/${head}/pulls`);
	if (!Array.isArray(prs) || prs.length !== 1 || !matchesMerge(prs[0]))
		return false;
	const [pr] = prs;
	const prior = evidence(query, repo, pr.head.sha, "pull_request");
	if (!prior) return false;
	// GitHub can drop the run's PR link after deleting the merged head branch.
	const links = prior.run.pull_requests;
	if (!Array.isArray(links)) return false;
	if (links.length === 0) {
		const matches = query(`commits/${pr.head.sha}/pulls`);
		if (
			!Array.isArray(matches) ||
			matches.length !== 1 ||
			!matchesMerge(matches[0]) ||
			matches[0].number !== pr.number ||
			matches[0].head.sha !== pr.head.sha
		)
			return false;
	} else if (links.length !== 1 || links[0]?.number !== pr.number) return false;
	const identity = `${base} ${pr.head.sha} ${tree}`;
	return (
		prior.steps.has(`Full verification ${identity}`) ||
		(scope !== full &&
			prior.steps.has(`Scoped verification ${scope} ${identity}`))
	);
}

if (import.meta.main) {
	const {
		GITHUB_REPOSITORY: repo,
		GITHUB_EVENT_NAME: event,
		GITHUB_SHA: head,
		BASE: base,
		PR_HEAD: prHead,
		GITHUB_OUTPUT: output,
	} = process.env;
	const tree = git("rev-parse", "HEAD^{tree}").trim();
	let scope = full;
	try {
		if (sha.test(base) && git("rev-parse", "HEAD").trim() === head) {
			const parents = git("show", "-s", "--format=%P", "HEAD")
				.trim()
				.split(" ");
			const version = versionDiff(base, head);
			scope = classify({
				affected: version ? full : affectedScope(base, head),
				base,
				event,
				head,
				parents,
				prHead,
				query: api,
				repo,
				tree,
				version,
			});
		}
	} catch {
		console.log("Incomplete verification evidence. Running the full suite.");
	}
	appendFileSync(output, `scope=${scope}\ntree=${tree}\n`);
	console.log("Verification scope", scope);
}
