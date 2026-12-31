#!/usr/bin/env bun
import { randomInt, randomUUID } from "node:crypto";
import {
	closeSync,
	constants,
	existsSync,
	fsyncSync,
	openSync,
	writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { parseArgs } from "node:util";
import {
	BATCH_LIMIT,
	CLAIM_PATH,
	ClaimError,
	claimRecords,
	commitRecord,
	git,
	inventory,
	LEGACY_PREFIX,
	nowMicros,
	PREFIX,
	parseClock,
	readFileJSON,
	requireClaim,
	STORAGE_REF,
	snapshot,
	storageConfig,
	validateRemote,
	validOid,
	validRemote,
	validResource,
} from "./claim-store.mjs";
import { stringifyJSON } from "./json.mjs";
import {
	ensureStorage,
	HiddenBypassActors,
	remoteRepository,
	sameRepository,
	verifyGuard,
} from "./migrate_claims.mjs";
import { keys, record } from "./snapshot-common.mjs";

const ACTIONS = ["acquire", "renew", "release"];
const LEASE_MS = 900_000;
const validRun = (value) =>
	typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);
const stamp = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

class ClaimOccupied extends ClaimError {}

function batchResources(resources) {
	requireClaim(
		resources.length > 0 &&
			resources.length <= BATCH_LIMIT &&
			resources.every(validResource) &&
			new Set(resources).size === resources.length,
		"Expected unique canonical resources in a bounded batch",
	);
	return resources;
}

function readClaims(remote, resources) {
	const { refs, records } = snapshot(remote, resources);
	return {
		claims: new Map(records.map((row) => [row.resource, row])),
		head: refs.get(STORAGE_REF),
	};
}

async function preflight(remote, resources) {
	const { head, claims } = readClaims(remote, resources);
	let fence = "setup-required";
	if (head) {
		const config = storageConfig(head);
		const endpoint = remoteRepository(remote);
		requireClaim(
			sameRepository(endpoint, config.repository),
			"Storage/repository mismatch",
		);
		try {
			await verifyGuard(endpoint, config.ruleset_id);
			fence = "verified";
		} catch (error) {
			fence =
				error instanceof HiddenBypassActors
					? "ruleset-access-required"
					: "unconfirmed";
		}
	}
	return { claims: Object.fromEntries(claims), fence };
}

function cleanupReleased(remote, refs, reserved) {
	const retention = process.env.UMPIRE_CLAIM_RETENTION_DAYS ?? "7";
	if (!refs?.size || retention === "0") return;
	try {
		requireClaim(
			/^[1-9][0-9]{0,3}$/.test(retention),
			"Set UMPIRE_CLAIM_RETENTION_DAYS to 0 through 9999",
		);
		const cutoff = nowMicros() - BigInt(retention) * 86_400_000_000n;
		const deadline = performance.now() + 8000;
		const candidates = [...refs].filter(
			([ref]) =>
				ref.startsWith(PREFIX) && !reserved.includes(ref.slice(PREFIX.length)),
		);
		if (candidates.length > BATCH_LIMIT) {
			for (let i = 0; i < BATCH_LIMIT; i++) {
				const j = randomInt(i, candidates.length);
				[candidates[i], candidates[j]] = [candidates[j], candidates[i]];
			}
			candidates.length = BATCH_LIMIT;
		}
		const stale = [];
		for (const row of claimRecords(candidates, remote, deadline)) {
			if (row.state !== "released") continue;
			const released = parseClock(row.updated_at);
			if (
				released <= cutoff &&
				parseClock(row.expires_at) - released === BigInt(LEASE_MS) * 1000n
			)
				stale.push(row);
		}
		if (!stale.length) return;
		git(
			[
				"push",
				"--atomic",
				"--porcelain",
				"--no-follow-tags",
				...stale.map((row) => `--force-with-lease=${row.ref}:${row.token}`),
				remote,
				...stale.map((row) => `:${row.ref}`),
			],
			undefined,
			deadline,
		);
		const after = inventory(
			remote,
			stale.map((row) => row.resource),
			deadline,
		);
		requireClaim(
			!stale.some((row) => after.has(row.ref)),
			"A cleanup target is still present or has been reacquired",
		);
	} catch (error) {
		console.error(
			"Acquisition confirmed. Released claim cleanup deferred: " +
				safeError(error),
		);
	}
}

