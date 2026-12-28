import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import {
	lstatSync,
	mkdirSync,
	readFileSync,
	realpathSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import { isAbsolute, join, sep } from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { verificationWorkflow } from "./verification-workflow.mjs";

const remoteName = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/);
const branch = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9/._-]{0,180}$/);
const label = z
	.string()
	.min(1)
	.max(240)
	.regex(/^[^\p{C}\p{Zl}\p{Zp}]+$/u)
	.refine((s) => s.trim() === s && !s.includes("${{"));
const name = label
	.max(100)
	.refine((s) => !s.includes(" / ") && s !== "__proto__");
const unique = (type) =>
	z
		.array(type)
		.max(90)
		.refine((a) => new Set(a).size === a.length);
const settings = z.strictObject({
	allowSkipped: unique(label).default([]),
	local: z
		.record(
			z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/),
			z.tuple(
				[label.max(160).refine((s) => !s.startsWith("CI · ")), label],
				z
					.string()
					.max(4096)
					.regex(/^[^\0\r\n]*$/),
			),
		)
		.default({}),
	releaseWorkflows: unique(z.string().regex(/^[\w-][\w.-]*\.ya?ml$/)).default(
		[],
	),
	required: unique(label).optional(),
	workflows: z.record(name, unique(name).min(1)).default({}),
});
const saved = settings.extend({
	baseBranch: branch,
	remote: remoteName,
	repo: z.string().max(200),
	required: unique(label),
});

function command(cwd, binary, ...args) {
	const env = { ...process.env, GH_PROMPT_DISABLED: "1" };
	for (const key of Object.keys(env))
		if (key.startsWith("GIT_") || key === "GH_REPO") delete env[key];
	try {
		return execFileSync(binary, args, {
			cwd,
			encoding: "utf8",
			env,
			stdio: ["ignore", "pipe", "pipe"],
			timeout: 30000,
		}).replace(/\r?\n$/, "");
	} catch {
		throw new Error(
			`Check ${binary} access, repository and branch for delivery setup.`,
		);
	}
}

function checkout(directory) {
	assert(
		directory && isAbsolute(directory),
		"Select --root ABS at the Git checkout root.",
	);
	const root = realpathSync(directory);
	const git = (...args) => command(root, "git", ...args);
	assert(
		realpathSync(git("rev-parse", "--show-toplevel")) === root,
		"Select the repository root.",
	);
	const common = realpathSync(
		git("rev-parse", "--path-format=absolute", "--git-common-dir"),
	);
	const file = join(common, "umpire-delivery.json");
	const repository = (remote) => {
		const url = git("remote", "get-url", "--all", remote);
		const match =
			/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([\w-]+\/[\w.-]+?)(?:\.git)?$/.exec(
				url,
			);
		assert(
			match &&
				![".", ".."].includes(match[1].split("/")[1]) &&
				url === git("remote", "get-url", "--push", "--all", remote),
			"Select one identical GitHub fetch and push URL.",
		);
		return match[1];
	};
	const info = lstatSync(file, { throwIfNoEntry: false });
	let previous;
	if (info) {
		assert(
			info.isFile() &&
				info.nlink === 1 &&
				(process.platform === "win32" ||
					(info.uid === process.getuid() && !(info.mode & 0o077))),
			"Use a private delivery profile.",
		);
		previous = read(file, saved);
		git("check-ref-format", "--branch", previous.baseBranch);
	}
	return { file, git, previous, repository, root };
}

function read(file, schema) {
	try {
		return schema.parse(JSON.parse(readFileSync(file, "utf8")));
	} catch {
		throw new Error("Check delivery configuration fields and values.");
	}
}

function validated(profile) {
	const jobs = Object.entries(profile.workflows).flatMap(([flow, names]) =>
		names.map((job) => `${flow} / ${job}`),
	);
	const required =
		profile.required ??
		jobs.filter((key) => !profile.allowSkipped.includes(key));
	const selected = [...required, ...profile.allowSkipped];
	assert(
		jobs.length <= 90 &&
			selected.length <= 90 &&
			new Set(selected).size === selected.length &&
			selected.every((key) => !key.includes(" / ") || jobs.includes(key)),
		"Declare unique required or skippable checks and their workflow jobs.",
	);
	return { ...profile, required };
}

