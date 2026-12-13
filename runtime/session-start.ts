import {
	chmod,
	lstat,
	mkdtemp,
	realpath,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { z } from "zod";
import { SetupError } from "./project-config.ts";
import { createProjectFile, readProjectFile } from "./project-profile.ts";

export const sessionStartQuestion = {
	header: "Session start",
	id: "session-start",
	options: [
		{
			description:
				"Invoke Umpire when needed. Remove its project startup hook if installed.",
			label: "Start manually",
			value: "off",
		},
		{
			description:
				"Load Umpire for each new Codex or Claude Code session in this project.",
			label: "Start with Umpire",
			value: "on",
		},
	],
	question: "How should chats in this project start?",
	recommended: "off",
} as const;

// Keep the command readable in the host trust dialog and portable across checkouts and plugin upgrades.
const context =
	"Use the installed umpire:umpire skill for this project session. Follow its first-use check before handling the first request, then use the applicable Umpire procedure for the task.";
const legacyCommand = `bun -e "console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'SessionStart',additionalContext:'${context}'}}))"`;
const command = `echo '${JSON.stringify({ hookSpecificOutput: { additionalContext: context, hookEventName: "SessionStart" } })}'`;
const handler = { command, timeout: 5, type: "command" };
const settingsSchema = z.looseObject({
	hooks: z
		.looseObject({
			SessionStart: z
				.array(z.looseObject({ hooks: z.array(z.looseObject({})) }))
				.optional(),
		})
		.optional(),
});
const files = [".codex/hooks.json", ".claude/settings.json"];
const limit = 1024 * 1024;

export async function planSessionStart(
	root: string,
	choice: string,
	existingOnly = false,
) {
	if (choice !== "on" && choice !== "off")
		throw new SetupError("Use --session-start on|off.");
	const home = await realpath(homedir());
	const globalDirs = await Promise.all(
		[
			process.env.CODEX_HOME ?? join(home, ".codex"),
			process.env.CLAUDE_CONFIG_DIR ?? join(home, ".claude"),
		].map(async (path) => {
			const absolute = resolve(path);
			const parent = await realpath(dirname(absolute)).catch(() =>
				dirname(absolute),
			);
			return realpath(absolute).catch(() => join(parent, basename(absolute)));
		}),
	);
	const plans = [];
	for (const path of files) {
		const parent = join(root, dirname(path));
		if (root === home || globalDirs.includes(parent))
			throw new SetupError(
				"Select a project directory. Session setup cannot edit host-wide hook settings.",
			);
		const name = basename(path);
		const previous = await readProjectFile(parent, name, limit);
		let settings: z.infer<typeof settingsSchema>;
		try {
			settings = settingsSchema.parse(
				previous === null ? {} : JSON.parse(previous),
			);
		} catch {
			throw new SetupError(
				`Cannot merge project hooks. Check the JSON and SessionStart entries in ${path}.`,
			);
		}
		const events = settings.hooks;
		const groups = events?.SessionStart ?? [];
		const owned = (h: Record<string, unknown>) =>
			h.type === "command" &&
			(h.command === command || h.command === legacyCommand);
		const installed = groups.some(
			(group) => !group.matcher && group.hooks.some(owned),
		);
		let action: "install" | "remove" | "noop" = "noop";
		if (choice === "on") {
			for (const group of groups) {
				for (const hook of group.hooks) {
					if (!owned(hook) || hook.command !== legacyCommand) continue;
					hook.command = command;
					action = "install";
				}
			}
		}
		if (choice === "on" && !installed && !existingOnly) {
			settings.hooks ??= {};
			settings.hooks.SessionStart = [...groups, { hooks: [handler] }];
			action = "install";
		} else if (
			choice === "off" &&
			events &&
			groups.some((group) => group.hooks.some(owned))
		) {
			const remaining = groups.flatMap((group) => {
				if (!group.hooks.some(owned)) return [group];
				const hooks = group.hooks.filter((h) => !owned(h));
				return hooks.length ? [{ ...group, hooks }] : [];
			});
			if (remaining.length) events.SessionStart = remaining;
			else delete events.SessionStart;
			if (!Object.keys(events).length) delete settings.hooks;
			action = "remove";
		}
		plans.push({
			action,
			content: `${JSON.stringify(settings, null, 2)}\n`,
			name,
			parent,
			path,
			previous,
		});
	}
	return plans;
}

export async function applySessionStart(
	plans: Awaited<ReturnType<typeof planSessionStart>>,
) {
	for (const { parent, name, path, previous, content, action } of plans) {
		if (action === "noop") continue;
		if (previous === null && (await createProjectFile(parent, name, content)))
			continue;
		const current = await readProjectFile(parent, name, limit);
		if (current === content) continue;
		const conflict = new SetupError(
			`${path} changed during setup. Preview the project hooks again.`,
		);
		if (previous === null || current !== previous) throw conflict;
		const mode = (await lstat(join(parent, name))).mode & 0o777;
		const temp = await mkdtemp(join(parent, ".umpire-"));
		try {
			const draft = join(temp, name);
			await writeFile(draft, content, { flag: "wx", mode });
			await chmod(draft, mode);
			if ((await readProjectFile(parent, name, limit)) !== previous)
				throw conflict;
			await rename(draft, join(parent, name));
		} finally {
			await rm(temp, { force: true, recursive: true });
		}
	}
}
