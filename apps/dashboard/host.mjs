import { AppBridge } from "@modelcontextprotocol/ext-apps/app-bridge";
import { connectDashboard } from "@umpire/widgets/dashboard";

// Each end is private to this document. Embedded widgets use their host's postMessage transport.
function portTransport(port) {
	return {
		async close() {
			port.close();
			this.onclose?.();
		},
		async send(message) {
			port.postMessage(message);
		},
		async start() {
			port.onmessage = ({ data }) => this.onmessage?.(data);
		},
	};
}
const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const theme = () => (systemTheme.matches ? "dark" : "light");
const bridge = new AppBridge(
	null,
	{ name: "Umpire browser dashboard", version: "1" },
	{ openLinks: {}, serverTools: {} },
	{ hostContext: { displayMode: "fullscreen", theme: theme() } },
);

async function readTool(params) {
	const response = await fetch("/tool", {
		body: JSON.stringify(params),
		headers: { "Content-Type": "application/json" },
		method: "POST",
	});
	if (!response.ok) throw new Error("The dashboard request failed.");
	return response.json();
}

bridge.oncalltool = readTool;
bridge.onopenlink = async ({ url }) => {
	if (new URL(url).protocol !== "https:") return { isError: true };
	window.open(url, "_blank", "noopener,noreferrer");
	return {};
};
bridge.addEventListener("initialized", async () => {
	const { initialTool, project } = document.documentElement.dataset;
	const args = project ? { projectRoot: decodeURIComponent(project) } : {};
	let input = args;
	let result;
	try {
		result = await readTool({ arguments: args, name: initialTool });
		if (result.isError && project) {
			input = {};
			result = await readTool({
				arguments: input,
				name: "umpire_open_dashboard",
			});
		}
	} catch {
		result = { content: [], isError: true };
	}
	await bridge.sendToolInput({ arguments: input });
	await bridge.sendToolResult(result);
});
const channel = new MessageChannel();
await bridge.connect(portTransport(channel.port1));
await connectDashboard(portTransport(channel.port2));
systemTheme.addEventListener("change", () =>
	bridge.setHostContext({ theme: theme() }),
);
