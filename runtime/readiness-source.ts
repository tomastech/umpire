// biome-ignore-all assist/source/useSortedKeys: Existing readiness fingerprints hash source and fact literals in insertion order.
import { realpath } from "node:fs/promises";
import { basename, isAbsolute } from "node:path";
import { publicURL, sha } from "@umpire/contracts/contracts";
import {
	type InspectorSnapshot,
	redactInspector,
} from "@umpire/contracts/inspector-model";
import { z } from "zod";
import { criterionObservations } from "./gates.ts";
import { githubRemoteRepository } from "./github-remote.ts";
import { runProcess } from "./process.ts";
import { gitRoot } from "./project-config.ts";
import {
	type Fact,
	type ReadinessSource,
	sourceSchema,
	specialistInputLimit,
} from "./readiness-view.ts";
import { fingerprint } from "./store.ts";

function short(text: string) {
	return String(redactInspector(text))
		.replace(/\p{Cc}/gu, " ")
		.slice(0, 500);
}
function makeSource(
	source: Omit<ReadinessSource, "fingerprint">,
	identity: unknown,
) {
	return sourceSchema.parse({
		...source,
		fingerprint: fingerprint([source, identity]),
	});
}

export async function checkoutSource(
	id: string,
	directory: string,
	projectURL: string | null,
	signal?: AbortSignal,
) {
	z.uuid().parse(id);
	if (!isAbsolute(directory))
		throw new Error("Select an absolute project folder.");
	if (projectURL) publicURL.parse(projectURL);
	const cwd = await realpath(directory);
	const git = (...args: string[]) =>
		runProcess("git", args, {
			cwd,
			signal,
			timeoutMs: 8000,
			maxBytes: 256_000,
			localGitOnly: true,
		});
	if ((await gitRoot(cwd, signal)) !== cwd)
		throw new Error("Select a repository root.");
	const revision = sha.parse(await git("rev-parse", "--verify", "HEAD"));
	// An explicit folder grant permits observation. Disable checkout-defined processes while comparing its index.
	const config = await git("config", "--null", "--name-only", "--list");
	const disabled = new Set([
		"core.fsmonitor=false",
		"core.untrackedCache=false",
	]);
	for (const key of config
		.split("\0")
		.filter((name) => /^filter\./i.test(name))) {
		const filter = /^filter\.(.{1,150})\.(?:clean|process|required)$/i.exec(
			key,
		);
		if (!filter) continue;
		for (const option of ["clean=", "process=", "required=false"])
			disabled.add(`filter.${filter[1]}.${option}`);
		if (disabled.size > 192)
			throw new Error("This checkout has too many filter rules.");
	}
	const status = await git(
		...[...disabled].flatMap((setting) => ["-c", setting]),
		"--no-optional-locks",
		"status",
		"--porcelain=v2",
		"--branch",
		"--no-renames",
		"-z",
		"--ignore-submodules=all",
		"--untracked-files=normal",
	);
	const origin = await git("config", "--get", "remote.origin.url").catch(
		() => "",
	);
	const repository =
		githubRemoteRepository(origin) ||
		short(basename(cwd)) ||
		"Selected repository";
	const records = status.split("\0").filter(Boolean);
	const changed = records.filter((row) => !row.startsWith("# "));
	const branch = records
		.find((row) => row.startsWith("# branch.head "))
		?.slice("# branch.head ".length);
	const counts = records
		.find((row) => row.startsWith("# branch.ab "))
		?.match(/\+(\d+) -(\d+)$/);
	const unmerged = changed.filter((row) => row.startsWith("u ")).length;
	const untracked = changed.filter((row) => row.startsWith("? ")).length;
	const entries = changed.filter((row) => row.startsWith("1 "));
	const staged = entries.filter((row) => row[2] !== ".").length;
	const unstaged = entries.filter((row) => row[3] !== ".").length;
	const blockers = [
		"Attach a frozen delivery run to verify criteria, evidence and ownership.",
	];
	if (changed.length)
		blockers.unshift("The selected checkout contains uncommitted changes.");
	if (unmerged)
		blockers.unshift(
			`Resolve ${unmerged} unmerged path(s) before checking delivery readiness.`,
		);
	const branchFact =
		branch === "(detached)"
			? "The checkout is at a detached HEAD."
			: `Current branch: ${short(branch ?? "unknown")}.`;
	const upstream = counts
		? `Compared with the locally recorded upstream: ${counts[1]} ahead, ${counts[2]} behind.`
		: "No upstream comparison is recorded for this checkout.";
	return makeSource(
		{
			runId: id,
			origin: "checkout",
			repository,
			projectURL,
			revision,
			ready: false,
			blockers,
			facts: [
				{
					id: "source-1",
					role: "scout",
					text: `Checked out commit ${revision}.`,
				},
				{
					id: "source-2",
					role: "scout",
					text: changed.length
						? `Local paths: ${staged} staged, ${unstaged} unstaged, ${untracked} untracked, ${unmerged} unmerged.`
						: "Working tree is clean.",
				},
				{ id: "source-3", role: "scout", text: branchFact },
				{ id: "source-4", role: "scout", text: upstream },
				...blockers.map((text, i) => ({
					id: `gate-${i}`,
					role: "evidence-checker" as const,
					text,
				})),
			],
		},
		[cwd, status],
	);
}

