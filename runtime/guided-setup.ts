import { createHash } from "node:crypto";
import { lstat, realpath } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
	type SetupChoices,
	type SetupView,
	setupInput,
} from "@umpire/contracts/setup-model";
import type { z } from "zod";
import { verifyJiraProject } from "./jira-project-setup.ts";
import type { hostWriteStatus } from "./prerequisites.ts";
import { runProcess } from "./process.ts";
import {
	planGithubProject,
	projectRoot,
	SetupError,
} from "./project-config.ts";
import { runProjectSetup } from "./project-setup.ts";
import { planSessionStart } from "./session-start.ts";
import { setupChecks } from "./setup-checks.ts";
import { validateSyncSettings } from "./sync-policy.ts";
import { trackingCommand } from "./tracking-cli.ts";
import { trackingProjectId } from "./tracking-database.ts";
import { committerIdentity } from "./tracking-identity.ts";
import { TrackingError, trackingSource } from "./tracking-store.ts";
import { projectAccess, selectWorkflows } from "./workflow-access.ts";

type Status = z.infer<typeof hostWriteStatus>;
type Host = Status | ((root: string) => Promise<Status>);
const digest = (value: unknown) =>
	createHash("sha256").update(JSON.stringify(value)).digest("hex");
const message = (error: unknown) =>
	error instanceof SetupError || error instanceof TrackingError
		? error.message
		: "Could not verify setup. Check project permissions and settings, then retry.";
const stale =
	"Setup changed. Review the current settings before applying again.";
