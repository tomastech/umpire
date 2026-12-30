import { z } from "zod";
import { PublicationError, requiresPublicationReview } from "./publication.ts";
import { remoteTextFlagged } from "./tracking-review.ts";
import {
	type Item,
	itemId,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";

export const taskQuery = z
	.string()
	.trim()
	.min(1)
	.max(512)
	.regex(/^[^\p{Cc}]+$/u);

function reference(
	query: string,
): Parameters<TrackingStore["taskCandidates"]>[0] {
	if (itemId.safeParse(query).success) return { prefix: query.toLowerCase() };
	const short = /^(U|PR)-([a-f0-9]{8})$/i.exec(query);
	if (short)
		return {
			kind: short[1].toLowerCase() === "u" ? "issue" : "pull_request",
			prefix: short[2].toLowerCase(),
		};
	const github =
		/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(pull|issues)\/([1-9]\d*)\/?(?:[?#].*)?$/i.exec(
			query,
		);
	if (github)
		return {
			key: github[3],
			kind: github[2].toLowerCase() === "pull" ? "pull_request" : "issue",
			provider: "github",
			target: `github:${github[1]}`,
		};
	if (/^#[1-9]\d*$/.test(query))
		return { key: query.slice(1), provider: "github" };
	const jira =
		/^(?:https:\/\/([\w-]+\.atlassian\.net)\/browse\/)?(([A-Z][A-Z0-9_]*)-[1-9]\d*)\/?(?:[?#].*)?$/i.exec(
			query,
		);
	if (jira)
		return {
			key: jira[2],
			provider: "jira",
			target: jira[1] && `jira:${jira[1]}/${jira[3]}`,
		};
}

const ignored = new Set(
	"a an and are as at bug by can do fix for from how in is it of on or please task that the this to we with".split(
		" ",
	),
);

export function terms(text: string) {
	return new Set(
		(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
			(word) => !ignored.has(word),
		),
	);
}

function preview(text: string) {
	try {
		if (!remoteTextFlagged(text) && !requiresPublicationReview(text))
			return text.trim().slice(0, 200);
	} catch (error) {
		if (!(error instanceof PublicationError)) throw error;
	}
	return "[held for review]";
}

type Candidate = Item & { revision: number };
function hits(words: string[], text: string) {
	if (!words.length) return [];
	const tokens = terms(text);
	return words.filter((word) => tokens.has(word));
}

function summarize(item: Candidate, reason: string, words: string[]) {
	const { id, kind, revision, state, title } = item;
	const outcomes =
		item.planning?.criteria?.map((criterion) => criterion.outcome) ?? [];
	let excerpt: { source: string; text: string } | undefined;
	let best = 0;
	for (const [source, fields] of [
		["body", item.body.split("\n")],
		["criterion", outcomes],
	] as const) {
		for (const [i, line] of fields.entries()) {
			const decision =
				/\b(?:decision|decided|finding|found|cause|resolution|superseded|replaced)\b/i.test(
					line,
				);
			const score =
				hits(words, line).length + (decision ? words.length + 1 : 0);
			if (score <= best) continue;
			excerpt = { source: `${source} ${i + 1}`, text: line };
			best = score;
		}
	}
	return {
		excerpt: excerpt && { ...excerpt, text: preview(excerpt.text) },
		id,
		kind,
		reason,
		revision,
		state,
		title: preview(title),
	};
}

type Match = { item: Candidate; reason: string; score: number };
function rank(item: Candidate, words: string[]): Match | undefined {
	const heading = hits(words, item.title);
	const labels = hits(words, item.planning?.labels?.join(" ") ?? "");
	const outcomes =
		item.planning?.criteria?.map((criterion) => criterion.outcome) ?? [];
	const content = hits(words, [item.body, ...outcomes].join(" "));
	const count = new Set([...heading, ...labels, ...content]).size;
	if (count < Math.ceil((2 * words.length) / 3)) return;
	return {
		item,
		reason: heading.length
			? "title"
			: labels.length
				? "label"
				: "body or criterion",
		score: count * 10 + heading.length * 3 + labels.length,
	};
}

function discover(store: TrackingStore, query: string) {
	const ref = reference(query);
	const limit = 5;
	if (ref) {
		const direct = [];
		const links = new Set<string>();
		const reason = "provider" in ref ? `${ref.provider} binding` : "task ID";
		for (const item of store.taskCandidates(ref)) {
			let match = reason;
			if ("provider" in ref && ref.provider === "github") {
				const targets = ref.target
					? [ref.target]
					: store
							.show(item.id)
							.bindings.filter(
								({ key, target }) =>
									key === ref.key && target.startsWith("github:"),
							)
							.map(({ target }) => target);
				if (
					targets.length === 1 &&
					!store.binding(item.id, targets[0])?.snapshot.github
				)
					match = "legacy GitHub binding (check with track reconcile)";
			}
			direct.push(summarize(item, match, []));
			if (direct.length === limit) return direct;
			if (item.planning?.parent) links.add(item.planning.parent);
			for (const id of item.planning?.blockedBy ?? []) links.add(id);
		}
		if (!direct.length) return [];
		const relatedTo = direct.map((row) => row.id);
		for (const item of store.taskCandidates({ links: [...links], relatedTo })) {
			if (relatedTo.includes(item.id)) continue;
			direct.push(summarize(item, "parent or dependency", []));
			if (direct.length === limit) break;
		}
		return direct;
	}
	const words = [...terms(query)];
	if (!words.length || /^https?:\/\//i.test(query)) return [];
	const top: Match[] = [];
	const best = new Map<Item["state"], Match>();
	for (const item of store.taskCandidates()) {
		const result = rank(item, words);
		if (!result) continue;
		if (result.score > (best.get(item.state)?.score ?? 0))
			best.set(item.state, result);
		top.push(result);
		top.sort((a, b) => b.score - a.score);
		if (top.length > limit) top.pop();
	}
	for (const result of best.values()) {
		if (!top.includes(result)) top[limit - 1] = result;
	}
	return top.map(({ item, reason }) => summarize(item, reason, words));
}

export async function findTasks(root: string, value: string) {
	const query = taskQuery.parse(value);
	const store = await TrackingStore.openReadOnly(
		(await trackingSource(root)).primary,
	);
	if (!store) return [];
	try {
		return discover(store, query);
	} finally {
		store.close();
	}
}
