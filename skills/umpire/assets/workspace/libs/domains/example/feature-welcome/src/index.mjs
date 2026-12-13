import { normalizeName } from "@workspace/shared-text";

export function welcome(name) {
	return `Hello, ${normalizeName(name)}!`;
}
