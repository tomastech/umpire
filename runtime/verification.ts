import { createHash, randomUUID } from "node:crypto";
import {
	link,
	lstat,
	mkdir,
	opendir,
	readdir,
	realpath,
	rm,
	unlink,
	writeFile,
} from "node:fs/promises";
import { extname, isAbsolute, join, resolve } from "node:path";
import {
	identifier,
	observableValue,
	publicURL,
	type Run,
	revisionSchema,
	runSchema,
	sameRevision,
	sha,
} from "@umpire/contracts/contracts";
import { z } from "zod";
import { criterionObservations } from "./gates.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { gitRoot } from "./project-config.ts";
import { readBoundedText } from "./project-profile.ts";
import { fingerprint } from "./store.ts";

const driverPath = z
	.string()
	.max(256)
	.regex(/^(?:[.]?[\w-][\w.-]*\/)*[\w.-]+\.(?:mjs|ts|py)$/);
const recipes = z
	.array(z.strictObject({ driver: driverPath, id: identifier }))
	.min(1)
	.max(100);
const ciObservation = z.strictObject({
	digest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
	reports: z.array(z.string().min(1).max(512)).min(1).max(32),
	tests: z
		.array(
			z.strictObject({
				id: z.string().min(1).max(160),
				shard: z.number().int().positive().max(32),
			}),
		)
		.min(1)
		.max(32),
	visual: z
		.strictObject({
			actual: z.string().min(1).max(512),
			baseline: z.string().max(512).optional(),
			baselineBlob: sha.optional(),
			capture: z.string().regex(/^[a-f0-9]{64}$/),
			deviceScaleFactor: z.number().positive(),
			diff: z.string().max(512).optional(),
			diffDigest: z
				.string()
				.regex(/^[a-f0-9]{64}$/)
				.optional(),
			expected: z.string().max(512).optional(),
			height: z.number().int().positive(),
			owner: identifier.optional(),
			review: publicURL.optional(),
			state: z.enum([
				"captured",
				"baseline-matched",
				"changed",
				"owner-approved",
			]),
			testId: z.string().min(1).max(160),
			width: z.number().int().positive(),
		})
		.optional(),
});
// biome-ignore assist/source/useSortedKeys: Observation shape order contributes to existing verification receipt digests.
const observation = z.strictObject({
	actual: observableValue,
	environment: identifier.optional(),
	artifact: publicURL.optional(),
	ci: ciObservation.optional(),
});
// biome-ignore assist/source/useSortedKeys: Trial shape order contributes to existing verification receipt digests.
const trial = z.strictObject({
	head: sha,
	scenario: identifier,
	expected: observableValue,
	outcome: z.discriminatedUnion("kind", [
		z.strictObject({ kind: z.literal("observed"), ...observation.shape }),
		z.strictObject({
			kind: z.literal("error"),
			reason: z.enum([
				"exit",
				"timeout",
				"overflow",
				"cancelled",
				"spawn",
				"invalid-output",
			]),
		}),
	]),
});
// biome-ignore assist/source/useSortedKeys: Receipt digests hash serialized schema output in insertion order.
const receiptSchema = z.strictObject({
	version: z.literal(1),
	id: z.uuid(),
	runId: z.uuid(),
	criterionId: identifier,
	revision: revisionSchema,
	recipe: identifier,
	driver: driverPath,
	driverHash: z.string().regex(/^[a-f0-9]{64}$/),
	startedAt: z.iso.datetime(),
	finishedAt: z.iso.datetime(),
	trials: z.array(trial).min(1).max(2),
});
type Receipt = z.infer<typeof receiptSchema>;
type Trial = z.infer<typeof trial>;
// Two trials with up to 32,768 UTF-16 units each, up to six JSON bytes per unit, plus metadata.
const receiptLimit = 512 * 1024;
const git = (cwd: string, ...args: string[]) =>
	runProcess("git", args, { cwd, localGitOnly: true });

export function registeredRecipes(content: string) {
	const blocks = [
		...content.matchAll(/^```umpire-recipes\r?\n([\s\S]*?)^```[ \t]*\r?$/gm),
	];
	if (!blocks.length && !/^\x60{3}umpire-recipes/m.test(content)) return [];
	if (blocks.length !== 1)
		throw new Error("Expected one umpire-recipes block in .umpire/project.md");
	const entries = recipes.parse(JSON.parse(blocks[0][1]));
	if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
		throw new Error("Duplicate recipe ID");
	return entries;
}

