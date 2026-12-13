import {
	lstat,
	readdir,
	readFile,
	realpath,
	writeFile,
} from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { RunStore } from "./store.ts";

const binding = "previous-journal.json";

export function journalDirectory(env: NodeJS.ProcessEnv) {
	const directory = env.UMPIRE_DATA_DIR ?? env.UMPIRE_PLUGIN_RUNS;
	if (!directory || !isAbsolute(directory))
		throw new Error(
			"An explicit absolute private journal directory is required.",
		);
	return directory;
}

export async function boundJournal(directory: string): Promise<string> {
	const file = join(directory, binding);
	let info: Awaited<ReturnType<typeof lstat>>;
	try {
		info = await lstat(file);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return directory;
		throw error;
	}
	if (
		!info.isFile() ||
		info.isSymbolicLink() ||
		info.size > 8192 ||
		Number(info.mode) & 0o077
	)
		throw new Error("Invalid journal binding");
	const value: unknown = JSON.parse(await readFile(file, "utf8"));
	if (
		typeof value !== "string" ||
		!isAbsolute(value) ||
		(await realpath(value)) !== value
	)
		throw new Error("Invalid previous journal");
	return value;
}

/** Explicit setup under both ownership locks. Never copy, merge or overwrite a journal. */
export async function bindJournal(destination: string, previous: string) {
	if (!isAbsolute(destination) || !isAbsolute(previous))
		throw new Error("Absolute journal directories required");
	const source = await realpath(previous);
	if (source !== previous || (await boundJournal(source)) !== source)
		throw new Error("Select the original private journal");
	const originalOwner = new RunStore();
	const destinationOwner = new RunStore();
	try {
		await originalOwner.initialize(source);
		if (
			!(await readdir(source)).some((name) =>
				/^[0-9a-f-]{36}\.json$/.test(name),
			)
		)
			throw new Error("Select an existing run journal");
		await destinationOwner.initialize(destination);
		const target = await realpath(destination);
		if (source === target) throw new Error("Directories must differ");
		const existing = await boundJournal(target);
		if (existing === source) return;
		if (
			existing !== target ||
			(await readdir(target)).some(
				(name) => !["owner.lock", "contexts"].includes(name),
			)
		)
			throw new Error("Destination already has a journal or binding");
		if (
			(await readdir(target)).includes("contexts") &&
			(await readdir(join(target, "contexts"))).length
		)
			throw new Error("Destination already contains a worktree binding");
		await writeFile(join(target, binding), JSON.stringify(source), {
			flag: "wx",
			mode: 0o600,
		});
	} finally {
		await destinationOwner.close();
		await originalOwner.close();
	}
}