export function deliveryProfile(root) {
	const { previous, repository } = checkout(root);
	assert(
		previous && repository(previous.remote) === previous.repo,
		"Run umpire setup delivery for this repository and verify its remote.",
	);
	return validated(previous);
}

// Setup can use a non-origin remote only for the same explicitly selected repository.
export function deliveryRemote(root, repo) {
	if (repo) {
		const { previous } = checkout(root);
		if (previous && previous.repo.toLowerCase() === repo.toLowerCase())
			return deliveryProfile(root).remote;
	}
	return "origin";
}

function install(root, scriptsDir, profile, apply) {
	const { repo, baseBranch, workflows, required, allowSkipped } = profile;
	assert(
		Object.keys(workflows).length && required.length,
		"Configure workflow jobs and required checks first.",
	);
	const files = [
		[
			"umpire",
			"pr-checks.mjs",
			readFileSync(join(scriptsDir, "pr-checks.mjs"), "utf8"),
		],
		[
			"workflows",
			"umpire-verification.yml",
			verificationWorkflow({
				allowSkipped,
				baseBranch,
				repo,
				required,
				workflows,
			}),
		],
	];
	const github = join(root, ".github");
	for (const dir of [github, ...files.map(([dir]) => join(github, dir))]) {
		const info = lstatSync(dir, { throwIfNoEntry: false });
		assert(!info || info.isDirectory(), "Use real .github directories.");
	}
	const pending = files.filter(([dir, name, content]) => {
		const path = join(github, dir, name);
		const info = lstatSync(path, { throwIfNoEntry: false });
		assert(
			!info || (info.isFile() && readFileSync(path, "utf8") === content),
			`Review the existing .github/${dir}/${name} before installing.`,
		);
		return !info;
	});
	if (apply)
		for (const [dir, name, content] of pending) {
			mkdirSync(join(github, dir), { recursive: true });
			writeFileSync(join(github, dir, name), content, { flag: "wx" });
		}
	return files.map(([dir, name]) => `.github/${dir}/${name}`);
}

export async function setupDelivery(args, scriptsDir) {
	const string = { type: "string" };
	const { values: v } = parseArgs({
		args,
		options: {
			apply: { type: "boolean" },
			"base-branch": string,
			config: string,
			"install-workflow": { type: "boolean" },
			remote: string,
			root: string,
		},
	});
	const { root, git, repository, previous, file } = checkout(v.root);
	const remote = remoteName.parse(v.remote ?? previous?.remote ?? "origin");
	const repo = repository(remote);
	assert(
		!previous || previous.repo === repo || v.remote,
		"Select the changed repository explicitly with --remote.",
	);
	const api = (suffix) =>
		JSON.parse(
			command(
				root,
				"gh",
				"api",
				"--hostname",
				"github.com",
				`repos/${repo}${suffix}`,
			),
		);
	const metadata = api("");
	assert(
		metadata.full_name === repo,
		"Verify the GitHub repository name and case.",
	);
	const current = previous?.repo === repo ? previous : undefined;
	const baseBranch = branch.parse(
		v["base-branch"] ?? current?.baseBranch ?? metadata.default_branch,
	);
	git("check-ref-format", "--branch", baseBranch);
	assert(
		api(`/branches/${encodeURIComponent(baseBranch)}`).name === baseBranch,
		"Verify the selected base branch.",
	);
	const choices = v.config
		? read(v.config, settings)
		: (current ?? settings.parse({}));
	if (v.config && Object.keys(choices.local).length) {
		const info = lstatSync(v.config);
		assert(
			info.isFile() &&
				(process.platform === "win32" ||
					(info.uid === process.getuid() && !(info.mode & 0o022))) &&
				!realpathSync(v.config).startsWith(root + sep),
			"Supply trusted local commands from a private file outside the checkout.",
		);
	}
	const profile = validated({ ...choices, baseBranch, remote, repo });
	const installed = v["install-workflow"]
		? install(root, scriptsDir, profile, v.apply)
		: [];
	if (v.apply) {
		const temp = `${file}.${randomUUID()}`;
		writeFileSync(temp, `${JSON.stringify(profile, null, 2)}\n`, {
			flag: "wx",
			mode: 0o600,
		});
		renameSync(temp, file);
	}
	const local = Object.fromEntries(
		Object.entries(profile.local).map(([id, [label]]) => [id, label]),
	);
	return {
		applied: Boolean(v.apply),
		installed,
		profile: { ...profile, local },
	};
}