function validMetadata(project, scope) {
	const bounded = (value) =>
		typeof value === "string" && value.length <= 200 && value.isWellFormed();
	return (
		bounded(project) &&
		Array.isArray(scope) &&
		scope.length <= 30 &&
		scope.every(
			(value) =>
				bounded(value) &&
				value &&
				!/^(?:[/\\~]|file:|[A-Za-z]:)/.test(value) &&
				!value.includes("://") &&
				!value.includes(".."),
		)
	);
}

async function checkPublication(project, scope, run, resources) {
	requireClaim(
		validMetadata(project, scope),
		"Claim publication withheld. Check the project and scope names and lengths.",
	);
	try {
		const bundled = join(import.meta.dir, "publication.ts");
		const policy = await import(
			existsSync(bundled)
				? bundled
				: join(import.meta.dir, "../runtime/publication.ts")
		);
		policy.assertPublishable([project, scope, run, resources]);
	} catch {
		throw new ClaimError(
			"Claim publication withheld. Use public-safe project and scope identifiers and verify the installation.",
		);
	}
}

async function prepareStorage(remote) {
	try {
		return await ensureStorage(remote);
	} catch (error) {
		if (error instanceof ClaimError) throw error;
		throw new ClaimError(
			"Cannot verify claim storage. Check GitHub access and repository rules, then retry",
		);
	}
}

function loadBatchFile(path) {
	const value = readFileJSON(
		path,
		131072,
		"Use an absolute path to a regular batch file",
	);
	requireClaim(record(value), "Expected a claim batch object");
	return value;
}

function saveReceipt(path, receipt) {
	requireClaim(isAbsolute(path), "Use an absolute path for the claim receipt");
	const file = openSync(
		path,
		constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY,
		0o600,
	);
	try {
		writeFileSync(file, stringifyJSON(receipt));
		fsyncSync(file);
	} finally {
		closeSync(file);
	}
	const directory = openSync(dirname(path), constants.O_RDONLY);
	try {
		fsyncSync(directory);
	} finally {
		closeSync(directory);
	}
}

function receiptChanges(endpoint, receipt) {
	const { action, changes } = receipt;
	requireClaim(
		receipt.version === 1 &&
			receipt.endpoint === endpoint &&
			validRun(receipt.run) &&
			typeof receipt.batchId === "string" &&
			Array.isArray(changes) &&
			changes.every(record) &&
			ACTIONS.includes(action),
		"Invalid claim batch receipt or remote identity changed",
	);
	batchResources(changes.map((row) => row.resource));
	for (const row of changes) {
		requireClaim(
			[LEGACY_PREFIX + row.resource, PREFIX + row.resource].includes(row.ref) &&
				validOid(row.token) &&
				(row.previous === null ||
					row.previous === undefined ||
					validOid(row.previous)) &&
				(action !== "renew" || typeof row.priorExpiry === "string"),
			"Invalid claim batch change in receipt",
		);
	}
	return changes;
}

function batchReadback(remote, endpoint, receipt, extras = []) {
	const changes = receiptChanges(endpoint, receipt);
	const resources = batchResources([
		...changes.map((row) => row.resource),
		...extras,
	]);
	const { claims: observed } = readClaims(remote, resources);
	const claims = [];
	let leaseGap = false;
	const state = receipt.action === "release" ? "released" : "active";
	for (const row of changes) {
		const claim = observed.get(row.resource);
		const migrated =
			state === "released" &&
			row.ref.startsWith(LEGACY_PREFIX) &&
			claim?.ref === PREFIX + row.resource;
		requireClaim(
			claim &&
				(claim.ref === row.ref || migrated) &&
				Object.is(claim.token, row.token) &&
				claim.run === receipt.run &&
				claim.state === state,
			"Claim batch is unconfirmed; do not replay its receipt",
		);
		if (
			receipt.action === "renew" &&
			nowMicros() >= parseClock(row.priorExpiry)
		)
			leaseGap = true;
		claims.push(claim);
	}
	const result = { batchId: receipt.batchId, claims, leaseGap };
	if (extras.length)
		result.observed = Object.fromEntries(
			extras
				.filter((key) => observed.has(key))
				.map((key) => [key, observed.get(key)]),
		);
	return result;
}

