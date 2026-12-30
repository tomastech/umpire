import { isDeepStrictEqual } from "node:util";
import {
	checkpoints,
	type GuideJourney,
	type GuideSession,
	type WebGuide,
} from "@umpire/contracts/web-guide";
import { TrackingError } from "./tracking-store.ts";

function dependencies(journey: GuideJourney, origin: string) {
	const routeKey = (route: string) =>
		`route ${new URL(route, origin).pathname}`;
	const keys = new Set([routeKey(journey.route), `test ${journey.test}`]);
	for (const step of journey.steps) {
		keys.add(`criterion ${step.automated}`);
		if (step.route) keys.add(routeKey(step.route));
		if ("target" in step.action)
			keys.add(`control ${JSON.stringify(step.action.target)}`);
		for (const observation of step.observations) {
			keys.add(`criterion ${observation.human}`);
			keys.add(`control ${JSON.stringify(observation.target)}`);
		}
	}
	return keys;
}

function consumersByJourney(guide: WebGuide) {
	const byJourney = guide.journeys.map((journey) => ({
		id: journey.id,
		keys: dependencies(journey, guide.preview.origin),
	}));
	return new Map(
		byJourney.map(({ id, keys }) => [
			id,
			byJourney.flatMap((other) => {
				if (other.id === id) return [];
				const shared = Array.from(other.keys).find((key) => keys.has(key));
				return shared ? [{ journey: other.id, shared }] : [];
			}),
		]),
	);
}

function summary(guide: WebGuide) {
	const { guideId, revision, environment, fixture, role, preview } = guide;
	return { environment, fixture, guideId, preview, revision, role };
}

export function recheck(
	previous: WebGuide,
	guide: WebGuide,
	decisions: GuideSession["decisions"],
	affectedJourney?: string,
) {
	if (
		previous.repo !== guide.repo ||
		previous.pullRequest !== guide.pullRequest
	)
		throw new TrackingError(
			"Select the same repository and pull request for both guides.",
		);
	if (previous.head === guide.head)
		throw new TrackingError(
			"Recheck requires a corrected revision with a new head.",
		);

	const prior = new Map(
		checkpoints(previous).map((check) => [check.observation.id, check]),
	);
	const current = new Map(
		checkpoints(guide).map((check) => [check.observation.id, check]),
	);
	const seen = new Set<string>();
	const consumers = consumersByJourney(previous);
	const findings = decisions.flatMap((decision) => {
		const id = decision.observationId;
		const check = prior.get(id);
		if (!check || seen.has(id))
			throw new TrackingError(
				"Review contains an unknown or duplicate previous checkpoint.",
			);
		seen.add(id);
		if (decision.verdict === "confirm") return [];
		const { journey, step, observation } = check;
		const next = current.get(id);
		const retained =
			next?.journey.id === journey.id &&
			next.step.id === step.id &&
			next.step.automated === step.automated &&
			isDeepStrictEqual(next.observation, observation);
		const reproduce = journey.steps
			.slice(0, journey.steps.indexOf(step) + 1)
			.map(({ id, action, route, instruction }) => ({
				action,
				id,
				instruction,
				route,
			}));
		return [
			{
				...decision,
				automated: step.automated,
				consumers: consumers.get(journey.id),
				followUp: retained
					? `Repeat ${next.journey.test} and ask ${guide.role} to verify ${id} on the new revision.`
					: `Map the original finding ${id} to a current check before requesting a new decision.`,
				human: observation.human,
				journey: journey.id,
				observation,
				reproduce,
				route: journey.route,
				start: retained ? id : undefined,
				test: journey.test,
			},
		];
	});

	const reasons: string[] = [];
	for (const key of [
		"authentication",
		"base",
		"environment",
		"fixture",
		"role",
		"criteria",
		"journeys",
		"manual",
	] as const) {
		if (!isDeepStrictEqual(previous[key], guide[key]))
			reasons.push(
				key === "journeys"
					? "Journey steps, routes, tests or targets changed."
					: `Changed ${key}.`,
			);
	}
	if (previous.preview.origin !== guide.preview.origin)
		reasons.push("The preview origin changed.");
	const selected = guide.journeys.find((j) => j.id === affectedJourney);
	if (!selected) reasons.push("The affected journey is unknown.");
	else {
		if (
			!findings.length ||
			findings.some((f) => f.journey !== selected.id || !f.start)
		)
			reasons.push(
				"The selected journey does not cover all unresolved findings.",
			);
		for (const other of consumersByJourney(guide).get(selected.id) ?? [])
			reasons.push(`Journey ${other.journey} shares ${other.shared}.`);
	}
	const focused = selected && reasons.length === 0;
	const start =
		findings.find((f) => f.start && f.verdict === "reject")?.start ??
		findings.find((f) => f.start)?.start;
	const rerun = (focused ? [selected] : guide.journeys).map((journey) => ({
		journey: journey.id,
		route: journey.route,
		steps: journey.steps.map(
			({ id, automated, instruction, route, observations }) => ({
				automated,
				id,
				instruction,
				observations: observations.map(({ id, human }) => ({
					human,
					id,
					status: "pending",
				})),
				route,
			}),
		),
		test: journey.test,
	}));

	return {
		current: summary(guide),
		findings,
		manual: guide.manual,
		previous: { ...summary(previous), decisions },
		pullRequest: guide.pullRequest,
		reasons,
		repo: guide.repo,
		required: guide.criteria
			.filter((c) => c.required)
			.map((c) => ({ ...c, status: "pending" })),
		rerun,
		scope: focused ? "focused" : "full",
		start,
		status: "pending",
	};
}