async function readPlan(args: string[], migrateStartup = false) {
	const result = await runProjectSetup(args, undefined, migrateStartup);
	if (!("config" in result))
		throw new SetupError(
			"Repair the existing project configuration before setup.",
		);
	return result;
}
async function current(root: string, directory: string) {
	const args = ["--root", root, "--for-this-run"];
	const [saved, access, source, hooks] = await Promise.all([
		readPlan(["--root", directory, "--for-this-run"]),
		projectAccess(root),
		trackingSource(root),
		planSessionStart(root, "off"),
	]);
	const identity = source.git ? await committerIdentity(root) : undefined;
	const { config, profile, sync, githubProject, effective } = saved;
	const baseRevision = digest({
		access,
		config,
		directory,
		effective,
		githubProject,
		hooks,
		identity,
		profile,
		project: await trackingProjectId(root),
		root,
		source,
		sync,
	});
	const workflows = config?.workflows;
	const defaults: SetupChoices = {
		destination: sync.settings.destination ?? "",
		githubProject: githubProject ?? "",
		githubRepo: config?.destinations?.github?.repo ?? "",
		jiraProject: config?.destinations?.jira?.project ?? "",
		jiraSite: config?.destinations?.jira?.site ?? "",
		review:
			config?.review ??
			(effective.review.value === "independent" ? "independent" : "risk-based"),
		startup:
			saved.sessionStart.installed?.length ||
			effective.startupRecommendation.value === "on"
				? "on"
				: "off",
		sync: sync.settings.mode,
		tracker: config?.tracker ?? "local",
		workflows:
			workflows?.length === 2
				? "both"
				: (workflows?.[0] ??
					(config?.tracker === "github" && !workflows ? undefined : "none")),
	};
	return { access, args, baseRevision, defaults, identity, saved, source };
}
function validIdentity(value: NonNullable<SetupChoices["identity"]>) {
	return (
		/^[^<>\p{Cc}]{1,100}$/u.test(value.name) &&
		value.name === value.name.trim() &&
		/^[^\s<>@\p{Cc}]+@[^\s<>@\p{Cc}]+$/u.test(value.email) &&
		value.email.length <= 254
	);
}
async function writeIdentity(
	root: string,
	identity: NonNullable<SetupChoices["identity"]>,
) {
	const common = await runProcess(
		"git",
		["rev-parse", "--path-format=absolute", "--git-common-dir"],
		{ cwd: root, localGitOnly: true, timeoutMs: 5000 },
	);
	if (!(await lstat(join(common, "config"))).isFile())
		throw new SetupError(
			"Use a regular repository Git config file before changing the commit author.",
		);
	for (const key of ["name", "email"] as const)
		await runProcess(
			"git",
			["config", "--local", `user.${key}`, identity[key]],
			{ cwd: root, localGitOnly: true, timeoutMs: 5000 },
		);
	if (!isDeepStrictEqual(await committerIdentity(root), identity))
		throw new SetupError(
			"Git is overriding the repository identity. Check your environment before retrying.",
		);
}
async function preview(
	root: string,
	directory: string,
	draft: SetupChoices,
	host: Host,
) {
	const { args, saved, source, access, identity, baseRevision, defaults } =
		await current(root, directory);
	const choices = { ...defaults, ...draft };
	const replacing = !!saved.config && choices.tracker !== defaults.tracker;
	const previousProject =
		choices.tracker === "github" && defaults.tracker !== "github"
			? ((await planGithubProject(join(root, ".umpire"), "github", undefined))
					.value ?? "")
			: defaults.githubProject;
	if (choices.tracker === "github")
		choices.githubProject = draft.githubProject ?? previousProject;
	if (replacing) {
		choices.sync = draft.sync ?? "off";
		choices.workflows = draft.workflows ?? "none";
		if (choices.tracker !== "github") choices.githubProject = "";
		choices.destination = draft.destination ?? "";
	}
	const view: SetupView = {
		applied: false,
		baseRevision,
		checkout: source.git,
		checks: [],
		choices,
		component: directory !== root ? directory : undefined,
		configured: !!saved.config,
		destinations: saved.sync.destinations,
		files: [],
		identity,
		projects: [],
		ready: false,
		revision: "",
		root,
		savedChoices: saved.config ? defaults : undefined,
	};
	const flows = selectWorkflows(choices.workflows ?? "none");
	const approved =
		access.writesEnabled &&
		access.tracker === choices.tracker &&
		isDeepStrictEqual(access.workflows, flows);
	const changeWorkflows = replacing || choices.workflows !== defaults.workflows;
	let privateChange = Boolean(
		choices.identity || (!approved && flows.length && choices.approveWorkflows),
	);
	let jiraVerified = false;
	const option = (name: string, value: string) =>
		args.push(`--${name}=${value}`);
	try {
		if (choices.identity && (!source.git || !validIdentity(choices.identity)))
			throw new SetupError(
				"Enter a valid name and email for a Git repository.",
			);
		if (choices.syncProvider && choices.tracker !== "local")
			throw new SetupError(
				"Select Local to configure an optional sync provider.",
			);

		option("tracker", choices.tracker ?? "local");
		option("review", choices.review ?? "risk-based");
		if (
			choices.startup !== (saved.sessionStart.installed?.length ? "on" : "off")
		)
			option("session-start", choices.startup ?? "off");
		if (
			flows.length &&
			!source.git &&
			(changeWorkflows || choices.approveWorkflows)
		)
			throw new SetupError(
				"Select a Git checkout to enable delivery or intake.",
			);
		if (
			changeWorkflows ||
			(choices.tracker === "github" && !saved.config) ||
			(choices.approveWorkflows &&
				flows.length &&
				(!approved || choices.tracker === "github"))
		)
			option("workflows", choices.workflows ?? "none");
		if (choices.tracker === "github" || choices.tracker === "local") {
			if (!choices.githubRepo && defaults.githubRepo)
				throw new SetupError(
					"Keep the saved repository or enter a replacement.",
				);
			if (choices.githubRepo) {
				choices.githubRepo = choices.githubRepo.toLowerCase();
				option("github-repo", choices.githubRepo);
			}
		}
		if (choices.tracker === "github") {
			if (choices.githubProject === "none") choices.githubProject = "";
			if (choices.githubProject !== previousProject)
				option("github-project", choices.githubProject || "none");
		}
		const changedJira =
			choices.tracker !== "github" &&
			(choices.jiraSite !== defaults.jiraSite ||
				choices.jiraProject !== defaults.jiraProject);
		if (changedJira) {
			choices.jiraSite = choices.jiraSite?.toLowerCase();
			option("jira-site", choices.jiraSite ?? "");
			option("jira-project", choices.jiraProject ?? "");
		}
		if (choices.sync !== "off" && !draft.destination) {
			if (defaults.sync === "off") choices.destination = "";
			if (
				(changedJira || choices.syncProvider === "jira") &&
				choices.jiraSite &&
				choices.jiraProject
			)
				choices.destination = `jira:${choices.jiraSite}/${choices.jiraProject}`;
			else if (
				(choices.githubRepo !== defaults.githubRepo ||
					choices.syncProvider === "github") &&
				choices.githubRepo
			)
				choices.destination = `github:${choices.githubRepo}`;
		}
		if (
			choices.sync !== "off" &&
			choices.syncProvider &&
			!choices.destination?.startsWith(`${choices.syncProvider}:`)
		)
			throw new SetupError(
				"Enter the destination for the selected sync provider.",
			);
		const changeSync =
			replacing ||
			choices.sync !== defaults.sync ||
			(choices.sync !== "off" &&
				(choices.destination !== defaults.destination ||
					choices.githubProject !== defaults.githubProject ||
					choices.githubRepo !== defaults.githubRepo ||
					changedJira));
		if (changeSync) {
			option("sync-mode", choices.sync ?? "off");
			if (choices.sync !== "off") {
				if (choices.destination)
					option("sync-destination", choices.destination);
			}
		}
		const plan = await readPlan(args, true);
		if (plan.claimStorage) view.checks.push(plan.claimStorage);
		if (plan.override) option("override", plan.override.digest);
		validateSyncSettings(plan.sync.settings, plan.sync.destinations);
		view.destinations = plan.sync.destinations;
		const jira = plan.config?.destinations?.jira;
		if (
			jira &&
			(choices.tracker === "jira" ||
				(choices.sync !== "off" &&
					plan.sync.settings.destination?.startsWith("jira:")))
		) {
			jiraVerified =
				changedJira ||
				(await verifyJiraProject(root, jira).then(
					() => true,
					() => false,
				));
		}

		if (
			choices.sync !== "off" &&
			!choices.destination &&
			plan.sync.settings.destination
		) {
			choices.destination = plan.sync.settings.destination;
			option("sync-destination", choices.destination);
		}
		if (
			changeSync &&
			choices.sync !== "off" &&
			choices.destination?.startsWith("github:")
		)
			option("sync-github-project", plan.sync.settings.githubProject ?? "none");
		if (!isDeepStrictEqual(saved.config, plan.config))
			view.files.push(".umpire/config.json");
		if (saved.profile.state === "preview") view.files.push(saved.profile.path);
		if (
			choices.tracker === "github" &&
			(plan.githubProject ?? "") !== previousProject
		)
			view.files.push(".umpire/github-project");
		for (const file of plan.sessionStart.files)
			if (file.action !== "noop") view.files.push(file.path);
		privateChange ||=
			JSON.stringify(saved.sync.settings) !==
			JSON.stringify(plan.sync.settings);
		if (changeWorkflows && flows.length && !choices.approveWorkflows)
			throw new SetupError(
				"Approve the selected workflows for this clone to continue.",
			);
	} catch (error) {
		view.error = message(error);
	}
	await setupChecks(
		view,
		typeof host === "function" ? await host(root) : host,
		approved,
		jiraVerified,
	);
	const verification = saved.verification;
	view.verification = {
		incomplete: verification.incomplete,
		proposals: verification.proposals.map(
			(p) => `${p.cwd} · ${p.argv.join(" ")}`,
		),
		registered: verification.registered.map((r) => r.id),
		tools: verification.tools,
		workflows: verification.workflows,
	};
	if (
		choices.githubProject &&
		choices.githubProject !== defaults.githubProject &&
		!view.projects.some((p) => p.url === choices.githubProject)
	)
		view.error = "Select a verified open Project linked to this repository.";
	if (choices.sync !== "off") {
		const target = view.destinations.find((d) => d.key === choices.destination);
		const required = choices.destination?.startsWith("github:")
			? ["github-repository", "github-operator"]
			: ["jira-project", "jira-operator"];
		if (
			!target ||
			!required.every((id) =>
				view.checks.some((c) => c.id === id && c.status === "ready"),
			)
		)
			view.error ??= "Verify the selected destination or turn off publishing.";
	}
	if (!view.error)
		view.revision = digest({
			accounts: view.checks
				.filter((c) => c.id.endsWith("-auth"))
				.map((c) => c.detail),
			baseRevision,
			choices,
			claimStorage: view.checks.find((check) => check.id === "claim-storage")
				?.detail,
			destinations: view.destinations,
			files: view.files,
			previousProject,
		});
	if (
		(saved.state === "configured" || saved.state === "needs-workflow-access") &&
		!view.files.length &&
		!privateChange &&
		!view.error
	) {
		try {
			await trackingCommand(["list", "--root", root]);
			view.checks.push({
				id: "local-tasks",
				required: true,
				status: "ready",
				use: "Local task list",
			});
		} catch {
			view.checks.push({
				id: "local-tasks",
				remedy: "Check access to the private tracking directory.",
				required: true,
				status: "needs-attention",
				use: "Local task list",
			});
		}
		if (choices.startup === "on")
			view.checks.push({
				id: "startup",
				remedy:
					"Open a fresh trusted project chat to verify automatic startup.",
				required: false,
				status: "needs-attention",
				use: "Startup in a new chat",
			});
		view.ready = view.checks.every((c) => !c.required || c.status === "ready");
	}
	return { args, view };
}

