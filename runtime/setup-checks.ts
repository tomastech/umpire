import type { SetupCheck, SetupView } from "@umpire/contracts/setup-model";
import {
	githubProjectPattern,
	githubRepo,
	jiraOptions,
} from "@umpire/contracts/tracking-target";
import { z } from "zod";
import {
	doctor,
	type hostWriteStatus,
	jiraChecks,
	prerequisiteTools,
	probeTools,
} from "./prerequisites.ts";
import { runProcess } from "./process.ts";
import { githubOperator } from "./tracking-github.ts";
import { committerIdentity } from "./tracking-identity.ts";
import { jiraOperatorEmail } from "./tracking-jira.ts";
import { selectWorkflows } from "./workflow-access.ts";

const actions: Record<string, NonNullable<SetupCheck["action"]>> = {
	acli: {
		label: "Install Atlassian CLI",
		url: "https://developer.atlassian.com/cloud/acli/guides/install-acli/",
	},
	gh: { label: "Install GitHub CLI", url: "https://cli.github.com/" },
	git: { label: "Install Git", url: "https://git-scm.com/downloads" },
	"github-auth": {
		command: "gh auth login --hostname github.com",
		label: "Sign in",
	},
	"jira-auth": { command: "acli jira auth login", label: "Sign in" },
	"projects-access": {
		command: "gh auth refresh --hostname github.com -s read:project",
		label: "Request project access",
	},
	python3: {
		label: "Install Python",
		url: "https://www.python.org/downloads/",
	},
};
const page = z.object({
	data: z.object({
		repository: z.object({
			projectsV2: z.object({
				nodes: z.array(
					z.object({
						closed: z.boolean(),
						title: z.string(),
						url: z.string().regex(githubProjectPattern),
					}),
				),
				pageInfo: z.object({
					endCursor: z.string().nullable(),
					hasNextPage: z.boolean(),
				}),
			}),
		}),
	}),
});
async function linkedProjects(root: string, repo: string) {
	const [owner, name] = githubRepo.parse(repo).split("/");
	const projects: SetupView["projects"] = [];
	let cursor: string | null = null;
	for (let i = 0; i < 20; i++) {
		const result = await runProcess(
			"gh",
			[
				"api",
				"--hostname",
				"github.com",
				"graphql",
				"-F",
				`owner=${owner}`,
				"-F",
				`name=${name}`,
				"-f",
				"query=query($owner:String!,$name:String!,$after:String){repository(owner:$owner,name:$name){projectsV2(first:100,after:$after){nodes{url title closed} pageInfo{hasNextPage endCursor}}}}",
				...(cursor ? ["-f", `after=${cursor}`] : []),
			],
			{ cwd: root, maxBytes: 256 * 1024, timeoutMs: 8000 },
		);
		const data = page.parse(JSON.parse(result)).data.repository.projectsV2;
		for (const { closed, title, url } of data.nodes)
			if (!closed) projects.push({ title, url });
		if (!data.pageInfo.hasNextPage) return projects;
		if (!data.pageInfo.endCursor) break;
		cursor = data.pageInfo.endCursor;
	}
	throw new Error("Incomplete project inventory");
}

