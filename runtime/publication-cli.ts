import { createHash } from "node:crypto";
import { basename, isAbsolute } from "node:path";
import { parseArgs } from "node:util";
import { readBoundedBytes, readBoundedText } from "./project-profile.ts";
import {
	assertPublishable,
	PublicationError,
	requiresPublicationReview,
} from "./publication.ts";
import { checkCommits, checkStaged } from "./publication-git.ts";

export async function publicationCheck(args: string[]) {
	const { values } = parseArgs({
		args,
		options: {
			attachment: { multiple: true, type: "string" },
			base: { type: "string" },
			head: { type: "string" },
			"message-file": { type: "string" },
			reviewed: { type: "string" },
			root: { type: "string" },
			staged: { type: "boolean" },
			target: { type: "string" },
		},
	});
	const { base, head, root, staged, target, reviewed, attachment } = values;
	const path = values["message-file"];
	const usage = new PublicationError(
		"Select a message file and target, a staged message and root, or a commit range, root and target. Use absolute paths.",
	);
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
	const files = [];
	const locations: string[] = [];
	let remaining = 64 * 1024 * 1024;
	let contentNeedsReview = false;
	for (const file of attachment ?? []) {
		if (!isAbsolute(file)) throw usage;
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
	assertPublishable(
		{ files, message, target },
		reviewed,
		contentNeedsReview,
		locations,
	);
}
