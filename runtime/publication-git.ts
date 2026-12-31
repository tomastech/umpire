import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { type Node, type ParseError, parseTree } from "jsonc-parser";
import { isMap, isScalar, parseDocument } from "yaml";
import { matchesGitHubRemote } from "./github-remote.ts";
import { ProcessFailure, runProcess, runProcessBytes } from "./process.ts";
import {
	assertPublishable,
	PublicationError,
	requiresPublicationReview,
} from "./publication.ts";
import workflowHashes from "./reviewed-workflow.json" with { type: "json" };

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

const reviewedWorkflow = new Map(Object.entries(workflowHashes));
const reviewedWebRTCAssets = new Map([
	[
		"dist/plugin/runtime/sync-guest.js",
		"546902616a6721e32fe6e80858ff42eefb244d9e2ff3ac03daeb8067dea45aed",
	],
	[
		"dist/plugin/runtime/sync-s3nqzq6b.js",
		"1e1c0087283996242d7804addf1f0b3d0aec0db85602ab79333e43b9d4d6e3dc",
	],
	[
		"dist/plugin/runtime/sync-nwhx8fw0.js",
		"2c8849a5511f12f38c9d7819a7924ea61c9760c9f4873331f5ad77c13a06ac5e",
	],
]);
const reviewedVerifyAssets = new Map([
	[
		"dist/plugin/runtime/verify-preview.js",
		"c594ee969c6908c0e2b277c300b1dd0d0d06f46ff63fd3414148eaa72fd8a627",
	],
	[
		"dist/plugin/runtime/verify-recorder.js",
		"874f0827d812fabd56f9bb0eeb6195be7f58eaf7281e5c3f805ab022cecfca22",
	],
	[
		"dist/plugin/runtime/verify.html",
		"e224074a130355a103f76b04681d51394ea44e7c97a0a77b2ca54af2d9fa7c63",
	],
]);

function bundledJavaScript(path: string, content: string) {
	const webRTC = reviewedWebRTCAssets.get(path);
	// These exact SDK builds use key fields, ICE parameters, an X.509
	// classification, a dependency lookup error and empty PEM templates.
	// Keep scanning the field values and the template expressions.
	if (webRTC && createHash("sha256").update(content).digest("hex") === webRTC)
		return content
			.replace(
				/\bsecretKey(?=:[a-zA-Z]{1,2}(?:\.BYTES)?,publicKey:)/g,
				"keyField",
			)
			.replace(/\bpassword(?=:f=""|=f\}\})/g, "iceField")
			.replace(
				/unregistered dependency token(?=: "'\+f\.toString\(\))/g,
				"unregistered dependency",
			)
			.replace(
				/-----BEGIN PRIVATE\x20KEY-----(?=\n\$\{[fK]\.data\.toString\("base64"\)\}|",\.\.\.r\(new Uint8Array\([XA]\),"base64pad"\))/g,
				"PEM template",
			)
			.replace(/\.secret(?==16\]="secret")/g, ".classification");
	const reviewed = reviewedVerifyAssets.get(path);
	if (
		reviewed &&
		createHash("sha256").update(content).digest("hex") === reviewed
	)
		return content
			.replace(
				/(\.hasAttribute\("data-rr-is-password"\)\s*\?\s*)"password"(?=\s*:)/g,
				'$1"inputType"',
			)
			.replace(/\bpassword(?=:\s*(?:true|!0)\s*})/g, "inputMask");
	if (
		/^dist\/plugin\/runtime\/(?:cli|server|scoped-server)\.js$/.test(path) &&
		content.startsWith("#!/usr/bin/env bun\n// @bun\n")
	)
		return content
			.replace(
				/(double: \{\s*type: "number",\s*validate: validateNumber\s*\},\s*)password\x3a true,(?=\s*binary: true\s*\};)/g,
				"$1format: true,",
			)
			.replace(
				/(float:\{type:"number",validate:([\w$]+)\},double:\{type:"number",validate:\2\},)password\x3atrue,(?=binary:true\};[\w$]+\.fastFormats=)/g,
				"$1format:true,",
			);
	// The reviewed SDK contains credential examples and header checks. Hold only
	// these exact bytes for operator review. Scan every changed build normally.
	const digest = reviewedWorkflow.get(path);
	if (digest && createHash("sha256").update(content).digest("hex") === digest)
		return "";
	return content;
}

