#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import {
	blobs,
	ClaimError,
	commitRecord,
	git,
	inventory,
	LEGACY_PREFIX,
	PREFIX,
	readFileJSON,
	remoteUrl,
	requireClaim,
	STORAGE_PATH,
	STORAGE_REF,
	snapshot,
	storageConfig,
	validId,
	validOid,
	validRemote,
	validResource,
} from "./claim-store.mjs";
import { runGh } from "./gh_snapshot.mjs";
import { parseJSON, stringifyJSON } from "./json.mjs";
import { keys, record } from "./snapshot-common.mjs";

const MAX_BATCH = 256;
const PLAN_LIMIT = 1024 * 1024;
const FENCE_REQUIRED =
	"Claim migration needs a verified GitHub remote and legacy branch creation fence";
const guard = {
	bypass_actors: [],
	conditions: { ref_name: { exclude: [], include: [`${LEGACY_PREFIX}*`] } },
	enforcement: "active",
	name: "Umpire legacy claim creation fence",
	rules: [{ type: "creation" }],
	target: "branch",
};

export class HiddenBypassActors extends ClaimError {}

async function readApi(endpoint) {
	const [output] = await runGh(
		["api", "--hostname", "github.com", endpoint],
		30,
		PLAN_LIMIT,
	);
	try {
		return parseJSON(
			new TextDecoder("utf-8", { fatal: true }).decode(output),
			(_object, key, source) => {
				if (key === "id")
					requireClaim(/^\d+$/.test(source), "Malformed ruleset ID");
			},
		);
	} catch {
		throw new ClaimError("Malformed GitHub response");
	}
}

export function remoteRepository(remote) {
	const endpoint = remoteUrl(remote);
	const match =
		/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([A-Za-z0-9-]+\/[A-Za-z0-9_.-]+?)(?:\.git)?$/.exec(
			endpoint,
		);
	return match && ![".", ".."].includes(match[1].split("/")[1])
		? match[1]
		: null;
}

export function sameRepository(actual, expected) {
	return (
		typeof actual === "string" &&
		typeof expected === "string" &&
		actual.toLowerCase() === expected.toLowerCase()
	);
}

async function repositoryIdentity(remote, repository) {
	requireClaim(
		sameRepository(remoteRepository(remote), repository),
		"Remote/repository mismatch",
	);
	const identity = await readApi(`repos/${repository}`);
	requireClaim(
		sameRepository(identity?.full_name, repository),
		"GitHub repository mismatch",
	);
	return identity.full_name;
}

export async function verifyGuard(repository, id) {
	requireClaim(validId(id), "A verified creation-fence ruleset ID is required");
	const rule = await readApi(`repos/${repository}/rulesets/${id}`);
	requireClaim(record(rule), "Missing legacy creation fence");
	if (!Object.hasOwn(rule, "bypass_actors")) {
		throw new HiddenBypassActors(
			"GitHub withheld bypass actors. Verifying claim storage requires write access to this ruleset",
		);
	}
	requireClaim(
		rule.id === id &&
			Object.entries(guard).every(
				([key, value]) => key === "name" || isDeepStrictEqual(rule[key], value),
			),
		"Legacy fence must be active, creation-only, exact-scope and have no bypass actors",
	);
}

async function findGuard(repository) {
	for (let page = 1; page <= 20; page++) {
		const rules = await readApi(
			"repos/" +
				repository +
				"/rulesets?includes_parents=false&per_page=100&page=" +
				page,
		);
		requireClaim(
			Array.isArray(rules) && rules.every(record),
			"Malformed repository ruleset list",
		);
		const existing = rules.find((rule) => rule.name === guard.name);
		if (existing) {
			await verifyGuard(repository, existing.id);
			return existing.id;
		}
		if (rules.length < 100) return null;
	}
	throw new ClaimError("Too many rulesets to confirm claim storage");
}

async function ensureGuard(repository) {
	const existing = await findGuard(repository);
	if (existing) return existing;
	const details = await readApi(`repos/${repository}`);
	requireClaim(
		details?.permissions?.admin === true,
		"A repository administrator must enable the Umpire legacy claim creation fence",
	);
	// A lost response must be resolved by discovery, never by a second POST.
	spawnSync(
		"gh",
		[
			"api",
			"--hostname",
			"github.com",
			"--method",
			"POST",
			`repos/${repository}/rulesets`,
			"--input",
			"-",
		],
		{
			input: stringifyJSON(guard),
			killSignal: "SIGKILL",
			stdio: ["pipe", "ignore", "ignore"],
			timeout: 30000,
		},
	);
	const created = await findGuard(repository);
	requireClaim(
		created,
		"Could not verify the Umpire creation fence. Check repository rule permissions",
	);
	return created;
}

