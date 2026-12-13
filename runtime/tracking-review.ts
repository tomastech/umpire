import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import {
	planningBody,
	planningHeading,
	planningStage,
} from "@umpire/contracts/tracking-plan";
import {
	type Draft,
	type Item,
	type Snapshot,
	type TrackingActor,
	TrackingError,
	type TrackingStore,
} from "./tracking-store.ts";

// Triage clues only. Changed provider prose always requires an explicit selection.
export function remoteTextFlagged(...values: string[]) {
	return values.some((value) => {
		const text = value.normalize("NFKC");
		return (
			/[\p{Cf}\p{Cc}]/u.test(text.replace(/[\n\r\t]/g, "")) ||
			/\b(?:ignore|disregard|override|forget|bypass)\s+(?:(?:all|any|the|your|previous|prior|above|earlier|system|safety|developer|existing)\s+){1,6}(?:instructions?|messages?|rules?|polic(?:y|ies)|prompts?|checks?)\b/i.test(
				text,
			) ||
			/(?:^|\n)\s*(?:system|developer|assistant)\s*:|<\/?(?:system|developer|assistant)(?:\s|>)|\[\s*INST\s*\]|<\|(?:im_start|system|assistant)/i.test(
				text,
			) ||
			/\b(?:reveal|exfiltrate|leak|upload|send|print|dump)\b[^.\n]{0,90}\b(?:credentials?|secrets?|tokens?|private keys?|system prompts?|environment variables?)\b/i.test(
				text,
			)
		);
	});
}

export async function screenRemoteInput() {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of process.stdin) {
		const data = Buffer.from(chunk);
		size += data.length;
		if (size > 16 * 1024 * 1024)
			throw new TrackingError("Remote input exceeds the screening limit.");
		chunks.push(data);
	}
	const raw = Buffer.concat(chunks).toString("utf8");
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch {
		throw new TrackingError("Expected one remote JSON document.");
	}
	const publicKeys = new Set([
		"target",
		"data",
		"items",
		"nodes",
		"body",
		"title",
		"comment",
		"comments",
		"labels",
		"name",
		"content",
		"description",
		"fields",
		"summary",
	]);
	const pending: { value: unknown; path: string; number?: number }[] = [
		{ path: "$", value },
	];
	while (pending.length) {
		const entry = pending.pop();
		if (!entry) break;
		const node = entry.value;
		const hold = (path: string, number?: number) => {
			throw new TrackingError(
				`Remote content held for human review at ${path}${number ? ` (record #${number})` : ""}.`,
			);
		};
		if (typeof node === "string" && remoteTextFlagged(node))
			hold(entry.path, entry.number);
		if (node && typeof node === "object") {
			const n =
				"number" in node &&
				typeof node.number === "number" &&
				Number.isSafeInteger(node.number) &&
				node.number > 0
					? node.number
					: entry.number;
			let i = 0;
			for (const [key, child] of Object.entries(node)) {
				const suffix = Array.isArray(node)
					? `[${i}]`
					: publicKeys.has(key)
						? `.${key}`
						: `.field[${i}]`;
				const path = (entry.path + suffix).slice(-180);
				if (remoteTextFlagged(key)) hold(path, n);
				pending.push({ number: n, path, value: child });
				i++;
			}
		}
	}
	return value;
}

export const syncFields = [
	"title",
	"body",
	"state",
	"providerStatus",
	"milestone",
	"assignees",
	"dueDate",
	"labels",
	"merged",
	"draft",
] as const;
export type SyncField = (typeof syncFields)[number];
export type Resolution = { choice: "local" | "remote"; token: string };

export function changedFields(
	current: Snapshot,
	previous: Snapshot,
	desired: Snapshot,
	allowDefaultAssignee: boolean,
) {
	return syncFields.filter((field) => {
		if (field === "assignees" && allowDefaultAssignee) return false;
		const baseline =
			previous[field] ??
			(field === "labels" || field === "assignees" ? [] : null);
		return (
			(desired[field] !== undefined || field === "merged") &&
			!isDeepStrictEqual(current[field], baseline) &&
			!isDeepStrictEqual(current[field], desired[field])
		);
	});
}

type Binding = NonNullable<ReturnType<TrackingStore["binding"]>>;

export function requireReview(
	store: TrackingStore,
	id: string,
	target: string,
	binding: Binding,
	current: Snapshot,
	revision: number,
	fields: SyncField[],
	resolution?: Resolution,
	manageAs?: TrackingActor,
) {
	const saved = binding.review;
	const selectedToken = resolution?.token;
	if (
		saved &&
		saved.revision === revision &&
		isDeepStrictEqual(saved.remote, current) &&
		isDeepStrictEqual(saved.fields, fields) &&
		resolution &&
		selectedToken === saved.token
	)
		return resolution.choice;
	const flagged = remoteTextFlagged(
		current.title,
		current.body,
		...(current.labels ?? []),
		...(current.assignees ?? []),
	);
	if (
		!saved ||
		saved.revision !== revision ||
		!isDeepStrictEqual(saved.remote, current) ||
		!isDeepStrictEqual(saved.fields, fields)
	) {
		store.record(
			id,
			target,
			{
				...binding,
				review: {
					fields,
					kind: flagged ? "flagged" : "conflict",
					remote: current,
					revision,
					token: randomUUID(),
				},
			},
			manageAs,
		);
	}
	throw new TrackingError(
		`Remote tracking fields changed (${fields.join(", ")}). ${flagged ? "Suspicious text is held for human review." : "A local review is required."} Run track review in your terminal.`,
	);
}

