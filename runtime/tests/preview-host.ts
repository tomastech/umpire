import {
	AppBridge,
	PostMessageTransport,
} from "@modelcontextprotocol/ext-apps/app-bridge";

const iframe = document.querySelector<HTMLIFrameElement>("#app");
const theme = document.querySelector<HTMLSelectElement>("#theme");
const scenario = document.querySelector<HTMLSelectElement>("#scenario");
if (!iframe || !theme || !scenario)
	throw new Error("Preview host template missing");
const selection =
	new URL(location.href).searchParams.get("scenario") ?? "normal";
scenario.value = selection;
theme.value = matchMedia("(prefers-color-scheme: dark)").matches
	? "dark"
	: "light";
const bridge = new AppBridge(
	null,
	{ name: "Umpire SDK fixture", version: "0.1.0" },
	{ openLinks: {}, serverTools: {} },
	{ hostContext: { theme: theme.value as "light" | "dark" } },
);
bridge.oncalltool = async (params) => {
	if (selection === "normal")
		await new Promise((resolve) => setTimeout(resolve, 250));
	if (selection === "cancel") {
		await bridge.sendToolCancelled({ reason: "Fictional host cancellation" });
		await new Promise((resolve) => setTimeout(resolve, 300));
	}
	const response = await fetch("/tool", {
		body: JSON.stringify({ ...params, fail: selection === "error" }),
		headers: { "content-type": "application/json" },
		method: "POST",
	});
	if (!response.ok) throw new Error("Fixture transport failure");
	return response.json();
};
bridge.onopenlink = async () => ({ isError: true });
bridge.addEventListener("sizechange", ({ height }) => {
	if (height)
		iframe.style.height = `${Math.min(6000, Math.max(500, height))}px`;
});
bridge.addEventListener("initialized", async () => {
	if (selection === "empty") return;
	const response = await fetch("/initial", {
		body: JSON.stringify({ scenario: selection }),
		headers: { "content-type": "application/json" },
		method: "POST",
	});
	const result = await response.json();
	const runId = result.structuredContent.data.runId;
	await bridge.sendToolInput({ arguments: { runId } });
	await bridge.sendToolResult(result);
});
const frameWindow = iframe.contentWindow;
if (!frameWindow) throw new Error("Preview frame missing");
await bridge.connect(new PostMessageTransport(frameWindow, frameWindow));
iframe.srcdoc = await (await fetch("/resource")).text();
theme.addEventListener("change", () =>
	bridge.setHostContext({ theme: theme.value as "light" | "dark" }),
);
scenario.addEventListener("change", () => {
	const url = new URL(location.href);
	url.searchParams.set("scenario", scenario.value);
	location.href = url.href;
});
window.addEventListener(
	"pagehide",
	() => {
		void bridge.close();
	},
	{ once: true },
);