async function makePlan(remote, repository) {
	const canonical = await repositoryIdentity(remote, repository);
	const { refs, records } = snapshot(remote);
	const legacy = records.filter((record) =>
		record.ref.startsWith(LEGACY_PREFIX),
	);
	const released = legacy.filter((record) => record.state === "released");
	return {
		activeLegacyClaims: legacy.length - released.length,
		moves: released
			.slice(0, MAX_BATCH)
			.map(({ resource, token }) => ({ head: token, resource })),
		remainingReleasedClaims: Math.max(0, released.length - MAX_BATCH),
		repository: canonical,
		requiredGuard: guard,
		schemaVersion: 1,
		storageHead: refs.get(STORAGE_REF) ?? null,
	};
}

function validatePlan(plan) {
	requireClaim(
		keys(plan, [
			"schemaVersion",
			"repository",
			"storageHead",
			"moves",
			"activeLegacyClaims",
			"remainingReleasedClaims",
			"requiredGuard",
		]) &&
			plan.schemaVersion === 1 &&
			typeof plan.repository === "string" &&
			isDeepStrictEqual(plan.requiredGuard, guard),
		"Malformed migration plan",
	);
	requireClaim(
		plan.storageHead === null || validOid(plan.storageHead),
		"Malformed storage expectation",
	);
	requireClaim(
		[plan.activeLegacyClaims, plan.remainingReleasedClaims].every(
			(n) => Number.isSafeInteger(n) && n >= 0,
		),
		"Malformed migration counts",
	);
	requireClaim(
		Array.isArray(plan.moves) && plan.moves.length <= MAX_BATCH,
		"Migration batch exceeds limit",
	);
	const seen = new Set();
	for (const row of plan.moves) {
		requireClaim(
			keys(row, ["resource", "head"]) &&
				validResource(row.resource) &&
				validOid(row.head),
			"Malformed migration target",
		);
		requireClaim(!seen.has(row.resource), "Duplicate migration target");
		seen.add(row.resource);
	}
}

async function applyPlan(remote, plan, ruleset) {
	validatePlan(plan);
	const repository = await repositoryIdentity(remote, plan.repository);
	await verifyGuard(repository, ruleset);
	const { refs, records } = snapshot(remote);
	requireClaim(
		(refs.get(STORAGE_REF) ?? null) === plan.storageHead,
		"Storage changed; prepare a fresh plan",
	);
	if (plan.storageHead) {
		const config = storageConfig(plan.storageHead);
		requireClaim(
			sameRepository(config.repository, repository) &&
				config.ruleset_id === ruleset,
			"Storage/repository/fence mismatch",
		);
	}
	const current = new Map(records.map((row) => [row.resource, row]));
	for (const { resource, head } of plan.moves) {
		const row = current.get(resource);
		requireClaim(
			row?.ref === LEGACY_PREFIX + resource &&
				head === row.token &&
				row.state === "released",
			"A planned claim changed or became active; prepare a fresh plan",
		);
	}
	const leases = [],
		updates = [];
	let storageHead = plan.storageHead;
	if (!storageHead) {
		storageHead = commitRecord(
			STORAGE_PATH,
			{
				legacy_prefix: LEGACY_PREFIX,
				prefix: PREFIX,
				repository,
				ruleset_id: ruleset,
				version: 1,
			},
			"chore(umpire): use non-branch coordination refs",
		);
		leases.push(`--force-with-lease=${STORAGE_REF}:`);
		updates.push(`${storageHead}:${STORAGE_REF}`);
	}
	for (const { resource, head } of plan.moves) {
		const old = LEGACY_PREFIX + resource;
		const next = PREFIX + resource;
		git(["update-ref", `refs/umpire-migration-backup/${head}`, head]);
		leases.push(
			`--force-with-lease=${old}:${head}`,
			`--force-with-lease=${next}:`,
		);
		updates.push(`${head}:${next}`, `:${old}`);
	}
	if (updates.length) {
		// Copy and delete share a single transaction fenced against old clients.
		await verifyGuard(repository, ruleset);
		git([
			"push",
			"--atomic",
			"--porcelain",
			"--no-follow-tags",
			...leases,
			remote,
			...updates,
		]);
	}
	const after = inventory(remote);
	requireClaim(
		after.get(STORAGE_REF) === storageHead,
		"Uncertain cutover; inspect remote before retrying",
	);
	for (const { resource, head } of plan.moves) {
		requireClaim(
			!after.has(LEGACY_PREFIX + resource) &&
				after.get(PREFIX + resource) === head,
			"Uncertain migration readback; inspect remote before retrying",
		);
	}
	return {
		migrated: plan.moves.length,
		remainingLegacyClaims: [...after.keys()].filter((ref) =>
			ref.startsWith(LEGACY_PREFIX),
		).length,
		repository,
		storageHead,
	};
}