export function deliverySource(snapshot: InspectorSnapshot): ReadinessSource {
	const blockers = snapshot.gate.blockers.slice(0, 23).map(short);
	if (snapshot.gate.blockers.length > 23)
		blockers.push(
			"Additional blockers are available in the delivery inspector.",
		);
	const currentEvidence = snapshot.criteria.flatMap((criterion) => {
		const { latest } = criterionObservations(snapshot, criterion.id);
		return latest && Date.parse(latest.observedAt) <= Date.now()
			? [latest]
			: [];
	});
	const facts: Fact[] = [
		{
			id: "source-1",
			role: "scout",
			text: `Frozen commit ${snapshot.revision.head}.`,
		},
		{
			id: "source-2",
			role: "scout",
			text: snapshot.source?.matches
				? "Local checkout matches the frozen revision."
				: "Local checkout is unavailable or changed.",
		},
		{
			id: "gate-0",
			role: "evidence-checker",
			text: snapshot.gate.ready
				? "The recorded gate has no current blockers."
				: "The delivery gate has outstanding checks.",
		},
		...blockers.slice(0, 12).map((text, i) => ({
			id: `blocker-${i}`,
			role: "evidence-checker" as const,
			text,
		})),
		...currentEvidence.slice(0, 12).map((entry, i) => ({
			id: `evidence-${i}`,
			role: "evidence-checker" as const,
			text: short(`${entry.criterionId} recorded ${entry.result}`),
			source: entry.source,
		})),
		...snapshot.operations
			.filter((op) => ["running", "uncertain"].includes(op.status))
			.slice(0, 6)
			.map((op, i) => ({
				id: `operation-${i}`,
				role: "scout" as const,
				text: `Read back operation ${op.id} (${op.status}) before retrying.`,
			})),
	];
	// Reserve the fixed UUID, fingerprint and role envelope before selecting whole facts.
	let remaining = specialistInputLimit - 512;
	const selected = facts.filter((fact) => {
		if (fact.role === "scout") return true;
		const bytes = Buffer.byteLength(JSON.stringify(fact)) + 1;
		if (bytes > remaining) return false;
		remaining -= bytes;
		return true;
	});
	if (selected.length < facts.length) {
		const gate = selected.find((fact) => fact.id === "gate-0");
		if (gate)
			gate.text += " Some facts omitted. Review the delivery inspector.";
	}
	return makeSource(
		{
			runId: snapshot.runId,
			origin: "delivery",
			repository: snapshot.repo,
			projectURL: snapshot.projectURL,
			revision: snapshot.revision.head,
			ready: snapshot.gate.ready,
			blockers,
			facts: selected,
		},
		[
			snapshot.revision,
			snapshot.generation,
			snapshot.gate,
			snapshot.source?.matches ?? false,
		],
	);
}