function bunLockText(content: string) {
	function fields(node?: Node) {
		const result = new Map<string, Node>();
		if (node?.type !== "object") return result;
		for (const { children } of node.children ?? []) {
			const [key, value] = children ?? [];
			if (!value || result.has(key.value)) throw new Error();
			result.set(key.value, value);
		}
		return result;
	}
	try {
		const errors: ParseError[] = [];
		const root = fields(
			parseTree(content, errors, {
				allowTrailingComma: true,
				disallowComments: true,
			}),
		);
		if (
			errors.length ||
			![1, 2, 3].includes(root.get("lockfileVersion")?.value)
		)
			return content;
		const packages = fields(root.get("packages"));
		const resolved = new Map<string, string>();
		for (const [path, entry] of packages) {
			const [id, url, metadata, integrity] = entry.children ?? [];
			if (
				entry.type !== "array" ||
				entry.children?.length !== 4 ||
				id.type !== "string" ||
				url.value !== "" ||
				metadata.type !== "object" ||
				integrity.type !== "string" ||
				!/^sha(?:1|256|384|512)-[\w+/]+=*$/.test(integrity.value)
			)
				continue;
			const name = /^((?:@[\w.-]+\/)?[\w.-]+)@\d+\.\d+\.\d+$/.exec(
				id.value,
			)?.[1];
			if (name && (path === name || path.endsWith(`/${name}`)))
				resolved.set(path, id.value);
		}
		const separators = new Set<number>();
		for (const path of resolved.keys()) {
			const metadata = fields(packages.get(path)?.children?.[2]);
			for (const kind of [
				"dependencies",
				"optionalDependencies",
				"peerDependencies",
			]) {
				for (const [name, version] of fields(metadata.get(kind))) {
					const nested = `${path}/${name}`;
					const target = resolved.get(packages.has(nested) ? nested : name);
					if (
						version.type === "string" &&
						target === `${name}@${version.value}`
					)
						separators.add(content.lastIndexOf(":", version.offset));
				}
			}
		}
		return content.replace(/:/g, (colon, offset) =>
			separators.has(offset) ? " " : colon,
		);
	} catch {
		return content;
	}
}

