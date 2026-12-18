import { jiraOptions } from "@umpire/contracts/tracking-target";
import { runProcess } from "./process.ts";
import { type ProjectConfig, SetupError } from "./project-config.ts";
import { jiraAuthStatus } from "./tracking-jira.ts";
import { TrackingError } from "./tracking-store.ts";

export const jiraProjectQuestion = {
	header: "Jira project",
	id: "jira-project",
	options: [
		{
			description: "Choose a project on your signed-in Jira site.",
			label: "Link an existing project",
			value: "link",
		},
		{
			description: "Create a Jira project and link it to this workspace.",
			label: "Create a new project",
			value: "create",
		},
		{
			description: "Continue working locally.",
			label: "Choose later",
			value: "skip",
		},
	],
	question: "Which Jira project should this workspace use?",
};

export async function selectJiraProject(
	root: string,
	config: ProjectConfig | null,
	site?: string,
	project?: string,
	openStatus?: string,
	closedStatus?: string,
) {
	if (
		[site, project, openStatus, closedStatus].every(
			(value) => value === undefined,
		)
	)
		return config;
	if (!config || config.tracker === "github")
		throw new SetupError(
			"Select Local or Jira before choosing a Jira project.",
		);
	const previous = config.destinations?.jira;
	const same =
		previous &&
		previous.site === site?.toLowerCase() &&
		previous.project === project;
	const selection = jiraOptions.safeParse({
		...(same ? previous : {}),
		project,
		site,
		...(openStatus !== undefined && { openStatus }),
		...(closedStatus !== undefined && { closedStatus }),
	});
	if (!selection.success)
		throw new SetupError(
			"Supply both --jira-site TEAM.atlassian.net and --jira-project KEY. Status names must be 1 to 100 characters.",
		);
	const destination = selection.data;
	await verifyJiraProject(root, destination);
	if (
		same &&
		previous.openStatus === destination.openStatus &&
		previous.closedStatus === destination.closedStatus
	)
		return config;
	return {
		...config,
		destinations: { ...config.destinations, jira: destination },
	};
}

export async function verifyJiraProject(
	root: string,
	destination: { site: string; project: string },
) {
	await jiraAuthStatus(root, destination.site).catch((error: unknown) => {
		if (error instanceof TrackingError) throw error;
		throw new SetupError(
			"Could not verify the Jira site. Check acli jira auth status and retry.",
		);
	});
	const result = await runProcess(
		"acli",
		["jira", "project", "view", "--key", destination.project, "--json"],
		{ cwd: root, timeoutMs: 30_000 },
	)
		.then((output) => JSON.parse(output) as { key?: unknown } | null)
		.catch(() => {
			throw new SetupError(
				`Could not read Jira project ${destination.project}. Check acli jira project view --key ${destination.project} --json and retry.`,
			);
		});
	if (result?.key !== destination.project)
		throw new SetupError("Jira did not return the selected project key.");
}