export async function guidedSetup(
	directory: string,
	input: unknown,
	host: Host = "unverified",
): Promise<SetupView> {
	const root = await projectRoot(directory);
	const component = await realpath(directory);
	const { choices = {}, apply } = setupInput.parse(input);
	const { args, view } = await preview(root, component, choices, host);
	if (!apply) return view;
	const changed = async () => ({
		...(await preview(root, component, {}, host)).view,
		error: stale,
		stale: true,
	});
	if (apply !== view.revision) return changed();
	try {
		await runProjectSetup(
			[...args, "--apply"],
			async () => {
				if ((await current(root, component)).baseRevision !== view.baseRevision)
					throw new SetupError(stale);
				if (choices.identity) await writeIdentity(root, choices.identity);
			},
			true,
		);
		const verified = (await preview(root, component, {}, host)).view;
		if (
			!verified.configured ||
			verified.files.length ||
			verified.choices.tracker !== view.choices.tracker ||
			verified.choices.review !== view.choices.review ||
			verified.choices.startup !== view.choices.startup ||
			verified.choices.workflows !== view.choices.workflows ||
			verified.choices.sync !== view.choices.sync ||
			verified.choices.githubProject !== view.choices.githubProject ||
			verified.choices.githubRepo !== view.choices.githubRepo ||
			verified.choices.jiraSite !== view.choices.jiraSite ||
			verified.choices.jiraProject !== view.choices.jiraProject ||
			(view.choices.identity &&
				!isDeepStrictEqual(verified.identity, view.choices.identity)) ||
			(view.choices.sync !== "off" &&
				verified.choices.destination !== view.choices.destination)
		)
			throw new SetupError(
				"Settings changed during setup. Review what was saved and retry.",
			);
		verified.applied = true;
		return verified;
	} catch (error) {
		if (message(error) === stale) return changed();
		return {
			...(await preview(root, component, {}, host)).view,
			error: `${message(error)} Refresh to check what was saved.`,
			ready: false,
			revision: "",
		};
	}
}
