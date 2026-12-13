import { randomUUID } from "node:crypto";
import { statSync } from "node:fs";
import { lstat, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import {
	type SyncSettings,
	syncSettings,
} from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { projectRoot, SetupError, trackerSchema } from "./project-config.ts";
import { readBoundedText } from "./project-profile.ts";
import { trackingProjectId, trackingSource } from "./tracking-database.ts";

const preferencesSchema = z.strictObject({
	activation: z.enum(["global", "project-only"]).optional(),
	review: z.enum(["risk-based", "independent"]).optional(),
	sessionStart: z.enum(["off", "on"]).optional(),
	tracker: trackerSchema.optional(),
});
const missing = (error: unknown) =>
	(error as NodeJS.ErrnoException).code === "ENOENT";

function preferencesHome() {
	const directory =
		process.env.UMPIRE_TRACKING_HOME || join(homedir(), ".umpire");
	if (!isAbsolute(directory))
		throw new SetupError("Select an absolute Umpire home.");
	return directory;
}

async function privatePath(name: string) {
	const directory = preferencesHome();
	const info = await lstat(directory);
	if (
		!info.isDirectory() ||
		(process.getuid && (info.uid !== process.getuid() || info.mode & 0o022))
	)
		throw new SetupError("Use a private, user-owned Umpire directory.");
	return join(directory, name);
}

async function readPrivate<T>(
	name: string,
	schema: z.ZodType<T>,
): Promise<T | undefined> {
	try {
		const path = await privatePath(name);
		const info = await lstat(path);
		if (
			!info.isFile() ||
			info.nlink !== 1 ||
			(process.getuid && (info.uid !== process.getuid() || info.mode & 0o077))
		)
			throw new SetupError("Use an owner-only preferences.json file.");
		return schema.parse(JSON.parse(await readBoundedText(path, 4096)));
	} catch (error) {
		if (missing(error)) return undefined;
		throw error;
	}
}

export async function readPreferences() {
	return (await readPrivate("preferences.json", preferencesSchema)) ?? {};
}

const activationChoice = z.enum(["on", "off"]);
async function projectFile(
	root: string,
	prefix = "activation",
	record = false,
) {
	const { primary } = await trackingSource(root);
	return `${prefix}-${await trackingProjectId(primary, record)}.json`;
}
export async function readProjectActivation(root: string) {
	return readPrivate(await projectFile(root), activationChoice);
}

export async function readSyncSettings(root: string): Promise<SyncSettings> {
	return (
		(await readPrivate(await projectFile(root, "sync"), syncSettings)) ?? {
			mode: "off",
		}
	);
}

export async function syncWriteGuard(root: string, expected: SyncSettings) {
	const file = await privatePath(await projectFile(root, "sync"));
	const before = await lstat(file, { bigint: true });
	const changed = () => {
		throw new SetupError(
			"Sync settings changed. Review the destination before retrying.",
		);
	};
	if (!isDeepStrictEqual(await readSyncSettings(root), expected)) changed();
	return () => {
		const current = statSync(file, { bigint: true, throwIfNoEntry: false });
		if (
			!current ||
			current.ino !== before.ino ||
			current.dev !== before.dev ||
			current.mtimeNs !== before.mtimeNs
		)
			changed();
	};
}

export async function writeSyncSettings(root: string, value: SyncSettings) {
	const settings = syncSettings.parse(value);
	await writePrivate(await projectFile(root, "sync", true), settings);
}

export function effectiveActivation(
	forThisRun: boolean,
	project: z.infer<typeof activationChoice> | undefined,
	mode: z.infer<typeof preferencesSchema>["activation"],
	configured: boolean,
) {
	if (forThisRun) return { source: "request", value: true };
	if (project) return { source: "private-project", value: project === "on" };
	if (mode === "project-only" && configured)
		return { source: "project", value: true };
	return { source: mode ? "user" : "default", value: mode !== "project-only" };
}

async function writePrivate(name: string, value: unknown) {
	const directory = preferencesHome();
	if (value !== undefined)
		await mkdir(directory, { mode: 0o700, recursive: true });
	try {
		const path = await privatePath(name);
		if (value === undefined) {
			await rm(path, { force: true });
			return;
		}
		const draft = join(directory, `.preferences-${randomUUID()}.tmp`);
		try {
			await writeFile(draft, `${JSON.stringify(value, null, 2)}\n`, {
				flag: "wx",
				mode: 0o600,
			});
			await rename(draft, path);
		} finally {
			await rm(draft, { force: true });
		}
	} catch (error) {
		if (value !== undefined || !missing(error)) throw error;
	}
}

export function effectiveSetting<T>(
	run: T | undefined,
	project: T | undefined,
	personal: T | undefined,
	fallback: T,
) {
	if (run !== undefined) return { source: "request", value: run };
	if (project !== undefined) return { source: "project", value: project };
	if (personal !== undefined) return { source: "user", value: personal };
	return { source: "default", value: fallback };
}

export async function preferencesCommand(args: string[]) {
	const [action = "show", ...rest] = args;
	if (action === "project") {
		const { values } = parseArgs({
			args: rest,
			options: {
				apply: { type: "boolean" },
				root: { type: "string" },
				state: { type: "string" },
			},
		});
		if (!values.root || (values.apply && !values.state))
			throw new SetupError(
				"Use preferences project --root ABS [--state on|off|inherit] [--apply].",
			);
		const requested = z
			.enum(["on", "off", "inherit"])
			.optional()
			.parse(values.state);
		const name = await projectFile(
			await projectRoot(values.root),
			"activation",
			values.apply && requested !== "inherit",
		);
		const previous = (await readPrivate(name, activationChoice)) ?? "inherit";
		const state = requested ?? previous;
		if (values.apply)
			await writePrivate(name, state === "inherit" ? undefined : state);
		return { applied: !!values.apply, previous, state };
	}
	const { values } = parseArgs({
		args: rest,
		options: {
			activation: { type: "string" },
			apply: { type: "boolean" },
			review: { type: "string" },
			"session-start": { type: "string" },
			tracker: { type: "string" },
		},
	});
	if (values.tracker !== undefined)
		throw new SetupError(
			"Tracker selection is per project. Use setup --tracker local|github|jira.",
		);
	const next = preferencesSchema.parse({
		activation: values.activation,
		review: values.review,
		sessionStart: values["session-start"],
	});
	const supplied = Object.values(next).some((v) => v !== undefined);
	if (
		!["show", "set", "clear"].includes(action) ||
		(action === "set") !== supplied ||
		(action === "show" && values.apply)
	)
		throw new SetupError(
			"Use preferences show, set --activation global|project-only or other defaults, or clear. Mutations require --apply.",
		);
	const previous = await readPreferences();
	if (action === "show") return previous;
	const preferences = action === "clear" ? {} : next;
	if (values.apply)
		await writePrivate(
			"preferences.json",
			action === "clear" ? undefined : preferences,
		);
	return { applied: !!values.apply, preferences, previous };
}
