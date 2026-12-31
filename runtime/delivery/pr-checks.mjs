import { execFile, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const verificationPrefix = "<!-- umpire:verification:";
export const currentRecordName = "local-record";
export const recordNames = Object.freeze([
	currentRecordName,
	"umpire-tracking",
]);
export const prMarkers = Object.freeze({
	end: `${verificationPrefix}end -->`,
	optIn: "<!-- umpire:actions:v1 -->",
	start: `${verificationPrefix}start -->`,
});
export const { optIn } = prMarkers;
const { start, end } = prMarkers;
const query = `query($owner:String!,$name:String!,$number:Int!) {
  repository(owner:$owner,name:$name) {
    pullRequest(number:$number) {
      number title body state baseRefName headRefName headRefOid baseRefOid
      reviewThreads(first:100) { totalCount nodes { isResolved } }
      headRepository { nameWithOwner } isDraft mergeable mergeStateStatus reviewDecision author { login } assignees(first:2) { nodes { login } }
      commits(last:1) { nodes { commit { oid statusCheckRollup {
        contexts(first:100) { totalCount nodes {
          ... on CheckRun {
            name isRequired(pullRequestNumber:$number) status conclusion databaseId
            checkSuite { app { slug } workflowRun { databaseId event workflow { name } } }
          }
          ... on StatusContext { context state isRequired(pullRequestNumber:$number) }
        } }
      } } } }
    }
  }
}`;

export function ensure(condition, reason) {
	if (!condition) throw new Error(reason);
}

const apiArgs = ["api", "--hostname", "github.com"];
const apiOptions = {
	encoding: "utf8",
	maxBuffer: 4 * 1024 * 1024,
	timeout: 30000,
};

export function gh(...args) {
	return execFileSync("gh", [...apiArgs, ...args], {
		...apiOptions,
		stdio: "pipe",
	}).trim();
}

export async function reviewFeedback(repo, number) {
	const paths = [
		`issues/${number}/comments`,
		`pulls/${number}/reviews`,
		`pulls/${number}/comments`,
	];
	const pages = await Promise.allSettled(
		paths.map(
			(path) =>
				new Promise((resolve, reject) => {
					execFile(
						"gh",
						[
							...apiArgs,
							`repos/${repo}/${path}?per_page=100`,
							"--paginate",
							"--slurp",
						],
						apiOptions,
						(error, stdout) => (error ? reject(error) : resolve(stdout)),
					);
				}),
		),
	);
	return pages.map((page) => {
		if (page.status === "rejected") throw page.reason;
		const result = JSON.parse(page.value);
		ensure(
			Array.isArray(result) && result.length > 0 && result.every(Array.isArray),
			"Incomplete review feedback",
		);
		return result.flat();
	});
}

const status = {
	ACTION_REQUIRED: "Blocked",
	CANCELLED: "Blocked",
	ERROR: "Fail",
	FAILURE: "Fail",
	NEUTRAL: "Skipped",
	SKIPPED: "Skipped",
	STALE: "Blocked",
	STARTUP_FAILURE: "Fail",
	SUCCESS: "Pass",
	TIMED_OUT: "Fail",
};

function escapeLabel(label) {
	return label.replace(
		/[^a-zA-Z0-9 .+/,-]/gu,
		(ch) => `&#${ch.codePointAt(0)};`,
	);
}

// The local watcher and trusted workflow must agree on exactly which
// jobs can produce rows, even if a run reports other jobs with similar names.
export function createChecks({
	repo,
	baseBranch,
	workflows,
	required: gates,
	requiredFor,
	allowSkipped: skipped,
	allowSkippedIfPresent = [],
}) {
	ensure(
		typeof repo === "string" &&
			/^[\w.-]+\/[\w.-]+$/.test(repo) &&
			repo.length <= 200 &&
			repo.split("/").every((part) => part !== "." && part !== "..") &&
			typeof baseBranch === "string" &&
			/^[a-zA-Z0-9][a-zA-Z0-9/._-]{0,180}$/.test(baseBranch) &&
			Array.isArray(gates) &&
			Array.isArray(skipped) &&
			[...gates, ...skipped].every((label) => typeof label === "string"),
		"Invalid check destination",
	);
	const [owner, name] = repo.split("/");
	const names = Object.values(workflows).flat();
	const labels = new Map();
	const encoded = new Map();
	for (const [workflow, jobs] of Object.entries(workflows)) {
		ensure(
			Array.isArray(jobs) && jobs.length > 0,
			"Select trusted workflow jobs",
		);
		for (const value of [workflow, ...jobs])
			ensure(
				typeof value === "string" &&
					value.trim() === value &&
					value.length > 0 &&
					value.length <= 100 &&
					!/[\p{Cc}\p{Zl}\p{Zp}]|\$\{\{| \/ /u.test(value),
				"Invalid workflow or job name",
			);
		for (const job of jobs) {
			const key = `${workflow} / ${job}`;
			const label = names.indexOf(job) === names.lastIndexOf(job) ? job : key;
			ensure(!labels.has(key), "Duplicate workflow job");
			labels.set(key, label);
			encoded.set(escapeLabel(label), label);
		}
	}
	const matches = (pr, number) =>
		pr?.number === number &&
		pr.headRepository?.nameWithOwner === repo &&
		pr.baseRefName === baseBranch;

	function inspect(number) {
		ensure(Number.isSafeInteger(number) && number > 0, "Invalid PR number");
		const response = JSON.parse(
			gh(
				"graphql",
				"-f",
				`owner=${owner}`,
				"-f",
				`name=${name}`,
				"-F",
				`number=${number}`,
				"-f",
				`query=${query}`,
			),
		);
		const pr = response.data?.repository?.pullRequest;
		ensure(
			!response.errors && matches(pr, number),
			"Wrong or incomplete pull request",
		);
		const commit = pr.commits.nodes[0]?.commit;
		ensure(commit?.oid === pr.headRefOid, "The submitted commit changed");
		const contexts = commit.statusCheckRollup?.contexts;
		ensure(
			!contexts ||
				(contexts.nodes.length === contexts.totalCount &&
					contexts.totalCount < 100),
			"Incomplete or oversized check rollup",
		);
		return { ...pr, checks: contexts?.nodes ?? [] };
	}

	function classify(checks, policy = {}) {
		const rows = new Map();
		const required = new Set([
			...gates,
			...(policy.required ?? []),
			...(requiredFor?.(checks) ?? []),
		]);
		for (const check of checks) {
			const run = check.checkSuite?.workflowRun;
			const actions =
				check.checkSuite?.app?.slug === "github-actions" &&
				run?.event === "pull_request";
			const workflow = actions ? run.workflow.name : null;
			const key = actions
				? `${workflow} / ${check.name}`
				: (check.context ?? check.name);
			ensure(
				typeof key === "string" && !rows.has(key),
				"Ambiguous check identity",
			);
			const validRun =
				actions && Number.isSafeInteger(run.databaseId) && run.databaseId > 0;
			const trusted =
				validRun &&
				Object.hasOwn(workflows, workflow) &&
				workflows[workflow].includes(check.name);
			ensure(
				labels.has(key)
					? trusted
					: !allowSkippedIfPresent.includes(key) || validRun,
				"Wrong producer for a required workflow",
			);
			const result = check.context
				? check.state
				: check.status === "COMPLETED"
					? check.conclusion
					: null;
			const outcome = Object.hasOwn(status, result)
				? status[result]
				: check.status === "COMPLETED"
					? "Blocked"
					: "Pending";
			let gate = "required";
			if (!check.isRequired && !required.has(key)) {
				if (
					skipped.includes(key) ||
					allowSkippedIfPresent.includes(key) ||
					policy.allowSkipped?.includes(key)
				)
					gate = "allow-skipped";
				else if (policy.optional?.includes(key)) gate = "optional";
				else if (policy.allowFailure?.includes(key)) gate = "allow-failure";
			}
			const allowed =
				gate === "optional" ||
				(gate === "allow-failure" && outcome === "Fail") ||
				(gate === "allow-skipped" && result === "SKIPPED");
			rows.set(key, {
				blocking: !allowed && outcome !== "Pass",
				gate,
				key,
				outcome,
				...(trusted && { job: labels.get(key), run: run.databaseId }),
			});
		}
		for (const key of [
			...required,
			...skipped,
			...(policy.allowFailure ?? []),
			...(policy.allowSkipped ?? []),
		]) {
			if (!rows.has(key))
				rows.set(key, {
					blocking: true,
					gate: required.has(key) ? "required" : "waiting",
					key,
					outcome: "Missing",
				});
		}
		return [...rows.values()].sort((a, b) => a.key.localeCompare(b.key));
	}

	function render(row) {
		const label = escapeLabel(row.job);
		const statusText = {
			Blocked: "requires attention",
			Fail: "failed",
			Pass: "succeeded",
			Pending: "is pending",
			Skipped: "was skipped or neutral",
		}[row.outcome];
		ensure(
			encoded.has(label) &&
				Number.isSafeInteger(row.run) &&
				row.run > 0 &&
				typeof statusText === "string",
			"Unrecognized generated row",
		);
		return (
			"| CI · " +
			label +
			" | " +
			row.outcome +
			" | GitHub Actions " +
			statusText +
			" · [Evidence](<https://github.com/" +
			repo +
			"/actions/runs/" +
			row.run +
			">) |"
		);
	}

	function refresh(body, pr, rows) {
		const marker =
			optIn +
			"\n\n" +
			start +
			"\n## Verification\n\nHead `" +
			pr.headRefOid +
			"` · base `" +
			pr.baseRefOid +
			"`\n\n| Check | Status | Result |\n| --- | --- | --- |\n";
		const crlf = body.includes("\r\n");
		ensure(
			!crlf || !body.replaceAll("\r\n", "").includes("\n"),
			"Mixed line endings in PR",
		);
		const safe = body.replaceAll("\r\n", "\n");
		const index = safe.indexOf(marker);
		ensure(
			index >= 0 &&
				(!index || safe[index - 1] === "\n") &&
				[optIn, start, end].every((m) => safe.split(m).length === 2),
			"Missing, ambiguous or stale managed verification section",
		);
		const begin = index + marker.length;
		const stop = safe.indexOf(`\n${end}`, begin);
		ensure(stop > begin, "Invalid verification table");
		const lines = safe.slice(begin, stop).split("\n");
		const local = lines.filter((line) => !line.startsWith("| CI · "));
		ensure(
			local.length &&
				local.every((line) =>
					/^\| [^|]+ \| (Pass|Fail|Pending|Skipped|Blocked|Not reported) \| [^|]+ \|$/.test(
						line,
					),
				),
			"Unrecognized verification row",
		);
		// Only replace rows previously rendered by this helper.
		for (const line of lines.slice(local.length)) {
			const fields = line.split(" | ");
			const run = Number(line.match(/\/runs\/(\d+)>\) \|$/)?.[1]);
			const job = encoded.get(fields[0].slice(7));
			ensure(
				job && line === render({ job, outcome: fields[1], run }),
				"Unrecognized generated row",
			);
		}
		const next = [...local, ...rows.filter((row) => row.job).map(render)].join(
			"\n",
		);
		const updated = safe.slice(0, begin) + next + safe.slice(stop);
		ensure(
			Buffer.byteLength(updated) <= 64000,
			"Verification table is too large",
		);
		return crlf ? updated.replaceAll("\n", "\r\n") : updated;
	}

	function claimed(number) {
		const request = (path) => JSON.parse(gh(`repos/${repo}/${path}`));
		const { id } = request(`issues/${number}`);
		ensure(Number.isSafeInteger(id), "Cannot identify pull request claim");
		const resource = `issue-${id}`;
		for (const namespace of ["heads", "notes"]) {
			const ref = `${namespace}/umpire/claims/${resource}`;
			const match = request(`git/matching-refs/${ref}`).find(
				(r) => r.ref === `refs/${ref}`,
			);
			if (!match) continue;
			const record = request(`contents/claim.json?ref=${match.object.sha}`);
			const claim = JSON.parse(
				Buffer.from(record.content, "base64").toString("utf8"),
			);
			if (claim.resource !== resource || claim.state !== "released")
				return true;
		}
		return false;
	}
	function postRun(event, read = inspect, write = update, occupied = claimed) {
		const run = event.workflow_run;
		const refs = run?.pull_requests;
		if (
			event.repository?.full_name !== repo ||
			run?.event !== "pull_request" ||
			run.head_repository?.full_name !== repo ||
			refs?.length !== 1
		)
			return "ignored";
		if (refs[0].base?.ref && refs[0].base.ref !== baseBranch) return "ignored";
		const number = refs[0].number;
		const pr = read(number);
		if (
			!matches(pr, number) ||
			pr.state !== "OPEN" ||
			pr.headRefOid !== run.head_sha ||
			!pr.body.includes(optIn)
		)
			return "ignored";
		const rows = classify(pr.checks);
		if (!rows.some((row) => row.run === run.id)) return "superseded";
		const body = refresh(pr.body, pr, rows);
		if (body === pr.body) return "unchanged";
		if (occupied(number)) return "claimed";
		const current = read(number);
		ensure(
			matches(current, number) &&
				current.state === "OPEN" &&
				current.body === pr.body &&
				current.headRefOid === pr.headRefOid &&
				current.baseRefOid === pr.baseRefOid,
			"PR changed before update",
		);
		const latest = refresh(current.body, current, classify(current.checks));
		if (latest === current.body) return "unchanged";
		write(number, latest);
		const after = read(number);
		ensure(
			matches(after, number) &&
				after.body === latest &&
				after.headRefOid === pr.headRefOid &&
				after.baseRefOid === pr.baseRefOid,
			"Check the PR after a concurrent change",
		);
		return "updated";
	}

	function update(number, body) {
		execFileSync(
			"gh",
			[
				"api",
				"--hostname",
				"github.com",
				"--method",
				"PATCH",
				`repos/${repo}/pulls/${number}`,
				"--input",
				"-",
			],
			{
				input: JSON.stringify({ body }),
				stdio: ["pipe", "ignore", "pipe"],
				timeout: 30000,
			},
		);
	}

	return { classify, gates, inspect, postRun, refresh, repo };
}

export function runWorkflow(settings) {
	try {
		const profile = settings ?? JSON.parse(process.env.UMPIRE_CHECKS_PROFILE);
		const event = JSON.parse(
			readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
		);
		ensure(
			process.env.GITHUB_EVENT_NAME === "workflow_run" &&
				process.env.GITHUB_REPOSITORY === profile.repo &&
				process.env.GITHUB_REF ===
					`refs/heads/${event.repository.default_branch}`,
			"Use the trusted default branch workflow",
		);
		console.log(createChecks(profile).postRun(event));
	} catch {
		console.error(
			"Could not confirm the PR verification update. Check the revision and managed rows.",
		);
		process.exitCode = 1;
	}
}

if (
	import.meta.url.endsWith("/pr-checks.mjs") &&
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	runWorkflow();
}
