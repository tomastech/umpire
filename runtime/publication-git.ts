import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { isMap, isScalar, parseDocument } from "yaml";
import { runProcess } from "./process.ts";
import {
	assertPublishable,
	PublicationError,
	requiresPublicationReview,
} from "./publication.ts";

const objectId = /^[a-f0-9]{40}(?:[a-f0-9]{24})?$/;
const raw = [
	"--raw",
	"-z",
	"--no-abbrev",
	"--no-renames",
	"--no-relative",
	"--no-ext-diff",
	"--no-textconv",
	"--ignore-submodules=none",
];

function workflowText(path: string, text: string) {
	if (
		!/^\.github\/workflows\/[^/]+\.ya?ml$/.test(path) ||
		!text.includes("id-token") ||
		Buffer.byteLength(text) > 1024 * 1024
	)
		return text;
	const doc = parseDocument(text, { logLevel: "silent" });
	if (doc.errors.length || doc.warnings.length || !isMap(doc.contents))
		return text;
	const jobs = doc.get("jobs", true);
	if (!doc.has("on") || !isMap(jobs) || !jobs.items.length || jobs.anchor)
		return text;
	const offsets = new Set<number>();
	for (const owner of [doc.contents, ...jobs.items.map((pair) => pair.value)]) {
		if (!isMap(owner) || owner.anchor) continue;
		const permissions = owner.get("permissions", true);
		if (!isMap(permissions) || permissions.anchor) continue;
		for (const { key, value } of permissions.items) {
			if (
				isScalar(key) &&
				key.value === "id-token" &&
				!key.anchor &&
				key.range &&
				isScalar(value) &&
				!value.anchor &&
				value.range &&
				/^(?:write|'write'|"write")$/.test(
					text.slice(value.range[0], value.range[1]),
				)
			)
				offsets.add(key.range[0]);
		}
	}
	return text.replace(/(?:'id-token'|"id-token"|id-token)/g, (key, offset) =>
		offsets.has(offset) ? key.replace("token", "scope") : key,
	);
}

function sourceText(path: string, content: string) {
	if (!/(?:^|\/)package-lock\.json$/.test(path))
		return workflowText(path, content);
	let lock: {
		lockfileVersion?: number;
		packages?: Record<string, { dependencies?: Record<string, unknown> }>;
	};
	try {
		lock = JSON.parse(content);
	} catch {
		return content;
	}
	const packages = lock?.packages;
	if (
		lock?.lockfileVersion !== 3 ||
		!packages ||
		typeof packages !== "object" ||
		Array.isArray(packages) ||
		JSON.stringify(lock, null, 2) !== content.trim()
	)
		return content;
	for (const entry of Object.values(packages)) {
		const dependencies = entry?.dependencies;
		if (!dependencies || typeof dependencies !== "object") continue;
		for (const [name, version] of Object.entries(dependencies)) {
			if (
				/^@[\w.-]+\/(?:token|password)$/.test(name) &&
				typeof version === "string" &&
				/^[~^]?\d+\.\d+\.\d+$/.test(version) &&
				Object.hasOwn(packages, `node_modules/${name}`)
			) {
				dependencies[name] = { version };
			}
		}
	}
	return JSON.stringify(lock, null, 2);
}

async function inspect(root: string, range?: { base: string; head: string }) {
	try {
		if (process.env.GIT_INDEX_FILE) throw new Error();
		let remaining = 16 * 1024 * 1024;
		let blobBudget = 192 * 1024 * 1024;
		let contentNeedsReview = false;
		const git = async (...args: string[]) => {
			const blob = args[0] === "cat-file" && args[1] === "blob";
			const output = await runProcess(
				"git",
				["--no-replace-objects", ...args],
				{
					cwd: root,
					localGitOnly: true,
					maxBytes: blob
						? Math.min(blobBudget, 16 * 1024 * 1024 - 1)
						: remaining,
					preserveWhitespace: true,
				},
			);
			if (blob) {
				blobBudget -= Buffer.byteLength(output);
				if (blobBudget < 0) throw new Error();
			} else {
				remaining -= Buffer.byteLength(output);
			}
			return output;
		};
		const branch = (await git("branch", "--show-current")).trimEnd();
		const checkout = createHash("sha256").update(resolve(root)).digest("hex");
		const changes = async (records: string) => {
			const entries = records.split("\0");
			if (entries.pop() !== "" || entries.length % 2) throw new Error();
			const files = [];
			for (let i = 0; i < entries.length; i += 2) {
				const [, mode, previous, id, status] = entries[i].split(" ");
				const path = entries[i + 1];
				if (
					!objectId.test(id) ||
					!path ||
					path.includes("\uFFFD") ||
					!["A", "D", "M", "T"].includes(status)
				)
					throw new Error();
				let attachment = mode === "160000" || mode === "120000";
				if (status !== "D" && mode !== "160000") {
					const content = await git("cat-file", "blob", id);
					attachment ||= content.includes("\0") || content.includes("\uFFFD");
					if (
						requiresPublicationReview(
							attachment ? content : sourceText(path, content),
						)
					)
						contentNeedsReview = true;
				}
				files.push({
					attachment: attachment ? `attachment: ${path}` : "",
					id,
					mode,
					path,
					previous,
					status,
				});
			}
			return files;
		};
		if (!range) {
			const identity = async (name: string) =>
				(await git("var", name)).replace(/ \d+ [+-]\d{4}\n?$/, "");
			const author = await identity("GIT_AUTHOR_IDENT");
			const committer = await identity("GIT_COMMITTER_IDENT");
			const files = await changes(await git("diff", "--cached", ...raw, "--"));
			return { author, branch, checkout, committer, contentNeedsReview, files };
		}
		if (
			!objectId.test(range.base) ||
			!objectId.test(range.head) ||
			(await git("rev-parse", "--is-shallow-repository")).trim() !== "false"
		)
			throw new Error();
		const revisions = (
			await git("rev-list", "--reverse", `${range.base}..${range.head}`, "--")
		)
			.trim()
			.split("\n")
			.filter(Boolean);
		const commits = [];
		for (const revision of revisions) {
			if (!objectId.test(revision)) throw new Error();
			const message = await git("cat-file", "commit", revision);
			const files = await changes(
				await git(
					"diff-tree",
					"--root",
					"-r",
					"-m",
					"--no-commit-id",
					...raw,
					revision,
					"--",
				),
			);
			commits.push({ files, message, revision });
		}
		return { branch, ...range, checkout, commits, contentNeedsReview };
	} catch (error) {
		if (error instanceof PublicationError) throw error;
		throw new PublicationError(
			"Cannot inspect the complete Git publication. Check the index, history and size before retrying.",
		);
	}
}

export async function checkCommits(
	root: string,
	base: string,
	head: string,
	reviewed?: string,
	target?: string,
) {
	const publication = await inspect(root, { base, head });
	assertPublishable(
		{ target, ...publication },
		reviewed,
		publication.contentNeedsReview,
	);
}

export async function checkStaged(
	root: string,
	message: string,
	reviewed?: string,
) {
	const publication = await inspect(root);
	assertPublishable(
		{ message, ...publication },
		reviewed,
		publication.contentNeedsReview,
	);
}
