import { createHash, randomUUID } from "node:crypto";
import { realpath, stat } from "node:fs/promises";
import { isAbsolute, join, posix } from "node:path";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { z } from "zod";
import { checkDecisions, checkPlan } from "./check-decisions.ts";
import {
	captureFormalInputs,
	observedFormalTool,
	recordFormalCheck,
} from "./formal-results.ts";
import { ProcessFailure, processEnvironment, runProcess } from "./process.ts";
import { projectRoot, SetupError } from "./project-config.ts";
import { readBoundedBytes, readBoundedText } from "./project-profile.ts";
import { humanCreator } from "./tracking-identity.ts";
import { itemId, TrackingStore, trackingSource } from "./tracking-store.ts";
import { verificationCommand } from "./verification-plan.ts";

declare const Bun: {
	which(name: string, options: { cwd: string }): string | null;
};

const digest = (value: unknown) =>
	createHash("sha256").update(JSON.stringify(value)).digest("hex");
const defaults = z
	.object({
		run: z.object({ "working-directory": z.string().optional() }).optional(),
	})
	.optional();
const workflow = z.object({
	defaults,
	env: z.unknown().optional(),
	jobs: z.record(
		z.string(),
		z.object({
			defaults,
			env: z.unknown().optional(),
			"runs-on": z.unknown(),
			steps: z
				.array(
					z.object({
						env: z.unknown().optional(),
						if: z.unknown().optional(),
						run: z.string().optional(),
						"working-directory": z.string().optional(),
					}),
				)
				.max(256)
				.optional(),
			strategy: z.unknown().optional(),
		}),
	),
});

function matches(argv: string[], command: string) {
	const [manager, action, target] = argv;
	return [
		argv.join(" "),
		...(["npm", "yarn", "pnpm"].includes(manager) &&
		action === "run" &&
		target === "test"
			? [`${manager} test`]
			: []),
	].includes(command);
}

async function untrackedInputs(root: string) {
	const output = await runProcess(
		"git",
		["ls-files", "--others", "--exclude-standard", "-z"],
		{
			cwd: root,
			localGitOnly: true,
			maxBytes: 256 * 1024,
			preserveWhitespace: true,
			timeoutMs: 10000,
		},
	);
	const paths = output.split("\0").filter(Boolean);
	if (!paths.length || paths.length > 1024) throw new Error();
	let remaining = 16 * 1024 * 1024;
	const hash = createHash("sha256");
	for (const name of paths) {
		const path = join(root, name);
		if (name.includes("\uFFFD") || (await realpath(path)) !== path)
			throw new Error();
		const info = await stat(path);
		if (!info.isFile() || info.size > remaining) throw new Error();
		remaining -= info.size;
		hash.update(JSON.stringify([name, info.mode, info.size]));
		hash.update(await readBoundedBytes(path, info.size));
	}
	return hash.digest("hex");
}

