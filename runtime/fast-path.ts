import {
	link,
	lstat,
	mkdir,
	mkdtemp,
	opendir,
	realpath,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { identifier, sha } from "@umpire/contracts/contracts";
import { finding } from "@umpire/contracts/web-guide-inspect";
import { z } from "zod";
import { checkDecisions, checkPlan } from "./check-decisions.ts";
import { runProcess } from "./process.ts";
import { readBoundedText } from "./project-profile.ts";
import { requiresPublicationReview } from "./publication.ts";
import { fingerprint } from "./store.ts";
import { taskQuery, terms } from "./task-discovery.ts";
import { remoteTextFlagged } from "./tracking-review.ts";
import { withReviewLock } from "./web-guide-session.ts";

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
const publicLabel = z
	.string()
	.trim()
	.min(1)
	.max(180)
	.regex(/^[^\p{Cc}]+$/u)
	.refine(
		(value) =>
			!remoteTextFlagged(value) &&
			!requiresPublicationReview(value) &&
			!/https?:\/\//i.test(value),
		"Use public product terminology only",
	);
export const inspectHint = finding.shape.pin
	.omit({ rect: true })
	.extend({ pathname: finding.shape.pathname.optional() });
const featureSchema = z.strictObject({
	aliases: z.array(description).max(16).optional(),
	control: description,
	environment: identifier,
	fixture: projectPath,
	name: description,
	role: inspectHint.shape.role.optional(),
	sources: z.array(projectPath).min(1).max(16),
	symptoms: z.array(publicLabel).min(1).max(16).optional(),
	tag: z.string().regex(/^@[a-zA-Z0-9_-]{1,100}$/),
	test: projectPath,
	testId: inspectHint.shape.testId,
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
	)
	.refine(
		(recipe) =>
			!recipe.feature ||
			(!requiresPublicationReview(recipe) &&
				!remoteTextFlagged(JSON.stringify(recipe))),
		"Use public product guidance only.",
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
async function changedInputs(root: string, base: string, paths: string[]) {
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
	const changed = new Set<string>();
	const dirty = new Set<string>();
	const head = (await git("rev-parse", "HEAD")).trim();
	const specs = paths.map((path) => `:(top,literal)${path}`);
	const diff = [
		"diff",
		"--no-ext-diff",
		"--no-renames",
		"--ignore-submodules=none",
		"--name-only",
		"-z",
	];
	for (const [index, args] of [
		[...diff, ancestor, head],
		[...diff, "--cached"],
		diff,
		["ls-files", "--others", "--exclude-standard", "-z"],
	].entries()) {
		const output = await git(...args, "--", ...specs);
		for (const path of output.split("\0"))
			if (path) {
				changed.add(path);
				if (index > 0) dirty.add(path);
			}
	}
	return { changed: [...changed], dirty: [...dirty], head };
}

type FeatureQuery = { control: string; feature?: string };
const discover = (reason: string) => ({
	decision: "fallback" as const,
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

type Recipe = z.infer<typeof recipeSchema>;
type Entry = Recipe & { feature: NonNullable<Recipe["feature"]> };
type Hint = z.infer<typeof inspectHint>;
const names = (item: Entry) =>
	[item.feature.control, ...(item.feature.aliases ?? [])].map(normalizeName);

const labels = (item: Entry) => [
	...names(item),
	...(item.feature.symptoms ?? []).map(normalizeName),
];

async function entries(directory: string) {
	const features: Entry[] = [];
	let count = 0;
	for await (const file of await opendir(directory)) {
		if (!file.name.endsWith(".json")) continue;
		if (++count > 128)
			throw new Error("The feature index exceeds the scan limit.");
		const recipe = await readRecipe(directory, file.name.slice(0, -5));
		if (recipe.feature) features.push({ ...recipe, feature: recipe.feature });
	}
	return features.sort((a, b) => a.id.localeCompare(b.id));
}

export async function learnSymptom(
	root: string,
	id: string,
	value: string,
	reviewed?: string,
) {
	const directory = await pathDirectory(root, false);
	if (!directory) throw new Error("No saved features.");
	const file = join(directory, `${idSchema.parse(id)}.json`);
	const prior = await readBoundedText(file, 64 * 1024);
	const recipe = recipeSchema.parse(JSON.parse(prior));
	if (recipe.id !== id) throw new Error("Fast path ID and filename differ.");
	const feature = recipe.feature;
	if (!feature) throw new Error("Select a saved feature control.");
	const reason = await checkFeature(root, feature, feature.environment);
	if (reason) throw new Error(reason);
	const symptom = publicLabel.parse(value);
	const symptoms = feature.symptoms ?? [];
	const existing = [
		feature.control,
		...(feature.aliases ?? []),
		...symptoms,
	].some((name) => normalizeName(name) === normalizeName(symptom));
	const candidate = existing
		? recipe
		: recipeSchema.parse({
				...recipe,
				feature: { ...feature, symptoms: [...symptoms, symptom] },
			});
	const proposal = {
		path: `.umpire/fast-paths/${id}.json`,
		previous: symptoms,
		recipe: candidate,
	};
	if (existing) return { ...proposal, state: "existing" };
	const content = `${JSON.stringify(candidate, null, 2)}\n`;
	if (Buffer.byteLength(content) > 64 * 1024)
		throw new Error("Fast path exceeds the stored size limit.");
	const review = fingerprint([directory, prior, content]);
	if (reviewed === undefined) return { ...proposal, review, state: "preview" };
	if (review !== reviewed)
		throw new Error("Feature or proposal changed. Review it again.");
	return withReviewLock(file, async () => {
		const temp = await mkdtemp(join(directory, ".improve-"));
		try {
			const draft = join(temp, "entry");
			await writeFile(draft, content, {
				flag: "wx",
				mode: (await lstat(file)).mode & 0o777,
			});
			if ((await readBoundedText(file, 64 * 1024)) !== prior)
				throw new Error("Feature changed during review.");
			await rename(draft, file);
			return { ...proposal, state: "updated" };
		} finally {
			await rm(temp, { force: true, recursive: true });
		}
	});
}

async function findControl(directory: string, query: FeatureQuery) {
	const control = normalizeName(description.parse(query.control));
	const feature = query.feature
		? normalizeName(description.parse(query.feature))
		: undefined;
	const matches = (await entries(directory)).filter(
		(item) =>
			(!feature || normalizeName(item.feature.name) === feature) &&
			names(item).includes(control),
	);
	if (matches.length > 1)
		return discover("Multiple saved controls match the request.");
	return matches[0] ?? discover("No saved control matches the request.");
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
		if (
			feature.testId &&
			!test.split(/\s+/u).includes(feature.testId) &&
			!['"', "'", "`"].some((quote) =>
				test.includes(quote + feature.testId + quote),
			)
		)
			return "The saved test ID is missing from the native scenario.";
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
	if (!reason && rules?.paths && !base)
		reason = "The comparison base is unknown.";
	if (!reason && base && (recipe.feature || rules?.paths)) {
		try {
			const { affected, changed } = recipe.feature
				? await impact(root, await entries(directory), base)
				: {
						...(await changedInputs(root, base, rules?.paths ?? [])),
						affected: [],
					};
			if (affected.some((id) => id !== recipe.id))
				return {
					...discover("Check all affected features before handoff."),
					affected,
					next: recipe.fallback,
					projectReviewQuestion: recipe.reviewOnFallback,
				};
			const path = changed.find((file) =>
				matchesInput(rules?.paths ?? [], file),
			);
			if (path) reason = `Changed project input: ${path}`;
		} catch {
			reason = "The project diff could not be verified.";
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
	return focusedPath(recipe, origin);
}

function focusedPath(recipe: Recipe, origin?: string) {
	if (!recipe.route) return { decision: "focused", recipe };
	if (!origin || !/^https?:\/\/[^/?#@\\\s]+\/?$/i.test(origin))
		throw new Error("Select a bare HTTP(S) origin.");
	const selectedOrigin = new URL(origin);
	const url = new URL(recipe.route, selectedOrigin);
	if (url.origin !== selectedOrigin.origin)
		throw new Error("Route must stay on the selected origin.");
	return { decision: "focused", recipe, url: url.href };
}

function score(item: Entry, query: string, pin?: Hint) {
	const f = item.feature;
	if (pin) {
		if (pin.pathname && pin.pathname !== item.route) return 0;
		const role = normalizeName(pin.role);
		const equivalent =
			role === "select"
				? "combobox"
				: role === "a"
					? "link"
					: role === "input"
						? "searchbox"
						: role;
		if (f.role && ![role, equivalent].includes(normalizeName(f.role))) return 0;
		if (pin.testId && f.testId) return pin.testId === f.testId ? 5 : 0;
		return names(item).includes(normalizeName(pin.label)) ? 4 : 0;
	}
	const normalized = normalizeName(query);
	if (names(item).includes(normalized)) return 4;
	if (normalizeName(f.name) === normalized) return 3;
	if (f.symptoms?.some((symptom) => normalizeName(symptom) === normalized))
		return 2.5;
	const words = terms(query);
	let best = 0;
	for (const phrase of [
		...names(item),
		f.name,
		...(f.symptoms ?? []),
		item.trigger,
	]) {
		const tokens = [...terms(phrase)];
		const overlap = tokens.filter((token) => words.has(token)).length;
		if (overlap >= 2 && overlap * 2 >= tokens.length) {
			const full =
				tokens.length === overlap && words.size <= tokens.length + 12;
			best = Math.max(
				best,
				(full ? 1 : 0) + (2 * overlap) / (tokens.length + words.size),
			);
		}
	}
	return best;
}

function dependencies(item: Entry) {
	return [
		...item.feature.sources,
		`.umpire/fast-paths/${item.id}.json`,
		item.feature.fixture,
		item.feature.test,
		...(item.fallbackOn?.paths ?? []),
	];
}

function matchesInput(paths: string[], path: string) {
	return paths.some((input) => path === input || path.startsWith(`${input}/`));
}

async function impact(root: string, items: Entry[], base: string) {
	const paths = [
		...new Set([".umpire/fast-paths", ...items.flatMap(dependencies)]),
	];
	const { changed, dirty, head } = await changedInputs(root, base, paths);
	const affected = items
		.filter((item) =>
			changed.some((path) => matchesInput(dependencies(item), path)),
		)
		.map((item) => item.id);
	for (const path of changed) {
		const id = /^\.umpire\/fast-paths\/([a-z0-9-]+)\.json$/.exec(path)?.[1];
		if (id && !affected.includes(id)) affected.push(id);
	}
	return {
		affected,
		changed,
		dirty: items
			.filter((i) => dirty.some((path) => matchesInput(dependencies(i), path)))
			.map((i) => i.id),
		head,
	};
}

export async function featurePlan(root: string, base: string, input: unknown) {
	const plan = checkPlan.parse(input);
	const {
		affected = [],
		features,
		head,
		dirty = [],
	} = await featureMap(root, sha.parse(base));
	const uncovered = affected.filter(
		(id) => !plan.required.some((check) => check.id === id),
	);
	const fallback = features
		.filter((item) => item.reason || item.conflicts.length)
		.map((item) => item.id);
	for (const check of plan.required) {
		const item = features.find((f) => f.id === check.id);
		if (!item) {
			if (!features.length || affected.includes(check.id)) {
				fallback.push(check.id);
				check.inputs = null;
			}
			continue;
		}
		if (
			item.feature.environment !== check.environment ||
			item.fallbackOn?.environments?.includes(check.environment)
		) {
			if (!fallback.includes(item.id)) fallback.push(item.id);
		}
		if (affected.includes(check.id)) check.exact = true;
		if (
			dirty.includes(check.id) ||
			(affected.includes(check.id) && check.revision !== head) ||
			fallback.includes(check.id)
		)
			check.inputs = null;
	}
	const result = checkDecisions(plan);
	return {
		...result,
		affected,
		broaden: !!(uncovered.length || fallback.length || !features.length),
		fallback,
		uncovered,
	};
}

export async function featureMap(root: string, base?: string) {
	const directory = await pathDirectory(root, false);
	const items = directory ? await entries(directory) : [];
	const { affected, changed, dirty, head } =
		base !== undefined
			? await impact(root, items, base)
			: { affected: undefined, changed: [], dirty: undefined, head: undefined };
	const features = [];
	for (const entry of items) {
		const { id, route, feature, expected, component, steps, fallback } = entry;
		const reason =
			(await checkFeature(root, feature, feature.environment)) ??
			(changed.some((path) => matchesInput(entry.fallbackOn?.paths ?? [], path))
				? "A configured fallback input changed."
				: undefined);
		const own = new Set(labels(entry));
		const conflicts = items
			.filter(
				(other) =>
					other !== entry && labels(other).some((alias) => own.has(alias)),
			)
			.map((other) => other.id);
		features.push({
			component,
			conflicts,
			expected,
			fallback,
			fallbackOn: entry.fallbackOn,
			feature,
			id,
			reason,
			route,
			steps,
		});
	}
	const unmapped =
		affected?.filter((id) => !items.some((entry) => entry.id === id)) ?? [];
	return { affected, dirty, features, head, unmapped };
}

export function printMap(map: Awaited<ReturnType<typeof featureMap>>) {
	const lines = ["# Feature map"];
	if (map.unmapped.length)
		lines.push(
			"",
			`**Changed paths without feature entries** ${map.unmapped.join(", ")}`,
		);
	const plain = (s: string) =>
		s.replace(/[\p{Cc}]/gu, " ").replace(/[\\`*_<>{}[\]()#!|]/g, "\\$&");
	for (const {
		id,
		feature: f,
		route,
		steps,
		expected,
		fallback,
		reason,
		conflicts,
	} of map.features) {
		lines.push(
			"",
			`## ${plain(f.name)} — ${plain(f.control)}`,
			"",
			plain([id, route, f.environment, f.test, f.tag].join(" · ")),
			"",
			"Also called " +
				plain(
					[...(f.aliases ?? []), ...(f.symptoms ?? [])].join(", ") || f.control,
				),
			"",
			`Source files ${plain(f.sources.join(", "))}`,
			"",
			`Fixture ${plain(f.fixture)}`,
			"",
			...steps.map((step, i) => `${i + 1}. ${plain(step)}`),
			"",
			plain(expected),
			"",
			plain(fallback),
		);
		if (reason) lines.push("", `**Needs review** ${plain(reason)}`);
		if (conflicts.length)
			lines.push("", `Shared names with ${conflicts.join(", ")}`);
		if (map.affected?.includes(id)) lines.push("", "Inputs changed.");
	}
	return lines.join("\n");
}

export async function queryFastPath(
	root: string,
	query: string,
	base?: string,
	environment?: string,
	origin?: string,
) {
	const candidate = await suggestFeature(
		root,
		taskQuery.parse(query),
		undefined,
		base,
		environment,
	);
	return candidate.decision === "candidate" &&
		candidate.exact &&
		base &&
		environment &&
		origin
		? focusedPath(candidate.recipe, origin)
		: candidate;
}

export async function suggestFeature(
	root: string,
	query: string,
	pin?: Hint,
	base?: string,
	environment?: string,
) {
	try {
		const directory = await pathDirectory(root, false);
		if (!directory) return discover("No saved fast paths for this project.");
		const items = await entries(directory);
		const candidates = items
			.map((item) => ({ item, rank: score(item, query, pin) }))
			.filter((c) => c.rank > 0)
			.sort((a, b) => b.rank - a.rank);
		const top = candidates[0];
		if (!top || top.rank < 0.24)
			return discover("No saved control matches the request.");
		if (
			candidates[1] &&
			((!pin && candidates[1].rank >= 2.5) ||
				top.rank - candidates[1].rank < 0.12 ||
				(top.rank <= 1 && candidates[1].rank >= 0.35))
		)
			return {
				...discover("Multiple saved controls match the request."),
				candidates: candidates.slice(0, 5).map((c) => c.item.id),
			};
		const recipe = top.item;
		const reason = await checkFeature(
			root,
			recipe.feature,
			environment ?? recipe.feature.environment,
		);
		const fallback = (message: string) => ({
			...discover(message),
			next: recipe.fallback,
			projectReviewQuestion: recipe.reviewOnFallback,
		});
		if (reason) return fallback(reason);
		if (environment && recipe.fallbackOn?.environments?.includes(environment))
			return fallback("The environment requires the broader check.");
		const { affected, changed } =
			base !== undefined
				? await impact(root, items, base)
				: { affected: undefined, changed: [] };
		if (affected?.some((id) => id !== recipe.id))
			return {
				...fallback("Check all affected features before handoff."),
				affected,
			};
		if (
			changed.some((path) => matchesInput(recipe.fallbackOn?.paths ?? [], path))
		)
			return fallback("A configured fallback input changed.");
		return {
			affected,
			decision: "candidate" as const,
			exact: top.rank >= 3 && (!pin || !!pin.pathname),
			needsBase: !base,
			needsEnvironment: !environment,
			recipe,
			validated: [
				"sources",
				"fixture",
				"native-tag",
				...(recipe.feature.testId ? ["test-id"] : []),
				...(base ? ["project-diff"] : []),
				...(environment ? ["environment"] : []),
			],
		};
	} catch {
		return discover("The feature map or its inputs could not be verified.");
	}
}