function batchRequest(args, endpoint) {
	if (args.request) {
		requireClaim(
			!args["batch-action"] && !args.claim.length && !args["from-receipt"],
			"Use either a batch request file or inline batch arguments",
		);
		return loadBatchFile(args.request);
	}
	requireClaim(
		!args.resource.length && !args.expect,
		"Use --claim RESOURCE[=TOKEN] for inline batch selections",
	);
	const action = args["batch-action"];
	requireClaim(
		action && args.claim.length,
		"Inline batch requires --batch-action and a claim selection",
	);
	const confirmed = new Map();
	if (args["from-receipt"]) {
		const receipt = loadBatchFile(args["from-receipt"]);
		const changes = receiptChanges(endpoint, receipt);
		requireClaim(
			action !== "acquire" &&
				receipt.action !== "release" &&
				receipt.run === args.run,
			"An earlier active receipt must belong to the same run and remote",
		);
		for (const row of changes) confirmed.set(row.resource, row.token);
	}
	const claims = args.claim.map((selected) => {
		const equals = selected.indexOf("=");
		const resource = equals < 0 ? selected : selected.slice(0, equals);
		const expect =
			equals < 0
				? (confirmed.get(resource) ?? null)
				: selected.slice(equals + 1);
		requireClaim(
			equals < 0 || validOid(expect),
			"Invalid inline expected claim token",
		);
		requireClaim(
			action === "acquire" || expect !== null,
			"Renew/release requires an explicit token or a matching receipt entry",
		);
		return { expect, resource };
	});
	return {
		action,
		claims,
		project: args.project,
		run: args.run,
		scope: args.scope,
	};
}

function previousClaim(current, action, run, expected) {
	if (action === "acquire") {
		if (current && current.state !== "released")
			throw new ClaimOccupied(
				"Claim occupied, even if expired; coordinate release or explicit recovery",
			);
		return current?.token ?? null;
	}
	requireClaim(
		current?.state === "active" &&
			current.run === run &&
			expected === current.token,
		"Ownership/token mismatch; stop affected work",
	);
	return expected;
}

async function update(remote, endpoint, request, receiptPath) {
	const { action, run, claims, project = "", scope = [] } = request;
	const batch = Boolean(receiptPath);
	if (batch) {
		requireClaim(
			validRun(run) &&
				ACTIONS.includes(action) &&
				Array.isArray(claims) &&
				claims.every(record) &&
				validMetadata(project, scope),
			"Invalid claim batch request",
		);
		for (const row of claims) {
			requireClaim(
				keys(row, ["resource", "expect"]) &&
					(row.expect === null || validOid(row.expect)),
				"Invalid expected token in claim batch",
			);
		}
	}
	const resources = batchResources(claims.map((row) => row.resource));
	let refs;
	if (action === "acquire") {
		await checkPublication(project, scope, run, resources);
		refs = await prepareStorage(remote);
	}
	const { head, claims: current } = readClaims(remote, resources);
	const prior = claims.map(({ resource, expect }) => {
		const claim = current.get(resource);
		const previous = previousClaim(claim, action, run, expect);
		requireClaim(
			!batch || previous === expect,
			"Claim batch expected token changed; refresh ownership",
		);
		const ref = claim?.ref ?? PREFIX + resource;
		requireClaim(
			action !== "acquire" || (head && ref.startsWith(PREFIX)),
			"Claim storage changed. Refresh ownership before acquisition",
		);
		return { claim, previous, ref, resource };
	});
	const clock = Date.now();
	const batchId = randomUUID();
	const changes = prior.map(({ claim, previous, ref, resource }) => {
		const metadata = action === "acquire" ? { project, scope } : claim;
		const row = {
			expires_at: stamp(clock + LEASE_MS),
			project: metadata.project,
			resource,
			run,
			scope: metadata.scope,
			state: action === "release" ? "released" : "active",
			updated_at: stamp(clock),
			version: 1,
		};
		// Unique commit trailers distinguish concurrent same-second updates.
		const trailer = batch ? "Batch" : "Operation";
		const subject = `chore(umpire): ${action} ${resource}\n\nUmpire-Claim-${trailer}: ${batchId}`;
		const token = commitRecord(CLAIM_PATH, row, subject, previous);
		return {
			previous,
			priorExpiry: claim?.expires_at ?? null,
			ref,
			resource,
			token,
		};
	});
	const receipt = { action, batchId, changes, endpoint, run, version: 1 };
	if (batch) saveReceipt(receiptPath, receipt);
	git([
		"push",
		...(batch ? ["--atomic"] : []),
		"--porcelain",
		"--no-follow-tags",
		...changes.map(
			(row) => `--force-with-lease=${row.ref}:${row.previous ?? ""}`,
		),
		remote,
		...changes.map((row) => `${row.token}:${row.ref}`),
	]);

	function readback() {
		if (batch) return batchReadback(remote, endpoint, receipt);
		const observed = readClaims(remote, resources).claims.get(resources[0]);
		requireClaim(
			Object.is(observed?.token, changes[0].token),
			"Claim changed during readback; stop affected work",
		);
		return observed;
	}
	const result = readback();
	if (action === "acquire") cleanupReleased(remote, refs, resources);
	if (
		action === "release" &&
		changes.some((change) => change.ref.startsWith(LEGACY_PREFIX))
	) {
		try {
			await prepareStorage(remote);
		} catch (error) {
			console.error(
				`Claim release confirmed. Migration pending: ${safeError(error)}`,
			);
		}
		return readback();
	}
	return result;
}

