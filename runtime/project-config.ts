import { randomUUID } from "node:crypto";
import { lstat, realpath, rename, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { requestMode } from "@umpire/contracts/contracts";
import {
	githubProjectPattern,
	trackingDestinations,
} from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { ProcessFailure, runProcess } from "./process.ts";
import { createProjectFile, readProjectFile } from "./project-profile.ts";

export const trackerSchema = z.enum(["github", "jira", "local"]);
const workflow = z.enum(["intake", "delivery"]);
export type Workflow = z.infer<typeof workflow>;

export function workflowSteps(mode: z.infer<typeof requestMode>): Workflow[] {
	return mode === "intake-then-delivery" ? ["intake", "delivery"] : [mode];
}
const schema = z.strictObject({
	destinations: trackingDestinations.optional(),
	review: z.enum(["risk-based", "independent"]),
	schemaVersion: z.literal(1),
	tracker: trackerSchema,
	workflows: z
		.array(workflow)
		.max(2)
		.refine((v) => new Set(v).size === v.length)
		.transform((values) =>
			workflow.options.filter((value) => values.includes(value)),
		)
		.optional(),
});
export type ProjectConfig = z.infer<typeof schema>;
export type Tracker = ProjectConfig["tracker"];

export class SetupError extends Error {}

export function selectedConfig(
	tracker?: string,
	review?: string,
): ProjectConfig | undefined {
	if (tracker === undefined && review === undefined) return;
	const result = schema.safeParse({ review, schemaVersion: 1, tracker });
	if (!result.success)
		throw new SetupError(
			"Select both --tracker github|jira|local and --review risk-based|independent.",
		);
	return result.data;
}

export async function gitRoot(cwd: string, signal?: AbortSignal) {
	const top = await runProcess("git", ["rev-parse", "--show-toplevel"], {
		cwd,
		localGitOnly: true,
		maxBytes: 256_000,
		preserveWhitespace: true,
		signal,
		timeoutMs: 5000,
	});
	return realpath(top.replace(/\n$/, ""));
}

export async function projectRoot(directory: string) {
	if (!isAbsolute(directory))
		throw new SetupError("Select an absolute project directory.");
	const cwd = await realpath(directory);
	try {
		return await gitRoot(cwd);
	} catch (error) {
		// Support standalone projects and hosts without Git.
		if (
			error instanceof ProcessFailure &&
			(error.reason === "exit" || error.reason === "spawn")
		)
			return cwd;
		throw error;
	}
}

export async function readConfig(
	parent: string,
): Promise<ProjectConfig | null> {
	const raw = await readProjectFile(parent, "config.json", 4096);
	if (raw === null) return null;
	try {
		return schema.parse(JSON.parse(raw));
	} catch {
		throw new SetupError(
			"Invalid or unsupported .umpire/config.json. Check schemaVersion, tracker, review and workflows before continuing.",
		);
	}
}

export function checkSelection(
	existing: ProjectConfig | null,
	selection?: ProjectConfig,
) {
	if (
		existing &&
		selection &&
		(existing.tracker !== selection.tracker ||
			existing.review !== selection.review)
	)
		throw new SetupError(
			"The selected settings differ from .umpire/config.json. Review the existing file before changing team settings.",
		);
}

export async function saveConfig(parent: string, selection: ProjectConfig) {
	if (
		await createProjectFile(
			parent,
			"config.json",
			`${JSON.stringify(selection, null, 2)}\n`,
		)
	)
		return selection;
	const existing = await readConfig(parent);
	if (!existing)
		throw new SetupError(
			"Project settings changed during setup. Run setup again.",
		);
	checkSelection(existing, selection);
	return existing;
}

async function replaceSetting(
	parent: string,
	name: string,
	content: string | null,
	checkCurrent: () => Promise<void>,
) {
	const path = join(parent, name);
	if (content === null) {
		await checkCurrent();
		await rm(path, { force: true });
		return;
	}
	const temp = join(parent, `${randomUUID()}.tmp`);
	try {
		const mode = (await lstat(path)).mode & 0o777;
		await writeFile(temp, content, { flag: "wx", mode });
		await checkCurrent();
		await rename(temp, path);
	} finally {
		await rm(temp, { force: true });
	}
}

export async function updateConfig(
	parent: string,
	existing: ProjectConfig,
	config: ProjectConfig,
) {
	if (isDeepStrictEqual(config, existing)) return;
	await replaceSetting(
		parent,
		"config.json",
		`${JSON.stringify(config, null, 2)}\n`,
		async () => {
			if (!isDeepStrictEqual(await readConfig(parent), existing))
				throw new SetupError(
					"Team settings changed during setup. Preview and retry.",
				);
		},
	);
}

// Keep the mapping readable alongside configs used by older Umpire versions.
const projectFile = "github-project";
const projectFileLimit = 512;

export async function planGithubProject(
	parent: string,
	tracker: Tracker | undefined,
	selection: string | undefined,
) {
	if (tracker !== "github") {
		if (selection !== undefined)
			throw new SetupError(
				"Select the GitHub tracker before choosing a GitHub Project.",
			);
		return { changed: false, previous: null, value: null };
	}
	const previous = await readProjectFile(
		parent,
		projectFile,
		projectFileLimit,
	).catch(() => {
		if (selection !== undefined)
			throw new SetupError(
				"Fix .umpire/github-project before changing the default. Use a regular file of at most 512 bytes.",
			);
		return null;
	});
	const saved = previous?.trim() ?? "";
	if (selection === undefined)
		return {
			changed: false,
			previous,
			value: githubProjectPattern.test(saved) ? saved : null,
		};
	if (selection === "none")
		return { changed: previous !== null, previous, value: null };
	if (
		selection.length >= projectFileLimit ||
		selection !== selection.trim() ||
		!githubProjectPattern.test(selection)
	)
		throw new SetupError(
			"Use --github-project with a canonical GitHub Project URL or none.",
		);
	const checkout = await runProcess(
		"git",
		["rev-parse", "--is-inside-work-tree"],
		{
			cwd: dirname(parent),
			localGitOnly: true,
			timeoutMs: 5000,
		},
	).catch(() => "");
	if (checkout !== "true")
		throw new SetupError(
			"Select a Git worktree before choosing a GitHub Project.",
		);
	return { changed: saved !== selection, previous, value: selection };
}

export async function applyGithubProject(
	parent: string,
	plan: Awaited<ReturnType<typeof planGithubProject>>,
) {
	if (!plan.changed) return;
	const content = plan.value === null ? null : `${plan.value}\n`;
	if (
		plan.previous === null &&
		content !== null &&
		(await createProjectFile(parent, projectFile, content))
	)
		return;
	await replaceSetting(parent, projectFile, content, async () => {
		if (
			(await readProjectFile(parent, projectFile, projectFileLimit)) !==
			plan.previous
		)
			throw new SetupError(
				"The GitHub Project mapping changed during setup. Preview and retry.",
			);
	});
}

export const setupQuestions = [
	{
		header: "Tracker",
		id: "tracker",
		options: [
			{
				description:
					"Work locally. Optionally sync selected tasks to Jira or GitHub and deliver GitHub pull requests.",
				label: "Local",
				value: "local",
			},
			{
				description:
					"Sync local issues and milestones to GitHub. GitHub also supports Project intake and pull request delivery.",
				label: "GitHub",
				value: "github",
			},
			{
				description:
					"Sync tasks with Jira Cloud. GitHub pull request delivery is optional.",
				label: "Jira",
				value: "jira",
			},
		],
		question: "Which provider should this local project connect to?",
		recommended: "local",
	},
	{
		header: "Review",
		id: "review",
		options: [
			{
				description:
					"Require independent review for risk or project-specific triggers.",
				label: "Risk-based",
				value: "risk-based",
			},
			{
				description: "Require an independent reviewer for each change.",
				label: "Every change",
				value: "independent",
			},
		],
		question: "Which changes need an independent reviewer?",
		recommended: "risk-based",
	},
] as const;
