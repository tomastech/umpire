import { z } from "zod";
import { identifier, sha } from "./contracts.ts";
import { planningSchema } from "./tracking-plan.ts";
import {
	githubRepo,
	jiraOptions,
	syncDestination,
	syncSettings,
} from "./tracking-target.ts";
import { bugCommand } from "./web-guide-bug.ts";

const binding = z.strictObject({
	key: z.string().max(100).nullable(),
	pending: z.boolean(),
	status: z
		.enum(["pending", "synced", "modified", "conflict", "flagged"])
		.optional(),
	target: z.string().max(210),
});

export { moveDestination as dashboardDestination } from "./tracking-plan.ts";
export const githubItemReference = z.strictObject({
	number: z.number().int().positive(),
	repo: githubRepo,
});

const item = z.strictObject({
	bindings: z.array(binding).max(8),
	id: z.uuid(),
	kind: z.enum(["issue", "milestone", "pull_request"]),
	milestone: z.uuid().nullable(),
	pullRequest: z
		.strictObject({
			base: z.string(),
			draft: z.boolean().optional(),
			head: z.string(),
			merged: z.boolean().optional(),
		})
		.optional(),
	revision: z.number().int().nonnegative().default(0),
	state: z.enum(["open", "closed"]),
	title: z.string().max(160),
});
const visiblePlanning = planningSchema.omit({ assignments: true });
export const archivePageSize = 30;
export const archiveFilters = z.strictObject({
	milestone: z.uuid().nullable().optional(),
	owner: planningSchema.shape.owner.nullable(),
	query: z.string().max(4096).optional(),
});
export const archiveEntry = z.strictObject({
	completedAt: z.iso.datetime().nullable(),
	id: z.uuid(),
});
export const dashboardArchive = z.strictObject({
	data: z.strictObject({
		entries: z.array(archiveEntry).max(archivePageSize),
		hasMore: z.boolean(),
	}),
	schemaVersion: z.literal(1),
});
export const dashboardItem = item
	.extend(
		visiblePlanning.pick({
			dueDate: true,
			labels: true,
			owner: true,
			parent: true,
			priority: true,
			stage: true,
			storyPoints: true,
			type: true,
		}).shape,
	)
	.extend({
		canClaim: z.boolean().optional(),
		canEdit: z.boolean().optional(),
	});
export const dashboardSummary = z.strictObject({
	data: z.strictObject({
		canAssign: z.boolean().optional(),
		canEditTasks: z.boolean().optional(),
		canManageSprints: z.boolean().optional(),
		canMove: z.boolean().default(false),
		canSchedule: z.boolean().optional(),
		items: z.array(dashboardItem).max(100),
		moveToken: z
			.string()
			.regex(/^[a-f0-9]{64}$/)
			.optional(),
		operator: planningSchema.shape.owner,
		project: z.string().min(1).max(255),
		sync: z
			.strictObject({
				destinations: z.array(syncDestination),
				settings: syncSettings,
				unavailable: z.boolean().optional(),
			})
			.optional(),
		syncUnavailable: z.boolean().optional(),
		total: z.number().int().nonnegative(),
	}),
	schemaVersion: z.literal(1),
});
export const workloadCardPageSize = 100;
const workloadCount = z.number().int().nonnegative();
const workloadRows = z.strictObject({
	count: workloadCount,
	items: z
		.array(
			z.strictObject({
				date: z.iso.date().nullable(),
				reference: z.string().max(12),
				status: z.string().max(40),
				title: z.string().max(160),
			}),
		)
		.max(workloadCardPageSize),
});
const workloadPeriod = z.strictObject({
	completed: workloadRows,
	due: workloadCount,
	open: workloadRows,
});
export const workloadCard = z.strictObject({
	data: z.strictObject({
		overdue: workloadRows,
		project: dashboardSummary.shape.data.shape.project,
		timeZone: z.string(),
		today: workloadPeriod.extend({ date: z.iso.date() }),
		unscheduled: workloadRows,
		upcoming: workloadRows,
		week: workloadPeriod.extend({ end: z.iso.date(), start: z.iso.date() }),
	}),
	schemaVersion: z.literal(1),
});
export const dashboardProjectPicker = z.strictObject({
	initialProject: z.string().min(1).max(4096).optional(),
	projects: z
		.array(
			z.strictObject({
				name: z.string().min(1).max(255),
				root: z.string().min(1).max(4096),
			}),
		)
		.max(32)
		.optional(),
	selectProject: z.literal(true),
});
const formalLine = (limit: number) =>
	z
		.string()
		.trim()
		.min(1)
		.max(limit)
		.regex(/^[^\p{C}\p{Zl}\p{Zp}]+$/u);
