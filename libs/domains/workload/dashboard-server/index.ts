import { readFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import {
	type DashboardVerificationAssets,
	dashboardDetail,
	dashboardSummary,
	dashboardVerificationAssets,
	dashboardVerificationRequest,
} from "@umpire/contracts/dashboard-model";
import { dashboardPort } from "@umpire/contracts/dashboard-port";
import type { BugCommand } from "@umpire/contracts/web-guide-bug";
import { type ActionRecord, createSurface } from "@umpire/contracts/widgets";

type Listener = {
	url: URL;
	stop(force: boolean): Promise<void>;
	timeout(request: Request, seconds: number): void;
};
declare const Bun: {
	serve(options: {
		fetch(request: Request, listener: Listener): Promise<Response>;
		hostname: string;
		port: number;
		maxRequestBodySize: number;
	}): Listener;
};

const reads = new Set([
	"umpire_show_dashboard",
	"umpire_dashboard_archive",
	"umpire_dashboard_refresh",
	"umpire_dashboard_item",
]);

function reply(body: string | null, type: string, status = 200) {
	return new Response(body, {
		headers: {
			"Cache-Control": "no-store",
			"Content-Type": type,
			"X-Content-Type-Options": "nosniff",
			"X-Frame-Options": "DENY",
		},
		status,
	});
}

type Verification = {
	pending?(project: string): Promise<ActionRecord[]>;
	review?(
		project: string,
		task: string,
		guideId: string,
		command: unknown,
	): unknown;
	bug?(project: string, task: string, command: BugCommand): Promise<unknown>;
	catalog(project: string, input: unknown): Promise<unknown>;
	list(project: string, task: string): Promise<DashboardVerificationAssets>;
	image(project: string, task: string, imageId: string): Promise<string>;
	open(
		project: string,
		task: string,
		guideId: string,
		dashboardOrigin: string,
		observationId?: string,
	): Promise<string>;
};

function selection(project?: string, moveToken?: string) {
	return { issued: new Map<string, Set<string>>(), moveToken, project };
}

function localTask(
	result: { isError?: unknown; structuredContent?: unknown },
	id: unknown,
) {
	if (result.isError) return;
	const parsed = dashboardDetail.safeParse(result.structuredContent);
	if (
		parsed.success &&
		parsed.data.data.kind === "issue" &&
		parsed.data.data.id === id
	)
		return parsed.data;
}

export async function startBrowserDashboard({
	project,
	initialProject,
	port,
	runtimeDirectory,
	editable = false,
	verification,
}: {
	project?: string;
	initialProject?: string;
	port: string | number;
	runtimeDirectory: string;
	editable?: boolean;
	verification?: Verification;
}) {
	if (initialProject !== undefined && (project !== undefined || !editable))
		throw new Error("Choose a fixed root or an initial project.");
	const selected = project === undefined ? undefined : resolve(project);
	if (!selected && !editable) throw new Error("Select a preview project.");
	const listenPort = dashboardPort(String(port), true);
	const [hostScript, template] = await Promise.all(
		["dashboard-host.js", "standalone.html"].map((file) =>
			readFile(resolve(runtimeDirectory, file), "utf8"),
		),
	);
	const html = template
		.replace(
			"INITIAL_DASHBOARD_TOOL",
			selected || initialProject
				? "umpire_show_dashboard"
				: "umpire_open_dashboard",
		)
		.replace("INITIAL_PROJECT_PATH", () =>
			initialProject ? encodeURIComponent(resolve(initialProject)) : "",
		);
	const tools = new Set(reads);
	if (!selected) tools.add("umpire_open_dashboard");
	if (editable) {
		tools.add("umpire_respond_action");
		for (const action of [
			"create",
			"create_sprint",
			"edit",
			"move",
			"assign",
			"schedule",
			"set_sprint",
			"sync_settings",
			"sync_task",
		])
			tools.add(`umpire_dashboard_${action}`);
	}
	const client = new Client({ name: "umpire-browser", version: "1" });
	let active = selection(selected);
	let navigation = 0;

	async function call(name: string, args?: Record<string, unknown>) {
		const scope = active;
		const inScope =
			selected !== undefined ||
			(!!scope.project &&
				args?.projectRoot === scope.project &&
				args.moveToken === scope.moveToken);
		if (name === "umpire_respond_action" && !inScope)
			return {
				content: [{ text: "Reopen the selected dashboard.", type: "text" }],
				isError: true,
			};
		const opening = name === "umpire_show_dashboard";
		const version = opening ? ++navigation : navigation;
		const result = await client.callTool({ arguments: args, name });
		if (result.isError || version !== navigation || scope !== active)
			return result;

		if (
			selected &&
			verification?.pending &&
			(opening || name === "umpire_dashboard_refresh")
		) {
			const actions = await verification.pending(selected);
			result._meta = {
				...result._meta,
				workloadStamp: undefined,
				...(actions.length && {
					inbox: createSurface("ActionList", crypto.randomUUID(), {
						actions,
						recent: [],
					}),
				}),
			};
		}
		if (opening) {
			const summary = dashboardSummary.safeParse(result.structuredContent);
			const root = args?.projectRoot;
			active = selection(selected);
			if (
				!selected &&
				summary.success &&
				summary.data.data.moveToken &&
				typeof root === "string" &&
				isAbsolute(root)
			)
				active = selection(root, summary.data.data.moveToken);
			if (verification && active.project && summary.success)
				result._meta = {
					...result._meta,
					verificationLibrary: true,
					...(verification.review && { verificationReview: true }),
				};
			return result;
		}
		if (
			name !== "umpire_dashboard_item" ||
			!verification ||
			!scope.project ||
			!inScope
		)
			return result;
		const task = localTask(result, args?.id);
		if (!task) return result;
		const id = task.data.id;
		const issued = new Set<string>();
		scope.issued.set(id, issued);
		try {
			const assets = dashboardVerificationAssets.parse(
				await verification.list(scope.project, id),
			);
			if (active === scope && scope.issued.get(id) === issued) {
				if (assets.bug && verification.bug) issued.add("bug");
				for (const guide of assets.guides) issued.add(guide.guideId);
				for (const image of assets.screenshots) issued.add(`image:${image.id}`);
				Object.assign(task.data, assets);
				result.structuredContent = task;
			}
		} catch {}
		return result;
	}

	async function verificationResponse(
		request: Request,
		listener: Listener,
		library: Verification,
	) {
		const { origin } = listener.url;
		const mime = request.headers
			.get("content-type")
			?.split(";")[0]
			.trim()
			.toLowerCase();
		if (request.headers.get("origin") !== origin || mime !== "application/json")
			return reply(null, "text/plain", 403);
		const scope = active;
		try {
			if (!scope.project) return reply(null, "text/plain", 403);
			const args = selected
				? {}
				: { moveToken: scope.moveToken, projectRoot: scope.project };
			if (request.url === `${origin}/verification/library`) {
				if (
					(request.headers.get("X-Umpire-Project") ?? undefined) !==
					scope.moveToken
				)
					return reply(null, "text/plain", 403);
				const input: unknown = await request.json();
				const check = await client.callTool({
					arguments: args,
					name: "umpire_dashboard_refresh",
				});
				if (
					check.isError ||
					active !== scope ||
					!dashboardSummary.safeParse(check.structuredContent).success
				)
					return reply(null, "text/plain", 403);
				const data = await library.catalog(scope.project, input);
				return active === scope
					? reply(JSON.stringify(data), "application/json")
					: reply(null, "text/plain", 403);
			}
			const sharing = request.url === `${origin}/verification/review`;
			const payload = await request.json();
			if (
				sharing &&
				(!library.review ||
					(request.headers.get("X-Umpire-Project") ?? undefined) !==
						scope.moveToken)
			)
				return reply(null, "text/plain", 403);
			const input = dashboardVerificationRequest.parse(
				sharing ? { guideId: payload.guideId, task: payload.task } : payload,
			);
			const { task } = input;
			const grant =
				"bug" in input
					? "bug"
					: "imageId" in input
						? `image:${input.imageId}`
						: input.guideId;
			const issued = scope.issued.get(task);
			const valid = () =>
				scope === active &&
				scope.issued.get(task) === issued &&
				issued?.has(grant);
			if (!valid()) return reply(null, "text/plain", 403);
			const detail = await client.callTool({
				arguments: { ...args, id: task },
				name: "umpire_dashboard_item",
			});
			if (!localTask(detail, task) || !valid())
				return reply(null, "text/plain", 403);
			if (sharing && library.review && "guideId" in input) {
				const { task: _task, guideId: _guide, ...command } = payload;
				const result = library.review(
					scope.project,
					task,
					input.guideId,
					command,
				);
				return reply(JSON.stringify(result), "application/json");
			}
			if ("bug" in input) {
				if (!library.bug) return reply(null, "text/plain", 403);
				if (input.bug.action === "reproduce" || input.bug.action === "verify")
					listener.timeout(request, 60);
				const result = await library.bug(scope.project, task, input.bug);
				return valid()
					? reply(JSON.stringify(result), "application/json")
					: reply(null, "text/plain", 403);
			}
			if ("imageId" in input) {
				const image = await library.image(scope.project, task, input.imageId);
				return valid()
					? reply(image, "text/plain")
					: reply(null, "text/plain", 403);
			}
			const url = await library.open(
				scope.project,
				task,
				input.guideId,
				origin,
				input.observationId,
			);
			if (
				!valid() ||
				!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/[0-9a-f]{64}$/.test(url) ||
				new URL(url).href !== url
			)
				return reply(null, "text/plain", 403);
			return reply(JSON.stringify({ url }), "application/json");
		} catch {
			return reply(null, "text/plain", 400);
		}
	}

	try {
		await client.connect(
			new StdioClientTransport({
				args: [
					resolve(runtimeDirectory, "scoped-server.js"),
					editable ? "--browser-dashboard" : "--dashboard",
					...(selected ? [selected] : []),
				],
				command: process.execPath,
				cwd: selected,
				env: {
					...(process.env.UMPIRE_TRACKING_HOME && {
						UMPIRE_TRACKING_HOME: process.env.UMPIRE_TRACKING_HOME,
					}),
					...(process.env.XDG_STATE_HOME && {
						XDG_STATE_HOME: process.env.XDG_STATE_HOME,
					}),
				},
			}),
		);
		const server = Bun.serve({
			async fetch(request, listener) {
				const url = listener.url;
				if (request.headers.get("host") !== url.host)
					return reply(null, "text/plain", 403);
				const path = new URL(request.url).pathname;
				if (request.method === "GET") {
					if (path === "/") {
						navigation++;
						active = selection(selected);
						return reply(html, "text/html; charset=utf-8");
					}
					if (path === "/host.js") return reply(hostScript, "text/javascript");
				}
				if (
					verification &&
					request.method === "POST" &&
					(request.url === `${url.origin}/verification` ||
						request.url === `${url.origin}/verification/review` ||
						request.url === `${url.origin}/verification/library`)
				)
					return verificationResponse(request, listener, verification);
				if (request.method === "POST" && path === "/tool") {
					if (request.headers.get("origin") !== url.origin)
						return reply(null, "text/plain", 403);
					try {
						const params = await request.json();
						if (!tools.has(params.name)) return reply(null, "text/plain", 403);
						const result = await call(params.name, params.arguments);
						return reply(JSON.stringify(result), "application/json");
					} catch {
						return reply(null, "text/plain", 400);
					}
				}
				return reply(null, "text/plain", 404);
			},
			hostname: "127.0.0.1",
			maxRequestBodySize: editable ? 128_000 : 8192,
			port: listenPort,
		});
		return {
			async close() {
				await server.stop(true);
				await client.close();
			},
			url: server.url.origin,
		};
	} catch (error) {
		await client.close();
		throw error;
	}
}