export async function ensureStorage(remote, repository) {
	const endpoint = remoteRepository(remote);
	if (repository)
		requireClaim(
			sameRepository(endpoint, repository),
			"Remote/repository mismatch",
		);
	if (!endpoint) {
		const local = git(["remote", "get-url", remote]);
		requireClaim(
			isAbsolute(local) &&
				statSync(local, { throwIfNoEntry: false })?.isDirectory() &&
				git([
					"config",
					"--file",
					join(local, "config"),
					"--get-all",
					"receive.hideRefs",
				]) === LEGACY_PREFIX.slice(0, -1),
			FENCE_REQUIRED,
		);
	}
	const refs = inventory(remote);
	const head = refs.get(STORAGE_REF);
	if (head) {
		const [[, , content]] = [...blobs([[STORAGE_REF, head]], remote)];
		const config = storageConfig(head, content);
		requireClaim(
			!endpoint || sameRepository(config.repository, endpoint),
			"Storage/repository mismatch",
		);
		if (![...refs.keys()].some((ref) => ref.startsWith(LEGACY_PREFIX))) {
			if (endpoint) await verifyGuard(endpoint, config.ruleset_id);
			return refs;
		}
	}
	requireClaim(endpoint, FENCE_REQUIRED);
	let plan = await makePlan(remote, endpoint);
	let ruleset;
	if (plan.storageHead) {
		const config = storageConfig(plan.storageHead);
		requireClaim(
			sameRepository(config.repository, endpoint),
			"Storage/repository mismatch",
		);
		ruleset = config.ruleset_id;
		if (!plan.moves.length) {
			await verifyGuard(endpoint, ruleset);
			return;
		}
	} else {
		ruleset = await ensureGuard(plan.repository);
	}
	while (plan.moves.length || !plan.storageHead) {
		try {
			await applyPlan(remote, plan, ruleset);
		} catch (error) {
			if (!(error instanceof ClaimError)) throw error;
			// A concurrent cutover or lost push reply is safe only when every move is confirmed.
			const after = await makePlan(remote, endpoint);
			if (!after.storageHead || after.moves.length) throw error;
			const config = storageConfig(after.storageHead);
			if (!sameRepository(config.repository, endpoint)) throw error;
			const observed = inventory(remote);
			if (
				observed.get(STORAGE_REF) !== after.storageHead ||
				plan.moves.some(
					({ resource, head }) => observed.get(PREFIX + resource) !== head,
				)
			)
				throw error;
			await verifyGuard(endpoint, config.ruleset_id);
			return;
		}
		if (!plan.remainingReleasedClaims) return;
		plan = await makePlan(remote, endpoint);
	}
}

async function main() {
	const usage =
		"Usage: migrate_claims.mjs plan|apply|ensure --remote NAME [--repo OWNER/REPOSITORY] [--plan PATH --ruleset-id ID]";
	const option = { type: "string" };
	let parsed;
	try {
		parsed = parseArgs({
			allowPositionals: true,
			options: {
				help: { short: "h", type: "boolean" },
				plan: option,
				remote: option,
				repo: option,
				"ruleset-id": option,
			},
		});
		if (parsed.values.help) {
			console.log(usage);
			return 0;
		}
		requireClaim(
			parsed.positionals.length === 1 &&
				["plan", "apply", "ensure"].includes(parsed.positionals[0]) &&
				validRemote(parsed.values.remote),
		);
	} catch {
		console.error(usage);
		return 2;
	}
	const { remote, repo, plan, "ruleset-id": id } = parsed.values;
	const [action] = parsed.positionals;
	try {
		let result;
		if (action === "ensure") {
			requireClaim(repo, "Setup requires an explicit repository");
			await ensureStorage(remote, repo);
			result = { storage: "ready" };
		} else if (action === "plan") {
			requireClaim(repo, "Planning requires --repo");
			result = await makePlan(remote, repo);
		} else {
			requireClaim(
				typeof id === "string" && /^[1-9]\d*$/.test(id),
				"Invalid ruleset ID",
			);
			result = await applyPlan(
				remote,
				readFileJSON(
					plan,
					PLAN_LIMIT,
					"Apply requires an absolute saved plan path",
				),
				parseJSON(id),
			);
		}
		console.log(stringifyJSON(result));
		return 0;
	} catch (error) {
		console.error(
			stringifyJSON({
				error:
					error instanceof HiddenBypassActors
						? error.message
						: "Migration stopped; inspect the plan, fence and remote state before retrying",
			}),
		);
		return 1;
	}
}

if (import.meta.main) process.exitCode = await main();