async function recipeFor(root: string, id: string, frozen = true) {
	const profile = ".umpire/project.md";
	if (frozen) await git(root, "ls-files", "--error-unmatch", "--", profile);
	if ((await realpath(join(root, profile))) !== join(root, profile))
		throw new Error("Expected a project-owned profile");
	const content = await readBoundedText(join(root, profile), 128 * 1024);
	const entries = registeredRecipes(content);
	if (!entries.length)
		throw new Error("Expected one umpire-recipes block in .umpire/project.md");
	const entry = entries.find((entry) => entry.id === id);
	if (!entry) throw new Error("Unknown project recipe");
	const driver = join(root, entry.driver);
	if ((await realpath(driver)) !== driver)
		throw new Error("Expected a project-owned driver");
	if (frozen)
		await git(root, "ls-files", "--error-unmatch", "--", entry.driver);
	return {
		...entry,
		driverHash: createHash("sha256")
			.update(await readBoundedText(driver, 256 * 1024))
			.digest("hex"),
	};
}

function expectedTrials(run: Run, criterionId: string) {
	const criterion = run.criteria.find((c) => c.id === criterionId);
	const plan = criterion?.verification;
	if (!plan) throw new Error("Criterion has no executable recipe");
	const delivery = {
		expected: plan.expected,
		head: run.revision.head,
		scenario: "delivery",
	};
	const c = plan.control;
	if (!c)
		return { environment: criterion.environment, plan, steps: [delivery] };
	if (c.kind === "baseline" && c.head === delivery.head)
		throw new Error("Baseline must be a distinct revision");
	return {
		environment: criterion.environment,
		plan,
		steps: [
			{
				expected: c.expected,
				head: c.kind === "baseline" ? c.head : delivery.head,
				scenario: c.kind === "negative" ? c.scenario : "delivery",
			},
			delivery,
		],
	};
}

// The Lean model covers this predicate over every finite sequence of trial outcomes.
export function observationsPass(
	trials: ReadonlyArray<Pick<Trial, "expected" | "outcome">>,
) {
	return (
		trials.length > 0 &&
		trials.every(
			(t) => t.outcome.kind === "observed" && t.outcome.actual === t.expected,
		)
	);
}

// Environment identity is reported by the project driver observing its target.
function passesInEnvironment(
	trials: ReadonlyArray<Pick<Trial, "expected" | "outcome">>,
	environment?: string,
) {
	return (
		observationsPass(trials) &&
		(!environment ||
			trials.every(
				(t) =>
					t.outcome.kind === "observed" &&
					t.outcome.environment === environment,
			))
	);
}

async function freeze(root: string, head: string) {
	if (
		(await gitRoot(root)) !== root ||
		(await git(root, "rev-parse", "HEAD")) !== head ||
		(await git(root, "status", "--porcelain"))
	)
		throw new Error(
			"Recipe target must be a clean checkout of the specified revision",
		);
}

export function recipeInterpreter(driver: string) {
	const interpreter = { ".mjs": "node", ".py": "python3", ".ts": "bun" }[
		extname(driver)
	];
	if (!interpreter) throw new Error("Unsupported driver");
	return interpreter;
}

async function observe(
	root: string,
	recipe: { driver: string },
	target: string,
	scenario: string,
	outputDirectory?: string,
) {
	const interpreter = recipeInterpreter(recipe.driver);
	let outcome: Trial["outcome"];
	try {
		const raw = await runProcess(
			interpreter,
			[join(root, recipe.driver), scenario],
			{
				cwd: target,
				env: outputDirectory
					? { UMPIRE_VERIFICATION_OUTPUT_DIR: outputDirectory }
					: undefined,
				maxBytes: 64 * 1024,
				timeoutMs: 180000,
			},
		);
		outcome = { kind: "observed", ...observation.parse(JSON.parse(raw)) };
	} catch (error) {
		outcome = {
			kind: "error",
			reason: error instanceof ProcessFailure ? error.reason : "invalid-output",
		};
	}
	return outcome;
}

