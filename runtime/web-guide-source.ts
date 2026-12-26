import { isDeepStrictEqual } from "node:util";
import { publicURL, sha } from "@umpire/contracts/contracts";
import type { WebGuide } from "@umpire/contracts/web-guide";
import { z } from "zod";
import { githubApi } from "./tracking-github.ts";
import { TrackingError } from "./tracking-store.ts";

const id = z.number().int().positive();
const account = z.object({
	id,
	login: z.string().min(1).max(100),
	type: z.string(),
});
const branch = z.object({
	repo: z.object({ full_name: z.string() }).nullable(),
	sha,
});
const pull = z.object({
	base: branch,
	head: branch,
	html_url: z.string(),
	number: id,
	state: z.enum(["open", "closed"]),
	user: account,
});
const message = z.object({
	body: z.string().max(65536),
	html_url: z.string(),
	id,
	user: account,
});
const review = message.extend({
	commit_id: sha,
	pull_request_url: z.string(),
	state: z.string(),
	submitted_at: z.iso.datetime().nullish(),
});

function sameUser(a: z.infer<typeof account>, b: z.infer<typeof account>) {
	return a.id === b.id || a.login.toLowerCase() === b.login.toLowerCase();
}

async function activeApproval(
	root: string,
	endpoint: string,
	approval: z.infer<typeof review>,
) {
	const viewer = account.parse(await githubApi(root, "GET", "user"));
	if (sameUser(viewer, approval.user)) return false;
	const pages = await githubApi(
		root,
		"GET",
		`${endpoint}/reviews?per_page=100`,
		undefined,
		true,
	);
	const history = z.array(z.array(review)).parse(pages).flat();
	const decisions = history.filter(
		(r) =>
			sameUser(r.user, approval.user) &&
			r.state !== "COMMENTED" &&
			r.state !== "PENDING",
	);
	return (
		history.filter((r) => r.id === approval.id).length === 1 &&
		isDeepStrictEqual(decisions.at(-1), approval)
	);
}

export async function reviewSource(
	guide: WebGuide,
	root: string,
	url: string,
	reviewer?: string,
) {
	const page = `https://github.com/${guide.repo}/pull/${guide.pullRequest}`;
	const anchor = /^#(issuecomment|pullrequestreview)-([1-9]\d*)$/.exec(
		url.slice(page.length),
	);
	if (
		!guide.pullRequest ||
		!anchor ||
		!url.startsWith(page) ||
		!publicURL.safeParse(url).success ||
		new URL(url).href !== url ||
		!Number.isSafeInteger(Number(anchor[2]))
	)
		throw new TrackingError(
			"Use the exact GitHub comment or review link for this guide’s pull request.",
		);
	const repo = `repos/${guide.repo}`;
	const endpoint = `${repo}/pulls/${guide.pullRequest}`;
	const comment = anchor[1] === "issuecomment";
	const source = comment
		? `${repo}/issues/comments/${anchor[2]}`
		: `${endpoint}/reviews/${anchor[2]}`;
	const raw = await githubApi(root, "GET", source);
	const item = comment
		? message.extend({ issue_url: z.string() }).parse(raw)
		: review.parse(raw);
	const related =
		"issue_url" in item
			? item.issue_url ===
				`https://api.github.com/${repo}/issues/${guide.pullRequest}`
			: item.pull_request_url === `https://api.github.com/${endpoint}`;
	const pr = pull.parse(await githubApi(root, "GET", endpoint));
	if (
		!related ||
		item.id !== Number(anchor[2]) ||
		item.html_url !== url ||
		pr.number !== guide.pullRequest ||
		pr.html_url !== page ||
		pr.base.repo?.full_name !== guide.repo
	)
		throw new TrackingError(
			"GitHub returned a different source or pull request.",
		);
	const verified =
		"state" in item &&
		item.state === "APPROVED" &&
		!!item.submitted_at &&
		Date.parse(item.submitted_at) <= Date.now() &&
		item.commit_id === guide.revision.head &&
		pr.state === "open" &&
		pr.head.repo?.full_name === guide.repo &&
		pr.base.sha === guide.revision.base &&
		pr.head.sha === guide.revision.head &&
		item.user.type === "User" &&
		item.user.login === reviewer &&
		/^[A-Za-z0-9-]{1,39}$/.test(reviewer) &&
		!sameUser(item.user, pr.user) &&
		(await activeApproval(root, endpoint, item).catch(() => false));
	return { author: item.user.login, body: item.body, source: url, verified };
}
