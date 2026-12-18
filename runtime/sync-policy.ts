import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
	githubProjectPattern,
	githubRepo,
	type SyncDestination,
	type SyncSettings,
	syncSettings,
} from "@umpire/contracts/tracking-target";
import {
	readSyncSettings,
	syncWriteGuard,
	writeSyncSettings,
} from "./preferences.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { type ProjectConfig, readConfig } from "./project-config.ts";
import { readProjectFile } from "./project-profile.ts";
import { PublicationError } from "./publication.ts";
import { githubAdapter } from "./tracking-github.ts";
import { humanCreator } from "./tracking-identity.ts";
import { jiraAdapter } from "./tracking-jira.ts";
import {
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";
import { synchronize } from "./tracking-sync.ts";

export async function syncDestinations(
	root: string,
	config: ProjectConfig | null,
	project?: string | null,
) {
	const destinations: SyncDestination[] = [];
	const jira = config?.destinations?.jira;
	if (jira)
		destinations.push({
			key: `jira:${jira.site}/${jira.project}`,
			label: `Jira · ${jira.site}/${jira.project}`,
		});
	let repo = config?.destinations?.github?.repo;
	if (!repo && config?.tracker === "github") {
		try {
			const url = (
				await runProcess("git", ["remote", "get-url", "origin"], {
					cwd: root,
					localGitOnly: true,
					maxBytes: 2048,
					timeoutMs: 5000,
				})
			).trim();
			const identity =
				/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+\/[^/]+?)\/?$/i
					.exec(url)?.[1]
					?.replace(/\.git$/i, "");
			repo = githubRepo.safeParse(identity).data;
		} catch (error) {
			if (!(error instanceof ProcessFailure)) throw error;
		}
	}
	if (repo) {
		const githubProject = (
			project === undefined && config?.tracker === "github"
				? await readProjectFile(join(root, ".umpire"), "github-project", 1024)
				: project
		)?.trim();
		if (githubProject && !githubProjectPattern.test(githubProject))
			throw new TrackingError("The configured GitHub Project URL is invalid.");
		destinations.push({
			key: `github:${repo.toLowerCase()}`,
			label: `GitHub · ${repo}`,
			...(githubProject && { githubProject }),
		});
	}
	return destinations;
}

export async function getSyncConfiguration(root: string) {
	const { primary } = await trackingSource(root);
	const settings = await readSyncSettings(primary);
	try {
		const config = await readConfig(join(primary, ".umpire"));
		return { destinations: await syncDestinations(primary, config), settings };
	} catch {
		return {
			destinations: [] as SyncDestination[],
			settings,
			unavailable: true,
		};
	}
}

export function validateSyncSettings(
	input: SyncSettings,
	destinations: SyncDestination[],
) {
	const settings = syncSettings.parse(input);
	if (settings.mode === "off") return settings;
	const destination = destinations.find((d) => d.key === settings.destination);
	if (!destination || destination.githubProject !== settings.githubProject)
		throw new TrackingError(
			"Select the current project destination before enabling sync.",
		);
	if (
		destination.key.startsWith("github:") &&
		!destination.githubProject &&
		Object.keys(settings.stages ?? {}).length
	)
		throw new TrackingError(
			"Choose a GitHub Project before mapping board statuses.",
		);
	return settings;
}

export async function saveSyncSettings(root: string, settings: SyncSettings) {
	if (settings.mode === "off") {
		const previous = await readSyncSettings(root).catch(() => ({
			mode: "off" as const,
		}));
		const next = { ...previous, mode: "off" as const };
		await writeSyncSettings(root, next);
		return { settings: next };
	}
	const { destinations } = await getSyncConfiguration(root);
	const next = validateSyncSettings(settings, destinations);
	await writeSyncSettings(root, next);
	return { settings: next };
}

