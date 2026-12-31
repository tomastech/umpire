import { createHash } from "node:crypto";
import { lstat, mkdir, readFile, realpath, rmdir } from "node:fs/promises";
import { isAbsolute, join, posix } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import type { SetupCheck } from "@umpire/contracts/setup-model";
import {
	githubProjectPattern,
	githubRepo,
	syncMode,
	syncSettings,
} from "@umpire/contracts/tracking-target";
import { modelStatus } from "./assistance-contract.ts";
import { componentWorkflow } from "./component-workflow.ts";
import { rememberDashboardProject } from "./dashboard-projects.ts";
import { dashboardSetup } from "./dashboard-setup.ts";
import { deliveryRemote } from "./delivery/flow-project.mjs";
import { githubRemoteRepository } from "./github-remote.ts";
import {
	jiraProjectQuestion,
	selectJiraProject,
} from "./jira-project-setup.ts";
import {
	effectiveActivation,
	effectiveSetting,
	readPreferences,
	readProjectActivation,
	readSyncSettings,
	writeSyncSettings,
} from "./preferences.ts";
import { runProcess } from "./process.ts";
import {
	applyGithubProject,
	gitRoot,
	planGithubProject,
	projectRoot,
	readConfig,
	SetupError,
	saveConfig,
	selectedConfig,
	setupQuestions,
	updateConfig,
} from "./project-config.ts";
import { createProjectFile, projectProfile } from "./project-profile.ts";
import {
	applySessionStart,
	planSessionStart,
	sessionStartQuestion,
} from "./session-start.ts";
import {
	saveSyncSettings,
	syncDestinations,
	validateSyncSettings,
} from "./sync-policy.ts";
import { TrackingStore, trackingSource } from "./tracking-store.ts";
import { verificationPlan } from "./verification-plan.ts";
import {
	approveWorkflows,
	claimSetupStatus,
	projectAccess,
	selectWorkflows,
	workflowQuestion,
} from "./workflow-access.ts";

