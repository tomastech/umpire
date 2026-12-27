import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";

export function sourceFilter(directory) {
	const root = resolve(directory);
	const tracked = new Set();
	const checkout = existsSync(join(root, ".git"));
	if (checkout) {
		const files = execFileSync(
			"git",
			[
				"ls-files",
				"-z",
				"--",
				"skills",
				"assets/agents",
				"plugin/assets",
				"docs/*.png",
			],
			{ cwd: root, encoding: "utf8" },
		);
		for (const file of files.split("\0").filter(Boolean)) {
			for (
				let path = join(root, file);
				path !== root && !tracked.has(path);
				path = dirname(path)
			)
				tracked.add(path);
		}
	}
	return (path) => {
		if (checkout && !tracked.has(path)) return false;
		const name = basename(path);
		return (
			!/^(?:\.env(?:\..*)?|\.DS_Store|\.git|node_modules|__pycache__|\.npmrc|id_rsa|id_ed25519|id_ecdsa|\.playwright-mcp|playwright-report|test-results)$/i.test(
				name,
			) &&
			!/\.(?:pem|key|p12|pfx|sqlite3?|db)(?:-(?:wal|shm|journal))?$/i.test(
				name,
			) &&
			!/(?:^|[\\/])\.umpire[\\/]tracking$/.test(path)
		);
	};
}

export async function bundleFiles(root) {
	const hashes = {};
	async function inventory(directory, prefix = "") {
		for (const entry of (
			await readdir(directory, { withFileTypes: true })
		).sort((a, b) => a.name.localeCompare(b.name))) {
			const relative = prefix + entry.name;
			const path = join(directory, entry.name);
			if (entry.isDirectory()) await inventory(path, `${relative}/`);
			else if (entry.isFile())
				hashes[relative] = createHash("sha256")
					.update(await readFile(path))
					.digest("hex");
			else throw new Error("Bundle symlinks are forbidden");
		}
	}
	await inventory(root);
	return hashes;
}
