import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { ProcessFailure, runProcess } from "./process.ts";
import { createProjectFile, readProjectFile } from "./project-profile.ts";

export class TrackingError extends Error {}

export async function trackingSource(root: string) {
	try {
		const worktrees = await runProcess(
			"git",
			["worktree", "list", "--porcelain", "-z"],
			{
				cwd: root,
				localGitOnly: true,
				timeoutMs: 5000,
			},
		);
		const first = worktrees.split("\0", 1)[0];
		if (!first?.startsWith("worktree ") || !isAbsolute(first.slice(9)))
			throw new TrackingError("Invalid primary Git worktree.");
		return { git: true, primary: await realpath(first.slice(9)) };
	} catch (error) {
		if (
			!(error instanceof ProcessFailure) ||
			!["exit", "spawn"].includes(error.reason)
		)
			throw error;
		return { git: false, primary: await realpath(root) };
	}
}

const filename = "umpire-tracking.sqlite";
function trackingHome() {
	const home = process.env.UMPIRE_TRACKING_HOME || join(homedir(), ".umpire");
	if (!isAbsolute(home))
		throw new TrackingError("Select an absolute tracking home.");
	return home;
}

async function hasProjectData(home: string, id: string) {
	for (const file of [
		`activation-${id}.json`,
		`sync-${id}.json`,
		join("tracking", id, filename),
	]) {
		try {
			await lstat(join(home, file));
			return true;
		} catch (error) {
			if (!missing(error)) throw error;
		}
	}
	return false;
}

export async function trackingProjectId(primary: string, record = false) {
	const root = await realpath(primary);
	const info = await stat(root, { bigint: true });
	const device = String(info.dev);
	const inode = String(info.ino);
	const birth = info.birthtimeNs > 0n ? String(info.birthtimeNs) : root;
	const digest = (parts: string[]) =>
		createHash("sha256").update(JSON.stringify(parts)).digest("hex");
	const key = (dev: string) => digest([dev, inode, birth]);
	const current = key(device);
	if (info.ino <= 0n || info.birthtimeNs <= 0n) return current;

	const home = trackingHome();
	const binding = `project-${digest([root, inode, birth])}.device`;
	try {
		await checkDirectory(home, record, true);
	} catch (error) {
		if (!record && missing(error)) return current;
		throw error;
	}
	let saved = await readProjectFile(home, binding, 20);
	if (saved === null) {
		if (!record && !(await hasProjectData(home, current))) return current;
		try {
			await createProjectFile(home, binding, device, 0o600);
		} catch (error) {
			if (
				!record &&
				["EACCES", "EPERM", "EROFS", "ENOTSUP"].includes(
					(error as NodeJS.ErrnoException).code ?? "",
				)
			)
				return current;
			throw error;
		}
		saved = await readProjectFile(home, binding, 20);
	}
	const mapping = await lstat(join(home, binding));
	if (
		!saved ||
		!/^\d{1,20}$/.test(saved) ||
		!mapping.isFile() ||
		(process.getuid &&
			(mapping.uid !== process.getuid() || mapping.mode & 0o077))
	)
		throw new TrackingError("Invalid private project device record.");
	if (saved !== device && (await hasProjectData(home, current)))
		throw new TrackingError(
			"Conflicting private project data. Reconcile the two device records before continuing.",
		);
	return key(saved);
}

async function projectDirectory(primary: string, record = false) {
	const identity = await trackingProjectId(primary, record);
	const home = trackingHome();
	return [
		home,
		join(home, "tracking"),
		join(home, "tracking", identity),
	] as const;
}

export async function trackingPath(primary: string) {
	return join((await projectDirectory(primary))[2], filename);
}

function missing(error: unknown) {
	return (error as NodeJS.ErrnoException).code === "ENOENT";
}

async function checkDirectory(
	path: string,
	create: boolean,
	privateStore: boolean,
) {
	if (create) await mkdir(path, { mode: 0o700, recursive: true });
	const directory = await lstat(path);
	if (
		!directory.isDirectory() ||
		(privateStore &&
			process.getuid &&
			(directory.uid !== process.getuid() || directory.mode & 0o022))
	)
		throw new TrackingError("Unsafe tracking directory.");
}

async function checkedPath(
	directories: readonly string[],
	create: boolean,
	privateStore: boolean,
) {
	try {
		for (const path of directories)
			await checkDirectory(path, create, privateStore);
		const last = directories.at(-1);
		if (!last) throw new TrackingError("Missing tracking directory.");
		const path = join(last, filename);
		if (create) {
			const file = await open(
				path,
				constants.O_CREAT |
					constants.O_RDWR |
					constants.O_NOFOLLOW |
					constants.O_NONBLOCK,
				0o600,
			);
			await file.close();
		}
		const file = await lstat(path);
		if (
			!file.isFile() ||
			file.nlink !== 1 ||
			(process.getuid && file.uid !== process.getuid()) ||
			(privateStore
				? process.getuid && file.mode & 0o077
				: file.size > 64 * 1024 * 1024)
		)
			throw new TrackingError("Unsafe tracking database.");
		return path;
	} catch (error) {
		if (!create && missing(error)) return null;
		throw error;
	}
}

