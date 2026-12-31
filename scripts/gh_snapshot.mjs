#!/usr/bin/env bun
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual as equal } from "node:util";
import { stringifyJSON } from "./json.mjs";
import {
	count,
	ensure,
	flags,
	instant,
	integerFields,
	json,
	keys,
	record,
	SnapshotError,
} from "./snapshot-common.mjs";

export { SnapshotError };

const BYTE_LIMIT = 8 * 1024 * 1024;
const PROCESS_LIMIT = 1024 * 1024;
const PREFIXES = ["refs/heads/umpire/claims/", "refs/notes/umpire/claims/"];
const NOTICE =
	"Non-atomic discovery only; recheck live gates and use claim.mjs CAS before any authorized mutation.";
export const CLAIMS_QUERY = `query($owner:String!,$name:String!,$prefix:String!,$endCursor:String){
 repository(owner:$owner,name:$name){nameWithOwner
  refs(refPrefix:$prefix,first:100,after:$endCursor){totalCount
   nodes{name target{__typename ... on Commit{oid tree{entries{name object{
    __typename ... on Blob{text isBinary isTruncated}
   }}}}}} pageInfo{hasNextPage endCursor}
  }
 }
}`;

const PROJECT_IDENTITY = `id number title url closed
 owner{__typename ... on User{login} ... on Organization{login}}`;
const PROJECT_FIELDS = `fields(first:100,after:$endCursor){totalCount nodes{__typename
  ... on ProjectV2Field{id name dataType}
  ... on ProjectV2SingleSelectField{id name dataType options{id name}}
  ... on ProjectV2IterationField{id name dataType configuration{
   iterations{id title startDate duration} completedIterations{id title startDate duration}
  }}
 } pageInfo{hasNextPage endCursor}}`;
const FIELDS_QUERY = `query($projectId:ID!,$endCursor:String){node(id:$projectId){__typename
 ... on ProjectV2{${PROJECT_IDENTITY}
${PROJECT_FIELDS}}}}`;
const ISSUE_MEMBERSHIPS = `projectItems(first:100,after:$membershipCursor,includeArchived:true){totalCount
 nodes{id project{id}} pageInfo{hasNextPage endCursor}}`;
const BINDING_QUERY = `query($projectId:ID!,$itemId:ID!,$endCursor:String,$membershipCursor:String){
 project:node(id:$projectId){__typename ... on ProjectV2{${PROJECT_IDENTITY}
${PROJECT_FIELDS}}}
 item:node(id:$itemId){__typename ... on ProjectV2Item{id isArchived project{id} content{__typename
  ... on Issue{id url repository{nameWithOwner} ${ISSUE_MEMBERSHIPS}}
 } fieldValues(first:100){totalCount nodes{__typename
  ... on ProjectV2ItemFieldSingleSelectValue{name optionId field{... on ProjectV2SingleSelectField{id name}}}
 }}}}
}`;
const MEMBERSHIPS_QUERY = `query($issueId:ID!,$endCursor:String){node(id:$issueId){__typename
 ... on Issue{id url ${ISSUE_MEMBERSHIPS.replace("$membershipCursor", "$endCursor")}}}}`;
