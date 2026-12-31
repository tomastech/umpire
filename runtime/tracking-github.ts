import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { sha } from "@umpire/contracts/contracts";
import type { SyncSettings } from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { anyRecordMarker, recordSuffixes } from "./markdown-markers.ts";
import { runProcess } from "./process.ts";
import { githubProjectStatus } from "./tracking-github-project.ts";
import { committerIdentity } from "./tracking-identity.ts";
import {
	type Item,
	type Snapshot,
	type TrackingActor,
	TrackingError,
	type TrackingStore,
} from "./tracking-store.ts";
import type { TrackerAdapter } from "./tracking-sync.ts";

const number = z.number().int().positive();
const key = z.string().regex(/^[1-9]\d*$/);
const identity = z.object({ number });
const restId = z.object({ id: number });
const refs = z.array(
	z.object({
		object: z.object({ sha }),
		ref: z.string(),
	}),
);
const claim = z.object({
	expires_at: z.iso.datetime(),
	resource: z.string(),
	run: z.uuid(),
	state: z.enum(["active", "released"]),
	version: z.literal(1),
});
const issueFields = z.object({
	assignees: z.array(z.object({ login: z.string() })).default([]),
	body: z.string().nullable(),
	labels: z.array(z.object({ name: z.string() })).default([]),
	milestone: identity.nullable(),
	pull_request: z.unknown().optional(),
	state: z.enum(["open", "closed"]),
	title: z.string(),
});
const milestoneFields = z.object({
	description: z.string().nullable(),
	due_on: z.string().nullable().optional(),
	state: z.enum(["open", "closed"]),
	title: z.string(),
});
const pullFields = issueFields.extend({
	base: z.object({ ref: z.string() }),
	draft: z.boolean(),
	head: z.object({
		label: z.string().optional(),
		ref: z.string(),
		sha: sha.optional(),
	}),
	merged: z.boolean().optional(),
	merged_at: z.string().nullable().optional(),
});
const pullRepository = z.object({ repo: z.object({ full_name: z.string() }) });
const pullRepositories = z.object({
	base: pullRepository,
	head: pullRepository,
});
const human = z.object({
	email: z.string().nullish(),
	id: number.optional(),
	login: z.string().regex(/^[A-Za-z0-9-]{1,39}$/),
	type: z.literal("User"),
});
const creator = z.object({ user: human.pick({ login: true }) });
const contentIdentity = z.object({ node_id: z.string().min(1) });

export function recordedSuffix(item: Item, body: string) {
	return recordSuffixes(item.id).find((marker) => body.includes(marker));
}

function pullBranchesMatch(item: Item, pull: z.infer<typeof pullFields>) {
	return (
		item.pullRequest?.base === pull.base.ref &&
		(item.pullRequest.head === pull.head.ref ||
			item.pullRequest.head === pull.head.label)
	);
}

const names = (values: string[]) =>
	values.map((value) => value.toLowerCase()).sort();

function native(item: Item) {
	const { assignments, dueDate, labels } = item.planning ?? {};
	return item.kind === "milestone"
		? { ...(dueDate !== undefined && { dueDate }) }
		: {
				...(assignments?.github !== undefined && {
					assignees: names(assignments.github ? [assignments.github] : []),
				}),
				...(labels !== undefined && { labels: names(labels) }),
			};
}

export async function githubApi(
	root: string,
	method: "GET" | "POST" | "PATCH" | "DELETE",
	endpoint: string,
	payload?: unknown,
	paginate = false,
) {
	const args = [
		"api",
		"--hostname",
		"github.com",
		"--method",
		method,
		endpoint,
	];
	if (paginate) args.push("--paginate", "--slurp");
	if (payload) args.push("--input", "-");
	const output = await runProcess("gh", args, {
		cwd: root,
		stdin: payload ? JSON.stringify(payload) : undefined,
		timeoutMs: 30_000,
	});
	return JSON.parse(output) as unknown;
}

