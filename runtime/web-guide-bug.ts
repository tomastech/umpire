import { isDeepStrictEqual } from "node:util";
import {
	checkpoints,
	type GuideTarget,
	target,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import {
	type BugAssertion,
	type BugCommand,
	type BugRecord,
	type BugRun,
	type BugView,
	bugCommand,
} from "@umpire/contracts/web-guide-bug";
import {
	type Interaction,
	type RegressionInput,
	regressionInput,
} from "@umpire/contracts/web-guide-regression";
import { fingerprint } from "./store.ts";
import {
	openLibrary,
	readLibrary,
	safeText,
	type VerificationLibrary,
} from "./verification-library.ts";
import { runInspectRegression } from "./web-guide-regression.ts";

type Connected = {
	root: string;
	guide: WebGuide;
	fix?: WebGuide;
	synthetic: boolean;
};

function connection(
	db: VerificationLibrary,
	guide: WebGuide,
	build: string,
	active?: Connected,
) {
	const local = (plan: WebGuide) =>
		/^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:[0-9]+)?$/.test(
			plan.preview.origin,
		);
	if (!active || !local(guide) || guide.environment !== "chromium") return;
	const task = db.task(guide.guideId);
	function compatible(plan: WebGuide) {
		return (
			local(plan) &&
			plan.environment === guide.environment &&
			plan.repo === guide.repo &&
			plan.fixture === guide.fixture &&
			plan.role === guide.role
		);
	}
	const current = active.guide;
	if (!compatible(current)) return;
	if (
		task !== db.task(current.guideId) ||
		!isDeepStrictEqual(guide.journeys, current.journeys)
	) {
		if (
			active.synthetic &&
			current.head === build &&
			guide.head === build &&
			guide.preview.origin === current.preview.origin
		)
			return { original: guide };
		return;
	}
	const fix = active.fix;
	const paired =
		fix &&
		compatible(fix) &&
		isDeepStrictEqual(guide.journeys, fix.journeys) &&
		(!db.task(fix.guideId) || task === db.task(fix.guideId))
			? fix
			: undefined;
	if (current.head === build)
		return {
			fix: paired?.head !== build ? paired : undefined,
			original: current,
		};
	if (paired?.head === build) return { original: paired };
}

function summary(run?: BugRun) {
	if (run)
		return {
			created: run.created,
			replay: !!run.attempt?.frames.length,
			result: run.result,
		};
}

export function bugPlan(guide: WebGuide, record: BugRecord) {
	const { recipe } = record;
	const point = checkpoints(guide).find(
		(p) => p.observation.id === recipe.check,
	);
	if (!point || guide.guideId !== recipe.guideId)
		throw new Error("Missing check");
	const { journey, step, observation } = point;
	const targets: GuideTarget[] = [];
	function include(item: GuideTarget) {
		if (!targets.some((t) => isDeepStrictEqual(item, t))) targets.push(item);
	}
	const { pin } = recipe;
	const pinned = pin.testId
		? pin.testId.length < 160 &&
			target.safeParse({ by: "testId", name: pin.testId }).data
		: pin.label !== pin.role &&
			pin.label.length < 160 &&
			target.safeParse({ by: "role", name: pin.label, role: pin.role }).data;
	if (pinned) include(pinned);
	for (const s of journey.steps) {
		if ("target" in s.action) include(s.action.target);
		for (const o of s.observations) include(o.target);
	}
	const steps = journey.steps.map((s) => ({
		id: (s === step ? observation : s.observations[0]).id,
		instruction: s.instruction,
	}));
	const initial = record.original?.input;
	const selected = initial?.target ?? (pinned || undefined);
	const previous = steps[journey.steps.indexOf(step) - 1];
	const end = recipe.atResult || !previous ? observation.id : previous.id;
	const match =
		selected &&
		[observation, ...step.observations].find((o) =>
			isDeepStrictEqual(o.target, selected),
		);
	const assertion: BugAssertion | undefined = selected
		? {
				check: initial?.check ?? match?.check ?? "visible",
				expected: initial ? initial.expected : match?.expected,
				observationId: initial?.observationId ?? end,
				target: targets.findIndex((t) => isDeepStrictEqual(t, selected)),
			}
		: undefined;
	function input(value: BugAssertion): RegressionInput {
		const stop = steps.findIndex((s) => s.id === value.observationId);
		if (
			stop < 0 ||
			!targets[value.target] ||
			["text", "value"].includes(value.check) !== (value.expected !== undefined)
		)
			throw new Error("Invalid assertion");
		const interactions: Interaction[] = [];
		for (const { action } of journey.steps.slice(0, stop + 1)) {
			if (action.kind === "observe") continue;
			interactions.push({
				...action,
				kind: action.kind === "move" ? "hover" : action.kind,
				time: interactions.length,
			});
		}
		safeText(value.expected ?? "");
		return regressionInput.parse({
			check: value.check,
			observationId: value.observationId,
			...(value.expected !== undefined && { expected: value.expected }),
			interactions,
			target: targets[value.target],
			viewport: { height: recipe.height, width: recipe.width },
		});
	}
	return { assertion, input, journey, steps, targets };
}

