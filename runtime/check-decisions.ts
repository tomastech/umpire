import { identifier, sha, text } from "@umpire/contracts/contracts";
import { z } from "zod";

const time = z.int().nonnegative();
const names = z
	.array(identifier)
	.max(32)
	.refine((a) => new Set(a).size === a.length);
const check = z.strictObject({
	artifact: identifier,
	assertions: names.refine((a) => a.length > 0),
	controls: names,
	driver: identifier,
	environment: identifier,
	exact: z.boolean().default(true),
	fixture: identifier,
	freshAfter: time.optional(),
	id: identifier,
	inputs: z
		.string()
		.regex(/^[a-f0-9]{64}$/)
		.nullable(),
	resources: names,
	retry: z.strictObject({ correction: text, failure: identifier }).optional(),
	revision: sha,
});
const required = check.extend({
	neededBy: z.int().nonnegative().optional(),
	step: z.int().nonnegative().optional(),
	unavailable: text.optional(),
});
const run = check
	.extend({
		defects: names.default([]),
		evidence: text.optional(),
		finishedAt: time.optional(),
		reason: text,
		startedAt: time,
		status: z.enum([
			"running",
			"cancelling",
			"pass",
			"fail",
			"infrastructure",
			"cancelled",
		]),
	})
	.refine((r) =>
		r.status === "running" || r.status === "cancelling"
			? r.finishedAt === undefined
			: r.finishedAt !== undefined && r.finishedAt >= r.startedAt,
	);
export const checkPlan = z
	.strictObject({
		achievedAt: time.optional(),
		constraints: z.array(text).max(16).optional(),
		next: text.optional(),
		outcome: text,
		questions: z.array(text).max(16).optional(),
		required: z.array(required).min(1).max(64),
		runs: z.array(run).max(256),
		startedAt: time,
		stopWhen: text,
	})
	.refine(
		(p) =>
			(p.achievedAt === undefined || p.achievedAt >= p.startedAt) &&
			new Set(p.runs.map((r) => r.id)).size === p.runs.length &&
			p.required.every((r) => (r.step ?? 0) <= (r.neededBy ?? Infinity)) &&
			new Set(p.required.map((r) => r.id)).size === p.required.length,
	);
type Check = z.infer<typeof required>;
type Run = z.infer<typeof run>;

function related(a: Check, b: Check) {
	return (
		a.environment === b.environment &&
		a.fixture === b.fixture &&
		a.assertions.some((name) => b.assertions.includes(name))
	);
}

function covers(wanted: Check, candidate: Check) {
	return wanted.inputs !== null && matchesCheck(wanted, candidate);
}

function matchesCheck(wanted: Check, candidate: Check) {
	return (
		wanted.inputs === candidate.inputs &&
		wanted.driver === candidate.driver &&
		wanted.artifact === candidate.artifact &&
		wanted.environment === candidate.environment &&
		wanted.fixture === candidate.fixture &&
		(!wanted.exact || wanted.revision === candidate.revision) &&
		wanted.assertions.every((name) => candidate.assertions.includes(name)) &&
		wanted.controls.every((name) => candidate.controls.includes(name))
	);
}

function sameInputs(a: Check, b: Check) {
	return !a.inputs || !b.inputs || a.inputs === b.inputs;
}

function currentPass(check: Check, runs: Run[]) {
	const pass = runs.find((r) => r.status === "pass" && matchesCheck(check, r));
	if (
		!pass ||
		runs.some(
			(r) =>
				r.status === "cancelled" &&
				r.startedAt >= pass.startedAt &&
				matchesCheck(check, r),
		)
	)
		return;
	return pass;
}

export function completedChecks(input: unknown, head?: string) {
	const { required, runs } = checkPlan.parse(input);
	if (runs.some((run) => run.finishedAt === undefined)) return false;
	runs.sort((a, b) => b.startedAt - a.startedAt);
	return required.every((check) => {
		const last = currentPass(check, runs);
		return (
			!check.unavailable &&
			(!head || !check.exact || check.revision === head) &&
			last !== undefined &&
			last.startedAt >= (check.freshAfter ?? 0) &&
			!runs.some(
				(run) =>
					failed(run) &&
					related(check, run) &&
					sameInputs(check, run) &&
					(run.finishedAt ?? 0) >= last.startedAt,
			)
		);
	});
}

function failed(r: Run) {
	return r.status === "fail" || r.status === "infrastructure";
}

