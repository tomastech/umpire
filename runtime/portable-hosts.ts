import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { lstat, mkdir, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import {
	applyEdits,
	modify,
	type Node,
	type ParseError,
	parseTree,
} from "jsonc-parser";
import project from "../package.json" with { type: "json" };
import { runProcess } from "./process.ts";
import { SetupError } from "./project-config.ts";
import {
	createProjectFile,
	readBoundedText,
	readProjectFile,
} from "./project-profile.ts";

const home = homedir();
const windows = process.platform === "win32";
const userConfig = windows ? "AppData/Roaming" : ".config";
const code =
	process.platform === "darwin" ? "Library/Application Support" : userConfig;
const files = {
	copilot: ".copilot/mcp-config.json",
	cursor: ".cursor/mcp.json",
	gemini: ".gemini/settings.json",
	kiro: ".kiro/settings/mcp.json",
	opencode: ".config/opencode/opencode.json",
	qwen: ".qwen/settings.json",
	vscode: `${code}/Code/User/mcp.json`,
	windsurf: `${userConfig}/devin/mcp_config.json`,
	zed: `${userConfig}/zed/settings.json`,
};
export const portableHosts = {
	copilot: "GitHub Copilot CLI",
	cursor: "Cursor",
	gemini: "Gemini CLI",
	generic: "Generic MCP client",
	kiro: "Kiro",
	opencode: "OpenCode v2",
	qwen: "Qwen Code",
	unsloth: "Unsloth Studio",
	vscode: "VS Code",
	windsurf: "Windsurf Cascade",
	zed: "Zed",
} satisfies Record<keyof typeof files | "unsloth" | "generic", string>;
type Host = keyof typeof portableHosts;
type Change = { path: string; before: string | null; after: string };
export function isPortable(host: string): host is Host {
	return Object.hasOwn(portableHosts, host);
}

export function detected(host: Host) {
	if (host === "generic") return false;
	const folder = host === "unsloth" ? ".unsloth" : dirname(files[host]);
	return existsSync(join(home, folder));
}

const helper = fileURLToPath(
	new URL("../skills/umpire/scripts/private-marketplace.mjs", import.meta.url),
);
async function snapshot(option: string) {
	try {
		return await runProcess(
			process.execPath,
			["--no-env-file", helper, option],
			{ cwd: home },
		);
	} catch {
		throw new SetupError(
			"Could not verify the portable runtime. Use an intact Umpire package and repeat setup.",
		);
	}
}

async function current(path: string) {
	try {
		let parent = home;
		for (const part of relative(home, dirname(path)).split(sep)) {
			parent = join(parent, part);
			const info = await lstat(parent);
			if (
				!info.isDirectory() ||
				(process.getuid && (info.uid !== process.getuid() || info.mode & 0o022))
			)
				throw new Error();
		}
		const info = await lstat(path);
		if (
			!info.isFile() ||
			info.nlink !== 1 ||
			(process.getuid && info.uid !== process.getuid())
		)
			throw new Error();
		return await readProjectFile(
			dirname(path),
			basename(path),
			Math.min(info.size, 2 * 1024 * 1024),
		);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
		throw new SetupError(
			`Check the owner, permissions, size and links at ${JSON.stringify(path)}.`,
		);
	}
}

async function save(change: Change) {
	const { path, before, after } = change;
	if (before === after) return;
	const changed = new SetupError(
		`Settings changed at ${JSON.stringify(path)}. Review and retry.`,
	);
	if (before === null) {
		await mkdir(dirname(path), { mode: 0o700, recursive: true });
		if (
			(await current(path)) !== null ||
			!(await createProjectFile(dirname(path), basename(path), after, 0o600))
		)
			throw changed;
	} else {
		const draft = join(dirname(path), `.umpire-${randomUUID()}.tmp`);
		try {
			await writeFile(draft, after, { flag: "wx", mode: 0o600 });
			if ((await current(path)) !== before) throw changed;
			await rename(draft, path);
		} finally {
			await rm(draft, { force: true });
		}
	}
	if ((await current(path)) !== after) throw changed;
}
function register(
	host: Host,
	before: string | null,
	command: string,
	root: string,
) {
	const args = ["--no-env-file", join(root, "runtime", "server.js")];
	const env = { UMPIRE_DATA_DIR: join(home, ".umpire", "runs", host) };
	const server =
		host === "opencode"
			? { command: [command, ...args], environment: env, type: "local" }
			: { args, command, env, ...(host === "vscode" ? { type: "stdio" } : {}) };
	const keys =
		host === "opencode"
			? ["mcp", "servers"]
			: [
					host === "zed"
						? "context_servers"
						: host === "vscode"
							? "servers"
							: "mcpServers",
				];
	const errors: ParseError[] = [];
	const source = before ?? "{}";
	const tree = parseTree(source, errors, { allowTrailingComma: true });
	const conflict = new SetupError(
		`Review ${portableHosts[host]} settings. Expected a JSON object with no conflicting Umpire server. Use --host generic for manual import.`,
	);
	if (errors.length || tree?.type !== "object") throw conflict;
	let node: Node = tree;
	for (const key of [...keys, "umpire"]) {
		const entries: Node[] = node.children ?? [];
		if (
			node.type !== "object" ||
			(host === "opencode" &&
				key === "servers" &&
				entries.some(
					(p) => !["servers", "timeout"].includes(p.children?.[0].value),
				))
		)
			throw conflict;
		const matches = entries.filter((p) => p.children?.[0].value === key);
		if (matches.length > 1) throw conflict;
		const value = matches[0]?.children?.[1];
		if (!value) {
			return (
				applyEdits(source, modify(source, [...keys, "umpire"], server, {})) +
				(before === null ? "\n" : "")
			);
		}
		node = value;
	}
	if (
		!isDeepStrictEqual(
			JSON.parse(source.slice(node.offset, node.offset + node.length)),
			server,
		)
	)
		throw conflict;
	return source;
}

async function skillResources() {
	const base = fileURLToPath(new URL("../", import.meta.url));
	const inventory = JSON.parse(
		await readBoundedText(join(base, "build.json"), 2 * 1024 * 1024),
	);
	const files = new Map<string, string>();
	for (const key of Object.keys(inventory.files)) {
		if (
			!/^(?:skills\/(?:umpire|verify|review)\/(?:SKILL\.md|(?:references|assets\/templates)\/[\w-]+\.md|assets\/[\w-]+\.(?:mjs|json))|scripts\/(?:[\w-]+\.(?:py|mjs)|publication\.ts)|(?:README|INSTALL|SECURITY|PRIVACY)\.md|LICENSE)$/.test(
				key,
			)
		)
			continue;
		const text = await readBoundedText(join(base, key), 512 * 1024);
		// Text-only skill readers need the descriptions in place of bundled images.
		files.set(
			key,
			key === "README.md"
				? text.replace(/!\[([^\]]*)\]\([^)]+\.png\)/g, "$1")
				: text,
		);
	}
	return files;
}

