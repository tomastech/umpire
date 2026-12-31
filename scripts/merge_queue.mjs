#!/usr/bin/env bun
import { isDeepStrictEqual } from "node:util";
import {
	decode,
	ensure,
	flags,
	helpRequested,
	matches,
	object,
	parseFacts,
	REPO,
	readInput,
	SHA,
	targetBranch,
} from "./delivery_proof.mjs";
import { stringifyJSON } from "./json.mjs";
import { instant as parseInstant } from "./snapshot-common.mjs";

const query = `query($owner:String!,$name:String!,$number:Int!,$ref:String!){
 repository(owner:$owner,name:$name){nameWithOwner ref(qualifiedName:$ref){target{oid}}
 pullRequest(number:$number){number url headRefOid baseRefName state mergeCommit{oid}
 mergeQueueEntry{id enqueuedAt enqueuer{login} mergeQueue{id} headCommit{oid} baseCommit{oid}}
 timelineItems(last:100,itemTypes:[ADDED_TO_MERGE_QUEUE_EVENT,REMOVED_FROM_MERGE_QUEUE_EVENT,MERGED_EVENT]){
 pageInfo{hasPreviousPage} nodes{__typename
 ... on AddedToMergeQueueEvent{id createdAt enqueuer{login} mergeQueue{id}}
 ... on RemovedFromMergeQueueEvent{id createdAt reason beforeCommit{oid} mergeQueue{id}}
 ... on MergedEvent{mergeRefName commit{oid}}}}}}}`;

export class Github {
	constructor(repo) {
		this.repo = repo;
		this.deadline = performance.now() + 110000;
	}
	async raw(args) {
		const { runGh } = await import("./gh_snapshot.mjs");
		const remaining = (this.deadline - performance.now()) / 1000;
		ensure(remaining > 0, "observation_timed_out");
		const [raw] = await runGh(
			["api", "--hostname", "github.com", ...args],
			Math.min(25, remaining),
			3 * 1024 * 1024,
		);
		return decode(raw);
	}
	async landing(target, base, terminal) {
		const endpoint = `/repos/${this.repo}/activity`;
		const ref = `refs/heads/${target}`;
		let route = `${endpoint}?${new URLSearchParams({ activity_type: "merge_queue_merge", direction: "desc", per_page: "100", ref, time_period: "year" })}`;
		for (let i = 0; i < 12; i++) {
			const raw = (
				await this.raw(["--method", "GET", "--include", route])
			).replaceAll("\r\n", "\n");
			const split = raw.indexOf("\n\n");
			ensure(split !== -1, "unavailable_activity_headers");
			const page = parseFacts(raw.slice(split + 2));
			ensure(Array.isArray(page), "invalid_activity_response");
			const matches = page.filter(
				(a) =>
					a.activity_type === "merge_queue_merge" &&
					a.ref === ref &&
					a.before === base &&
					a.after === terminal &&
					positive(a.id),
			);
			if (matches.length === 1) return matches[0].id;
			if (matches.length) break;
			const next = /<([^>]+)>; rel="next"/.exec(raw.slice(0, split));
			if (!next) break;
			const url = new URL(next[1]);
			ensure(
				url.origin === "https://api.github.com" &&
					!url.username &&
					!url.password &&
					url.pathname.toLowerCase() === endpoint.toLowerCase() &&
					next[1].startsWith("https://api.github.com/"),
				"invalid_activity_page",
			);
			route = url.pathname + url.search;
		}
		return null;
	}
	async member(number, target) {
		const [owner, name] = this.repo.split("/");
		const result = parseFacts(
			await this.raw([
				"graphql",
				"-f",
				`query=${query}`,
				"-f",
				`owner=${owner}`,
				"-f",
				`name=${name}`,
				"-F",
				`number=${number}`,
				"-f",
				`ref=refs/heads/${target}`,
			]),
		);
		ensure(
			result.errors == null ||
				(Array.isArray(result.errors) && !result.errors.length),
			"incomplete_queue_query",
		);
		return result.data.repository;
	}
	async get(path, jq) {
		return parseFacts(
			await this.raw([
				"--method",
				"GET",
				`repos/${this.repo}/${path}`,
				...(jq ? ["--jq", jq] : []),
			]),
		);
	}
}

const positive = (value) => Number.isSafeInteger(value) && value > 0;
const distinct = (values) => new Set(values).size === values.length;

const instant = (value) => parseInstant(value, "missing_provider_timezone");

