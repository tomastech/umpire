import {
	createHmac,
	randomBytes,
	randomUUID,
	timingSafeEqual,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { basename } from "node:path";
import {
	RESOURCE_MIME_TYPE,
	registerAppResource,
} from "@modelcontextprotocol/ext-apps/server";
import { fromJsonSchema, type McpServer } from "@modelcontextprotocol/server";
import { nextFriday } from "@umpire/contracts/calendar";
import { sha } from "@umpire/contracts/contracts";
import {
	archiveEntry,
	archiveFilters,
	cardBatchLimit,
	dashboardArchive,
	dashboardCards,
	dashboardDestination,
	dashboardDetail,
	dashboardGitAuthor,
	dashboardProjectPicker,
	dashboardSummary,
	githubItemReference,
	reviewLocation,
	workloadCard,
} from "@umpire/contracts/dashboard-model";
import { planningSchema } from "@umpire/contracts/tracking-plan";
import { syncSettings } from "@umpire/contracts/tracking-target";
import {
	type ActionList,
	type ActionRecord,
	actionCard,
	actionRequest,
	actionResponse,
	createSurface,
	isPending,
	type Widget,
	widgetSelection,
} from "@umpire/contracts/widgets";
import { fromMarkdown } from "mdast-util-from-markdown";
import { z } from "zod";
import {
	connectedDashboardProjects,
	rememberDashboardProject,
} from "./dashboard-projects.ts";
import { isInternalMarker, recordSuffix } from "./markdown-markers.ts";
import { icons, toolMetadata } from "./mcp-icons.ts";
import { readSyncSettings } from "./preferences.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { projectRoot } from "./project-config.ts";
import { pullRequestAction } from "./pull-request-action.ts";
import {
	autoSyncChanged,
	getSyncConfiguration,
	saveSyncSettings,
	syncSelected,
} from "./sync-policy.ts";
import { githubOperator, githubRepositoryId } from "./tracking-github.ts";
import { committerIdentity, humanCreator } from "./tracking-identity.ts";
import { remoteTextFlagged } from "./tracking-review.ts";
import {
	draft,
	itemId,
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";
import { actionText, requestAction, respondToAction } from "./user-actions.ts";
import { summarizeWorkloadCard } from "./workload-summary.ts";

export const dashboardURI = "ui://umpire/dashboard/v1.html";
export const workItemURI = "ui://umpire/work-item/v1.html";
export const workloadSummaryURI = "ui://umpire/workload-summary/v1.html";
export type DashboardHTML =
	| string
	| { dashboard: string; workItem: string; workloadSummary?: string };
type SelectProject = () => Promise<string>;
type DashboardResult = {
	widget?: Widget;
	data: unknown;
	text: string;
	meta?: Record<string, unknown>;
};

async function readCards<T>(
	single: T,
	items: T[] | undefined,
	read: (ref: T) => Promise<DashboardResult>,
): Promise<DashboardResult> {
	if (!items) return read(single);
	const cards: DashboardResult[] = [];
	for (const item of items) cards.push(await read(item));
	if (cards.length === 1 && cards[0]) return cards[0];
	return {
		data: { items: cards.map((card) => card.data) },
		meta: { items: cards.map((card) => card.meta ?? {}) },
		text: cards.map((card) => card.text).join("\n"),
	};
}

declare const Bun: {
	markdown: {
		html(
			body: string,
			options: { noHtmlBlocks: true; noHtmlSpans: true },
		): string;
	};
};
type MarkdownElement = {
	getAttribute(name: string): string | null;
	removeAttribute(name: string): void;
	remove(): void;
};
declare class HTMLRewriter {
	on(
		selector: string,
		handlers: { element(element: MarkdownElement): void },
	): this;
	transform(html: string): string;
}

function visibleMarkdown(body: string) {
	if (!body.includes("<!--")) return body;
	const lines = body.split(/\r\n?|\n/);
	for (const node of fromMarkdown(body).children) {
		if (node.type === "html" && node.position && isInternalMarker(node.value))
			lines[node.position.start.line - 1] = "";
	}
	return lines.join("\n");
}

function markdown(body: string) {
	return new HTMLRewriter()
		.on("a", {
			element(link) {
				const url = URL.parse(link.getAttribute("href") ?? "");
				if (url?.protocol !== "https:" && url?.protocol !== "http:")
					link.removeAttribute("href");
			},
		})
		.on("img", {
			element(image) {
				image.remove();
			},
		})
		.transform(
			Bun.markdown.html(visibleMarkdown(body), {
				noHtmlBlocks: true,
				noHtmlSpans: true,
			}),
		);
}

async function readGitHubItem(
	cwd: string,
	{ repo, number }: z.infer<typeof githubItemReference>,
	resource: "issues" | "pulls",
): Promise<unknown> {
	const remotes = await runProcess("git", ["remote", "-v"], {
		cwd,
		localGitOnly: true,
		maxBytes: 32_000,
		timeoutMs: 5_000,
	});
	const endpoints = [
		`https://github.com/${repo}`,
		`git@github.com:${repo}`,
		`ssh://git@github.com/${repo}`,
	].flatMap((url) => [url.toLowerCase(), `${url.toLowerCase()}.git`]);
	if (
		!remotes
			.split("\n")
			.some((line) =>
				endpoints.includes(
					line.match(/\t(.+) \(fetch\)$/)?.[1]?.toLowerCase() ?? "",
				),
			)
	)
		throw new TrackingError(
			"The GitHub record is outside the selected project.",
		);
	const response = await runProcess(
		"gh",
		["api", "--hostname", "github.com", `repos/${repo}/${resource}/${number}`],
		{ cwd, maxBytes: 512_000, timeoutMs: 12_000 },
	);
	return JSON.parse(response);
}

type Binding = ReturnType<TrackingStore["binding"]>;
const githubId = z.number().int().positive().optional().catch(undefined);
async function cardBinding(
	cwd: string,
	reference: z.infer<typeof githubItemReference>,
	binding: Binding,
	itemId?: number,
	repositoryId?: number,
) {
	const saved = binding?.snapshot.github;
	if (
		!saved ||
		binding.pending ||
		binding.key !== String(reference.number) ||
		saved.itemId !== itemId
	)
		return;
	const actual =
		repositoryId ??
		(await githubRepositoryId(cwd, reference.repo).catch(() => undefined));
	if (saved.repositoryId === actual) return binding;
}

function previewBody(body: string) {
	const limit = 24_000;
	if (body.length <= limit) return body;
	const start = body.lastIndexOf("\n", limit - 1) + 1;
	const end = body.indexOf("\n", limit);
	const line = body.slice(start, end === -1 ? undefined : end).trimEnd();
	return body.slice(0, isInternalMarker(line) ? start : limit);
}

function textNeedsReview(title: string, body: string, binding: Binding) {
	if (!binding) return remoteTextFlagged(title, body);
	return (
		!!binding.review ||
		binding.snapshot.title !== title ||
		binding.snapshot.body !== body
	);
}
function cardPlanning(planning: ReturnType<TrackingStore["get"]>["planning"]) {
	if (!planning) return {};
	const { assignments: _assignments, ...visible } = planning;
	return { planning: visible };
}
async function githubDetail(
	cwd: string,
	reference: z.infer<typeof githubItemReference>,
	candidate?: ReturnType<TrackingStore["get"]>,
	saved?: Binding,
) {
	const { number, repo } = reference;
	const issue = z
		.object({
			body: z.string().nullable(),
			id: githubId,
			number: githubItemReference.shape.number,
			pull_request: z.never().optional(),
			state: z.enum(["open", "closed"]),
			title: z.string(),
		})
		.parse(await readGitHubItem(cwd, reference, "issues"));
	if (issue.number !== number)
		throw new TrackingError("The selected issue has changed.");
	const binding = await cardBinding(cwd, reference, saved, issue.id);
	const local = binding && candidate;
	const remoteBody = (issue.body ?? "").replace(recordSuffix, "");
	const flagged = textNeedsReview(issue.title, remoteBody, binding);
	const body = local?.body ?? (flagged ? "" : previewBody(remoteBody));
	const title =
		local?.title ??
		(flagged ? "Task text requires human review" : issue.title.slice(0, 160));
	return {
		data: {
			bindings: [],
			...(flagged && { reviewRequired: true }),
			body,
			bodyHtml: markdown(body),
			githubIssue: { number, repo },
			...cardPlanning(local?.planning),
			id: local?.id ?? randomUUID(),
			kind: "issue",
			milestone: null,
			revision: 0,
			state: issue.state,
			title,
		},
		text: `#${number} · ${title}`,
	};
}

const pullRequestResponse = z.object({
	base: z.object({
		ref: z.string(),
		repo: z.object({ full_name: githubItemReference.shape.repo, id: githubId }),
	}),
	body: z.string().nullable(),
	draft: z.boolean(),
	head: z.object({
		ref: z.string(),
		repo: z.object({ full_name: githubItemReference.shape.repo }).nullish(),
		sha: sha.optional(),
	}),
	id: githubId,
	merged: z.boolean(),
	number: githubItemReference.shape.number,
	state: z.enum(["open", "closed"]),
	title: z.string(),
	user: z.object({ login: z.string() }).nullable(),
});

async function viewerGitAuthor(cwd: string, login: string) {
	const identity = await committerIdentity(cwd);
	if (!identity) return;
	const viewer = await githubOperator(cwd, identity).catch(() => undefined);
	if (viewer === login.toLowerCase())
		return dashboardGitAuthor.safeParse(identity).data;
}

async function changedLine(cwd: string, repo: string, number: number) {
	try {
		const response = await runProcess(
			"gh",
			[
				"api",
				"--hostname",
				"github.com",
				`repos/${repo}/pulls/${number}/files?per_page=1`,
			],
			{ cwd, maxBytes: 96_000, timeoutMs: 4_000 },
		);
		const [file] = z
			.array(z.object({ filename: z.string(), patch: z.string().optional() }))
			.max(1)
			.parse(JSON.parse(response));
		if (!file?.patch || remoteTextFlagged(file.filename)) return;
		let left = 0;
		let right = 0;
		for (const line of file.patch.split("\n")) {
			const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(line);
			if (hunk) {
				left = Number(hunk[1]);
				right = Number(hunk[2]);
			} else if (line.startsWith("+") && right > 0) {
				return reviewLocation.parse({
					line: right,
					path: file.filename,
					side: "right",
				});
			} else if (line.startsWith("-") && left > 0) {
				return reviewLocation.parse({
					line: left,
					path: file.filename,
					side: "left",
				});
			} else if (line.startsWith(" ")) {
				left++;
				right++;
			}
		}
	} catch {
		// Binary, unavailable and oversized diffs still have a pull request link.
	}
}

async function githubPullRequestDetail(
	cwd: string,
	reference: z.infer<typeof githubItemReference>,
	byLocalId: boolean,
	candidate?: ReturnType<TrackingStore["get"]>,
	saved?: Binding,
) {
	const { number, repo } = reference;
	const pull = pullRequestResponse.parse(
		await readGitHubItem(cwd, reference, "pulls"),
	);
	if (
		pull.number !== number ||
		pull.base.repo.full_name.toLowerCase() !== repo.toLowerCase()
	)
		throw new TrackingError("The selected pull request has changed.");
	const binding = await cardBinding(
		cwd,
		reference,
		saved,
		pull.id,
		pull.base.repo.id,
	);
	if (byLocalId && !binding) return;
	const local = binding && candidate;

	const remoteBody = (pull.body ?? "").replace(recordSuffix, "");
	const flagged =
		textNeedsReview(pull.title, remoteBody, binding) ||
		remoteTextFlagged(pull.head.ref, pull.base.ref, pull.user?.login ?? "");
	const body = local?.body ?? (flagged ? "" : previewBody(remoteBody));
	const title =
		local?.title ??
		(flagged
			? "Pull request text requires human review"
			: pull.title.slice(0, 256));
	const state = pull.merged
		? "merged"
		: pull.state === "open" && pull.draft
			? "draft"
			: pull.state;
	const author = flagged ? null : (pull.user?.login ?? null);
	const [gitAuthor, location, action] = await Promise.all([
		author ? viewerGitAuthor(cwd, author) : undefined,
		flagged ? undefined : changedLine(cwd, repo, number),
		pull.state === "open"
			? pullRequestAction(cwd, repo, number, pull.head.sha)
			: undefined,
	]);
	return {
		...(gitAuthor && { meta: { gitAuthor } }),
		data: {
			...(flagged && { reviewRequired: true }),
			...(action && { action }),
			author,
			base: local?.pullRequest?.base ?? (flagged ? "Withheld" : pull.base.ref),
			body,
			bodyHtml: markdown(body),
			githubPullRequest: reference,
			head: local?.pullRequest?.head ?? (flagged ? "Withheld" : pull.head.ref),
			...(pull.head.repo && { headRepository: pull.head.repo.full_name }),
			kind: "pull_request",
			...(location && { reviewLocation: location }),
			state,
			title,
		},
		text: `Pull request #${number} · ${title} · https://github.com/${repo}/pull/${number}`,
	};
}

async function projectIdentity(selected: string) {
	const rooted = await projectRoot(selected);
	const { primary } = await trackingSource(rooted);
	const [selection, rootIdentity, primaryIdentity] = await Promise.all([
		realpath(selected),
		stat(rooted, { bigint: true }),
		stat(primary, { bigint: true }),
	]);
	if (!rootIdentity.isDirectory() || !primaryIdentity.isDirectory()) {
		throw new TrackingError("Select a project directory.");
	}
	return {
		identity: JSON.stringify([
			selected,
			selection,
			rooted,
			primary,
			String(rootIdentity.dev),
			String(rootIdentity.ino),
			String(primaryIdentity.dev),
			String(primaryIdentity.ino),
		]),
		primary,
	};
}

export async function dashboardGrant(selected: string): Promise<SelectProject> {
	const grant = await projectIdentity(selected);
	return async () => {
		if ((await projectIdentity(selected)).identity !== grant.identity)
			throw new TrackingError("The selected project has changed.");
		return grant.primary;
	};
}

function wire(schema: z.ZodType) {
	return fromJsonSchema(
		z.toJSONSchema(schema) as unknown as Parameters<typeof fromJsonSchema>[0],
	);
}

export function registerDashboard(
	server: McpServer,
	html: DashboardHTML,
	selectProject?: SelectProject,
	capacity = { active: 0 },
	allowStatusChanges = !selectProject,
	browser = false,
) {
	const signingKey = randomBytes(32);
	const localEdits = browser || (!selectProject && allowStatusChanges);
	function ticket(primary: string, action: ActionRecord) {
		return createHmac("sha256", signingKey)
			.update(JSON.stringify([primary, action.id, action.revision]))
			.digest("hex");
	}
	function tickets(primary: string, list: ActionList) {
		return Object.fromEntries(
			list.actions.map((action) => [action.id, ticket(primary, action)]),
		);
	}
	function actionView(
		primary: string,
		store: TrackingStore | null,
		one?: ActionRecord,
	): DashboardResult {
		const data: ActionList = one
			? {
					actions: isPending(one) ? [one] : [],
					recent: isPending(one) ? [] : [one],
				}
			: (store?.actions() ?? { actions: [], recent: [] });
		return {
			data,
			meta: { actionTickets: tickets(primary, data) },
			text: one
				? actionText(one)
				: [
						...data.actions.map(actionText),
						...data.recent.map((a) => `Recent · ${actionText(a)}`),
					].join("\n") || "No pending requests.",
			widget: one?.request.component ?? "ActionList",
		};
	}
	async function saved(
		primary: string,
		item: { id: string; revision: number },
		text: string,
		previous = 0,
	) {
		const sync =
			localEdits && item.revision !== previous
				? await autoSyncChanged(primary, item.id, previous === 0)
				: undefined;
		return { data: { id: item.id, ...(sync && { sync }) }, text };
	}
	function resource(
		name: string,
		uri: string,
		text: string,
		preferredDisplayMode?: "inline" | "fullscreen",
	) {
		const resourceMeta = {
			"openai/ui": {
				availableDisplayModes: ["inline", "fullscreen"],
				...(preferredDisplayMode && { preferredDisplayMode }),
			},
			ui: { csp: { connectDomains: [], resourceDomains: [] } },
		};
		registerAppResource(
			server,
			name,
			uri,
			{ _meta: resourceMeta, icons },
			async () => ({
				contents: [
					{
						_meta: resourceMeta,
						mimeType: RESOURCE_MIME_TYPE,
						text,
						uri,
					},
				],
			}),
		);
	}
	resource(
		"umpire-project-planner",
		dashboardURI,
		typeof html === "string" ? html : html.dashboard,
		selectProject ? undefined : "fullscreen",
	);
	if (!selectProject)
		resource(
			"umpire-task",
			workItemURI,
			typeof html === "string" ? html : html.workItem,
			"inline",
		);

	const root = z.strictObject({ projectRoot: z.string().max(4096) });
	const scope = selectProject ? z.strictObject({}) : root;

	function request<T extends z.ZodType>(
		schema: T,
		work: (
			args: z.output<T>,
			primary: string,
			store: TrackingStore | null,
			moveToken?: string,
		) => DashboardResult | Promise<DashboardResult>,
		mode:
			| "read"
			| "open"
			| "move"
			| "card"
			| "create"
			| "settings"
			| "request"
			| "response" = "read",
		widget?: Widget,
	) {
		return async (input: unknown) => {
			let store: TrackingStore | null = null;
			if (capacity.active >= 4) {
				return {
					content: [
						{
							text: "The planner is busy. Try again shortly.",
							type: "text" as const,
						},
					],
					isError: true,
				};
			}
			capacity.active++;
			try {
				const parsed = schema.parse(input);
				let primary: string;
				let moveToken: string | undefined;
				if (selectProject) primary = await selectProject();
				else {
					const { projectRoot: selectedRoot, moveToken: presented } =
						parsed as { projectRoot: string; moveToken?: string };
					const selected = await projectIdentity(selectedRoot);
					primary = selected.primary;
					if (
						mode === "move" ||
						mode === "settings" ||
						mode === "create" ||
						mode === "open" ||
						(browser && (mode === "read" || mode === "response"))
					) {
						const expected = createHmac("sha256", signingKey)
							.update(selected.identity)
							.digest();
						if (mode !== "open") {
							if (
								!presented ||
								!timingSafeEqual(expected, Buffer.from(presented, "hex"))
							)
								throw new TrackingError("Reopen the selected dashboard.");
						} else moveToken = expected.toString("hex");
					}
				}
				store =
					mode === "create" || mode === "request"
						? await TrackingStore.open(primary)
						: mode === "move" || mode === "response"
							? await TrackingStore.openExisting(primary)
							: await TrackingStore.openReadOnly(primary);
				const result = await work(parsed, primary, store, moveToken);
				const name = result.widget ?? widget;
				const surface = name
					? createSurface(name, randomUUID(), result.data)
					: undefined;
				if (!selectProject && mode === "open")
					await rememberDashboardProject(primary);
				return {
					...((result.meta || mode === "card" || surface) && {
						_meta: {
							...result.meta,
							...((mode === "card" || result.widget) && {
								cardProjectRoot: primary,
							}),
						},
					}),
					content: [
						{ text: result.text, type: "text" as const },
						...(surface
							? [
									{
										resource: {
											mimeType: "application/a2ui+json",
											text: JSON.stringify(surface),
											uri:
												"ui://umpire/surfaces/" +
												surface.createSurface.surfaceId,
										},
										type: "resource" as const,
									},
								]
							: []),
					],
					structuredContent: { data: result.data, schemaVersion: 1 },
				};
			} catch {
				return {
					content: [
						{
							text:
								mode === "move"
									? "The change could not be confirmed. Refresh the dashboard and check the task before trying again."
									: "Umpire could not read the selected project or task.",
							type: "text" as const,
						},
					],
					isError: true,
				};
			} finally {
				store?.close();
				capacity.active--;
			}
		};
	}

	const summaryCard = request(
		root,
		(_args, primary, store) => {
			const data = summarizeWorkloadCard(
				store?.summaryEntries() ?? [],
				basename(primary).slice(0, 255) || "Project",
			);
			return {
				data,
				text: `${data.project} · ${data.timeZone}. Today (${data.today.date}): ${data.today.due} due, ${data.today.completed.count} completed. Week (${data.week.start} to ${data.week.end}): ${data.week.due} due, ${data.week.open.count} open, ${data.week.completed.count} completed. ${data.overdue.count} overdue, ${data.upcoming.count} due after this week, ${data.unscheduled.count} unscheduled.`,
			};
		},
		"read",
		"WorkloadSummary",
	);
	if (
		!selectProject &&
		!browser &&
		typeof html !== "string" &&
		html.workloadSummary
	) {
		resource(
			"umpire-workload-summary",
			workloadSummaryURI,
			html.workloadSummary,
			"inline",
		);
		server.registerTool(
			"umpire_show_summary",
			{
				_meta: {
					"openai/ui": { preferredModelDisplayMode: "inline" },
					ui: { resourceUri: workloadSummaryURI },
				},
				...toolMetadata("Umpire Workload Summary", "read"),
				description:
					"Show today's and this week's workload for the selected local project. Use for $umpire summary.",
				inputSchema: wire(root),
				outputSchema: wire(workloadCard),
			},
			summaryCard,
		);
	}

	const readScope =
		browser && !selectProject
			? root.extend({ moveToken: z.string().regex(/^[a-f0-9]{64}$/) })
			: scope;
	const page = readScope.extend({
		offset: z.number().int().nonnegative().optional(),
	});
	async function summary(
		primary: string,
		store: TrackingStore | null,
		offset = 0,
		moveToken?: string,
	) {
		const actor = await humanCreator(primary, false);
		const stamp = store?.workloadStamp();
		const items = (store?.list(100, offset, undefined, actor) ?? []).map(
			({
				bindings,
				canClaim,
				canEdit,
				id,
				kind,
				milestone,
				pullRequest,
				revision,
				state,
				title,
				planning,
			}) => {
				const {
					dueDate,
					labels,
					owner,
					parent,
					priority,
					stage,
					storyPoints,
					type,
				} = planning ?? {};
				return {
					bindings,
					canClaim,
					canEdit,
					dueDate,
					id,
					kind,
					labels,
					milestone,
					owner,
					parent,
					priority,
					pullRequest,
					revision,
					stage,
					state,
					storyPoints,
					title,
					type,
				};
			},
		);
		const total = store?.count() ?? 0;
		const sync = localEdits
			? await getSyncConfiguration(primary).catch(() => null)
			: undefined;
		const { name: operator } = actor;
		const name = basename(primary).slice(0, 255) || "Project";
		const lines = items
			.slice(0, 8)
			.map(
				({ title, state, kind }) =>
					"- " +
					title +
					" (" +
					(kind === "issue" ? "task" : kind) +
					", " +
					state +
					")",
			);
		const inbox = localEdits ? store?.actions() : undefined;
		const workloadStamp =
			stamp &&
			createHmac("sha256", signingKey)
				.update(JSON.stringify([primary, stamp, actor, sync, total, inbox]))
				.digest("hex");
		const showOperator =
			browser ||
			!selectProject ||
			items.some((item) => item.owner === operator);
		return {
			...((showOperator || workloadStamp) && {
				meta: {
					...(inbox &&
						offset === 0 &&
						(inbox.actions.length || inbox.recent.length) && {
							actionTickets: tickets(primary, inbox),
							inbox: createSurface("ActionList", randomUUID(), inbox),
						}),
					...(showOperator && { operator }),
					...(workloadStamp && { workloadStamp }),
				},
			}),
			data: {
				...((!selectProject || browser) && {
					canAssign: true,
					canSchedule: true,
				}),
				...(browser && { canEditTasks: true }),
				...(sync && { sync }),
				...(sync === null && { syncUnavailable: true }),
				...(localEdits && { canManageSprints: true }),
				canMove: allowStatusChanges,
				items,
				project: name,
				total,
				...(moveToken && { moveToken }),
			},
			text: [`${name} · ${total} tracked`, ...lines].join("\n"),
		};
	}
	server.registerTool(
		"umpire_show_dashboard",
		{
			_meta: {
				...(selectProject
					? {}
					: { "openai/ui": { preferredModelDisplayMode: "fullscreen" } }),
				ui: { resourceUri: dashboardURI },
			},
			...toolMetadata("Umpire Dashboard", selectProject ? "read" : "append"),
			description:
				"Open the project dashboard to view the work board, sprint progress and weekly due dates. Use when the user asks for the Umpire dashboard or types $umpire dashboard." +
				(selectProject
					? ""
					: " Remember the project in the local project picker."),
			inputSchema: wire(scope),
			outputSchema: wire(dashboardSummary),
		},
		request(
			scope,
			(_args, primary, store, moveToken) =>
				summary(primary, store, 0, moveToken),
			"open",
		),
	);
	server.registerTool(
		"umpire_dashboard_refresh",
		{
			_meta: { ui: { visibility: ["app"] } },
			...toolMetadata("Refresh the dashboard", "read"),
			description: "Read a page of the currently selected project workload.",
			inputSchema: wire(page),
			outputSchema: wire(dashboardSummary),
		},
		request(page, ({ offset }, primary, store) =>
			summary(primary, store, offset),
		),
	);

	const archive = readScope.extend({
		after: archiveEntry.optional(),
		filters: archiveFilters.optional(),
	});
	server.registerTool(
		"umpire_dashboard_archive",
		{
			_meta: { ui: { visibility: ["app"] } },
			...toolMetadata("Read completed work", "read"),
			description:
				"Read the next page of completed task and pull request dates.",
			inputSchema: wire(archive),
			outputSchema: wire(dashboardArchive),
		},
		request(archive, ({ after, filters }, _primary, store) => ({
			data: store?.archivePage(after, filters) ?? {
				entries: [],
				hasMore: false,
			},
			text: "Completed work in reverse chronological order.",
		})),
	);

	const local = root.extend({
		moveToken: z.string().regex(/^[a-f0-9]{64}$/),
	});
	const revision = z.number().int().nonnegative();
	const syncNotice = localEdits
		? " Automatic sync can publish this change to GitHub or Jira."
		: "";
	if (allowStatusChanges) {
		const move = (selectProject ? z.strictObject({}) : local).extend({
			destination: dashboardDestination,
			expectedRevision: revision,
			id: itemId,
		});
		server.registerTool(
			"umpire_dashboard_move",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Move a task", "change", localEdits),
				description: `Change a task's status in the local tracker.${syncNotice}`,
				inputSchema: wire(move),
			},
			request(
				move,
				async ({ id, expectedRevision, destination }, primary, store) => {
					if (!store) throw new TrackingError("Unknown local task.");
					const item = store.move(
						id,
						expectedRevision,
						destination,
						await humanCreator(primary, false),
					);
					return saved(primary, item, "Status saved.", expectedRevision);
				},
				"move",
			),
		);
	}
	if (!selectProject) {
		const mascot = readFileSync(
			new URL("./ui/assets/umpire.webp", import.meta.url),
			"base64",
		);
		server.registerTool(
			"umpire_open_dashboard",
			{
				_meta: {
					"openai/ui": { entrypoints: [{ type: "thread" }] },
					ui: { resourceUri: dashboardURI, visibility: ["app"] },
				},
				...toolMetadata("Umpire Dashboard", "read"),
				description: "Open the Umpire dashboard from the Codex Open menu.",
				icons: [
					{
						mimeType: "image/webp",
						sizes: ["192x192"],
						src: `data:image/webp;base64,${mascot}`,
					},
					...icons,
				],
				inputSchema: wire(z.strictObject({})),
				outputSchema: wire(dashboardProjectPicker),
			},
			async () => ({
				content: [{ text: "Choose an Umpire project.", type: "text" as const }],
				structuredContent: {
					...(await connectedDashboardProjects()),
					selectProject: true,
				},
			}),
		);
	}
	const editScope = selectProject ? z.strictObject({}) : local;
	if (localEdits) {
		const configure = editScope.extend({ settings: syncSettings });
		server.registerTool(
			"umpire_dashboard_sync_settings",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Save sync preferences", "change"),
				description: "Save your sync preferences for this local project.",
				inputSchema: wire(configure),
			},
			request(
				configure,
				async ({ settings }, primary) => {
					await saveSyncSettings(primary, settings);
					return { data: {}, text: "Sync settings saved." };
				},
				"settings",
			),
		);
		const selected = editScope.extend({
			expectedRevision: revision,
			expectedSettings: syncSettings,
			id: itemId,
		});
		server.registerTool(
			"umpire_dashboard_sync_task",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Sync a task", "change", true),
				description:
					"Sync the selected local task to your configured destination.",
				inputSchema: wire(selected),
			},
			request(
				selected,
				async ({ id, expectedRevision, expectedSettings }, primary, store) => {
					if (store?.get(id).revision !== expectedRevision)
						throw new TrackingError("Refresh the task before syncing it.");
					const sync = await syncSelected(primary, id, {
						revision: expectedRevision,
						settings: expectedSettings,
					}).catch((error: unknown) => ({
						message:
							error instanceof TrackingError
								? error.message
								: "Sync pending. Check the connection and configured destination.",
						synced: false,
					}));
					return { data: { id, sync }, text: sync.message };
				},
				"move",
			),
		);
		const sprint = editScope.extend({
			dueDate: planningSchema.shape.dueDate.unwrap(),
			title: draft.shape.title,
		});
		server.registerTool(
			"umpire_dashboard_create_sprint",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Create a sprint", "append", true),
				description: `Create a sprint in the selected local project.${syncNotice}`,
				inputSchema: wire(sprint),
			},
			request(
				sprint,
				({ dueDate, title }, primary, store) => {
					if (!store)
						throw new TrackingError("Could not open the local tracker.");
					const item = store.save(undefined, "milestone", {
						planning: { dueDate },
						title,
					});
					return saved(primary, item, "Sprint created.");
				},
				"create",
			),
		);
		const sprintLink = editScope.extend({
			expectedRevision: revision,
			id: itemId,
			milestone: itemId.nullable(),
		});
		server.registerTool(
			"umpire_dashboard_set_sprint",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Change a task’s sprint", "change", true),
				description: `Set or clear a task's sprint in the local tracker.${syncNotice}`,
				inputSchema: wire(sprintLink),
			},
			request(
				sprintLink,
				async ({ expectedRevision, id, milestone }, primary, store) => {
					if (store?.get(id).kind !== "issue")
						throw new TrackingError("Unknown task.");
					const item = store.saveIfRevision(
						id,
						expectedRevision,
						{ milestone },
						undefined,
						await humanCreator(primary, false),
					);
					return saved(primary, item, "Sprint saved.", expectedRevision);
				},
				"move",
			),
		);
	}
	if (browser) {
		const fields = { body: z.string().max(24_000), title: draft.shape.title };
		const create = editScope.extend(fields);
		server.registerTool(
			"umpire_dashboard_create",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Create a task", "append", true),
				description: `Create a task in the selected local project.${syncNotice}`,
				inputSchema: wire(create),
			},
			request(
				create,
				async ({ title, body }, primary, store) => {
					if (!store)
						throw new TrackingError("Could not open the local tracker.");
					const owner = await humanCreator(
						primary,
						(await trackingSource(primary)).git,
					);
					const item = store.save(
						undefined,
						"issue",
						{
							body,
							planning: { dueDate: nextFriday(), owner: owner.name },
							title,
						},
						{ creator: owner.name, creatorEmail: owner.email },
					);
					return saved(primary, item, "Task created.");
				},
				"create",
			),
		);
		const edit = editScope.extend({
			...fields,
			expectedRevision: revision,
			id: itemId,
		});
		server.registerTool(
			"umpire_dashboard_edit",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Edit a task", "change", true),
				description: `Update a local task title and description.${syncNotice}`,
				inputSchema: wire(edit),
			},
			request(
				edit,
				async ({ id, expectedRevision, title, body }, primary, store) => {
					if (store?.get(id).kind !== "issue")
						throw new TrackingError("Unknown task.");
					const item = store.saveIfRevision(
						id,
						expectedRevision,
						{ body, title },
						undefined,
						await humanCreator(primary, false),
					);
					return saved(primary, item, "Task saved.", expectedRevision);
				},
				"move",
			),
		);
	}
	if (!selectProject || browser) {
		const assignment = editScope.extend({
			expectedRevision: revision,
			id: itemId,
			owner: planningSchema.shape.owner.unwrap().nullable(),
		});
		server.registerTool(
			"umpire_dashboard_assign",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Change a task’s assignee", "change", localEdits),
				description: `Set or clear a task's local assignee.${syncNotice}`,
				inputSchema: wire(assignment),
			},
			request(
				assignment,
				async ({ id, expectedRevision, owner }, primary, store) => {
					if (!store) throw new TrackingError("Unknown local task.");
					const item = store.assign(
						id,
						expectedRevision,
						owner,
						await humanCreator(primary, false),
					);
					return saved(primary, item, "Assignee saved.", expectedRevision);
				},
				"move",
			),
		);

		const schedule = editScope.extend({
			dueDate: planningSchema.shape.dueDate.unwrap(),
			expectedRevision: revision,
			id: itemId,
		});
		server.registerTool(
			"umpire_dashboard_schedule",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Change a task’s due date", "change", localEdits),
				description: `Set or clear a due date in the selected local tracker.${syncNotice}`,
				inputSchema: wire(schedule),
			},
			request(
				schedule,
				async ({ dueDate, expectedRevision, id }, primary, store) => {
					if (!store) throw new TrackingError("Unknown local task.");
					const item = store.schedule(
						id,
						expectedRevision,
						dueDate,
						await humanCreator(primary, false),
					);
					return saved(primary, item, "Due date saved.", expectedRevision);
				},
				"move",
			),
		);
	}

	const detail = readScope.extend({ id: itemId });
	function localDetail(
		id: string,
		store: TrackingStore | null,
		destination?: string,
	) {
		if (!store) throw new TrackingError("Unknown local task.");
		const {
			bindings,
			body,
			kind,
			milestone,
			planning,
			pullRequest,
			revision,
			state,
			title,
		} = store.details(id, 8, destination);
		return {
			data: {
				activity: store.activity(id),
				bindings,
				body,
				bodyHtml: markdown(body),
				id,
				kind,
				milestone,
				pullRequest,
				revision,
				state,
				title,
				...cardPlanning(planning),
			},
			text: title,
		};
	}
	server.registerTool(
		"umpire_dashboard_item",
		{
			_meta: { ui: { visibility: ["app"] } },
			...toolMetadata("Read a dashboard item", "read"),
			description:
				"Read a task or milestone selected in the project dashboard.",
			inputSchema: wire(detail),
			outputSchema: wire(dashboardDetail),
		},
		request(detail, async ({ id }, primary, store) => {
			const settings = localEdits
				? await readSyncSettings(primary).catch(() => undefined)
				: undefined;
			const destination =
				settings?.mode === "off" ? undefined : settings?.destination;
			const item = localDetail(id, store, destination);
			const formal = store?.formalResults(id);
			const checkoutHead = formal?.length
				? await runProcess("git", ["rev-parse", "--verify", "HEAD"], {
						cwd: primary,
						localGitOnly: true,
						timeoutMs: 5000,
					}).catch(() => undefined)
				: undefined;
			const syncProblem = destination && store?.syncProblem(id, destination);
			return {
				...item,
				data: {
					...item.data,
					...(formal?.length && { checkoutHead, formal }),
					...(syncProblem && { syncProblem }),
				},
			};
		}),
	);
	if (localEdits) {
		const reply = readScope.extend({ action: actionResponse });
		server.registerTool(
			"umpire_respond_action",
			{
				_meta: { ui: { visibility: ["app"] } },
				...toolMetadata("Respond to a request", "change", true),
				description:
					"Record one local response to the displayed request or recheck its GitHub run. Never grants delivery permissions.",
				inputSchema: wire(reply),
				outputSchema: wire(actionCard),
			},
			request(
				reply,
				async ({ action }, primary, store) => {
					if (
						!store ||
						!timingSafeEqual(
							Buffer.from(action.token, "hex"),
							Buffer.from(ticket(primary, store.userAction(action.id)), "hex"),
						)
					)
						throw new TrackingError("Reopen the request.");
					const updated = await respondToAction(primary, store, action);
					return actionView(primary, store, updated);
				},
				"response",
			),
		);
	}
	if (!selectProject) {
		const inline = {
			"openai/ui": { preferredModelDisplayMode: "inline" },
			ui: { resourceUri: workItemURI },
		};
		const taskRef = z
			.strictObject({
				githubIssue: githubItemReference.optional(),
				id: itemId.optional(),
			})
			.refine(({ id, githubIssue }) => Boolean(id) !== Boolean(githubIssue));
		const task = root
			.extend({
				...taskRef.shape,
				items: z.array(taskRef).min(1).max(cardBatchLimit).optional(),
			})
			.refine(
				({ id, githubIssue, items }) =>
					[id, githubIssue, items].filter(Boolean).length === 1,
			);
		async function readTaskCard(
			projectRoot: string,
			store: TrackingStore | null,
			id: string | undefined,
			githubIssue: z.infer<typeof githubItemReference> | undefined,
		) {
			if (!githubIssue) {
				const card = localDetail(itemId.parse(id), store);
				if (card.data.kind === "pull_request")
					throw new TrackingError("Select the pull request widget.");
				return card;
			}
			const target = `github:${githubIssue.repo}`;
			const local = store?.byRemote(
				"issue",
				target,
				String(githubIssue.number),
			);
			try {
				return await githubDetail(
					projectRoot,
					githubIssue,
					local,
					local && store?.binding(local.id, target),
				);
			} catch (error) {
				if (!local || !(error instanceof ProcessFailure)) throw error;
				return { ...localDetail(local.id, store), meta: { offline: true } };
			}
		}
		const taskCard = request(
			task,
			(args, _primary, store) =>
				readCards(
					args,
					args.items,
					async ({ id, githubIssue }: z.infer<typeof taskRef>) => {
						const card = await readTaskCard(
							args.projectRoot,
							store,
							id,
							githubIssue,
						);
						const blockers = card.data.planning?.blockedBy;
						if (!store || !blockers?.length) return card;
						return {
							...card,
							meta: {
								...("meta" in card ? card.meta : {}),
								blockerTitles: blockers.map((key) => store.get(key).title),
							},
						};
					},
				),
			"card",
			"TaskCard",
		);
		for (const name of ["umpire_show_task", "umpire_show_work_item"])
			server.registerTool(
				name,
				{
					_meta: inline,
					...toolMetadata("Umpire task", "read", true),
					description:
						"Show a compact inline task card after confirming issue creation or completion. For several tasks in one action, call once with items in order. Each reference has either a local id or a verified githubIssue.",
					inputSchema: wire(task),
					outputSchema: wire(dashboardCards),
				},
				taskCard,
			);
		const pullRef = z
			.strictObject({
				githubPullRequest: githubItemReference.optional(),
				id: itemId.optional(),
			})
			.refine(
				({ id, githubPullRequest }) =>
					Boolean(id) !== Boolean(githubPullRequest),
			);
		const pullRequest = root
			.extend({
				...pullRef.shape,
				items: z.array(pullRef).min(1).max(cardBatchLimit).optional(),
			})
			.refine(
				({ id, githubPullRequest, items }) =>
					[id, githubPullRequest, items].filter(Boolean).length === 1,
			);
		const pullCard = request(
			pullRequest,
			(args, _primary, store) =>
				readCards(
					args,
					args.items,
					async ({ githubPullRequest, id }: z.infer<typeof pullRef>) => {
						const local = githubPullRequest
							? store?.byRemote(
									"pull_request",
									`github:${githubPullRequest.repo}`,
									String(githubPullRequest.number),
								)
							: store?.get(itemId.parse(id));
						if (local && local.kind !== "pull_request")
							throw new TrackingError("Select a pull request.");
						if (!githubPullRequest && local?.state === "open" && store) {
							const binding = store
								.details(local.id)
								.bindings.find(
									(row) =>
										!row.pending && row.key && row.target.startsWith("github:"),
								);
							if (binding)
								githubPullRequest = githubItemReference.safeParse({
									number: Number(binding.key),
									repo: binding.target.slice(7),
								}).data;
						}
						if (githubPullRequest) {
							try {
								const card = await githubPullRequestDetail(
									args.projectRoot,
									githubPullRequest,
									id !== undefined,
									local,
									local &&
										store?.binding(
											local.id,
											`github:${githubPullRequest.repo}`,
										),
								);
								if (card) return card;
							} catch (error) {
								if (!local || !(error instanceof ProcessFailure)) throw error;
								return {
									...localDetail(local.id, store),
									meta: { offline: true },
								};
							}
						}
						return localDetail(itemId.parse(local?.id), store);
					},
				),
			"card",
			"PullRequestCard",
		);
		server.registerTool(
			"umpire_show_pull_request",
			{
				_meta: inline,
				...toolMetadata("Umpire pull request", "read", true),
				description:
					"Show a pull request inline after verified creation, an action needed, closure or merge. For several pull requests in one action, call once with items in order. Each reference has either a local id or a verified githubPullRequest.",
				inputSchema: wire(pullRequest),
				outputSchema: wire(dashboardCards),
			},
			pullCard,
		);
		if (browser) return;
		const pending = request(
			root,
			(_args, primary, store) => actionView(primary, store),
			"card",
		);
		server.registerTool(
			"umpire_pending_actions",
			{
				_meta: inline,
				...toolMetadata("Needs you", "read"),
				description:
					"Surface this project's outstanding requests on resume, including recent responses. No action or approval is inferred.",
				inputSchema: wire(root),
				outputSchema: wire(actionCard),
			},
			pending,
		);
		const show = root.extend({ widget: widgetSelection });
		server.registerTool(
			"umpire_show_widget",
			{
				_meta: inline,
				...toolMetadata("Show an Umpire widget", "read", true),
				description:
					"Render a task, pull request, workload, action list or saved request by its typed local reference.",
				inputSchema: wire(show),
			},
			async (input: unknown) => {
				const { projectRoot, widget } = show.parse(input);
				switch (widget.component) {
					case "TaskCard":
						return taskCard({ id: widget.data.taskId, projectRoot });
					case "PullRequestCard":
						return pullCard({ id: widget.data.pullRequestId, projectRoot });
					case "WorkloadSummary":
						return summaryCard({ projectRoot });
					case "ActionList":
						return pending({ projectRoot });
					default:
						return request(
							show,
							(_args, primary, store) => {
								const a = store?.userAction(widget.data.requestId);
								if (!a || a.request.component !== widget.component)
									throw new TrackingError("Unknown request");
								return actionView(primary, store, a);
							},
							"card",
						)(input);
				}
			},
		);
		if (localEdits) {
			const chat = root.extend({
				action: actionResponse.omit({ token: true }).extend({
					response: actionResponse.shape.response.exclude(["check"]),
				}),
			});
			server.registerTool(
				"umpire_answer_in_chat",
				{
					_meta: { ui: { visibility: ["model"] } },
					...toolMetadata("Update a request answered in chat", "change"),
					description:
						"Sync an explicit user reply to one pending choice (zero-based index), confirmation or manual step. Use its exact ID and revision. Never infer a reply or grant permission.",
					inputSchema: wire(chat),
					outputSchema: wire(actionCard),
				},
				request(
					chat,
					async ({ action }, primary, store) => {
						if (!store) throw new TrackingError("No tracker");
						const updated = await respondToAction(
							primary,
							store,
							action,
							"chat",
						);
						return actionView(primary, store, updated);
					},
					"response",
				),
			);
			const ask = root.extend({ widget: actionRequest });
			server.registerTool(
				"umpire_request_action",
				{
					_meta: inline,
					...toolMetadata("Request a user action", "append", true),
					description:
						"When progress needs a person, save and display one local request. Supply only non-sensitive data. GitHub reviews and Verify decisions remain with their original authority.",
					inputSchema: wire(ask),
					outputSchema: wire(actionCard),
				},
				request(
					ask,
					async ({ widget }, primary, store) => {
						if (!store) throw new TrackingError("No tracker");
						return actionView(
							primary,
							store,
							await requestAction(primary, store, widget),
						);
					},
					"request",
				),
			);
		}
	}
}
