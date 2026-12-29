import {
	AppBridge,
	PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";

const frame = document.querySelector("iframe");

const bridge = new AppBridge(
	null,
	{ name: "Embedded MCP fixture", version: "1" },
	{
		...(window.sendChatMessage && { message: { text: {} } }),
		openLinks: {},
		serverTools: {},
	},
	{
		hostContext: {
			displayMode: frame.hasAttribute("data-size-to-card")
				? "inline"
				: "fullscreen",
			theme: "light",
		},
	},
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
if (window.sendChatMessage) bridge.onmessage = window.sendChatMessage;
bridge.addEventListener("sizechange", ({ height }) => {
	if (height != null && frame.hasAttribute("data-size-to-card"))
		frame.style.height = `${height}px`;
});
window.addEventListener("cancel-tool", () =>
	bridge.sendToolCancelled({ reason: "Cancelled by fixture host" }),
);
window.addEventListener("start-tool", () =>
	bridge.sendToolInput({ arguments: {} }),
);
bridge.onopenlink = async () => ({ isError: true });
bridge.addEventListener("initialized", async () => {
	await bridge.sendToolInput({ arguments: {} });
	await bridge.sendToolResult(
		await readTool({ arguments: {}, name: frame.dataset.tool }),
	);
});
await bridge.connect(
	new PostMessageTransport(frame.contentWindow, frame.contentWindow),
);
frame.srcdoc = await (await fetch("/view")).text();