function validatePlan(plan) {
	const { repo, base, primary, enqueuer, workflows, members } = plan;
	ensure(
		matches(REPO, repo) &&
			matches(SHA, base) &&
			positive(primary) &&
			matches(/^[A-Za-z0-9-]{1,39}(?:\[bot\])?$/, enqueuer) &&
			Array.isArray(workflows) &&
			workflows.length > 0 &&
			workflows.length <= 20 &&
			workflows.every(positive) &&
			distinct(workflows),
		"invalid_queue_policy",
	);
	ensure(
		Array.isArray(members) &&
			members.length > 0 &&
			members.length <= 32 &&
			members.every(
				(m) =>
					object(m) &&
					Object.keys(m).length === 3 &&
					positive(m.number) &&
					matches(SHA, m.head) &&
					matches(SHA, m.groupHead),
			) &&
			members.some((m) => m.number === primary) &&
			distinct(members.map((m) => m.number)) &&
			distinct(members.map((m) => m.groupHead)),
		"invalid_members",
	);
}

function membership(pr, stage) {
	const pairs = [];
	let added, landedRef;
	for (const event of pr.timelineItems.nodes) {
		switch (event.__typename) {
			case "AddedToMergeQueueEvent":
				added = event;
				break;
			case "RemovedFromMergeQueueEvent":
				if (event.beforeCommit?.oid === stage) pairs.push([added, event]);
				added = undefined;
				break;
			case "MergedEvent":
				if (event.commit?.oid === stage) landedRef = event.mergeRefName;
				break;
		}
	}
	return { landedRef, pairs };
}

