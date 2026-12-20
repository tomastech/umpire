import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Run, runSchema } from "@umpire/contracts/contracts";
import { runProcess } from "../process.ts";
import { fingerprint } from "../store.ts";

export async function repositoryFixture(format: "sha1" | "sha256" = "sha1") {
	const root = await mkdtemp(join(tmpdir(), "umpire-repository-"));
	let directory = join(root, "primary");
	await mkdir(directory);
	const git = (...args: string[]) =>
		runProcess("git", args, { cwd: directory });
	await git("init", "--initial-branch=main", `--object-format=${format}`);
	await git("config", "user.name", "Umpire Fixture");
	await git("config", "user.email", "fixture@example.invalid");
	await writeFile(join(directory, "record.md"), "Fictional public fixture.\n");
	await git("add", "record.md");
	await git("commit", "-m", "chore: establish fictional fixture");
	const head = await git("rev-parse", "HEAD");
	await git(
		"remote",
		"add",
		"origin",
		"https://github.com/example/project.git",
	);
	await git("update-ref", "refs/remotes/origin/main", head);
	await git("branch", "fixture/delivery");
	await git("worktree", "add", "-b", "fixture/child", join(root, "worktree"));
	directory = join(root, "worktree");
	const criteria = [
		// biome-ignore assist/source/useSortedKeys: The criteria hash must match the parsed criterion field order.
		{
			id: "AC-1",
			description: "Fictional acceptance",
			authority: "agent" as const,
			required: true,
		},
	];
	const run: Run = runSchema.parse({
		authority: {
			editingWorkers: false,
			instruction:
				"Exercise fictional local plugin contracts; an authorized maintainer merges main.",
			parentMerge: "human",
		},
		capabilities: {
			apps: false,
			browser: false,
			hooks: false,
			namedAgents: false,
			notifications: false,
			subagents: false,
		},
		claims: [],
		criteria,
		deliveryBranch: "fixture/delivery",
		dependencies: [],
		evidence: [],
		id: randomUUID(),
		phase: "preparing",
		projectURL: "https://github.com/users/example/projects/1",
		repo: "example/project",
		requiredClaims: ["issue-123"],
		revision: { base: head, criteriaHash: fingerprint(criteria), head },
		schemaVersion: 1,
		scope: "Fictional bounded plugin walkthrough",
	});
	return { directory, git, root, run };
}