async function definitions(
	directory: string,
	ids: string[],
	dependencies?: string,
) {
	const root = await projectRoot(directory);
	const plan = await verificationCommand(["--root", directory]);
	if (!("proposals" in plan) || plan.incomplete)
		throw new SetupError(
			"Resolve incomplete project discovery before running checks.",
		);
	const jobs = new Map<string, string[]>();
	const commands = [...plan.proposals];
	const definitions: string[] = [];
	const outstanding = new Set<string>();
	for (const file of plan.workflows) {
		if (!file.startsWith(".github/workflows/")) {
			outstanding.add(file);
			continue;
		}
		const source = await readBoundedText(join(root, file), 256 * 1024);
		definitions.push(digest(source));
		const parsed = workflow.safeParse(
			parse(source, { maxAliasCount: 0, uniqueKeys: true }),
		);
		if (!parsed.success) {
			outstanding.add(file);
			continue;
		}
		for (const [name, job] of Object.entries(parsed.data.jobs)) {
			const label = `${file}#${name}`;
			if (!job.steps) outstanding.add(label);
			for (const [n, step] of (job.steps ?? []).entries()) {
				if (!step.run) continue;
				const cwd = posix
					.normalize(
						step["working-directory"] ??
							job.defaults?.run?.["working-directory"] ??
							parsed.data.defaults?.run?.["working-directory"] ??
							".",
					)
					.replace(/\/$/, "");
				const ref = `${label}:${String(n + 1)}`;
				const command = step.run.trim();
				let match = commands.find(
					(p) => p.cwd === cwd && matches(p.argv, step.run?.trim() ?? ""),
				);
				if (
					!match &&
					!isAbsolute(cwd) &&
					!cwd.includes("\\") &&
					!cwd.split("/").includes("..") &&
					/^(?:(?:python3? -m )?pytest|python3? -m unittest(?: discover)?|cargo test(?: --locked)?|go test \.\/\.\.\.|swift test|dotnet test|bun x --no-install playwright test|npx --no-install playwright test|node --test|bun test)$/.test(
						command,
					)
				) {
					const key = digest([cwd, command]);
					match = {
						argv: command.split(" "),
						cwd,
						digest: key,
						driver: "workflow",
						expected: "command passed",
						fingerprint: key,
						id: `workflow-${key.slice(0, 16)}`,
						source: file,
					};
					commands.push(match);
				}
				if (!match) {
					outstanding.add(ref);
					continue;
				}
				const previous = jobs.get(match.id) ?? [];
				previous.push(ref);
				jobs.set(match.id, previous);
				if (
					parsed.data.env ||
					job.strategy ||
					job.env ||
					step.env ||
					step.if ||
					job["runs-on"] !==
						(
							{
								darwin: "macos-latest",
								linux: "ubuntu-latest",
								win32: "windows-latest",
							} as Record<string, string>
						)[process.platform]
				)
					outstanding.add(ref);
			}
		}
	}
	const selected = commands.filter((p) =>
		ids.length ? ids.includes(p.id) : !jobs.size || jobs.has(p.id),
	);
	const order = [...jobs.keys()];
	selected.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
	if (selected.length > 64)
		throw new SetupError("Select up to 64 applicable local checks.");
	if (ids.some((id) => !selected.some((p) => p.id === id)))
		throw new SetupError("Review the current local check identifiers.");
	const git = (args: string[]) =>
		runProcess("git", args, {
			cwd: root,
			localGitOnly: true,
			timeoutMs: 10000,
		});
	const head = await git(["rev-parse", "--verify", "HEAD"]).catch(() => null);
	const observed = head
		? await git([
				"status",
				"--porcelain",
				"--untracked-files=normal",
				"--ignored=matching",
			])
		: "";
	const status = observed
		.split("\n")
		.filter((line) => !line.startsWith("!! "))
		.join("\n");
	const dirty = !head || !!status;
	const ignored = observed !== status;
	const files =
		dirty && head
			? await git([
					"diff",
					"--no-ext-diff",
					"--no-textconv",
					"--binary",
					"HEAD",
				])
					.then(digest)
					.catch(() => null)
			: null;
	const untracked = /^\?\? /m.test(status)
		? await untrackedInputs(root).catch(() => {
				if (dependencies) return null;
				throw new SetupError(
					"Cannot fingerprint untracked files. Supply reviewed --inputs or resolve the files first.",
				);
			})
		: null;
	const environment = [
		process.platform,
		process.arch,
		process.version,
		process.versions.bun,
	];
	const env = digest(
		Object.entries(processEnvironment()).sort(([a], [b]) => a.localeCompare(b)),
	);
	const runners = await Promise.all(
		[...new Set(["node", ...selected.map((p) => p.argv[0])])].map(
			async (name) => {
				const file = Bun.which(name, { cwd: root });
				if (!file) return [name, null];
				const info = await stat(file);
				return [name, await realpath(file), info.size, info.mtimeMs];
			},
		),
	);
	const checks = await Promise.all(
		selected.map(async (p) => {
			const target = p.argv.at(-1) ?? p.id;
			const sources = /^verify:(?:lean|tla|tlc|operations)$/.test(target)
				? await captureFormalInputs(root, target)
				: undefined;
			const key = digest([
				p.fingerprint,
				head,
				status,
				files,
				...(untracked ? [untracked] : []),
				environment,
				env,
				runners,
				sources,
				definitions,
				dependencies,
			]);
			return {
				...p,
				inputs: !dirty && (!ignored || dependencies) ? key : null,
				key,
				target,
				workflowSteps: jobs.get(p.id) ?? [],
			};
		}),
	);
	return {
		checks,
		digest: digest([root, head, checks, definitions]),
		dirty,
		environment,
		head,
		hostedCI: "unobserved",
		hostedOnly: [...outstanding].slice(0, 64),
		ignored,
		registered: plan.registered,
		root,
		tools: plan.tools,
	};
}
export async function verifyLocal(args: string[]) {
	const { values } = parseArgs({
		args,
		options: {
			id: { multiple: true, type: "string" },
			inputs: { type: "string" },
			root: { type: "string" },
			run: { type: "string" },
			task: { type: "string" },
		},
	});
	if (!values.root)
		throw new SetupError("Select --root ABS for local verification.");
	const ids = values.id ?? [];
	const dependencies = z
		.string()
		.regex(/^[a-f0-9]{64}$/)
		.optional()
		.parse(values.inputs);
	const preview = await definitions(values.root, ids, dependencies);
	if (values.run === undefined) return preview;
	const task = itemId.parse(values.task);
	if (values.run !== preview.digest || !preview.checks.length)
		throw new SetupError(
			"Review the current local definitions before execution.",
		);
	const { root, head } = preview;
	const { primary, git } = await trackingSource(root);
	const actor = await humanCreator(root, git);
	const store = await TrackingStore.openExisting(primary);
	if (!store) throw new SetupError("No tracker for this project.");
	const results = [];
	try {
		const saved = store.verificationPlan(task, actor);
		const prior = saved.value === null ? null : checkPlan.parse(saved.value);
		const revision = head ?? "0".repeat(40);
		const started = Date.now();
		const retained = (prior?.required ?? []).map((p) =>
			saved.changed
				? { ...p, freshAfter: Math.max(started, p.freshAfter ?? 0) }
				: p,
		);
		const required = preview.checks.map((c) => {
			const previous = retained.find((p) => p.id === c.id);
			const fixture = `project-${c.key}`;
			return {
				artifact: "working-tree",
				assertions: [c.id],
				controls: [],
				driver: "local-command",
				environment: `local-${process.platform}-${process.arch}`,
				exact: true,
				fixture,
				freshAfter: previous?.freshAfter,
				id: c.id,
				inputs: c.inputs,
				resources: ["project-local"],
				retry: previous?.fixture === fixture ? previous.retry : undefined,
				revision,
			};
		});
		const plan = checkPlan.parse({
			outcome: "Verify the selected task locally",
			runs: [],
			startedAt: started,
			stopWhen: "All local checks have reported",
			...prior,
			achievedAt: undefined,
			required: [
				...retained.filter((r) => !required.some((c) => c.id === r.id)),
				...required,
			],
		});
		let generation = saved.generation;
		const persist = () => {
			generation = store.saveVerificationPlan(
				task,
				actor,
				generation,
				saved.revision,
				checkPlan.parse(plan),
			);
		};
		for (const [index, c] of preview.checks.entries()) {
			const check = required[index];
			const decision = checkDecisions({ ...plan, required: [check] })
				.decisions[0];
			if (decision.action !== "run") {
				results.push({ id: c.id, ...decision });
				if (decision.action !== "reuse") break;
				continue;
			}
			const current = await definitions(values.root, ids, dependencies);
			if (current.digest !== preview.digest)
				throw new SetupError(
					"Local inputs changed. Review the current check plan.",
				);
			const cwd = join(root, c.cwd);
			if ((await realpath(cwd)) !== cwd)
				throw new SetupError("Local check directory changed.");
			const formal = /^verify:(?:lean|tla|tlc|operations)$/.test(c.target);
			const inputs = formal
				? await captureFormalInputs(root, c.target)
				: undefined;
			const run = {
				...check,
				defects: [],
				id: randomUUID(),
				reason: decision.reason ?? "Local check required.",
				startedAt: Date.now(),
				status: "running" as const,
			};
			plan.runs.push(run);
			persist();
			let stdout = "";
			let status: "pass" | "fail" | "infrastructure" = "pass";
			let reason = "Command exited successfully.";
			try {
				stdout = await runProcess(c.argv[0], c.argv.slice(1), {
					cwd,
					maxBytes: 16 * 1024 * 1024,
					timeoutMs: 1800000,
				});
			} catch (error) {
				status =
					error instanceof ProcessFailure && error.reason === "exit"
						? "fail"
						: "infrastructure";
				reason =
					status === "fail"
						? "The project command returned a nonzero exit code."
						: "The runner could not complete the command.";
			}
			if (
				status === "pass" &&
				(await definitions(values.root, ids, dependencies).catch(() => null))
					?.digest !== preview.digest
			) {
				status = "infrastructure";
				reason = "Inputs changed during verification.";
			}
			const result = {
				...run,
				evidence: reason,
				finishedAt: Date.now(),
				status,
			};
			plan.runs[plan.runs.length - 1] = result;
			persist();
			if (formal)
				await recordFormalCheck({
					command: c.argv.join(" "),
					head: preview.dirty ? null : head,
					inputs,
					observedTool: observedFormalTool(c.target, stdout),
					reason: status === "pass" ? undefined : reason,
					root,
					status: status === "infrastructure" ? "blocked" : status,
					target: c.target,
					task,
				});
			results.push({ action: "run", id: c.id, reason, run: run.id, status });
			if (status !== "pass") break;
		}
		return {
			...preview,
			generation,
			pass:
				results.length === required.length &&
				results.every(
					(r) => r.action === "reuse" || ("status" in r && r.status === "pass"),
				),
			results,
		};
	} finally {
		store.close();
	}
}