const schema = `
	CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, value TEXT NOT NULL);
	CREATE TABLE IF NOT EXISTS bindings (item TEXT NOT NULL, target TEXT COLLATE NOCASE NOT NULL, value TEXT NOT NULL, PRIMARY KEY (item, target));
	CREATE INDEX IF NOT EXISTS remote_binding ON bindings(target,json_extract(value,'$.key'));
	CREATE TABLE IF NOT EXISTS sync_locks (item TEXT NOT NULL, target TEXT COLLATE NOCASE NOT NULL, pid INTEGER NOT NULL, PRIMARY KEY (item, target));
	CREATE TABLE IF NOT EXISTS item_activity (item TEXT NOT NULL, revision INTEGER NOT NULL, at TEXT NOT NULL, action TEXT NOT NULL, PRIMARY KEY (item,revision));
	CREATE TABLE IF NOT EXISTS item_versions (item TEXT NOT NULL, revision INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY (item,revision));
	PRAGMA user_version = 1;
`;

async function legacyDatabase(primary: string) {
	const directory = join(primary, ".umpire");
	const path = await checkedPath(
		[directory, join(directory, "tracking")],
		false,
		false,
	);
	if (!path) return null;
	const { git } = await trackingSource(primary);
	if (git) {
		const entries = ["", "-journal", "-shm", "-wal"].map(
			(suffix) => `.umpire/tracking/${filename}${suffix}`,
		);
		const ignored = await runProcess("git", ["check-ignore", "--stdin", "-z"], {
			cwd: primary,
			localGitOnly: true,
			stdin: `${entries.join("\0")}\0`,
			timeoutMs: 5000,
		}).catch((error) => {
			if (error instanceof ProcessFailure && error.reason === "exit") return "";
			throw error;
		});
		if (entries.some((entry) => !ignored.split("\0").includes(entry)))
			throw new TrackingError(
				"Git must ignore the legacy tracking database and its sidecars.",
			);
	}
	return path;
}

function importLegacy(db: DatabaseSync) {
	const tables = new Set(
		db
			.prepare("SELECT name FROM legacy.sqlite_schema WHERE type='table'")
			.all()
			.map((row) => row.name),
	);
	if (!["items", "bindings", "sync_locks"].every((table) => tables.has(table)))
		throw new TrackingError("Invalid legacy tracking database.");
	for (const { pid } of db.prepare("SELECT pid FROM legacy.sync_locks").all()) {
		try {
			process.kill(Number(pid), 0);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === "ESRCH") continue;
			throw error;
		}
		throw new TrackingError(
			"Finish the running legacy tracker sync before upgrading.",
		);
	}
	for (const table of ["items", "bindings", "item_activity"]) {
		if (tables.has(table))
			db.exec(`INSERT INTO main.${table} SELECT * FROM legacy.${table}`);
	}
	// An old running harness must fail a write instead of silently forking the operator's board.
	for (const table of ["items", "bindings", "sync_locks", "item_activity"]) {
		if (!tables.has(table)) continue;
		for (const event of ["INSERT", "UPDATE", "DELETE"]) {
			db.exec(
				`CREATE TRIGGER IF NOT EXISTS legacy.umpire_moved_${table}_${event} BEFORE ${event} ON ${table} BEGIN SELECT RAISE(ABORT,'Tracking moved to your Umpire home. Reload the updated plugin.'); END`,
			);
		}
	}
}

export async function trackingDatabase(
	primary: string,
	mode: "read" | "edit" | "create",
) {
	let path = await checkedPath(await projectDirectory(primary), false, true);
	let legacy: string | null = null;
	if (!path) {
		legacy = await legacyDatabase(primary);
		if (mode === "read")
			return legacy ? new DatabaseSync(legacy, { readOnly: true }) : null;
		if (mode === "edit" && !legacy) return null;
		path = await checkedPath(await projectDirectory(primary, true), true, true);
	}
	if (!path) throw new TrackingError("Could not open the tracking database.");
	const db = new DatabaseSync(path, { readOnly: mode === "read" });
	try {
		db.exec("PRAGMA busy_timeout = 5000; PRAGMA trusted_schema = OFF");
		const version = () =>
			Number(db.prepare("PRAGMA user_version").get()?.user_version);
		if (version() === 1) return db;
		if (version() !== 0)
			throw new TrackingError("This tracker needs a newer Umpire version.");
		legacy ??= await legacyDatabase(primary);
		if (mode === "read") {
			db.close();
			return legacy ? new DatabaseSync(legacy, { readOnly: true }) : null;
		}
		if (legacy) {
			db.prepare("ATTACH DATABASE ? AS legacy").run(legacy);
			// SQLite uses rollback journals to commit the new database and the legacy write guards atomically.
			if (
				db.prepare("PRAGMA legacy.journal_mode = DELETE").get()
					?.journal_mode !== "delete"
			)
				throw new TrackingError(
					"Finish the running legacy database sessions and retry the tracker upgrade.",
				);
		}
		db.exec("BEGIN IMMEDIATE");
		try {
			if (version() === 0) {
				db.exec(schema);
				if (legacy) importLegacy(db);
			}
			db.exec("COMMIT");
		} catch (error) {
			db.exec("ROLLBACK");
			throw error;
		}
		if (legacy) db.exec("DETACH DATABASE legacy");
		return db;
	} catch (error) {
		if (db.isOpen) db.close();
		throw error;
	}
}
