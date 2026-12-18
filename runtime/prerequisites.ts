import { mkdtemp, rmdir } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import type { deliveryMode, requestMode } from "@umpire/contracts/contracts";
import { z } from "zod";
import { modelStatus } from "./assistance-contract.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import {
	SetupError,
	type Tracker,
	type Workflow,
	workflowSteps,
} from "./project-config.ts";

type Probe = {
	command: string[];
	use: string;
	remedy: string;
	after?: string[];
	accepts?: (output: string) => boolean;
};

// biome-ignore assist/source/useSortedKeys: Doctor runs these checks in insertion order before dependent probes.
export const prerequisiteTools = {
	bun: {
		accepts: (output: string) => {
			if (!/^\d+\.\d+\.\d+$/.test(output)) return false;
			const [major, minor, patch] = output.split(".").map(Number);
			if (major !== 1) return major > 1;
			return minor > 4 || (minor === 4 && patch >= 4);
		},
		command: ["bun", "--version"],
		remedy:
			"Install Bun 1.4.4 or newer from https://bun.com/docs/installation and reopen the host.",
		use: "Plugin runtime",
	},
	python3: {
		command: ["python3", "--version"],
		remedy:
			"Install Python 3 from https://www.python.org/downloads/ and expose python3 on PATH.",
		use: "GitHub helpers",
	},
	git: {
		command: ["git", "--version"],
		remedy:
			"Install Git from https://git-scm.com/downloads and reopen the host.",
		use: "Git checkout and revision checks",
	},
	gh: {
		command: ["gh", "--version"],
		remedy:
			"Install GitHub CLI from https://cli.github.com/ and reopen the host.",
		use: "GitHub CLI",
	},
	"gh-stack": {
		after: ["gh"],
		command: ["gh", "stack", "--help"],
		remedy:
			"Install the GitHub extension with gh extension install github/gh-stack. An existing installation can use gh extension upgrade stack.",
		use: "Stacked pull requests",
	},
	"github-auth": {
		after: ["gh"],
		command: ["gh", "auth", "status", "--active", "--hostname", "github.com"],
		remedy:
			"Check connectivity to github.com. Sign in with gh auth login --hostname github.com and repeat the check.",
		use: "GitHub sign-in",
	},
} satisfies Record<string, Probe>;

const checkoutChecks = {
	checkout: {
		accepts: (output: string) => output === "true",
		after: ["git"],
		command: ["git", "rev-parse", "--is-inside-work-tree"],
		remedy: "Open the target Git worktree for revision checks.",
		use: "Git worktree",
	},
	revision: {
		after: ["checkout"],
		command: ["git", "rev-parse", "--verify", "HEAD^{commit}"],
		remedy: "Select a checkout with a commit before running revision checks.",
		use: "Checked-out revision",
	},
} satisfies Record<string, Probe>;

// biome-ignore assist/source/useSortedKeys: The repository probe must run before the projects probe.
const projectChecks = {
	"repository-access": {
		accepts: (output: string) => output.startsWith("https://github.com/"),
		after: ["checkout", "github-auth"],
		command: ["gh", "repo", "view", "--json", "url", "--jq", ".url"],
		remedy:
			"Check the checkout remote and the active account read access to that GitHub repository.",
		use: "Selected GitHub repository",
	},
	"projects-access": {
		accepts: (output: string) => /^\d+$/.test(output),
		after: ["repository-access"],
		command: [
			"gh",
			"api",
			"--hostname",
			"github.com",
			"graphql",
			"-F",
			"owner={owner}",
			"-F",
			"repo={repo}",
			"-f",
			"query=query($owner:String!,$repo:String!){repository(owner:$owner,name:$repo){projectsV2(first:1){totalCount}}}",
			"--jq",
			".data.repository.projectsV2.totalCount",
		],
		remedy:
			"Check repository Projects access. For OAuth discovery, run gh auth refresh --hostname github.com -s read:project. Verify access to the selected board during intake.",
		use: "Repository project discovery",
	},
	"git-identity": {
		after: ["checkout"],
		command: ["git", "var", "GIT_COMMITTER_IDENT"],
		remedy: "Configure your Git commit name and email for this checkout.",
		use: "Delivery commits",
	},
	"stack-git-version": {
		accepts: (output: string) => {
			const match = /^git version (\d+)\.(\d+)/.exec(output);
			return !!match && (+match[1] > 2 || (+match[1] === 2 && +match[2] >= 36));
		},
		after: ["git"],
		command: ["git", "--version"],
		remedy: "Upgrade Git to version 2.36 or later.",
		use: "Git 2.36 or later for stacked pull requests",
	},
} satisfies Record<string, Probe>;

