import { createHash, randomUUID } from "node:crypto";
import {
	lstat,
	mkdir,
	realpath,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { ProcessFailure, runProcess } from "./process.ts";
import {
	projectRoot,
	readConfig,
	SetupError,
	type Tracker,
	type Workflow,
} from "./project-config.ts";
import { createProjectFile, readProjectFile } from "./project-profile.ts";

export const workflowQuestion = {
	header: "Workflows",
	id: "workflows",
	multiple: true,
	options: [
		{
			description: "Refine issues and organize the backlog.",
			label: "Intake",
			value: "intake",
		},
		{
			description:
				"Implement selected issues, verify changes and open pull requests.",
			label: "Delivery",
			value: "delivery",
		},
	],
	question:
		"Which GitHub workflows should Umpire support in this project? Select any, both, or neither.",
} as const;

export function selectWorkflows(value: string): Workflow[] {
	switch (value) {
		case "none":
			return [];
		case "intake":
			return ["intake"];
		case "delivery":
			return ["delivery"];
		case "both":
			return ["intake", "delivery"];
		default:
			throw new SetupError("Use --workflows none|intake|delivery|both.");
	}
}

// A committed team preference alone cannot enable a server's write operations.
// A machine-local approval belongs to one clone, including its linked worktrees.
async function approvalFile(root: string, selection: string, apply = false) {
	const common = await realpath(
		await runProcess(
			"git",
			["rev-parse", "--path-format=absolute", "--git-common-dir"],
			{
				cwd: root,
				localGitOnly: true,
				timeoutMs: 5000,
			},
		),
	);
	const stat = await lstat(common, { bigint: true });
	const digest = (parts: string[]) =>
		createHash("sha256").update(JSON.stringify(parts)).digest("hex");
	const inode = String(stat.ino);
	const grantName = (device: string) =>
		`${digest([common, device, inode])}.json`;
	const device = String(stat.dev);
	const state =
		process.env.XDG_STATE_HOME || join(homedir(), ".local", "state");
	if (!isAbsolute(state))
		throw new SetupError(
			"Select an absolute user state directory for project approval.",
		);
	const parent = join(state, "umpire", "workflow-access");
	const legacy = { birth: 0n, name: grantName(device), parent };
	if (stat.birthtimeNs <= 0n || stat.ino <= 0n) return legacy;

	const birth = stat.birthtimeNs;
	const binding = `${digest(["clone-v2", common, inode, String(birth)])}.device`;
	let saved = await readApproval(parent, binding);
	if (saved === null) {
		if (
			!apply &&
			(await readApproval(parent, legacy.name, birth)) !== selection
		)
			return { ...legacy, birth };
		try {
			await mkdir(parent, { mode: 0o700, recursive: true });
			await createProjectFile(parent, binding, device, 0o600);
		} catch (error) {
			if (
				apply ||
				!["EACCES", "EPERM", "EROFS", "ENOTSUP"].includes(
					(error as NodeJS.ErrnoException).code ?? "",
				)
			)
				throw error;
		}
		saved = (await readApproval(parent, binding)) ?? device;
	}
	if (!/^\d{1,20}$/.test(saved))
		throw new SetupError("Invalid clone approval device record.");
	return { birth, name: grantName(saved), parent };
}

async function readApproval(parent: string, name: string, birth = 0n) {
	try {
		const info = await lstat(parent);
		if (
			!info.isDirectory() ||
			(process.getuid && (info.uid !== process.getuid() || info.mode & 0o077))
		)
			throw new SetupError(
				"Project write approvals require a private user-owned state directory.",
			);
		if (
			birth > 0n &&
			(await lstat(join(parent, name), { bigint: true })).mtimeNs < birth
		)
			return null;
		return await readProjectFile(parent, name, 256);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
		throw error;
	}
}

function approvalContent(workflows: Workflow[], tracker?: Tracker) {
	return JSON.stringify(
		tracker === "github" ? workflows : { tracker, workflows },
	);
}

export async function approveWorkflows(
	root: string,
	workflows: Workflow[],
	tracker: Tracker,
) {
	const content = approvalContent(workflows, tracker);
	let file: Awaited<ReturnType<typeof approvalFile>>;
	try {
		file = await approvalFile(root, content, workflows.length > 0);
	} catch (error) {
		if (workflows.length === 0 && error instanceof ProcessFailure) return;
		throw error;
	}
	const { parent, name, birth } = file;
	const previous = await readApproval(parent, name, birth);
	if (!workflows.length) {
		if (previous !== null) await rm(join(parent, name), { force: true });
		return;
	}
	await mkdir(parent, { mode: 0o700, recursive: true });
	if (previous === content) return;
	await savePrivateState(parent, name, content);
}

async function savePrivateState(parent: string, name: string, content: string) {
	const temp = join(parent, `${randomUUID()}.tmp`);
	try {
		await writeFile(temp, content, { flag: "wx", mode: 0o600 });
		await rename(temp, join(parent, name));
	} finally {
		await rm(temp, { force: true });
	}
}

export async function claimSetupStatus(
	root: string,
	workflows: Workflow[],
	repository: string,
	status?: "ready" | "needs-attention",
) {
	const grant = approvalContent(workflows, "github");
	const { parent, name, birth } = await approvalFile(root, grant);
	if ((await readApproval(parent, name, birth)) !== grant)
		throw new SetupError("Confirm GitHub workflows for this clone first.");
	const approval = await lstat(join(parent, name), { bigint: true });
	const key = createHash("sha256")
		.update(JSON.stringify([grant, repository, String(approval.mtimeNs)]))
		.digest("hex");
	const file = `${name}.claims`;
	if (status) await savePrivateState(parent, file, `${key}:${status}`);
	return (await readApproval(parent, file, birth)) === `${key}:ready`
		? "ready"
		: "needs-attention";
}

export async function projectAccess(directory: string, operatorWrites = false) {
	const root = await projectRoot(directory);
	const config = await readConfig(join(root, ".umpire"));
	const { tracker, workflows } = config ?? {};
	const settings = { projectRoot: root, tracker, workflows };
	if (
		(tracker === "local" || tracker === "jira") &&
		!(workflows?.length === 1 && workflows[0] === "delivery")
	)
		return { ...settings, writesEnabled: false };
	if (!workflows) return { ...settings, writesEnabled: operatorWrites };
	if (!workflows.length) return { ...settings, writesEnabled: false };
	if (operatorWrites && tracker === "github")
		return { ...settings, writesEnabled: true };
	const expected = approvalContent(workflows, tracker);
	let raw: string | null;
	try {
		const { parent, name, birth } = await approvalFile(root, expected);
		raw = await readApproval(parent, name, birth);
	} catch (error) {
		if (error instanceof ProcessFailure)
			return { ...settings, writesEnabled: false };
		throw error;
	}
	// Only match a selection written by explicit setup, including after a team policy change.
	return {
		...settings,
		writesEnabled: raw === expected,
	};
}