export const proofPath = z
	.string()
	.max(180)
	.regex(/^(?:[\w-]+\/)*[\w-]+\.(?:lean|tla|cfg|mjs)$/);
export const formalResult = z.strictObject({
	command: formalLine(160),
	head: sha.nullable(),
	missing: z.array(proofPath).max(12).optional(),
	observedTool: formalLine(80).optional(),
	origin: z.enum(["local", "actions"]),
	property: formalLine(160),
	reason: formalLine(220),
	repo: githubRepo.optional(),
	sources: z
		.array(
			z.strictObject({
				digest: z.string().regex(/^[a-f0-9]{64}$/),
				path: proofPath,
				pinned: z.boolean(),
			}),
		)
		.max(12),
	status: z.enum(["pass", "fail", "skipped", "blocked", "pending"]),
	target: z.string().regex(/^verify[:_-](lean|tla|tlc|operations)$/i),
	tool: formalLine(80),
});
export type FormalResult = z.infer<typeof formalResult>;
export function formalPresentation(result: FormalResult, head?: string) {
	const gaps: string[] = [];
	if (!result.head) gaps.push("No clean tested commit");
	else if (head && head !== result.head) gaps.push("Different revision");
	if (result.status === "pass" || result.status === "fail") {
		if (!result.sources.length) gaps.push("No proof inputs captured");
		else if (result.missing?.length) gaps.push("Missing declared proof inputs");
		if (result.sources.some((source) => !source.pinned))
			gaps.push("Inputs differ from commit");
	}
	return {
		status: gaps.length ? ("blocked" as const) : result.status,
		warning: gaps.length
			? `Recorded ${result.status} · ${gaps.join(" · ")}`
			: undefined,
	};
}

export function proofURL(
	result: FormalResult,
	source: FormalResult["sources"][number],
) {
	return result.repo && result.head && source.pinned
		? `https://github.com/${result.repo}/blob/${result.head}/${source.path}`
		: undefined;
}

const dashboardGuide = z.strictObject({
	guideId: z.string().regex(/^[a-f0-9]{64}$/),
	head: sha,
	live: z.boolean(),
	name: formalLine(400),
	prerelease: z.boolean(),
	result: z.enum(["passed", "failed", "blocked"]).optional(),
});
export type DashboardGuide = z.infer<typeof dashboardGuide>;
const taskScreenshot = z.strictObject({
	id: z.string().regex(/^[a-f0-9]{64}$/),
	name: formalLine(255),
});
export const dashboardVerificationAssets = z.strictObject({
	bug: z.boolean().optional(),
	guides: z.array(dashboardGuide),
	screenshots: z.array(taskScreenshot),
});
export type DashboardVerificationAssets = z.infer<
	typeof dashboardVerificationAssets
>;
export const dashboardVerificationRequest = z.union([
	z.strictObject({ bug: bugCommand, task: item.shape.id }),
	z.strictObject({
		guideId: dashboardGuide.shape.guideId,
		observationId: identifier.optional(),
		task: item.shape.id,
	}),
	z.strictObject({ imageId: taskScreenshot.shape.id, task: item.shape.id }),
]);

export const dashboardDetail = z.strictObject({
	data: item.extend({
		activity: z
			.array(
				z.strictObject({ action: z.string().max(300), at: z.iso.datetime() }),
			)
			.max(50)
			.optional(),
		body: z.string().max(24_000),
		bodyHtml: z.string().max(512_000).optional(),
		checkoutHead: sha.optional(),
		formal: z.array(formalResult).max(8).optional(),
		githubIssue: githubItemReference.optional(),
		...dashboardVerificationAssets.partial().shape,
		planning: visiblePlanning.optional(),
		reviewRequired: z.boolean().optional(),
		syncProblem: z.string().optional(),
	}),
	schemaVersion: z.literal(1),
});