function sourceText(path: string, content: string) {
	if (/(?:^|\/)bun\.lock$/.test(path)) return bunLockText(content);
	if (/(?:^|\/)package\.json$/.test(path)) {
		return content.replace(
			/("(?:devDependencies|dependencies|peerDependencies|optionalDependencies)"\s*:\s*\{)([^{}]*)(\})/g,
			(_, start, entries, end) =>
				start +
				entries.replace(/(:\s*"[~^]?)10\.\d+\.\d+"/g, '$1version"') +
				end,
		);
	}
	if (path.endsWith(".swift"))
		return content
			.replace(
				/^[ \t]*(?:private )?(?:let|var) token[ \t]*:[ \t]*NSObjectProtocol[ \t]*$/gm,
				(line) => line.replace("token", "observer"),
			)
			.replace(
				/^[ \t]*(?:private )?init\(_ token[ \t]*:[ \t]*NSObjectProtocol\)(?:\s*\{\s*self\.token\s*=\s*token\s*\})?/gm,
				(line) => line.replaceAll("token", "observer"),
			);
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

type CommitRange = { base: string; head: string };
type CombinedReview = { remote: string; target: string };
export type VerifiedDistribution = {
	approval: string;
	tree: string;
	hashes: string[];
};

export function archiveNames(version: string) {
	return ["", "marketplace-", "npm-"].map(
		(prefix) => `umpire-${prefix}${version}.tgz`,
	);
}

export function distributionScope(
	base: string,
	identity: string[],
	source: string,
	tag: string,
	notes: string,
) {
	return {
		base,
		branch: "marketplace",
		files: archiveNames(tag.slice(1)),
		identity,
		notes,
		operation: "publish-verified-release",
		remote: "origin",
		source,
		tag,
		target: "tomastech/umpire",
		workflow: ".github/workflows/release.yml",
	};
}

export type ReleaseReview = {
	tag: string;
	versionBranch?: string;
	attribution?: string;
	expectedHead?: string;
	distribution?: {
		verified?: VerifiedDistribution;
		source: string;
		notes: string;
		files: { name: string; digest: string }[];
	};
};
const fixedDate = /^\d{1,12} [+-]\d{4}$/;
const batchLimit = 16 * 1024 * 1024;

async function* readBlobs(root: string, ids: string[]): AsyncGenerator<string> {
	if (!ids.length) return;
	if (ids.length === 1) {
		yield await runProcess(
			"git",
			["--no-replace-objects", "cat-file", "blob", ids[0]],
			{
				cwd: root,
				localGitOnly: true,
				maxBytes: batchLimit - 1,
				preserveWhitespace: true,
			},
		);
		return;
	}
	let bytes: Buffer;
	try {
		bytes = await runProcessBytes(
			"git",
			["--no-replace-objects", "cat-file", "--batch"],
			{
				cwd: root,
				localGitOnly: true,
				maxBytes: batchLimit,
				stdin: `${ids.join("\n")}\n`,
			},
		);
	} catch (error) {
		if (!(error instanceof ProcessFailure && error.reason === "overflow"))
			throw error;
		const middle = Math.floor(ids.length / 2);
		yield* readBlobs(root, ids.slice(0, middle));
		yield* readBlobs(root, ids.slice(middle));
		return;
	}
	let offset = 0;
	for (const id of ids) {
		const end = bytes.indexOf(10, offset);
		if (end < 0 || end - offset > 96) throw new Error();
		const header = bytes.toString("utf8", offset, end);
		const size = Number(header.split(" ")[2]);
		if (
			!Number.isSafeInteger(size) ||
			size < 0 ||
			header !== `${id} blob ${size}`
		)
			throw new Error();
		offset = end + 1;
		if (bytes[offset + size] !== 10) throw new Error();
		yield bytes.toString("utf8", offset, offset + size);
		offset += size + 1;
	}
	if (offset !== bytes.length) throw new Error();
}

async function inspect(
	root: string,
	locations: string[],
	range?: CommitRange | { base: string; message: string },
	combined?: CombinedReview,
) {
	try {
		if (process.env.GIT_INDEX_FILE) throw new Error();
		let remaining = 16 * 1024 * 1024;
		let blobBudget = 192 * 1024 * 1024;
		let contentNeedsReview = false;
		const git = async (...args: string[]) => {
			const output = await runProcess(
				"git",
				["--no-replace-objects", ...args],
				{
					cwd: root,
					localGitOnly: true,
					maxBytes: remaining,
					preserveWhitespace: true,
				},
			);
			remaining -= Buffer.byteLength(output);
			return output;
		};
		const branch = (await git("branch", "--show-current")).replace(/\n$/, "");
		const checkout = createHash("sha256").update(resolve(root)).digest("hex");
		if (combined) {
			const { target, remote } = combined;
			if (
				!branch ||
				branch.includes("\uFFFD") ||
				!range ||
				!objectId.test(range.base) ||
				!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(remote) ||
				(await git("rev-parse", "--is-shallow-repository")).trim() !==
					"false" ||
				(await git("rev-parse", "HEAD")).trim() !==
					("head" in range ? range.head : range.base) ||
				!matchesGitHubRemote(
					target,
					(await git("remote", "get-url", "--all", remote)).replace(/\n$/, ""),
					(await git("remote", "get-url", "--push", "--all", remote)).replace(
						/\n$/,
						"",
					),
				)
			)
				throw new PublicationError(
					"Combined review requires the current branch, exact revision and matching GitHub fetch and push remote.",
				);
		}
		const changes = async (records: string, source = "staged") => {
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
				const attachment = mode === "160000" || mode === "120000";
				files.push({
					attachment: attachment ? `attachment: ${path}` : "",
					id,
					mode,
					path,
					previous,
					status,
				});
			}
			const blobs = files.filter(
				({ status, mode }) => status !== "D" && mode !== "160000",
			);
			let index = 0;
			for await (const content of readBlobs(
				root,
				blobs.map((file) => file.id),
			)) {
				if (blobBudget <= 0) throw new Error();
				blobBudget -= Buffer.byteLength(content);
				if (blobBudget < 0) throw new Error();
				const file = blobs[index++];
				if (content.includes("\0") || content.includes("\uFFFD"))
					file.attachment = `attachment: ${file.path}`;
				const inspected = file.attachment
					? content
					: bundledJavaScript(file.path, content);
				if (inspected !== content) contentNeedsReview = true;
				if (
					requiresPublicationReview(
						file.attachment ? content : sourceText(file.path, inspected),
						locations,
						`${source} blob ${file.id}`,
					)
				)
					contentNeedsReview = true;
			}
			return files;
		};
		if (range && "message" in range) {
			const { base, message } = range;
			if (
				!fixedDate.test(process.env.GIT_AUTHOR_DATE ?? "") ||
				!fixedDate.test(process.env.GIT_COMMITTER_DATE ?? "") ||
				!message.trim() ||
				message.includes("\0") ||
				message.includes("\uFFFD")
			)
				throw new PublicationError(
					"Set fixed Git author and committer dates and supply a UTF-8 message for combined review.",
				);
			// Predict the ordinary single-parent commit without creating it or skipping hooks.
			const tree = (await git("write-tree")).trim();
			const text = [
				`tree ${tree}`,
				`parent ${base}`,
				`author ${(await git("var", "GIT_AUTHOR_IDENT")).trimEnd()}`,
				`committer ${(await git("var", "GIT_COMMITTER_IDENT")).trimEnd()}`,
				"",
				message.endsWith("\n") ? message : `${message}\n`,
			].join("\n");
			const head = await runProcess(
				"git",
				["--no-replace-objects", "hash-object", "-t", "commit", "--stdin"],
				{ cwd: root, localGitOnly: true, maxBytes: 1024, stdin: text },
			);
			if (!objectId.test(head)) throw new Error();
			const files = await changes(
				await git(
					"diff-tree",
					"-r",
					"--no-commit-id",
					...raw,
					base,
					tree,
					"--",
				),
			);
			const commits = [{ files, message: text, revision: head }];
			return { base, branch, checkout, commits, contentNeedsReview, head };
		}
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
			range.base.length !== range.head.length ||
			(await git("rev-parse", "--is-shallow-repository")).trim() !== "false" ||
			(await git("rev-parse", "--verify", `${range.head}^{commit}`)).trim() !==
				range.head
		)
			throw new Error();
		const initial =
			range.base === (await git("hash-object", "-t", "tree", "--stdin")).trim();
		if (
			!initial &&
			(await git("rev-parse", "--verify", `${range.base}^{commit}`)).trim() !==
				range.base
		)
			throw new Error();
		const revisions = (
			await git(
				"rev-list",
				"--reverse",
				initial ? range.head : `${range.base}..${range.head}`,
				"--",
			)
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
				`commit ${revision}`,
			);
			commits.push({ files, message, revision });
		}
		if (combined) {
			const headers = commits[0]?.message.split("\n", 3);
			if (
				commits.length !== 1 ||
				headers?.[1] !== `parent ${range.base}` ||
				!headers[2]?.startsWith("author ")
			)
				throw new PublicationError(
					"Combined review requires one commit on the exact approved parent.",
				);
		}
		return { branch, ...range, checkout, commits, contentNeedsReview };
	} catch (error) {
		if (error instanceof PublicationError) throw error;
		throw new PublicationError(
			"Cannot inspect the complete Git publication. Check the index, history and size before retrying.",
		);
	}
}

