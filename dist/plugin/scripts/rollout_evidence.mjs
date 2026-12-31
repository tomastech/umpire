#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { isDeepStrictEqual as equal } from "node:util";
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

const positive = (value) => Number.isSafeInteger(value) && value > 0;
const matches = (value, pattern) =>
	typeof value === "string" && pattern.test(value);
const sha = (value) => matches(value, /^[a-f0-9]{40}$/);
const digest = (value) => matches(value, /^sha256:[a-f0-9]{64}$/);
const label = (value) => matches(value, /^[\p{L}\p{N}_ .:/()-]{1,100}$/u);
const malformed = "missing_or_malformed_evidence";
const integers = integerFields(
	"schemaVersion",
	"number",
	"id",
	"deploymentId",
	"appId",
	"minWindowSeconds",
	"maxAgeSeconds",
	"minSamples",
	"maxErrorBasisPoints",
	"samples",
	"failures",
	"priorDeploymentId",
	"priorHealthCheckId",
	"recoveredFromDeploymentId",
	"total_count",
);
const parse = (input) => json(input, malformed, "duplicate_json_key", integers);

function timestamp(value) {
	ensure(
		matches(value, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z$/),
		"invalid_timestamp",
	);
	return instant(value, "invalid_timestamp");
}

function local(path) {
	const code = "invalid_local_input";
	return parse(readInput(path, 2000000, code, code, "input_too_large"));
}

function token() {
	const explicit = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
	if (explicit) return explicit;
	const result = spawnSync(
		"gh",
		["auth", "token", "--hostname", "github.com"],
		{
			env: { ...process.env, GH_PROMPT_DISABLED: "1" },
			maxBuffer: 16384,
			stdio: ["ignore", "pipe", "ignore"],
			timeout: 3000,
		},
	);
	if (result.status === 0 && result.stdout.every((byte) => byte < 128))
		return result.stdout.toString().trim();
	return "";
}

export function github(request = fetch) {
	const deadline = performance.now() + 25000;
	let credential;
	return async (route) => {
		const unavailable = "provider_unavailable";
		ensure(
			typeof route === "string" &&
				route.startsWith("/repos/") &&
				performance.now() < deadline,
			unavailable,
		);
		credential ??= token();
		const headers = {
			Accept: "application/vnd.github+json",
			"User-Agent": "umpire-rollout-observer",
		};
		if (credential) headers.Authorization = `Bearer ${credential}`;
		const timeout = Math.floor(Math.min(deadline - performance.now(), 8000));
		ensure(timeout > 0, unavailable);
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), timeout);
		try {
			const response = await request(`https://api.github.com${route}`, {
				headers,
				method: "GET",
				redirect: "error",
				signal: controller.signal,
			});
			ensure(response.status === 200 && response.body, unavailable);
			const chunks = [];
			let size = 0;
			for await (const chunk of response.body) {
				size += chunk.byteLength;
				ensure(size <= 1000000, "provider_response_too_large");
				chunks.push(chunk);
			}
			return parse(Buffer.concat(chunks));
		} catch (error) {
			if (error instanceof SnapshotError) throw error;
			throw new SnapshotError(unavailable);
		} finally {
			clearTimeout(timer);
			controller.abort();
		}
	};
}

function integration(plan, provenance) {
	const { run } = local(plan.runFile);
	const delivery = run.mainDelivery ?? {};
	const {
		acceptedRevision: revision,
		mergeCommit,
		parentURL: url,
		queue,
	} = delivery;
	const repo = plan.repository;
	const mismatch = "integration_mismatch";
	ensure(
		run.repo === repo &&
			keys(revision, ["head", "base", "criteriaHash"]) &&
			equal(run.revision, revision),
		mismatch,
	);
	const { targetBranch: target = "main" } = run;
	const { targetBranch: branch = "main" } = delivery;
	ensure(
		matches(target, /^[a-zA-Z0-9_][a-zA-Z0-9_./-]{0,199}$/) &&
			target === branch,
		"integration_target_mismatch",
	);
	const fetched =
		delivery.fetchedTarget || (target === "main" ? delivery.fetchedMain : null);
	ensure(
		[revision.head, revision.base, mergeCommit, fetched].every(sha) &&
			matches(revision.criteriaHash, /^[a-f0-9]{64}$/),
		mismatch,
	);
	const prefix = `https://github.com/${repo}/pull/`;
	ensure(
		typeof url === "string" &&
			url.startsWith(prefix) &&
			/^[1-9]\d{0,12}$/.test(url.slice(prefix.length)) &&
			url === delivery.proofSource,
		mismatch,
	);
	const primary = {
		groupHead: mergeCommit,
		head: revision.head,
		number: Number(url.slice(prefix.length)),
	};
	const proof = {
		acceptedRevision: revision,
		fetchedTarget: fetched,
		mergeCommit,
		pullRequest: url,
		targetBranch: target,
	};
	let terminal = primary;
	ensure(Boolean(run.mergeQueue) === (queue != null), "queue_policy_mismatch");
	if (queue != null) {
		const { members, base, groupHead } = queue;
		ensure(
			Array.isArray(members) &&
				members.length >= 1 &&
				members.length <= 32 &&
				members.every(
					(row) =>
						keys(row, ["number", "head", "groupHead"]) &&
						positive(row.number) &&
						sha(row.head) &&
						sha(row.groupHead),
				),
			"invalid_queue_members",
		);
		terminal = members.at(-1);
		ensure(
			new Set(members.map((m) => m.number)).size === members.length &&
				members.some((m) => equal(m, primary)) &&
				groupHead === terminal.groupHead &&
				sha(base),
			"queue_membership_mismatch",
		);
		proof.queue = { base, groupHead, members };
	}
	provenance.integration = proof;
	return { primary, target, terminal };
}

