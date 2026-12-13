import { fileURLToPath } from "node:url";
import { SetupError } from "./project-config.ts";

const question = {
	header: "Dashboard",
	id: "dashboard",
	options: [
		{
			description: "Finish setup and use the dashboard locally.",
			label: "Skip for now",
			value: "skip",
		},
		{
			description:
				"Share this project's planner with ChatGPT through a private tunnel.",
			label: "ChatGPT",
			value: "chatgpt",
		},
		{
			description:
				"Share this project's planner with Claude through an authenticated HTTPS endpoint.",
			label: "Claude",
			value: "claude",
		},
		{
			description: "Connect the project dashboard to both chat hosts.",
			label: "Both",
			value: "both",
		},
	],
	question: "Connect this project's dashboard to a chat host?",
	recommended: "skip",
} as const;

export function dashboardSetup(
	projectRoot: string,
	selection = "skip",
	allowStatusChanges = false,
) {
	if (allowStatusChanges && selection === "skip")
		throw new SetupError(
			"Select a dashboard connection to continue. Hosted dashboards are read-only.",
		);
	if (!question.options.some((option) => option.value === selection))
		throw new SetupError("Select --dashboard skip|chatgpt|claude|both.");
	const server = fileURLToPath(new URL("./scoped-server.js", import.meta.url));
	const command = (...args: string[]) => ({
		args: [server, ...args],
		command: process.execPath,
	});
	return {
		...(selection === "chatgpt" || selection === "both"
			? {
					chatgpt: {
						method: "secure-mcp-tunnel",
						server: command("--dashboard", projectRoot),
					},
				}
			: {}),
		...(selection === "claude" || selection === "both"
			? {
					claude: {
						endpoint: "https://PUBLIC_HOST/mcp",
						method: "authenticated-https",
						proxy: {
							...command("--dashboard-proxy", "PUBLIC_HOST", "8765", "8443"),
							requiredEnvironment: [
								"UMPIRE_DASHBOARD_TLS_CERT",
								"UMPIRE_DASHBOARD_TLS_KEY",
								"UMPIRE_DASHBOARD_PROXY_TOKEN",
								"UMPIRE_DASHBOARD_TOKEN",
							],
						},
						server: {
							...command("--dashboard", projectRoot, "--http", "8765"),
							requiredEnvironment: ["UMPIRE_DASHBOARD_TOKEN"],
						},
					},
				}
			: {}),
		allowStatusChanges: false,
		projectRoot,
		question,
		selection,
	};
}