const node: Probe = {
	accepts: (output) => Number(/^v(\d+)/.exec(output)?.[1]) >= 24,
	command: ["node", "--version"],
	remedy:
		"Install Node.js 24 or later from https://nodejs.org/ if you use the model workflow.",
	use: "Optional model workflow",
};

export const jiraChecks = {
	acli: {
		command: ["acli", "--version"],
		remedy:
			"Install Atlassian CLI from https://developer.atlassian.com/cloud/acli/guides/install-acli/ and reopen the host.",
		use: "Jira issue and milestone sync",
	},
	"jira-auth": {
		accepts: (output: string) => /^\s*Site:\s*\S+\s*$/m.test(output),
		after: ["acli"],
		command: ["acli", "jira", "auth", "status"],
		remedy:
			"Sign in using acli jira auth login. Check the active site before syncing.",
		use: "Jira sign-in",
	},
} satisfies Record<string, Probe>;

export const hostWriteStatus = z.enum([
	"enabled",
	"disabled",
	"unavailable",
	"unverified",
]);

export async function doctor(
	root: string,
	tracker: Tracker,
	enabled?: Workflow[],
	host: z.infer<typeof hostWriteStatus> = "unverified",
	request?: z.infer<typeof requestMode>,
	mode: z.infer<typeof deliveryMode> = "direct",
	selectedWorkflow?: string,
) {
	const github = tracker === "github";
	const standalone = selectedWorkflow === "standalone-delivery";
	const jira = tracker === "jira" || selectedWorkflow === "jira-sync";
	// biome-ignore assist/source/useSortedKeys: Workflow reports present local and revision checks before the optional model workflow.
	const workflows: Record<string, string[]> = {
		local: ["bun"],
		"revision-checks": ["bun", "git", "checkout", "revision"],
		"model-workflow": ["bun", "node", "model-configuration"],
	};
	if (jira) workflows["jira-sync"] = ["bun", "acli", "jira-auth"];
	if (github || standalone) {
		workflows["standalone-delivery"] = [
			"host-writes",
			"git-metadata-write",
			"bun",
			"python3",
			"git",
			"gh",
			"git-identity",
			"checkout",
			"revision",
			"github-auth",
			"repository-access",
		];
	}
	if (github) {
		workflows.intake = [...workflows["standalone-delivery"], "projects-access"];
		workflows.delivery = [
			...workflows.intake,
			...(mode === "stacked" && request !== "intake"
				? ["stack-git-version", "gh-stack"]
				: []),
		];
	}
	if (
		selectedWorkflow !== undefined &&
		!Object.hasOwn(workflows, selectedWorkflow)
	)
		throw new SetupError(
			`Choose a workflow for ${tracker}: ${Object.keys(workflows).join(", ")}.`,
		);
	const required =
		selectedWorkflow === undefined ? undefined : workflows[selectedWorkflow];
	const probes: Record<string, Probe> =
		github || standalone
			? { ...prerequisiteTools, ...checkoutChecks, ...projectChecks, node }
			: {
					bun: prerequisiteTools.bun,
					git: prerequisiteTools.git,
					...checkoutChecks,
					node,
				};
	if (jira) Object.assign(probes, jiraChecks);
	if (mode === "direct" || request === "intake") {
		delete probes["gh-stack"];
		delete probes["stack-git-version"];
	}
	const { checks, ready } = await probeTools(root, probes, required);
	if (
		(github || standalone) &&
		(!required || required.includes("host-writes"))
	) {
		if (ready.has("checkout")) {
			try {
				const common = await runProcess(
					"git",
					["rev-parse", "--path-format=absolute", "--git-common-dir"],
					{ cwd: root, localGitOnly: true },
				);
				if (!isAbsolute(common)) throw new Error("Invalid Git metadata path");
				const probe = await mkdtemp(join(common, ".umpire-doctor-"));
				await rmdir(probe);
				ready.add("git-metadata-write");
			} catch {
				// Report the permission the host must grant before creating a branch or worktree.
			}
		}
		checks.push({
			id: "git-metadata-write",
			status: ready.has("git-metadata-write") ? "ready" : "blocked",
			use: "Git metadata access for branches and isolated worktrees",
			...(!ready.has("git-metadata-write") && {
				remedy:
					"Open a session that permits Git metadata writes in this checkout and rerun doctor.",
			}),
		});
		const remedy = {
			disabled:
				"Rerun project setup to approve the saved workflows for this clone, then recheck the connected server.",
			enabled: "",
			unavailable:
				"Enable the Umpire plugin in the current host, reconnect its MCP server and retry umpire_capabilities in a fresh project chat.",
			unverified:
				"Call umpire_capabilities with this projectRoot from the current chat and verify writesEnabled.",
		}[host];
		checks.push({
			id: "host-writes",
			status: host === "enabled" ? "ready" : "needs-attention",
			use: "Write access observed through this chat’s Umpire MCP server",
			...(remedy ? { remedy } : {}),
		});
		if (host === "enabled") ready.add("host-writes");
	}
	if (!required || required.includes("model-configuration")) {
		const model = modelStatus();
		if (model.status === "configured") ready.add("model-configuration");
		checks.push({
			id: "model-configuration",
			remedy:
				"Configure the local model in the plugin process and run model probe to check inference.",
			status: model.status === "configured" ? "ready" : "needs-attention",
			use: `Optional local model configuration (${model.status}, connection untested)`,
		});
	}
	const reports = Object.fromEntries(
		Object.entries(workflows).map(([name, required]) => {
			const pending = required.filter((id) => !ready.has(id));
			const approval = name === "standalone-delivery" ? "delivery" : name;
			if (
				(name === "standalone-delivery" && !github && enabled?.length !== 1) ||
				((approval === "intake" || approval === "delivery") &&
					enabled &&
					!enabled.includes(approval))
			)
				pending.push("workflow-disabled");
			return [name, { pending, ready: pending.length === 0, required }];
		}),
	);
	const steps = request ? workflowSteps(request) : [];
	const route = request
		? {
				mode: request,
				ready: steps.every((step) => reports[step]?.ready),
				steps,
			}
		: undefined;
	return { checks, request: route, tracker, workflows: reports };
}

