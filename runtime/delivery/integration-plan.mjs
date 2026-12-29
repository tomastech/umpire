import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { devNull, tmpdir } from "node:os";
import { join } from "node:path";
import { ensure, gh } from "./pr-checks.mjs";

const sha = /^[a-f0-9]{40}$/;
const options = {
	encoding: "utf8",
	maxBuffer: 2 ** 21,
	stdio: "pipe",
	timeout: 10000,
};

function predict(plans, base, cwd) {
	const objects = execFileSync(
		"git",
		["rev-parse", "--path-format=absolute", "--git-path", "objects"],
		options,
	).trimEnd();
	const env = {
		GIT_ALTERNATE_OBJECT_DIRECTORIES: JSON.stringify(objects),
		GIT_CONFIG_GLOBAL: devNull,
		GIT_CONFIG_NOSYSTEM: "1",
		PATH: process.env.PATH,
	};
	const git = (...args) => execFileSync("git", args, { ...options, cwd, env });
	git("init", "--bare", "--quiet", "--template=");
	const seen = new Set();
	const candidates = [];
	let tree = git("rev-parse", `${base}^{tree}`).trimEnd();
	for (const { head, branch } of plans) {
		git("merge-base", "--is-ancestor", base, head);
		const paths = git("diff", "--name-only", "--no-renames", "-z", base, head)
			.split("\0")
			.filter(Boolean);
		const overlap = paths.filter((path) => seen.has(path));
		for (const path of paths) seen.add(path);
		const previous = tree;
		const parent = candidates.length
			? git(
					"-c",
					"user.name=Umpire",
					"-c",
					"user.email=preview@example.invalid",
					"commit-tree",
					previous,
					"-p",
					base,
					"-m",
					"Preview preceding squash merges",
				).trimEnd()
			: base;
		try {
			tree = git(
				"merge-tree",
				"--write-tree",
				"--name-only",
				"--no-messages",
				"-z",
				parent,
				head,
			).split("\0")[0];
		} catch (error) {
			if (error.status !== 1) throw error;
			const [, ...paths] = error.stdout.split("\0");
			return {
				branch,
				candidates,
				conflicts: paths.filter(Boolean),
				status: "conflict",
			};
		}
		ensure(sha.test(tree), "Incomplete merge prediction");
		if (tree === previous) return { branch, candidates, status: "empty" };
		candidates.push({ branch, head, overlap, tree });
	}
	return { candidates, git, seen, status: "predicted" };
}

const query = `query($owner:String!,$name:String!,$branch:String!,$ref:String!){
  repository(owner:$owner,name:$name){
    nameWithOwner ref(qualifiedName:$ref){target{oid}}
    pullRequests(states:[OPEN],baseRefName:$branch,first:100){
      totalCount nodes{
        number state headRefName headRefOid baseRefOid headRepository{nameWithOwner}
        isDraft mergeable reviewDecision
        files(first:50){totalCount nodes{path}}
        commits(last:1){nodes{commit{oid statusCheckRollup{state}}}}
        potentialMergeCommit{statusCheckRollup{state}}
      }
    }
  }
}`;

function inventory(plans, request) {
	const { repo, baseBranch } = plans[0].flow;
	const [owner, name] = repo.split("/");
	const response = JSON.parse(
		request(
			"graphql",
			"-f",
			`owner=${owner}`,
			"-f",
			`name=${name}`,
			"-f",
			`branch=${baseBranch}`,
			"-f",
			`ref=refs/heads/${baseBranch}`,
			"-f",
			`query=${query}`,
		),
	);
	const target = response.data?.repository;
	const pulls = target?.pullRequests;
	ensure(
		!response.errors &&
			target?.nameWithOwner === repo &&
			Array.isArray(pulls?.nodes) &&
			pulls.nodes.length === pulls.totalCount,
		"Incomplete PR inventory",
	);
	if (target.ref?.target?.oid !== plans[0].base) return { status: "stale" };
	const outside = [];
	const selected = new Map();
	for (const pr of pulls.nodes) {
		ensure(
			pr.state === "OPEN" && Number.isSafeInteger(pr.number) && pr.number > 0,
			"Invalid PR inventory",
		);
		const plan =
			pr.headRepository?.nameWithOwner === repo &&
			plans.find((p) => p.branch === pr.headRefName);
		if (!plan) outside.push(pr);
		else {
			ensure(!selected.has(plan.branch), "Ambiguous PR");
			const commit = pr.commits.nodes[0]?.commit;
			if (
				pr.headRefOid !== plan.head ||
				commit?.oid !== plan.head ||
				pr.baseRefOid !== plan.base
			)
				return { branch: plan.branch, status: "stale" };
			selected.set(plan.branch, {
				...pr,
				checks: [
					commit.statusCheckRollup?.state,
					pr.potentialMergeCommit?.statusCheckRollup?.state,
				].filter(Boolean),
			});
		}
	}
	return {
		numbers: plans.map((p) => selected.get(p.branch)?.number),
		outside,
		pair: plans.slice(0, 2).map((p) => selected.get(p.branch)),
	};
}

