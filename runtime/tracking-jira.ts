import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { planningStage } from "@umpire/contracts/tracking-plan";
import type {
	jiraOptions,
	SyncSettings,
} from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { currentRecordName } from "./delivery/pr-checks.mjs";
import { jiraDocument, readJiraDescription } from "./jira-description.ts";
import { runProcess } from "./process.ts";
import { committerIdentity } from "./tracking-identity.ts";
import {
	type Item,
	type Snapshot,
	type TrackingActor,
	TrackingError,
} from "./tracking-store.ts";
import type { TrackerAdapter } from "./tracking-sync.ts";

const key = z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9]\d*$/);
const id = z.string().regex(/^[1-9]\d*$/);
const identity = z.object({ id, key });
const jiraCreator = z.object({
	accountId: z.string().min(1),
	accountType: z.string().optional(),
	emailAddress: z.string().nullish(),
});
const fields = z.object({
	assignee: z.object({ accountId: z.string() }).nullish(),
	creator: jiraCreator.nullish(),
	description: z.unknown(),
	issuetype: z.object({ name: z.string() }),
	labels: z.array(z.string()),
	parent: identity.nullish(),
	project: z.object({ key: z.string() }),
	status: z.object({
		name: z.string().min(1).optional(),
		statusCategory: z.object({ key: z.string() }),
	}),
	summary: z.string(),
});
const jiraItem = identity.extend({ fields });
const bulk = z.object({ successCount: z.literal(1), totalCount: z.literal(1) });

const labelPrefixes = [currentRecordName, "umpire"];
const recordLabel = new RegExp(
	`^(?:${labelPrefixes.join("|")})-[\\da-f-]{36}$`,
	"i",
);

function markers(item: Item) {
	return labelPrefixes.map((prefix) => `${prefix}-${item.id}`);
}

function native(item: Item) {
	const { assignments, labels } = item.planning ?? {};
	return {
		...(assignments?.jira !== undefined && {
			assignees: assignments.jira ? [assignments.jira] : [],
		}),
		...(labels?.every((value) =>
			/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(value),
		) && {
			labels: [...labels].sort(),
		}),
	};
}

async function withDescription<T>(
	body: string,
	planId: string | undefined,
	operation: (path: string) => Promise<T>,
) {
	const directory = await mkdtemp(join(tmpdir(), "umpire-jira-"));
	try {
		const path = join(directory, "description.json");
		await writeFile(path, JSON.stringify(jiraDocument(body, planId)), {
			mode: 0o600,
		});
		return await operation(path);
	} finally {
		await rm(directory, { force: true, recursive: true });
	}
}

export async function jiraAuthStatus(root: string, site: string) {
	const output = await runProcess("acli", ["jira", "auth", "status"], {
		cwd: root,
		timeoutMs: 15_000,
	});
	const sites = [...output.matchAll(/^\s*Site:\s*(\S+)\s*$/gm)];
	if (sites.length !== 1 || sites[0]?.[1]?.toLowerCase() !== site)
		throw new TrackingError(
			"Active ACLI Jira site does not match the selected destination.",
		);
	return output;
}

export function jiraOperatorEmail(status: string) {
	const emails = [...status.matchAll(/^\s*Email:\s*(\S+)\s*$/gim)];
	return emails.length === 1 ? emails[0][1].toLowerCase() : undefined;
}

