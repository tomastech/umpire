import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { readSyncSettings, syncWriteGuard } from "../preferences.ts";
import { projectAccess } from "../workflow-access.ts";
import { deliveryProfile, setupDelivery } from "./flow-project.mjs";
import { ensure } from "./pr-checks.mjs";
import { main as pullRequest } from "./pr-flow.mjs";
import { projectRelease } from "./project-release.mjs";

const print = (data) => console.log(JSON.stringify(data, null, 2));
function starter(kind, profile) {
	const { repo, remote, baseBranch } = profile;
	const git = (...args) =>
		execFileSync("git", args, {
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
			timeout: 5000,
		}).trim();
	const head = git("rev-parse", "--verify", "HEAD");
	if (kind === "release")
		return {
			assets: [],
			baseBranch,
			notes: ["Describe what changed."],
			repo,
			revision: head,
			tag: "vX.Y.Z",
			title: "Release title",
		};
	return {
		areas: ["REPLACE_WITH_CLAIMED_AREA"],
		base: git(
			"rev-parse",
			"--verify",
			`refs/remotes/${remote}/${baseBranch}^{commit}`,
		),
		baseBranch,
		body: ["Describe what changed and why."],
		branch: git("branch", "--show-current"),
		checks: { allowFailure: [], allowSkipped: [], optional: [], required: [] },
		head,
		local: Object.keys(profile.local),
		repo,
		run: "REPLACE_WITH_REGISTERED_RUN_UUID",
		title: "feat: describe the change",
	};
}

export async function runFlow([command, kind, ...args], scriptsDir) {
	try {
		if (command === "setup")
			return print(await setupDelivery(args, scriptsDir));
		ensure(
			kind === "pr" || kind === "release",
			"Use umpire flow pr or umpire flow release with a plan file or --template.",
		);
		// Resolve every operation from this checkout, including Git calls in child helpers.
		ensure(
			!Object.keys(process.env).some(
				(key) =>
					[
						"GIT_DIR",
						"GIT_WORK_TREE",
						"GIT_INDEX_FILE",
						"GIT_COMMON_DIR",
					].includes(key) || key.startsWith("GIT_CONFIG_"),
			),
			"Run from a clean Git environment without checkout or configuration overrides.",
		);
		const root = process.cwd();
		const profile = deliveryProfile(root);
		if (args.length === 1 && args[0] === "--template")
			return print(starter(kind, profile));
		const permissions = {};
		if (
			(kind === "pr" && !args.includes("--watch")) ||
			args.includes("--apply")
		) {
			permissions.access = await projectAccess(root);
			permissions.sync = await readSyncSettings(root);
		}
		if (args.includes("--apply")) {
			ensure(
				permissions.access.writesEnabled &&
					permissions.access.workflows?.includes("delivery") &&
					(permissions.sync.mode === "manual" ||
						(kind === "pr" && permissions.sync.mode === "automatic")) &&
					permissions.sync.destination ===
						`github:${profile.repo.toLowerCase()}`,
				kind === "pr"
					? "Enable delivery and select Manual or Automatic sync to the configured GitHub repository."
					: "Enable delivery and select Manual sync to the configured GitHub repository.",
			);
			const checkSync = await syncWriteGuard(root, permissions.sync);
			permissions.guard = () => {
				checkSync();
				ensure(
					isDeepStrictEqual(deliveryProfile(root), profile),
					"Delivery settings changed. Review the destination and resume.",
				);
			};
			permissions.confirm = async () => {
				permissions.guard();
				ensure(
					isDeepStrictEqual(await projectAccess(root), permissions.access),
					"Delivery access changed. Check project permissions.",
				);
			};
		}
		if (kind === "release")
			await projectRelease(args, profile, scriptsDir, permissions);
		else await pullRequest(args, profile, scriptsDir, permissions);
	} catch (error) {
		const reason =
			error instanceof z.ZodError
				? "Invalid fields: " +
					error.issues.map((i) => i.path.join(".")).join(", ")
				: error.cmd ||
						error.path ||
						error instanceof SyntaxError ||
						error.code?.startsWith("ERR_PARSE_ARGS")
					? "Check the plan, selected repository and provider access before resuming."
					: error.message;
		console.log(JSON.stringify({ reason, step: "stopped" }));
		process.exitCode = error.approval ? 2 : 1;
	}
}
