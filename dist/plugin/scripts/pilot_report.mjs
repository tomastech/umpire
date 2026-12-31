#!/usr/bin/env bun
import { createHash } from "node:crypto";
import { stringifyJSON } from "./json.mjs";
import {
	ensure,
	flags,
	instant,
	integerFields,
	json,
	keys,
	readInput,
	SnapshotError,
} from "./snapshot-common.mjs";

const WAVES = [5, 15, 50];
const OUTCOMES = ["completed", "failed", "abandoned", "open"];
const TIMINGS = [
	"correctFeedbackMinutes",
	"reviewReadyMinutes",
	"reviewWaitMinutes",
	"queueWaitMinutes",
	"firstFailureMinutes",
	"runnerMinutes",
	"duplicateCiMinutes",
	"duplicateWorkMinutes",
	"manualPrompts",
	"prOpenToMergeMinutes",
];
const TARGETS = {
	duplicateCiReductionPct: 30,
	firstFailureIncreasePct: 0,
	reviewReadyReductionPct: 20,
};
const WORK_CLOCKS = [
	"correctFeedbackMinutes",
	"reviewReadyMinutes",
	"reviewWaitMinutes",
	"queueWaitMinutes",
	"firstFailureMinutes",
	"prOpenToMergeMinutes",
];

