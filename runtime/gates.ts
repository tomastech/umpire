import {
	type AgentResult,
	type Assignment,
	decisionAnswered,
	decisionPhases,
	type Run,
	sameRevision,
} from "@umpire/contracts/contracts";

type Observation = Pick<
	Run["evidence"][number],
	"criterionId" | "observedAt" | "revision" | "id"
> & { result: string };

export function isLeaseGap(entry: Observation) {
	return entry.result === "pending" && entry.id.startsWith("recovery-");
}

export function afterLeaseGap<T extends Observation>(current: T[]) {
	// Journal order fences off even future-dated evidence recorded before recovery.
	return current.slice(Math.max(0, current.findLastIndex(isLeaseGap)));
}

function newestFirst(left: Observation, right: Observation) {
	return Date.parse(right.observedAt) - Date.parse(left.observedAt);
}

export function criterionObservations<T extends Observation>(
	run: { evidence: T[]; revision: Run["revision"] },
	criterionId: string,
) {
	const all = run.evidence.filter((e) => e.criterionId === criterionId);
	const current = afterLeaseGap(
		all.filter((e) => sameRevision(e.revision, run.revision)),
	).sort(newestFirst);
	all.sort(newestFirst);
	const tied = current.length > 1 && newestFirst(current[0], current[1]) === 0;
	return { all, current, latest: tied ? undefined : current[0], tied };
}

export function observationBlocker(
	criterion: Run["criteria"][number],
	latest: Run["evidence"][number],
	now: number,
	audience: "journal" | "public" = "journal",
) {
	if (Date.parse(latest.observedAt) > now) return "evidence is in the future";
	if (criterion.environment && latest.environment !== criterion.environment)
		return audience === "public"
			? "observation missing in the required environment"
			: `observation required in ${criterion.environment}`;
	if (latest.result !== "pass") return latest.result;
	if (
		criterion.verification &&
		latest.receipt?.recipe !== criterion.verification.recipe
	)
		return "executed recipe receipt required";
	if (
		criterion.authority === "human" &&
		(latest.actor !== "human" || !latest.acceptedBy)
	)
		return "HITL acceptance requires a named reviewer";
}

export function diagnose(
	run: Run,
	now = Date.now(),
	entries: Delegation[] = [],
	phase: Run["phase"] = "integrating",
) {
	const blockers = assignmentBlockers(run, entries, phase);
	for (const resource of run.requiredClaims) {
		const claim = run.claims.find((v) => v.resource === resource);
		if (
			!claim ||
			claim.runId !== run.id ||
			claim.state !== "active" ||
			Date.parse(claim.expiresAt) <= now
		) {
			blockers.push(`Ownership requires fresh readback: ${resource}`);
		}
	}
	for (const dep of run.dependencies) {
		if (!dep.accepted || !dep.evidence)
			blockers.push(`Unaccepted prerequisite: ${dep.issue}`);
	}
	for (const criterion of run.criteria.filter((v) => v.required)) {
		const { latest, all, tied } = criterionObservations(run, criterion.id);
		if (tied) {
			blockers.push(`${criterion.id}: ambiguous simultaneous evidence`);
			continue;
		}
		const reason = latest
			? observationBlocker(criterion, latest, now)
			: all.length
				? "stale evidence"
				: "missing evidence";
		if (reason) blockers.push(`${criterion.id}: ${reason}`);
	}
	return {
		authoritative: false,
		blockers,
		notice:
			"Diagnostics use supplied observations. Refresh live scope, ownership, requirements and evidence before action.",
		ready: blockers.length === 0,
		schemaVersion: 1,
	};
}

const transitions: Record<Run["phase"], Run["phase"][]> = {
	blocked: ["preparing", "implementing", "verifying"],
	complete: [],
	handoff: ["verifying", "reconciling", "blocked"],
	implementing: ["verifying", "blocked"],
	integrating: ["verifying", "handoff", "blocked"],
	preparing: ["implementing", "blocked"],
	reconciling: ["verifying", "complete", "blocked"],
	verifying: ["implementing", "integrating", "blocked"],
};

