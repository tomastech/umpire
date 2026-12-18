import { z } from "zod";
import { syncDestination, syncMode } from "./tracking-target.ts";

const text = z.string().max(512);
const identity = z.strictObject({ email: text, name: text });
const tracker = z.enum(["local", "github", "jira"]);
const choices = z.strictObject({
	approveWorkflows: z.boolean().optional(),
	destination: text.optional(),
	githubProject: text.optional(),
	githubRepo: text.optional(),
	identity: identity.optional(),
	jiraProject: text.optional(),
	jiraSite: text.optional(),
	review: z.enum(["risk-based", "independent"]).optional(),
	startup: z.enum(["on", "off"]).optional(),
	sync: syncMode.optional(),
	syncProvider: z.enum(["github", "jira"]).optional(),
	tracker: tracker.optional(),
	workflows: z.enum(["none", "intake", "delivery", "both"]).optional(),
});
export const setupInput = z.strictObject({
	apply: z
		.string()
		.regex(/^[a-f0-9]{64}$/)
		.optional(),
	choices: choices.optional(),
});
const check = z.object({
	action: z
		.object({
			command: text.optional(),
			label: text,
			url: z.url().startsWith("https://").optional(),
		})
		.optional(),
	detail: z.string().optional(),
	id: text,
	remedy: z.string().optional(),
	required: z.boolean(),
	status: z.enum(["ready", "unavailable", "needs-attention", "blocked"]),
	use: text,
});
export const setupView = z.object({
	applied: z.boolean(),
	baseRevision: z.string(),
	checkout: z.boolean(),
	checks: z.array(check),
	choices,
	component: z.string().optional(),
	configured: z.boolean(),
	destinations: z.array(syncDestination),
	error: z.string().optional(),
	files: z.array(z.string()),
	identity: identity.optional(),
	jiraProjects: z.array(z.object({ key: text, title: text })).optional(),
	projects: z.array(z.object({ title: z.string(), url: z.string() })),
	ready: z.boolean(),
	revision: z.string(),
	root: z.string(),
	savedChoices: choices.optional(),
	stale: z.boolean().optional(),
	verification: z
		.object({
			incomplete: z.boolean(),
			proposals: z.array(z.string()),
			registered: z.array(z.string()),
			tools: z.array(check),
			workflows: z.array(z.string()),
		})
		.optional(),
});
export type SetupInput = z.infer<typeof setupInput>;
export type SetupChoices = z.infer<typeof choices>;
export type SetupCheck = z.infer<typeof check>;
export type SetupView = z.infer<typeof setupView>;
