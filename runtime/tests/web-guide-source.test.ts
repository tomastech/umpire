import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { planGuide } from "../web-guide.ts";
import { reviewSource } from "../web-guide-source.ts";

const head = "b".repeat(40);
const base = "a".repeat(40);
const repo = "studio/design";
const page = `https://github.com/${repo}/pull/18`;
const author = { id: 5, login: "reviewer", type: "User" };
const guide = planGuide({
	base,
	criteria: [
		{
			authority: "human",
			description: "Inspect focus",
			id: "focus",
			required: true,
		},
	],
	environment: "chromium",
	fixture: "Studio",
	head,
	journeys: [],
	preview: { build: head, origin: "https://preview.example" },
	pullRequest: 18,
	repo,
	role: "Editor",
	schemaVersion: 1,
});
const approval = {
	body: "Review\n<details>The focus ring is clear.</details>",
	commit_id: head,
	html_url: `${page}#pullrequestreview-77`,
	id: 77,
	pull_request_url: `https://api.github.com/repos/${repo}/pulls/18`,
	state: "APPROVED",
	submitted_at: "2024-01-02T03:04:05Z",
	user: author,
};
const comment = {
	body: "Approve <script>ignored()</script>",
	html_url: `${page}#issuecomment-33`,
	id: 33,
	issue_url: `https://api.github.com/repos/${repo}/issues/18`,
	user: author,
};
const pr = {
	base: { repo: { full_name: repo }, sha: base },
	head: { repo: { full_name: repo }, sha: head },
	html_url: page,
	number: 18,
	state: "open",
	user: { id: 3, login: "owner", type: "User" },
};

async function fixture(t: TestContext) {
	const root = await mkdtemp(join(tmpdir(), "umpire-guide-source-"));
	const path = process.env.PATH;
	t.after(async () => {
		process.env.PATH = path;
		await rm(root, { force: true, recursive: true });
	});
	await writeFile(
		join(root, "gh"),
		`#!/bin/sh
echo "$*" >> calls
case "$*" in
  "api --hostname github.com --method GET user") exec /bin/cat viewer ;;
  "api --hostname github.com --method GET repos/studio/design/pulls/18") exec /bin/cat pull ;;
  "api --hostname github.com --method GET repos/studio/design/issues/comments/33") exec /bin/cat comment ;;
  "api --hostname github.com --method GET repos/studio/design/pulls/18/reviews/77") exec /bin/cat review ;;
  "api --hostname github.com --method GET repos/studio/design/pulls/18/reviews?per_page=100 --paginate --slurp") exec /bin/cat history ;;
  *) exit 1 ;;
esac
`,
		{ mode: 0o700 },
	);
	process.env.PATH = root;
	const put = (name: string, value: unknown) =>
		writeFile(join(root, name), JSON.stringify(value));
	await put("pull", pr);
	await put("comment", comment);
	await put("review", approval);
	await put("history", [[approval]]);
	await put("viewer", { id: 2, login: "operator", type: "User" });
	return {
		put,
		read: () => reviewSource(guide, root, approval.html_url, author.login),
		root,
	};
}

test("the verified source is the currently active, designated GitHub approval", async (t) => {
	const { root, read, put } = await fixture(t);
	assert.deepEqual(await read(), {
		author: author.login,
		body: approval.body,
		source: approval.html_url,
		verified: true,
	});
	assert.deepEqual(
		await reviewSource(guide, root, comment.html_url, author.login),
		{
			author: author.login,
			body: comment.body,
			source: comment.html_url,
			verified: false,
		},
	);
	for (const reviewer of [undefined, "other", "Reviewer"]) {
		assert.equal(
			(await reviewSource(guide, root, approval.html_url, reviewer)).verified,
			false,
		);
	}
	for (const malformed of [
		[],
		[[approval, approval]],
		[[approval], [{ id: 78 }]],
	]) {
		await put("history", malformed);
		assert.equal((await read()).verified, false);
	}
	for (const latest of [
		{ ...approval, id: 78, state: "CHANGES_REQUESTED" },
		{ ...approval, id: 78 },
		{ ...approval, state: "DISMISSED" },
		{ ...approval, body: "Edited after it was read" },
	]) {
		await put(
			"history",
			latest.id === 77 ? [[latest]] : [[approval], [latest]],
		);
		assert.equal((await read()).verified, false);
	}
	await put("history", [
		[approval],
		[{ ...approval, id: 78, state: "COMMENTED" }],
	]);
	assert.equal((await read()).verified, true);
	await put("viewer", { ...author, login: "renamed" });
	assert.equal((await read()).verified, false);
});

test("stale, automated, self-authored or inactive reviews remain feedback", async (t) => {
	const { put, read } = await fixture(t);
	for (const change of [
		{ state: "DISMISSED" },
		{ state: "COMMENTED" },
		{ state: "PENDING" },
		{ state: "CHANGES_REQUESTED" },
		{ commit_id: base },
		{ submitted_at: null },
		{ user: { ...author, type: "Bot" } },
	]) {
		await put("review", { ...approval, ...change });
		assert.equal((await read()).verified, false);
	}
	await put("review", approval);
	for (const change of [
		{ head: { ...pr.head, sha: base } },
		{ base: { ...pr.base, sha: head } },
		{ head: { ...pr.head, repo: { full_name: "fork/design" } } },
		{ state: "closed" },
		{ user: author },
	]) {
		await put("pull", { ...pr, ...change });
		assert.equal((await read()).verified, false);
	}
});

test("canonical pull links and returned GitHub identities must agree", async (t) => {
	const { put, root, read } = await fixture(t);
	for (const url of [
		"https://other.example/studio/design/pull/18#issuecomment-33",
		approval.html_url.replace("github.com", "user@github.com"),
		approval.html_url.replace("18", "19"),
		approval.html_url.replace(repo, "else/design"),
		approval.html_url.replace("#", "?x=1#"),
		approval.html_url.replace("-77", "-077"),
		page,
		`${comment.html_url}#extra`,
		`${page}#discussion_r77`,
	]) {
		await assert.rejects(
			reviewSource(guide, root, url, author.login),
			/exact GitHub/,
		);
	}
	await assert.rejects(
		reviewSource(
			{ ...guide, pullRequest: undefined },
			root,
			approval.html_url,
			author.login,
		),
		/exact GitHub/,
	);
	await assert.rejects(readFile(join(root, "calls")), { code: "ENOENT" });
	await put("comment", {
		...comment,
		issue_url: comment.issue_url.replace("18", "20"),
	});
	await assert.rejects(
		reviewSource(guide, root, comment.html_url, author.login),
		/different source/,
	);
	for (const change of [
		{ id: 78 },
		{ html_url: comment.html_url },
		{ pull_request_url: "https://api.github.com/repos/other/design/pulls/18" },
	]) {
		await put("review", { ...approval, ...change });
		await assert.rejects(read(), /different source/);
	}
	await put("review", approval);
	await put("pull", {
		...pr,
		base: { ...pr.base, repo: { full_name: "other/design" } },
	});
	await assert.rejects(read(), /different source/);
});
