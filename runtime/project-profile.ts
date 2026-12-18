import { constants } from "node:fs";
import {
	link,
	lstat,
	mkdir,
	mkdtemp,
	open,
	readdir,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { isAbsolute, join } from "node:path";

const relativePath = ".umpire/project.md";
const maxProfileBytes = 128 * 1024;
export const profileSources = [
	"AGENTS.md",
	"CLAUDE.md",
	"README.md",
	"Makefile",
	"justfile",
	"package.json",
	"pnpm-workspace.yaml",
	"nx.json",
	"turbo.json",
	"pyproject.toml",
	"requirements.txt",
	"Cargo.toml",
	"go.mod",
	"Package.swift",
	"project.godot",
	"pubspec.yaml",
	"settings.gradle.kts",
	"settings.gradle",
	"pom.xml",
	"Gemfile",
	"composer.json",
	"CMakeLists.txt",
	"mkdocs.yml",
];

function hasCode(error: unknown, code: string) {
	return (error as NodeJS.ErrnoException | null)?.code === code;
}

export async function readBoundedText(path: string, limit: number) {
	return (await readBoundedBytes(path, limit)).toString("utf8");
}

export async function readBoundedBytes(path: string, limit: number) {
	const file = await open(
		path,
		constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
	);
	try {
		const stat = await file.stat();
		if (!stat.isFile() || stat.size > limit)
			throw new Error("Expected a bounded regular file.");
		const buffer = Buffer.alloc(limit + 1);
		let offset = 0;
		while (offset < buffer.length) {
			const { bytesRead } = await file.read(
				buffer,
				offset,
				buffer.length - offset,
				offset,
			);
			offset += bytesRead;
			if (!bytesRead) break;
		}
		if (offset > limit) throw new Error("File exceeded size limit.");
		return buffer.subarray(0, offset);
	} finally {
		await file.close();
	}
}

export async function readProjectFile(
	directory: string,
	name: string,
	limit = maxProfileBytes,
) {
	try {
		if (!(await lstat(directory)).isDirectory())
			throw new Error("Invalid profile directory.");
		return await readBoundedText(join(directory, name), limit);
	} catch (error) {
		if (hasCode(error, "ENOENT")) return null;
		throw error;
	}
}

async function draftProfile(root: string) {
	const entries = await readdir(root, { withFileTypes: true });
	const files = new Set(
		entries.filter((entry) => entry.isFile()).map((entry) => entry.name),
	);
	const guides = profileSources.filter((name) => files.has(name));
	return [
		"# Umpire project profile",
		"",
		"## Project and components",
		"",
		"Record each deployment target, its stack, component paths, responsibilities and maintained guides here.",
		"",
		...guides.map((name) => `- \`${name}\``),
		...(guides.length ? [""] : []),
		"## Workspace structure",
		"",
		"Follow the project's existing layout and native build tools. For a new workspace, use these boundaries where the stack permits them.",
		"",
		"- Keep startup and platform integration in `apps/<app>`.",
		"- Group features, data access, UI and tests by domain in `libs/domains/<domain>`. Expose each module through its public API.",
		"- Move code to `libs/shared` only when several domains use it. Keep shared code independent of apps and domains.",
		"- Keep shared deployment configuration in `infra`.",
		"",
		"## Verification",
		"",
		"Register tested drivers in one `umpire-recipes` JSON block. Record each scenario and observable result.",
		"For browser work, record the preview command, user journeys, test configuration, fixture, viewport sizes (width × height), image scale and any project exceptions.",
		"",
		"## Delivery conventions",
		"",
		"Create or reuse a local task before implementation. Record its acceptance criteria and verification results in the tracker.",
		"Link the project guides, templates, acceptance owners and evidence locations here.",
		"",
	].join("\n");
}

/** Preview a new profile, or return the exact project-owned text from a previous session. */
export async function projectProfile(directory: string, apply = false) {
	if (!isAbsolute(directory))
		throw new Error("Select an absolute project root.");
	const root = await realpath(directory);
	const parent = join(root, ".umpire");
	const previous = await readProjectFile(parent, "project.md");
	if (previous !== null)
		return {
			content: previous,
			path: relativePath,
			state: "existing",
		} as const;
	const content = await draftProfile(root);
	if (!apply) return { content, path: relativePath, state: "preview" } as const;
	if (await createProjectFile(parent, "project.md", content))
		return { content, path: relativePath, state: "created" } as const;
	const winner = await readProjectFile(parent, "project.md");
	if (winner === null) throw new Error("Project profile changed during setup.");
	return { content: winner, path: relativePath, state: "existing" } as const;
}

export async function createProjectFile(
	parent: string,
	name: string,
	content: string,
	mode?: number,
) {
	await mkdir(parent, { recursive: true });
	if (!(await lstat(parent)).isDirectory())
		throw new Error("Invalid profile directory.");
	const temp = await mkdtemp(join(parent, ".init-"));
	try {
		const draft = join(temp, name);
		await writeFile(draft, content, { flag: "wx", mode });
		// Publish a complete file without replacing a profile another host has just created.
		await link(draft, join(parent, name));
		return true;
	} catch (error) {
		if (!hasCode(error, "EEXIST")) throw error;
		return false;
	} finally {
		await rm(temp, { force: true, recursive: true });
	}
}