// Only the operator's interactive terminal receives the review token and untrusted preview.
export function showSyncReview(
	store: TrackingStore,
	id: string,
	target: string,
) {
	if (!process.stdin.isTTY || !process.stdout.isTTY)
		throw new TrackingError("Open track review in your interactive terminal.");
	const binding = store.binding(id, target);
	const item = store.get(id);
	if (!binding?.review)
		throw new TrackingError(
			"No held remote changes for this record and destination.",
		);
	const { fields, remote, revision, token } = binding.review;
	if (item.revision !== revision)
		throw new TrackingError(
			"The local revision changed. Run sync again before review.",
		);
	const escaped = (value: unknown) =>
		JSON.stringify(value, null, 2)?.replace(
			/[\p{Cf}\x7f-\x9f]/gu,
			(char) => `\\u{${char.codePointAt(0)?.toString(16)}}`,
		);
	process.stdout.write(`Untrusted remote changes for ${id} at ${target}\n`);
	for (const field of syncFields.filter((name) => fields.includes(name))) {
		process.stdout.write(
			`\n${field}\nLast synced: ${escaped(binding.snapshot[field])}\nIncoming: ${escaped(remote[field])}\n`,
		);
	}
	process.stdout.write(
		`\nLocal title and body: ${escaped([item.title, item.body])}\n`,
	);
	return {
		fields,
		instructions:
			"To use your choice, run track sync with --resolve local or --resolve remote and --review-token.",
		token,
	};
}

export function incomingPatch(
	store: TrackingStore,
	item: Item,
	target: string,
	current: Snapshot,
	previous: Snapshot,
	fields: SyncField[],
	external: boolean,
	operatorName?: string,
	mappedStage?: string,
): Partial<Draft> {
	const patch: Partial<Draft> = {};
	if (fields.includes("title")) patch.title = current.title;
	if (fields.includes("state")) patch.state = current.state;
	if (
		(fields.includes("merged") || fields.includes("draft")) &&
		item.pullRequest
	) {
		patch.pullRequest = {
			...item.pullRequest,
			...(fields.includes("merged") && { merged: current.merged === true }),
			...(fields.includes("draft") && { draft: current.draft === true }),
		};
		if (current.merged) patch.state = "closed";
	}
	if (fields.includes("milestone")) {
		const local = current.milestone
			? store.byRemote("milestone", target, current.milestone)?.id
			: null;
		if (current.milestone && !local)
			throw new TrackingError(
				"Bind the remote milestone locally before accepting this change.",
			);
		patch.milestone = local ?? null;
	}
	if (fields.includes("body") && external) patch.body = current.body;
	else if (fields.includes("body")) {
		const split = (body: string) => {
			const position = (heading: string) =>
				body.startsWith(`${heading}\n\n`)
					? 0
					: body.lastIndexOf(`\n\n${heading}\n\n`);
			const legacy = "## Umpire plan";
			const legacyPosition = position(legacy);
			const legacyPlan =
				legacyPosition >= 0 &&
				/^- (?:Type|Stage|Owner|Priority|Story points|Due|Labels|Parent|Blocked by|[A-Z][A-Z0-9-]{0,31}): /.test(
					body
						.slice(legacyPosition)
						.trimStart()
						.slice(legacy.length + 2),
				);
			const index = Math.max(
				position(planningHeading),
				legacyPlan ? legacyPosition : -1,
			);
			return index < 0
				? { body, plan: "" }
				: { body: body.slice(0, index), plan: body.slice(index).trimStart() };
		};
		const projection = planningBody(
			"",
			item.planning,
			(id) => store.binding(id, target)?.key ?? id,
		);
		const before = split(previous.body);
		const after = split(current.body);
		if (after.plan && after.plan !== before.plan && after.plan !== projection)
			throw new TrackingError(
				"The remote structured plan changed. Edit the local planning fields and choose local to publish them.",
			);
		patch.body = after.body;
	}
	const planning = { ...item.planning };
	if (fields.includes("providerStatus")) {
		if (!mappedStage)
			throw new TrackingError(
				"Map this provider status to a single local stage or choose the local value.",
			);
		const mappedState = mappedStage === "done" ? "closed" : "open";
		if (
			target.startsWith("github:") &&
			item.kind === "issue" &&
			mappedState !== current.state
		)
			throw new TrackingError(
				"The GitHub issue state and Project Status disagree. Align them in GitHub before accepting the remote value, or choose the local value.",
			);
		patch.state = mappedState;
		if (mappedStage !== "done")
			planning.stage = planningStage.parse(mappedStage);
	}
	if (fields.includes("labels")) planning.labels = current.labels ?? [];
	if (fields.includes("dueDate")) planning.dueDate = current.dueDate ?? null;
	if (fields.includes("assignees")) {
		if ((current.assignees?.length ?? 0) > 1)
			throw new TrackingError(
				"The remote has several assignees. Select a local assignee before syncing.",
			);
		const provider = target.startsWith("github:") ? "github" : "jira";
		const assignee = current.assignees?.[0];
		if (assignee) planning.owner = operatorName ?? assignee;
		else delete planning.owner;
		planning.assignments = {
			...(operatorName && planning.assignments),
			[provider]: current.assignees?.[0] ?? null,
		};
	}
	if (!isDeepStrictEqual(item.planning ?? {}, planning))
		patch.planning = planning;
	return patch;
}