async function jiraProjects(root: string) {
	const output: unknown = JSON.parse(
		await runProcess(
			"acli",
			["jira", "project", "list", "--limit", "50", "--json"],
			{ cwd: root, maxBytes: 512 * 1024, timeoutMs: 8000 },
		),
	);
	const items = Array.isArray(output)
		? output
		: z.object({ values: z.array(z.unknown()) }).parse(output).values;
	const project = z.object({
		key: jiraOptions.shape.project,
		name: z.string().min(1).max(255),
	});
	return items.slice(0, 50).flatMap((item) => {
		const parsed = project.safeParse(item);
		return parsed.success
			? [{ key: parsed.data.key, title: parsed.data.name }]
			: [];
	});
}
export async function setupChecks(
	view: SetupView,
	host: z.infer<typeof hostWriteStatus>,
	approved: boolean,
	jiraVerified: boolean,
) {
	const { root, choices, checks } = view;
	const tracker = choices.tracker ?? "local";
	const publish =
		choices.sync !== "off" && choices.destination?.startsWith("github:");
	const github =
		tracker === "github" ||
		publish ||
		(choices.sync !== "off" && choices.syncProvider === "github");
	const publishJira =
		choices.sync !== "off" && choices.destination?.startsWith("jira:");
	const needsJira =
		(tracker === "jira" && Boolean(choices.jiraSite || choices.jiraProject)) ||
		publishJira;
	const flows = selectWorkflows(choices.workflows ?? "none");
	const standalone =
		choices.workflows === "delivery" &&
		(tracker !== "github" || !choices.githubProject);
	const report = await doctor(
		root,
		tracker === "github" && !flows.length ? "local" : tracker,
		flows,
		host,
		undefined,
		"direct",
		standalone ? "standalone-delivery" : undefined,
	);
	const required = new Set([
		"bun",
		...(standalone
			? report.workflows["standalone-delivery"].required
			: flows.flatMap((f) => report.workflows[f]?.required ?? [])),
	]);
	if (github && !flows.length) {
		const extra = await probeTools(root, prerequisiteTools, [
			"gh",
			"github-auth",
		]);
		report.checks.push(...extra.checks);
	}
	if (
		(needsJira || choices.syncProvider === "jira" || tracker === "jira") &&
		!report.checks.some((c) => c.id === "jira-auth")
	) {
		const extra = await probeTools(root, jiraChecks);
		report.checks.push(...extra.checks);
	}
	if (github) {
		required.add("gh");
		required.add("github-auth");
	}
	if (needsJira) {
		required.add("acli");
		required.add("jira-auth");
	}
	const optional = {
		acli: jiraChecks.acli,
		gh: prerequisiteTools.gh,
		python3: prerequisiteTools.python3,
	};
	const missing = Object.keys(optional).filter(
		(id) => !report.checks.some((c) => c.id === id),
	);
	report.checks.push(...(await probeTools(root, optional, missing)).checks);
	for (const c of report.checks) {
		const action =
			c.status === "ready" || c.status === "blocked"
				? undefined
				: actions[c.id];
		checks.push({ ...c, action, required: required.has(c.id) });
	}
	const identity = checks.find((c) => c.id === "git-identity");
	if (view.checkout) {
		const row: SetupCheck = {
			detail: view.identity && `${view.identity.name} <${view.identity.email}>`,
			id: "git-identity",
			remedy: view.identity
				? undefined
				: "Set a name and email for this repository to create tasks and commits.",
			required: true,
			status: view.identity ? "ready" : "needs-attention",
			use: "Git commit author",
		};
		if (identity) Object.assign(identity, row);
		else checks.push(row);
	}
	if (flows.length)
		checks.push({
			id: "clone-approval",
			remedy: approved ? undefined : "Approve these workflows on this machine.",
			required: true,
			status: approved ? "ready" : "needs-attention",
			use: "Workflow approval for this clone",
		});
	const probe = (exe: string, args: string[]) =>
		runProcess(exe, args, {
			cwd: root,
			maxBytes: 16384,
			timeoutMs: 8000,
		}).catch(() => "");
	const jira = checks.find((c) => c.id === "jira-auth" && c.status === "ready");
	let jiraEmail: string | undefined;
	if (jira) {
		const status = await probe("acli", ["jira", "auth", "status"]);
		jiraEmail = jiraOperatorEmail(status);
		const sites = [...status.matchAll(/^\s*Site:\s*(\S+)\s*$/gm)];
		jira.detail =
			sites.length === 1
				? jiraOptions.shape.site.safeParse(sites[0][1]).data
				: undefined;
		if (jira.detail)
			view.jiraProjects = await jiraProjects(root).catch(() => []);
		else {
			jira.status = "needs-attention";
			jira.remedy = "Sign in to one Jira Cloud site.";
		}
		jira.action = { command: "acli jira auth login", label: "Change site" };
	}
	if (publishJira) {
		const identity =
			choices.identity ?? view.identity ?? (await committerIdentity(root));
		const matched = jiraEmail && jiraEmail === identity?.email.toLowerCase();
		checks.push({
			id: "jira-operator",
			remedy: matched
				? undefined
				: "Sign in to Jira with the Git committer email or set a matching Git identity before syncing.",
			required: true,
			status: matched ? "ready" : "needs-attention",
			use: "Jira publishing identity",
		});
	}
	if (needsJira)
		checks.push({
			id: "jira-project",
			remedy: jiraVerified
				? undefined
				: "Select a project you can read on the signed-in site.",
			required: true,
			status: jiraVerified ? "ready" : "needs-attention",
			use: "Jira project",
		});
	const auth = checks.find(
		(c) => c.id === "github-auth" && c.status === "ready",
	);
	if (auth) {
		const login = await probe("gh", [
			"api",
			"--hostname",
			"github.com",
			"user",
			"--jq",
			".login",
		]);
		auth.detail = /^[\w-]{1,39}$/.test(login) ? login : undefined;
		auth.action = {
			command: "gh auth switch --hostname github.com",
			label: "Switch account",
		};
	}
	if (flows.length || publish) {
		const operator = auth
			? await githubOperator(root, choices.identity).catch(() => undefined)
			: undefined;
		const matched = Boolean(
			operator && operator === auth?.detail?.toLowerCase(),
		);
		checks.push({
			detail: matched ? operator : undefined,
			id: "github-operator",
			remedy: matched
				? undefined
				: view.checkout
					? "Choose the GitHub account that owns the commit email, or set a verified email for this repository."
					: "GitHub publishing needs a Git committer email verified by the signed-in account. Open a Git checkout to set a repository identity, or turn off publishing.",
			required: true,
			status: matched ? "ready" : "needs-attention",
			use: "GitHub publishing identity",
		});
	}
	if (!github && !standalone) return;
	const repo = view.destinations
		.find((d) => d.key.startsWith("github:"))
		?.key.slice(7);
	if (flows.length) {
		const actual = auth
			? await probe("gh", [
					"repo",
					"view",
					"--json",
					"nameWithOwner,viewerPermission",
					"--jq",
					"[.nameWithOwner,.viewerPermission] | @tsv",
				])
			: "";
		const [name, permission] = actual.split("\t");
		const valid = githubRepo.safeParse(name).success;
		const matches =
			tracker !== "github" || name.toLowerCase() === repo?.toLowerCase();
		const ok =
			valid && matches && ["ADMIN", "MAINTAIN", "WRITE"].includes(permission);
		checks.push({
			detail: valid ? name : undefined,
			id: "checkout-repository",
			remedy: ok
				? undefined
				: "Check that the current checkout points to the intended GitHub repository and that your account has write access.",
			required: true,
			status: ok ? "ready" : "needs-attention",
			use: "GitHub checkout write access",
		});
		if (standalone && !publish) return;
	}
	const permission =
		auth && repo
			? await probe("gh", [
					"repo",
					"view",
					`https://github.com/${repo}`,
					"--json",
					"viewerPermission",
					"--jq",
					".viewerPermission",
				])
			: "";
	const canWrite = ["ADMIN", "MAINTAIN", "WRITE"].includes(permission);
	const visible = canWrite || ["READ", "TRIAGE"].includes(permission);
	const write = flows.length > 0 || publish;
	const ok = visible && (!write || canWrite);
	checks.push({
		detail: visible ? `${repo} · ${permission}` : repo,
		id: "github-repository",
		remedy: ok
			? undefined
			: "Check the repository, active account and " +
				(write ? "write" : "read") +
				" access.",
		required: true,
		status: ok ? "ready" : "needs-attention",
		use: "Selected GitHub repository",
	});
	if (!visible || !repo || tracker !== "github" || standalone) return;
	const projects = await linkedProjects(root, repo).catch(() => null);
	view.projects = projects ?? [];
	const selected = choices.githubProject;
	const found = selected
		? view.projects.some((p) => p.url === selected)
		: view.projects.length > 0;
	checks.push({
		detail: found
			? selected || "Choose a Project when starting work"
			: undefined,
		id: "linked-project",
		remedy: found
			? undefined
			: projects
				? "Link an open Project for tracked work, or use repository-only sync."
				: "Check Projects access and try again.",
		required: Boolean(selected || flows.length),
		status: found ? "ready" : "needs-attention",
		use: "Open linked GitHub Project",
	});
}