export function transition(
	run: Run,
	to: Run["phase"],
	now = Date.now(),
	entries: Delegation[] = [],
): Run {
	if (run.workflow === "intake") {
		if (
			!["preparing", "blocked"].includes(run.phase) ||
			to === run.phase ||
			!["preparing", "blocked", "complete"].includes(to)
		)
			throw new Error(
				"Intake ends after backlog work. Delivery needs a matching request.",
			);
	} else {
		const allowed: Run["phase"][] =
			run.phase === "verifying" && run.deliveryMode === "direct"
				? ["implementing", "handoff", "blocked"]
				: transitions[run.phase];
		if (!allowed.includes(to)) throw new Error("Invalid phase transition");
	}
	if (["integrating", "handoff", "reconciling", "complete"].includes(to)) {
		const gate = diagnose(run, now, entries, to);
		if (!gate.ready) throw new Error(gate.blockers.join("; "));
	} else {
		const blockers = assignmentBlockers(run, entries, to);
		if (blockers.length) throw new Error(blockers.join("; "));
	}
	if (
		run.workflow !== "intake" &&
		["reconciling", "complete"].includes(to) &&
		(!run.mainDelivery ||
			(run.mainDelivery.targetBranch ?? "main") !==
				(run.targetBranch ?? "main") ||
			Boolean(run.mainDelivery.queue) !== Boolean(run.mergeQueue) ||
			!sameRevision(run.mainDelivery.acceptedRevision, run.revision))
	) {
		throw new Error(
			"Verified parent delivery on the selected integration branch is required",
		);
	}
	return { ...run, phase: to };
}

export type Delegation = { assignment: Assignment; result?: AgentResult };

export function nextDecisionPhase(
	phase: Run["phase"],
	mode?: Run["deliveryMode"],
) {
	if (phase === "blocked" || phase === "preparing") return "implementing";
	if (phase === "verifying" && mode === "direct") return "handoff";
	return decisionPhases[
		Math.min(decisionPhases.indexOf(phase) + 1, decisionPhases.length - 1)
	];
}

export function acceptancePhase(run: Run) {
	const next = nextDecisionPhase(run.phase, run.deliveryMode);
	return next === "implementing" || next === "verifying" ? "integrating" : next;
}

export function assignmentBlockers(
	run: Run,
	entries: Delegation[],
	phase: Run["phase"],
) {
	if (phase === "blocked" || phase === "preparing") return [];
	const target = decisionPhases.indexOf(phase);
	const acceptance = target >= decisionPhases.indexOf("integrating");
	const blockers: string[] = [];
	const reviews = new Set<string>();
	const current = entries.filter((entry) =>
		sameRevision(entry.assignment.revision, run.revision),
	);
	// Retries append to the journal. Admission checks preserve the decision and prevent overlapping attempts.
	const latest = new Map<
		string,
		{ decision: NonNullable<Assignment["decision"]>; entry: Delegation }
	>();
	for (const entry of current) {
		const { assignment, result } = entry;
		const { decision } = assignment;
		if (
			acceptance &&
			!result &&
			decision &&
			assignment.access === "write" &&
			decisionPhases.indexOf(decision.before) > target
		)
			blockers.push(`Writer ${assignment.id} is still active`);
		if (decision)
			latest.set(JSON.stringify([decision.criterionId, decision.id]), {
				decision,
				entry,
			});
		else if (acceptance && !result)
			blockers.push(`Assignment ${assignment.id} is awaiting results`);
	}
	for (const { decision, entry } of latest.values()) {
		const { result } = entry;
		if (!decision.required || decisionPhases.indexOf(decision.before) > target)
			continue;
		if (
			decision.review &&
			decision.criterionId &&
			result?.review?.verdict === "pass"
		)
			reviews.add(decision.criterionId);
		if (!decisionAnswered(entry)) {
			const prefix = decision.criterionId ? `${decision.criterionId}: ` : "";
			blockers.push(
				`${prefix}${decision.id} before ${decision.before} (${result?.review?.verdict ?? result?.status ?? "awaiting"})`,
			);
		}
	}
	if (acceptance) {
		for (const c of run.criteria) {
			if (c.independentReview && !reviews.has(c.id))
				blockers.push(`${c.id}: independent review pass required`);
		}
	}
	return blockers;
}
