import { homedir } from "node:os";
import { delimiter, isAbsolute, join, normalize } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import project from "../package.json" with { type: "json" };
import {
	detected,
	isPortable,
	portableHosts,
	portablePlan,
} from "./portable-hosts.ts";
import { runProcess } from "./process.ts";
import { projectRoot, readConfig, SetupError } from "./project-config.ts";
import { runProjectSetup } from "./project-setup.ts";
import { startSetup } from "./setup-http.ts";

declare const Bun: {
	which(name: string, options: { cwd: string; PATH: string }): string | null;
};

const hosts = {
	"claude-code": "Claude Code CLI",
	"claude-desktop": "Claude Desktop",
	codex: "Codex CLI",
	"codex-desktop": "ChatGPT Codex Desktop",
	...portableHosts,
};
type Host = keyof typeof hosts;
const names = Object.keys(hosts) as Host[];
const catalog = "umpire-private";
const plugin = `umpire@${catalog}`;
const cwd = homedir();
const PATH = (process.env.PATH ?? "")
	.split(delimiter)
	.filter(
		(dir) =>
			isAbsolute(dir) &&
			!/(^|[\\/])node_modules[\\/]\.bin[\\/]?$/i.test(normalize(dir)),
	)
	.join(delimiter);
export const hostUsage = `umpire setup
umpire onboard [--apply]
umpire doctor --host NAME
umpire setup --host ${names.join("|")}|all [--apply]
umpire setup --root DIR`;

async function install(
	host: "codex" | "claude",
	executable: string,
	path: string,
) {
	const codex = host === "codex";
	const run = (...args: string[]) =>
		runProcess(executable, ["plugin", ...args, "--json"], {
			cwd,
			env: { PATH },
		});
	const list = async (marketplace: boolean) => {
		const data = JSON.parse(
			await run(...(marketplace ? ["marketplace", "list"] : ["list"])),
		);
		const key = marketplace ? "name" : codex ? "pluginId" : "id";
		return z
			.array(
				z.looseObject({}).refine((entry) => typeof entry[key] === "string"),
			)
			.parse(codex ? data[marketplace ? "marketplaces" : "installed"] : data);
	};
	const installed = async () => {
		const matches = (await list(false)).filter((entry) =>
			String(codex ? entry.pluginId : entry.id).startsWith("umpire@"),
		);
		if (!matches.length) return false;
		const [entry] = matches;
		if (
			matches.length !== 1 ||
			(codex ? entry.pluginId : entry.id) !== plugin ||
			entry.enabled !== true ||
			entry.version !== project.version ||
			(codex ? entry.installed !== true : entry.scope !== "user")
		)
			throw new SetupError(
				`Check ${host} plugin list. An existing, disabled or different Umpire installation needs review.`,
			);
		return true;
	};
	const checkSource = async () => {
		const matches = (await list(true)).filter(
			(entry) => entry.name === catalog,
		);
		if (!matches.length) return false;
		const [entry] = matches;
		if (
			matches.length !== 1 ||
			(codex ? entry.root : entry.installLocation) !== path
		)
			throw new SetupError(
				`Check ${host} plugin marketplace list. ${catalog} already points elsewhere.`,
			);
		return true;
	};
	const registered = await checkSource();
	if (await installed()) {
		if (!registered)
			throw new SetupError(
				`Restore the missing ${catalog} marketplace in ${host}.`,
			);
		return "Already enabled";
	}
	if (!registered) {
		await run("marketplace", "add", path);
		if (!(await checkSource()))
			throw new SetupError(
				`Verify the new marketplace in ${host} before retrying.`,
			);
	}
	await run(
		...(codex ? ["add", plugin] : ["install", plugin, "--scope", "user"]),
	);
	if (!(await installed()))
		throw new SetupError(`Check ${host} plugin list for ${plugin}.`);
	return "Enabled";
}

function plan(selected: Host[]) {
	const tools: ("codex" | "claude")[] = [];
	if (selected.includes("codex") || selected.includes("codex-desktop"))
		tools.push("codex");
	if (selected.includes("claude-code")) tools.push("claude");
	return tools.map((host) => ({
		executable: Bun.which(host, { cwd, PATH }),
		host,
	}));
}

const color =
	process.stdout.isTTY &&
	process.env.NO_COLOR === undefined &&
	process.env.TERM !== "dumb";
