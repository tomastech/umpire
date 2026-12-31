export function parseJSON(text, onNumber) {
	const value = JSON.parse(text, function (key, item, context) {
		if (typeof item !== "number") return item;
		onNumber?.(this, key, context.source);
		if (!Number.isSafeInteger(item) && /^-?\d+$/.test(context.source))
			return BigInt(context.source);
		if (!Number.isFinite(item)) throw new SyntaxError("Invalid JSON number");
		return item;
	});

	// JSON.parse keeps only the last occurrence, even for escaped spellings.
	const objects = [];
	for (const match of text.matchAll(/([{}])|("(?:[^"\\]|\\.)*")(\s*:)?/g)) {
		if (match[1] === "{") objects.push(new Set());
		else if (match[1] === "}") objects.pop();
		else if (match[3]) {
			const key = JSON.parse(match[2]);
			const keys = objects.at(-1);
			if (keys.has(key))
				throw Object.assign(new SyntaxError("Duplicate JSON key"), {
					code: "ambiguous_json",
				});
			keys.add(key);
		}
	}
	return value;
}

export function stringifyJSON(value, space) {
	return JSON.stringify(
		value,
		(_key, item) =>
			typeof item === "bigint" ? JSON.rawJSON(String(item)) : item,
		space,
	);
}