function githubIssueAction(repo: string, number: string | number) {
	return {
		label: `ISSUE #${number}`,
		url: `https://github.com/${repo}/issues/${number}`,
	};
}

export function taskSyncAction(
	task: Pick<
		z.infer<typeof dashboardDetail>["data"],
		"bindings" | "kind" | "syncProblem"
	>,
	settings?: z.infer<typeof syncSettings>,
) {
	const target = settings?.destination;
	if (!target || settings.mode === "off") return;
	const github = target.startsWith("github:");
	if (!github && (!target.startsWith("jira:") || task.kind === "pull_request"))
		return;
	const binding = task.bindings.find(
		(entry) => entry.target.toLowerCase() === target.toLowerCase(),
	);
	if (binding)
		return binding.pending || task.syncProblem ? "Retry sync" : "Sync now";
	const provider = github ? "GitHub" : "Jira";
	if (task.bindings.length) return `Publish a copy to ${provider}`;
	if (task.syncProblem && task.kind !== "pull_request")
		return `Retry publishing to ${provider}`;
	return `Publish to ${provider}`;
}

export function taskIssueAction(
	task: Pick<
		z.infer<typeof dashboardDetail>["data"],
		"bindings" | "githubIssue" | "kind"
	>,
) {
	if (task.kind === "milestone") return;
	if (task.githubIssue)
		return githubIssueAction(task.githubIssue.repo, task.githubIssue.number);

	const isNumber = /^[1-9]\d*$/;
	for (const { key, pending, target } of task.bindings) {
		if (pending || !key) continue;
		if (target.startsWith("github:")) {
			const repo = githubRepo.safeParse(target.slice("github:".length));
			if (repo.success && isNumber.test(key)) {
				if (task.kind === "pull_request")
					return {
						label: `PR #${key}`,
						url: `https://github.com/${repo.data}/pull/${key}`,
					};
				return githubIssueAction(repo.data, key);
			}
		} else if (target.startsWith("jira:")) {
			const [site, project, extra] = target.slice("jira:".length).split("/");
			const host = jiraOptions.shape.site.safeParse(site);
			const projectKey = jiraOptions.shape.project.safeParse(project);
			if (
				extra === undefined &&
				host.success &&
				projectKey.success &&
				key.startsWith(`${projectKey.data}-`) &&
				isNumber.test(key.slice(projectKey.data.length + 1))
			)
				return {
					label: `JIRA ${key}`,
					url: `https://${host.data}/browse/${key}`,
				};
		}
	}
}

export const dashboardGitAuthor = z.strictObject({
	email: z.string().trim().min(1).max(320).optional(),
	name: z.string().trim().min(1).max(160).optional(),
});

export const reviewLocation = z.strictObject({
	line: z.number().int().positive(),
	path: z
		.string()
		.min(1)
		.max(4096)
		.refine((path) =>
			path.split("/").every((part) => part && part !== "." && part !== ".."),
		),
	side: z.enum(["left", "right"]),
});

export const dashboardPullRequest = z.strictObject({
	data: z.strictObject({
		action: z
			.strictObject({
				contacts: z.array(z.string().max(512)).max(32).optional(),
				label: z.string().max(512),
			})
			.optional(),
		author: z.string().max(160).nullable(),
		base: z.string().min(1).max(4096),
		body: z.string().max(24_000),
		bodyHtml: z.string().max(512_000),
		githubPullRequest: githubItemReference,
		head: z.string().min(1).max(4096),
		headRepository: githubRepo.optional(),
		kind: z.literal("pull_request"),
		reviewLocation: reviewLocation.optional(),
		reviewRequired: z.boolean().optional(),
		state: z.enum(["open", "draft", "closed", "merged"]),
		title: z.string().max(256),
	}),
	schemaVersion: z.literal(1),
});

export const dashboardInlineCard = dashboardDetail.extend({
	data: z.union([dashboardDetail.shape.data, dashboardPullRequest.shape.data]),
});

export const cardBatchLimit = 20;
export const dashboardCards = dashboardInlineCard.extend({
	data: z.union([
		dashboardInlineCard.shape.data,
		z.strictObject({
			items: z.array(dashboardInlineCard.shape.data).min(2).max(cardBatchLimit),
		}),
	]),
});