// Owner decisions bind the historical sorted, ASCII-escaped JSON digest. Keep
// floating tokens distinct from integers even when both represent e.g. 10.
const floats = new WeakMap();
const integers = integerFields(
	"schemaVersion",
	"size",
	"manualPrompts",
	"minSamples",
	"checkedOperations",
	"duplicateWrites",
);
function numberToken(parent, key, source) {
	integers(parent, key, source);
	if (!/[.eE]/.test(source)) return;
	if (!floats.has(parent)) floats.set(parent, new Set());
	floats.get(parent).add(key);
}
function floatLiteral(n) {
	if (Object.is(n, -0)) return "-0.0";
	if (Math.abs(n) >= 1e16 || (n !== 0 && Math.abs(n) < 1e-4)) {
		return n.toExponential().replace(/e([+-])(\d)$/, "e$10$2");
	}
	return String(n) + (Number.isInteger(n) ? ".0" : "");
}
const quote = (s) =>
	JSON.stringify(s).replace(
		/[^\x20-\x7e]/g,
		(c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
	);
function digest(cohort) {
	function encode(value, parent, key) {
		if (value === null) return "null";
		if (typeof value === "string") return quote(value);
		if (
			typeof value === "number" &&
			(!Number.isInteger(value) || floats.get(parent)?.has(key))
		)
			return floatLiteral(value);
		if (typeof value !== "object") return String(value);
		if (Array.isArray(value))
			return `[${value.map((v, i) => encode(v, value, String(i))).join(",")}]`;
		const names = Object.keys(value)
			.filter((k) => value !== cohort || k !== "decision")
			.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
		return `{${names.map((k) => `${quote(k)}:${encode(value[k], value, k)}`).join(",")}}`;
	}
	return createHash("sha256").update(encode(cohort)).digest("hex");
}

const timestamp = (text) =>
	instant(text, "Supply a timezone-qualified timestamp");
const named = (value) => typeof value === "string" && value.trim() !== "";
function number(value, label) {
	ensure(Number.isFinite(value) && value >= 0, `Invalid ${label}`);
	return value;
}
function count(value, label) {
	ensure(Number.isSafeInteger(value) && value >= 0, `Invalid ${label}`);
	return value;
}
function unique(items, label) {
	ensure(
		Array.isArray(items) &&
			items.every(named) &&
			new Set(items).size === items.length,
		`Duplicate or invalid ${label}`,
	);
	return new Set(items);
}

export function distribution(rows, field) {
	const values = rows
		.filter((row) => row[field] != null)
		.map((row) => number(row[field], field))
		.sort((a, b) => a - b);
	const n = values.length,
		eligible = rows.length;
	const mid = Math.floor(n / 2);
	const median = n % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
	const total = values.reduce((sum, v) => sum + v, 0);
	ensure(Number.isFinite(total), `Invalid ${field}`);
	return {
		coveragePct: eligible ? (100 * n) / eligible : null,
		eligible,
		missing: eligible - n,
		n,
		p50: n ? median : null,
		p90: n ? values[Math.ceil(n * 0.9) - 1] : null,
		total: n ? total : null,
	};
}
function rate(rows, key) {
	const count = rows.filter((row) => row[key] === true).length;
	const denominator = rows.filter((row) => row[key] != null).length;
	return {
		count,
		denominator,
		percent: denominator ? (100 * count) / denominator : null,
	};
}

function iso(time, source) {
	const zone = /([+-])(\d\d):?(\d\d)$/.exec(source);
	const minutes = zone
		? (zone[1] === "-" ? -1 : 1) * (Number(zone[2]) * 60 + Number(zone[3]))
		: 0;
	const offset = minutes ? `${zone[1]}${zone[2]}:${zone[3]}` : "+00:00";
	const micros = ((time % 1000000n) + 1000000n) % 1000000n;
	const date = new Date(Number((time - micros) / 1000n) + minutes * 60000)
		.toISOString()
		.slice(0, 19);
	const fraction = micros ? `.${String(micros).padStart(6, "0")}` : "";
	return `${date}${fraction}${offset}`;
}

function observationWindow(data, cutoff, seen) {
	const start = timestamp(data.start),
		end = timestamp(data.end);
	ensure(
		start < end && end <= cutoff,
		"Observation windows must finish by asOf",
	);
	const { source, workComplete, deploymentsComplete, work, deployments } = data;
	ensure(
		named(source) &&
			typeof workComplete === "boolean" &&
			typeof deploymentsComplete === "boolean",
		"Supply window inventory sources and coverage",
	);
	let last = end;
	let lastSource = data.end;
	function observe(time, source) {
		if (time > last) {
			last = time;
			lastSource = source;
		}
	}
	for (const kind of ["work", "deployments"]) {
		ensure(Array.isArray(data[kind]), "Supply the observed population");
		for (const row of data[kind]) {
			ensure(
				named(row.id) && named(row.source),
				"Each observation needs an ID and source",
			);
			const key = `${kind}:${row.id}`;
			ensure(!seen.has(key), "Repeated observation across matched groups");
			seen.add(key);
			const at = timestamp(row.at);
			ensure(
				start <= at && at < end,
				"Observation outside its assigned window",
			);
			const explicit = Object.hasOwn(row, "observedAt");
			const observed = explicit ? timestamp(row.observedAt) : cutoff;
			ensure(
				at <= observed && observed <= cutoff,
				"Observation outside the reporting cutoff",
			);
			if (explicit) observe(observed, row.observedAt);
			const elapsed = Number(observed - at) / 60000000;
			for (const field of kind === "work" ? WORK_CLOCKS : ["recoveryMinutes"]) {
				if (row[field] == null) continue;
				ensure(
					number(row[field], field) <= elapsed,
					`${field} extends beyond observed evidence`,
				);
				observe(at + BigInt(Math.round(row[field] * 60000000)), row.at);
			}
			if (
				kind === "work" &&
				row.reviewWaitMinutes != null &&
				row.reviewReadyMinutes != null
			) {
				const review =
					at +
					BigInt(
						Math.round(
							(row.reviewReadyMinutes + row.reviewWaitMinutes) * 60000000,
						),
					);
				ensure(
					review <= observed,
					"First reviewer action extends beyond observed evidence",
				);
				observe(review, row.at);
			}
		}
	}
	const outcomes = Object.fromEntries(OUTCOMES.map((k) => [k, 0]));
	for (const row of work) {
		ensure(OUTCOMES.includes(row.outcome), "Invalid work outcome");
		outcomes[row.outcome]++;
		if (row.hadFailure != null)
			ensure(
				typeof row.hadFailure === "boolean",
				"Invalid failure classification",
			);
		ensure(
			row.outcome !== "failed" || row.hadFailure !== false,
			"Failed work cannot be classified as having no failure",
		);
		if (row.firstFailureMinutes != null)
			ensure(
				row.hadFailure === true,
				"First failure requires an observed failure",
			);
		if (row.duplicateCiMinutes != null && row.runnerMinutes != null)
			ensure(
				number(row.duplicateCiMinutes, "duplicateCiMinutes") <=
					number(row.runnerMinutes, "runnerMinutes"),
				"Duplicate CI exceeds runner time",
			);
		if (row.manualPrompts != null) count(row.manualPrompts, "manualPrompts");
	}
	const failures = work.filter((row) => row.hadFailure === true);
	const metrics = Object.fromEntries(
		TIMINGS.map((k) => [
			k,
			distribution(k === "firstFailureMinutes" ? failures : work, k),
		]),
	);
	for (const row of deployments) {
		for (const flag of ["failed", "rework"])
			ensure(
				row[flag] == null || typeof row[flag] === "boolean",
				`Invalid ${flag} classification`,
			);
		if (row.recoveryMinutes != null)
			ensure(
				row.failed === true,
				"Recovery requires an observed failed deployment",
			);
	}
	const failed = deployments.filter((row) => row.failed === true);
	const days = Number(end - start) / 86400000000;
	return {
		changeFailure: rate(deployments, "failed"),
		completedWorkPerDay: workComplete ? outcomes.completed / days : null,
		deploymentCount: deployments.length,
		deploymentRework: rate(deployments, "rework"),
		deploymentsComplete,
		deploymentsPerDay: deploymentsComplete ? deployments.length / days : null,
		end: data.end,
		lastObservedAt: iso(last, lastSource),
		leadMinutes: distribution(deployments, "leadMinutes"),
		metrics,
		outcomes,
		recoveryMinutes: distribution(failed, "recoveryMinutes"),
		source,
		start: data.start,
		unknownFailureClassification: work.filter((row) => row.hadFailure == null)
			.length,
		windowDays: days,
		workComplete,
		workCount: work.length,
	};
}

function compare(group, cutoff, seen) {
	const { service, changeType, agreement = null } = group;
	const baseline =
		group.baseline == null
			? null
			: observationWindow(group.baseline, cutoff, seen);
	const pilot =
		group.pilot == null ? null : observationWindow(group.pilot, cutoff, seen);
	const blockers = [],
		checks = {},
		changes = {},
		observedRegressions = [];
	const result = {
		agreement,
		baseline,
		blockers,
		changes,
		changeType,
		checks,
		observedRegressions,
		pilot,
		service,
	};
	if (!baseline || !pilot) {
		blockers.push("missing matched baseline or pilot window");
		return result;
	}
	ensure(
		timestamp(baseline.end) <= timestamp(pilot.start),
		"Matched windows overlap or run backwards",
	);
	for (const [metric, stat] of [
		["completedWorkPerDay"],
		["deploymentsPerDay"],
		["leadMinutes", "p50"],
		["changeFailure", "percent"],
		["recoveryMinutes", "p50"],
		["deploymentRework", "percent"],
	]) {
		const [before, after] = [baseline, pilot].map((phase) =>
			stat ? phase[metric][stat] : phase[metric],
		);
		const difference = before == null || after == null ? null : after - before;
		changes[metric] = { baseline: before, difference, pilot: after };
		if (difference && difference < 0 === !stat)
			observedRegressions.push(metric);
	}
	if (!named(agreement?.owner) || !named(agreement?.source)) {
		blockers.push("service owner has not recorded prospective thresholds");
		return result;
	}
	if (timestamp(agreement.at) >= timestamp(pilot.start))
		blockers.push("threshold agreement came after or at activation");
	const { thresholds } = agreement;
	ensure(
		keys(thresholds, Object.keys(TARGETS)),
		"Supply all three agreed thresholds",
	);
	for (const [key, value] of Object.entries(thresholds))
		ensure(number(value, key) <= 100, "Invalid threshold percentage");
	const minimum = count(agreement.minSamples, "minSamples");
	ensure(minimum >= 2, "Select a minimum sample size of at least two");
	const coverage = number(agreement.minCoveragePct, "minCoveragePct");
	ensure(
		coverage > 0 && coverage <= 100,
		"Select a minimum coverage up to 100 percent",
	);
	const sufficient = (d) => d.n * 100 >= coverage * d.eligible;
	const measured = (d) => d.n >= minimum && sufficient(d);
	for (const phase of [baseline, pilot]) {
		if (!phase.workComplete || !phase.deploymentsComplete)
			blockers.push("incomplete service inventory");
		if (phase.unknownFailureClassification)
			blockers.push("unknown first-failure population");
		for (const name of TIMINGS) {
			if (name === "prOpenToMergeMinutes" || name === "firstFailureMinutes")
				continue;
			if (!measured(phase.metrics[name]))
				blockers.push(`low-volume or insufficient coverage for ${name}`);
		}
		const deployments = phase.deploymentCount;
		if (
			deployments < minimum ||
			[phase.changeFailure, phase.deploymentRework].some(
				(m) => m.denominator !== deployments,
			)
		)
			blockers.push("low-volume or incomplete production outcomes");
		for (const name of ["leadMinutes", "recoveryMinutes"]) {
			if (!sufficient(phase[name]))
				blockers.push(`insufficient coverage for ${name}`);
		}
	}
	for (const [target, metric, statistic] of [
		["reviewReadyReductionPct", "reviewReadyMinutes", "p50"],
		["duplicateCiReductionPct", "duplicateCiMinutes", "mean"],
		["firstFailureIncreasePct", "firstFailureMinutes", "p90"],
	]) {
		const [before, after] = [baseline, pilot].map((phase) => {
			const d = phase.metrics[metric];
			if (!measured(d)) return null;
			return statistic === "mean" ? d.total / d.n : d[statistic];
		});
		const reduction = target !== "firstFailureIncreasePct";
		const grade = (percent) => {
			if (before == null || after == null || (reduction && before === 0))
				return "unknown";
			const limit = before * (reduction ? 100 - percent : 100 + percent);
			return after * 100 <= limit ? "pass" : "fail";
		};
		const status = grade(thresholds[target]);
		checks[target] = {
			baseline: before,
			metric,
			pilot: after,
			proposedStatus: grade(TARGETS[target]),
			statistic,
			status,
			thresholdPct: thresholds[target],
		};
		if (status !== "pass") blockers.push(`${target} ${status}`);
	}
	result.blockers = [...new Set(blockers)].sort();
	return result;
}

const groupKey = (g) => JSON.stringify([g.service, g.changeType]);
const same = (a, b) =>
	a.size === b.size && [...a].every((value) => b.has(value));

function cohort(size, data, cutoff, previous) {
	const { groups = [], seeds = [], decision = null } = data;
	const protocol = data.protocol ?? {};
	const planned = protocol.groups ?? [];
	const expectedGroups = new Set(planned.map(groupKey));
	const observedGroups = new Set(groups.map(groupKey));
	ensure(
		groups.every((g) => named(g.service) && named(g.changeType)) &&
			observedGroups.size === groups.length,
		"Duplicate or invalid service/change type",
	);
	const seen = new Set();
	const comparisons = groups.map((group) => compare(group, cutoff, seen));
	const blockers = new Set(comparisons.flatMap((group) => group.blockers));
	if (!comparisons.length) blockers.add("no matched service groups");
	if (
		!planned.length ||
		planned.length !== expectedGroups.size ||
		!same(expectedGroups, observedGroups)
	)
		blockers.add(
			"service/change population does not match the registered plan",
		);
	const starts = comparisons
		.filter((g) => g.pilot)
		.map((g) => timestamp(g.pilot.start));
	const ends = comparisons
		.flatMap((g) => [g.baseline, g.pilot])
		.filter(Boolean)
		.map((phase) => timestamp(phase.lastObservedAt));
	let first = cutoff;
	for (const start of starts) {
		if (start < first) first = start;
	}
	if (
		!named(protocol.owner) ||
		!named(protocol.source) ||
		!protocol.at ||
		(starts.length && timestamp(protocol.at) >= first)
	)
		blockers.add("missing prospective cohort owner and protocol");
	const participants = unique(data.participants ?? [], "participant IDs");
	if (participants.size !== size || !named(data.rosterSource))
		blockers.add("actual cohort roster unverified");
	const expected = unique(protocol.seeds ?? [], "planned seed IDs");
	const actual = unique(
		seeds.map((s) => s.id),
		"observed seed IDs",
	);
	for (const seed of seeds)
		ensure(
			typeof seed.accepted === "boolean" && named(seed.source),
			"Supply each seed rejection receipt",
		);
	const falseAcceptances = seeds.filter((s) => s.accepted).length;
	if (!expected.size || !same(expected, actual) || falseAcceptances)
		blockers.add("seeded negatives incomplete or falsely accepted");
	const audit = data.writeAudit ?? {};
	const checkedOperations = count(
		audit.checkedOperations ?? 0,
		"checkedOperations",
	);
	const duplicateWrites = audit.duplicateWrites ?? null;
	if (duplicateWrites != null) count(duplicateWrites, "duplicateWrites");
	if (
		!checkedOperations ||
		duplicateWrites !== 0 ||
		audit.complete !== true ||
		!named(audit.source)
	)
		blockers.add("duplicate write audit incomplete or failed");
	for (const control of [...seeds, audit]) {
		if (!Object.hasOwn(control, "observedAt")) {
			blockers.add("dated seed and write audit observations required");
			continue;
		}
		const observed = timestamp(control.observedAt);
		if (!starts.length || observed < first || observed > cutoff)
			blockers.add("control observation outside the measured cohort");
		ends.push(observed);
	}
	if (size !== 5 && (previous == null || (starts.length && previous > first)))
		blockers.add(
			"previous cohort expansion was not approved before activation",
		);
	const evidenceDigest = digest(data);
	let approved = null;
	if (decision != null) {
		ensure(
			["expand", "hold", "stop"].includes(decision.choice),
			"Invalid owner decision",
		);
		const at = timestamp(decision.at);
		if (
			!named(decision.source) ||
			!named(decision.owner) ||
			decision.owner !== protocol.owner ||
			decision.digest !== evidenceDigest ||
			!ends.length ||
			ends.some((end) => at < end) ||
			at > cutoff
		)
			blockers.add(
				"owner decision does not cover this evidence and observation period",
			);
		else if (decision.choice !== "expand")
			blockers.add(`owner selected ${decision.choice}`);
		else if (!blockers.size) approved = at;
	} else blockers.add("named pilot owner decision pending");
	return [
		{
			blockers: [...blockers].sort(),
			cohort: size,
			decision,
			evidenceDigest,
			groups: comparisons,
			observedEngineers: participants.size,
			seededNegatives: {
				expected: expected.size,
				falseAcceptances: actual.size ? falseAcceptances : null,
				observed: actual.size,
			},
			status: approved == null ? "hold" : "owner-approved",
			writeAudit: { checkedOperations, duplicateWrites },
		},
		approved,
	];
}

export function report(plan) {
	ensure(plan?.schemaVersion === 1, "Unsupported schema version");
	const cutoff = timestamp(plan.asOf);
	ensure(
		cutoff <= BigInt(Date.now()) * 1000n,
		"Reporting cutoff is in the future",
	);
	const entries = plan.cohorts;
	ensure(
		Array.isArray(entries) &&
			entries.every((c) => WAVES.includes(c?.size)) &&
			new Set(entries.map((c) => c.size)).size === entries.length,
		"Expected unique cohorts 5, 15 or 50",
	);
	const cohorts = [];
	let previous = null;
	for (const size of WAVES) {
		const [summary, approved] = cohort(
			size,
			entries.find((c) => c.size === size) ?? {},
			cutoff,
			previous,
		);
		cohorts.push(summary);
		previous = approved;
	}
	return {
		asOf: plan.asOf,
		cohorts,
		decisionAuthority: "owner records supplied by the team",
		proposedThresholds: TARGETS,
		readOnly: true,
		schemaVersion: 1,
	};
}

export function readReport(path) {
	const bad = "Supply an absolute path to a JSON plan";
	const data = readInput(path, 8 * 1024 * 1024, bad, bad, "Plan exceeds 8 MiB");
	return report(json(data, "Invalid JSON", "Duplicate JSON key", numberToken));
}

if (import.meta.main) {
	const argv = process.argv.slice(2);
	if (argv.includes("--help") || argv.includes("-h"))
		console.log("pilot_report.mjs --plan PATH");
	else
		try {
			const { plan } = flags(argv, ["plan"]);
			console.log(stringifyJSON(readReport(plan)));
		} catch (error) {
			if (error.code === "invalid_arguments") {
				console.error("usage: pilot_report.mjs --plan PATH");
				process.exitCode = 2;
			} else {
				console.error(
					JSON.stringify({
						error:
							error instanceof SnapshotError
								? error.code
								: "Invalid pilot evidence",
						readOnly: true,
					}),
				);
				process.exitCode = 1;
			}
		}
}
