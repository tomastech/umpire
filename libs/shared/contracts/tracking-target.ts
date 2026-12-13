import { z } from "zod";

export const githubProjectPattern =
	/^https:\/\/github\.com\/(?:users|orgs)\/([A-Za-z0-9-]+)\/projects\/([1-9][0-9]*)$/;

export const githubRepo = z
	.string()
	.regex(/^[\w.-]+\/[\w.-]+$/)
	.max(200)
	.refine((value) =>
		value.split("/").every((part) => part !== "." && part !== ".."),
	);

export const jiraOptions = z.strictObject({
	closedStatus: z.string().trim().min(1).max(100).default("Done"),
	issueType: z.string().trim().min(1).max(100).default("Task"),
	milestoneType: z.string().trim().min(1).max(100).default("Epic"),
	openStatus: z.string().trim().min(1).max(100).default("To Do"),
	project: z.string().regex(/^[A-Z][A-Z0-9_]{0,31}$/),
	site: z
		.string()
		.toLowerCase()
		.regex(/^[a-z0-9][a-z0-9-]*\.atlassian\.net$/)
		.max(100),
});

export const trackingDestinations = z.strictObject({
	github: z.strictObject({ repo: githubRepo }).optional(),
	jira: jiraOptions.optional(),
});

export const syncMode = z.enum(["off", "manual", "automatic"]);
export const syncStage = z.enum([
	"backlog",
	"ready",
	"in-progress",
	"in-review",
	"blocked",
	"done",
]);
export const syncSettings = z.strictObject({
	destination: z.string().min(1).max(320).optional(),
	githubProject: z.string().regex(githubProjectPattern).optional(),
	mode: syncMode,
	stages: z
		.partialRecord(
			syncStage,
			z
				.string()
				.trim()
				.min(1)
				.max(100)
				.regex(/^[^\p{Cc}]+$/u),
		)
		.optional(),
});
export type SyncSettings = z.infer<typeof syncSettings>;
export const syncDestination = z.strictObject({
	githubProject: z.string().regex(githubProjectPattern).optional(),
	key: z.string().min(1).max(320),
	label: z.string().min(1).max(320),
});
export type SyncDestination = z.infer<typeof syncDestination>;
