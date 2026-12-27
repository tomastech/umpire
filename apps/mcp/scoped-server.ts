import { readFile, realpath, stat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { fromJsonSchema, McpServer } from "@modelcontextprotocol/server";
import {
	StdioServerTransport,
	serveStdio,
} from "@modelcontextprotocol/server/stdio";
import { dashboardGrant, registerDashboard } from "@umpire/runtime/dashboard";
import { serveDashboardHTTP } from "@umpire/runtime/dashboard-http";
import { serveDashboardProxy } from "@umpire/runtime/dashboard-proxy";
import { icons, toolMetadata } from "@umpire/runtime/mcp-icons";
import { observeReadiness, Readiness } from "@umpire/runtime/readiness";
import { checkoutSource } from "@umpire/runtime/readiness-source";
import { roleSchema, selectionSchema } from "@umpire/runtime/readiness-view";
import { fingerprint, RunStore } from "@umpire/runtime/store";
import { z } from "zod";
import project from "../../package.json" with { type: "json" };

async function serve() {
	const [mode, selected, ...rest] = process.argv.slice(2);
	if (mode === "--dashboard-proxy") {
		if (!selected || rest.length !== 2)
			throw new Error("Select one dashboard proxy endpoint.");
		await serveDashboardProxy(selected, rest[0], rest[1]);
		return;
	}
	const globalBrowser =
		mode === "--browser-dashboard" && selected === undefined;
	if (!globalBrowser && (!selected || !isAbsolute(selected)))
		throw new Error("Select one absolute local source.");
	const browser = mode === "--browser-dashboard";
	if (mode === "--dashboard" || browser) {
		if (browser && rest.length)
			throw new Error("The browser planner uses local stdio.");
		if (rest.at(-1) === "--allow-status-changes") rest.pop();
		if (rest.length && (rest.length !== 2 || rest[0] !== "--http"))
			throw new Error("Select a dashboard connection.");
		const selectProject = selected ? await dashboardGrant(selected) : undefined;
		const capacity = { active: 0 };
		const html = await readFile(
			new URL("./dashboard.html", import.meta.url),
			"utf8",
		);
		const factory = () => {
			const dashboard = new McpServer({
				icons,
				name: "umpire-dashboard",
				version: project.version,
			});
			registerDashboard(
				dashboard,
				html,
				selectProject,
				capacity,
				browser,
				browser,
			);
			return dashboard;
		};
		if (rest.length) serveDashboardHTTP(factory, rest[1] ?? "");
		else {
			const connection = serveStdio(factory, {
				transport: new StdioServerTransport(process.stdin, process.stdout, {
					maxBufferSize: 128000,
				}),
			});
			const close = () => {
				void connection.close();
			};
			for (const event of ["SIGINT", "SIGTERM"] as const)
				process.once(event, close);
			process.stdin.once("end", close);
		}
		return;
	}
	if (!selected) throw new Error("Select one absolute local source.");
	const server = new McpServer(
		{ icons, name: "umpire-readiness", version: project.version },
		{
			instructions:
				"Readiness observations for one owner-selected source. Only the local delivery owner can approve or act.",
		},
	);
	const store = new RunStore();
	let readiness: Readiness | undefined;
	const active = new Set<Promise<unknown>>();
	const shutdown = new AbortController();
	function tool<T extends z.ZodType>(
		name: string,
		description: string,
		schema: T,
		metadata: ReturnType<typeof toolMetadata>,
		work: (v: z.output<T>, signal: AbortSignal) => Promise<unknown>,
	) {
		server.registerTool(
			name,
			{
				...metadata,
				description,
				inputSchema: fromJsonSchema(
					z.toJSONSchema(schema) as unknown as Parameters<
						typeof fromJsonSchema
					>[0],
				),
			},
			async (args, ctx) => {
				try {
					if (shutdown.signal.aborted || active.size >= 4)
						throw new Error("Unavailable");
					const job = work(schema.parse(args), ctx.mcpReq.signal);
					active.add(job);
					try {
						const data = { data: await job, schemaVersion: 1 };
						return {
							content: [{ text: JSON.stringify(data), type: "text" }],
							structuredContent: data,
						};
					} finally {
						active.delete(job);
					}
				} catch {
					return {
						content: [
							{
								text: "Check the selected source, request identity, citations and local owner.",
								type: "text",
							},
						],
						isError: true,
					};
				}
			},
		);
	}
	if (mode === "--report" && !rest.length) {
		const { id } = await observeReadiness(selected);
		tool(
			"umpire_shared_readiness",
			"Read the saved or live readiness report selected by the local owner.",
			z.strictObject({}),
			toolMetadata("Read the shared readiness report", "read"),
			async () => {
				const report = await observeReadiness(selected);
				if (report.id !== id) throw new Error("Report identity changed.");
				return report;
			},
		);
	} else if (
		mode === "--checkout" &&
		rest.length === 2 &&
		rest[0] === "--journal" &&
		isAbsolute(rest[1])
	) {
		const cwd = await realpath(selected),
			original = await stat(cwd, { bigint: true });
		if (!original.isDirectory())
			throw new Error("Select a checkout directory.");
		const root = join(
			rest[1],
			fingerprint([cwd, String(original.dev), String(original.ino)]),
		);
		const owner = new Readiness(join(root, "readiness"));
		readiness = owner;
		let opening: Promise<void> | undefined;
		const openOwner = () =>
			(opening ??= store.initialize(root).catch((e) => {
				opening = undefined;
				throw e;
			}));
		tool(
			"umpire_checkout_readiness",
			"Start or resume a check for the selected checkout and save a private readiness report. Rules work offline. In host mode, submit the citation IDs for each specialist with the original fingerprint.",
			z.strictObject({
				executor: z.enum(["host", "rules"]).optional(),
				id: z.uuid(),
				returned: z
					.strictObject({
						citations: selectionSchema.shape.citations,
						fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
						role: roleSchema,
					})
					.optional(),
			}),
			toolMetadata("Run a checkout readiness check", "change"),
			async (input, signal) => {
				await openOwner();
				const capture = async (check: AbortSignal) => {
					const current = await stat(cwd, { bigint: true });
					if (
						current.dev !== original.dev ||
						current.ino !== original.ino ||
						(await realpath(selected)) !== cwd
					)
						throw new Error("Checkout grant changed.");
					return checkoutSource(input.id, cwd, null, check);
				};
				return (
					await owner.run(
						input.id,
						capture,
						input.executor ?? "rules",
						signal,
						undefined,
						input.returned,
					)
				).report;
			},
		);
		tool(
			"umpire_checkout_report",
			"Read a saved check in this checkout. This tool does not call a model.",
			z.strictObject({ id: z.uuid() }),
			toolMetadata("Read checkout readiness", "read"),
			async ({ id }) => {
				const report = await observeReadiness(owner.path(id));
				if (report.id !== id) throw new Error("Report identity changed.");
				return report;
			},
		);
	} else
		throw new Error(
			"Use one fixed report or one checkout and private journal.",
		);
	const connection = serveStdio(() => server, {
		transport: new StdioServerTransport(process.stdin, process.stdout, {
			maxBufferSize: 128000,
		}),
	});
	let closing: Promise<void> | undefined;
	const close = () =>
		(closing ??= (async () => {
			shutdown.abort();
			readiness?.interrupt();
			await connection.close();
			await Promise.allSettled(active);
			await readiness?.close();
			await store.close();
		})());
	for (const event of ["SIGINT", "SIGTERM"] as const)
		process.once(event, () => void close());
	process.stdin.once("end", () => void close());
}
serve().catch(() => {
	process.stderr.write(
		process.argv[2] === "--dashboard-proxy"
			? "Check the dashboard proxy hostname, ports, bind address, TLS files, and distinct bearer tokens.\n"
			: "Select a valid private report, checkout and journal, or dashboard project. For dashboard HTTP, check the port and UMPIRE_DASHBOARD_TOKEN.\n",
	);
	process.exitCode = 1;
});