export async function githubOperator(
	root: string,
	git?: Awaited<ReturnType<typeof committerIdentity>>,
) {
	const authenticated = human.safeParse(await githubApi(root, "GET", "user"));
	if (!authenticated.success)
		throw new TrackingError(
			"Sign in to GitHub as the human operator before creating a record.",
		);
	const viewer = authenticated.data;
	const email = (git ?? (await committerIdentity(root)))?.email.toLowerCase();
	if (!email)
		throw new TrackingError(
			"Configure the human operator's Git committer name and email before publishing to GitHub.",
		);
	if (
		email !== viewer.email?.toLowerCase() &&
		email !== `${viewer.login.toLowerCase()}@users.noreply.github.com` &&
		email !==
			`${viewer.id}+${viewer.login.toLowerCase()}@users.noreply.github.com`
	) {
		const emails = z
			.array(z.object({ email: z.string(), verified: z.boolean() }))
			.safeParse(await githubApi(root, "GET", "user/emails").catch(() => []));
		if (
			!emails.success ||
			!emails.data.some(
				(value) => value.verified && value.email.toLowerCase() === email,
			)
		)
			throw new TrackingError(
				"The Git committer email does not match a verified address for the authenticated GitHub account.",
			);
	}
	return viewer.login.toLowerCase();
}

export async function githubRepositoryId(root: string, repo: string) {
	const actual = restId
		.extend({ full_name: z.string() })
		.parse(await githubApi(root, "GET", `repos/${repo}`));
	if (actual.full_name.toLowerCase() !== repo.toLowerCase())
		throw new TrackingError(
			"GitHub repository identity does not match the selected destination.",
		);
	return actual.id;
}

export async function reconcileGithubBinding(
	store: TrackingStore,
	root: string,
	id: string,
	repo: string,
	remoteKey: string,
	apply?: {
		action: "archive-stale" | "confirm-current";
		actor: TrackingActor;
		digest: string;
		revision: number;
	},
) {
	const target = `github:${repo.toLowerCase()}`;
	const unlock = apply && store.lock(id, target);
	try {
		const item = store.get(id);
		const binding = store.binding(id, target);
		if (
			item.kind === "milestone" ||
			!binding?.key ||
			binding.key !== key.parse(remoteKey)
		)
			throw new TrackingError(
				"Select the exact local GitHub issue or PR binding.",
			);
		if (
			apply &&
			(item.revision !== apply.revision ||
				!store.access(id, apply.actor).canEdit)
		)
			throw new TrackingError(
				"Check task ownership and the current revision before reconciliation.",
			);
		const repositoryId = await githubRepositoryId(root, repo);
		const route = item.kind === "issue" ? "issues" : "pulls";
		const raw = await githubApi(
			root,
			"GET",
			`repos/${repo}/${route}/${remoteKey}`,
		);
		const pull =
			item.kind === "pull_request" ? pullFields.parse(raw) : undefined;
		const record = pull ?? issueFields.parse(raw);
		if (
			String(identity.parse(raw).number) !== remoteKey ||
			(item.kind === "issue" && record.pull_request !== undefined)
		)
			throw new TrackingError("GitHub returned a different resource.");
		const observed = { itemId: restId.parse(raw).id, repositoryId };
		const saved = binding.snapshot.github ?? null;
		const status = !saved
			? "legacy"
			: isDeepStrictEqual(saved, observed)
				? "match"
				: "stale";
		const body = record.body ?? "";
		const own = recordedSuffix(item, body);
		const foreign = anyRecordMarker.test(own ? body.replace(own, "") : body);
		const branchesMatch = !pull || pullBranchesMatch(item, pull);
		const incompatible = foreign || !branchesMatch;
		let action: "archive-stale" | "confirm-current" | null = null;
		if (!binding.pending) {
			if (status === "legacy" && !incompatible && (own || binding.external))
				action = "confirm-current";
			if (
				item.state === "closed" &&
				!binding.review &&
				(status === "stale" || (status === "legacy" && !own && incompatible))
			)
				action = "archive-stale";
		}
		const preview = {
			action,
			...(pull && { branchesMatch }),
			id,
			key: remoteKey,
			marker: foreign ? "other" : own ? "local" : "none",
			observed,
			revision: item.revision,
			saved,
			state: item.state,
			status,
			target,
		};
		const digest = createHash("sha256")
			.update(JSON.stringify([preview, binding, record]))
			.digest("hex");
		if (!apply) return { ...preview, ...(action && { digest }) };
		if (apply.action !== action || apply.digest !== digest)
			throw new TrackingError(
				"Binding or decision changed. Preview track reconcile again.",
			);
		if (action === "archive-stale")
			store.archiveGithubBinding(id, target, binding, apply.actor);
		else
			store.record(id, target, {
				...binding,
				snapshot: { ...binding.snapshot, github: observed },
			});
		return { ...preview, applied: true };
	} finally {
		unlock?.();
	}
}

