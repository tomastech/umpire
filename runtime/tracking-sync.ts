import { isDeepStrictEqual } from "node:util";
import { planningBody } from "@umpire/contracts/tracking-plan";
import { assertPublishable } from "./publication.ts";
import {
	needsVerifiedUploads,
	uploadedBody,
	type VerifiedUploads,
} from "./tracking-attachments.ts";
import { committerIdentity } from "./tracking-identity.ts";
import {
	changedFields,
	incomingPatch,
	type Resolution,
	requireReview,
	syncFields,
} from "./tracking-review.ts";
import {
	type Item,
	type Snapshot,
	type TrackingActor,
	TrackingError,
	type TrackingStore,
} from "./tracking-store.ts";

export interface TrackerAdapter {
	publicationContext?(
		item: Item,
		payload: Snapshot,
		external: boolean,
	): unknown;
	target: string;
	root: string;
	verify(): Promise<void>;
	find(item: Item): Promise<string | undefined>;
	defaultAssigneeOnCreate?: boolean;
	preservePullLifecycle?: boolean;
	stageFromStatus?(status: string, item: Item): string | undefined;
	assertSyncAllowed?(): void;
	useExternalType?(id: string, type: string): void;
	native?(
		item: Item,
	): Pick<Snapshot, "assignees" | "dueDate" | "labels" | "providerStatus">;
	needsBodyRefresh?(current: Snapshot): boolean;
	read(
		item: Item,
		key: string,
		external?: boolean,
		confirmCreator?: boolean,
		bodies?: { previous?: Snapshot; desired: Snapshot; allowLegacy?: boolean },
	): Promise<Snapshot>;
	supportsExternalBinding?: boolean;
	operator?(actor?: TrackingActor): Promise<string>;
	verifyOperator?(actor: TrackingActor): Promise<void>;
	selfAssignee?(
		item: Item,
		key: string,
		current: Snapshot,
	): Promise<string | undefined>;
	validateParent?(item: Item, key: string, external?: boolean): Promise<void>;
	create(
		item: Item,
		desired: Snapshot,
		beforeDispatch: () => void,
	): Promise<string>;
	update(
		item: Item,
		key: string,
		current: Snapshot,
		desired: Snapshot,
		external?: boolean,
		beforeDispatch?: () => void,
		refreshBody?: boolean,
	): Promise<void>;
}

function matches(current: Snapshot, desired: Snapshot) {
	return syncFields.every(
		(field) =>
			desired[field] === undefined ||
			isDeepStrictEqual(current[field], desired[field]),
	);
}