function safeError(error) {
	return error instanceof ClaimError
		? error.message
		: "Claim file operation failed";
}

const usage =
	"Usage: claim.mjs status|list|acquire|renew|release|batch|batch-status|batch-readback|preflight --remote NAME [--resource KEY] [--run RUN] [--expect TOKEN] [--project NAME] [--scope SCOPE] [--request PATH] [--receipt PATH] [--batch-action acquire|renew|release] [--claim RESOURCE[=TOKEN]] [--from-receipt PATH]";

function options() {
	const option = { type: "string" };
	const multi = { default: [], multiple: true, type: "string" };
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		options: {
			"batch-action": option,
			claim: multi,
			expect: option,
			"from-receipt": option,
			help: { short: "h", type: "boolean" },
			project: { ...option, default: "" },
			receipt: option,
			remote: option,
			request: option,
			resource: multi,
			run: option,
			scope: multi,
		},
	});
	if (values.help) return values;
	const [action] = positionals;
	requireClaim(
		positionals.length === 1 &&
			[
				"status",
				"list",
				...ACTIONS,
				"batch",
				"batch-status",
				"batch-readback",
				"preflight",
			].includes(action),
		usage,
	);
	requireClaim(
		validRemote(values.remote),
		"remote must be a configured name, not a URL or option",
	);
	if (action === "status" || ACTIONS.includes(action))
		requireClaim(
			values.resource.length === 1 && validResource(values.resource[0]),
			"resource must be a canonical lowercase scope key",
		);
	if (ACTIONS.includes(action))
		requireClaim(validRun(values.run), "a unique run identity is required");
	if (action === "renew" || action === "release")
		requireClaim(
			validOid(values.expect),
			"renew/release requires the last confirmed token",
		);
	if (action === "batch" || action === "batch-readback")
		requireClaim(values.receipt, "batch and batch-readback require --receipt");
	if (values["batch-action"] !== undefined)
		requireClaim(ACTIONS.includes(values["batch-action"]), usage);
	if (action !== "batch")
		requireClaim(
			!values["batch-action"] &&
				!values.claim.length &&
				!values["from-receipt"],
			"inline batch arguments require the batch action",
		);
	return { ...values, action };
}

function execute(args) {
	const { action, remote, resource, receipt } = args;
	const endpoint = validateRemote(remote);
	switch (action) {
		case "list":
			return snapshot(remote).records;
		case "status":
			return readClaims(remote, resource).claims.get(resource[0]) ?? null;
		case "batch-status":
			return Object.fromEntries(
				readClaims(remote, batchResources(resource)).claims,
			);
		case "preflight":
			return preflight(remote, batchResources(resource));
		case "batch":
			return update(remote, endpoint, batchRequest(args, endpoint), receipt);
		case "batch-readback":
			return batchReadback(remote, endpoint, loadBatchFile(receipt), resource);
		default:
			return update(remote, endpoint, {
				...args,
				claims: [{ expect: args.expect, resource: resource[0] }],
			});
	}
}

async function main() {
	let args;
	try {
		args = options();
		if (args.help) {
			console.log(usage);
			return 0;
		}
	} catch (error) {
		console.error(error instanceof ClaimError ? error.message : usage);
		return 2;
	}
	const start = performance.now();
	try {
		console.log(stringifyJSON(await execute(args)));
		return 0;
	} catch (error) {
		const result = { error: safeError(error) };
		if (error instanceof ClaimOccupied)
			Object.assign(result, {
				elapsedMs: Math.round(performance.now() - start),
				status: "occupied",
			});
		console.error(stringifyJSON(result));
		return 1;
	}
}

if (import.meta.main) process.exitCode = await main();
