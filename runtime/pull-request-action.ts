import { sha } from "@umpire/contracts/contracts";
import { z } from "zod";
import { runProcess } from "./process.ts";
import { remoteTextFlagged } from "./tracking-review.ts";

const query = `query($owner:String!,$name:String!,$number:Int!){
  repository(owner:$owner,name:$name){pullRequest(number:$number){
    number state isDraft headRefOid baseRefOid mergeStateStatus reviewDecision author{login}
    files(first:3){nodes{path}}
    commits(last:1){nodes{commit{oid statusCheckRollup{state}}}}
    potentialMergeCommit{statusCheckRollup{state}}
    reviewRequests(first:16){nodes{requestedReviewer{... on Team{combinedSlug} ... on User{login name}}}}
    suggestedReviewers{reviewer{login name}}
  }}}`;
const reviewer = z.object({
	combinedSlug: z.string().optional(),
	login: z.string().optional(),
	name: z.string().nullish(),
});
const snapshot = z.object({
	author: z.object({ login: z.string() }).nullable(),
	baseRefOid: sha,
	commits: z.object({
		nodes: z
			.array(
				z.object({
					commit: z.object({
						oid: sha,
						statusCheckRollup: z.object({ state: z.string() }).nullable(),
					}),
				}),
			)
			.length(1),
	}),
	files: z
		.object({ nodes: z.array(z.object({ path: z.string().max(4096) })) })
		.nullable(),
	headRefOid: sha,
	isDraft: z.boolean(),
	mergeStateStatus: z.string(),
	number: z.number().int(),
	potentialMergeCommit: z
		.object({ statusCheckRollup: z.object({ state: z.string() }).nullable() })
		.nullish(),
	reviewDecision: z.string().nullable(),
	reviewRequests: z.object({
		nodes: z.array(z.object({ requestedReviewer: reviewer.nullable() })),
	}),
	state: z.enum(["OPEN", "CLOSED", "MERGED"]),
	suggestedReviewers: z.array(z.object({ reviewer })),
});
type Contact = z.infer<typeof reviewer>;
export type PullRequestAction = { label: string; contacts?: string[] };
const approval = "Request the required human approval.";
const refresh = "Refresh GitHub to verify merge requirements.";
function contactText(person: Contact, author?: string) {
	const handle = person.combinedSlug || person.login;
	if (
		!handle ||
		!/^[a-z0-9][a-z0-9-]{0,99}(?:\/[a-z0-9][a-z0-9-]{0,99})?$/i.test(handle) ||
		handle.toLowerCase() === author?.toLowerCase()
	)
		return [];
	const name =
		person.name &&
		/^[\p{L}\p{M} .'-]{1,80}$/u.test(person.name) &&
		!remoteTextFlagged(person.name)
			? ` · ${person.name}`
			: "";
	return [`@${handle}${name}`];
}
export function nextPullRequestAction(
	pr: z.infer<typeof snapshot>,
): PullRequestAction | undefined {
	if (pr.state !== "OPEN") return;
	const head = pr.commits.nodes[0]?.commit;
	if (
		head?.oid !== pr.headRefOid ||
		pr.baseRefOid.length !== pr.headRefOid.length
	)
		return { label: refresh };
	const checks =
		pr.potentialMergeCommit?.statusCheckRollup?.state ??
		head.statusCheckRollup?.state;
	if (checks === "FAILURE" || checks === "ERROR")
		return {
			label:
				"Inspect failed checks, fix the change and push the verified head.",
		};
	if (pr.mergeStateStatus === "DIRTY")
		return { label: "Resolve merge conflicts and rerun verification." };
	if (pr.mergeStateStatus === "BEHIND")
		return { label: "Update the branch and rerun verification." };
	if (pr.reviewDecision === "CHANGES_REQUESTED")
		return {
			label: "Address the requested changes and request another review.",
		};
	if (pr.isDraft)
		return {
			label: "Finish verification and mark the pull request ready for review.",
		};
	if (pr.reviewDecision === "REVIEW_REQUIRED") {
		const requested = pr.reviewRequests.nodes.flatMap(
			({ requestedReviewer }) =>
				requestedReviewer
					? contactText(requestedReviewer, pr.author?.login)
					: [],
		);
		const contacts = requested.length
			? requested
			: pr.suggestedReviewers.flatMap(({ reviewer }) =>
					contactText(reviewer, pr.author?.login).map(
						(text) => `Suggested ${text}`,
					),
				);
		return {
			label: approval,
			...(contacts.length && { contacts: [...new Set(contacts)].slice(0, 16) }),
		};
	}
	if (checks && checks !== "SUCCESS")
		return { label: "Wait for checks to finish and refresh the pull request." };
	if (
		pr.mergeStateStatus === "CLEAN" &&
		(pr.reviewDecision === null || pr.reviewDecision === "APPROVED")
	)
		return {
			label:
				"Check the accepted head and repository merge policy before merging.",
		};
	return {
		label:
			"Inspect outstanding GitHub branch rules and merge queue requirements.",
	};
}
export async function pullRequestAction(
	cwd: string,
	repository: string,
	number: number,
	expectedHead?: string,
): Promise<PullRequestAction | undefined> {
	const options = { cwd, maxBytes: 128_000, timeoutMs: 6000 };
	try {
		const [owner, name] = repository.split("/");
		const raw = await runProcess(
			"gh",
			[
				"api",
				"--hostname",
				"github.com",
				"graphql",
				"-f",
				`query=${query}`,
				"-f",
				`owner=${owner}`,
				"-f",
				`name=${name}`,
				"-F",
				`number=${number}`,
			],
			options,
		);
		const pr = snapshot.parse(JSON.parse(raw).data.repository.pullRequest);
		if (
			pr.number !== number ||
			(expectedHead && pr.headRefOid !== expectedHead)
		)
			return { label: refresh };
		const action = nextPullRequestAction(pr);
		if (action?.label === approval && !action.contacts && pr.files) {
			const history = await Promise.all(
				pr.files.nodes.map(async (file) => {
					const params = new URLSearchParams({
						path: file.path,
						per_page: "5",
						sha: pr.baseRefOid,
					});
					const raw = await runProcess(
						"gh",
						[
							"api",
							"--hostname",
							"github.com",
							`repos/${repository}/commits?${params}`,
							"--jq",
							'[.[] | select(.author.type=="User") | {login:.author.login,name:.commit.author.name}]',
						],
						options,
					).catch(() => "[]");
					return z
						.array(reviewer)
						.parse(JSON.parse(raw))
						.flatMap((person) => contactText(person, pr.author?.login))
						.slice(0, 1);
				}),
			);
			const contacts = [...new Set(history.flat())].map(
				(text) => `Path contributor ${text}`,
			);
			if (contacts.length) action.contacts = contacts;
		}
		if (action?.contacts) {
			action.contacts = await Promise.all(
				action.contacts.map(async (contact, index) => {
					const login = contact.match(
						/^(?:Suggested |Path contributor )?@([a-z0-9-]+)(?: · |$)/i,
					)?.[1];
					if (index >= 3 || !login) return contact;
					// Email on GraphQL User requires an extra scope. REST exposes public profile email.
					const email = await runProcess(
						"gh",
						[
							"api",
							"--hostname",
							"github.com",
							`users/${login}`,
							"--jq",
							".email // empty",
						],
						options,
					).catch(() => "");
					return /^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(email) &&
						email.length <= 120
						? `${contact} · ${email}`
						: contact;
				}),
			);
		}
		return action;
	} catch {
		return { label: refresh };
	}
}
