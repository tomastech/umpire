import type { Dirent } from "node:fs";
import { lstat, opendir, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { profileSources } from "./project-profile.ts";

const instructionFiles = new Set([
	"AGENTS.md",
	"agents.md",
	"AGENTS.override.md",
	"CLAUDE.md",
	"README.md",
]);
const nativeConfigs = new Set([
	...profileSources,
	"project.json",
	"build.gradle",
	"build.gradle.kts",
	"Package.resolved",
	"pnpm-lock.yaml",
	"yarn.lock",
	"bun.lock",
	"uv.lock",
	"poetry.lock",
	"Cargo.lock",
	"Gemfile.lock",
	"package-lock.json",
]);
const runnerConfig =
	/^(?:(?:playwright|cypress|vite|vitest|jest|eslint)\.config\.(?:[cm]?[jt]s|json)|biome\.jsonc?)$/;

export function componentDirectories(root: string, target: string) {
	const component = relative(root, target);
	if (isAbsolute(component) || component.split(sep)[0] === "..")
		throw new Error("Select a component within the worktree.");
	const directories = [root];
	for (const part of component.split(sep).filter(Boolean))
		directories.push(join(directories[directories.length - 1], part));
	return { component, directories };
}
export async function componentWorkflow(root: string, selected: string) {
	const { component, directories } = componentDirectories(
		root,
		await realpath(selected),
	);
	const sources = {
		ci: [] as string[],
		configuration: [] as string[],
		instructions: [] as string[],
		owners: [] as string[],
		skills: [] as string[],
	};
	let incomplete = false;
	let total = 0;
	function add(group: keyof typeof sources, path: string) {
		if (total >= 256) {
			incomplete = true;
			return;
		}
		sources[group].push(relative(root, path).split(sep).join("/"));
		total++;
	}
	async function entries(directory: string) {
		const result: Dirent[] = [];
		try {
			if ((await realpath(directory)) !== directory) return result;
			const handle = await opendir(directory);
			for await (const entry of handle) {
				if (result.length >= 2048) {
					incomplete = true;
					break;
				}
				result.push(entry);
			}
		} catch (error) {
			const code = (error as NodeJS.ErrnoException).code;
			if (code !== "ENOENT" && code !== "ENOTDIR") incomplete = true;
		}
		return result.sort((a, b) =>
			a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
		);
	}
	async function regular(path: string) {
		try {
			return (await lstat(path)).isFile() && (await realpath(path)) === path;
		} catch (error) {
			const code = (error as NodeJS.ErrnoException).code;
			if (code !== "ENOENT" && code !== "ENOTDIR") incomplete = true;
			return false;
		}
	}
	let ruleDirectories = 0;
	async function rules(directory: string, depth = 0) {
		if (++ruleDirectories > 256 || depth > 8) {
			incomplete = true;
			return;
		}
		for (const entry of await entries(directory)) {
			if (total >= 256 || ruleDirectories > 256) {
				incomplete = true;
				break;
			}
			const path = join(directory, entry.name);
			if (entry.isDirectory()) await rules(path, depth + 1);
			else if (entry.isFile() && entry.name.endsWith(".md"))
				add("instructions", path);
		}
	}
	for (const directory of directories) {
		for (const entry of await entries(directory)) {
			if (!entry.isFile()) continue;
			const path = join(directory, entry.name);
			if (instructionFiles.has(entry.name)) add("instructions", path);
			else if (directory === root && entry.name === ".gitlab-ci.yml")
				add("ci", path);
			else if (nativeConfigs.has(entry.name) || runnerConfig.test(entry.name))
				add("configuration", path);
			else if (directory === root && entry.name === "CODEOWNERS")
				add("owners", path);
		}
		for (const folder of [".agents/skills", ".claude/skills", "skills"]) {
			const parent = join(directory, folder);
			for (const skill of await entries(parent)) {
				if (
					skill.isFile() &&
					folder === ".agents/skills" &&
					/\.md$/i.test(skill.name) &&
					!/^(readme|index)\.md$/i.test(skill.name)
				)
					add("skills", join(parent, skill.name));
				if (!skill.isDirectory()) continue;
				if (total >= 256) {
					incomplete = true;
					break;
				}
				const base = join(parent, skill.name);
				if (await regular(join(base, "SKILL.md")))
					add("skills", join(base, "SKILL.md"));
				else if (
					folder === "skills" &&
					(await regular(join(base, "README.md")))
				)
					add("skills", join(base, "README.md"));
			}
		}
		await rules(join(directory, ".claude/rules"));
		const claude = join(directory, ".claude/CLAUDE.md");
		if (await regular(claude)) add("instructions", claude);
		for (const e of await entries(join(directory, ".storybook")))
			if (e.isFile() && /^main\.[cm]?[jt]s$/.test(e.name))
				add("configuration", join(directory, ".storybook", e.name));
	}
	for (const e of await entries(join(root, ".github/workflows"))) {
		if (e.isFile() && /\.ya?ml$/.test(e.name))
			add("ci", join(root, ".github/workflows", e.name));
	}
	for (const folder of [".github", "docs"]) {
		const path = join(root, folder, "CODEOWNERS");
		if (await regular(path)) add("owners", path);
	}
	return {
		component: component.split(sep).join("/") || ".",
		incomplete,
		sources,
	};
}
