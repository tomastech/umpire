import { createHash } from "node:crypto";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, posix } from "node:path";
import { parseArgs } from "node:util";
import { checkDecisions } from "./check-decisions.ts";
import { componentWorkflow } from "./component-workflow.ts";
import { installedNx, nativeChecks } from "./native-checks.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { projectRoot, SetupError } from "./project-config.ts";
import { projectProfile, readBoundedText } from "./project-profile.ts";
import { registeredRecipes } from "./verification.ts";
import { verificationTools } from "./verification-tools.ts";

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
			root,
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
			const driver = `scripts/${id}.mjs`;
			if (registered.some((r) => r.id === id || r.driver === driver)) continue;
			const candidate = {
				argv,
				cwd: source.endsWith("project.json") ? "." : cwd,
				driver,
				expected: "command passed",
				id,
				source,
			};
			proposals.push({
				...candidate,
				digest: hash([inputs, scripts, candidate]),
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

export async function verificationCommand(args: string[]) {
	const {
		values: { decide, root: directory, id, validate },
	} = parseArgs({
		args,
		options: {
			decide: { type: "string" },
			id: { type: "string" },
			root: { type: "string" },
			validate: { type: "string" },
		},
	});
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
		const path = join(scratch, "driver.mjs");
		await writeFile(path, driverSource, { flag: "wx", mode: 0o600 });
		const { actual } = JSON.parse(
			await runProcess("node", [path, "delivery"], {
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