export async function observe(plan, api) {
	const { repo, base, primary, enqueuer, workflows, members } = plan;
	const target = targetBranch(plan.targetBranch);
	validatePlan(plan);
	const terminal = members.at(-1).groupHead;
	const report = {
		base,
		checks: [],
		groupHead: terminal,
		members: [],
		readOnly: true,
		repo,
		state: "pending",
		targetBranch: target,
	};
	const pending = (reason) => ({ ...report, reason });
	let previous = base,
		queue,
		firstTip;
	const starts = [],
		removals = [];
	for (const member of members) {
		const { number, head, groupHead: stage } = member;
		const row = await api.member(number, target);
		const pr = row.pullRequest;
		const tip = row.ref.target.oid;
		firstTip ??= tip;
		const url = `https://github.com/${repo}/pull/${number}`;
		if (
			row.nameWithOwner !== repo ||
			!matches(SHA, tip) ||
			firstTip !== tip ||
			pr.number !== number ||
			pr.url !== url ||
			pr.headRefOid !== head ||
			pr.baseRefName !== target
		)
			return pending("member_or_target_changed");
		const commit = await api.get(`git/commits/${stage}`);
		const parents = commit.parents.map((parent) => parent.sha);
		if (
			commit.sha !== stage ||
			parents[0] !== previous ||
			!(parents.length === 1 || (parents.length === 2 && parents[1] === head))
		)
			return pending("group_chain_changed");
		let enqueue = pr.mergeQueueEntry;
		let queueId, state;
		if (enqueue && pr.state === "OPEN") {
			if (
				enqueue.headCommit.oid !== stage ||
				enqueue.baseCommit.oid !== previous ||
				tip !== base
			)
				return pending("replacement_group_required");
			queueId = enqueue.mergeQueue.id;
			state = "queued";
			starts.push(instant(enqueue.enqueuedAt));
		} else {
			if (pr.timelineItems.pageInfo.hasPreviousPage !== false)
				return pending("incomplete_timeline");
			const { pairs, landedRef } = membership(pr, stage);
			if (pairs.length !== 1 || !pairs[0][0])
				return pending("membership_unobserved");
			const [added, removed] = pairs[0];
			enqueue = added;
			queueId = removed.mergeQueue.id;
			if (removed.reason !== "merged")
				return {
					...report,
					member: number,
					reason: "group_removed",
					removal: removed.reason,
					state: removed.reason === "failed_checks" ? "failed" : "pending",
				};
			if (
				pr.state !== "MERGED" ||
				pr.mergeCommit?.oid !== stage ||
				landedRef !== target ||
				enqueue.mergeQueue.id !== queueId
			)
				return pending("landed_membership_unverified");
			starts.push(instant(enqueue.createdAt));
			removals.push(instant(removed.createdAt));
			state = "landed";
		}
		const actor = enqueue.enqueuer?.login;
		if (
			!actor ||
			!queueId ||
			!enqueue.id ||
			(queue && queue !== queueId) ||
			(number === primary && actor.toLowerCase() !== enqueuer.toLowerCase())
		)
			return pending("queue_or_enqueuer_changed");
		queue = queueId;
		previous = stage;
		report.members.push({
			...member,
			enqueueId: enqueue.id,
			enqueuer: actor,
			state,
			url,
		});
	}
	const chronological = (a, b) => Number(a - b);
	const latestStart = starts.sort(chronological).at(-1);
	const firstRemoval = removals.sort(chronological).at(0) ?? null;
	if (firstRemoval !== null && latestStart > firstRemoval)
		return pending("members_landed_in_different_batches");
	const observations = new Map();
	for (const workflow of workflows) {
		const path = `actions/workflows/${workflow}/runs?event=merge_group&head_sha=${terminal}&per_page=2`;
		const data = await api.get(path);
		if (data.total_count !== 1 || data.workflow_runs.length !== 1)
			return pending("missing_or_ambiguous_group_run");
		const [run] = data.workflow_runs;
		if (
			run.event !== "merge_group" ||
			run.head_sha !== terminal ||
			run.workflow_id !== workflow ||
			run.repository.full_name !== repo ||
			run.head_repository.full_name !== repo ||
			!positive(run.id) ||
			!positive(run.run_attempt) ||
			!run.head_branch.startsWith(`gh-readonly-queue/${target}/`)
		)
			return pending("wrong_group_check");
		report.checks.push({
			attempt: run.run_attempt,
			conclusion: run.conclusion,
			run: run.id,
			url: `https://github.com/${repo}/actions/runs/${run.id}`,
			workflow,
		});
		if (run.status !== "completed") return pending("checks_in_progress");
		if (run.conclusion !== "success")
			return { ...report, reason: "group_check_failed", state: "failed" };
		const started = instant(run.created_at),
			completed = instant(run.updated_at);
		if (
			latestStart > started ||
			started > completed ||
			(firstRemoval !== null && completed > firstRemoval)
		)
			return pending("checks_outside_shared_queue_window");
		observations.set(path, data);
	}
	for (const [path, initial] of observations) {
		if (!isDeepStrictEqual(await api.get(path), initial))
			return pending("group_checks_changed");
	}
	if (report.members.every((m) => m.state === "landed")) {
		const activityId = await api.landing(target, base, terminal);
		if (!positive(activityId))
			return pending("atomic_queue_landing_unobserved");
		const compare = await api.get(
			`compare/${terminal}...${firstTip}?per_page=1`,
			"{status,base:.merge_base_commit.sha}",
		);
		if (
			compare.base === terminal &&
			["ahead", "identical"].includes(compare.status)
		)
			return {
				...report,
				activityId,
				fetchedTarget: firstTip,
				queueId: queue,
				state: "landed",
			};
		return pending("landing_outside_selected_target");
	}
	if (report.members.every((m) => m.state === "queued")) {
		for (const m of report.members) {
			const row = await api.member(m.number, target);
			const pr = row.pullRequest;
			const live = pr.mergeQueueEntry;
			if (
				row.nameWithOwner !== repo ||
				pr.number !== m.number ||
				pr.url !== m.url ||
				pr.state !== "OPEN" ||
				pr.baseRefName !== target ||
				live?.mergeQueue?.id !== queue ||
				live?.enqueuer?.login !== m.enqueuer ||
				row.ref.target.oid !== firstTip ||
				pr.headRefOid !== m.head ||
				live?.id !== m.enqueueId ||
				live?.headCommit?.oid !== m.groupHead
			)
				return pending("replacement_group_required");
		}
		return { ...report, queueId: queue, state: "tested" };
	}
	return pending("partial_landing");
}

if (import.meta.main && helpRequested(process.argv.slice(2))) {
	console.log(
		"Observe GitHub merge groups using read-only queries.\nUsage: bun merge_queue.mjs --plan FILE",
	);
} else if (import.meta.main) {
	try {
		const { plan: path } = flags(process.argv.slice(2), ["plan"]);
		const [plan] = readInput(path);
		ensure(matches(REPO, plan.repo), "invalid_repository");
		console.log(stringifyJSON(await observe(plan, new Github(plan.repo))));
	} catch {
		console.log(
			stringifyJSON({
				readOnly: true,
				reason: "invalid_plan_or_unavailable_provider",
				state: "pending",
			}),
		);
	}
}
