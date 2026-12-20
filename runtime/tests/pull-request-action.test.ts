import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPullRequestAction } from "../pull-request-action.ts";

test("PR cards show the next gate for the observed head and distinguish owners from suggestions", () => {
	const head = "a".repeat(40);
	const commits = (state: string, oid = head) => ({
		nodes: [{ commit: { oid, statusCheckRollup: { state } } }],
	});
	const pr = {
		author: { login: "writer" },
		baseRefOid: "b".repeat(40),
		commits: commits("SUCCESS"),
		files: { nodes: [] },
		headRefOid: head,
		isDraft: false,
		mergeStateStatus: "BLOCKED",
		number: 1,
		reviewDecision: "REVIEW_REQUIRED",
		reviewRequests: {
			nodes: [
				{ requestedReviewer: { login: "maintainer", name: "Ada" } },
				{ requestedReviewer: { combinedSlug: "org/owners" } },
				{ requestedReviewer: { login: "bad value" } },
			],
		},
		state: "OPEN" as const,
		suggestedReviewers: [
			{ reviewer: { login: "writer" } },
			{ reviewer: { login: "developer" } },
		],
	};
	const label = (change: Partial<typeof pr>) =>
		nextPullRequestAction({ ...pr, ...change })?.label || "";
	assert.deepEqual(nextPullRequestAction(pr)?.contacts, [
		"@maintainer · Ada",
		"@org/owners",
	]);
	assert.deepEqual(
		nextPullRequestAction({ ...pr, reviewRequests: { nodes: [] } })?.contacts,
		["Suggested @developer"],
	);
	assert.match(label({ commits: commits("FAILURE") }), /fix the change/);
	assert.match(label({ baseRefOid: "b".repeat(64) }), /Refresh GitHub/);
	assert.match(
		nextPullRequestAction({
			...pr,
			potentialMergeCommit: { statusCheckRollup: { state: "FAILURE" } },
		})?.label ?? "",
		/fix the change/,
	);
	assert.deepEqual(
		nextPullRequestAction({
			...pr,
			commits: commits("FAILURE"),
			potentialMergeCommit: { statusCheckRollup: { state: "SUCCESS" } },
		})?.contacts,
		["@maintainer · Ada", "@org/owners"],
	);
	assert.match(
		label({ commits: commits("SUCCESS", "b".repeat(40)) }),
		/Refresh GitHub/,
	);
	assert.match(
		label({ commits: commits("PENDING"), reviewDecision: "APPROVED" }),
		/Wait/,
	);
	assert.match(
		label({ reviewDecision: "CHANGES_REQUESTED" }),
		/requested changes/,
	);
	assert.match(
		label({ mergeStateStatus: "CLEAN", reviewDecision: "APPROVED" }),
		/repository merge policy/,
	);
	assert.match(
		label({ mergeStateStatus: "UNKNOWN", reviewDecision: "APPROVED" }),
		/outstanding/,
	);
	assert.equal(nextPullRequestAction({ ...pr, state: "MERGED" }), undefined);
});
