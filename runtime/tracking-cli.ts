import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { nextFriday } from "@umpire/contracts/calendar";
import { sha } from "@umpire/contracts/contracts";
import { githubRepo, jiraOptions } from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { readSyncSettings } from "./preferences.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { projectRoot, readConfig, trackerSchema } from "./project-config.ts";
import { readBoundedText } from "./project-profile.ts";
import {
	autoSyncChanged,
	selectedAdapter,
	syncFailure,
} from "./sync-policy.ts";
import { findTasks } from "./task-discovery.ts";
import { readVerifiedAttachments } from "./tracking-attachments.ts";
import { trackingSource } from "./tracking-database.ts";
import { githubAdapter, reconcileGithubBinding } from "./tracking-github.ts";
import { humanCreator, localSession } from "./tracking-identity.ts";
import { jiraAdapter } from "./tracking-jira.ts";
import {
	type Resolution,
	screenRemoteInput,
	showSyncReview,
} from "./tracking-review.ts";
import {
	type Draft,
	draft,
	itemId,
	itemKind,
	sessionReference,
	TrackingError,
	TrackingStore,
} from "./tracking-store.ts";
import { synchronize, type TrackerAdapter } from "./tracking-sync.ts";

const rootOption = { root: { type: "string" } } as const;
const revisionOption = { "if-revision": { type: "string" } } as const;
const editOptions = {
	base: { type: "string" },
	"body-file": { type: "string" },
	draft: { type: "boolean" },
	head: { type: "string" },
	"local-only": { type: "boolean" },
	merged: { type: "boolean" },
	milestone: { type: "string" },
	"planning-file": { type: "string" },
	ready: { type: "boolean" },
	session: { type: "string" },
	state: { type: "string" },
	title: { type: "string" },
	...rootOption,
} as const;
const syncOptions = {
	"closed-status": { type: "string" },
	"created-here": { type: "boolean" },
	"issue-type": { type: "string" },
	key: { type: "string" },
	"manage-existing": { type: "boolean" },
	"milestone-type": { type: "string" },
	"open-status": { type: "string" },
	"pr-lifecycle": { type: "boolean" },
	project: { type: "string" },
	"read-only": { type: "boolean" },
	repo: { type: "string" },
	resolve: { type: "string" },
	"retry-create": { type: "boolean" },
	"review-token": { type: "string" },
	reviewed: { type: "string" },
	site: { type: "string" },
	standalone: { type: "boolean" },
	target: { type: "string" },
	...rootOption,
} as const;

async function localFields(
	values: Partial<Record<keyof typeof editOptions, string>>,
) {
	const patch: Partial<Draft> = {};
	if (values.title !== undefined)
		patch.title = draft.shape.title.parse(values.title);
	if (values.state !== undefined)
		patch.state = draft.shape.state.parse(values.state);
	if (values.milestone !== undefined)
		patch.milestone =
			values.milestone === "none" ? null : itemId.parse(values.milestone);
	if (values["body-file"] !== undefined) {
		const body = await readBoundedText(values["body-file"], 64 * 1024);
		if (body === null)
			throw new TrackingError("Tracking body file does not exist.");
		patch.body = draft.shape.body.parse(body);
	}
	if (values["planning-file"] !== undefined) {
		const raw = await readBoundedText(values["planning-file"], 32 * 1024);
		if (raw === null)
			throw new TrackingError("Tracking planning file does not exist.");
		try {
			patch.planning = draft.shape.planning.parse(JSON.parse(raw));
		} catch {
			throw new TrackingError("Invalid tracking planning file.");
		}
	}
	return patch;
}

export function worktreeCommand(args: string[]) {
	return runProcess(
		process.platform === "win32" ? "python" : "python3",
		[
			"-B",
			fileURLToPath(new URL("../scripts/worktree_cleanup.py", import.meta.url)),
			...args,
		],
		{ cwd: process.cwd(), localGitOnly: true, timeoutMs: 180000 },
	);
}

