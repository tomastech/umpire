import { readFileSync } from "node:fs";

const mascot = readFileSync(
	new URL("./ui/assets/umpire-icon.png", import.meta.url),
	"base64",
);
export const icons = [
	{
		mimeType: "image/png",
		sizes: ["24x24"],
		src: `data:image/png;base64,${mascot}`,
	},
];

export function toolMetadata(
	title: string,
	effect: "read" | "append" | "change",
	openWorldHint = false,
) {
	return {
		annotations: {
			destructiveHint: effect === "change",
			idempotentHint: effect === "read",
			openWorldHint,
			readOnlyHint: effect === "read",
			title,
		},
		icons,
		title,
	};
}
