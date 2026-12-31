import { createHash } from "node:crypto";
import { realpath } from "node:fs/promises";
import { isAbsolute, join, posix, relative, sep } from "node:path";
import { parseArgs } from "node:util";
import {
	type FormalResult,
	formalResult,
	proofPath,
} from "@umpire/contracts/dashboard-model";
import { z } from "zod";
import { githubRemoteRepository } from "./github-remote.ts";
import { runProcess } from "./process.ts";
import { projectRoot } from "./project-config.ts";
import { readBoundedText, readProjectFile } from "./project-profile.ts";
import { assertPublishable } from "./publication.ts";
import { humanCreator } from "./tracking-identity.ts";
import {
	itemId,
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";

const declaration = formalResult.pick({ property: true, tool: true }).extend({
	expected: formalResult.shape.reason,
	files: z.array(proofPath).min(1).max(12),
});

export function observedFormalTool(target: string, stdout: string) {
	const output = stdout.slice(-4096);
	switch (target) {
		case "verify:operations":
			return /^ {2}"umpireFormalTool": "(Node \d{1,4}\.\d{1,4}\.\d{1,4})"$/m.exec(
				output,
			)?.[1];
		case "verify:lean":
			return /^UMPIRE_FORMAL_TOOL=(Lean \d{1,4}\.\d{1,4}\.\d{1,4})$/m.exec(
				output,
			)?.[1];
		case "verify:tla":
		case "verify:tlc":
			return /^UMPIRE_FORMAL_TOOL=(TLC \d{1,4}\.\d{1,4}(?:\.\d{1,4})?)$/m.exec(
				output,
			)?.[1];
	}
}

const git = (root: string, ...args: string[]) =>
	runProcess("git", args, {
		cwd: root,
		localGitOnly: true,
		maxBytes: 128 * 1024,
		preserveWhitespace: true,
		timeoutMs: 5000,
	});

export async function captureFormalInputs(
	root: string,
	target: string,
	revision?: string,
	component = ".",
) {
	if (
		isAbsolute(component) ||
		component.includes("\\") ||
		component.split("/").includes("..")
	)
		throw new TrackingError("Select a component within the worktree.");
	const pinned = revision && formalResult.shape.head.parse(revision);
	const read = async (path: string, limit: number) => {
		if (pinned) {
			const content = await git(root, "show", `${pinned}:${path}`);
			if (Buffer.byteLength(content) > limit)
				throw new TrackingError("Proof input exceeds the capture limit.");
			return content;
		}
		const file = join(root, path);
		if ((await realpath(file)) !== file)
			throw new TrackingError("Select project proof sources without symlinks.");
		return readBoundedText(file, limit);
	};
	const file = pinned
		? await read(posix.join(component, ".umpire/formal.json"), 16384).catch(
				() => null,
			)
		: await readProjectFile(
				join(root, component, ".umpire"),
				"formal.json",
				16384,
			);
	if (!file) return;
	const selected = z.record(z.string(), declaration).parse(JSON.parse(file))[
		target
	];
	if (!selected) return;
	const sources = await Promise.all(
		selected.files.map(async (file) => {
			const path = proofPath.parse(posix.join(component, file));
			const contents = await read(path, 65536).catch(() => null);
			return { contents, path };
		}),
	);
	return { selected, sources };
}

type Input = {
	root: string;
	task: string;
	target: string;
	status: FormalResult["status"];
	head: string | null;
	reason?: string;
	command?: string;
	observedTool?: string;
	inputs?: Awaited<ReturnType<typeof captureFormalInputs>>;
	origin?: FormalResult["origin"];
};

export async function recordFormalCheck(input: Input) {
	const { root, inputs, status } = input;
	const task = itemId.parse(input.task);
	const head = formalResult.shape.head.parse(input.head);
	const target = formalResult.shape.target.parse(input.target);
	const origin = input.origin ?? "local";
	const { primary, git: hasGit } = await trackingSource(root);
	const actor = await humanCreator(primary, hasGit);
	const remote = hasGit
		? await git(root, "remote", "get-url", "origin").catch(() => "")
		: "";
	const repo = githubRemoteRepository(remote.trim());
	const contents: string[] = [];
	const sources: FormalResult["sources"] = [];
	const missing: string[] = [];
	for (const source of status === "pass" || status === "fail"
		? (inputs?.sources ?? [])
		: []) {
		if (source.contents === null) {
			missing.push(source.path);
			continue;
		}
		const committed = head
			? await git(root, "show", `${head}:${source.path}`).catch(() => null)
			: null;
		sources.push({
			digest: createHash("sha256").update(source.contents).digest("hex"),
			path: source.path,
			pinned: source.contents === committed,
		});
		contents.push(source.contents);
	}
	const selected = inputs?.selected;
	const reason =
		input.reason ??
		(status === "pass"
			? (selected?.expected ?? "Command completed.")
			: status === "pending"
				? "Awaiting execution."
				: undefined);
	if (
		!reason ||
		/^(?:blocked|skipped|fail|unknown|not run)[.!]?$/i.test(reason)
	)
		throw new TrackingError("Describe the failure, skip or blocker.");
	const result = formalResult.parse({
		command: input.command ?? `Target ${target}`,
		head,
		observedTool: input.observedTool,
		origin,
		property: selected?.property ?? target,
		reason,
		repo,
		sources,
		status,
		target,
		tool: selected?.tool ?? "Unavailable",
		...(missing.length && { missing }),
	});
	assertPublishable(result);
	const store = await TrackingStore.openExisting(primary);
	if (!store) throw new TrackingError("Unknown tracking project.");
	try {
		store.saveFormalResult(task, actor, result, contents);
	} finally {
		store.close();
	}
	return result;
}

export async function formalCommand(args: string[]) {
	const { values } = parseArgs({
		args,
		options: {
			command: { type: "string" },
			head: { type: "string" },
			"observed-tool": { type: "string" },
			origin: { type: "string" },
			reason: { type: "string" },
			root: { type: "string" },
			source: { type: "string" },
			status: { type: "string" },
			target: { type: "string" },
			task: { type: "string" },
		},
	});
	if (!values.root || !isAbsolute(values.root))
		throw new TrackingError("Use formal-check --root ABS --task ID.");
	const directory = await realpath(values.root);
	const root = await projectRoot(directory);
	const task = itemId.parse(values.task);
	const origin = formalResult.shape.origin.parse(values.origin);
	const target = formalResult.shape.target.parse(values.target);
	if (values.source) {
		const { primary, git } = await trackingSource(root);
		const actor = await humanCreator(primary, git);
		const store = await TrackingStore.openReadOnly(primary);
		if (!store) throw new TrackingError("Unknown tracking project.");
		try {
			return store.formalInput(
				task,
				actor,
				target,
				origin,
				proofPath.parse(values.source),
			);
		} finally {
			store.close();
		}
	}
	const head = formalResult.shape.head.parse(values.head);
	if (!head) throw new TrackingError("Specify the tested commit.");
	const status = formalResult.shape.status.parse(values.status);
	if (status === "pass" && !values.reason)
		throw new TrackingError("Describe the observed result.");
	const inputs = await captureFormalInputs(
		root,
		target,
		head,
		relative(root, directory).split(sep).join("/") || ".",
	);
	return recordFormalCheck({
		command: values.command,
		head,
		inputs,
		observedTool: values["observed-tool"],
		origin,
		reason: values.reason,
		root,
		status,
		target,
		task,
	});
}
