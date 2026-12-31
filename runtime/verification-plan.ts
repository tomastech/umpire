import { createHash } from "node:crypto";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, posix } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { checkDecisions, checkPlan } from "./check-decisions.ts";
import { componentWorkflow } from "./component-workflow.ts";
import { featurePlan } from "./fast-path.ts";
import { installedNx, nativeChecks } from "./native-checks.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { projectRoot, SetupError } from "./project-config.ts";
import { projectProfile, readBoundedText } from "./project-profile.ts";
import { humanCreator } from "./tracking-identity.ts";
import { itemId, TrackingStore, trackingSource } from "./tracking-store.ts";
import { recipeInterpreter, registeredRecipes } from "./verification.ts";
import { verificationTools } from "./verification-tools.ts";
import { parseWorkflow, standaloneCheck } from "./verification-workflows.ts";

const managers = new Map([
	["package-lock.json", "npm"],
	["bun.lock", "bun"],
	["yarn.lock", "yarn"],
	["pnpm-lock.yaml", "pnpm"],
]);
type Inventory = Awaited<ReturnType<typeof componentWorkflow>>;
type Proposal = {
	id: string;
	driver: string;
	source: string;
	cwd: string;
	argv: string[];
	expected: string;
	fingerprint: string;
	digest: string;
};
function hash(value: unknown) {
	return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

async function manager(root: string, folder: string, files: string[]) {
	let dir = folder;
	for (;;) {
		const options = new Set<string>();
		const file = posix.join(dir, "package.json");
		if (files.includes(file)) {
			const value = JSON.parse(
				await readBoundedText(join(root, file), 256 * 1024),
			).packageManager;
			if (value !== undefined) {
				const match = /^(npm|pnpm|yarn|bun)@\d/.exec(value);
				if (!match) return;
				options.add(match[1]);
			}
		}
		for (const [lock, tool] of managers)
			if (files.includes(posix.join(dir, lock))) options.add(tool);
		if (options.size > 1) return;
		if (options.size === 1) return [...options][0];
		if (dir === ".") return "npm";
		dir = posix.dirname(dir);
	}
}

export async function verificationPlan(
	directory: string,
	inventory: Inventory,
	profile: string,
) {
	const root = await projectRoot(directory);
	const proposals: Proposal[] = [];
	const runners = new Set<string>();
	let registered: ReturnType<typeof registeredRecipes> = [];
	const workflows = inventory.sources.ci;
	for (const file of workflows) {
		if (!file.startsWith(".github/workflows/")) continue;
		try {
			const parsed = parseWorkflow(
				await readBoundedText(join(root, file), 256 * 1024),
			);
			if (!parsed.success) continue;
			for (const job of Object.values(parsed.data.jobs))
				for (const step of job.steps ?? []) {
					const command = step.run?.trim();
					if (command && standaloneCheck.test(command)) {
						const [name] = command.split(" ");
						runners.add(name === "npx" ? "node" : name);
					}
				}
		} catch {
			// An unreadable hosted step cannot establish a local prerequisite.
		}
	}
	const result = {
		hostedCI: "unobserved",
		incomplete: inventory.incomplete,
		localChecks: "unobserved",
		proposals,
		registered,
		workflows,
	};
	try {
		registered = registeredRecipes(profile);
		result.registered = registered;
		const native = await nativeChecks(directory);
		result.incomplete ||= native.incomplete || native.checks.length > 32;
		const inputs = [
			await runProcess("git", ["rev-parse", "--verify", "HEAD"], {
				cwd: root,
				localGitOnly: true,
			}).catch(() => null),
			await Promise.all(
				inventory.sources.configuration
					.filter((f) => managers.has(posix.basename(f)))
					.sort()
					.map(async (f) =>
						hash(await readBoundedText(join(root, f), 4 * 1024 * 1024)),
					),
			),
			native.fingerprint,
			inventory.sources.configuration.slice().sort(),
			profile,
		];
		for (const check of native.checks.slice(0, 32)) {
			if (check.runner) runners.add(check.runner);
			const cwd = posix.dirname(check.source);
			if (
				cwd.includes("\\") ||
				posix.isAbsolute(cwd) ||
				cwd.split("/").includes("..")
			) {
				result.incomplete = true;
				continue;
			}
			const source = check.source;
			let argv: string[];
			if (source.endsWith("Makefile"))
				argv = ["make", "-f", "Makefile", check.target.slice(5)];
			else if (source.endsWith("project.json"))
				argv = [
					"node",
					(await installedNx(root)).relativeBin,
					"run",
					check.target,
				];
			else {
				const tool = await manager(root, cwd, inventory.sources.configuration);
				if (!tool) {
					result.incomplete = true;
					continue;
				}
				argv = [tool, "run", check.target];
			}
			const scripts: string[] = [];
			if (source.endsWith("package.json")) {
				const manifest = JSON.parse(
					await readBoundedText(join(root, source), 256 * 1024),
				);
				for (const prefix of ["pre", "", "post"]) {
					const script = manifest.scripts?.[prefix + check.target];
					if (typeof script !== "string") continue;
					for (const match of script.matchAll(
						/(?:^|[;&|]\s*)\s*(node|bun|python3)(?=\s|$)/g,
					))
						runners.add(match[1]);
					const file =
						/^(?:node|bun|python3)\s+(?:\.\/)?([\w./-]+\.(?:[cm]?[jt]s|py))(?=\s|$)/.exec(
							script,
						)?.[1];
					if (!file || file.startsWith("/") || file.split("/").includes(".."))
						continue;
					const path = join(root, cwd, file);
					if ((await realpath(path)) !== path) throw new Error();
					scripts.push(hash(await readBoundedText(path, 512 * 1024)));
				}
			}
			const slug = check.target.replaceAll(/[^\w.-]+/g, "-").slice(0, 64);
			const id = `native-${slug}-${hash([source, check.target]).slice(0, 8)}`;
			const stem = `scripts/${id}`;
			const driver = `${stem}.${argv[0] === "bun" || argv[0] === "make" ? "ts" : "mjs"}`;
			if (
				registered.some(
					(r) =>
						r.id === id || r.driver === driver || r.driver === `${stem}.mjs`,
				)
			)
				continue;
			const candidate = {
				argv,
				cwd: source.endsWith("project.json") ? "." : cwd,
				driver,
				expected: "command passed",
				id,
				source,
			};
			const fingerprint = hash([inputs, scripts, candidate]);
			proposals.push({
				...candidate,
				digest: hash([root, fingerprint]),
				fingerprint,
			});
		}
	} catch {
		result.incomplete = true;
	}
	return {
		...result,
		tools: await verificationTools(
			root,
			{ proposals, registered, runners },
			join(root, inventory.component),
		),
	};
}

function sourceFor(proposal: Proposal) {
	return [
		'import { spawnSync } from "node:child_process";',
		'if (process.argv[2] !== "delivery") throw new Error("Unsupported scenario");',
		`const [command, ...args] = ${JSON.stringify(proposal.argv)};`,
		`const result = spawnSync(command, args, {cwd: ${JSON.stringify(proposal.cwd)}, stdio: "ignore", timeout: 150000});`,
		'if (result.error || result.signal || result.status === null) throw new Error("Command unavailable");',
		"if (result.status !== 0) process.exit(1);",
		'console.log(JSON.stringify({actual: "command passed"}));',
		"",
	].join("\n");
}

async function taskPlan(
	directory: string,
	id: string,
	path?: string,
	expected?: string,
) {
	const { primary, git } = await trackingSource(directory);
	const actor = await humanCreator(directory, git);
	const store = path
		? await TrackingStore.openExisting(primary)
		: await TrackingStore.openReadOnly(primary);
	if (!store) throw new SetupError("No tracker for this project.");
	try {
		const { changed, generation, revision, value } = store.verificationPlan(
			id,
			actor,
		);
		const prior = value === null ? null : checkPlan.parse(value);
		if (!path)
			return {
				advisory: true,
				changed,
				generation,
				plan: prior,
				revision,
				task: id,
			};
		if (!isAbsolute(path) || expected !== String(generation))
			throw new SetupError(
				"Read the current task plan and supply --generation and an absolute plan path.",
			);
		const next = checkPlan.parse(
			JSON.parse(await readBoundedText(path, 512 * 1024)),
		);
		const runs = new Map(prior?.runs.map((r) => [r.id, r]));
		for (const attempt of next.runs) {
			const old = runs.get(attempt.id);
			if (
				attempt.driver === "local-command" &&
				!isDeepStrictEqual(old, attempt) &&
				(!old || attempt.status !== "cancelled")
			)
				throw new SetupError(
					"Only verify-local can record local command results.",
				);
			if (old && !isDeepStrictEqual(old, attempt)) {
				const { status, finishedAt, defects, evidence } = attempt;
				if (
					old.finishedAt !== undefined ||
					(old.status === "cancelling" && status === "running") ||
					!isDeepStrictEqual(
						{ ...old, defects, evidence, finishedAt, status },
						{ ...attempt, evidence, finishedAt },
					)
				)
					throw new SetupError(
						"Cannot replace a previous verification attempt.",
					);
			}
			runs.set(attempt.id, attempt);
		}
		const plan = checkPlan.parse({
			...prior,
			...next,
			achievedAt: next.achievedAt,
			required: next.required.map((check) => {
				const since = changed
					? Date.now()
					: prior?.required.find((c) => c.id === check.id)?.freshAfter;
				return since
					? { ...check, freshAfter: Math.max(since, check.freshAfter ?? 0) }
					: check;
			}),
			runs: [...runs.values()],
		});
		const decision = checkDecisions(plan);
		const saved = store.saveVerificationPlan(
			id,
			actor,
			generation,
			revision,
			plan,
		);
		return { ...decision, changed, generation: saved, revision, task: id };
	} finally {
		store.close();
	}
}

export async function verificationCommand(args: string[]) {
	const {
		values: { base, decide, root: directory, id, validate, task, generation },
	} = parseArgs({
		args,
		options: {
			base: { type: "string" },
			decide: { type: "string" },
			generation: { type: "string" },
			id: { type: "string" },
			root: { type: "string" },
			task: { type: "string" },
			validate: { type: "string" },
		},
	});
	if (base !== undefined) {
		if (
			!directory ||
			!isAbsolute(directory) ||
			!decide ||
			!isAbsolute(decide) ||
			[id, validate, task, generation].some((v) => v !== undefined)
		)
			throw new SetupError(
				"Use verification-plan --root ABS --base SHA --decide ABS.",
			);
		return featurePlan(
			directory,
			base,
			JSON.parse(await readBoundedText(decide, 512 * 1024)),
		);
	}
	if (task !== undefined || generation !== undefined) {
		if (
			!directory ||
			!isAbsolute(directory) ||
			id !== undefined ||
			validate !== undefined ||
			!task ||
			(generation !== undefined && !decide)
		)
			throw new SetupError(
				"Use verification-plan --root ABS --task ID [--decide ABS --generation N].",
			);
		return taskPlan(directory, itemId.parse(task), decide, generation);
	}
	if (decide !== undefined) {
		if (
			!isAbsolute(decide) ||
			directory !== undefined ||
			id !== undefined ||
			validate !== undefined
		)
			throw new SetupError(
				"Use verification-plan --decide ABS with a private check plan.",
			);
		return checkDecisions(
			JSON.parse(await readBoundedText(decide, 512 * 1024)),
		);
	}
	if (!directory || !isAbsolute(directory) || (validate !== undefined && !id))
		throw new SetupError(
			"Use verification-plan --root ABS [--id ID [--validate DIGEST]].",
		);
	const root = await projectRoot(directory);
	const plan = await verificationPlan(
		directory,
		await componentWorkflow(root, directory),
		(await projectProfile(root)).content,
	);
	if (!id) return plan;
	const proposal = plan.proposals.find((p) => p.id === id);
	if (!proposal)
		throw new SetupError(
			"Select an available proposal from verification-plan.",
		);
	const driverSource = sourceFor(proposal);
	const preview = {
		driverSource,
		proposal,
		registration: { driver: proposal.driver, id },
	};
	if (validate === undefined) return preview;
	if (validate !== proposal.digest || plan.incomplete)
		throw new SetupError(
			"Refresh the incomplete or changed proposal before validation.",
		);
	const scratch = await mkdtemp(join(tmpdir(), "umpire-proposal-"));
	try {
		const path = join(scratch, posix.basename(proposal.driver));
		await writeFile(path, driverSource, { flag: "wx", mode: 0o600 });
		const { actual } = JSON.parse(
			await runProcess(recipeInterpreter(proposal.driver), [path, "delivery"], {
				cwd: root,
				maxBytes: 4096,
				timeoutMs: 165000,
			}),
		);
		return {
			...preview,
			actual,
			hostedCI: "unobserved",
			pass: actual === proposal.expected,
		};
	} catch (error) {
		if (error instanceof ProcessFailure && error.reason === "exit")
			return {
				...preview,
				error: "The check or its runner failed.",
				hostedCI: "unobserved",
				pass: false,
			};
		throw new SetupError(
			"The proposed command could not complete. Check the local runner and project dependencies.",
		);
	} finally {
		await rm(scratch, { force: true, recursive: true });
	}
}
