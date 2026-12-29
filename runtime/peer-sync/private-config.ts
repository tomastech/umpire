import {
	closeSync,
	constants,
	fstatSync,
	openSync,
	readFileSync,
} from "node:fs";
import { isAbsolute } from "node:path";

export function privateConfig(path: string): unknown {
	if (!isAbsolute(path)) throw Error("Expected an absolute configuration path");
	const fd = openSync(
		path,
		constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
	);
	try {
		const stat = fstatSync(fd);
		if (
			!stat.isFile() ||
			stat.nlink !== 1 ||
			stat.uid !== process.getuid?.() ||
			(stat.mode & 0o077) !== 0 ||
			stat.size > 65535
		)
			throw Error("Expected a private configuration");
		return JSON.parse(readFileSync(fd, "utf8"));
	} catch {
		throw Error("Check the private configuration.");
	} finally {
		closeSync(fd);
	}
}