async function confirmPr(get, repo, member, target) {
	const pr = await get(`pulls/${member.number}`);
	ensure(
		pr?.merged === true &&
			pr.html_url === `https://github.com/${repo}/pull/${member.number}` &&
			pr.base?.ref === target &&
			pr.base.repo?.full_name === repo &&
			pr.head?.sha === member.head &&
			pr.merge_commit_sha === member.groupHead,
		"pull_request_mismatch",
	);
}

async function deployment(get, id, environment, task) {
	ensure(positive(id), "invalid_deployment");
	const path = `deployments/${id}`;
	const value = await get(path);
	ensure(
		value?.id === id && value.environment === environment && sha(value.sha),
		"deployment_mismatch",
	);
	ensure(value.task === task, "deployment_task_mismatch");
	const statuses = await get(`${path}/statuses?per_page=20`);
	ensure(
		Array.isArray(statuses) && statuses.length,
		"deployment_status_missing",
	);
	ensure(
		statuses.every((s) => positive(s?.id) && s.environment === environment),
		"status_environment_mismatch",
	);
	return [value, statuses];
}
async function latestDeployment(get, environment) {
	const rows = await get(
		`deployments?${new URLSearchParams({ environment, per_page: "1" })}`,
	);
	ensure(
		Array.isArray(rows) &&
			rows.length === 1 &&
			rows[0]?.environment === environment &&
			positive(rows[0].id),
		"current_deployment_unknown",
	);
	return rows[0].id;
}

async function check(get, spec, revision, historicalId) {
	let value;
	if (historicalId === undefined) {
		const query = new URLSearchParams({
			app_id: String(spec.appId),
			check_name: spec.name,
			filter: "latest",
			per_page: "2",
		});
		const page = await get(`commits/${revision}/check-runs?${query}`);
		ensure(
			page?.total_count === 1 &&
				Array.isArray(page.check_runs) &&
				page.check_runs.length === 1,
			"current_check_missing_or_ambiguous",
		);
		value = page.check_runs[0];
	} else {
		ensure(positive(historicalId), "invalid_historical_check");
		value = await get(`check-runs/${historicalId}`);
		ensure(value?.id === historicalId, "historical_check_mismatch");
	}
	ensure(
		positive(value?.id) &&
			value.name === spec.name &&
			value.app?.id === spec.appId &&
			value.head_sha === revision &&
			value.status === "completed",
		"check_identity_or_state_mismatch",
	);
	const data = parse(value.output.summary);
	ensure(data?.schemaVersion === 1, "invalid_check_summary");
	return [value, data];
}

async function health(get, spec, artifact, dep, now, current, historicalId) {
	const [record, data] = await check(get, spec, dep.sha, historicalId);
	ensure(
		data.artifact === artifact &&
			digest(data.digest) &&
			data.environment === dep.environment &&
			data.deploymentId === dep.id &&
			data.signal === spec.signal,
		"health_target_mismatch",
	);
	const { windowStart, windowEnd, samples, failures, stoppedAt = null } = data;
	const start = timestamp(windowStart),
		end = timestamp(windowEnd),
		completed = timestamp(record.completed_at);
	ensure(
		timestamp(dep.created_at) <= start &&
			start < end &&
			end <= completed &&
			completed <= now,
		"invalid_health_window",
	);
	ensure(
		end - start >= BigInt(spec.minWindowSeconds) * 1000000n,
		"insufficient_health_window",
	);
	if (current)
		ensure(now - end <= BigInt(spec.maxAgeSeconds) * 1000000n, "stale_health");
	ensure(
		positive(samples) &&
			samples >= spec.minSamples &&
			Number.isSafeInteger(failures) &&
			failures >= 0 &&
			failures <= samples,
		"insufficient_health_samples",
	);
	const passed =
		10000n * BigInt(failures) <=
		BigInt(spec.maxErrorBasisPoints) * BigInt(samples);
	ensure(
		record.conclusion === (passed ? "success" : "failure"),
		"health_conclusion_mismatch",
	);
	if (stoppedAt != null) {
		const stop = timestamp(stoppedAt);
		ensure(
			!passed && end <= stop && stop <= completed,
			"invalid_stop_evidence",
		);
	}
	return [
		{
			appId: spec.appId,
			checkId: record.id,
			deploymentId: dep.id,
			digest: data.digest,
			failures,
			passed,
			samples,
			signal: spec.signal,
			stoppedAt,
			windowEnd,
			windowStart,
		},
		data,
	];
}

