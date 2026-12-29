import { realpath } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import { checkpoints, type WebGuide } from "@umpire/contracts/web-guide";
import { z } from "zod";
import {
	TrackingError,
	trackingPath,
	trackingSource,
} from "../tracking-database.ts";
import { humanCreator } from "../tracking-identity.ts";
import { TrackingStore } from "../tracking-store.ts";
import { readLibrary } from "../verification-library.ts";
import { authorRequest, ReviewLedger, type ReviewSource } from "./review.ts";

export function projectReview(
	task: { id: string; title: string; revision: number },
	guide: WebGuide,
	summary: string,
): ReviewSource {
	if (guide.authentication)
		throw new TrackingError("Private verification cannot be shared.");
	return {
		content: {
			build: guide.head,
			criteria: checkpoints(guide).map(({ observation }, i) => ({
				criterion: `c${i + 1}`,
				expected: observation.question,
			})),
			snapshot: task.revision,
			summary,
			title: task.title,
		},
		guideId: guide.guideId,
		task: task.id,
	};
}

export async function reviewAuthor(
	root: string,
	origin: string,
	link: (token: string) => string,
	readOnly = false,
) {
	const { primary, git } = await trackingSource(root);
	const actor = await humanCreator(primary, git);
	const store = await TrackingStore.openReadOnly(primary);
	if (!store) throw new TrackingError("Select an existing Umpire project.");
	const library = await readLibrary(primary).catch((error) => {
		store.close();
		throw error;
	});
	if (!library) {
		store.close();
		throw new TrackingError("Save a verification first.");
	}
	const ledger = await (async () => {
		try {
			return new ReviewLedger(
				join(dirname(await trackingPath(primary)), "peer-reviews.sqlite"),
				Date.now,
				origin,
				readOnly,
			);
		} catch (error) {
			store.close();
			library.close();
			throw error;
		}
	})();
	const resolve = (
		task: string,
		guideId: string,
		summary: string,
		latest: boolean,
	) => {
		const item = store.get(task);
		const found = library?.list(task).find((e) => e.guideId === guideId);
		if (
			!found ||
			item.kind !== "issue" ||
			!store.access(task, actor).canEdit ||
			!library
		)
			throw new TrackingError("Choose a guide on your own task.");
		if (latest && (!found.latest || item.state !== "open"))
			throw new TrackingError("Choose a current verification on an open task.");
		return {
			current: found.latest && item.state === "open",
			source: projectReview(item, library.guide(guideId), summary),
		};
	};
	return {
		close() {
			store.close();
			library.close();
			ledger.close();
		},
		command(task: string, guideId: string, payload: unknown) {
			z.uuid().parse(task);
			z.string()
				.regex(/^[a-f0-9]{64}$/)
				.parse(guideId);
			const cmd = authorRequest.parse(payload);
			const { source, current } = resolve(
				task,
				guideId,
				"summary" in cmd ? cmd.summary : "",
				cmd.action === "issue" || cmd.action === "preview",
			);
			switch (cmd.action) {
				case "preview":
					return ledger.preview(source, origin);
				case "issue": {
					const result = ledger.issue(source, origin, cmd.expires, cmd.digest);
					try {
						return {
							expires: result.expires,
							review: result.review,
							url: link(result.token),
						};
					} catch (error) {
						ledger.revoke(task, guideId, result.review);
						throw error;
					}
				}
				case "inbox":
					return ledger.inbox(
						task,
						guideId,
						current ? source.content.snapshot : undefined,
					);
				case "revoke":
					return ledger.revoke(task, guideId, cmd.review);
			}
		},
		exchange: (raw: string) =>
			ledger.exchange(raw, async (task, id) => {
				const found = resolve(task, id, "", false);
				return found.current ? found.source.content.snapshot : null;
			}),
	};
}
export type ReviewAuthor = Awaited<ReturnType<typeof reviewAuthor>>;

export const feedbackSelection = z.strictObject({
	guide: z.string().regex(/^[a-f0-9]{64}$/),
	task: z.uuid(),
});

export async function localFeedback(
	root: string,
	input: unknown,
	review?: string,
) {
	if (
		!isAbsolute(root) ||
		(review === undefined && process.env.UMPIRE_SYNC_DISABLED === "1")
	)
		throw new TrackingError("Select an enabled local project.");
	const { task, guide } = feedbackSelection.parse(input);
	const desk = await reviewAuthor(
		await realpath(root),
		"",
		() => {
			throw Error("Link creation requires a dashboard preview.");
		},
		review === undefined,
	);
	try {
		return desk.command(
			task,
			guide,
			review === undefined ? { action: "inbox" } : { action: "revoke", review },
		);
	} finally {
		desk.close();
	}
}