export function scheduleLookahead(pair, queued) {
	if (queued !== 0) return { reason: "queue", status: "deferred" };
	if (
		pair.length !== 2 ||
		pair.some(
			(pr) =>
				pr?.isDraft !== false ||
				pr.state !== "OPEN" ||
				pr.mergeable !== "MERGEABLE" ||
				pr.reviewDecision === "CHANGES_REQUESTED" ||
				!pr.checks?.length ||
				pr.checks.some(
					(state) => !["SUCCESS", "PENDING", "EXPECTED"].includes(state),
				),
		)
	)
		return { reason: "pr", status: "deferred" };
	return { number: pair[1].number, status: "scheduled" };
}

function checkCandidate(git, base, tree) {
	const checks = { "git diff --check": "passed" };
	try {
		git("diff", "--check", base, tree);
	} catch (error) {
		if (error.status !== 2) throw error;
		checks["git diff --check"] = "failed";
	}
	if (
		git(
			"diff",
			"--name-only",
			"--no-renames",
			"--diff-filter=AM",
			base,
			tree,
			"--",
			"package.json",
		)
	) {
		const manifest = git("cat-file", "blob", `${tree}:package.json`);
		try {
			JSON.parse(manifest);
			checks["package.json syntax"] = "passed";
		} catch {
			checks["package.json syntax"] = "failed";
		}
	}
	return checks;
}

export function integrationPlan(
	plans,
	base,
	{ lookahead, prerequisites, request = gh },
) {
	if (!prerequisites) return { reason: "prerequisites", status: "unavailable" };
	if (
		plans.length < 2 ||
		plans.length > 32 ||
		new Set(plans.map((p) => p.branch)).size !== plans.length ||
		new Set(plans.map((p) => p.head)).size !== plans.length
	)
		return { status: "invalid-order" };
	if (
		!sha.test(base) ||
		plans.some((p) => p.base !== base || !sha.test(p.head))
	)
		return { status: "stale" };
	const cwd = mkdtempSync(join(tmpdir(), "umpire-integration-"));
	try {
		const initial = inventory(plans, request);
		if (initial.status) return initial;
		const { outside, pair } = initial;
		const { git, seen, ...prediction } = predict(plans, base, cwd);
		const report = {
			...prediction,
			outside: outside.map((pr) => pr.number),
			outsidePaths:
				seen &&
				outside.map(({ number, files }) => ({
					incomplete: !files || files.totalCount !== files.nodes.length,
					number,
					overlap:
						files?.nodes
							.map(({ path }) => path)
							.filter((path) => seen.has(path)) ?? [],
				})),
		};
		if (!git || !lookahead) return report;
		const queued = plans[0].flow.api(
			"actions/runs?status=queued&per_page=1",
		).total_count;
		const schedule = scheduleLookahead(pair, queued);
		if (schedule.status !== "scheduled")
			return { ...report, lookahead: schedule };
		const { tree } = report.candidates[1];
		const checks = checkCandidate(git, base, tree);
		const latest = inventory(plans, request);
		if (
			latest.status ||
			scheduleLookahead(latest.pair, 0).status !== "scheduled" ||
			latest.numbers.some((number, i) => number !== initial.numbers[i])
		)
			return { status: "invalidated" };
		return {
			...report,
			lookahead: {
				checks,
				number: schedule.number,
				status: Object.values(checks).includes("failed") ? "failed" : "passed",
				tree,
			},
		};
	} catch {
		return {
			reason:
				"Refresh the local objects, Git version and GitHub access. Repeat preflight.",
			status: "unavailable",
		};
	} finally {
		rmSync(cwd, { force: true, recursive: true });
	}
}