function statusAt(statuses, expected, now, start, cutoff = now) {
	const rows = statuses.map((s) => ({
		date: timestamp(s.created_at),
		state: s.state,
	}));
	ensure(
		rows[0].date <= now &&
			rows.every((row, i) => !i || row.date <= rows[i - 1].date),
		"invalid_status_order",
	);
	ensure(
		rows.length < 20 || rows.at(-1).date < start,
		"status_window_incomplete",
	);
	const selected = rows.filter((row) => row.date <= cutoff);
	ensure(
		selected.length && expected.includes(selected[0].state),
		"deployment_status_unconfirmed",
	);
	ensure(
		selected.every((row) => row.date < start || expected.includes(row.state)),
		"health_predates_latest_attempt",
	);
}

async function observe(plan, fetchRoute, now, provenance) {
	ensure(plan?.schemaVersion === 1, "invalid_plan_version");
	const {
		repository: repo,
		environment: env,
		deploymentId: id,
		task = "deploy",
		build,
		health: signal,
		artifact,
		recovery,
	} = plan;
	ensure(
		matches(
			repo,
			/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/,
		) && label(env),
		"invalid_target",
	);
	const get = (path) => fetchRoute(`/repos/${repo}/${path}`);
	const saved = plan.runFile ? integration(plan, provenance) : null;
	const { task: recoveryTask = task } = recovery ?? {};
	ensure(
		[task, recoveryTask].every((t) =>
			matches(t, /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$/),
		),
		"invalid_deployment_task",
	);
	const [candidate, statuses] = await deployment(get, id, env, task);
	Object.assign(provenance, {
		deploymentId: id,
		deploymentRevision: candidate.sha,
		deploymentState: statuses[0].state,
		deploymentURL: `https://api.github.com/repos/${repo}/deployments/${id}`,
		environment: env,
		repository: repo,
		task,
	});
	ensure(saved, "integration_missing");
	const { primary, terminal, target } = saved;
	await confirmPr(get, repo, primary, target);
	if (!equal(terminal, primary)) await confirmPr(get, repo, terminal, target);
	const revision = terminal.groupHead;
	ensure(revision === candidate.sha, "deployment_revision_mismatch");

	ensure(
		[build, signal].every((spec) => positive(spec?.appId) && label(spec.name)),
		"invalid_check_configuration",
	);
	ensure(
		build.appId !== signal.appId || build.name !== signal.name,
		"distinct_checks_required",
	);
	ensure(
		matches(artifact, /^[a-zA-Z0-9][a-zA-Z0-9./_:-]{0,199}$/) &&
			matches(signal.signal, /^[\p{L}\p{N}_.:-]{1,100}$/u),
		"invalid_artifact_or_signal",
	);
	const basis = signal.maxErrorBasisPoints;
	ensure(
		[signal.minSamples, signal.minWindowSeconds, signal.maxAgeSeconds].every(
			positive,
		) &&
			Number.isSafeInteger(basis) &&
			basis >= 0 &&
			basis < 10000,
		"invalid_health_policy",
	);
	const [record, built] = await check(get, build, revision);
	ensure(
		record.conclusion === "success" &&
			built.artifact === artifact &&
			digest(built.digest),
		"build_provenance_mismatch",
	);
	ensure(timestamp(record.completed_at) <= now, "invalid_build_time");
	provenance.build = {
		appId: build.appId,
		artifact,
		checkId: record.id,
		digest: built.digest,
	};

	const latest = await latestDeployment(get, env);
	provenance.currentDeploymentId = latest;
	const current = latest === id;
	const [receipt, detail] = await health(
		get,
		signal,
		artifact,
		candidate,
		now,
		current,
	);
	ensure(receipt.checkId !== record.id, "distinct_checks_required");
	ensure(receipt.digest === built.digest, "deployed_digest_mismatch");
	provenance.candidateHealth = receipt;
	const started = timestamp(receipt.windowStart);
	ensure(
		timestamp(record.completed_at) <= started,
		"build_after_health_window",
	);
	const confirmed = "health_changed_during_observation";
	const changed = "status_changed_during_observation";
	let verdict, recheckRecovery;
	if (receipt.passed) {
		ensure(current, "superseded_deployment");
		statusAt(statuses, ["success"], now, started);
		verdict = ["verified", "candidate_healthy"];
	} else if (current) {
		statusAt(statuses, ["error", "failure"], now, started);
		verdict = [
			"failed",
			receipt.stoppedAt ? "rollout_stopped" : "candidate_unhealthy",
		];
	} else {
		ensure(receipt.stoppedAt && recovery, "recovery_unconfirmed");
		const { priorDeploymentId, priorHealthCheckId } = recovery;
		ensure(
			latest === recovery.deploymentId &&
				![id, latest].includes(priorDeploymentId) &&
				positive(priorHealthCheckId),
			"recovery_identity_mismatch",
		);
		const [restored, restoredStatus] = await deployment(
			get,
			latest,
			env,
			recoveryTask,
		);
		const restoredAt = timestamp(restored.created_at);
		ensure(timestamp(receipt.stoppedAt) <= restoredAt, "recovery_before_stop");
		statusAt(statuses, ["error", "failure"], now, started, restoredAt);
		const [prior, priorStatus] = await deployment(
			get,
			priorDeploymentId,
			env,
			task,
		);
		const [previous, previousDetail] = await health(
			get,
			signal,
			artifact,
			prior,
			now,
			false,
			priorHealthCheckId,
		);
		const created = timestamp(candidate.created_at);
		ensure(
			previous.passed && timestamp(previous.windowEnd) <= created,
			"prior_health_unconfirmed",
		);
		statusAt(
			priorStatus,
			["success"],
			now,
			timestamp(previous.windowStart),
			created,
		);
		const [present, presentDetail] = await health(
			get,
			signal,
			artifact,
			restored,
			now,
			true,
		);
		ensure(
			present.passed &&
				present.digest === previous.digest &&
				present.digest !== receipt.digest &&
				presentDetail.recoveredFromDeploymentId === id,
			"rollback_digest_or_link_mismatch",
		);
		statusAt(restoredStatus, ["success"], now, timestamp(present.windowStart));
		Object.assign(provenance, {
			priorHealth: previous,
			recoveryHealth: present,
		});
		verdict = ["recovered", "prior_healthy_artifact_restored"];
		recheckRecovery = async () => {
			ensure(
				equal(
					await health(
						get,
						signal,
						artifact,
						prior,
						now,
						false,
						priorHealthCheckId,
					),
					[previous, previousDetail],
				),
				confirmed,
			);
			ensure(
				equal(await deployment(get, priorDeploymentId, env, task), [
					prior,
					priorStatus,
				]),
				changed,
			);
			ensure(
				equal(await health(get, signal, artifact, restored, now, true), [
					present,
					presentDetail,
				]),
				confirmed,
			);
			ensure(
				equal(await deployment(get, latest, env, recoveryTask), [
					restored,
					restoredStatus,
				]),
				changed,
			);
		};
	}
	// Re-read each non-atomic provider observation before publishing a verdict.
	ensure(
		equal(await check(get, build, revision), [record, built]),
		"build_changed_during_observation",
	);
	ensure(
		equal(await health(get, signal, artifact, candidate, now, current), [
			receipt,
			detail,
		]),
		confirmed,
	);
	await recheckRecovery?.();
	ensure(
		equal(await deployment(get, id, env, task), [candidate, statuses]),
		changed,
	);
	ensure(
		(await latestDeployment(get, env)) === latest,
		"deployment_changed_during_observation",
	);
	return verdict;
}

export async function evaluate(path, fetchRoute = github(), now = new Date()) {
	const provenance = {};
	const observedAt = now.toISOString();
	let state, reason;
	try {
		[state, reason] = await observe(
			local(path),
			fetchRoute,
			timestamp(observedAt),
			provenance,
		);
	} catch (error) {
		state = "pending";
		reason = error instanceof SnapshotError ? error.code : malformed;
	}
	return {
		observedAt,
		provenance,
		readOnly: true,
		reason,
		schemaVersion: 1,
		state,
	};
}

if (import.meta.main) {
	const argv = process.argv.slice(2);
	if (argv.includes("--help") || argv.includes("-h"))
		console.log("rollout_evidence.mjs --plan PATH");
	else
		try {
			const { plan } = flags(argv, ["plan"]);
			console.log(stringifyJSON(await evaluate(plan)));
		} catch {
			console.error("usage: rollout_evidence.mjs --plan PATH");
			process.exitCode = 2;
		}
}
