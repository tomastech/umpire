import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, open } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

async function catalog(writable: boolean) {
	const state =
		process.env.XDG_STATE_HOME || join(homedir(), ".local", "state");
	if (!isAbsolute(state)) return;
	const directory = join(state, "umpire", "dashboard-projects");
	if (writable) await mkdir(directory, { mode: 0o700, recursive: true });
	const parent = await lstat(directory);
	if (
		!parent.isDirectory() ||
		(process.getuid && (parent.uid !== process.getuid() || parent.mode & 0o077))
	)
		return;
	const path = join(directory, "projects.sqlite");
	if (writable) {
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
	if (!file.isFile() || file.nlink !== 1 || file.size > 1024 * 1024) return;
	return new DatabaseSync(path, { readOnly: !writable });
}

async function projectIdentity(root: string) {
	if (!isAbsolute(root) || root.length > 4096) return;
	const info = await lstat(root, { bigint: true });
	if (!info.isDirectory()) return;
	return createHash("sha256")
		.update(JSON.stringify([root, String(info.dev), String(info.ino)]))
		.digest("hex");
}

export async function rememberDashboardProject(root: string) {
	try {
		const identity = await projectIdentity(root);
		const db = identity && (await catalog(true));
		if (!db) return;
		try {
			db.exec(
				"PRAGMA busy_timeout = 500; " +
					"CREATE TABLE IF NOT EXISTS projects (root TEXT UNIQUE NOT NULL, identity TEXT NOT NULL); " +
					"BEGIN IMMEDIATE;",
			);
			db.prepare(
				"INSERT OR REPLACE INTO projects (root, identity) VALUES (?, ?)",
			).run(root, identity);
			db.exec(
				"DELETE FROM projects WHERE rowid NOT IN (SELECT rowid FROM projects ORDER BY rowid DESC LIMIT 32); " +
					"COMMIT;",
			);
		} finally {
			db.close();
		}
	} catch {
		// The planner still works when the host blocks local state writes.
	}
}

export async function connectedDashboardProjects() {
	const projects: { name: string; root: string }[] = [];
	let initialProject: string | undefined;
	try {
		const db = await catalog(false);
		if (!db) return { projects };
		try {
			const entries = db
				.prepare(
					"SELECT root, identity FROM projects ORDER BY rowid DESC LIMIT 32",
				)
				.all();
			for (const entry of entries) {
				if (typeof entry.root !== "string") continue;
				const root = entry.root;
				const identity = await projectIdentity(root).catch(() => undefined);
				if (identity && identity === entry.identity) {
					initialProject ??= root;
					projects.push({
						name: basename(root).slice(0, 255) || "Project",
						root,
					});
				}
			}
		} finally {
			db.close();
		}
	} catch {
		// The picker accepts a project folder when the catalog is unavailable.
	}
	return {
		projects: projects.sort((a, b) => (a.root < b.root ? -1 : 1)),
		...(initialProject && { initialProject }),
	};
}