async function deliveryCheckout(root: string, primary: string, run: string) {
	const checked = z
		.object({
			branch: z.string().min(1),
			clean: z.boolean(),
			head: sha,
			repo: githubRepo,
			targetBranch: z.string().min(1),
		})
		.safeParse(
			JSON.parse(
				await worktreeCommand([
					"check",
					"--root",
					primary,
					"--path",
					root,
					"--run",
					run,
				]),
			),
		);
	if (!checked.success)
		throw new TrackingError(
			"Start or resume the recorded delivery checkout with worktree start.",
		);
	return { ...checked.data, run };
}

async function taskWork(command: "start" | "finish", args: string[]) {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		args,
		options: {
			...rootOption,
			"in-place": { type: "boolean" },
			"require-merge": { type: "boolean" },
			run: { type: "string" },
			session: editOptions.session,
			...revisionOption,
			accepted: { type: "boolean" },
			"local-only": editOptions["local-only"],
			verified: { type: "boolean" },
		},
	});
	const session = localSession(values.session)?.[0];
	if (!session)
		throw new TrackingError(
			"Supply the implementing chat with --session codex:ID, claude:ID or agent:ID.",
		);
	if (
		!values.root ||
		positionals.length !== 1 ||
		Boolean(values.run) === Boolean(values["in-place"])
	)
		throw new TrackingError(
			"Select one task, --root ABS and either --run RUN or --in-place.",
		);
	const id = itemId.parse(positionals[0]);
	const finish = command === "finish";
	const revision = Number(values["if-revision"]);
	if (
		finish
			? !values.verified ||
				!values.accepted ||
				values["require-merge"] ||
				!Number.isSafeInteger(revision) ||
				revision < 1 ||
				String(revision) !== values["if-revision"]
			: values.verified ||
				values.accepted ||
				values["if-revision"] !== undefined ||
				values["local-only"]
	)
		throw new TrackingError(
			"Use --if-revision N --verified --accepted only at completion. Set --require-merge at start.",
		);
	const root = await projectRoot(values.root);
	const source = await trackingSource(root);
	const checkout = values.run
		? await deliveryCheckout(root, source.primary, values.run)
		: undefined;
	if (!checkout && root !== source.primary)
		throw new TrackingError(
			"Select the recorded delivery run for this linked worktree.",
		);
	const actor = await humanCreator(root, source.git);
	const store = await TrackingStore.open(root);
	try {
		const task = store.implementation(
			id,
			actor,
			session,
			checkout,
			!!values["require-merge"],
			finish ? revision : undefined,
		);
		const sync =
			finish && !values["local-only"]
				? await autoSyncChanged(root, id)
				: undefined;
		return {
			branch: checkout?.branch,
			id,
			projectRoot: root,
			revision: task.revision,
			state: task.state,
			...(finish ? { showTask: { id, projectRoot: root } } : { ready: true }),
			sync,
		};
	} finally {
		store.close();
	}
}