export function jiraAdapter(
	root: string,
	options: z.infer<typeof jiraOptions>,
	stages?: SyncSettings["stages"],
): TrackerAdapter {
	const mapsStages = stages && Object.keys(stages).length > 0;
	const localStage = (item: Item) =>
		item.state === "closed" ? "done" : (item.planning?.stage ?? "backlog");
	const workType = (item: Item) =>
		item.kind === "milestone" ? options.milestoneType : options.issueType;
	const externalTypes = new Map<string, string>();
	let operatorEmail: string | undefined;
	async function auth(confirmOperator: boolean, expectedEmail = operatorEmail) {
		const output = await jiraAuthStatus(root, options.site);
		if (confirmOperator) {
			const email = (
				expectedEmail ?? (await committerIdentity(root))?.email
			)?.toLowerCase();
			if (!email || jiraOperatorEmail(output) !== email)
				throw new TrackingError(
					"The signed-in Jira account must match the Git committer email before publication.",
				);
			return email;
		}
	}
	async function jira(
		args: string[],
		beforeDispatch?: () => void,
		confirmOperator = false,
	) {
		await auth(Boolean(beforeDispatch) || confirmOperator);
		beforeDispatch?.();
		const output = await runProcess("acli", ["jira", ...args, "--json"], {
			cwd: root,
			timeoutMs: 30_000,
		});
		return JSON.parse(output) as unknown;
	}
	async function view(remoteKey: string) {
		const actual = jiraItem.parse(
			await jira([
				"workitem",
				"view",
				key.parse(remoteKey),
				"--fields",
				"project,issuetype,summary,description,status,parent,labels,assignee,creator",
			]),
		);
		if (
			actual.key !== remoteKey ||
			actual.fields.project.key !== options.project
		) {
			throw new TrackingError(
				"Jira item does not match the selected project and key.",
			);
		}
		return actual;
	}
	async function confirmCreation(actual: z.infer<typeof jiraItem>) {
		const creator = actual.fields.creator;
		const rejected = new TrackingError(
			"Jira did not confirm the human creator of the pending record.",
		);
		if (
			!creator ||
			(creator.accountType && creator.accountType !== "atlassian")
		)
			throw rejected;
		if (creator.emailAddress) {
			if (creator.emailAddress.toLowerCase() !== (await auth(true)))
				throw rejected;
			return;
		}
		// Jira can hide email addresses. Have Jira compare the immutable creator to the authenticated account.
		const confirmed = z
			.array(identity.extend({ fields: z.object({ creator: jiraCreator }) }))
			.safeParse(
				await jira(
					[
						"workitem",
						"search",
						"--jql",
						`key = "${actual.key}" AND creator = currentUser()`,
						"--fields",
						"key,creator",
						"--limit",
						"2",
					],
					undefined,
					true,
				),
			);
		const match =
			confirmed.success && confirmed.data.length === 1
				? confirmed.data[0]
				: undefined;
		if (
			match?.id !== actual.id ||
			match.key !== actual.key ||
			match.fields.creator.accountId !== creator.accountId
		)
			throw rejected;
	}
	async function identified(item: Item, remoteKey: string, external = false) {
		const actual = await view(remoteKey);
		if (
			(!external &&
				actual.fields.labels.filter((label) => markers(item).includes(label))
					.length !== 1) ||
			(external &&
				actual.fields.labels.some(
					(label) => recordLabel.test(label) && !markers(item).includes(label),
				)) ||
			actual.fields.issuetype.name !==
				((external && externalTypes.get(item.id)) || workType(item))
		) {
			throw new TrackingError(
				"Jira issue identity or type no longer matches its local binding.",
			);
		}
		return actual;
	}
	let verifiedParent: { key: string; id: string } | undefined;
	const legacyDescriptions = new WeakSet<Snapshot>();
	return {
		async create(item, desired, beforeDispatch) {
			const args = [
				"workitem",
				"create",
				"--project",
				options.project,
				"--type",
				workType(item),
				"--summary",
				desired.title,
				"--label",
				[markers(item)[0], ...(desired.labels ?? [])].join(","),
			];
			const assignee =
				desired.assignees === undefined && item.kind === "issue"
					? "@me"
					: desired.assignees?.[0];
			if (assignee) args.push("--assignee", assignee);
			if (desired.milestone) {
				if (verifiedParent?.key !== desired.milestone) {
					throw new TrackingError(
						"Jira parent does not match the linked local milestone.",
					);
				}
				args.push("--parent", verifiedParent.id);
			}
			return withDescription(desired.body, item.id, async (path) => {
				return z
					.object({ key })
					.parse(
						await jira([...args, "--description-file", path], beforeDispatch),
					).key;
			});
		},
		defaultAssigneeOnCreate: true,
		async find(item) {
			const matches = z.array(z.object({ key })).parse(
				await jira([
					"workitem",
					"search",
					"--jql",
					`project = "${options.project}" AND labels in (${markers(item)
						.map((label) => `"${label}"`)
						.join(", ")})`,
					"--fields",
					"key,summary,status,labels",
					"--limit",
					"2",
				]),
			);
			if (matches.length > 1)
				throw new TrackingError(
					"Multiple Jira issues carry this local identity.",
				);
			return matches[0]?.key;
		},
		native(item) {
			const status =
				item.kind === "issue" ? stages?.[localStage(item)] : undefined;
			return { ...native(item), ...(status && { providerStatus: status }) };
		},
		needsBodyRefresh: (snapshot) => legacyDescriptions.has(snapshot),
		publicationContext: (item, payload, external) => ({
			description: jiraDocument(payload.body, external ? undefined : item.id),
			options,
			stages,
		}),
		async read(item, remoteKey, external, confirmCreator, bodies) {
			const record = await identified(item, remoteKey, external);
			if (confirmCreator) await confirmCreation(record);
			const actual = record.fields;
			if (mapsStages && item.kind === "issue" && !actual.status.name)
				throw new TrackingError(
					"Jira did not return the task's workflow status name.",
				);
			const { body, legacy } = readJiraDescription(
				actual.description,
				external ? undefined : item.id,
				bodies?.previous,
				bodies?.desired,
				bodies?.allowLegacy,
			);
			const snapshot: Snapshot = {
				assignees: actual.assignee ? [actual.assignee.accountId] : [],
				body,
				labels: actual.labels
					.filter((label) => !markers(item).includes(label))
					.sort(),
				milestone: actual.parent?.key ?? null,
				...(external && { providerType: actual.issuetype.name }),
				...(mapsStages &&
					item.kind === "issue" && { providerStatus: actual.status.name }),
				state: actual.status.statusCategory.key === "done" ? "closed" : "open",
				title: actual.summary,
			};
			if (legacy) legacyDescriptions.add(snapshot);
			return snapshot;
		},
		root,
		async selfAssignee(_item: Item, remoteKey: string, current: Snapshot) {
			const [accountId] = current.assignees ?? [];
			if (!accountId || current.assignees?.length !== 1) return;
			const actual = await view(remoteKey);
			if (actual.fields.assignee?.accountId !== accountId) return;
			const matches = z
				.array(
					identity.extend({
						fields: z.object({ assignee: fields.shape.assignee }),
					}),
				)
				.parse(
					await jira(
						[
							"workitem",
							"search",
							"--jql",
							`key = "${actual.key}" AND assignee = currentUser()`,
							"--fields",
							"key,assignee",
							"--limit",
							"2",
						],
						undefined,
						true,
					),
				);
			const match = matches.length === 1 ? matches[0] : undefined;
			if (
				match?.id === actual.id &&
				match.key === actual.key &&
				match.fields.assignee?.accountId === accountId
			)
				return accountId;
		},
		stageFromStatus(status, item) {
			if (!stages || item.kind !== "issue") return;
			const current = localStage(item);
			if (stages[current] === status) return current;
			const matches = [...planningStage.options, "done" as const].filter(
				(stage) => stages[stage] === status,
			);
			return matches.length === 1 ? matches[0] : undefined;
		},
		supportsExternalBinding: true,
		target: `jira:${options.site}/${options.project}`,
		async update(
			item,
			remoteKey,
			current,
			desired,
			external,
			beforeDispatch?: () => void,
			refreshBody = false,
		) {
			const fresh = await this.read(item, remoteKey, external, false, {
				allowLegacy: legacyDescriptions.has(current),
				desired,
				previous: current,
			});
			if (
				!isDeepStrictEqual(fresh, current) ||
				legacyDescriptions.has(fresh) !== legacyDescriptions.has(current)
			)
				throw new TrackingError(
					"Jira item changed during sync. Read it again before retrying.",
				);
			if (current.milestone !== desired.milestone) {
				throw new TrackingError(
					"ACLI cannot change an existing Jira parent. Set the parent in Jira, then retry sync.",
				);
			}
			if (
				desired.providerStatus &&
				desired.providerStatus === current.providerStatus &&
				desired.state !== current.state
			)
				throw new TrackingError(
					"The mapped Jira status has the wrong open or done category.",
				);
			const edit = ["workitem", "edit", "--key", key.parse(remoteKey), "--yes"];
			const start = edit.length;
			if (current.title !== desired.title)
				edit.push("--summary", desired.title);
			if (
				desired.assignees &&
				current.assignees?.[0] !== desired.assignees[0]
			) {
				if (desired.assignees[0]) edit.push("--assignee", desired.assignees[0]);
				else edit.push("--remove-assignee");
			}
			if (desired.labels) {
				const add = desired.labels.filter(
					(label) => !current.labels?.includes(label),
				);
				const remove =
					current.labels?.filter((label) => !desired.labels?.includes(label)) ??
					[];
				if (add.length) edit.push("--labels", add.join(","));
				if (remove.length) edit.push("--remove-labels", remove.join(","));
			}
			const editBody = current.body !== desired.body || refreshBody;
			if (editBody) {
				await withDescription(
					desired.body,
					external ? undefined : item.id,
					async (path) => {
						bulk.parse(
							await jira(
								[...edit, "--description-file", path],
								beforeDispatch,
								true,
							),
						);
					},
				);
			} else if (edit.length > start) {
				bulk.parse(await jira(edit, beforeDispatch, true));
			}
			const status =
				desired.providerStatus ??
				(desired.state === "closed"
					? options.closedStatus
					: options.openStatus);
			if (
				desired.providerStatus
					? desired.providerStatus !== current.providerStatus
					: current.state !== desired.state
			) {
				if (current.providerStatus && (editBody || edit.length > start)) {
					const { fields } = await identified(item, remoteKey, external);
					const assignees = fields.assignee ? [fields.assignee.accountId] : [];
					const expected = desired.assignees ?? current.assignees;
					const assignmentMatches =
						expected?.[0] === "@me"
							? Boolean(
									await this.selfAssignee?.(item, remoteKey, {
										...current,
										assignees,
									}),
								)
							: isDeepStrictEqual(assignees, expected);
					if (
						fields.status.name !== current.providerStatus ||
						(fields.status.statusCategory.key === "done") !==
							(current.state === "closed") ||
						!assignmentMatches
					)
						throw new TrackingError(
							"Jira status or assignment changed before the transition. Sync again.",
						);
				}
				bulk.parse(
					await jira(
						[
							"workitem",
							"transition",
							"--key",
							key.parse(remoteKey),
							"--status",
							status,
							"--yes",
						],
						beforeDispatch,
						true,
					),
				);
			}
		},
		useExternalType(id, type) {
			externalTypes.set(id, type);
		},
		async validateParent(item, remoteKey, external) {
			verifiedParent = await identified(item, remoteKey, external);
		},
		async verify() {
			const project = z
				.object({ key: z.string() })
				.parse(await jira(["project", "view", "--key", options.project]));
			if (project.key !== options.project)
				throw new TrackingError(
					"Jira project identity does not match the selected destination.",
				);
		},
		async verifyOperator(actor: TrackingActor) {
			if (!actor.email)
				throw new TrackingError(
					"Configure the human operator's Git email before publishing to Jira.",
				);
			operatorEmail = await auth(true, actor.email);
		},
	};
}