function badge(label: string, tone: "yellow" | "cobalt" | "green" | "pink") {
	const palette = {
		cobalt: "254;246;235;48;2;1;75;176",
		green: "254;246;235;48;2;0;108;76",
		pink: "17;15;12;48;2;252;161;189",
		yellow: "17;15;12;48;2;255;202;7",
	};
	return color
		? `\x1b[1;38;2;${palette[tone]}m ${label} \x1b[0m`
		: `[${label}]`;
}
function preview(selected: Host[], tools: ReturnType<typeof plan>) {
	for (const key of selected) console.log(`  +   ${hosts[key]}`);
	if (tools.length)
		console.log(
			`\nInstall ${plugin} with Bun\n  Scope   Current user\n  Files   ~/.umpire/marketplaces\n  Keep    Existing plugins and hooks`,
		);
	for (const { host, executable } of tools)
		console.log(
			executable
				? `  ${host}   ${JSON.stringify(executable)}`
				: `  Missing   Install the ${host} CLI and retry.`,
		);
	if (selected.includes("codex-desktop"))
		console.log(
			"Codex shares one plugin across CLI and Desktop on the same profile.",
		);
	if (selected.includes("claude-desktop"))
		console.log("Claude Desktop requires a separate install in your account.");
}

async function apply(selected: Host[], tools: ReturnType<typeof plan>) {
	let marketplace: Promise<string> | undefined;
	for (const { host, executable } of tools) {
		if (!executable) {
			process.exitCode = 1;
			continue;
		}
		try {
			const helper = fileURLToPath(
				new URL(
					"../skills/umpire/scripts/private-marketplace.mjs",
					import.meta.url,
				),
			);
			marketplace ??= runProcess(process.execPath, ["--no-env-file", helper], {
				cwd,
			}).catch(() => {
				throw new SetupError(
					"Could not verify the bundled plugin. Reinstall @tomastech/umpire with optional dependencies.",
				);
			});
			const status = await install(host, executable, await marketplace);
			console.log(badge(status, "green"), host, project.version);
			console.log(
				host === "codex"
					? selected.includes("codex-desktop")
						? "Restart Codex Desktop and check Plugins. Run $umpire setup in a new chat."
						: "Open a new Codex chat and run $umpire setup."
					: "Open Claude Code and run /reload-plugins, then /umpire:umpire setup.",
			);
		} catch (error) {
			process.exitCode = 1;
			console.log(
				badge("Check", "pink"),
				host,
				error instanceof SetupError
					? error.message
					: `Could not verify installation. Check ${host} plugin list and ${host} plugin marketplace list before retrying.`,
			);
		}
	}
	if (selected.includes("claude-desktop"))
		console.log(
			badge("Next", "pink"),
			"In Claude Desktop, open Plugins > Add > Add marketplace > Add from a repository.\nEnter tomastech/umpire, select Sync, then install Umpire.\nUse local Cowork with Bun for MCP tools. Chat loads skills only.",
		);
}

function detectedHost(host: Host) {
	if (
		host === "generic" ||
		host === "claude-desktop" ||
		host === "codex-desktop"
	)
		return false;
	if (isPortable(host) && detected(host)) return true;
	const name =
		host === "vscode" ? "code" : host === "claude-code" ? "claude" : host;
	return !!Bun.which(name, { cwd, PATH });
}