// Standalone project checks use the same driver protocol without a delivery journal.
export async function probeRecipe(
	directory: string,
	id: string,
	expected: string,
	scenario = "delivery",
	environment?: string,
	base?: string,
) {
	if (!isAbsolute(directory))
		throw new Error("Select an absolute project directory");
	identifier.parse(id);
	identifier.parse(scenario);
	const target = observableValue.parse(expected);
	const root = await realpath(directory);
	let revision: { base: string; head: string; tree: string } | undefined;
	if (base !== undefined) {
		sha.parse(base);
		const head = await git(root, "rev-parse", "HEAD");
		if (base.length !== head.length)
			throw new Error(
				"Use a full base commit in the checkout's Git object format.",
			);
		await freeze(root, head);
		await git(root, "merge-base", "--is-ancestor", base, head);
		const tree = await git(root, "rev-parse", "HEAD^{tree}");
		if (tree === (await git(root, "rev-parse", `${base}^{tree}`)))
			throw new Error("The selected change must differ from its base");
		revision = { base, head, tree };
	}
	const recipe = await recipeFor(root, id, !!revision);
	const outcome = await observe(root, recipe, root, scenario);
	if (revision) await freeze(root, revision.head);
	const pass = passesInEnvironment(
		[{ expected: target, outcome }],
		identifier.optional().parse(environment),
	);
	return {
		...(revision && {
			delivery: {
				deployment: "unobserved",
				hostedCI:
					outcome.kind === "observed" && outcome.ci
						? "reported-by-recipe"
						: "unobserved",
				localRecipe: pass ? "pass" : "fail",
				pullRequest: "unobserved",
				remoteConfigured: Boolean(await git(root, "remote")),
			},
			revision,
		}),
		expected: target,
		outcome,
		pass,
		recipe: id,
		scenario,
	};
}

async function receiptDirectory(journal: string, run: Run, create: boolean) {
	let directory = journal;
	for (const part of ["verification", run.id, fingerprint(run.revision)]) {
		directory = join(directory, part);
		if (create) await mkdir(directory, { mode: 0o700, recursive: true });
		if (!(await lstat(directory)).isDirectory())
			throw new Error("Invalid verification receipt directory");
	}
	return directory;
}

async function readReceipt(directory: string, id: string) {
	z.uuid().parse(id);
	return receiptSchema.parse(
		JSON.parse(
			await readBoundedText(join(directory, `${id}.json`), receiptLimit),
		),
	);
}

async function containsArtifacts(directory: string) {
	for await (const entry of await opendir(directory, { recursive: true })) {
		if (entry.isFile()) return true;
	}
	return false;
}

// Check the private artifacts at the consuming gate, including attempts that the caller omitted.
export async function receiptBlockers(journal: string, run: Run) {
	const required = new Set(
		run.criteria.filter((c) => c.required && c.verification).map((c) => c.id),
	);
	if (!required.size) return [];
	const current = run.evidence.filter(
		(e) =>
			required.has(e.criterionId) && sameRevision(e.revision, run.revision),
	);
	const known = new Set(current.map((e) => e.receipt?.id));
	const blockers = [];
	let directory: string;
	try {
		directory = await receiptDirectory(journal, run, false);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
		return current
			.filter((e) => e.receipt && e.result === "pass")
			.map((e) => `${e.criterionId}: receipt artifact missing`);
	}
	for (const name of await readdir(directory)) {
		if (!name.endsWith(".json")) continue;
		const id = name.slice(0, -5);
		if (known.has(id)) continue;
		const receipt = await readReceipt(directory, id);
		if (required.has(receipt.criterionId)) {
			blockers.push(
				`${receipt.criterionId}: import pending verification receipt ${id}`,
			);
			if (blockers.length >= 50) break;
		}
	}
	for (const criterion of required) {
		const { latest } = criterionObservations(run, criterion);
		if (latest?.result !== "pass" || !latest.receipt) continue;
		try {
			if (
				fingerprint(await readReceipt(directory, latest.receipt.id)) ===
				latest.receipt.digest
			)
				continue;
		} catch {
			/* An unreadable artifact cannot support this observation. */
		}
		blockers.push(`${criterion}: verification receipt missing or changed`);
	}
	return blockers;
}