const ITEMS_QUERY = `query($projectId:ID!,$endCursor:String){node(id:$projectId){__typename
 ... on ProjectV2{${PROJECT_IDENTITY}
 items(first:100,after:$endCursor){totalCount nodes{id isArchived content{__typename
  ... on Issue{id number title url state stateReason viewerDidAuthor author{login} repository{nameWithOwner}
   labels(first:100){totalCount nodes{name}} assignees(first:100){totalCount nodes{login}}
   milestone{title} parent{number url repository{nameWithOwner}}
  }
  ... on PullRequest{id number title url state isDraft headRefName baseRefName headRefOid baseRefOid repository{nameWithOwner}}
  ... on DraftIssue{id title}
 } fieldValues(first:100){totalCount nodes{__typename
  ... on ProjectV2ItemFieldSingleSelectValue{name optionId field{... on ProjectV2SingleSelectField{id name}}}
  ... on ProjectV2ItemFieldIterationValue{iterationId title field{... on ProjectV2IterationField{id name}}}
 }} } pageInfo{hasNextPage endCursor}}
 }
}}`;
const NAMED_TARGET_QUERY = `query($url:URI!){
 resource(url:$url){__typename
  ... on Issue{id databaseId number title url body state stateReason viewerDidAuthor author{login}
   repository{nameWithOwner defaultBranchRef{name}}
   assignees(first:20){totalCount nodes{login}}
   labels(first:30){totalCount nodes{name}}
   milestone{number title url state} parent{number url state}
   comments(first:20){totalCount nodes{id body}}
   blockedBy(first:20){totalCount nodes{number url state}}
   closedByPullRequestsReferences(first:20,includeClosedPrs:true){totalCount
    nodes{number url state isDraft baseRefName headRefOid mergeCommit{oid} mergedAt}}
   timelineItems(first:20,itemTypes:[CROSS_REFERENCED_EVENT,CONNECTED_EVENT]){totalCount nodes{__typename
    ... on CrossReferencedEvent{source{__typename ... on PullRequest{number url state headRefName}}}
    ... on ConnectedEvent{subject{__typename ... on PullRequest{number url state headRefName}}}
   }}
   projectItems(first:20,includeArchived:true){totalCount nodes{id isArchived
    project{id url closed repositories(first:30){totalCount nodes{nameWithOwner}}}
    fieldValues(first:100){totalCount nodes{__typename
     ... on ProjectV2ItemFieldSingleSelectValue{name optionId field{... on ProjectV2SingleSelectField{id name}}}
    }}
   }}
  }
  ... on PullRequest{id databaseId number title url state isDraft baseRefName baseRefOid
   headRefName headRefOid mergeCommit{oid} mergedAt headRepository{nameWithOwner}
   repository{nameWithOwner defaultBranchRef{name}}
  }
 }
}`;

const QUERIES = [
	CLAIMS_QUERY,
	FIELDS_QUERY,
	ITEMS_QUERY,
	BINDING_QUERY,
	MEMBERSHIPS_QUERY,
	NAMED_TARGET_QUERY,
];

// Drain both streams concurrently, never retaining diagnostics or partial output on failure.
export function runGh(args, timeoutSeconds = 30, byteLimit = PROCESS_LIMIT) {
	return new Promise((resolve, reject) => {
		let child;
		try {
			child = spawn("gh", args, { stdio: ["ignore", "pipe", "pipe"] });
		} catch {
			return reject(new SnapshotError("gh_unavailable"));
		}
		const output = [];
		let size = 0,
			failure;
		const timer = setTimeout(() => fail("timeout"), timeoutSeconds * 1000);
		const cancel = () => fail("cancelled");
		if (import.meta.main) process.once("SIGINT", cancel);
		function cleanup() {
			clearTimeout(timer);
			process.off("SIGINT", cancel);
		}
		function fail(reason) {
			if (failure) return;
			failure = reason;
			child.stdout?.destroy();
			child.stderr?.destroy();
			if (child.exitCode === null && child.pid) child.kill("SIGKILL");
		}
		child.on("error", () => {
			cleanup();
			reject(
				new SnapshotError(
					failure ?? (child.pid ? "gh_failed" : "gh_unavailable"),
				),
			);
		});
		for (const pipe of [child.stdout, child.stderr]) {
			pipe?.on("error", () => fail("pipe_failure"));
			pipe?.on("data", (chunk) => {
				size += chunk.length;
				if (size > byteLimit) fail("output_limit");
				else if (pipe === child.stdout) output.push(chunk);
			});
		}
		child.on("close", (code) => {
			cleanup();
			if (failure || code !== 0)
				reject(new SnapshotError(failure ?? "gh_failed"));
			else resolve([Buffer.concat(output), size]);
		});
	});
}