export async function trackingCommand([command, ...args]: string[]) {
	if (command === "start" || command === "finish")
		return taskWork(command, args);
	if (command === "screen" && args.length === 0) return screenRemoteInput();
	if (
		command !== "create" &&
		command !== "claim" &&
		command !== "unassign" &&
		command !== "edit" &&
		command !== "find" &&
		command !== "list" &&
		command !== "sync" &&
		command !== "review" &&
		command !== "reconcile" &&
		command !== "bind" &&
		command !== "history" &&
		command !== "show"
	) {
		throw new TrackingError(
			"Use track create|edit|start|finish|claim|unassign|show|find|list|history|sync|bind|review|reconcile --root ABS.",
		);
	}
	const historyOptions = { ...rootOption, before: { type: "string" } } as const;
	const reconcileOptions = {
		...rootOption,
		...revisionOption,
		"archive-stale": { type: "string" },
		"confirm-current": { type: "string" },
		key: syncOptions.key,
		repo: syncOptions.repo,
	} as const;
	const bindOptions = {
		...syncOptions,
		"verified-attachments": { type: "string" },
	} as const;
	const options: Partial<
		typeof editOptions &
			typeof revisionOption &
			typeof bindOptions &
			typeof reconcileOptions &
			typeof historyOptions
	> = {
		bind: bindOptions,
		claim: rootOption,
		create: editOptions,
		edit: { ...editOptions, ...revisionOption },
		find: rootOption,
		history: historyOptions,
		list: { ...rootOption, session: editOptions.session },
		reconcile: reconcileOptions,
		review: syncOptions,
		show: rootOption,
		sync: { ...syncOptions, ...revisionOption },
		unassign: rootOption,
	}[command];
	const parsed = parseArgs({
		allowPositionals: true,
		args,
		options,
	});
	const { positionals } = parsed;
	const values = parsed.values as Partial<Record<keyof typeof options, string>>;
	const expectedRevision =
		values["if-revision"] === undefined
			? undefined
			: Number(values["if-revision"]);
	if (
		expectedRevision !== undefined &&
		(!Number.isSafeInteger(expectedRevision) ||
			expectedRevision < 0 ||
			String(expectedRevision) !== values["if-revision"])
	)
		throw new TrackingError("Choose the local revision for --if-revision.");
	const retryCreate = parsed.values["retry-create"] === true;
	if (!values.root || positionals.length !== (command === "list" ? 0 : 1)) {
		throw new TrackingError(
			"Select --root ABS and one query for find, kind for create or ID for a single record.",
		);
	}
	const root = await projectRoot(values.root);
	if (command === "find") return findTasks(root, positionals[0]);
	const session =
		command === "list"
			? sessionReference.optional().parse(values.session)
			: undefined;
	const archive = values["archive-stale"];
	const confirm = values["confirm-current"];
	const readOnlyStore =
		["list", "show", "history", "review"].includes(command) ||
		(command === "reconcile" && archive === undefined && confirm === undefined);
	const store = readOnlyStore
		? await TrackingStore.openReadOnly((await trackingSource(root)).primary)
		: await TrackingStore.open(root);
	if (!store) {
		if (command === "list") return [];
		throw new TrackingError("Unknown local item.");
	}
	try {
		if (command === "list") return store.list(-1, 0, session);
		if (command === "show") return store.show(itemId.parse(positionals[0]));
		if (command === "reconcile") {
			if (
				!values.repo ||
				!values.key ||
				(archive !== undefined && confirm !== undefined) ||
				readOnlyStore !== (expectedRevision === undefined)
			)
				throw new TrackingError(
					"Select --repo OWNER/REPO and --key NUMBER. To apply a preview, add --if-revision N and either --archive-stale DIGEST or --confirm-current DIGEST.",
				);
			return await reconcileGithubBinding(
				store,
				root,
				itemId.parse(positionals[0]),
				githubRepo.parse(values.repo),
				values.key,
				expectedRevision === undefined
					? undefined
					: {
							action:
								archive !== undefined ? "archive-stale" : "confirm-current",
							actor: await humanCreator(root, (await trackingSource(root)).git),
							digest: archive ?? confirm ?? "",
							revision: expectedRevision,
						},
			);
		}
		if (command === "history") {
			const before =
				values.before === undefined ? undefined : Number(values.before);
			if (before !== undefined && (!Number.isSafeInteger(before) || before < 1))
				throw new TrackingError("Choose a positive revision for --before.");
			return store.history(itemId.parse(positionals[0]), before);
		}
		if (command === "claim" || command === "unassign") {
			const item = store.get(itemId.parse(positionals[0]));
			const actor = await humanCreator(root, (await trackingSource(root)).git);
			const changed = store.assign(
				item.id,
				item.revision,
				command === "claim" ? actor.name : null,
				actor,
			);
			const sync = await autoSyncChanged(root, item.id);
			return sync ? { ...changed, sync } : changed;
		}
		if (command === "create" || command === "edit") {
			const fields = await localFields(values);
			const current =
				command === "edit"
					? store.get(itemId.parse(positionals[0]))
					: undefined;
			const kind = current?.kind ?? itemKind.parse(positionals[0]);
			const hasBranches =
				values.base !== undefined ||
				values.head !== undefined ||
				parsed.values.draft ||
				parsed.values.ready ||
				parsed.values.merged;
			if (hasBranches || (kind === "pull_request" && !current)) {
				if (kind !== "pull_request")
					throw new TrackingError(
						"Branch, draft and merge fields apply only to pull requests.",
					);
				if (parsed.values.draft && parsed.values.ready)
					throw new TrackingError("Choose draft or ready for review.");
				fields.pullRequest = draft.shape.pullRequest.unwrap().parse({
					...current?.pullRequest,
					base: values.base ?? current?.pullRequest?.base,
					head: values.head ?? current?.pullRequest?.head,
					...(parsed.values.draft && { draft: true }),
					...(parsed.values.ready && { draft: false }),
					...(parsed.values.merged && { draft: false, merged: true }),
				});
				if (parsed.values.merged) fields.state = "closed";
			}
			const sessions =
				kind === "milestone" ? undefined : localSession(values.session);
			let creator: Awaited<ReturnType<typeof humanCreator>> | undefined;
			if (!current && kind !== "milestone") {
				creator = await humanCreator(root, (await trackingSource(root)).git);
				const planning = fields.planning ?? {};
				if (
					(planning.owner !== undefined && planning.owner !== creator.name) ||
					Object.values(planning.assignments ?? {}).some(
						(account) => typeof account === "string",
					)
				) {
					throw new TrackingError(
						"Create the task as yourself. Use unassign to release it.",
					);
				}
				fields.planning = {
					...planning,
					dueDate:
						planning.dueDate === undefined ? nextFriday() : planning.dueDate,
					owner: creator.name,
				};
			}
			const saved = current
				? store.saveIfRevision(
						current.id,
						expectedRevision ?? current.revision,
						fields,
						{ sessions },
						kind === "milestone"
							? undefined
							: await humanCreator(root, (await trackingSource(root)).git),
					)
				: store.save(
						undefined,
						kind,
						fields,
						{
							creator: creator?.name,
							creatorEmail: creator?.email,
							sessions,
						},
						parsed.values["local-only"] === true,
					);
			const sync =
				!parsed.values["local-only"] && saved.revision !== current?.revision
					? await autoSyncChanged(root, saved.id, !current)
					: undefined;
			return sync ? { ...saved, sync } : saved;
		}
		const id = itemId.parse(positionals[0]);
		const file = values["verified-attachments"];
		const attachments =
			file === undefined ? undefined : await readVerifiedAttachments(file);
		if (
			attachments &&
			(!parsed.values["created-here"] || attachments.id !== id || !values.key)
		)
			throw new TrackingError(
				"Select the verified local PR and use track bind --created-here with its GitHub number.",
			);
		const manageExisting = parsed.values["manage-existing"] === true;
		if (manageExisting && command !== "bind")
			throw new TrackingError(
				"Use --manage-existing with track bind and the selected provider key.",
			);
		const readOnly = parsed.values["read-only"] === true;
		if (
			readOnly &&
			(command !== "bind" || manageExisting || parsed.values["created-here"])
		)
			throw new TrackingError(
				"Use --read-only by itself with track bind and a selected provider key.",
			);
		const policy = await readSyncSettings(root);
		const configured =
			command === "sync" ? await selectedAdapter(root, policy) : undefined;
		const selected = policy.mode === "off" ? undefined : policy.destination;
		const prLifecycle = parsed.values["pr-lifecycle"] === true;
		const standalone = parsed.values.standalone === true;
		if (
			(prLifecycle || standalone) &&
			(command !== "sync" ||
				policy.mode === "off" ||
				!configured?.target.startsWith("github:") ||
				store.get(id).kind !== "pull_request")
		)
			throw new TrackingError(
				"Use --pr-lifecycle or --standalone for an explicitly selected GitHub pull request in Manual or Automatic sync mode.",
			);
		if (
			(standalone || (prLifecycle && policy.mode === "automatic")) &&
			configured
		) {
			const link = store.binding(id, configured.target);
			if (!link?.key || link.pending || expectedRevision === undefined)
				throw new TrackingError(
					"Standalone and Automatic lifecycle sync require a bound GitHub PR and --if-revision.",
				);
		}
		const destinationAction = async (adapter: TrackerAdapter) => {
			if (configured && configured.target !== adapter.target)
				throw new TrackingError(
					"This task's destination differs from your sync settings.",
				);
			if (configured) adapter.assertSyncAllowed = configured.assertSyncAllowed;
			if (command === "review")
				return showSyncReview(store, id, adapter.target);
			const choice = values.resolve;
			const token = values["review-token"];
			let resolution: Resolution | undefined;
			if (choice !== undefined || token !== undefined) {
				if (
					command !== "sync" ||
					(choice !== "local" && choice !== "remote") ||
					!token
				)
					throw new TrackingError(
						"Use track sync with --resolve local|remote and the operator's --review-token.",
					);
				resolution = { choice, token };
			}
			if (command === "bind" ? !values.key : values.key !== undefined)
				throw new TrackingError(
					"Use track bind with the selected provider's --key.",
				);
			const createdHere = parsed.values["created-here"] === true;
			if (
				createdHere &&
				(command !== "bind" ||
					store.get(id).kind !== "pull_request" ||
					!adapter.target.startsWith("github:"))
			)
				throw new TrackingError(
					"Use --created-here when binding a newly published GitHub pull request.",
				);
			if (
				store.get(id).kind === "pull_request" &&
				!adapter.target.startsWith("github:")
			)
				throw new TrackingError(
					"Select GitHub to publish or synchronize a pull request.",
				);
			try {
				const result = await synchronize(
					store,
					id,
					adapter,
					await humanCreator(root, (await trackingSource(root)).git),
					{
						createdHere,
						expectedRevision: attachments?.revision ?? expectedRevision,
						externalKey: values.key,
						manageExisting,
						readOnly,
						resolution,
						retryCreate,
						reviewed: values.reviewed,
						verifiedUploads: attachments,
					},
				);
				if (configured) store.setSyncProblem(id, configured.target);
				return result;
			} catch (error) {
				if (configured)
					store.setSyncProblem(id, configured.target, syncFailure(error));
				throw error;
			}
		};

		if (
			configured &&
			!prLifecycle &&
			!standalone &&
			!values.target &&
			!values.repo &&
			!values.site &&
			!values.project &&
			!values["issue-type"] &&
			!values["milestone-type"] &&
			!values["open-status"] &&
			!values["closed-status"]
		)
			return await destinationAction(configured);
		const { primary } = await trackingSource(root);
		const config = await readConfig(join(primary, ".umpire"));
		const target = trackerSchema.parse(
			values.target ?? selected?.split(":")[0] ?? config?.tracker ?? "local",
		);
		if (target === "local")
			throw new TrackingError(
				"Choose a saved GitHub or Jira destination, or name the provider for the selected binding.",
			);
		if (target === "github") {
			const repo =
				values.repo ??
				(selected?.startsWith("github:")
					? selected.slice(7)
					: config?.destinations?.github?.repo);
			if (
				!repo ||
				values.project ||
				values.site ||
				values["issue-type"] ||
				values["milestone-type"] ||
				values["open-status"] ||
				values["closed-status"]
			) {
				throw new TrackingError(
					"GitHub sync requires --repo OWNER/REPO and uses GitHub options only.",
				);
			}
			if (
				attachments &&
				attachments.pr.toLowerCase() !==
					`https://github.com/${repo.toLowerCase()}/pull/${values.key}`
			)
				throw new TrackingError(
					"The verified uploads belong to a different pull request.",
				);
			return await destinationAction(
				githubAdapter(
					root,
					githubRepo.parse(repo),
					configured && !standalone ? policy : undefined,
					Boolean(configured) && !prLifecycle,
					attachments?.head,
					attachments?.base,
				),
			);
		}
		const defaults = config?.destinations?.jira;
		const saved =
			(!values.site || values.site.toLowerCase() === defaults?.site) &&
			(!values.project || values.project === defaults?.project)
				? defaults
				: undefined;
		const project = values.project ?? saved?.project;
		const site = values.site ?? saved?.site;
		if (!site || !project || values.repo)
			throw new TrackingError(
				"Jira sync requires --site HOST and --project KEY.",
			);
		const jira = jiraOptions.parse({
			closedStatus: values["closed-status"] ?? saved?.closedStatus,
			issueType: values["issue-type"] ?? saved?.issueType,
			milestoneType: values["milestone-type"] ?? saved?.milestoneType,
			openStatus: values["open-status"] ?? saved?.openStatus,
			project,
			site,
		});
		return await destinationAction(
			jiraAdapter(root, jira, configured ? policy.stages : undefined),
		);
	} catch (error) {
		if (error instanceof ProcessFailure) {
			throw new TrackingError(error.message);
		}
		throw error;
	} finally {
		store.close();
	}
}
