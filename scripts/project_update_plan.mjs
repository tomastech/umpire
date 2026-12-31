#!/usr/bin/env bun
import { createHash } from "node:crypto";
import { stringifyJSON } from "./json.mjs";
import {
	count,
	ensure,
	flags,
	instant,
	integerFields,
	json,
	keys,
	readInput,
	record,
	SnapshotError,
} from "./snapshot-common.mjs";

const CONTENT_URL =
	/^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100})\/(issues|pull)\/([1-9][0-9]*)$/;
const WARNING =
	"Offline plan from a potentially stale, non-atomic snapshot; no command was executed. Refresh ownership, acceptance and live bindings before authorized writes; read back each result. An explicit Done option does not establish completion or acceptance.";
const SINGLE = "ProjectV2SingleSelectField";
const VALUE = "ProjectV2ItemFieldSingleSelectValue";
const PROVENANCE = [
	"schemaVersion",
	"kind",
	"readOnly",
	"complete",
	"identity",
	"observedAt",
	"pages",
	"bytes",
	"notice",
];
const HEADER = {
	executed: false,
	kind: "project-update-plan",
	schemaVersion: 1,
};

function check(condition, code = "invalid_snapshot") {
	ensure(condition, code);
}
function text(v) {
	return (
		typeof v === "string" &&
		v.length > 0 &&
		v.length <= 1024 &&
		Array.from(v).length <= 512 &&
		v.trim() === v &&
		!Array.from(v).some((c) => c.charCodeAt(0) < 32)
	);
}
const opaque = (v) => text(v) && !v.startsWith("-");
function nodes(conn) {
	check(
		Array.isArray(conn?.nodes) &&
			count(conn.totalCount) &&
			conn.nodes.length <= 100,
	);
	check(conn.totalCount === conn.nodes.length, "nested_truncation");
	check(conn.nodes.every(record));
	return conn.nodes;
}

function validateContent(content) {
	if (content == null) return;
	check(opaque(content.id) && text(content.title));
	const kind = content.__typename;
	check(["Issue", "PullRequest", "DraftIssue"].includes(kind));
	if (kind === "DraftIssue") return;
	const url = text(content.url) && CONTENT_URL.exec(content.url);
	check(
		url &&
			content.repository?.nameWithOwner === url[1] &&
			![".", ".."].includes(url[1].split("/")[1]) &&
			count(content.number) &&
			String(content.number) === url[3],
	);
	check(
		url[2] === (kind === "Issue" ? "issues" : "pull"),
		"wrong_content_type",
	);
	if (kind === "Issue") {
		check(["OPEN", "CLOSED"].includes(content.state));
		check(nodes(content.labels).every((v) => text(v.name)));
		check(nodes(content.assignees).every((v) => text(v.login)));
	} else
		check(
			["OPEN", "CLOSED", "MERGED"].includes(content.state) &&
				typeof content.isDraft === "boolean",
		);
}

function validateSnapshot(s, projectId) {
	check(
		keys(s, [...PROVENANCE, "fields", "items", "limitations"]) &&
			s.schemaVersion === 1 &&
			s.kind === "project" &&
			s.readOnly === true &&
			s.complete === true,
	);
	check(text(s.observedAt));
	instant(s.observedAt, "invalid_snapshot");
	check(
		count(s.pages) &&
			s.pages > 0 &&
			count(s.bytes) &&
			text(s.notice) &&
			Array.isArray(s.limitations) &&
			s.limitations.every(text),
	);
	check(opaque(projectId), "invalid_project_id");
	const { identity, fields, items } = s;
	check(
		identity?.__typename === "ProjectV2" && identity.id === projectId,
		"project_mismatch",
	);
	const { owner, number } = identity;
	check(
		count(number) &&
			number > 0 &&
			text(identity.title) &&
			text(identity.url) &&
			typeof identity.closed === "boolean",
	);
	check(
		["User", "Organization"].includes(owner?.__typename) && text(owner.login),
	);
	check(
		identity.url ===
			`https://github.com/${owner.__typename === "User" ? "users" : "orgs"}/${owner.login}/projects/${number}`,
		"project_mismatch",
	);
	check(Array.isArray(fields) && Array.isArray(items));
	const byId = new Map();
	for (const field of fields) {
		check(opaque(field?.id) && text(field.name) && text(field.dataType));
		check(!byId.has(field.id), "duplicate_field_id");
		check(
			["ProjectV2Field", SINGLE, "ProjectV2IterationField"].includes(
				field.__typename,
			),
		);
		byId.set(field.id, field);
		if (field.__typename === SINGLE) {
			const { options } = field;
			check(
				field.dataType === "SINGLE_SELECT" &&
					Array.isArray(options) &&
					options.every((o) => opaque(o?.id) && text(o.name)),
			);
			check(
				new Set(options.map((o) => o.id)).size === options.length,
				"duplicate_option_id",
			);
		}
	}
	const ids = new Set();
	for (const item of items) {
		check(opaque(item?.id) && typeof item.isArchived === "boolean");
		check(!ids.has(item.id), "duplicate_item_id");
		ids.add(item.id);
		const bound = new Set();
		for (const value of nodes(item.fieldValues)) {
			check(text(value.__typename));
			if (value.__typename !== VALUE) continue;
			const live = byId.get(value.field?.id);
			check(
				live?.__typename === SINGLE &&
					live.name === value.field.name &&
					!bound.has(live.id) &&
					live.options.some(
						(option) =>
							option.id === value.optionId && option.name === value.name,
					),
				"invalid_value_binding",
			);
			bound.add(live.id);
		}
		validateContent(item.content);
	}
}

