import {
	link,
	lstat,
	mkdir,
	mkdtemp,
	opendir,
	realpath,
	rm,
	writeFile,
} from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { identifier, sha } from "@umpire/contracts/contracts";
import { z } from "zod";
import { runProcess } from "./process.ts";
import { readBoundedText } from "./project-profile.ts";

const idSchema = z
	.string()
	.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
	.max(64);
const description = z.string().trim().min(1).max(1000);
const route = z
	.string()
	.max(2048)
	.regex(/^\/(?!\/)[^\\?#\s\p{Cc}]*$/u);
const projectPath = z
	.string()
	.min(1)
	.max(256)
	.refine(
		(path) =>
			path
				.split("/")
				.every((part) => part.length && part !== "." && part !== "..") &&
			!/[\\*?[\]\p{Cc}]/u.test(path),
		"Use a literal project-relative file or directory",
	);
const featureSchema = z.strictObject({
	aliases: z.array(description).max(16).optional(),
	control: description,
	environment: identifier,
	fixture: projectPath,
	name: description,
	sources: z.array(projectPath).min(1).max(16),
	tag: z.string().regex(/^@[a-zA-Z0-9_-]{1,100}$/),
	test: projectPath,
});
const recipeSchema = z
	.strictObject(
		// biome-ignore assist/source/useSortedKeys: Saved recipes are compared byte for byte after serialization in schema order.
		{
			id: idSchema,
			component: description,
			trigger: description,
			route: route.optional(),
			feature: featureSchema.optional(),
			steps: z.array(description).min(1).max(12),
			expected: description,
			fallbackOn: z
				.strictObject({
					environments: z.array(identifier).min(1).max(16).optional(),
					paths: z.array(projectPath).min(1).max(32).optional(),
				})
				.refine(
					(rule) => rule.paths || rule.environments,
					"Choose a fallback condition",
				)
				.optional(),
			reviewOnFallback: description.optional(),
			fallback: description,
		},
	)
	.refine(
		(recipe) => !recipe.feature || recipe.route,
		"A feature control needs a route",
	)
	.refine(
		(recipe) => !recipe.reviewOnFallback || recipe.fallbackOn,
		"A review trigger needs a fallback condition",
	);

async function pathDirectory(root: string, create: boolean) {
	if (!isAbsolute(root)) throw new Error("Select an absolute project root.");
	let path = await realpath(root);
	for (const part of [".umpire", "fast-paths"]) {
		path = join(path, part);
		if (create) await mkdir(path, { recursive: true });
		try {
			if (!(await lstat(path)).isDirectory())
				throw new Error("Expected a project directory.");
		} catch (error) {
			if (!create && (error as NodeJS.ErrnoException).code === "ENOENT")
				return null;
			throw error;
		}
	}
	return path;
}

export async function improve(root: string, input: unknown, apply: boolean) {
	const recipe = recipeSchema.parse(input);
	const content = `${JSON.stringify(recipe, null, 2)}\n`;
	if (Buffer.byteLength(content) > 64 * 1024)
		throw new Error("Fast path exceeds the stored size limit.");
	const file = `${recipe.id}.json`;
	const path = `.umpire/fast-paths/${file}`;
	const directory = await pathDirectory(root, apply);
	if (directory) {
		try {
			const previous = await readBoundedText(join(directory, file), 64 * 1024);
			if (previous === content) return { path, recipe, state: "existing" };
			throw new Error("Fast path ID already exists with different content.");
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		}
	}
	if (!apply || !directory) return { path, recipe, state: "preview" };
	const temp = await mkdtemp(join(directory, ".improve-"));
	try {
		const draft = join(temp, file);
		await writeFile(draft, content, { flag: "wx" });
		try {
			await link(draft, join(directory, file));
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
			if ((await readBoundedText(join(directory, file), 64 * 1024)) !== content)
				throw new Error("Fast path changed during apply.");
			return { path, recipe, state: "existing" };
		}
		return { path, recipe, state: "created" };
	} finally {
		await rm(temp, { force: true, recursive: true });
	}
}

// Check the branch, index, working tree and untracked files separately so a later
// edit cannot hide an earlier change. Literal pathspecs include both sides of renames.
async function changedInput(root: string, base: string, paths: string[]) {
	const git = (...args: string[]) =>
		runProcess("git", ["-c", "core.fsmonitor=false", ...args], {
			cwd: root,
			localGitOnly: true,
			maxBytes: 256 * 1024,
			preserveWhitespace: true,
			timeoutMs: 10000,
		});
	if (
		(await realpath(
			(await git("rev-parse", "--show-toplevel")).replace(/\n$/, ""),
		)) !== (await realpath(root))
	)
		throw new Error("Expected repository root");
	const ancestor = (await git("merge-base", sha.parse(base), "HEAD")).trim();
	if (ancestor.length !== base.length)
		throw new Error("Expected a full base commit.");
	const specs = paths.map((path) => `:(top,literal)${path}`);
	const diff = [
		"diff",
		"--no-ext-diff",
		"--no-renames",
		"--ignore-submodules=none",
		"--name-only",
		"-z",
	];
	for (const args of [
		[...diff, ancestor, "HEAD"],
		[...diff, "--cached"],
		diff,
		["ls-files", "--others", "--exclude-standard", "-z"],
	]) {
		const output = await git(...args, "--", ...specs);
		if (output) return output.split("\0", 1)[0];
	}
	return null;
}

type FeatureQuery = { control: string; feature?: string };
const discover = (reason: string) => ({
	decision: "fallback",
	next: "Use the selected project's normal source and native E2E discovery.",
	reason,
});
const normalizeName = (name: string) =>
	name.trim().replace(/\s+/g, " ").toLowerCase();
async function readRecipe(directory: string, id: string) {
	idSchema.parse(id);
	const recipe = recipeSchema.parse(
		JSON.parse(await readBoundedText(join(directory, `${id}.json`), 64 * 1024)),
	);
	if (recipe.id !== id) throw new Error("Fast path ID and filename differ.");
	return recipe;
}

async function findControl(directory: string, query: FeatureQuery) {
	const control = normalizeName(description.parse(query.control));
	const feature = query.feature
		? normalizeName(description.parse(query.feature))
		: undefined;
	let match: z.infer<typeof recipeSchema> | undefined;
	let count = 0;
	for await (const entry of await opendir(directory)) {
		if (!entry.name.endsWith(".json")) continue;
		if (++count > 128)
			return discover("The feature index exceeds the scan limit.");
		const recipe = await readRecipe(directory, entry.name.slice(0, -5));
		const item = recipe.feature;
		if (!item || (feature && normalizeName(item.name) !== feature)) continue;
		if (
			![item.control, ...(item.aliases ?? [])].some(
				(name) => normalizeName(name) === control,
			)
		)
			continue;
		if (match) return discover("Multiple saved controls match the request.");
		match = recipe;
	}
	return match ?? discover("No saved control matches the request.");
}

async function checkFeature(
	root: string,
	feature: z.infer<typeof featureSchema>,
	environment?: string,
) {
	if (environment !== feature.environment)
		return "Select the environment used by the saved fixture.";
	const canonical = await realpath(root);
	try {
		for (const path of [...feature.sources, feature.fixture, feature.test]) {
			const file = join(canonical, path);
			if ((await realpath(file)) !== file || !(await lstat(file)).isFile())
				return "The saved source, fixture or scenario is outside its project.";
		}
		const test = await readBoundedText(
			join(canonical, feature.test),
			1024 * 1024,
		);
		if (!new RegExp(`${feature.tag}(?![a-zA-Z0-9_-])`).test(test))
			return "The native scenario tag has changed.";
	} catch {
		return "A saved source, fixture or native scenario is unavailable.";
	}
}

export async function resolveFastPath(
	root: string,
	selection: string | FeatureQuery,
	origin?: string,
	base?: string,
	environment?: string,
) {
	const directory = await pathDirectory(root, false);
	if (!directory) {
		if (typeof selection !== "string")
			return discover("No saved fast paths for this project.");
		throw new Error("No saved fast paths for this project.");
	}
	const recipe =
		typeof selection === "string"
			? await readRecipe(directory, selection)
			: await findControl(directory, selection).catch(() =>
					discover("The saved feature index cannot be verified."),
				);
	if ("decision" in recipe) return recipe;
	const rules = recipe.fallbackOn;
	let reason = recipe.feature
		? await checkFeature(root, recipe.feature, environment)
		: undefined;
	if (!reason && rules?.environments) {
		if (!environment) reason = "The target environment is unknown.";
		else if (rules.environments.includes(identifier.parse(environment)))
			reason = `Full check required in ${environment}.`;
	}
	if (!reason && rules?.paths) {
		if (!base) reason = "The comparison base is unknown.";
		else {
			try {
				const path = await changedInput(root, base, rules.paths);
				if (path) reason = `Changed project input: ${path}`;
			} catch {
				reason = "The project diff could not be verified.";
			}
		}
	}
	if (reason)
		return {
			decision: "fallback",
			next: recipe.fallback,
			projectReviewQuestion: recipe.reviewOnFallback,
			reason,
			recipe,
		};
	if (!recipe.route) return { decision: "focused", recipe };
	if (!origin || !/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(origin))
		throw new Error("Select a bare HTTP(S) origin.");
	const selectedOrigin = new URL(origin);
	const url = new URL(recipe.route, selectedOrigin);
	if (url.origin !== selectedOrigin.origin)
		throw new Error("Route must stay on the selected origin.");
	return { decision: "focused", recipe, url: url.href };
}
