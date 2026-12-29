import { sha } from "@umpire/contracts/contracts";
import type { Nodes } from "mdast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { z } from "zod";
import { verificationPrefix } from "./delivery/pr-checks.mjs";
import { publishedSummaryBase } from "./pr-verification.ts";
import { readBoundedText } from "./project-profile.ts";
import { draft, itemId, TrackingError } from "./tracking-store.ts";

const asset = z
	.string()
	.regex(
		/^https:\/\/github\.com\/user-attachments\/assets\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i,
	);

const manifest = z.strictObject({
	base: sha,
	head: sha,
	id: itemId,
	pr: z.string(),
	revision: z.number().int().positive(),
	uploads: z
		.array(
			z.strictObject({
				path: z
					.string()
					.max(512)
					.regex(
						/^(?:\.\/)?(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:png|jpe?g|gif|webp)$/i,
					),
				url: asset,
			}),
		)
		.min(1)
		.max(50),
});

export type VerifiedUploads = z.infer<typeof manifest>;

export async function readVerifiedAttachments(file: string) {
	try {
		return manifest.parse(JSON.parse(await readBoundedText(file, 64 * 1024)));
	} catch {
		throw new TrackingError(
			"Provide a bounded JSON file with the verified PR, revision and screenshot uploads.",
		);
	}
}

// Only inline image destinations are replaceable, including in comparison tables.
function localImages(body: string) {
	const images: { path: string; start: number; end: number }[] = [];
	function visit(node: Nodes): boolean {
		if (node.type === "imageReference") return false;
		if ("children" in node) {
			return node.children.every(visit);
		} else if (node.type === "image" && !/^https?:\/\//i.test(node.url)) {
			const end = (node.position?.end.offset ?? 0) - 1;
			const start = end - node.url.length;
			if (start < 2 || body.slice(start - 2, end + 1) !== `](${node.url})`)
				return false;
			images.push({ end, path: node.url, start });
		}
		return true;
	}
	return visit(fromMarkdown(body)) ? images : undefined;
}

// Recognise a missing upload map without accepting any provider text or saving a conflict.
export function needsVerifiedUploads(body: string, remote: string) {
	if (body === remote) return false;
	let offset = 0;
	let cursor = 0;
	for (const { path, start, end } of localImages(body) ?? []) {
		const prefix = body.slice(offset, start);
		if (!remote.startsWith(prefix, cursor)) return false;
		cursor += prefix.length;
		const close = remote.indexOf(")", cursor);
		if (close < 0) return false;
		const replacement = remote.slice(cursor, close);
		if (replacement !== path && !asset.safeParse(replacement).success)
			return false;
		cursor = close;
		offset = end;
	}
	return offset > 0 && body.slice(offset) === remote.slice(cursor);
}

export function uploadedBody(
	body: string,
	{ base, head, uploads }: VerifiedUploads,
) {
	if (
		body.includes(verificationPrefix) &&
		publishedSummaryBase(body, head) !== base
	)
		throw new TrackingError(
			"Refresh the verification summary for the selected PR base before binding.",
		);
	const pending = new Map(uploads.map(({ path, url }) => [path, url]));
	if (
		pending.size !== uploads.length ||
		new Set(uploads.map(({ url }) => url.toLowerCase())).size !== uploads.length
	)
		throw new TrackingError(
			"Use a distinct path and GitHub URL for each verified screenshot.",
		);

	let output = "";
	let offset = 0;
	const images = localImages(body);
	if (!images)
		throw new TrackingError(
			"Use simple inline screenshot paths for verified attachments.",
		);
	for (const { path, start, end } of images) {
		const url = pending.get(path);
		if (!url)
			throw new TrackingError(
				"Match each inline screenshot to a verified upload before binding.",
			);
		output += body.slice(offset, start) + url;
		offset = end;
		pending.delete(path);
	}
	if (pending.size)
		throw new TrackingError(
			"The verified uploads do not match the local Markdown images.",
		);
	return draft.shape.body.parse(output + body.slice(offset));
}