export async function hostSetup(args: string[], mode = "setup") {
	if (mode === "onboard" && args[0] !== "--help") {
		if (args.length && (args.length !== 1 || args[0] !== "--apply"))
			throw new SetupError(hostUsage);
		const found = names.filter(detectedHost);
		if (!found.length) {
			console.log(
				"No supported host detected. Use umpire setup --host generic or select a host explicitly.",
			);
			return;
		}
		args = [...found.flatMap((name) => ["--host", name]), ...args];
	}
	if (args.length) {
		if (args.length === 1 && args[0] === "--help") {
			console.log(
				`${hostUsage}\n\nRun setup in a terminal to choose hosts and configure this project.\nRepeat --host to preview multiple hosts. Add --apply to install.\nUse --root DIR for a scripted project preview or setup-ui --root DIR for guided setup.`,
			);
			return;
		}
		const { values } = parseArgs({
			args,
			options: {
				apply: { type: "boolean" },
				host: { multiple: true, type: "string" },
			},
		});
		const choices = values.host ?? [];
		if (
			(mode === "doctor" &&
				(values.apply || choices.some((value) => !isPortable(value)))) ||
			!choices.length ||
			choices.some((value) => value !== "all" && !Object.hasOwn(hosts, value))
		)
			throw new SetupError(hostUsage);
		const selected = names.filter(
			(name) => choices.includes(name) || choices.includes("all"),
		);
		const tools = plan(selected);
		preview(selected, tools);
		const portable = selected.filter(isPortable);
		const installPortable = portable.length
			? await portablePlan(portable, mode === "doctor")
			: undefined;
		if (mode === "doctor") {
			console.log(
				"Portable files match. Confirm the connection in the host with umpire_runtime_identity.",
			);
			return;
		}
		if (values.apply) {
			await installPortable?.();
			await apply(selected, tools);
		} else console.log("Preview only. Add --apply to continue.");
		return;
	}
	if (!process.stdin.isTTY || !process.stdout.isTTY)
		throw new SetupError(
			`Run setup in an interactive terminal or choose a command.\n${hostUsage}`,
		);
	const root = await projectRoot(process.cwd());
	const saved = await readConfig(join(root, ".umpire"));
	const reader = createInterface({
		input: process.stdin,
		output: process.stdout,
		terminal: false,
	});
	const ask = async (prompt: string, valid: RegExp) => {
		for (;;) {
			const answer = (await reader.question(`${prompt}  › `))
				.trim()
				.toLowerCase();
			if (answer === "q") return "";
			if (valid.test(answer)) return answer;
			console.log("Choose a listed option or press q to cancel.");
		}
	};
	try {
		console.log(
			`\n${badge("UMPIRE", "yellow")}  Setup   v${project.version}\n${"━".repeat(Math.min(52, process.stdout.columns || 52))}`,
		);
		console.log(badge("1 / 3", "cobalt"), "Choose hosts\n");
		for (const [i, name] of names.entries())
			console.log(`  ${i + 1}   ${hosts[name]}`);
		console.log("  a   All hosts\n  p   Project only\n");
		const item = names.map((_, i) => i + 1).join("|");
		const choice = await ask(
			"Select hosts (e.g. 1,3) or q",
			new RegExp(`^(?:[ap]|(?:${item})(?:[ ,]+(?:${item}))*)$`),
		);
		if (!choice) return;
		const numbers = choice.split(/[ ,]+/).map(Number);
		const selected = names.filter(
			(_, i) => choice === "a" || numbers.includes(i + 1),
		);
		const tools = plan(selected);
		console.log(
			`\n${badge("2 / 3", "cobalt")}`,
			"Project",
			JSON.stringify(root),
		);
		if (saved) console.log(`  1   Keep ${saved.tracker} · ${saved.review}`);
		else console.log("  1   Local tasks · risk-based review");
		console.log(
			"  2   Guided setup in the browser\n      Tracker, sync, review and startup",
		);
		if (!saved && selected.length) console.log("  3   Skip project setup");
		const mode = await ask(
			"Choose project setup",
			saved || !selected.length ? /^[12]$/ : /^[123]$/,
		);
		if (!mode) return;
		console.log(`\n${badge("3 / 3", "cobalt")}`, "Review\n");
		if (selected.length) preview(selected, tools);
		const portable = selected.filter(isPortable);
		const installPortable = portable.length
			? await portablePlan(portable)
			: undefined;
		const local = mode === "1" && !saved;
		if (local)
			console.log(
				"Set up local tasks in .umpire. Keep existing sync and startup settings.",
			);
		if (mode === "2")
			console.log(
				"Start a private local setup page. Review changes there before saving.",
			);
		if (!local && mode !== "2")
			console.log("Leave project settings unchanged.");
		if (!/^y(es)?$/.test(await ask("Continue? [y/N]", /^(y(es)?|n(o)?)?$/))) {
			console.log("Cancelled. No changes made.");
			return;
		}
		await installPortable?.();
		if (selected.length) await apply(selected, tools);
		if (local) {
			await runProjectSetup([
				"--root",
				root,
				"--tracker",
				"local",
				"--review",
				"risk-based",
				"--for-this-run",
				"--apply",
			]);
			console.log(
				badge("Project ready", "green"),
				"Run umpire dashboard to open this project.",
			);
		}
		if (mode === "2") {
			console.log("Open this private link. Press Ctrl+C here when finished.");
			await startSetup(root);
		}
	} finally {
		reader.close();
	}
}
