import { createHash } from "node:crypto";
import { basename, isAbsolute } from "node:path";
import { parseArgs } from "node:util";
import { readBoundedBytes, readBoundedText } from "./project-profile.ts";
import {
	assertPublishable,
	PublicationError,
	requiresPublicationReview,
} from "./publication.ts";
import {
	checkCommitAndPush,
	checkCommits,
	checkStaged,
	type VerifiedDistribution,
} from "./publication-git.ts";

export async function publicationCheck(
	args: string[],
	verified?: VerifiedDistribution,
) {
	const { values } = parseArgs({
		args,
		options: {
			attachment: { multiple: true, type: "string" },
			"attribution-review": { type: "string" },
			base: { type: "string" },
			"commit-and-push": { type: "boolean" },
			"expected-head": { type: "string" },
			head: { type: "string" },
			"message-file": { type: "string" },
			"notes-file": { type: "string" },
			release: { type: "string" },
			remote: { type: "string" },
			reviewed: { type: "string" },
			root: { type: "string" },
			source: { type: "string" },
			staged: { type: "boolean" },
			target: { type: "string" },
			"version-branch": { type: "string" },
		},
	});
	const { base, head, root, staged, target, reviewed, attachment, remote } =
		values;
	const path = values["message-file"];
	const usage = new PublicationError(
		"Select a message file and target, a staged message and root, or a commit range, root and target. Use absolute paths.",
	);
	const {
		release: tag,
		source,
		"notes-file": notes,
		"version-branch": versionBranch,
		"attribution-review": attribution,
		"expected-head": expectedHead,
	} = values;
	if (
		[tag, source, notes, versionBranch, attribution, expectedHead].some(
			(v) => v !== undefined,
		) &&
		(!tag || !values["commit-and-push"])
	)
		throw usage;
	if (
		tag &&
		([source, versionBranch, attribution].filter(Boolean).length !== 1 ||
			Boolean(source) !== Boolean(notes) ||
			Boolean(notes) !== Boolean(attachment) ||
			(expectedHead && !attribution))
	)
		throw usage;
	if (values["commit-and-push"]) {
		if (
			!base ||
			!root ||
			!isAbsolute(root) ||
			!target ||
			!remote ||
			(attachment && !tag)
		)
			throw new PublicationError(
				"Combined review needs --root ABS, --base SHA, --target OWNER/REPO and --remote NAME.",
			);
		const destination = { remote, target };
		if (notes && !isAbsolute(notes)) throw usage;
		let distribution:
			| {
					files: Awaited<ReturnType<typeof readAttachments>>["files"];
					verified?: VerifiedDistribution;
					notes: string;
					source: string;
			  }
			| undefined;
		if (source && notes && attachment) {
			const text = (await readBoundedBytes(notes, 1024 * 1024)).toString(
				"utf8",
			);
			if (!text.trim() || text.includes("\uFFFD"))
				throw new PublicationError("Use nonempty UTF-8 release notes.");
			distribution = {
				files: (await readAttachments(attachment, [])).files,
				notes: text,
				source,
				verified,
			};
		}
		const release = tag
			? { attribution, distribution, expectedHead, tag, versionBranch }
			: undefined;
		if (staged && path && isAbsolute(path) && !head) {
			const message = await readBoundedText(path, 1024 * 1024);
			return checkCommitAndPush(
				root,
				{ base, message },
				destination,
				reviewed,
				release,
			);
		}
		if (head && !staged && !path)
			return checkCommitAndPush(
				root,
				{ base, head },
				destination,
				reviewed,
				release,
			);
		throw usage;
	}
	if (remote !== undefined) throw usage;
	if (base || head) {
		if (
			!base ||
			!head ||
			!root ||
			!isAbsolute(root) ||
			!target ||
			staged ||
			path ||
			attachment
		)
			throw usage;
		return checkCommits(root, base, head, reviewed, target);
	}
	if (!path || !isAbsolute(path)) throw usage;
	const message = await readBoundedText(path, 1024 * 1024);
	if (staged) {
		if (!root || !isAbsolute(root) || target || attachment) throw usage;
		return checkStaged(root, message, reviewed);
	}
	if (!target || root) throw usage;
	const locations: string[] = [];
	const { files, contentNeedsReview } = await readAttachments(
		attachment ?? [],
		locations,
	);
	assertPublishable(
		{ files, message, target },
		reviewed,
		contentNeedsReview,
		locations,
		files.length
			? `Review the message and ${files.length} attachments. `
			: "Review the message. ",
	);
}

async function readAttachments(attachment: string[], locations: string[]) {
	const files = [];
	let remaining = 64 * 1024 * 1024;
	let contentNeedsReview = false;
	for (const file of attachment ?? []) {
		if (!isAbsolute(file))
			throw new PublicationError("Use absolute attachment paths.");
		const bytes = await readBoundedBytes(
			file,
			Math.min(remaining, 16 * 1024 * 1024),
		);
		remaining -= bytes.length;
		if (
			requiresPublicationReview(
				bytes.toString("utf8"),
				locations,
				`attachment ${files.length + 1}`,
			)
		)
			contentNeedsReview = true;
		files.push({
			digest: createHash("sha256").update(bytes).digest("hex"),
			name: `attachment: ${basename(file)}`,
		});
	}
	return { contentNeedsReview, files };
}