export function githubAdapter(
	root: string,
	repo: string,
	policy?: SyncSettings,
	preservePullLifecycle = Boolean(policy),
	expectedPullHead?: string,
	expectedPullBase?: string,
): TrackerAdapter {
	const route = (item: Item) =>
		`repos/${repo}/${item.kind === "issue" ? "issues" : item.kind === "pull_request" ? "pulls" : "milestones"}`;
	const api = githubApi.bind(null, root);
	let repositoryId: number | undefined;
	const project = policy?.githubProject
		? githubProjectStatus(policy.githubProject, (query, variables) =>
				api("POST", "graphql", { query, variables }),
			)
		: undefined;
	const stage = (item: Item) =>
		item.state === "closed" ? "done" : (item.planning?.stage ?? "backlog");
	const statusFor = (item: Item) =>
		item.kind === "milestone" || !project
			? undefined
			: policy?.stages?.[stage(item)];
	async function boardEntry(item: Item, remoteKey: string, raw: unknown) {
		const status = statusFor(item);
		if (!project || !status || item.kind === "milestone") return;
		return project.entry(
			repo,
			item.kind === "issue" ? "Issue" : "PullRequest",
			Number(key.parse(remoteKey)),
			contentIdentity.parse(raw).node_id,
			status,
		);
	}

	function content(item: Item, raw: unknown) {
		if (item.kind === "milestone") {
			const {
				description: body,
				due_on,
				state,
				title,
			} = milestoneFields.parse(raw);
			return {
				body,
				dueDate: due_on?.slice(0, 10) ?? null,
				milestone: null,
				state,
				title,
			};
		}
		const { assignees, body, labels, milestone, pull_request, state, title } =
			issueFields.parse(raw);
		if (item.kind !== "pull_request" && pull_request !== undefined) return;
		const pr = item.kind === "pull_request" ? pullFields.parse(raw) : undefined;
		return {
			assignees: names(assignees.map((value) => value.login)),
			body,
			labels: names(labels.map((value) => value.name)),
			milestone: milestone ? String(milestone.number) : null,
			state,
			title,
			...(pr && {
				draft: pr.draft,
				merged: Boolean(pr.merged ?? pr.merged_at),
			}),
		};
	}

	function fields(item: Item, desired: Snapshot, external = false) {
		const text = desired.body + (external ? "" : recordSuffixes(item.id)[0]);
		return item.kind !== "milestone"
			? {
					assignees: desired.assignees,
					body: text,
					labels: desired.labels,
					milestone:
						desired.milestone === null
							? null
							: Number(key.parse(desired.milestone)),
					title: desired.title,
				}
			: {
					description: text,
					due_on: desired.dueDate
						? `${desired.dueDate}T00:00:00Z`
						: desired.dueDate,
					title: desired.title,
				};
	}

	async function claimRefs(resource: string) {
		return (
			await Promise.all(
				["heads", "notes"].map(async (namespace) => {
					const ref = `${namespace}/umpire/claims/${resource}`;
					return refs
						.parse(await api("GET", `repos/${repo}/git/matching-refs/${ref}`))
						.filter((entry) => entry.ref === `refs/${ref}`);
				}),
			)
		).flat();
	}

	let lastClaim: { sha: string; value: z.infer<typeof claim> } | undefined;
	async function checkClaim(resource: string) {
		const matches = await claimRefs(resource);
		const ownerRequired = new TrackingError(
			"GitHub tracking is coordinated by Umpire. Sync requires the active resource claim and its current owner and token.",
		);
		if (!matches.length) {
			if (
				process.env.UMPIRE_TRACKING_CLAIM_RUN ||
				(resource !== "intake" && (await claimRefs("intake")).length)
			)
				throw ownerRequired;
			return;
		}
		if (
			!process.env.UMPIRE_TRACKING_CLAIM_RUN ||
			!process.env.UMPIRE_TRACKING_CLAIM_TOKEN
		) {
			throw ownerRequired;
		}
		const token = matches[0]?.object.sha;
		if (matches.length !== 1 || !token)
			throw new TrackingError("GitHub claim identity is ambiguous.");
		if (lastClaim?.sha !== token) {
			const record = z
				.object({
					content: z.string().max(8192),
					encoding: z.literal("base64"),
				})
				.parse(
					await api("GET", `repos/${repo}/contents/claim.json?ref=${token}`),
				);
			lastClaim = {
				sha: token,
				value: claim.parse(
					JSON.parse(Buffer.from(record.content, "base64").toString("utf8")),
				),
			};
		}
		const active = lastClaim.value;
		if (active.resource !== resource)
			throw new TrackingError("GitHub claim does not match this resource.");
		if (
			active.state !== "active" ||
			token !== process.env.UMPIRE_TRACKING_CLAIM_TOKEN ||
			active.run !== process.env.UMPIRE_TRACKING_CLAIM_RUN ||
			Date.parse(active.expires_at) <= Date.now()
		) {
			throw ownerRequired;
		}
	}

	async function resourceClaim(item: Item, remoteKey: string, raw: unknown) {
		const resource =
			item.kind === "pull_request"
				? await api("GET", `repos/${repo}/issues/${remoteKey}`)
				: raw;
		return `${item.kind === "milestone" ? "milestone" : "issue"}-${restId.parse(resource).id}`;
	}

	function observed(
		item: Item,
		remoteKey: string,
		raw: unknown,
		external = false,
	): Snapshot {
		const result = content(item, raw);
		let mergedHead: string | undefined;
		if (item.kind === "pull_request") {
			const pull = pullFields.parse(raw);
			const { head, merged, merged_at, state } = pull;
			const repositories = pullRepositories.safeParse(raw);
			if (
				(merged ?? !!merged_at) &&
				head.sha &&
				repositories.success &&
				repositories.data.base.repo.full_name.toLowerCase() ===
					repo.toLowerCase() &&
				repositories.data.head.repo.full_name.toLowerCase() ===
					repo.toLowerCase()
			)
				mergedHead = head.sha;
			if (
				(merged === undefined && merged_at === undefined) ||
				((merged ?? !!merged_at) && state !== "closed")
			)
				throw new TrackingError(
					"GitHub did not confirm a consistent PR merge state.",
				);
			if (!pullBranchesMatch(item, pull))
				throw new TrackingError(
					"The remote pull request branches differ from this local record.",
				);
		}
		const body = result?.body ?? "";
		const marker = recordedSuffix(item, body);
		const clean = marker ? body.replace(marker, "") : body;
		if (
			String(identity.parse(raw).number) !== remoteKey ||
			!result ||
			(!external && !marker) ||
			anyRecordMarker.test(clean)
		) {
			throw new TrackingError(
				"GitHub item identity no longer matches its local binding.",
			);
		}
		return {
			...result,
			...(repositoryId &&
				item.kind !== "milestone" && {
					github: { itemId: restId.parse(raw).id, repositoryId },
				}),
			...(mergedHead && { mergedHead }),
			body: clean,
		};
	}

	let operator: string | undefined;
	return {
		async create(item, desired, beforeDispatch) {
			const payload = fields(item, desired);
			if (!operator)
				throw new TrackingError(
					"Verify the active GitHub operator before creation.",
				);
			if (
				policy &&
				item.kind === "pull_request" &&
				(item.state === "closed" || item.pullRequest?.merged)
			)
				throw new TrackingError(
					"Bind the existing GitHub pull request before syncing a closed or merged local PR.",
				);
			if (
				item.kind === "pull_request" &&
				(!item.pullRequest || item.pullRequest.merged)
			)
				throw new TrackingError(
					"Publish an unmerged local pull request with its head and base.",
				);
			if (desired.providerStatus)
				await project?.destination(desired.providerStatus);
			await checkClaim("intake");
			beforeDispatch();
			const assignees = desired.assignees ?? [operator];
			const result = await api(
				"POST",
				route(item),
				item.kind === "pull_request"
					? {
							base: item.pullRequest?.base,
							body: payload.body,
							draft: item.pullRequest?.draft ?? false,
							head: item.pullRequest?.head,
							title: desired.title,
						}
					: item.kind === "issue"
						? { ...payload, assignees }
						: payload,
			);
			const number = String(identity.parse(result).number);
			if (
				item.kind !== "milestone" &&
				creator.parse(result).user.login.toLowerCase() !== operator
			)
				throw new TrackingError(
					"GitHub reported a different creator. Inspect the remote result before retrying.",
				);
			if (item.kind === "pull_request") {
				const current = observed(
					item,
					number,
					await api("GET", `${route(item)}/${number}`),
				);
				if (
					current.assignees?.length &&
					!isDeepStrictEqual(current.assignees, [operator])
				)
					throw new TrackingError(
						"The provider shows another assignee. The pull request is read-only.",
					);
				const issueEndpoint = `repos/${repo}/issues/${number}`;
				if (!isDeepStrictEqual(current.assignees, assignees)) {
					beforeDispatch();
					const updated = await api(
						assignees.length ? "POST" : "DELETE",
						`${issueEndpoint}/assignees`,
						{ assignees: [operator] },
					);
					const confirmed = identity
						.extend({ assignees: issueFields.shape.assignees.removeDefault() })
						.parse(updated);
					if (
						String(confirmed.number) !== number ||
						!isDeepStrictEqual(
							names(confirmed.assignees.map(({ login }) => login)),
							assignees,
						)
					)
						throw new TrackingError(
							"GitHub did not confirm the new pull request's assignee.",
						);
				}
				if (
					desired.labels !== undefined &&
					!isDeepStrictEqual(current.labels, desired.labels)
				) {
					beforeDispatch();
					await api("PATCH", issueEndpoint, {
						labels: desired.labels,
					});
				}
			}
			const entry = desired.providerStatus
				? await boardEntry(item, number, result)
				: undefined;
			if (entry?.status === null) {
				// The intake claim covers only the new record's initial Project placement.
				await entry.update(async () => {
					const raw = await api("GET", `${route(item)}/${number}`);
					const latest = observed(item, number, raw);
					if (
						contentIdentity.parse(raw).node_id !==
							contentIdentity.parse(result).node_id ||
						creator.parse(raw).user.login.toLowerCase() !== operator ||
						!isDeepStrictEqual(latest.assignees, assignees) ||
						latest.state !== "open" ||
						latest.title !== desired.title ||
						latest.body !== desired.body ||
						(await claimRefs(await resourceClaim(item, number, raw))).length
					)
						throw new TrackingError(
							"The new GitHub record changed or is already claimed. Sync it with its resource claim.",
						);
					await checkClaim("intake");
					beforeDispatch();
				});
			}
			return number;
		},
		async find(item) {
			const pages = z
				.array(z.array(z.unknown()))
				.parse(
					await api(
						"GET",
						`${route(item)}?state=all&per_page=100`,
						undefined,
						true,
					),
				);
			const found = pages
				.flat()
				.filter((row) => recordedSuffix(item, content(item, row)?.body ?? ""));
			if (found.length > 1)
				throw new TrackingError(
					"Multiple GitHub items carry this local identity.",
				);
			return found.length ? String(identity.parse(found[0]).number) : undefined;
		},
		native(item) {
			const providerStatus = statusFor(item);
			return { ...native(item), ...(providerStatus && { providerStatus }) };
		},
		async operator(actor?: TrackingActor) {
			if (actor) {
				if (!actor.email)
					throw new TrackingError(
						"Configure the human operator's Git email before publishing to GitHub.",
					);
				operator = await githubOperator(root, {
					email: actor.email,
					name: actor.name,
				});
			} else operator ??= await githubOperator(root);
			return operator;
		},
		preservePullLifecycle,
		publicationContext: () => ({
			project: project?.identity,
			stages: policy?.stages,
		}),
		async read(item, remoteKey, external, confirmCreator, context) {
			repositoryId ??= await githubRepositoryId(root, repo);
			const raw = await api("GET", `${route(item)}/${key.parse(remoteKey)}`);
			const previous = context?.previous;
			if (
				item.kind !== "milestone" &&
				previous &&
				(previous.github || external) &&
				(previous.github?.repositoryId !== repositoryId ||
					previous.github.itemId !== restId.parse(raw).id)
			)
				throw new TrackingError(
					`GitHub binding ${previous.github ? "changed" : "has no saved identity"}. Inspect it with track reconcile ${item.id} --repo ${repo} --key ${remoteKey} --root ABS.`,
				);
			if (
				item.kind === "pull_request" &&
				expectedPullHead !== undefined &&
				!z
					.object({ head: z.object({ sha: z.literal(expectedPullHead) }) })
					.safeParse(raw).success
			)
				throw new TrackingError(
					"The GitHub pull request head changed before binding.",
				);
			if (confirmCreator && item.kind !== "milestone") {
				operator ??= await githubOperator(root);
				if (creator.parse(raw).user.login.toLowerCase() !== operator)
					throw new TrackingError(
						"GitHub did not confirm the human creator of the pending record.",
					);
			}
			if (external && confirmCreator && item.kind === "pull_request") {
				const branches = pullRepositories.safeParse(raw);
				const expected = repo.toLowerCase();
				if (
					!branches.success ||
					branches.data.base.repo.full_name.toLowerCase() !== expected ||
					branches.data.head.repo.full_name.toLowerCase() !== expected
				)
					throw new TrackingError(
						"GitHub did not confirm both pull request branches in the selected repository.",
					);
			}
			const result = observed(item, remoteKey, raw, external);
			if (item.kind === "pull_request" && expectedPullBase !== undefined) {
				const pull = z
					.object({
						base: z.object({ sha: z.literal(expectedPullBase) }),
						body: z.string(),
					})
					.safeParse(raw);
				if (!pull.success || pull.data.body !== result.body)
					throw new TrackingError(
						"The GitHub pull request base or description changed before binding.",
					);
			}
			const entry = await boardEntry(item, remoteKey, raw);
			return entry ? { ...result, providerStatus: entry.status } : result;
		},
		root,
		stageFromStatus(status, item) {
			if (!project || item.kind === "milestone") return;
			if (statusFor(item) === status) return stage(item);
			const matches = Object.entries(policy?.stages ?? {}).filter(
				([, label]) => label === status,
			);
			return matches.length === 1 ? matches[0]?.[0] : undefined;
		},
		supportsExternalBinding: true,
		target: `github:${repo.toLowerCase()}`,
		async update(
			item,
			remoteKey,
			current,
			desired,
			external,
			beforeDispatch?: () => void,
		) {
			const endpoint = `${route(item)}/${key.parse(remoteKey)}`;
			const raw = await api("GET", endpoint);
			const resource = await resourceClaim(item, remoteKey, raw);
			await checkClaim(resource);
			const checkWrite = async () => {
				await checkClaim(resource);
				beforeDispatch?.();
			};
			const latest = await api("GET", endpoint);
			const snapshot = observed(item, remoteKey, latest, external);
			const entry = await boardEntry(item, remoteKey, latest);
			if (entry) snapshot.providerStatus = entry.status;
			if (
				!isDeepStrictEqual(snapshot, current) ||
				(current.github && current.github.itemId !== restId.parse(raw).id)
			) {
				throw new TrackingError(
					"GitHub item changed during sync. Read it again before retrying.",
				);
			}
			const preservePull =
				item.kind === "pull_request" && preservePullLifecycle;
			if (
				!preservePull &&
				item.kind === "pull_request" &&
				current.merged !== desired.merged
			)
				throw new TrackingError(
					"Merge the PR through the authorized delivery workflow before recording it as merged.",
				);
			const payload = fields(item, desired, external);
			const changed = {
				...(desired.assignees !== undefined &&
					!isDeepStrictEqual(current.assignees, desired.assignees) && {
						assignees: payload.assignees,
					}),
				...(current.body !== desired.body &&
					(item.kind !== "milestone"
						? { body: payload.body }
						: { description: payload.description })),
				...(current.milestone !== desired.milestone && {
					milestone: payload.milestone,
				}),
				...(desired.dueDate !== undefined &&
					current.dueDate !== desired.dueDate && { due_on: payload.due_on }),
				...(desired.labels !== undefined &&
					!isDeepStrictEqual(current.labels, desired.labels) && {
						labels: payload.labels,
					}),
				...(!preservePull &&
					current.state !== desired.state && { state: desired.state }),
				...(current.state !== desired.state &&
					item.kind === "issue" && {
						state_reason: desired.state === "open" ? "reopened" : "completed",
					}),
				...(current.title !== desired.title && { title: desired.title }),
			};
			if (item.kind !== "pull_request") {
				if (Object.keys(changed).length) {
					await checkWrite();
					await api("PATCH", endpoint, changed);
				}
			} else {
				if (!preservePull && current.draft !== desired.draft) {
					const id = z
						.object({ node_id: z.string().min(1) })
						.parse(raw).node_id;
					const action = desired.draft
						? "convertPullRequestToDraft"
						: "markPullRequestReadyForReview";
					await checkWrite();
					const result = await api("POST", "graphql", {
						query: `mutation($id: ID!) { ${action}(input:{pullRequestId:$id}) { pullRequest { id } } }`,
						variables: { id },
					});
					const data = z
						.object({
							data: z.record(
								z.string(),
								z.object({ pullRequest: z.object({ id: z.string() }) }),
							),
						})
						.parse(result).data;
					if (data[action]?.pullRequest.id !== id)
						throw new TrackingError(
							"GitHub did not confirm the selected PR draft transition.",
						);
				}
				const { assignees, labels, milestone, ...pull } = changed;
				if (Object.keys(pull).length) {
					await checkWrite();
					await api("PATCH", endpoint, pull);
				}
				if (
					assignees !== undefined ||
					labels !== undefined ||
					milestone !== undefined
				) {
					await checkWrite();
					await api("PATCH", `repos/${repo}/issues/${remoteKey}`, {
						assignees,
						labels,
						milestone,
					});
				}
			}
			if (
				entry &&
				desired.providerStatus === statusFor(item) &&
				desired.providerStatus !== entry.status
			) {
				await entry.update(checkWrite);
			}
		},
		async verify() {
			repositoryId = await githubRepositoryId(root, repo);
		},
	};
}