export async function probeTools(
	root: string,
	probes: Record<string, Probe>,
	required?: readonly string[],
) {
	const checks: {
		id: string;
		use: string;
		status: "ready" | "unavailable" | "needs-attention" | "blocked";
		remedy?: string;
	}[] = [];
	const ready = new Set<string>();
	for (const [id, probe] of Object.entries(probes)) {
		if (required && !required.includes(id)) continue;
		const blocked = probe.after?.filter((key) => !ready.has(key)) ?? [];
		if (blocked.length) {
			checks.push({
				id,
				remedy: `Resolve first: ${blocked.join(", ")}`,
				status: "blocked",
				use: probe.use,
			});
			continue;
		}
		const [exe, ...args] = probe.command;
		try {
			const output = await runProcess(exe, args, {
				cwd: root,
				maxBytes: 128 * 1024,
				timeoutMs: 10000,
			});
			if (probe.accepts && !probe.accepts(output))
				throw new Error("Check failed");
			ready.add(id);
			checks.push({ id, status: "ready", use: probe.use });
		} catch (error) {
			const missing =
				error instanceof ProcessFailure && error.reason === "spawn";
			checks.push({
				id,
				remedy: probe.remedy,
				status: missing ? "unavailable" : "needs-attention",
				use: probe.use,
			});
		}
	}
	return { checks, ready };
}
