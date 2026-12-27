import { createHash } from "node:crypto";
import { constants, createReadStream } from "node:fs";
import {
	copyFile,
	cp,
	link,
	lstat,
	mkdir,
	mkdtemp,
	readdir,
	realpath,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { componentWorkflow } from "./component-workflow.ts";
import { nativeChecks } from "./native-checks.ts";
import { runProcess } from "./process.ts";
import { projectRoot, SetupError } from "./project-config.ts";
import { readProjectFile } from "./project-profile.ts";

const git = (cwd: string, ...args: string[]) =>
	runProcess(
		"git",
		["--no-replace-objects", "-c", "core.fsmonitor=false", ...args],
		{ cwd, env: { GIT_ATTR_NOSYSTEM: "1" }, localGitOnly: true },
	);

// Keep host Git attributes and hooks out of starter staging.
const stagingGit = (cwd: string, ...args: string[]) =>
	git(
		cwd,
		"-c",
		"core.autocrlf=false",
		"-c",
		`core.attributesFile=${join(cwd, ".git", "attributes-disabled")}`,
		"-c",
		`core.hooksPath=${join(cwd, ".git", "hooks-disabled")}`,
		...args,
	);

const lockName = ".umpire-starter.lock";

async function emptyTarget(root: string, tree: string) {
	const entries = await readdir(root);
	const pending = await readProjectFile(root, lockName, 128);
	if (pending !== null && pending !== tree)
		throw new SetupError(
			"Another starter is unfinished. Resume its original template and revision, or preserve this directory and choose a fresh destination.",
		);
	if (pending === null && entries.some((name) => name !== ".git"))
		throw new SetupError(
			"Starter creation needs an empty directory or an empty Git checkout. Use ordinary setup for an existing project.",
		);
	if ((await projectRoot(root)) !== root)
		throw new SetupError(
			"Choose the new project's own root outside the enclosing checkout, or initialize its own empty Git repository first.",
		);
	if (!entries.includes(".git")) {
		const inside = await git(root, "rev-parse", "--is-inside-git-dir").catch(
			() => "",
		);
		if (inside === "true")
			throw new SetupError("Choose a project worktree outside Git metadata.");
		return false;
	}
	const history = await git(root, "rev-list", "--all", "--max-count=2");
	const emptyBase =
		!history ||
		(!history.includes("\n") &&
			(await git(root, "rev-parse", "--verify", "HEAD")) === history &&
			!(await git(root, "ls-tree", "HEAD")));
	if (
		(await git(root, "rev-parse", "--is-inside-work-tree")) !== "true" ||
		!emptyBase ||
		(await git(root, "ls-files", "--cached"))
	)
		throw new SetupError(
			"Use an unborn checkout or a single empty base commit with no staged files. Use ordinary setup for an established repository.",
		);
	return true;
}

async function verifyBlob(
	file: string,
	blob: { oid: string; mode: string; size: number },
) {
	const info = await lstat(file);
	if (
		!info.isFile() ||
		info.size !== blob.size ||
		(process.platform !== "win32" &&
			Boolean(info.mode & 0o111) !== (blob.mode === "100755"))
	)
		throw new SetupError(
			"A starter file differs from the selected template. Preserve the edits and retry in a fresh destination.",
		);
	const hash = createHash(blob.oid.length === 64 ? "sha256" : "sha1").update(
		`blob ${info.size}\0`,
	);
	for await (const bytes of createReadStream(file)) {
		if (
			info.size <= 1024 &&
			bytes
				.toString("ascii")
				.startsWith("version https://git-lfs.github.com/spec/v1\n") &&
			bytes.includes("oid sha256:")
		)
			throw new SetupError(
				"Use the organization's pinned generator to materialize Git LFS files, then run setup.",
			);
		hash.update(bytes);
	}
	if (hash.digest("hex") !== blob.oid)
		throw new SetupError(
			"A starter file differs from its pinned Git blob. Preserve the edits and retry in a fresh destination.",
		);
}

export async function projectStarter(
	directory: string,
	template: string,
	revision: string,
	apply = false,
) {
	if (
		![directory, template].every(isAbsolute) ||
		!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(revision)
	)
		throw new SetupError(
			"Select absolute destination and template directories and a full Git commit ID.",
		);
	const started = performance.now();
	if (!(await lstat(directory)).isDirectory())
		throw new SetupError("Select an existing empty directory.");
	const root = await realpath(directory);
	const source = await realpath(template);

	if (
		(await git(source, "rev-parse", "--verify", `${revision}^{commit}`)) !==
		revision
	)
		throw new SetupError("Select the exact template commit.");
	const sourceRoot = await realpath(
		await git(source, "rev-parse", "--show-toplevel"),
	);
	const templatePath = relative(sourceRoot, source).split(sep).join("/");
	const templateTree = await git(
		source,
		"rev-parse",
		"--verify",
		templatePath ? `${revision}:${templatePath}` : `${revision}^{tree}`,
	);
	if ((await git(source, "cat-file", "-t", templateTree)) !== "tree")
		throw new SetupError(
			"The selected template directory is absent at that revision.",
		);
	return importTree(root, sourceRoot, templateTree, apply, started, {
		templatePath: templatePath || ".",
		templateRevision: revision,
	});
}

export const starterPresets = ["workspace", "angular", "react"] as const;

export async function workspaceStarter(
	directory: string,
	preset: (typeof starterPresets)[number] = "workspace",
	apply = false,
) {
	const started = performance.now();
	if (!isAbsolute(directory) || !(await lstat(directory)).isDirectory())
		throw new SetupError("Select an existing absolute project directory.");
	const root = await realpath(directory);
	const assets = new URL("../skills/umpire/assets/", import.meta.url);
	const source = preset === "workspace" ? preset : `workspace-${preset}`;
	const staging = await mkdtemp(
		join(await realpath(tmpdir()), ".umpire-workspace-"),
	);
	try {
		await cp(fileURLToPath(new URL(source, assets)), staging, {
			recursive: true,
		});
		if (preset !== "workspace") {
			const common = fileURLToPath(new URL("workspace-web", assets));
			for (const name of await readdir(common)) {
				await cp(join(common, name), join(staging, name), {
					errorOnExist: true,
					force: false,
					recursive: true,
				});
			}
			const skill = join(staging, ".agents/skills/verify-notes");
			await rename(join(skill, "SKILL.template.md"), join(skill, "SKILL.md"));
			await copyFile(
				fileURLToPath(
					new URL(
						"../skills/verify/assets/playwright-recipe.mjs",
						import.meta.url,
					),
				),
				join(staging, "scripts", "playwright-recipe.mjs"),
				constants.COPYFILE_EXCL,
			);
		}
		await stagingGit(
			staging,
			"init",
			"-q",
			"--template=",
			"--object-format=sha1",
		);
		await stagingGit(staging, "add", "--force", "--", ".");
		const tree = await stagingGit(staging, "write-tree");
		return await importTree(root, staging, tree, apply, started, {
			templatePath: preset,
			templateRevision: null,
		});
	} finally {
		await rm(staging, { force: true, recursive: true });
	}
}

// Materialize a creation-only binary Git patch in isolation, then publish verified regular files.
async function importTree(
	root: string,
	sourceRoot: string,
	templateTree: string,
	apply: boolean,
	started: number,
	template: { templatePath: string; templateRevision: string | null },
) {
	const tree = await git(
		sourceRoot,
		"ls-tree",
		"-rlz",
		"--full-tree",
		templateTree,
	);
	const repository = await emptyTarget(root, templateTree);
	const files = tree.split("\0").filter(Boolean);
	let size = 0;
	const paths = new Map<string, { oid: string; mode: string; size: number }>();
	const spellings = new Map<string, string>();
	const directories = new Set<string>();
	for (const line of files) {
		const entry =
			// biome-ignore lint/suspicious/noControlCharactersInRegex: Git paths with control bytes cannot be shown in setup.
			/^(100(?:644|755)) blob ([0-9a-f]+) +(\d+)\t([^\x00-\x1f]+)$/.exec(line);
		if (!entry)
			throw new SetupError(
				"This starter contains a link, submodule or unsupported path. Use the organization's pinned generator, then run setup.",
			);
		const [, mode, oid, length, path] = entry;
		if (
			path.includes("\\") ||
			path.includes("\uFFFD") ||
			path
				.split("/")
				.some(
					(p) => !p || [".", "..", ".git", lockName].includes(p.toLowerCase()),
				)
		)
			throw new SetupError("The starter contains an unsupported project path.");
		let prefix = "";
		for (const part of path.split("/")) {
			if (prefix) directories.add(prefix);
			prefix = prefix ? `${prefix}/${part}` : part;
			const key = prefix.normalize("NFC").toLowerCase();
			if (spellings.has(key) && spellings.get(key) !== prefix)
				throw new SetupError("The starter has colliding paths.");
			spellings.set(key, prefix);
		}
		paths.set(path, { mode, oid, size: Number(length) });
		size += Number(length);
	}
	if (!files.length || files.length > 16000 || size > 256 * 1024 * 1024)
		throw new SetupError(
			"Select a nonempty starter of at most 16,000 files and 256 MiB.",
		);
	const temporary = await mkdtemp(
		join(apply ? dirname(root) : await realpath(tmpdir()), ".umpire-starter-"),
	);
	try {
		const patch = join(temporary, "starter.patch");
		const emptyTree = await git(
			sourceRoot,
			"hash-object",
			"-t",
			"tree",
			"--stdin",
		);
		await git(
			sourceRoot,
			"diff",
			"--no-relative",
			"--binary",
			"--full-index",
			"--no-ext-diff",
			"--no-textconv",
			"--no-renames",
			"--no-color",
			"--src-prefix=a/",
			"--dst-prefix=b/",
			`--output=${patch}`,
			emptyTree,
			templateTree,
			"--",
		);
		// Validate the exported project and its workflow profile before touching the destination.
		const staging = await mkdtemp(join(temporary, "project-"));
		await stagingGit(
			staging,
			"init",
			"-q",
			"--template=",
			templateTree.length === 64
				? "--object-format=sha256"
				: "--object-format=sha1",
		);
		await stagingGit(staging, "apply", "--whitespace=nowarn", patch);
		for (const [path, blob] of paths)
			await verifyBlob(join(staging, path), blob);
		const workflow = await componentWorkflow(staging, staging);
		const native = await nativeChecks(staging);
		const remotes = repository && Boolean(await git(root, "remote"));
		if (apply) {
			const lock = join(root, lockName);
			const ticket = join(temporary, "intent");
			await writeFile(ticket, templateTree, { flag: "wx", mode: 0o600 });
			await emptyTarget(root, templateTree);
			try {
				await link(ticket, lock);
			} catch (error) {
				if (
					(error as NodeJS.ErrnoException).code !== "EEXIST" ||
					(await readProjectFile(root, lockName, 128)) !== templateTree
				)
					throw new SetupError(
						"Could not reserve the destination. Use a writable directory on the same filesystem as its parent and retry.",
					);
			}
			const inspectDirectory = async (prefix: string) => {
				for (const entry of await readdir(join(root, prefix), {
					withFileTypes: true,
				})) {
					if (!prefix && [".git", lockName].includes(entry.name)) continue;
					const path = prefix ? `${prefix}/${entry.name}` : entry.name;
					if (entry.isDirectory() && directories.has(path))
						await inspectDirectory(path);
					else if (!entry.isFile() || !paths.has(path))
						throw new SetupError(
							"The interrupted starter contains additional content. Preserve the edits and retry in a fresh destination.",
						);
				}
			};
			await inspectDirectory("");
			// Identical concurrent or interrupted imports can finish each other's missing paths.
			// Publish complete files exclusively and preserve any changed file for the owner.
			for (const path of directories) {
				const folder = join(root, path);
				try {
					await mkdir(folder);
				} catch (error) {
					if (
						(error as NodeJS.ErrnoException).code !== "EEXIST" ||
						!(await lstat(folder)).isDirectory() ||
						(await realpath(folder)) !== folder
					)
						throw new SetupError(
							"A starter directory conflicts with existing content. Preserve the edits and retry in a fresh destination.",
						);
				}
			}
			for (const [path, blob] of paths) {
				const target = join(root, path);
				const staged = join(staging, path);
				if ((await realpath(dirname(target))) !== dirname(target))
					throw new SetupError(
						"A destination directory changed during starter creation.",
					);
				try {
					await link(staged, target);
				} catch (error) {
					if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
					await verifyBlob(target, blob);
				}
			}
			await rm(lock, { force: true });
		}
		return {
			bytes: size,
			componentWorkflow: workflow,
			delivery: {
				deployment: "unobserved",
				hostedCI: "unobserved",
				localVerification: "pending",
				pullRequest: "unobserved",
				remoteConfigured: remotes,
			},
			elapsedMs: Math.round(performance.now() - started),
			files: files.length,
			nativeChecks: native,
			next: apply
				? "Run setup in the generated root, choose the first product journey, and verify it through the native suite."
				: "Review the selected template and run the same starter command with --apply.",
			state: apply ? "created" : "preview",
			...template,
			templateTree,
		};
	} finally {
		await rm(temporary, { force: true, recursive: true });
	}
}