function attributionScope(
	destination: CombinedReview,
	branch: string,
	tag: string,
	tree: string,
	message: string,
) {
	const headers = message.split("\n");
	const identity = headers.slice(2, 4).map((header, i) => {
		const match = /^(author|committer) (.+ <[^<>]+>) \d+ [+-]\d{4}$/.exec(
			header,
		);
		if (!match || match[1] !== ["author", "committer"][i])
			throw new PublicationError("Use standard Git attribution for a release.");
		return match[2];
	});
	return createHash("sha256")
		.update(
			JSON.stringify({
				branch,
				identity,
				operation: "version-attribution",
				remote: destination.remote,
				tag,
				target: destination.target,
				tree,
			}),
		)
		.digest("hex");
}

export async function checkCommitAndPush(
	root: string,
	range: CommitRange | { base: string; message: string },
	destination: CombinedReview,
	reviewed?: string,
	release?: ReleaseReview,
) {
	const locations: string[] = [];
	const { base, branch, checkout, commits, contentNeedsReview, head } =
		await inspect(root, locations, range, destination);
	if (!commits || !base || !head || commits.length !== 1)
		throw new PublicationError("Require one complete Git revision.");
	const commit = commits[0];
	const attribution = requiresPublicationReview(
		commit.message.split("\n").slice(2, 4),
	);
	let summary =
		"Commit and push. " +
		(attribution ? "Git attribution needs review. " : "") +
		(contentNeedsReview ? "Changed files need review. " : "");
	let scope: string | undefined;
	if (release) {
		const {
			tag,
			versionBranch,
			attribution: approval,
			expectedHead,
			distribution,
		} = release;
		if (!/^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(tag))
			throw new PublicationError("Supply a stable release tag.");
		if (distribution) {
			if (branch !== "marketplace" || !objectId.test(distribution.source))
				throw new PublicationError(
					"Select the marketplace branch and exact source revision.",
				);
			const { verified, files, notes, source } = distribution;
			if (verified) {
				const headers = commit.message.split("\n");
				const identity = headers.slice(2, 4).map((header, i) => {
					const name = i === 0 ? "author " : "committer ";
					if (!header.startsWith(name))
						throw new PublicationError("Unexpected marketplace attribution.");
					return header.slice(name.length).replace(/ \d+ [+-]\d{4}$/, "");
				});
				const intent = distributionScope(base, identity, source, tag, notes);
				requiresPublicationReview(
					{ commits, destination, distribution },
					locations,
				);
				if (
					locations.length ||
					destination.target !== intent.target ||
					destination.remote !== intent.remote ||
					headers[0] !== `tree ${verified.tree}` ||
					headers.slice(4).join("\n") !==
						`\nchore(release): package Umpire ${tag.slice(1)}\n` ||
					files.length !== intent.files.length ||
					files.some(
						(file, i) =>
							file.name !== `attachment: ${intent.files[i]}` ||
							file.digest !== verified.hashes[i],
					)
				)
					throw new PublicationError(
						"Unexpected distribution content. Review the exact release instead.",
					);
				assertPublishable(intent, verified.approval, true);
				return { expectedHead: head };
			}
			summary +=
				"Release " +
				tag +
				" includes the marketplace commit, notes and " +
				distribution.files.length +
				" attachments. ";
		} else if (versionBranch) {
			if (
				!/^[a-zA-Z0-9][a-zA-Z0-9._/-]{0,199}$/.test(versionBranch) ||
				versionBranch === branch
			)
				throw new PublicationError("Select a distinct version branch.");
			const tree = commit.message.split("\n")[0].slice(5);
			scope = attributionScope(
				destination,
				versionBranch,
				tag,
				tree,
				commit.message,
			);
			summary +=
				"Release " +
				tag +
				". Separate version-only attribution digest " +
				scope +
				". ";
		} else if (approval) {
			requiresPublicationReview({ commits, destination });
			const git = (...args: string[]) =>
				runProcess("git", ["--no-replace-objects", ...args], {
					cwd: root,
					localGitOnly: true,
					maxBytes: 1024 * 1024,
					preserveWhitespace: true,
				});
			const tree = (await git("rev-parse", `${base}^{tree}`)).trim();
			const [file] = commit.files;
			const body = commit.message.split("\n").slice(4).join("\n");
			if (
				reviewed ||
				approval !==
					attributionScope(destination, branch, tag, tree, commit.message) ||
				contentNeedsReview ||
				commit.files.length !== 1 ||
				file.path !== "package.json" ||
				file.status !== "M" ||
				file.mode !== "100644" ||
				file.attachment ||
				body !== `\nchore(release): bump Umpire to ${tag.slice(1)}\n` ||
				("head" in range ? expectedHead !== head : expectedHead !== undefined)
			)
				throw new PublicationError(
					"Version approval does not match. Review the exact release change.",
				);
			const previous = await git("show", `${base}:package.json`);
			const current = await git("cat-file", "blob", file.id);
			const original = JSON.parse(previous).version;
			if (
				!/^(\d+\.){2}\d+$/.test(original) ||
				original === tag.slice(1) ||
				JSON.parse(current).version !== tag.slice(1) ||
				previous.replace(
					/("version"\s*:\s*")\d+\.\d+\.\d+"/,
					`$1${tag.slice(1)}"`,
				) !== current ||
				(await git("ls-tree", base, "--", "package.json")).split(" ")[0] !==
					file.mode
			)
				throw new PublicationError(
					"Expected only the approved package version change.",
				);
			return { expectedHead: head };
		} else
			throw new PublicationError(
				"Select a version branch, attribution approval or distribution.",
			);
	}
	assertPublishable(
		{
			...(release ? { release, scope } : {}),
			base,
			branch,
			checkout,
			commits,
			contentNeedsReview,
			head,
			operation: "commit-and-push",
			remote: destination.remote,
			target: destination.target,
		},
		reviewed,
		contentNeedsReview || reviewed !== undefined || Boolean(release),
		locations,
		summary,
	);
}

export async function checkCommits(
	root: string,
	base: string,
	head: string,
	reviewed?: string,
	target?: string,
) {
	const locations: string[] = [];
	const publication = await inspect(root, locations, { base, head });
	assertPublishable(
		{ target, ...publication },
		reviewed,
		publication.contentNeedsReview,
		locations,
	);
}

export async function checkStaged(
	root: string,
	message: string,
	reviewed?: string,
) {
	const locations: string[] = [];
	const publication = await inspect(root, locations);
	assertPublishable(
		{ message, ...publication },
		reviewed,
		publication.contentNeedsReview,
		locations,
	);
}