// Only the local CLI launches project code. The MCP import accepts a private receipt UUID.
export async function executeRecipe(
	journal: string,
	runId: string,
	criterionId: string,
	baseline?: string,
) {
	z.uuid().parse(runId);
	identifier.parse(criterionId);
	const doc = JSON.parse(
		await readBoundedText(join(journal, `${runId}.json`), 2 * 1024 * 1024),
	);
	const run = runSchema.parse(doc.run);
	if (
		run.id !== runId ||
		fingerprint(run.criteria) !== run.revision.criteriaHash
	)
		throw new Error("Run mismatch");
	const binding = JSON.parse(
		await readBoundedText(join(journal, "contexts", `${runId}.json`), 8192),
	);
	const root = await realpath(z.string().parse(binding.directory));
	const { plan, steps, environment } = expectedTrials(run, criterionId);
	if (
		!!baseline !== (plan.control?.kind === "baseline") ||
		(baseline && !isAbsolute(baseline))
	)
		throw new Error(
			"Supply --baseline with an absolute checkout only for a baseline control",
		);
	const controlRoot = baseline ? await realpath(baseline) : root;
	const common = async (cwd: string) =>
		realpath(resolve(cwd, await git(cwd, "rev-parse", "--git-common-dir")));
	if (baseline) {
		if ((await common(root)) !== (await common(controlRoot)))
			throw new Error("Control must use the same repository");
		await git(
			root,
			"merge-base",
			"--is-ancestor",
			steps[0].head,
			run.revision.head,
		);
	}
	await freeze(root, run.revision.head);
	const recipe = await recipeFor(root, plan.recipe);
	const receiptId = randomUUID();
	const directory = await receiptDirectory(journal, run, true);
	const artifactsDirectory = resolve(directory, receiptId);
	await mkdir(artifactsDirectory, { mode: 0o700 });
	let published = false;
	try {
		const startedAt = new Date().toISOString();
		const trials: Trial[] = [];
		for (const [index, step] of steps.entries()) {
			const target = step.head === run.revision.head ? root : controlRoot;
			await freeze(target, step.head);
			const outputDirectory = join(
				artifactsDirectory,
				`${index + 1}-${step.scenario}`,
			);
			await mkdir(outputDirectory, { mode: 0o700 });
			const outcome = await observe(
				root,
				recipe,
				target,
				step.scenario,
				outputDirectory,
			);
			trials.push({ ...step, outcome });
			await freeze(target, step.head);
		}
		await freeze(root, run.revision.head);
		const hasArtifacts = await containsArtifacts(artifactsDirectory);
		// Re-reading immutable provider evidence converges on one receipt even across concurrent verifiers.
		const identity = {
			criterionId,
			driver: recipe.driver,
			driverHash: recipe.driverHash,
			recipe: plan.recipe,
			revision: run.revision,
			runId,
			trials,
		};
		const reusable =
			!hasArtifacts &&
			trials.every(
				(t) =>
					t.outcome.kind === "observed" &&
					t.outcome.ci &&
					t.outcome.artifact &&
					t.outcome.environment,
			);
		let preceding: Receipt | undefined;
		if (reusable) {
			const digest = fingerprint(trials.map((t) => trial.parse(t)));
			for (const entry of await readdir(directory)) {
				if (!entry.endsWith(".json")) continue;
				const other = await readReceipt(directory, entry.slice(0, -5));
				if (
					other.criterionId === criterionId &&
					fingerprint(other.trials) !== digest &&
					(!preceding ||
						other.finishedAt > preceding.finishedAt ||
						(other.finishedAt === preceding.finishedAt &&
							other.id > preceding.id))
				)
					preceding = other;
			}
		}
		const hash = fingerprint([identity, preceding?.id]);
		const id = reusable
			? [
					hash.slice(0, 8),
					hash.slice(8, 12),
					`8${hash.slice(13, 16)}`,
					`a${hash.slice(17, 20)}`,
					hash.slice(20, 32),
				].join("-")
			: receiptId;
		const receipt = receiptSchema.parse({
			criterionId,
			driver: recipe.driver,
			driverHash: recipe.driverHash,
			finishedAt: new Date().toISOString(),
			id,
			recipe: plan.recipe,
			revision: run.revision,
			runId,
			startedAt,
			trials,
			version: 1,
		});
		const path = join(directory, `${receipt.id}.json`);
		const temp = join(directory, `.${receiptId}.tmp`);
		if (!hasArtifacts)
			await rm(artifactsDirectory, { force: true, recursive: true });
		const content = JSON.stringify(receipt);
		if (Buffer.byteLength(content) > receiptLimit)
			throw new Error("Verification receipt exceeds the import limit");
		await writeFile(temp, content, { flag: "wx", mode: 0o600 });
		try {
			await link(temp, path);
			published = true;
		} catch (error) {
			if (!reusable || (error as NodeJS.ErrnoException).code !== "EEXIST")
				throw error;
			const prior = await readReceipt(directory, id);
			if (
				prior.id !== id ||
				prior.runId !== runId ||
				prior.criterionId !== criterionId ||
				prior.driver !== recipe.driver ||
				prior.driverHash !== recipe.driverHash ||
				prior.recipe !== plan.recipe ||
				!sameRevision(prior.revision, run.revision) ||
				fingerprint(prior.trials) !== fingerprint(receipt.trials)
			)
				throw new Error("Conflicting immutable provider receipt");
			published = true;
		} finally {
			await unlink(temp).catch((error) => {
				if (!published) throw error;
			});
		}
		return {
			...(hasArtifacts && { artifactsDirectory }),
			pass: passesInEnvironment(trials, environment),
			receiptId: receipt.id,
			trials,
		};
	} finally {
		if (!published)
			await rm(artifactsDirectory, { force: true, recursive: true });
	}
}

