import {
	closeSync,
	constants,
	fstatSync,
	openSync,
	readSync,
	statSync,
} from "node:fs";
import { isAbsolute } from "node:path";
import { parseArgs } from "node:util";
import { parseJSON } from "./json.mjs";

export class SnapshotError extends Error {
	constructor(code) {
		super(code);
		this.code = code;
	}
}
export function ensure(condition, code) {
	if (!condition) throw new SnapshotError(code);
}
export const record = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);
export const keys = (obj, names) =>
	record(obj) &&
	Object.keys(obj).length === names.length &&
	names.every((k) => Object.hasOwn(obj, k));
export const count = (value) => Number.isSafeInteger(value) && value >= 0;

// A decimal token such as 1.0000000000000001 can round to a valid integer ID.
export function integerFields(...fields) {
	const names = new Set(fields);
	return (_parent, key, source) => {
		if (names.has(key) && /[.eE]/.test(source))
			throw new SyntaxError("Expected integer");
	};
}

export function json(
	input,
	invalid = "invalid_json",
	duplicate = "ambiguous_json",
	onNumber,
) {
	try {
		const text =
			typeof input === "string"
				? input
				: new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
						input,
					);
		return parseJSON(text, onNumber);
	} catch (error) {
		throw new SnapshotError(
			error.code === "ambiguous_json" ? duplicate : invalid,
		);
	}
}

export function readInput(
	path,
	limit,
	absolute,
	regular,
	large,
	noFollow = false,
) {
	ensure(typeof path === "string" && isAbsolute(path), absolute);
	ensure(statSync(path, { throwIfNoEntry: false })?.isFile(), regular);
	const fd = openSync(
		path,
		constants.O_RDONLY |
			constants.O_NONBLOCK |
			(noFollow ? constants.O_NOFOLLOW : 0),
	);
	try {
		const stat = fstatSync(fd);
		ensure(stat.isFile(), regular);
		ensure(stat.size <= limit, large);
		const bytes = Buffer.alloc(limit + 1);
		let size = 0;
		while (size <= limit) {
			const read = readSync(fd, bytes, size, bytes.length - size);
			if (!read) return bytes.subarray(0, size);
			size += read;
		}
		throw new SnapshotError(large);
	} finally {
		closeSync(fd);
	}
}

export function flags(args, required, optional = [], booleans = []) {
	const options = Object.fromEntries(
		[...required, ...optional, ...booleans].map((name) => [
			name,
			{ type: booleans.includes(name) ? "boolean" : "string" },
		]),
	);
	try {
		const { values } = parseArgs({ args, options });
		ensure(
			required.every((name) => Object.hasOwn(values, name)),
			"invalid_arguments",
		);
		return Object.fromEntries(
			Object.entries(values).map(([name, value]) => [
				name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()),
				value,
			]),
		);
	} catch {
		throw new SnapshotError("invalid_arguments");
	}
}

// Keep the microseconds that order a control receipt and an owner decision.
export function instant(text, code) {
	const match =
		typeof text === "string" &&
		/^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d)(?::(\d\d)(?:[.,](\d+))?)?(Z|[+-]\d\d:?\d\d)$/.exec(
			text,
		);
	ensure(
		match &&
			match[1].slice(0, 4) !== "0000" &&
			Number(match[2].slice(0, 2)) < 24,
		code,
	);
	const [, date, hour, seconds = "00", fraction = "", offset] = match;
	const day = Date.parse(date);
	ensure(
		Number.isFinite(day) && new Date(day).toISOString().startsWith(date),
		code,
	);
	const time = Date.parse(`${date}T${hour}:${seconds}${offset}`);
	ensure(Number.isFinite(time), code);
	return BigInt(time) * 1000n + BigInt(fraction.slice(0, 6).padEnd(6, "0"));
}
