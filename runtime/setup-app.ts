import { randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";
import {
	RESOURCE_MIME_TYPE,
	registerAppResource,
} from "@modelcontextprotocol/ext-apps/server";
import { fromJsonSchema, type McpServer } from "@modelcontextprotocol/server";
import { setupInput } from "@umpire/contracts/setup-model";
import { z } from "zod";
import { guidedSetup } from "./guided-setup.ts";
import { icons } from "./mcp-icons.ts";
import { projectAccess } from "./workflow-access.ts";

const uri = "ui://umpire/setup/v1.html";
const root = z.string().max(4096);
const preview = z.strictObject({
	input: setupInput.omit({ apply: true }).optional(),
	projectRoot: root,
});
const apply = z.strictObject({
	input: setupInput.required({ apply: true }),
	projectRoot: root,
	setupToken: z.uuid(),
});
export function registerSetup(
	server: McpServer,
	html: string,
	operatorWrites: boolean,
) {
	const tokens = new Map<
		string,
		{ root: string; revision: string; expires: number }
	>();
	registerAppResource(server, "umpire-setup", uri, { icons }, async () => ({
		contents: [
			{
				_meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
				mimeType: RESOURCE_MIME_TYPE,
				text: html,
				uri,
			},
		],
	}));
	for (const write of [false, true]) {
		const schema = write ? apply : preview;
		server.registerTool(
			write ? "umpire_apply_setup" : "umpire_setup",
			{
				_meta: { ui: write ? { visibility: ["app"] } : { resourceUri: uri } },
				annotations: {
					destructiveHint: write,
					openWorldHint: true,
					readOnlyHint: !write,
				},
				description: write
					? "Apply the exact project preview confirmed in the setup panel."
					: "Show interactive setup for an absolute local project directory. Inspect tools, accounts and proposed settings without applying changes.",
				icons,
				inputSchema: fromJsonSchema(
					z.toJSONSchema(schema) as unknown as Parameters<
						typeof fromJsonSchema
					>[0],
				),
				title: write ? "Apply confirmed Umpire settings" : "Set up Umpire",
			},
			async (args) => {
				try {
					const confirmed = write ? apply.parse(args) : undefined;
					const request = confirmed ?? preview.parse(args);
					const directory = request.projectRoot;
					if (!isAbsolute(directory)) throw new Error();
					if (confirmed) {
						const ticket = tokens.get(confirmed.setupToken);
						tokens.delete(confirmed.setupToken);
						if (
							!ticket ||
							ticket.expires < Date.now() ||
							ticket.root !== directory ||
							ticket.revision !== confirmed.input.apply
						)
							throw new Error();
					}
					const view = await guidedSetup(
						directory,
						request.input ?? {},
						async (target) =>
							(await projectAccess(target, operatorWrites)).writesEnabled
								? "enabled"
								: "disabled",
					);
					const setupToken = randomUUID();
					if (view.revision) {
						if (tokens.size >= 128)
							tokens.delete(tokens.keys().next().value ?? "");
						tokens.set(setupToken, {
							expires: Date.now() + 600000,
							revision: view.revision,
							root: view.component ?? view.root,
						});
					}
					return {
						_meta: { setupToken },
						content: [
							{
								text:
									view.error ??
									(view.applied
										? "Project settings applied. Check the setup panel for remaining prerequisites."
										: "Review this project in the Umpire setup panel. If the panel is unavailable, use setup-ui or $umpire setup."),
								type: "text" as const,
							},
						],
						structuredContent: { ...view },
					};
				} catch {
					return {
						content: [
							{
								text: "Refresh setup in the selected project and review the current preview before applying.",
								type: "text" as const,
							},
						],
						isError: true,
					};
				}
			},
		);
	}
}