function localGuide(file: string) {
	return file.replace(/\/SKILL\.md$/, "/guide.md");
}

async function skill(
	name: string,
	root: string,
	command: string,
	files: Map<string, string>,
): Promise<Change[]> {
	const id = name === "umpire" ? name : `umpire-${name}`;
	const path = join(home, ".agents", "skills", id, "SKILL.md");
	const before = await current(path);
	const entry = `skills/${name}/SKILL.md`;
	const source = files.get(entry);
	if (!source) throw new SetupError("Missing packaged Umpire skill.");
	const cli = JSON.stringify([
		command,
		"--no-env-file",
		join(root, "runtime", "cli.js"),
	]);
	const instructions = `Use the portable Umpire ${project.version} runtime. For \`umpire\` commands, use this executable and argument prefix, appending each argument separately.

\`${cli}\`

The CLI resource root is \`${root}\`. Keep it private. Read linked guides inside this skill. For read_skill use the normalized path from the skill folder, without the heading fragment. If this host only exposes MCP, check \`umpire_runtime_identity\` and \`umpire_capabilities\` for the selected project. Use available tools within granted permissions. Report unavailable actions and never assume a shell, hooks, write access or inline apps.

`;
	const after = source
		.replace(/^name: .+$/m, `name: ${id}`)
		.replace(
			/\]\(([\w./-]+\.\w+)(#[\w-]+)?\)/g,
			(_, p, hash) =>
				`](references/${localGuide(posix.join(posix.dirname(entry), p))}${hash ?? ""})`,
		)
		.replace(/^(# .+\n\n)/m, (_, heading) => heading + instructions);
	if (before !== null && before !== after)
		throw new SetupError(
			`Existing skill differs at ${JSON.stringify(path)}. Review it before retrying.`,
		);
	const changes: Change[] = [];
	for (const [file, content] of files) {
		const resource = join(dirname(path), "references", localGuide(file));
		const saved = await current(resource);
		const expected = file.endsWith(".md")
			? content.replaceAll("/SKILL.md", "/guide.md")
			: content;
		if (saved !== null && saved !== expected)
			throw new SetupError(
				`Existing resource differs at ${JSON.stringify(resource)}. Review it before retrying.`,
			);
		changes.push({ after: expected, before: saved, path: resource });
	}
	return [...changes, { after, before, path }];
}

export async function portablePlan(selected: Host[], check = false) {
	const root = await snapshot(check ? "--check-portable" : "--portable-path");
	await current(join(root, "build.json"));
	const command = join(root, "runtime", "bin", windows ? "bun.exe" : "bun");
	const filesForSkills = await skillResources();
	const changes = (
		await Promise.all(
			["umpire", "review", "verify"].map((name) =>
				skill(name, root, command, filesForSkills),
			),
		)
	).flat();
	for (const host of selected) {
		const manual = host === "generic" || host === "unsloth";
		let path = manual
			? join(dirname(root), `${host}.json`)
			: join(home, files[host]);
		if (host === "opencode" && existsSync(`${path}c`)) {
			if (existsSync(path))
				throw new SetupError(
					"Resolve the two OpenCode configuration files first.",
				);
			path += "c";
		}
		const before = await current(path);
		const after = register(host, before, command, root);
		changes.push({ after, before, path });
		if (manual) {
			console.log(`  ${portableHosts[host]}   Import ${JSON.stringify(path)}`);
			if (host === "unsloth")
				console.log(
					"  Settings → Apps, MCP & Skills → Add MCP → Open a config file → Connect. Enable Umpire skills and tools in the chat.",
				);
			console.log(register(host, null, command, root).trim());
		}
	}
	console.log("  Private runtime", JSON.stringify(root));
	for (const c of changes.filter(
		(c) => !c.path.includes(`${sep}references${sep}`),
	))
		console.log(
			c.before === c.after
				? "  Current"
				: c.before === null
					? "  Create"
					: "  Merge",
			JSON.stringify(c.path),
		);
	if (check && changes.some((c) => c.before !== c.after))
		throw new SetupError(
			"Portable setup is incomplete. Preview setup for the selected host.",
		);
	return async () => {
		if ((await snapshot("--portable")) !== root)
			throw new SetupError("Umpire package changed. Preview setup again.");
		for (const change of changes) await save(change);
		console.log(
			"Portable files verified. Reload the selected hosts and check umpire_runtime_identity. Manual imports still need confirmation in the host.",
		);
	};
}