function decide(wanted: Check, history: Run[], scheduled: Check[]) {
	if (wanted.unavailable)
		return { action: "block", reason: wanted.unavailable };
	const relevant = history.filter((r) => related(wanted, r));
	const same = relevant.filter((r) => sameInputs(wanted, r));
	const active = same.filter((r) => r.finishedAt === undefined);
	const pass = wanted.inputs === null ? undefined : currentPass(wanted, same);
	const failures = same.filter(
		(r) => failed(r) && (!pass || (r.finishedAt ?? 0) >= pass.startedAt),
	);
	const failure = failures[0];
	const job = active[0];
	if (
		job &&
		active.length === 1 &&
		job.status === "running" &&
		covers(wanted, job) &&
		job.startedAt >= (wanted.freshAfter ?? 0) &&
		failures.every((r) => job.startedAt > (r.finishedAt ?? 0))
	)
		return {
			action: "join",
			reason: "Wait for the matching run.",
			run: job.id,
		};
	if (active.length)
		return {
			action: "block",
			reason: "Resolve outstanding work or confirm runner exit.",
			run: active[0].id,
		};
	if (pass && !failure && pass.startedAt >= (wanted.freshAfter ?? 0))
		return {
			action: "reuse",
			finishedAt: pass.finishedAt,
			reason: "Check the original evidence.",
			revision: pass.revision,
			run: pass.id,
		};
	const corrected =
		failures.length === 1 &&
		failure.status === "infrastructure" &&
		wanted.retry?.failure === failure.id &&
		covers(wanted, failure) &&
		!same.some((r) => r !== failure && r.startedAt >= failure.startedAt);
	if (failure && !corrected)
		return {
			action: "block",
			reason: "Investigate the failure before another attempt.",
			run: failure.id,
		};
	const planned = scheduled.find(
		(other) =>
			covers(wanted, other) &&
			(other.step ?? 0) <= (wanted.neededBy ?? Infinity) &&
			other.revision === wanted.revision &&
			(other.freshAfter ?? 0) >= (wanted.freshAfter ?? 0),
	);
	if (planned)
		return {
			action: "join",
			planned: planned.id,
			reason: "Collect the assertion from the planned check.",
		};
	const busy = [
		...history.filter((r) => r.finishedAt === undefined),
		...scheduled,
	].find((r) => wanted.resources.some((name) => r.resources.includes(name)));
	if (busy)
		return {
			action: "block",
			owner: busy.id,
			reason: "Wait for the shared resource.",
		};
	if (corrected)
		return {
			action: "run",
			reason: wanted.retry?.correction,
			retryOf: failure.id,
		};
	if (wanted.retry)
		return {
			action: "block",
			reason: "The retry does not identify a current infrastructure failure.",
		};
	return {
		action: "run",
		reason: !wanted.inputs
			? "Inputs are uncertain. Collect fresh evidence."
			: !relevant.length
				? "No result covers the requested assertion and environment."
				: !same.length
					? "Relevant inputs changed."
					: same.some((r) => covers(wanted, r))
						? "A fresh or completed result is required."
						: "The revision, driver, controls, artifact or assertion coverage differs.",
	};
}

export function checkDecisions(input: unknown) {
	const { required, runs, outcome, stopWhen, startedAt, achievedAt } =
		checkPlan.parse(input);
	runs.sort((a, b) => b.startedAt - a.startedAt);
	const scheduled: Check[] = [];
	const decisions = required
		.sort(
			(a, b) =>
				(a.neededBy ?? Infinity) - (b.neededBy ?? Infinity) ||
				b.assertions.length - a.assertions.length ||
				b.controls.length - a.controls.length ||
				(a.step ?? 0) - (b.step ?? 0),
		)
		.map((item) => {
			const decision = decide(item, runs, scheduled);
			if (decision.action === "run") scheduled.push(item);
			return { check: item.id, ...decision };
		});
	let duplicateRunnerMs = 0;
	let retries = 0;
	const missedDefects = new Set<string>();
	for (const attempt of runs) {
		const prior = runs
			.filter((r) => r.startedAt < attempt.startedAt)
			.map(
				(r): Run =>
					r.finishedAt !== undefined && r.finishedAt > attempt.startedAt
						? { ...r, finishedAt: undefined, status: "running" }
						: r,
			);
		const { action } = decide(attempt, prior, []);
		const simultaneous = runs.some(
			(r) =>
				r.startedAt === attempt.startedAt &&
				r.id < attempt.id &&
				covers(attempt, r) &&
				covers(r, attempt),
		);
		if (action === "reuse" || action === "join" || simultaneous) {
			if (attempt.finishedAt !== undefined)
				duplicateRunnerMs += attempt.finishedAt - attempt.startedAt;
			for (const defect of attempt.defects) missedDefects.add(defect);
		}
		const previous = prior.find(
			(r) => covers(attempt, r) && r.finishedAt !== undefined,
		);
		if (previous && failed(previous)) retries++;
	}
	return {
		advisory: true,
		decisions,
		failures: runs.filter(failed).map((r) => r.id),
		metrics: {
			defectsCaught: new Set(runs.flatMap((r) => r.defects)).size,
			duplicateRunnerMs,
			elapsedMs: achievedAt === undefined ? null : achievedAt - startedAt,
			missedDefects: [...missedDefects],
			missingRequired: decisions
				.filter((d) => d.action !== "reuse")
				.map((d) => d.check),
			retries,
		},
		outcome,
		stopWhen,
	};
}