export async function verificationEvidence(
	journal: string,
	root: string,
	run: Run,
	id: string,
) {
	z.uuid().parse(id);
	const directory = await receiptDirectory(journal, run, false);
	const receipt: Receipt = await readReceipt(directory, id);
	if (
		receipt.id !== id ||
		receipt.runId !== run.id ||
		!sameRevision(run.revision, receipt.revision)
	)
		throw new Error("Stale or foreign verification receipt");
	const { steps, plan, environment } = expectedTrials(run, receipt.criterionId);
	const recipe = await recipeFor(root, plan.recipe);
	if (
		recipe.id !== receipt.recipe ||
		recipe.driver !== receipt.driver ||
		recipe.driverHash !== receipt.driverHash ||
		steps.length !== receipt.trials.length ||
		receipt.trials.some(
			(t, i) =>
				t.head !== steps[i].head ||
				t.expected !== steps[i].expected ||
				t.scenario !== steps[i].scenario,
		)
	)
		throw new Error("Verification receipt does not match the current plan");
	if (
		Date.parse(receipt.finishedAt) > Date.now() ||
		Date.parse(receipt.finishedAt) < Date.parse(receipt.startedAt)
	)
		throw new Error("Invalid verification timing");
	const pass = passesInEnvironment(receipt.trials, environment);
	const delivery = receipt.trials.at(-1)?.outcome;
	const summary = receipt.trials
		.map((t) => {
			const actual =
				t.outcome.kind === "observed"
					? t.outcome.actual
					: `driver error (${t.outcome.reason})`;
			const location =
				t.outcome.kind === "observed" && t.outcome.environment
					? ` in ${t.outcome.environment}`
					: "";
			return `${t.scenario}${location} @ ${t.head.slice(0, 8)}: expected ${t.expected.slice(0, 320)}, observed ${actual.slice(0, 320)}`;
		})
		.join("\n");
	return {
		criterionId: receipt.criterionId,
		id,
		receipt: { digest: fingerprint(receipt), id, recipe: recipe.id },
		result: pass ? ("pass" as const) : ("fail" as const),
		revision: run.revision,
		schemaVersion: 1 as const,
		...(delivery?.kind === "observed" && delivery.environment
			? { environment: delivery.environment }
			: {}),
		actor: "agent" as const,
		conditions: summary,
		observedAt: receipt.startedAt,
		source: observationSource(receipt, run),
	};
}
function driverURL(receipt: Receipt, run: Run) {
	return `https://github.com/${run.repo}/blob/${run.revision.head}/${receipt.driver}`;
}
function observationSource(receipt: Receipt, run: Run) {
	const outcome = receipt.trials.at(-1)?.outcome;
	return (
		(outcome?.kind === "observed" && outcome.artifact) ||
		driverURL(receipt, run)
	);
}