export async function selectedAdapter(root: string, settings: SyncSettings) {
	const { primary } = await trackingSource(root);
	const config = await readConfig(join(primary, ".umpire"));
	validateSyncSettings(settings, await syncDestinations(primary, config));
	if (!settings.destination || settings.mode === "off")
		throw new TrackingError(
			"Sync is off for this project. Choose Manual or Automatic in Sync settings.",
		);
	const guard = await syncWriteGuard(root, settings);
	if (settings.destination.startsWith("github:"))
		return Object.assign(
			githubAdapter(
				root,
				githubRepo.parse(settings.destination.slice(7)),
				settings,
			),
			{ assertSyncAllowed: guard },
		);
	const jira = config?.destinations?.jira;
	if (!jira) throw new TrackingError("Link a Jira project before syncing.");
	return Object.assign(jiraAdapter(root, jira, settings.stages), {
		assertSyncAllowed: guard,
	});
}

async function publish(
	root: string,
	id: string,
	settings: SyncSettings,
	source: "selected" | "create" | "edit",
	expectedRevision?: number,
) {
	const store = await TrackingStore.open(root);
	try {
		const automaticEdit = source === "edit";
		if (
			automaticEdit &&
			settings.destination &&
			store.holdsLocalCreate(id) &&
			!store.binding(id, settings.destination)
		) {
			return {
				message:
					"Kept local. Bind the selected provider record or sync this task manually.",
				synced: false,
			};
		}
		const adapter = await selectedAdapter(root, settings);
		const item = store.get(id);
		if (item.kind === "pull_request" && !adapter.target.startsWith("github:")) {
			if (source !== "selected")
				return {
					message: "Kept local. Jira sync applies to issues and milestones.",
					synced: false,
				};
			throw new TrackingError(
				"Pull requests sync to GitHub. This project currently syncs to Jira.",
			);
		}
		if (
			automaticEdit &&
			item.kind === "pull_request" &&
			!store.binding(id, adapter.target)
		)
			throw new TrackingError(
				"Select this pull request to publish it, or bind its existing GitHub PR.",
			);
		if (
			automaticEdit &&
			!store.binding(id, adapter.target) &&
			store.show(id).bindings.length
		)
			throw new TrackingError(
				"This task already has another destination. Select it explicitly to publish a copy.",
			);
		const actor = await humanCreator(root, (await trackingSource(root)).git);
		const result = await synchronize(store, id, adapter, actor, {
			expectedRevision,
		});
		store.setSyncProblem(id, adapter.target);
		return {
			message: `Synced to ${result.target} (${result.key}).`,
			synced: true,
			...result,
		};
	} catch (error) {
		if (settings.destination && settings.mode !== "off")
			store.setSyncProblem(id, settings.destination, syncFailure(error));
		throw error;
	} finally {
		store.close();
	}
}

export async function syncSelected(
	root: string,
	id: string,
	expected?: { settings: SyncSettings; revision: number },
) {
	const settings = await readSyncSettings(root);
	if (expected && !isDeepStrictEqual(settings, expected.settings))
		throw new TrackingError(
			"Sync settings changed. Refresh and confirm the destination.",
		);
	return publish(root, id, settings, "selected", expected?.revision);
}

export function syncFailure(error: unknown) {
	const reason =
		error instanceof TrackingError || error instanceof PublicationError
			? error.message
			: "Check the connection and configured destination.";
	return `Saved locally. Sync pending. ${reason}`;
}

export async function getSyncProblem(root: string, id: string) {
	const settings = await readSyncSettings(root);
	if (!settings.destination || settings.mode === "off") return;
	const store = await TrackingStore.openReadOnly(
		(await trackingSource(root)).primary,
	);
	try {
		return store?.syncProblem(id, settings.destination);
	} finally {
		store?.close();
	}
}

export async function autoSyncChanged(
	root: string,
	id: string,
	created = false,
) {
	try {
		const settings = await readSyncSettings(root);
		if (settings.mode !== "automatic") return;
		return await publish(root, id, settings, created ? "create" : "edit");
	} catch (error) {
		return { message: syncFailure(error), synced: false };
	}
}