export function dashboardBugs(active?: Connected) {
	const pending = new Set<string>();
	return async (project: string, task: string, raw: BugCommand) => {
		const request = bugCommand.parse(raw);
		const running =
			request.action === "reproduce" || request.action === "verify";
		const key = JSON.stringify([project, task]);
		const connected = active?.root === project ? active : undefined;
		if (running) {
			if (!connected || pending.has(key)) throw new Error("Unavailable task");
			pending.add(key);
		}
		let db: VerificationLibrary | undefined;
		try {
			db = running ? await openLibrary(project) : await readLibrary(project);
			const record = db?.bug(task);
			if (!db || !record) throw new Error("Unknown regression");
			const { recipe, original } = record;
			const guide = db.guide(recipe.guideId);
			const linked = connection(db, guide, recipe.build, connected);
			const plan = bugPlan(guide, record);
			const reason = plan.journey.steps.some((s) => s.route)
				? "Multi-page journeys need a manual check."
				: !linked
					? "Connect this task’s original guide and local Chromium preview to run it."
					: undefined;
			function view(value: BugRecord): BugView {
				const { steps, targets, assertion } =
					value === record ? plan : bugPlan(guide, value);
				return {
					assertion,
					fix: summary(value.fix),
					fixBuild: linked?.fix?.head,
					original: summary(value.original),
					reason,
					recipe,
					revision: fingerprint([
						task,
						value,
						linked?.original.guideId,
						linked?.fix?.guideId,
					]),
					steps,
					targets,
				};
			}
			const state = view(record);
			if (request.action === "load") return state;
			if (request.revision !== state.revision)
				throw new Error("Refresh the task");
			if (request.action === "replay") {
				const run = record[request.side];
				if (!run?.attempt) throw new Error("No replay");
				const cues = plan.journey.steps.flatMap((s) =>
					s.observations.map((o) => ({ id: o.id, label: s.instruction })),
				);
				return { attempt: run.attempt, cues, head: run.result.build };
			}

			if (!linked || reason) throw new Error("Preview unavailable");
			const verifying = request.action === "verify";
			if (
				verifying &&
				(!linked.fix || original?.result.status !== "reproduced")
			)
				throw new Error("Reproduce before testing a fix");
			if (!verifying && original?.result.status === "reproduced")
				throw new Error("Use the reproduced test");
			const chosen =
				request.action === "reproduce" ? request.assertion : state.assertion;
			if (!chosen) throw new Error("Select an assertion");
			const input = plan.input(chosen);
			if (verifying) {
				if (!isDeepStrictEqual(input, original?.input))
					throw new Error("The original test changed");
				input.build = linked.fix?.head;
			}
			const { result, attempt } = await runInspectRegression(
				linked.original,
				project,
				input,
				verifying ? original?.result : undefined,
				verifying ? linked.fix?.preview : undefined,
			);
			const run: BugRun = {
				attempt: attempt && { ...attempt, guideId: recipe.guideId },
				created: new Date().toISOString(),
				input,
				result,
			};
			const next = verifying
				? { ...record, fix: run }
				: { original: run, recipe };
			db.saveBugRun(task, record, next);
			const saved = db.bug(task);
			if (!saved) throw new Error("Missing task");
			return view(saved);
		} finally {
			if (running) pending.delete(key);
			db?.close();
		}
	};
}
