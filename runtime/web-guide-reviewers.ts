import { randomUUID, timingSafeEqual } from "node:crypto";
import { realpath, stat } from "node:fs/promises";
import { resolve as absolute, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
	canApproveNative,
	checkpoints,
	type GuideSession,
	guideSession,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import {
	type ReviewSummary,
	reviewerName,
	reviewSubmission,
} from "@umpire/contracts/web-guide-reviewers";
import { z } from "zod";
import { readBoundedText } from "./project-profile.ts";
import { fingerprint } from "./store.ts";
import { TrackingError } from "./tracking-store.ts";
import { withReviewLock, writePrivate } from "./web-guide-session.ts";

const lifetime = 7 * 86400000;
const token = z.union([z.uuidv4(), z.string().regex(/^[0-9a-f]{64}$/)]);

const configuration = z
	.strictObject({
		required: z.number().int().positive(),
		reviewers: z
			.array(z.strictObject({ name: reviewerName, token }))
			.min(1)
			.max(16),
	})
	.refine(
		({ required, reviewers }) =>
			required <= reviewers.length &&
			new Set(reviewers.map((r) => r.name.toLowerCase())).size ===
				reviewers.length &&
			new Set(reviewers.map((r) => r.token.toLowerCase())).size ===
				reviewers.length,
	);

async function roster(path: string) {
	try {
		const info = await stat(path);
		if (
			!info.isFile() ||
			info.nlink !== 1 ||
			(await realpath(path)) !== absolute(path) ||
			(process.platform !== "win32" &&
				((info.mode & 0o777) !== 0o600 || info.uid !== process.getuid?.()))
		)
			throw new Error();
		return configuration.parse(JSON.parse(await readBoundedText(path, 16384)));
	} catch {
		throw new TrackingError(
			"Use a private 0600 reviewer file with a valid approval threshold, distinct names and individual random UUID v4 or 64-digit hex credentials.",
		);
	}
}

export type Reviewer = {
	id: string;
	name: string;
	file: string;
	named: boolean;
};
const ledger = z.strictObject({
	guests: z
		.array(
			z.strictObject({
				createdAt: z.iso.datetime(),
				id: z.string().regex(/^[a-f0-9]{64}$/),
			}),
		)
		.max(16),
	scope: z.string(),
	submissions: z
		.array(
			z.strictObject({
				expiresAt: z.iso.datetime(),
				result: reviewSubmission,
			}),
		)
		.max(17),
});

export async function createReviewers(
	guide: WebGuide,
	dir: string,
	configFile?: string,
) {
	const config =
		configFile === undefined ? undefined : await roster(configFile);
	const configured = !!config;
	const required = config?.required ?? 0;
	const { guideId } = guide;
	const scope = fingerprint([
		guideId,
		required,
		config?.reviewers.map((r) => fingerprint(r)).sort(),
	]);
	const path = join(dir, `${scope}.reviews.json`);
	const stateFile = (id: string) =>
		join(dir, id === "local" ? `${guideId}.json` : `${guideId}.${id}.json`);
	const tokenId = (token: string) => fingerprint([scope, token]);
	const members = config?.reviewers.map(({ name, token }) => ({
		id: tokenId(token),
		name,
	}));
	const ids = checkpoints(guide).map((c) => c.observation.id);
	async function read() {
		let book: z.infer<typeof ledger>;
		try {
			book = ledger.parse(
				JSON.parse(await readBoundedText(path, 2 * 1024 * 1024)),
			);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
			book = { guests: [], scope, submissions: [] };
		}
		const now = Date.now();
		if (
			book.scope !== scope ||
			book.submissions.some(
				({ result }) =>
					result.named !== configured ||
					(members &&
						!members.some(
							(m) => m.id === result.id && m.name === result.name,
						)) ||
					result.approved !== (result.approval?.guideId === guideId) ||
					result.approved !==
						result.decisions.every((d) => d.verdict === "confirm") ||
					Date.parse(result.submittedAt) > now,
			) ||
			new Set(book.submissions.map((s) => s.result.id)).size !==
				book.submissions.length
		)
			throw new TrackingError("Review history does not match this guide.");
		book.submissions = book.submissions.filter(
			(s) => Date.parse(s.expiresAt) > now,
		);
		book.guests = book.guests.filter(
			(g) =>
				now - Date.parse(g.createdAt) < lifetime ||
				book.submissions.some((s) => s.result.id === g.id),
		);
		return book;
	}

	async function resolve(supplied?: string): Promise<Reviewer> {
		if (!configured && (supplied === undefined || supplied === ""))
			return {
				file: stateFile("local"),
				id: "local",
				name: "Local review",
				named: false,
			};
		if (supplied && token.safeParse(supplied).success) {
			const id = tokenId(supplied);
			const item = members?.find((m) =>
				timingSafeEqual(Buffer.from(m.id), Buffer.from(id)),
			);
			if (item) return { ...item, file: stateFile(id), named: true };
			if (!configured && (await read()).guests.some((g) => g.id === id))
				return {
					file: stateFile(id),
					id,
					name: `Independent ${id.slice(0, 6)}`,
					named: false,
				};
		}
		throw new TrackingError("Enter your private reviewer code.");
	}
	async function independent() {
		if (configured)
			throw new TrackingError("Each reviewer must use their own code.");
		const token = randomUUID();
		await withReviewLock(path, async () => {
			const book = await read();
			if (book.guests.length >= 16)
				throw new TrackingError(
					"This guide already has 16 active independent reviews.",
				);
			book.guests.push({
				createdAt: new Date().toISOString(),
				id: tokenId(token),
			});
			await writePrivate(path, book);
		});
		return token;
	}
	async function summary({
		id,
		name,
		named,
	}: Reviewer): Promise<ReviewSummary> {
		const { submissions } = await read();
		const submitted = submissions.some((s) => s.result.id === id);
		const reviews = submitted ? submissions.map((s) => s.result) : [];
		const approvals = reviews.filter((r) => r.approved && r.named).length;
		return {
			approvals,
			approved:
				configured && approvals >= required && reviews.every((r) => r.approved),
			configured,
			id,
			name,
			named,
			required,
			reviews,
			submitted,
		};
	}

	async function submit(
		reviewer: Reviewer,
		state: GuideSession,
		share: boolean,
		evidence: string[] = [],
	) {
		const { id, file, name, named } = reviewer;
		await withReviewLock(file, async () => {
			const saved = guideSession.parse(
				JSON.parse(await readBoundedText(file, 1024 * 1024)),
			);
			const { approval, decisions } = saved;
			const now = Date.now();
			const fresh = (at: string) =>
				Date.parse(at) <= now && now - Date.parse(at) < lifetime;
			const remaining = new Set(ids);
			if (
				!isDeepStrictEqual(saved, JSON.parse(JSON.stringify(state))) ||
				saved.guideId !== guideId ||
				!ids.length ||
				decisions.length !== ids.length ||
				decisions.some(
					(d) =>
						!remaining.delete(d.observationId) ||
						d.mode !== "native" ||
						d.actual !== "unverified" ||
						d.verdict === "pending" ||
						d.attemptId ||
						!fresh(d.observedAt),
				)
			)
				throw new TrackingError(
					"Complete each live check before submitting this review.",
				);
			const checked = approval && Date.parse(approval.checkedAt);
			if (
				approval
					? approval.guideId !== guideId ||
						!canApproveNative(guide, decisions) ||
						!fresh(approval.approvedAt) ||
						!fresh(approval.checkedAt) ||
						Date.parse(approval.approvedAt) < Date.parse(approval.checkedAt) ||
						Date.parse(approval.approvedAt) - Date.parse(approval.checkedAt) >
							30 * 60000 ||
						decisions.some(
							(d) => Date.parse(d.observedAt) > Date.parse(approval.approvedAt),
						)
					: !decisions.some((d) => d.verdict === "reject")
			)
				throw new TrackingError(
					"Approve this review with a fresh Playwright pass first.",
				);
			const result = reviewSubmission.parse({
				approval,
				approved: !!approval,
				decisions: decisions.map(({ observationId, verdict }) => ({
					observationId,
					verdict,
				})),
				evidence: share ? [...new Set(evidence)] : [],
				id,
				name,
				named,
				shared: share && evidence.length > 0,
				submittedAt: new Date(now).toISOString(),
			});
			const oldest = Math.min(
				checked ?? now,
				...decisions.map((d) => Date.parse(d.observedAt)),
			);
			await withReviewLock(path, async () => {
				const book = await read();
				if (book.submissions.some((s) => s.result.id === id))
					throw new TrackingError("This review was already submitted.");
				if (
					approval &&
					book.submissions.some(
						(s) => s.result.approval?.attemptId === approval.attemptId,
					)
				)
					throw new TrackingError(
						"Verify independently with a separate Playwright run.",
					);
				book.submissions.push({
					expiresAt: new Date(oldest + lifetime).toISOString(),
					result,
				});
				await writePrivate(path, book);
			});
		});
		return summary(reviewer);
	}
	async function sharedFile(reviewer: Reviewer, id: string) {
		const other = (await summary(reviewer)).reviews.find(
			(r) => r.id === id && r.shared,
		);
		if (!other)
			throw new TrackingError(
				"Only shared recordings from completed reviews are available.",
			);
		return { evidence: other.evidence, file: stateFile(other.id) };
	}
	return { configured, independent, resolve, sharedFile, submit, summary };
}
