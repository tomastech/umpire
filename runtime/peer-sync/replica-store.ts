import {
	closeSync,
	constants,
	fstatSync,
	lstatSync,
	openSync,
	realpathSync,
} from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
	decrypt,
	digest,
	encrypt,
	requireReplica,
} from "./replica-envelope.ts";

function privateFile(path: string) {
	const directory = dirname(path);
	const parent = lstatSync(directory);
	requireReplica(
		isAbsolute(path) &&
			resolve(path) === path &&
			realpathSync(directory) === directory &&
			parent.isDirectory() &&
			parent.uid === process.getuid?.() &&
			!(parent.mode & 0o077),
		"Use a private replica directory.",
	);
	const fd = openSync(
		path,
		constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW,
		0o600,
	);
	try {
		const file = fstatSync(fd);
		requireReplica(
			file.isFile() &&
				file.nlink === 1 &&
				file.uid === parent.uid &&
				!(file.mode & 0o077),
			"Use a private replica database.",
		);
	} finally {
		closeSync(fd);
	}
}

export function openReplicaStore(path: string, initialKey: Uint8Array) {
	requireReplica(initialKey instanceof Uint8Array && initialKey.length === 32);
	let key = Buffer.from(initialKey);
	if (path !== ":memory:") privateFile(path);
	const db = new DatabaseSync(path);
	try {
		db.exec(`PRAGMA trusted_schema = OFF;
 PRAGMA busy_timeout = 5000;
 PRAGMA synchronous = FULL;
 PRAGMA max_page_count = 16384;
 PRAGMA secure_delete = ON;
 CREATE TABLE IF NOT EXISTS peer_records (
 category TEXT NOT NULL, id TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(category,id)
 ) STRICT;`);
	} catch (error) {
		db.close();
		throw error;
	}
	function transaction<T>(action: () => T): T {
		db.exec("BEGIN IMMEDIATE");
		try {
			// Recheck the device under the write lock so a second handle with a retired key cannot write.
			get("local", "device");
			const result = action();
			db.exec("COMMIT");
			return result;
		} catch (error) {
			if (db.isTransaction) db.exec("ROLLBACK");
			throw error;
		}
	}
	function decode<T>(category: string, id: string, body: string): T {
		return JSON.parse(
			decrypt(key, `umpire-replica-v1/${category}/${id}`, body),
		);
	}
	function get<T>(category: string, name: string): T | undefined {
		const id = digest(name);
		const row = db
			.prepare("SELECT body FROM peer_records WHERE category=? AND id=?")
			.get(category, id);
		if (row) return decode<T>(category, id, String(row.body));
	}
	function all<T>(category: string): T[] {
		return db
			.prepare("SELECT id,body FROM peer_records WHERE category=?")
			.all(category)
			.map((row) => decode<T>(category, String(row.id), String(row.body)));
	}
	function put(category: string, name: string, value: unknown) {
		const id = digest(name);
		const payload = JSON.stringify(value);
		requireReplica(
			Buffer.byteLength(payload) <= 4 * 1024 * 1024,
			"Replica storage quota exceeded.",
		);
		const body = encrypt(key, `umpire-replica-v1/${category}/${id}`, payload);
		db.prepare("INSERT OR REPLACE INTO peer_records VALUES(?,?,?)").run(
			category,
			id,
			body,
		);
	}
	function erase(category: string, name: string) {
		db.prepare("DELETE FROM peer_records WHERE category=? AND id=?").run(
			category,
			digest(name),
		);
	}
	function rotateStorageKey(next: Uint8Array) {
		requireReplica(
			next instanceof Uint8Array && next.length === 32 && !key.equals(next),
		);
		const replacement = Buffer.from(next);
		transaction(() => {
			const rows = db
				.prepare("SELECT category,id,body FROM peer_records")
				.all();
			const update = db.prepare(
				"UPDATE peer_records SET body=? WHERE category=? AND id=?",
			);
			for (const { category, id, body } of rows) {
				const context = `umpire-replica-v1/${category}/${id}`;
				update.run(
					encrypt(replacement, context, decrypt(key, context, String(body))),
					category,
					id,
				);
			}
		});
		key.fill(0);
		key = replacement;
	}
	return {
		all,
		close: () => {
			key.fill(0);
			db.close();
		},
		erase,
		get,
		put,
		rotateStorageKey,
		transaction,
	};
}
export type ReplicaStore = ReturnType<typeof openReplicaStore>;