function one(matches, code) {
	check(matches.length === 1, code);
	return matches[0];
}

export function buildPlan(snapshot, projectId, updates) {
	validateSnapshot(snapshot, projectId);
	check(Array.isArray(updates) && updates.length <= 100, "invalid_updates");
	const requested = new Map(),
		actions = [];
	for (const update of updates) {
		check(
			keys(update, ["contentURL", "fieldName", "optionName"]) &&
				Object.values(update).every(text) &&
				CONTENT_URL.test(update.contentURL),
			"invalid_update",
		);
		const { contentURL, fieldName, optionName } = update;
		const key = JSON.stringify([contentURL, fieldName]);
		check(
			!requested.has(key) || requested.get(key) === optionName,
			"conflicting_updates",
		);
		if (requested.has(key)) continue;
		requested.set(key, optionName);
		const item = one(
			snapshot.items.filter((i) => i.content?.url === contentURL),
			"missing_or_ambiguous_membership",
		);
		check(!item.isArchived, "archived_item");
		check(
			["Issue", "PullRequest"].includes(item.content.__typename),
			"draft_item",
		);
		const field = one(
			snapshot.fields.filter((f) => f.name === fieldName),
			"missing_or_ambiguous_field",
		);
		check(field.__typename === SINGLE, "wrong_field_type");
		const option = one(
			field.options.filter((o) => o.name === optionName),
			"missing_or_ambiguous_option",
		);
		const noop = item.fieldValues.nodes.some(
			(v) =>
				v.__typename === VALUE &&
				v.field.id === field.id &&
				v.optionId === option.id,
		);
		const argv = noop
			? null
			: [
					"gh",
					"project",
					"item-edit",
					"--id",
					item.id,
					"--project-id",
					projectId,
					"--field-id",
					field.id,
					"--single-select-option-id",
					option.id,
				];
		actions.push({
			...update,
			argv,
			fieldId: field.id,
			itemId: item.id,
			operation: noop ? "noop" : "update",
			optionId: option.id,
		});
	}
	const snapshotProvenance = Object.fromEntries(
		PROVENANCE.map((k) => [k, snapshot[k]]),
	);
	return {
		...HEADER,
		actions,
		offline: true,
		projectId,
		requestedCount: updates.length,
		snapshotProvenance,
		warning: WARNING,
	};
}
function load(path, limit) {
	const source = readInput(
		path,
		limit,
		"absolute_input_required",
		"input_not_regular",
		"input_limit",
	);
	const input = json(
		source,
		"invalid_json",
		"ambiguous_json",
		integerFields("schemaVersion", "pages", "bytes", "totalCount", "number"),
	);
	return [input, createHash("sha256").update(source).digest("hex")];
}

if (import.meta.main) {
	const argv = process.argv.slice(2);
	if (argv.includes("--help") || argv.includes("-h"))
		console.log(
			"project_update_plan.mjs --snapshot PATH --project-id ID --updates PATH",
		);
	else
		try {
			const args = flags(argv, ["snapshot", "project-id", "updates"]);
			const [snapshot, snapshotHash] = load(args.snapshot, 8 * 1024 * 1024);
			const [updates, updatesHash] = load(args.updates, 256 * 1024);
			console.log(
				stringifyJSON({
					...buildPlan(snapshot, args.projectId, updates),
					inputSha256: { snapshot: snapshotHash, updates: updatesHash },
				}),
			);
		} catch (error) {
			console.error(
				JSON.stringify({
					...HEADER,
					error:
						error instanceof SnapshotError ? error.code : "input_unavailable",
				}),
			);
			process.exitCode = 1;
		}
}
