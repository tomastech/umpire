import { stat, unlink } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { checkpoints, type WebGuide } from "@umpire/contracts/web-guide";
import {
	type Finding,
	type InspectRequest,
	type RetainedFinding,
	retainedFinding,
} from "@umpire/contracts/web-guide-inspect";
import { z } from "zod";
import { readBoundedText } from "./project-profile.ts";
import { type openLibrary, safeText } from "./verification-library.ts";
import { withReviewLock, writePrivate } from "./web-guide-session.ts";

const limit = 64 * 1024 * 1024;
const saved = z.array(retainedFinding).max(64);

function png(data: Finding) {
	const bytes = Buffer.from(data.screenshot, "base64");
	if (
		bytes.length < 68 ||
		bytes.toString("hex", 0, 16) !== "89504e470d0a1a0a0000000d49484452" ||
		bytes.readUInt32BE(16) !== data.width ||
		bytes.readUInt32BE(20) !== data.height ||
		bytes.subarray(-12).toString("hex") !== "0000000049454e44ae426082"
	)
		throw new Error("Invalid screenshot");
	return bytes;
}

export function reviewFindings(
	file: string,
	guide: WebGuide,
	library: Awaited<ReturnType<typeof openLibrary>>,
	source: string,
	days: number,
	guideId = guide.guideId,
) {
	const path = `${file}.findings`;
	async function write(entries: RetainedFinding[]) {
		if (!entries.length) return unlink(path);
		if (
			entries.length > 64 ||
			Buffer.byteLength(JSON.stringify(entries)) > limit
		)
			throw new Error("Finding storage full");
		await writePrivate(path, entries);
	}
	async function load() {
		let records: RetainedFinding[];
		try {
			const { size } = await stat(path);
			records = saved.parse(
				JSON.parse(await readBoundedText(path, Math.min(size, limit))),
			);
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
			throw e;
		}
		const fresh = records.filter(
			(r) => Date.now() - Date.parse(r.created) < days * 86_400_000,
		);
		if (fresh.length !== records.length) await write(fresh);
		return fresh;
	}
	function point(input: Finding) {
		const match = checkpoints(guide).find(
			(c) => c.observation.id === input.check,
		);
		if (
			!match ||
			![match.journey.route, ...match.journey.steps.map((s) => s.route)].some(
				(route) =>
					route &&
					new URL(route, guide.preview.origin).pathname === input.pathname,
			)
		)
			throw new Error("Unrelated checkpoint");
		return match;
	}
	return {
		handle: (req: Exclude<InspectRequest, { action: "freeze" }>) =>
			withReviewLock(path, async () => {
				const entries = await load();
				if (req.action === "findings")
					return entries.map(
						({ created, task, data: { id, note, separate } }) => ({
							created,
							id,
							note,
							separate,
							task,
						}),
					);
				if (req.action === "save-finding") {
					const { data } = req;
					point(data);
					png(data);
					safeText(JSON.stringify({ ...data, screenshot: undefined }));
					const existing = entries.find((r) => r.data.id === data.id);
					if (existing) {
						if (!isDeepStrictEqual(data, existing.data))
							throw new Error("Duplicate finding");
						return { id: data.id };
					}
					entries.unshift({ created: new Date().toISOString(), data });
					await write(entries);
					return { id: data.id };
				}
				const entry = entries.find((r) => r.data.id === req.id);
				if (!entry) throw new Error("Unknown finding");
				if (req.action === "remove-finding") {
					await write(entries.filter((r) => r !== entry));
					return {};
				}
				if (req.action === "get-finding") return entry;
				if (entry.task) return entry.task;
				const { data } = entry;
				const { journey, observation } = point(data);
				const { rect, role, label, testId } = data.pin;
				const title = `Regression · ${data.note.replace(/\s+/gu, " ")}`
					.slice(0, 156)
					.trim();
				const body = [
					data.note,
					"Steps to reproduce",
					data.steps,
					"Visual evidence",
					`Pin 1 · ${role} · ${label}${testId ? ` · test ID ${testId}` : ""}`,
					`Position ${Math.round(rect.x)}, ${Math.round(rect.y)} · ${Math.round(rect.width)} × ${Math.round(rect.height)} px`,
					`${data.pathname} · ${data.width} × ${data.height} · ${guide.environment}`,
					`${guide.repo} · ${guide.role} · ${guide.fixture}`,
					`Build ${guide.head}`,
					`${data.separate ? "Separate finding" : "Related check"} · ${journey.test} · ${observation.question}`,
					`Source U-${source.slice(0, 8).toUpperCase()} · ${data.exploring ? "Exploration" : "Guided review"} · ${entry.created}`,
					`Guide ${guide.guideId} · Check ${data.check} · Finding ${data.id}`,
				].join("\n\n");
				entry.task = await library.createRegressionTask({
					body,
					id: data.id,
					recipe: {
						atResult: data.atResult ?? true,
						build: guide.head,
						check: data.check,
						exploring: data.exploring,
						guideId,
						height: data.height,
						pathname: data.pathname,
						pin: data.pin,
						separate: data.separate,
						width: data.width,
					},
					screenshot: png(data),
					separate: data.separate,
					source,
					title,
				});
				await write(entries);
				return entry.task;
			}),
		prune: () =>
			withReviewLock(path, async () => {
				await load();
			}),
	};
}
