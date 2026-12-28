import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const repo = "tomastech/umpire";
export const optIn = "<!-- umpire:actions:v1 -->";
const start = "<!-- umpire:verification:start -->";
const end = "<!-- umpire:verification:end -->";
const query = `query($number:Int!) {
  repository(owner:"tomastech",name:"umpire") {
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

export function gh(...args) {
	return execFileSync("gh", ["api", "--hostname", "github.com", ...args], {
		encoding: "utf8",
		maxBuffer: 4 * 1024 * 1024,
		stdio: ["pipe", "pipe", "pipe"],
		timeout: 30000,
	}).trim();
}

export function inspect(number) {
	ensure(Number.isSafeInteger(number) && number > 0, "Invalid PR number");
	const response = JSON.parse(
		gh("graphql", "-F", `number=${number}`, "-f", `query=${query}`),
	);
	const pr = response.data?.repository?.pullRequest;
	ensure(
		!response.errors &&
			pr?.number === number &&
			pr.headRepository?.nameWithOwner === repo &&
			pr.baseRefName === "main",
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

// Only these jobs can contribute generated Markdown. Never copy a job name,
// URL or message supplied by a PR into a privileged workflow's update.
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
	Verify: ["plan", "suite", "browser", "formal", "verify"],
};
export const gates = [
	"Verify / plan",
	"Verify / verify",
	...jobs["Dependency audits"].map((x) => `Dependency audits / ${x}`),
];
const skipped = [
	"Verify / suite",
	"Verify / browser",
	"Verify / formal",
	"Onboarding / first-action",
];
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

export function classify(checks, policy = {}) {
	const rows = new Map();
	const required = new Set([...gates, ...(policy.required ?? [])]);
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
		const trusted =
			actions &&
			Object.hasOwn(jobs, workflow) &&
			jobs[workflow].includes(check.name) &&
			Number.isSafeInteger(run.databaseId) &&
			run.databaseId > 0;
		ensure(
			!Object.entries(jobs).some(([flow, jobs]) =>
				jobs.some((job) => key === `${flow} / ${job}`),
			) || trusted,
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
		const gate =
			check.isRequired || required.has(key)
				? "required"
				: policy.optional?.includes(key)
					? "optional"
					: policy.allowFailure?.includes(key)
						? "allow-failure"
						: skipped.includes(key) || policy.allowSkipped?.includes(key)
							? "allow-skipped"
							: "required";
		const allowed =
			gate === "optional" ||
			(gate === "allow-failure" && outcome === "Fail") ||
			(gate === "allow-skipped" && result === "SKIPPED");
		rows.set(key, {
			blocking: !allowed && outcome !== "Pass",
			gate,
			key,
			outcome,
			...(trusted && { job: check.name, run: run.databaseId }),
		});
	}
	for (const key of [
		...required,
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
	const label = row.job.replaceAll("(", "&#40;").replaceAll(")", "&#41;");
	const statusText = {
		Blocked: "requires attention",
		Fail: "failed",
		Pass: "succeeded",
		Pending: "is pending",
		Skipped: "was skipped or neutral",
	}[row.outcome];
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

export function refresh(body, pr, rows) {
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
		const job = fields[0]
			.slice(7)
			.replaceAll("&#40;", "(")
			.replaceAll("&#41;", ")");
		ensure(
			Object.values(jobs).flat().includes(job) &&
				Number.isSafeInteger(run) &&
				line === render({ job, outcome: fields[1], run }),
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
		if (claim.resource !== resource || claim.state !== "released") return true;
	}
	return false;
}
export function postRun(
	event,
	read = inspect,
	write = update,
	occupied = claimed,
) {
	const run = event.workflow_run;
	const refs = run?.pull_requests;
	if (
		event.repository?.full_name !== repo ||
		run?.event !== "pull_request" ||
		run.head_repository?.full_name !== repo ||
		refs?.length !== 1
	)
		return "ignored";
	const number = refs[0].number;
	const pr = read(number);
	if (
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

if (
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href
) {
	try {
		console.log(
			postRun(JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"))),
		);
	} catch {
		console.error(
			"Could not confirm the PR verification update. Check the revision and managed rows.",
		);
		process.exitCode = 1;
	}
}