const roles = [
	"scout",
	"researcher",
	"evidence-checker",
	"implementer",
	"operator",
] as const;
async function exists(path: string) {
	try {
		return await lstat(path);
	} catch (error) {
		if (error instanceof Error && "code" in error && error.code === "ENOENT")
			return null;
		throw error;
	}
}
export async function setup(
	directory: string,
	templates: string,
	apply = false,
) {
	if (!isAbsolute(directory))
		throw new Error("Explicit absolute repository required");
	const root = await realpath(directory);
	if ((await gitRoot(root)) !== root) {
		throw new Error("Repository root required");
	}
	for (const path of [join(root, ".codex"), join(root, ".codex", "agents")]) {
		const info = await exists(path);
		if (info && (!info.isDirectory() || info.isSymbolicLink()))
			throw new Error("Unsafe agent directory");
	}
	const actions = [];
	for (const role of roles) {
		const name = `umpire-${role}.toml`;
		const content = await readFile(join(templates, name), "utf8");
		const path = join(root, ".codex", "agents", name);
		const info = await exists(path);
		if (info && (!info.isFile() || info.isSymbolicLink()))
			throw new Error("Unsafe agent file");
		const previous = info ? await readFile(path, "utf8") : null;
		actions.push({
			action:
				previous === null
					? "create"
					: previous === content
						? "noop"
						: "conflict",
			content,
			name,
			path,
			sha256: createHash("sha256").update(content).digest("hex"),
		});
	}
	if (actions.some((v) => v.action === "conflict")) {
		return {
			actions: actions.map(({ name, action, sha256 }) => ({
				action,
				name,
				sha256,
			})),
			applied: false,
			blocked: true,
		};
	}
	if (apply) {
		for (const action of actions.filter((v) => v.action === "create")) {
			await createProjectFile(
				join(root, ".codex", "agents"),
				action.name,
				action.content,
			);
			if ((await readFile(action.path, "utf8")) !== action.content)
				throw new Error("Agent file readback failed");
		}
	}
	return {
		actions: actions.map(({ name, action, sha256 }) => ({
			action,
			name,
			sha256,
		})),
		applied: apply,
		blocked: false,
		notice:
			"Profiles do not grant worker/merge authority. Named-agent support is client-specific.",
	};
}
export async function runProjectSetup(
	args: string[],
	beforeApply?: () => Promise<void>,
	migrateStartup = false,
) {
	const { values } = parseArgs({
		args,
		options: {
			"allow-status-changes": { type: "boolean" },
			apply: { default: false, type: "boolean" },
			"closed-status": { type: "string" },
			dashboard: { type: "string" },
			"for-this-run": { type: "boolean" },
			"github-project": { type: "string" },
			"github-repo": { type: "string" },
			"jira-project": { type: "string" },
			"jira-site": { type: "string" },
			"open-status": { type: "string" },
			override: { type: "string" },
			repo: { type: "string" },
			review: { type: "string" },
			root: { type: "string" },
			"session-start": { type: "string" },
			"sync-destination": { type: "string" },
			"sync-github-project": { type: "string" },
			"sync-mode": { type: "string" },
			"sync-stages": { type: "string" },
			tracker: { type: "string" },
			workflows: { type: "string" },
		},
	});
	const directory = values.repo ?? values.root;
	if (!directory || (values.repo && values.root))
		throw new SetupError(
			"Choose --root ABS or --repo ABS for Codex agent profiles.",
		);
	if (!isAbsolute(directory))
		throw new SetupError("Select an absolute repository root.");
	const root = values.repo
		? await realpath(directory)
		: await projectRoot(directory);
	if (!values.apply) return run();
	const lock = join((await trackingSource(root)).primary, ".umpire-setup.lock");
	const deadline = Date.now() + 5000;
	for (;;) {
		try {
			await mkdir(lock, { mode: 0o700 });
			break;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
			if (Date.now() >= deadline)
				throw new SetupError(
					"Another setup is running. Retry after it finishes. If interrupted, verify no setup is active before removing the empty .umpire-setup.lock directory in the primary project.",
				);
			await delay(50);
		}
	}
	try {
		return await run();
	} finally {
		await rmdir(lock);
	}
	async function run() {
		if (await exists(join(root, ".umpire-starter.lock")))
			throw new SetupError(
				"Starter creation is unfinished. Repeat the same starter --apply command before running setup.",
			);
		const dashboardConnection = dashboardSetup(
			root,
			values.dashboard,
			values["allow-status-changes"],
		);
		const parent = join(root, ".umpire");
		let existing: Awaited<ReturnType<typeof readConfig>>;
		try {
			existing = await readConfig(parent);
		} catch (error) {
			if (
				values["sync-mode"] !== "off" ||
				Object.keys(values).some(
					(key) => !["root", "apply", "sync-mode"].includes(key),
				)
			)
				throw error;
			const previous = await readSyncSettings(root).catch(() => ({
				mode: "off" as const,
			}));
			const settings = values.apply
				? (await saveSyncSettings(root, { mode: "off" })).settings
				: { ...previous, mode: "off" };
			return {
				applied: !!values.apply,
				state: "needs-setup",
				sync: { destinations: [], settings, unavailable: true },
			} as const;
		}
		const personal = await readPreferences();
		const projectActivation = await readProjectActivation(root);
		const effective = {
			activation: effectiveSetting(
				undefined,
				undefined,
				personal.activation,
				"global",
			),
			review: effectiveSetting(
				values.review,
				existing?.review,
				personal.review,
				"risk-based",
			),
			tracker: effectiveSetting(
				values.tracker,
				existing?.tracker,
				undefined,
				"local",
			),
		};
		const activation = effectiveActivation(
			!!values["for-this-run"],
			projectActivation,
			personal.activation,
			existing !== null,
		);
		if (!activation.value && values.apply)
			throw new SetupError(
				"Umpire is inactive in this project. Set preferences project --root ABS --state on --apply or use --for-this-run for this request.",
			);
		const selection =
			values.tracker !== undefined ||
			values.review !== undefined ||
			values.workflows !== undefined ||
			values["jira-project"] !== undefined ||
			values["github-repo"] !== undefined ||
			(values.apply && !existing)
				? selectedConfig(effective.tracker.value, effective.review.value)
				: undefined;
		const replacing = !!(
			existing &&
			selection &&
			existing.tracker !== selection.tracker
		);
		let initialConfig = existing ?? selection ?? null;
		const change =
			existing &&
			selection &&
			(replacing || existing.review !== selection.review)
				? {
						current: { review: existing.review, tracker: existing.tracker },
						proposed: { review: selection.review, tracker: selection.tracker },
					}
				: undefined;
		if (change && existing)
			initialConfig = {
				...existing,
				...change.proposed,
				...(replacing && { workflows: [] }),
			};
		let config = await selectJiraProject(
			root,
			initialConfig,
			values["jira-site"],
			values["jira-project"],
			values["open-status"],
			values["closed-status"],
		);
		if (values["github-repo"] !== undefined) {
			if (!config || config.tracker === "jira")
				throw new SetupError(
					"Select Local or GitHub to configure a GitHub repository.",
				);
			const repo = githubRepo.parse(values["github-repo"]).toLowerCase();
			if (repo !== config.destinations?.github?.repo)
				config = {
					...config,
					destinations: { ...config.destinations, github: { repo } },
				};
		}
		const configChanged = config !== (existing ?? selection ?? null);
		const githubProject = await planGithubProject(
			parent,
			config?.tracker,
			values["github-project"],
		);
		const destinations = await syncDestinations(
			root,
			config,
			githubProject.value,
		);
		const savedSync = await readSyncSettings(root);
		const mode = syncMode
			.optional()
			.parse(values["sync-mode"] ?? (replacing ? "off" : undefined));
		const syncProject = values["sync-github-project"];
		if (
			values.apply &&
			mode &&
			mode !== "off" &&
			values["sync-destination"] === undefined
		)
			throw new SetupError(
				"Confirm the previewed destination with --sync-destination KEY.",
			);
		if (
			mode === undefined &&
			(values["sync-destination"] !== undefined ||
				syncProject !== undefined ||
				values["sync-stages"] !== undefined)
		)
			throw new SetupError(
				"Choose a sync mode when changing its destination or statuses.",
			);
		const destinationKey =
			values["sync-destination"] ??
			(replacing || savedSync.mode === "off"
				? destinations.find((d) => d.key.startsWith(`${config?.tracker}:`))?.key
				: savedSync.destination) ??
			(config?.tracker === "local" && destinations.length === 1
				? destinations[0].key
				: undefined);
		const destination = destinations.find((d) => d.key === destinationKey);
		const githubSync =
			mode && mode !== "off" && destination?.key.startsWith("github:");
		const approvedProject = syncProject ?? values["github-project"];
		if (syncProject !== undefined && !githubSync)
			throw new SetupError(
				"Select Manual or Automatic sync for a GitHub destination.",
			);
		if (githubSync && values.apply && approvedProject === undefined)
			throw new SetupError(
				"Confirm the previewed GitHub Project with --sync-github-project URL|none.",
			);
		if (
			githubSync &&
			approvedProject !== undefined &&
			approvedProject !== (destination?.githubProject ?? "none")
		)
			throw new SetupError(
				"The GitHub Project changed. Preview and confirm the destination again.",
			);
		const policy =
			mode === "off"
				? { ...savedSync, mode }
				: mode === undefined
					? savedSync
					: validateSyncSettings(
							syncSettings.parse({
								destination: destinationKey,
								githubProject: destination?.githubProject,
								mode,
								stages:
									values["sync-stages"] === undefined
										? savedSync.destination === destinationKey &&
											savedSync.githubProject === destination?.githubProject
											? savedSync.stages
											: undefined
										: JSON.parse(values["sync-stages"]),
							}),
							destinations,
						);
		if (mode && mode !== "off") {
			const { primary } = await trackingSource(root);
			if (primary !== root) {
				const shared = await readConfig(join(primary, ".umpire"));
				const available = await syncDestinations(primary, shared);
				try {
					validateSyncSettings(policy, available);
				} catch {
					throw new SetupError(
						"Match the sync destination and GitHub Project in the primary worktree before enabling sync.",
					);
				}
			}
		}
		const syncChanged =
			mode !== undefined &&
			JSON.stringify(policy) !== JSON.stringify(savedSync);

		const requested =
			values.workflows !== undefined
				? selectWorkflows(values.workflows)
				: replacing
					? []
					: undefined;
		if (requested?.includes("intake") && config?.tracker !== "github")
			throw new SetupError(
				"Use GitHub tracking for intake. With Local or Jira tracking choose --workflows delivery or none.",
			);
		if (requested?.length && !(await trackingSource(root)).git)
			throw new SetupError(
				"Select a Git checkout to enable delivery or intake.",
			);
		let profile = await projectProfile(root);
		const packaged = fileURLToPath(
			new URL("../agent-templates/", import.meta.url),
		);
		const source = fileURLToPath(new URL("../assets/agents/", import.meta.url));
		const hookPlans =
			values["session-start"] === undefined
				? migrateStartup
					? await planSessionStart(root, "on", true)
					: []
				: await planSessionStart(root, values["session-start"]);
		const startupChanged = hookPlans.some((plan) => plan.action !== "noop");
		const workflowsChanged =
			requested !== undefined &&
			!isDeepStrictEqual(existing?.workflows, requested);
		const currentAccess =
			requested?.length && !workflowsChanged
				? await projectAccess(root)
				: undefined;
		const needsApproval = currentAccess && !currentAccess.writesEnabled;
		const pending =
			configChanged ||
			workflowsChanged ||
			needsApproval ||
			syncChanged ||
			githubProject.changed ||
			startupChanged;
		const digest =
			existing && pending
				? createHash("sha256")
						.update(
							JSON.stringify({
								agents: !!values.repo,
								config,
								existing,
								githubProject,
								hookPlans,
								needsApproval,
								policy,
								requested,
								root,
								savedSync,
							}),
						)
						.digest("hex")
				: undefined;
		if (
			((values.apply && change) || values.override !== undefined) &&
			values.override !== digest
		)
			throw new SetupError(
				"Setup settings differ from the confirmed selection. Preview again, then keep the saved settings or repeat with --override DIGEST --apply.",
			);
		const agents = values.repo
			? await setup(
					root,
					(await exists(packaged)) ? packaged : source,
					values.apply,
				)
			: undefined;
		const blocked = agents?.blocked ?? false;
		const applied = values.apply && !blocked;
		if (applied && config) {
			await beforeApply?.();
			if (replacing && savedSync.mode !== "off")
				await writeSyncSettings(root, { ...savedSync, mode: "off" });
			profile = await projectProfile(root, true);
			if (!existing) {
				const saved = await saveConfig(
					parent,
					requested ? { ...config, workflows: [] } : config,
				);
				if (
					configChanged &&
					!isDeepStrictEqual(saved.destinations, config.destinations)
				)
					throw new SetupError(
						"The provider destination changed during setup. Preview and retry.",
					);
				config = saved;
			} else if (configChanged) await updateConfig(parent, existing, config);
			if (requested) {
				try {
					await approveWorkflows(root, requested, config.tracker);
				} catch {
					throw new SetupError(
						"Could not save write approval for this clone. Open its Git checkout with access to your private Umpire state directory, then repeat setup.",
					);
				}
				const selected = { ...config, workflows: requested };
				await updateConfig(parent, config, selected);
				config = selected;
			}
			await applyGithubProject(parent, githubProject);
			await applySessionStart(hookPlans);
			if (mode !== undefined) await writeSyncSettings(root, policy);
			const source = await trackingSource(root).catch(() => undefined);
			if (source) await rememberDashboardProject(source.primary);
		}
		let state = "configured";
		if (blocked) state = "conflict";
		else if (!existing && !applied)
			state = selection ? "preview" : "needs-setup";
		else if (profile.state === "preview") state = "needs-profile";
		else if (!applied && pending) state = "preview";
		const workflowAccess = config?.workflows?.length
			? (!applied && currentAccess) || (await projectAccess(root))
			: undefined;
		if (
			state === "configured" &&
			workflowAccess &&
			!workflowAccess.writesEnabled
		)
			state = "needs-workflow-access";
		if (config && requested) config = { ...config, workflows: requested };
		let claimStorage: SetupCheck | undefined;
		if (
			config?.tracker === "github" &&
			config.workflows?.length &&
			!blocked &&
			(requested?.length ||
				(!applied && migrateStartup && workflowAccess?.writesEnabled))
		) {
			const remote = deliveryRemote(root, config.destinations?.github?.repo);
			const remoteRepo = githubRemoteRepository(
				await runProcess("git", ["remote", "get-url", remote], {
					cwd: root,
					localGitOnly: true,
				}).catch(() => ""),
			);
			const repository = config.destinations?.github?.repo ?? remoteRepo;
			if (
				!remoteRepo ||
				!repository ||
				remoteRepo.toLowerCase() !== repository.toLowerCase()
			) {
				claimStorage = {
					id: "claim-storage",
					remedy: `Set ${remote} to the selected GitHub repository, then check claim storage again.`,
					required: true,
					status: "blocked",
					use: "Non-branch claims",
				};
			} else {
				const workflows = config.workflows;
				const check = (status?: "ready" | "needs-attention") =>
					claimSetupStatus(root, workflows, repository, status);
				claimStorage = {
					detail: `Applying GitHub workflows to ${repository} checks the rule blocking new umpire/claims/* branches, adds it if needed with admin access and moves released claims to Git notes refs. Active and expired claims stay in place.`,
					id: "claim-storage",
					remedy:
						"Check GitHub access. To confirm that nobody can bypass the rule, GitHub requires rule write access. Select the claim storage check and apply again.",
					required: true,
					status: "needs-attention",
					use: "Non-branch claims",
				};
				if (
					applied &&
					state === "configured" &&
					workflowAccess?.writesEnabled
				) {
					await check("needs-attention");
					try {
						const output = await runProcess(
							"bun",
							[
								"--no-env-file",
								fileURLToPath(
									new URL("../scripts/migrate_claims.mjs", import.meta.url),
								),
								"ensure",
								"--remote",
								remote,
								"--repo",
								repository,
							],
							{ cwd: root, env: { GIT_TERMINAL_PROMPT: "0" } },
						);
						if (JSON.parse(output).storage === "ready")
							claimStorage.status = await check("ready");
					} catch {
						claimStorage.status = "needs-attention";
					}
				} else if (
					workflowAccess?.writesEnabled &&
					!workflowsChanged &&
					!replacing
				) {
					claimStorage.status = await check();
				}
				if (claimStorage.status === "ready") {
					claimStorage.detail =
						"The last setup check confirmed the creation rule and non-branch storage. " +
						claimStorage.detail;
					delete claimStorage.remedy;
				}
			}
		}
		const installed = await planSessionStart(root, "off").then(
			(plans) =>
				plans
					.filter((plan) => plan.action === "remove")
					.map((plan) => plan.path),
			() => null,
		);
		const startup = effectiveSetting(
			values["session-start"],
			existing && installed ? (installed.length ? "on" : "off") : undefined,
			personal.sessionStart,
			"off",
		);
		const syncQuestion = {
			header: "Task sync",
			id: "sync-mode",
			options: [
				{
					description: "Keep all work on this machine.",
					label: "Off",
					value: "off",
				},
				{
					description: "Publish one selected task when you choose Sync.",
					label: "Manual",
					value: "manual",
				},
				{
					description:
						"Publish each new local change to the selected destination.",
					label: "Automatic",
					value: "automatic",
				},
			],
			question: "How should this project publish your local changes?",
			recommended: policy.mode,
		};
		const questions =
			state === "needs-setup"
				? [
						...setupQuestions.map((question) => ({
							...question,
							recommended: effective[question.id].value,
						})),
						{ ...sessionStartQuestion, recommended: startup.value },
						syncQuestion,
					]
				: [];
		const inventory = await componentWorkflow(root, directory ?? root);
		const listed = new Set<string>();
		for (const match of profile.content.matchAll(
			/`([^`\r\n]+)`|\]\((?:<([^>\r\n]+)>|([^)\r\n]+))\)/g,
		)) {
			if (match[1]) listed.add(posix.normalize(match[1]));
			else {
				const href = (match[2] ?? match[3]).split("#")[0];
				if (
					href &&
					!href.startsWith("/") &&
					!/^[a-z][a-z0-9+.-]*:/i.test(href)
				) {
					try {
						listed.add(
							posix.normalize(posix.join(".umpire", decodeURIComponent(href))),
						);
					} catch {
						/* Preserve malformed links for the author. */
					}
				}
			}
		}
		const profileRefresh = {
			additions: Object.values(inventory.sources)
				.flat()
				.filter((path) => !listed.has(path)),
			incomplete: inventory.incomplete,
		};
		const sessionStart = {
			files: hookPlans.map(({ path, action }) => ({ action, path })),
			installed,
			question: { ...sessionStartQuestion, recommended: startup.value },
			syncQuestion,
		};
		const previousProject = githubProject.previous?.trim();
		const settings = (next: boolean) => ({
			...(next ? change?.proposed : change?.current),
			...(workflowsChanged && {
				workflows: next ? requested : (existing?.workflows ?? null),
			}),
			...(needsApproval && { writesEnabled: next }),
			...(!isDeepStrictEqual(existing?.destinations, config?.destinations) && {
				destinations: next
					? config?.destinations
					: (existing?.destinations ?? {}),
			}),
			...(githubProject.changed && {
				githubProject: next
					? githubProject.value
					: previousProject && githubProjectPattern.test(previousProject)
						? previousProject
						: null,
			}),
			...(syncChanged && { sync: next ? policy : savedSync }),
			...(startupChanged && {
				sessionStart: next
					? (values["session-start"] ?? "on")
					: installed?.length
						? "on"
						: "off",
			}),
		});
		const confirmations = [
			mode &&
				mode !== "off" &&
				values["sync-destination"] === undefined &&
				`--sync-destination ${policy.destination}`,
			githubSync &&
				approvedProject === undefined &&
				`--sync-github-project ${destination?.githubProject ?? "none"}`,
			`--override ${digest} --apply`,
		]
			.filter(Boolean)
			.join(" ");
		let pendingActions: number | null = 0;
		if (activation.value) {
			try {
				const store = await TrackingStore.openReadOnly(
					(await trackingSource(root)).primary,
				);
				try {
					pendingActions = store?.actions().actions.length ?? 0;
				} finally {
					store?.close();
				}
			} catch {
				pendingActions = null;
			}
		}
		return {
			...agents,
			applied,
			blocked,
			pendingActions,
			...(claimStorage && { claimStorage }),
			componentWorkflow: inventory,
			config,
			dashboardConnection,
			effective: {
				...effective,
				activationSource: activation.source,
				active: activation.value,
				projectActivation: projectActivation ?? "inherit",
				startupRecommendation: startup,
			},
			githubProject: githubProject.value,
			localModel: modelStatus(),
			...(!applied && digest
				? {
						override: {
							apply: `Repeat this command with ${confirmations}.`,
							current: settings(false),
							digest,
							keep: "Keep the saved settings by skipping apply.",
							proposed: settings(true),
							required: !!change,
						},
					}
				: {}),
			sync: { destinations, settings: policy },
			syncQuestion,
			verification: await verificationPlan(
				directory ?? root,
				inventory,
				profile.content,
			),
			verificationQuestion: {
				header: "Verification",
				id: "verification-help",
				options: [
					{
						description: "Use the available checks and defer optional tools.",
						label: "Continue with local work",
						value: "continue",
					},
					{
						description:
							"Walk through the project checks, missing tools and setup commands. Install only with approval.",
						label: "Set up verification in chat",
						value: "guide",
					},
				],
				question: "Would you like help setting up verification?",
				recommended: "continue",
			},
			...(config?.tracker === "jira" &&
				!config.destinations?.jira && { jiraProjectQuestion }),
			profile,
			profileRefresh,
			questions,
			sessionStart,
			state,
			workflowQuestion,
		};
	}
}
