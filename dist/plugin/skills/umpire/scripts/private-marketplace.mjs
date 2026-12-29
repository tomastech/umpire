import { createHash } from "node:crypto";
import { constants } from "node:fs";
import {
	access,
	cp,
	lstat,
	mkdir,
	mkdtemp,
	readFile,
	realpath,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { bundleFiles } from "../../../scripts/bundle-files.mjs";

const source = resolve(import.meta.dirname, "../../..");
const read = async (path) => JSON.parse(await readFile(path, "utf8"));
const write = async (path, data) => {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, `${JSON.stringify(data, null, 2)}\n`);
};
const runtime = process.execPath;
if (!process.versions.bun)
	throw new Error("Run with the resolved Bun executable.");
const executable = process.platform === "win32" ? "bun.exe" : "bun";
const binary = `runtime/bin/${executable}`;
const cli = process.argv[2] === "--cli";
const portable = ["--portable", "--portable-path", "--check-portable"].includes(
	process.argv[2],
);
if (process.argv.length !== (cli || portable ? 3 : 2))
	throw new Error(
		"Run without arguments for a private marketplace or use --cli.",
	);
const inventory = await read(join(source, "build.json"));
const key = createHash("sha256")
	.update(
		JSON.stringify([
			inventory,
			process.platform,
			process.arch,
			process.versions.bun,
		]),
	)
	.digest("hex")
	.slice(0, 20);
const parent = join(
	homedir(),
	".umpire",
	portable ? "portable" : cli ? "cli" : "marketplaces",
);
const target = join(parent, key);
if (process.argv[2] === "--portable-path") {
	console.log(target);
	process.exit(0);
}
const fromPortable =
	source === join(await realpath(homedir()), ".umpire", "portable", key);
if (process.argv[2] === "--check-portable" || fromPortable) {
	const installed = fromPortable ? source : target;
	await access(join(installed, binary), constants.X_OK);
	const files = await bundleFiles(installed);
	const expected = {
		...inventory.files,
		[binary]: createHash("sha256")
			.update(await readFile(runtime))
			.digest("hex"),
	};
	delete files["build.json"];
	if (
		!isDeepStrictEqual(files, expected) ||
		!isDeepStrictEqual(await read(join(installed, "build.json")), inventory)
	)
		throw new Error("Check the installed Umpire runtime.");
	if (portable) {
		console.log(target);
		process.exit(0);
	}
}
await mkdir(parent, { mode: 0o700, recursive: true });
const stage = await mkdtemp(join(parent, ".prepare-"));
try {
	const plugin = cli || portable ? stage : join(stage, "dist", "plugin");
	await cp(source, plugin, {
		filter: (path) =>
			path !== join(source, "node_modules") &&
			!(
				fromPortable &&
				!inventory.files[binary] &&
				path === join(source, binary)
			),
		recursive: true,
	});
	const files = await bundleFiles(plugin);
	delete files["build.json"];
	for (const file of Object.keys(files)) {
		if (
			!/^skills\/umpire\/assets\/workspace(?:-angular|-react)?\/\.npmignore$/.test(
				file,
			)
		)
			continue;
		const original = file.replace(/\.npmignore$/, ".gitignore");
		if (files[original] || inventory.files[original] !== files[file]) continue;
		await rename(join(plugin, file), join(plugin, original));
		files[original] = files[file];
		delete files[file];
	}
	if (!isDeepStrictEqual(files, inventory.files))
		throw new Error("Use an unchanged prebuilt Umpire plugin.");
	if (portable) {
		await mkdir(join(plugin, "runtime", "bin"), { recursive: true });
		await cp(runtime, join(plugin, binary));
	} else if (!cli) await prepareMarketplace(plugin);
	try {
		await rename(stage, target);
	} catch (error) {
		if (
			!["EEXIST", "ENOTEMPTY", "EPERM"].includes(error.code) ||
			!(await lstat(target)).isDirectory() ||
			!isDeepStrictEqual(await bundleFiles(stage), await bundleFiles(target))
		)
			throw error;
	}
	console.log(target);
} finally {
	await rm(stage, { force: true, recursive: true });
}

async function prepareMarketplace(plugin) {
	await mkdir(join(plugin, "runtime", "bin"), { recursive: true });
	await cp(runtime, join(plugin, binary));
	for (const [host, catalog, manifest] of [
		["codex", ".agents/plugins/marketplace.json", "mcp.json"],
		["claude", ".claude-plugin/marketplace.json", ".claude-plugin/plugin.json"],
	]) {
		const metadata = await read(
			join(plugin, "scripts", `${host}-marketplace.json`),
		);
		metadata.name = "umpire-private";
		await write(join(stage, catalog), metadata);
		const path = join(plugin, manifest);
		const config = await read(path);
		config.mcpServers.umpire.command =
			host === "codex" ? `./${binary}` : `\${CLAUDE_PLUGIN_ROOT}/${binary}`;
		await write(path, config);
	}
	if (inventory.hooks) {
		const hooksPath = join(plugin, "hooks", "optional.json");
		const hooks = await read(hooksPath);
		for (const groups of Object.values(hooks.hooks))
			for (const group of groups)
				for (const hook of group.hooks)
					hook.command = hook.command.replace(
						/^bun /,
						() => `"\${PLUGIN_ROOT}/${binary}" `,
					);
		await write(hooksPath, hooks);
	}
	const hashes = await bundleFiles(plugin);
	delete hashes["build.json"];
	await write(join(plugin, "build.json"), { ...inventory, files: hashes });
}