export async function synchronize(
	store: TrackingStore,
	id: string,
	remote: TrackerAdapter,
	actor: TrackingActor,
	{
		retryCreate = false,
		reviewed,
		expectedRevision,
		verifiedUploads,
		resolution,
		externalKey,
		createdHere = false,
		manageExisting = false,
		readOnly = false,
	}: {
		retryCreate?: boolean;
		reviewed?: string;
		expectedRevision?: number;
		verifiedUploads?: VerifiedUploads;
		resolution?: Resolution;
		externalKey?: string;
		createdHere?: boolean;
		manageExisting?: boolean;
		readOnly?: boolean;
	} = {},
) {
	const unlock = store.lock(id, remote.target);
	try {
		let item = store.get(id);
		if (expectedRevision !== undefined && item.revision !== expectedRevision)
			throw new TrackingError("This task changed. Refresh it before syncing.");
		let binding = store.binding(id, remote.target);
		if (
			verifiedUploads &&
			(!createdHere ||
				!externalKey ||
				!remote.target.startsWith("github:") ||
				!item.pullRequest?.draft ||
				item.state !== "open" ||
				store.show(id).bindings.length)
		)
			throw new TrackingError(
				"Verified uploads require an open, unbound local PR draft.",
			);
		if (binding?.external && binding.snapshot.providerType)
			remote.useExternalType?.(id, binding.snapshot.providerType);
		if (
			externalKey &&
			(!remote.supportsExternalBinding ||
				(binding && binding.key !== externalKey))
		)
			throw new TrackingError(
				"Select a supported provider and a record without a different binding.",
			);
		if (resolution && !binding?.review)
			throw new TrackingError("No held review matches this resolution.");
		if (readOnly && binding && !binding.external)
			throw new TrackingError(
				"Use --read-only with an existing external record.",
			);
		if (externalKey && binding && !createdHere && !manageExisting) {
			if (readOnly) {
				store.stopManaging(id, remote.target, externalKey, actor);
				return { id, key: externalKey, readOnly: true, target: remote.target };
			}
			await remote.verify();
			await remote.read(item, externalKey, binding.external, binding.pending, {
				desired: binding.snapshot,
				previous: binding.snapshot,
			});
			return { id, key: externalKey, target: remote.target };
		}
		const management =
			binding?.external && binding.key
				? store.existingManagement(id, remote.target, binding.key, actor)
				: undefined;
		if (binding?.external && !externalKey && !management)
			throw new TrackingError(
				"This existing record is read-only. To manage it, bind the selected key with --manage-existing.",
			);
		const local = store.show(id).local;
		if (
			((!binding || binding.pending) && !externalKey && local?.creatorEmail) ||
			createdHere
		) {
			const identity = await committerIdentity(remote.root);
			if (
				!local?.creatorEmail ||
				identity?.email.toLowerCase() !== local.creatorEmail.toLowerCase() ||
				actor.email?.toLowerCase() !== local.creatorEmail.toLowerCase()
			)
				throw new TrackingError(
					"The current Git committer differs from the recorded creator. Switch to that identity before publication.",
				);
		}
		const provider = remote.target.startsWith("github:") ? "github" : "jira";
		const authority = store.syncAuthority(id, actor, provider);
		if (authority === "released" && (!binding || externalKey || resolution))
			throw new TrackingError(
				"A released task can only clear its existing provider assignment.",
			);
		function beforeDispatch() {
			remote.assertSyncAllowed?.();
			if (store.get(id).revision !== item.revision)
				throw new TrackingError(
					"Local record changed while syncing. Retry sync.",
				);
			if (store.syncAuthority(id, actor, provider) !== authority)
				throw new TrackingError(
					"Task ownership changed while syncing. Retry sync.",
				);
		}
		const external = binding ? binding.external === true : !!externalKey;
		const verifiedAssignee = await remote.operator?.(actor);
		await remote.verifyOperator?.(actor);
		let defaultAssignee =
			item.kind === "milestone" ? undefined : verifiedAssignee;
		if (authority === "observed") {
			const account = item.planning?.assignments?.[provider];
			if (
				(externalKey && !manageExisting) ||
				resolution ||
				retryCreate ||
				!binding?.key ||
				binding.pending ||
				binding.review ||
				!account ||
				!isDeepStrictEqual(binding.snapshot.assignees, [account])
			)
				throw new TrackingError(
					"Claim this task as its operator before syncing it.",
				);
			await remote.verify();
			const current = await remote.read(
				item,
				binding.key,
				binding.external,
				false,
				{ desired: binding.snapshot, previous: binding.snapshot },
			);
			const observedOperator =
				verifiedAssignee ??
				(await remote.selfAssignee?.(item, binding.key, current));
			if (
				observedOperator !== account ||
				!isDeepStrictEqual(current.assignees, [account])
			)
				throw new TrackingError(
					"The provider shows another assignee. The task is read-only.",
				);
			store.adoptProviderAssignment(
				id,
				item.revision,
				actor,
				provider,
				account,
			);
			if (manageExisting)
				store.allowExisting(id, remote.target, binding.key, actor);
			return { adopted: true, id, key: binding.key, target: remote.target };
		}
		function desiredSnapshot(): Snapshot {
			const { body, milestone, planning, state, title } = item;
			let parent: string | null = null;
			if (milestone) {
				const binding = store.binding(milestone, remote.target);
				if (!binding?.key || binding.pending) {
					throw new TrackingError(
						"Sync the linked milestone to this destination first.",
					);
				}
				parent = binding.key;
			}
			return {
				...((!external || management === "claim") &&
					defaultAssignee && { assignees: [defaultAssignee] }),
				...remote.native?.(item),
				body: external
					? body
					: planningBody(body, planning, (id) => {
							const entry = store.binding(id, remote.target);
							return entry?.key && !entry.pending ? entry.key : id;
						}),
				milestone: parent,
				...(item.kind === "pull_request" && {
					draft: item.pullRequest?.draft ?? false,
					merged: item.pullRequest?.merged ?? false,
				}),
				state,
				title,
			};
		}
		const preserveLifecycle =
			item.kind === "pull_request" && remote.preservePullLifecycle;
		function keepPullLifecycle(snapshot: Snapshot, current: Snapshot) {
			if (preserveLifecycle)
				Object.assign(snapshot, {
					draft: current.draft,
					merged: current.merged,
					state: current.state,
				});
		}
		function checkPublication(payload: Snapshot, key?: string) {
			assertPublishable(
				{
					branch: item.pullRequest,
					context: remote.publicationContext?.(item, payload, external),
					id,
					key,
					payload,
					revision: item.revision,
					target: remote.target,
				},
				reviewed,
			);
		}
		let desired = desiredSnapshot();
		await remote.verify();
		if (item.milestone && desired.milestone) {
			const entry = store.get(item.milestone);
			const parentBinding = store.binding(entry.id, remote.target);
			if (parentBinding?.external && parentBinding.snapshot.providerType)
				remote.useExternalType?.(entry.id, parentBinding.snapshot.providerType);
			if (remote.validateParent)
				await remote.validateParent(
					entry,
					desired.milestone,
					parentBinding?.external,
				);
			else await remote.read(entry, desired.milestone, parentBinding?.external);
		}

		if (externalKey) {
			if (verifiedUploads)
				desired.body = uploadedBody(item.body, verifiedUploads);
			const current = await remote.read(item, externalKey, true, createdHere, {
				desired,
				previous: binding?.snapshot,
			});
			if (
				createdHere &&
				(!verifiedAssignee ||
					!isDeepStrictEqual(current.assignees, [verifiedAssignee]))
			)
				throw new TrackingError(
					"Confirm the new pull request's assignee before binding it.",
				);
			const manageAs = createdHere || manageExisting ? actor : undefined;
			if (binding) {
				if (createdHere && binding.review)
					throw new TrackingError(
						"Resolve the held pull request fields before confirming this binding.",
					);
				if (
					binding.external &&
					current.providerType &&
					!binding.snapshot.providerType
				)
					store.record(
						id,
						remote.target,
						{
							...binding,
							snapshot: {
								...binding.snapshot,
								providerType: current.providerType,
							},
						},
						manageAs,
					);
				else if (manageAs && binding.external)
					store.allowExisting(id, remote.target, externalKey, actor);
				return { id, key: externalKey, target: remote.target };
			}
			if (remote.selfAssignee)
				defaultAssignee = await remote.selfAssignee(item, externalKey, current);
			keepPullLifecycle(desired, current);
			if (current.providerType) desired.providerType = current.providerType;
			if (current.assignees)
				desired.assignees ??=
					defaultAssignee && current.assignees.includes(defaultAssignee)
						? [defaultAssignee]
						: [];
			const selected = {
				...(defaultAssignee && { defaultAssignee }),
				external: true,
				key: externalKey,
				pending: false,
				snapshot: desired,
			};
			const fields = changedFields(current, desired, desired, false);
			if (
				createdHere &&
				!verifiedUploads &&
				desired.draft &&
				fields.length === 1 &&
				fields[0] === "draft"
			)
				throw new TrackingError(
					"GitHub is already ready for review. Confirm the transition and align the local draft before binding.",
				);
			const needsUploads =
				createdHere &&
				!verifiedUploads &&
				desired.draft &&
				fields.includes("body") &&
				fields.every((field) => field === "body" || field === "draft") &&
				needsVerifiedUploads(desired.body, current.body);
			if (
				(verifiedUploads || needsUploads) &&
				!current.draft &&
				current.state === "open"
			)
				throw new TrackingError(
					"GitHub is already ready for review. Only if authorized, return the PR to draft before retrying --verified-attachments.",
				);
			if (needsUploads)
				throw new TrackingError(
					"Verify the uploaded screenshots and retry track bind --created-here --verified-attachments FILE while the PR is a draft.",
				);
			if (
				verifiedUploads &&
				(fields.length || !current.draft || current.state !== "open")
			)
				throw new TrackingError(
					"GitHub must still match the reviewed draft with only the verified image URLs replaced.",
				);
			if (fields.length)
				requireReview(
					store,
					id,
					remote.target,
					selected,
					current,
					item.revision,
					fields,
					undefined,
					manageAs,
				);
			store.record(
				id,
				remote.target,
				{
					...selected,
					revision: item.revision,
					snapshot: current,
				},
				manageAs,
				{ verifiedBody: verifiedUploads ? desired.body : undefined },
			);
			return { id, key: externalKey, target: remote.target };
		}
		let key = binding?.key ?? undefined;
		let createdNow = false;
		if (binding?.pending && !key) key = await remote.find(item);
		if (authority === "owned" && retryCreate && binding?.pending && !key)
			binding = undefined;
		if (!binding) {
			binding = {
				...(defaultAssignee && { defaultAssignee }),
				key: null,
				pending: true,
				snapshot: desired,
			};
			const attempt = binding;
			if (!key) {
				if (desired.assignees?.some((account) => account !== verifiedAssignee))
					throw new TrackingError(
						"Publish a task only to your verified provider account.",
					);
				checkPublication(desired);
				key = await remote.create(item, desired, () => {
					beforeDispatch();
					store.record(id, remote.target, attempt);
				});
				createdNow = true;
			}
			store.record(id, remote.target, { ...binding, key });
		}
		if (!key) {
			throw new TrackingError(
				"A previous create is unconfirmed. Check the destination and retry sync to recover by identity.",
			);
		}

		const current = await remote.read(item, key, external, binding.pending, {
			allowLegacy:
				!!remote.needsBodyRefresh &&
				!external &&
				!store.hasRichJiraDescription(id, remote.target, key),
			desired,
			previous: binding.snapshot,
		});
		if (remote.selfAssignee && (item.kind !== "milestone" || external))
			defaultAssignee = await remote.selfAssignee(item, key, current);
		const assignedToOperator = Boolean(
			defaultAssignee &&
				isDeepStrictEqual(current.assignees, [defaultAssignee]),
		);
		const assignedElsewhere = Boolean(
			(item.kind !== "milestone" || external) &&
				current.assignees?.length &&
				!assignedToOperator,
		);
		if (authority === "released") {
			if (assignedElsewhere)
				throw new TrackingError(
					"The provider shows another assignee. The task is read-only.",
				);
			if (assignedToOperator) {
				await remote.update(
					item,
					key,
					current,
					{ ...current, assignees: [] },
					external,
					beforeDispatch,
				);
				const observed = await remote.read(item, key, external, false, {
					desired: current,
					previous: current,
				});
				if (!isDeepStrictEqual(observed.assignees, []))
					throw new TrackingError(
						"The provider did not confirm the task was unassigned.",
					);
			}
			store.record(id, remote.target, {
				...binding,
				key,
				pending: false,
				snapshot: {
					...binding.snapshot,
					assignees: [],
					...(current.github && { github: current.github }),
				},
			});
			return { id, key, target: remote.target };
		}
		if (binding.snapshot.merged && current.merged === false)
			throw new TrackingError(
				"The provider no longer confirms a previously merged PR. Inspect its identity before syncing.",
			);
		function projectAssignment(
			snapshot: Snapshot,
			pending: boolean,
			saved?: string[],
		) {
			if (
				(external && management !== "claim") ||
				snapshot.assignees !== undefined ||
				item.kind === "milestone"
			)
				return;
			if (pending && saved) snapshot.assignees = saved;
			else if (remote.selfAssignee) {
				if (pending && !defaultAssignee)
					throw new TrackingError(
						"Jira did not confirm the new task's operator assignment.",
					);
				// ACLI resolves @me when the destination has no current assignee.
				snapshot.assignees = defaultAssignee
					? [defaultAssignee]
					: assignedElsewhere
						? []
						: ["@me"];
			}
		}
		projectAssignment(desired, binding.pending, binding.snapshot.assignees);
		const baseline = binding.snapshot;
		function confirmedSnapshot(observed: Snapshot): Snapshot {
			if (!preserveLifecycle) return observed;
			// A content sync cannot acknowledge an unapplied draft or state change.
			return {
				...observed,
				draft:
					observed.draft === (item.pullRequest?.draft ?? false)
						? observed.draft
						: baseline.draft,
				state: observed.state === item.state ? observed.state : baseline.state,
			};
		}
		// Jira may assign its default until the original explicit unassign is applied.
		const allowDefaultAssignee =
			binding.pending &&
			remote.defaultAssigneeOnCreate === true &&
			binding.snapshot.assignees?.length === 0 &&
			desired.assignees?.length === 0;
		const previous: Snapshot = binding.pending
			? {
					...binding.snapshot,
					// A pending GitHub publication can have created the issue before attaching its card.
					...((provider === "github"
						? current.providerStatus === null
						: createdNow) && { providerStatus: current.providerStatus }),
					...(item.kind === "pull_request" && { assignees: [], labels: [] }),
					state: "open" as const,
				}
			: { ...binding.snapshot };
		keepPullLifecycle(previous, current);
		keepPullLifecycle(desired, current);
		// A confirmed merge supersedes pending draft or reopen edits on lifecycle sync.
		if (current.merged && !preserveLifecycle) {
			previous.merged = desired.merged;
			previous.draft = desired.draft;
			previous.state = desired.state;
		}
		const fields = changedFields(
			current,
			previous,
			desired,
			allowDefaultAssignee,
		);
		if (
			assignedElsewhere &&
			!allowDefaultAssignee &&
			!fields.includes("assignees")
		)
			fields.push("assignees");
		if (fields.length) {
			const statusOnly =
				!binding.pending &&
				!binding.review &&
				!resolution &&
				fields.every(
					(field) =>
						(field === "state" || field === "merged" || field === "draft") &&
						desired[field] === previous[field],
				);
			const selected = statusOnly
				? "remote"
				: requireReview(
						store,
						id,
						remote.target,
						{ ...binding, key },
						current,
						item.revision,
						fields,
						resolution,
					);
			if (selected === "remote") {
				const assignment = fields.includes("assignees");
				item = store.reconcile(
					id,
					item.revision,
					incomingPatch(
						store,
						item,
						remote.target,
						current,
						previous,
						fields,
						external,
						assignedToOperator ? actor.name : undefined,
						current.providerStatus
							? remote.stageFromStatus?.(current.providerStatus, item)
							: undefined,
					),
					actor,
					assignment ? (assignedToOperator ? "self" : "observed") : undefined,
				);
				if (assignment && !assignedToOperator) {
					store.record(id, remote.target, {
						...binding,
						key,
						pending: false,
						review: undefined,
						revision: item.revision,
						snapshot: confirmedSnapshot(current),
					});
					return { id, key, target: remote.target };
				}
				desired = desiredSnapshot();
				keepPullLifecycle(desired, current);
				projectAssignment(desired, binding.pending, binding.snapshot.assignees);
			}
		} else if (resolution) {
			throw new TrackingError(
				"The remote no longer matches the held review. Sync again.",
			);
		}

		let observed = current;
		const refreshBody = remote.needsBodyRefresh?.(current);
		if (refreshBody || !matches(current, desired)) {
			if (
				(assignedElsewhere && !allowDefaultAssignee) ||
				desired.assignees?.some(
					(account) => account !== defaultAssignee && account !== "@me",
				)
			)
				throw new TrackingError(
					"The provider shows another assignee. The task is read-only.",
				);
			checkPublication(desired, key);
			beforeDispatch();
			await remote.update(
				item,
				key,
				current,
				desired,
				external,
				beforeDispatch,
				refreshBody,
			);
			observed = await remote.read(item, key, external, false, {
				desired,
				previous: current,
			});
			if (desired.assignees?.[0] === "@me") {
				defaultAssignee = await remote.selfAssignee?.(item, key, observed);
				if (!defaultAssignee)
					throw new TrackingError(
						"Jira did not confirm the task's operator assignment.",
					);
				desired.assignees = [defaultAssignee];
			}
			if (remote.needsBodyRefresh?.(observed) || !matches(observed, desired)) {
				const fields = changedFields(observed, current, desired, false);
				if (fields.length)
					requireReview(
						store,
						id,
						remote.target,
						{ ...binding, key },
						observed,
						item.revision,
						fields,
					);
				throw new TrackingError(
					"The remote item did not match the local item after sync.",
				);
			}
		}
		store.record(
			id,
			remote.target,
			{
				...(defaultAssignee && { defaultAssignee }),
				...(external && { external: true }),
				key,
				pending: false,
				revision: item.revision,
				snapshot: confirmedSnapshot(observed),
			},
			undefined,
			{ richJira: !!remote.needsBodyRefresh && !external },
		);
		return { id, key, target: remote.target };
	} finally {
		unlock();
	}
}
