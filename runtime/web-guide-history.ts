import { unlink } from "node:fs/promises";
import type { WebGuide } from "@umpire/contracts/web-guide";
import {
	clip,
	type History,
	type HistoryRequest,
	historySchema,
	type RegressionRecord,
} from "@umpire/contracts/web-guide-history";
import { regressionInput } from "@umpire/contracts/web-guide-regression";
import { readBoundedText } from "./project-profile.ts";
import { runRegression } from "./web-guide-regression.ts";
import { withReviewLock, writePrivate } from "./web-guide-session.ts";

type Limits = { days: number; mib: number };
const historyLimit = 16 * 1024 * 1024;
export function reviewHistory(
	guide: WebGuide,
	file: string,
	root: string,
	limits: Limits,
	fix?: WebGuide["preview"],
) {
	const index = `${file}.history`;
	const path = (id: string) => `${file}.${id}.clip`;
	async function remove(id: string) {
		try {
			await unlink(path(id));
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
		}
	}
	async function read(): Promise<History> {
		let data: History;
		try {
			data = historySchema.parse(
				JSON.parse(await readBoundedText(index, historyLimit)),
			);
		} catch (e) {
			if ((e as NodeJS.ErrnoException).code === "ENOENT")
				return { clips: [], tests: [] };
			throw e;
		}
		const expired = data.clips.filter(
			(c) => Date.now() - c.created >= limits.days * 86400000,
		);
		if (expired.length) {
			for (const c of expired) await remove(c.id);
			data.clips = data.clips.filter((c) => !expired.includes(c));
			data.tests = data.tests.filter((t) =>
				data.clips.some((c) => c.marks.some((m) => m.id === t.mark)),
			);
			await writePrivate(index, data);
		}
		return data;
	}
	async function save(data: History) {
		if (Buffer.byteLength(JSON.stringify(data)) > historyLimit)
			throw new Error("History full.");
		await writePrivate(index, historySchema.parse(data));
	}
	async function handle(request: HistoryRequest, evidence?: string[]) {
		return withReviewLock(index, async () => {
			const data = await read();
			if (evidence) {
				data.tests = [];
				data.clips = data.clips.filter((c) => evidence.includes(c.id));
			}
			if (request.action === "history") return data;
			if (evidence && request.action !== "clip") throw new Error();
			if (request.action === "capture") {
				const c = request.clip;
				const journey = guide.journeys.find((j) => j.id === c.journeyId);
				if (
					!journey ||
					c.marks.some(
						(m) =>
							!journey.steps.some((s) =>
								s.observations.some((o) => o.id === m.observationId),
							),
					) ||
					c.interactions.some(
						(i, n) =>
							i.time < (c.interactions[n - 1]?.time ?? 0) ||
							(i.value !== undefined &&
								!journey.steps.some(
									(s) =>
										s.action.kind === "fill" &&
										s.action.value.startsWith(i.value ?? ""),
								)),
					)
				)
					throw new Error();
				const prior = data.clips.find((other) => other.id === c.id);
				if (prior?.complete || (prior && prior.duration > c.duration))
					throw new Error();
				const bytes = Buffer.byteLength(JSON.stringify(c));
				const { events, interactions, ...meta } = c;
				const info = {
					...meta,
					bytes,
					created: prior?.created ?? Date.now(),
					recorded: !!events,
				};
				const used = data.clips.reduce(
					(total, x) => total + (x === prior ? 0 : x.bytes),
					0,
				);
				if (
					used + bytes > limits.mib * 1024 * 1024 ||
					(!prior && data.clips.length >= 160)
				)
					return { full: true };
				if (prior) Object.assign(prior, info);
				else data.clips.push(info);
				if (Buffer.byteLength(JSON.stringify(data)) > historyLimit)
					return { full: true };
				await writePrivate(path(c.id), c);
				await save(data);
				return { saved: true };
			}
			if (!("id" in request)) throw new Error();
			const info = data.clips.find((c) => c.id === request.id);
			if (!info) throw new Error();
			if (request.action === "discard") {
				data.clips = data.clips.filter((c) => c !== info);
				data.tests = data.tests.filter(
					(t) => !info.marks.some((m) => m.id === t.mark),
				);
				await remove(info.id);
				await save(data);
				return {};
			}
			const c = clip.parse(
				JSON.parse(await readBoundedText(path(info.id), 10 * 1024 * 1024)),
			);
			if (c.id !== info.id) throw new Error();
			if (request.action === "clip") return c;
			const mark = c.marks.find((m) => m.id === request.mark);
			if (mark?.kind !== "flag" || !c.complete) throw new Error();
			const previous = data.tests.find((t) => t.mark === mark.id);
			const original = previous?.original;
			if (request.build && !original) throw new Error();
			if (request.pinned && !mark.pin?.target) throw new Error();
			const input = regressionInput.parse(
				request.build && previous
					? { ...previous.input, build: request.build }
					: {
							check: request.check,
							expected: request.expected,
							interactions: c.interactions.filter((i) => i.time <= mark.time),
							observationId: mark.observationId,
							target: request.pinned ? mark.pin?.target : undefined,
							viewport: c.viewport,
						},
			);
			const result = await runRegression(
				guide,
				root,
				input,
				request.build ? original : undefined,
				true,
				fix,
			);
			const test: RegressionRecord = {
				input,
				mark: mark.id,
				original: request.build
					? original
					: result.status === "reproduced"
						? result
						: undefined,
				result,
			};
			data.tests = data.tests.filter((t) => t.mark !== mark.id);
			data.tests.push(test);
			await save(data);
			return test;
		});
	}
	return { handle, prune: () => withReviewLock(index, read) };
}