function check(condition, code = "malformed_response") {
	ensure(condition, code);
}
const text = (v) => typeof v === "string" && v.length > 0;
const positive = (v) => count(v) && v > 0;
const repoPattern = /^[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/;
const sha = (v) => text(v) && /^[0-9a-f]{40}$/.test(v);
const unique = (values, key) =>
	new Set(values.map((v) => v[key])).size === values.length;

export class Client {
	deadline = performance.now() + 120000;
	pages = 0;
	bytes = 0;

	async graphql(query, variables) {
		check(QUERIES.includes(query), "unsupported_query");
		const remaining = (this.deadline - performance.now()) / 1000;
		check(
			this.pages < 100 && this.bytes < BYTE_LIMIT && remaining > 0,
			"snapshot_limit",
		);
		const args = [
			"api",
			"graphql",
			"--hostname",
			"github.com",
			"--method",
			"POST",
			"-f",
			`query=${query}`,
		];
		for (const [name, value] of Object.entries(variables)) {
			if (value != null) args.push("-f", `${name}=${value}`);
		}
		const [output, size] = await runGh(
			args,
			Math.min(30, remaining),
			Math.min(PROCESS_LIMIT, BYTE_LIMIT - this.bytes),
		);
		this.pages++;
		this.bytes += size;
		const response = json(
			output,
			"invalid_json",
			"ambiguous_json",
			integerFields("totalCount", "databaseId", "number", "duration"),
		);
		check(record(response));
		check(
			response.errors == null ||
				(Array.isArray(response.errors) && !response.errors.length),
			"graphql_error",
		);
		check(record(response.data), "missing_data");
		return response.data;
	}
}

function page(conn) {
	check(
		record(conn) &&
			Array.isArray(conn.nodes) &&
			conn.nodes.length <= 100 &&
			count(conn.totalCount) &&
			conn.nodes.every(record),
	);
	return conn.nodes;
}

function nested(conn) {
	const nodes = page(conn);
	check(nodes.length === conn.totalCount, "nested_pagination_required");
	return nodes;
}
function hasNext(conn) {
	check(typeof conn?.pageInfo?.hasNextPage === "boolean");
	return conn.pageInfo.hasNextPage;
}
async function connection(client, query, variables, rootKey, key) {
	const nodes = [],
		cursors = new Set();
	let cursor, total, identity;
	while (true) {
		const root = (
			await client.graphql(query, { ...variables, endCursor: cursor })
		)[rootKey];
		check(record(root), "missing_root");
		const { [key]: conn, ...current } = root;
		identity ??= current;
		check(equal(current, identity), "identity_changed");
		const rows = page(conn);
		total ??= conn.totalCount;
		check(total === conn.totalCount, "count_changed");
		const more = hasNext(conn);
		cursor = conn.pageInfo.endCursor;
		check(cursor == null || text(cursor), "invalid_cursor");
		nodes.push(...rows);
		check(nodes.length <= total, "count_mismatch");
		if (!more) {
			check(nodes.length === total, "incomplete_pagination");
			return [identity, nodes];
		}
		check(
			rows.length && text(cursor) && !cursors.has(cursor),
			"invalid_cursor",
		);
		cursors.add(cursor);
	}
}

function claim(node, clock, namespace) {
	const code = "malformed_claim";
	let resource = node.name;
	check(text(resource), code);
	for (const prefix of [namespace, "umpire/claims/"]) {
		if (resource.startsWith(prefix)) {
			resource = resource.slice(prefix.length);
			break;
		}
	}
	check(/^[a-z0-9][a-z0-9-]{0,127}$/.test(resource), code);
	const { target } = node;
	check(
		target?.__typename === "Commit" &&
			text(target.oid) &&
			/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(target.oid),
		code,
	);
	const entries = target.tree?.entries;
	check(Array.isArray(entries) && entries.every(record), code);
	const matches = entries.filter((entry) => entry.name === "claim.json");
	const blob = matches[0]?.object;
	check(
		matches.length === 1 &&
			blob?.__typename === "Blob" &&
			blob.isBinary === false &&
			blob.isTruncated === false &&
			text(blob.text),
		code,
	);
	const row = json(blob.text, code, "ambiguous_json", integerFields("version"));
	check(
		keys(row, [
			"version",
			"resource",
			"run",
			"state",
			"updated_at",
			"expires_at",
			"project",
			"scope",
		]),
		code,
	);
	check(
		row.version === 1 &&
			row.resource === resource &&
			["active", "released"].includes(row.state) &&
			text(row.run) &&
			/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(row.run) &&
			typeof row.project === "string",
		code,
	);
	check(
		Array.isArray(row.scope) && row.scope.every((s) => typeof s === "string"),
		code,
	);
	check(
		!row.scope.some((s) => /^(?:[/\\~]|file:|[a-zA-Z]:)/.test(s)),
		"unsafe_claim_scope",
	);
	const expires = instant(row.expires_at, code);
	check(expires >= instant(row.updated_at, code), code);
	const { oid: token } = target;
	return {
		...row,
		expired: expires <= clock,
		ref: namespace + resource,
		token,
	};
}
function envelope(kind, identity, client, data) {
	return {
		bytes: client.bytes,
		complete: true,
		identity,
		kind,
		notice: NOTICE,
		observedAt: new Date().toISOString(),
		pages: client.pages,
		readOnly: true,
		schemaVersion: 1,
		...data,
	};
}

export async function claimsSnapshot(client, repo, activeOnly = false) {
	check(
		text(repo) &&
			/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(repo),
		"invalid_repository",
	);
	const [owner, name] = repo.split("/");
	check(![".", ".."].includes(name), "invalid_repository");
	const clock = BigInt(Date.now()) * 1000n;
	const claims = [];
	let identity;
	for (const prefix of PREFIXES) {
		const [current, nodes] = await connection(
			client,
			CLAIMS_QUERY,
			{ name, owner, prefix },
			"repository",
			"refs",
		);
		identity = current.nameWithOwner;
		check(
			text(identity) && identity.toLowerCase() === repo.toLowerCase(),
			"repository_mismatch",
		);
		for (const node of nodes) claims.push(claim(node, clock, prefix));
	}
	check(unique(claims, "resource"), "duplicate_claim");
	return envelope("claims", identity, client, {
		activeOnly,
		claims: claims.filter((c) => !activeOnly || c.state === "active"),
		totalClaims: claims.length,
	});
}

function projectIdentity(identity, projectId) {
	check(
		identity.__typename === "ProjectV2" && identity.id === projectId,
		"project_mismatch",
	);
	const { owner } = identity;
	check(
		positive(identity.number) &&
			text(identity.title) &&
			text(identity.url) &&
			typeof identity.closed === "boolean",
	);
	check(
		["User", "Organization"].includes(owner?.__typename) && text(owner.login),
	);
}

function operatorCandidate(issue, repo) {
	const login = issue?.author?.login;
	return (
		issue?.__typename === "Issue" &&
		issue.viewerDidAuthor === true &&
		issue.state === "OPEN" &&
		issue.repository.nameWithOwner === repo &&
		text(login) &&
		nested(issue.assignees).every(
			(user) =>
				text(user.login) && user.login.toLowerCase() === login.toLowerCase(),
		)
	);
}
const namedId = (row) => text(row?.id) && text(row.name);
function checkOptions(options) {
	check(Array.isArray(options) && options.every(namedId));
	check(unique(options, "id"), "duplicate_option");
}
function projectField(field) {
	check(namedId(field) && text(field.dataType));
	const kind = field.__typename;
	check(
		[
			"ProjectV2Field",
			"ProjectV2SingleSelectField",
			"ProjectV2IterationField",
		].includes(kind),
		"unsupported_field",
	);
	if (kind === "ProjectV2SingleSelectField") checkOptions(field.options);
	if (kind === "ProjectV2IterationField") {
		for (const key of ["iterations", "completedIterations"]) {
			const values = field.configuration?.[key];
			check(
				Array.isArray(values) &&
					values.every(
						(v) =>
							text(v?.id) &&
							text(v.title) &&
							text(v.startDate) &&
							count(v.duration),
					),
			);
		}
	}
}
const SINGLE = "ProjectV2ItemFieldSingleSelectValue";
const link = (v) =>
	positive(v?.number) && text(v.url) && text(v.repository?.nameWithOwner);
function projectItem(item) {
	check(typeof item.isArchived === "boolean");
	for (const value of nested(item.fieldValues)) {
		const type = value.__typename;
		check(text(type));
		if (type === SINGLE || type === "ProjectV2ItemFieldIterationValue") {
			check(
				namedId(value.field) &&
					text(type === SINGLE ? value.optionId : value.iterationId),
			);
		}
	}
	const { content } = item;
	if (content == null) return;
	check(text(content.id) && text(content.title));
	const kind = content.__typename;
	check(
		["Issue", "PullRequest", "DraftIssue"].includes(kind),
		"unsupported_content",
	);
	if (kind === "DraftIssue") return;
	check(link(content));
	if (kind === "Issue") {
		check(["OPEN", "CLOSED"].includes(content.state));
		check(nested(content.labels).every((v) => text(v.name)));
		check(nested(content.assignees).every((v) => text(v.login)));
		check(content.milestone == null || text(content.milestone.title));
		check(content.parent == null || link(content.parent));
	} else {
		check(
			["OPEN", "CLOSED", "MERGED"].includes(content.state) &&
				typeof content.isDraft === "boolean",
		);
	}
}

export async function projectSnapshot(client, projectId, candidatesFor) {
	check(
		text(projectId) && /^[A-Za-z0-9_=-]{1,200}$/.test(projectId),
		"invalid_project_id",
	);
	const [identity, fields] = await connection(
		client,
		FIELDS_QUERY,
		{ projectId },
		"node",
		"fields",
	);
	projectIdentity(identity, projectId);
	const [other, items] = await connection(
		client,
		ITEMS_QUERY,
		{ projectId },
		"node",
		"items",
	);
	check(equal(identity, other), "identity_changed");
	fields.forEach(projectField);
	check(unique(fields, "id"), "duplicate_field");
	check(items.every((item) => text(item.id)));
	check(unique(items, "id"), "duplicate_item");
	items.forEach(projectItem);
	if (candidatesFor) {
		check(repoPattern.test(candidatesFor), "invalid_repository");
		const candidates = items.filter(
			(item) =>
				!item.isArchived && operatorCandidate(item.content, candidatesFor),
		);
		return envelope("intake-candidates", identity, client, {
			items: candidates,
			repository: candidatesFor,
		});
	}
	return envelope("project", identity, client, {
		fields,
		items,
		limitations: [
			"Nested connections above 100 require separate pagination; this command fails instead.",
			"Item field values include single-select/iteration details; other types are identified only.",
			"Read full canonical issue/dependency/PR evidence separately; counts do not establish eligibility.",
		],
	});
}

async function allRows(client, source, key, query, variables, expected) {
	if (!hasNext(source)) return nested(source);
	const [identity, rows] = await connection(
		client,
		query,
		variables,
		"node",
		key,
	);
	check(equal(identity, expected), "identity_changed");
	return rows;
}

export async function projectBinding(client, args) {
	const { projectId, itemId, contentUrl, fieldId, fieldName } = args;
	const { project, item } = await client.graphql(BINDING_QUERY, {
		itemId,
		projectId,
	});
	check(record(project), "project_mismatch");
	const { fields: initial, ...identity } = project;
	projectIdentity(identity, projectId);
	check(identity.url === args.projectUrl, "project_mismatch");
	check(
		item?.__typename === "ProjectV2Item" &&
			item.id === itemId &&
			equal(item.project, { id: projectId }) &&
			item.isArchived === false,
		"item_mismatch",
	);
	const issue = item.content;
	check(
		issue?.__typename === "Issue" &&
			text(issue.id) &&
			issue.url === contentUrl &&
			equal(issue.repository, { nameWithOwner: args.repo }),
		"content_mismatch",
	);
	const fields = await allRows(
		client,
		initial,
		"fields",
		FIELDS_QUERY,
		{ projectId },
		identity,
	);
	check(fields.every(namedId));
	check(unique(fields, "id"), "duplicate_field");
	const matches = fields.filter((f) => f.name === fieldName);
	check(matches.length === 1, "missing_or_ambiguous_field");
	const [field] = matches;
	check(
		field.id === fieldId &&
			field.__typename === "ProjectV2SingleSelectField" &&
			field.dataType === "SINGLE_SELECT",
		"field_mismatch",
	);
	checkOptions(field.options);
	check(
		equal(
			field.options.filter((o) => o.name === args.optionName).map((o) => o.id),
			[args.optionId],
		),
		"option_mismatch",
	);
	const memberships = await allRows(
		client,
		issue.projectItems,
		"projectItems",
		MEMBERSHIPS_QUERY,
		{ issueId: issue.id },
		{ __typename: "Issue", id: issue.id, url: contentUrl },
	);
	check(memberships.every((m) => text(m.id) && text(m.project?.id)));
	check(
		equal(
			memberships
				.filter((m) => equal(m.project, { id: projectId }))
				.map((m) => m.id),
			[itemId],
		),
		"missing_or_ambiguous_membership",
	);
	const values = nested(item.fieldValues).filter(
		(v) => v.__typename === SINGLE,
	);
	check(
		values.every((v) => text(v.field?.id)),
		"invalid_value_binding",
	);
	const current = values.filter((v) => v.field.id === fieldId);
	if (!current.length) return { optionId: null };
	const [value] = current;
	check(
		current.length === 1 &&
			value.field.name === fieldName &&
			field.options.some((o) =>
				equal(o, { id: value.optionId, name: value.name }),
			),
		"invalid_value_binding",
	);
	return { optionId: value.optionId };
}

export async function namedTarget(client, args) {
	const { repo, number, targetType, projectUrl, autoPick, targetBranch } = args;
	const issue = targetType === "issue";
	check(
		(issue || targetType === "pr") &&
			repoPattern.test(repo) &&
			positive(number) &&
			number <= 2147483647,
		"invalid_arguments",
	);
	check(issue || !autoPick, "explicit_issue_selection_required");
	if (issue)
		check(
			/^https:\/\/github\.com\/(users|orgs)\/[A-Za-z0-9-]+\/projects\/[1-9][0-9]*$/.test(
				projectUrl,
			),
			"invalid_project_url",
		);
	else check(projectUrl == null, "invalid_arguments");
	const url = `https://github.com/${repo}${issue ? "/issues/" : "/pull/"}${number}`;
	const { resource: target } = await client.graphql(NAMED_TARGET_QUERY, {
		url,
	});
	check(
		target?.url === url &&
			target.__typename === (issue ? "Issue" : "PullRequest") &&
			target.number === number &&
			text(target.id) &&
			(positive(target.databaseId) ||
				(typeof target.databaseId === "bigint" && target.databaseId > 0n)),
		"content_mismatch",
	);
	const { repository, state } = target;
	check(repository?.nameWithOwner === repo, "repository_mismatch");
	check(text(repository.defaultBranchRef?.name));
	if (!issue) {
		check(
			["OPEN", "CLOSED", "MERGED"].includes(state) &&
				typeof target.isDraft === "boolean" &&
				text(target.baseRefName) &&
				text(target.headRefName) &&
				sha(target.headRefOid),
		);
		let route = "inspect-pr";
		const selected = targetBranch || repository.defaultBranchRef.name;
		if (state === "MERGED" && target.baseRefName === selected) {
			check(
				sha(target.mergeCommit?.oid) && text(target.mergedAt),
				"missing_merge_evidence",
			);
			route = selected === "main" ? "prove-merged-main" : "prove-merged-target";
		}
		return envelope("named-target", repository, client, { route, target });
	}
	check(["OPEN", "CLOSED"].includes(state));
	for (const key of [
		"assignees",
		"labels",
		"comments",
		"blockedBy",
		"closedByPullRequestsReferences",
	])
		nested(target[key]);
	for (const event of nested(target.timelineItems)) {
		check(
			record(
				event.__typename === "CrossReferencedEvent"
					? event.source
					: event.subject,
			),
			"incomplete_issue_links",
		);
	}
	const memberships = nested(target.projectItems);
	check(
		memberships.every((item) => text(item.project?.url)),
		"incomplete_memberships",
	);
	const matches = memberships.filter((m) => m.project.url === projectUrl);
	check(matches.length === 1, "missing_or_ambiguous_membership");
	const [membership] = matches;
	const { project } = membership;
	check(
		membership.isArchived === false &&
			text(membership.id) &&
			project.closed === false &&
			text(project.id),
		"inactive_membership",
	);
	check(
		nested(project.repositories).some((node) => node.nameWithOwner === repo),
		"project_not_linked",
	);
	nested(membership.fieldValues);
	if (autoPick)
		check(operatorCandidate(target, repo), "explicit_issue_selection_required");
	return envelope("named-target", repository, client, {
		issueClaim: `issue-${target.databaseId}`,
		membership,
		route: "inspect-issue",
		target,
	});
}

export function screeningCommands(here, paths = path) {
	const roots = [paths.resolve(here, "..")];
	const plugin = paths.resolve(here, "../../..");
	if (here === paths.join(plugin, "skills", "umpire", "scripts"))
		roots.push(plugin);
	return roots.flatMap((root) =>
		["cli.js", "cli.ts"].map((name) => paths.join(root, "runtime", name)),
	);
}

function screen(payload) {
	const unavailable = "remote_screening_unavailable";
	const cli = screeningCommands(import.meta.dirname).find(existsSync);
	check(cli, unavailable);
	const checked = spawnSync(
		process.execPath,
		["--no-env-file", cli, "track", "screen"],
		{
			encoding: "utf8",
			input: payload,
			stdio: ["pipe", "ignore", "pipe"],
			timeout: 15000,
		},
	);
	check(!checked.error, unavailable);
	if (checked.status !== 0) {
		const held =
			/^Remote content held for human review at ([\w.$[\]]{1,180}(?: \(record #\d{1,16}\))?)\.\s*$/.exec(
				checked.stderr,
			);
		check(held, unavailable);
		throw new SnapshotError(
			`remote_content_held_for_human_review at ${held[1]}`,
		);
	}
}

async function snapshot(kind, argv) {
	const client = new Client();
	switch (kind) {
		case "claims": {
			const { repo, activeOnly } = flags(argv, ["repo"], [], ["active-only"]);
			return claimsSnapshot(client, repo, activeOnly);
		}
		case "project": {
			const { id, candidatesFor } = flags(argv, ["id"], ["candidates-for"]);
			return projectSnapshot(client, id, candidatesFor);
		}
		case "project-binding":
			return projectBinding(
				client,
				flags(argv, [
					"project-id",
					"item-id",
					"field-id",
					"project-url",
					"content-url",
					"repo",
					"field-name",
					"option-name",
					"option-id",
				]),
			);
		case "named-target": {
			const args = flags(
				argv,
				["repo", "number", "target-type"],
				["project-url", "target-branch"],
				["auto-pick"],
			);
			check(/^\+?\d+$/.test(args.number), "invalid_arguments");
			return namedTarget(client, { ...args, number: Number(args.number) });
		}
		default:
			throw new SnapshotError("invalid_arguments");
	}
}

if (import.meta.main) {
	const [kind, ...argv] = process.argv.slice(2);
	if ([kind, ...argv].some((arg) => arg === "--help" || arg === "-h"))
		console.log(
			"gh_snapshot.mjs claims --repo OWNER/REPO [--active-only]\nproject --id ID [--candidates-for OWNER/REPO]\nproject-binding --project-id ID --item-id ID --field-id ID --project-url URL --content-url URL --repo OWNER/REPO --field-name FIELD --option-name OPTION --option-id ID\nnamed-target --repo OWNER/REPO --number N --target-type issue|pr [--project-url URL] [--auto-pick] [--target-branch BRANCH]",
		);
	else {
		const fail = (error) => {
			console.error(
				JSON.stringify({
					complete: false,
					error,
					readOnly: true,
					schemaVersion: 1,
				}),
			);
			process.exitCode = 1;
		};
		try {
			const payload = stringifyJSON(await snapshot(kind, argv));
			if (kind !== "claims") screen(payload);
			console.log(payload);
		} catch (error) {
			fail(error instanceof SnapshotError ? error.code : "malformed_response");
		}
	}
}
