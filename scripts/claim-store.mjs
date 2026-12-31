import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { parseJSON, stringifyJSON } from "./json.mjs";
import { instant, keys, readInput, SnapshotError } from "./snapshot-common.mjs";

export const LEGACY_PREFIX = "refs/heads/umpire/claims/";
export const PREFIX = "refs/notes/umpire/claims/";
export const STORAGE_REF = "refs/notes/umpire/storage";
export const STORAGE_PATH = "storage.json";
export const CLAIM_PATH = "claim.json";
export const BATCH_LIMIT = 100;
export const validResource = (value) =>
	typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,127}$/.test(value);
export const validOid = (value) =>
	typeof value === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value);
export const validRemote = (value) =>
	typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(value);
export const validId = (value) =>
	(Number.isSafeInteger(value) || typeof value === "bigint") && value > 0;
export class ClaimError extends Error {}

export function requireClaim(condition, message) {
	if (!condition) throw new ClaimError(message);
}

const utf8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

export function git(args, input, deadline) {
	const timeout =
		deadline === undefined ? 60000 : Math.ceil(deadline - performance.now());
	requireClaim(timeout > 0, "Cleanup time limit reached");
	const result = spawnSync("git", args, {
		env: { ...process.env, GIT_NO_REPLACE_OBJECTS: "1" },
		input,
		killSignal: "SIGKILL",
		maxBuffer: 128 * 1024 * 1024,
		stdio: ["pipe", "pipe", "ignore"],
		timeout,
	});
	// Diagnostics can contain credentials and remote paths.
	requireClaim(
		result.error?.code !== "ETIMEDOUT",
		`git ${args[0]} timed out; read back before retrying`,
	);
	requireClaim(
		!result.error && result.status === 0,
		`git ${args[0]} failed; outcome may be uncertain, read back before retrying`,
	);
	return Buffer.isBuffer(input)
		? result.stdout
		: utf8.decode(result.stdout).replace(/\r?\n$/, "");
}

function parseRecord(text) {
	return parseJSON(text, (_record, key, source) => {
		if (
			[
				"version",
				"ruleset_id",
				"schemaVersion",
				"activeLegacyClaims",
				"remainingReleasedClaims",
			].includes(key)
		)
			requireClaim(/^-?\d+$/.test(source), "Invalid claim number");
	});
}

export function readFileJSON(path, limit, message) {
	try {
		return parseRecord(
			utf8.decode(
				readInput(
					path,
					limit,
					message,
					message,
					"Claim batch file is too large",
					true,
				),
			),
		);
	} catch (error) {
		if (error instanceof SnapshotError) throw new ClaimError(error.code);
		throw new ClaimError("Invalid claim batch JSON");
	}
}

export function parseClock(value) {
	try {
		return instant(value, "Malformed claim clock");
	} catch {
		throw new ClaimError("Malformed claim clock");
	}
}

export const nowMicros = () => BigInt(Date.now()) * 1000n;

export function remoteUrl(remote) {
	requireClaim(validRemote(remote), "remote must be a configured name");
	const fetch = git(["remote", "get-url", "--all", remote]);
	const push = git(["remote", "get-url", "--push", "--all", remote]);
	requireClaim(
		fetch && !/[\n\r]/.test(fetch) && fetch === push,
		"Claims require one identical fetch/push endpoint; verify a dedicated remote",
	);
	return fetch;
}

export function validateRemote(remote) {
	return createHash("sha256").update(remoteUrl(remote)).digest("hex");
}

export function inventory(remote, resources = ["*"], deadline) {
	const selectors = resources.flatMap((key) => [
		LEGACY_PREFIX + key,
		PREFIX + key,
	]);
	const found = git(
		["ls-remote", "--refs", remote, STORAGE_REF, ...selectors],
		undefined,
		deadline,
	);
	const refs = new Map();
	const seen = new Set();
	let notes = false;
	for (const line of found ? found.split(/\r?\n/) : []) {
		const parts = line.split(/\s+/);
		const [head, ref] = parts;
		requireClaim(
			parts.length === 2 && validOid(head),
			"Malformed claim inventory",
		);
		requireClaim(!refs.has(ref), "Ambiguous claim ref");
		if (ref !== STORAGE_REF) {
			const prefix = [PREFIX, LEGACY_PREFIX].find((value) =>
				ref.startsWith(value),
			);
			requireClaim(
				prefix && validResource(ref.slice(prefix.length)),
				"Malformed claim inventory",
			);
			const resource = ref.slice(prefix.length);
			requireClaim(
				!seen.has(resource),
				"Claim exists in both namespaces; stop and resolve ownership",
			);
			seen.add(resource);
			notes ||= prefix === PREFIX;
		}
		refs.set(ref, head);
	}
	requireClaim(
		!notes || refs.has(STORAGE_REF),
		"Notes claims require a verified storage cutover marker",
	);
	return refs;
}

export function storageConfig(
	head,
	content = git(["show", `${head}:${STORAGE_PATH}`]),
) {
	try {
		const record = parseRecord(content);
		requireClaim(
			keys(record, [
				"version",
				"prefix",
				"legacy_prefix",
				"repository",
				"ruleset_id",
			]) &&
				record.version === 1 &&
				record.prefix === PREFIX &&
				record.legacy_prefix === LEGACY_PREFIX &&
				typeof record.repository === "string" &&
				/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(record.repository) &&
				validId(record.ruleset_id),
		);
		return record;
	} catch {
		throw new ClaimError("Malformed storage marker; stop and resolve cutover");
	}
}

function recordAt(ref, head, content) {
	try {
		const record = parseRecord(content);
		requireClaim(
			record.version === 1 &&
				record.resource === ref.split("/").at(-1) &&
				["active", "released"].includes(record.state) &&
				typeof record.run === "string" &&
				typeof record.project === "string" &&
				Array.isArray(record.scope) &&
				record.scope.every((value) => typeof value === "string"),
		);
		return {
			...record,
			expired: parseClock(record.expires_at) <= nowMicros(),
			ref,
			token: head,
		};
	} catch {
		throw new ClaimError("Malformed claim; stop and resolve ownership");
	}
}

function blobKey(ref, head) {
	return `${head}:${ref === STORAGE_REF ? STORAGE_PATH : CLAIM_PATH}`;
}

// Git reports byte counts. Validate the framing and order before decoding each body.
export function* decodeBlobs(entries, raw, missing) {
	let offset = 0;
	for (const [ref, head] of entries) {
		const end = raw.indexOf(10, offset);
		requireClaim(end >= offset, "Missing or malformed claim blob");
		const header = raw.toString("latin1", offset, end);
		offset = end + 1;
		if (missing && header === `${blobKey(ref, head)} missing`) {
			missing.push([ref, head]);
			continue;
		}
		const parsed = /^blob (\d{1,18}) (\S+)$/.exec(header);
		requireClaim(
			parsed && parsed[2] === ref,
			"Missing or malformed claim blob",
		);
		const next = offset + Number(parsed[1]);
		requireClaim(
			next < raw.length && raw[next] === 10,
			"Incomplete claim blob",
		);
		let content;
		try {
			content = utf8.decode(raw.subarray(offset, next));
		} catch {
			throw new ClaimError("Invalid claim encoding");
		}
		yield [ref, head, content];
		offset = next + 1;
	}
	requireClaim(offset === raw.length, "Unexpected claim data");
}

function readBlobs(entries, missing, deadline) {
	const input = entries
		.map(([ref, head]) => `${blobKey(ref, head)} ${ref}\n`)
		.join("");
	const raw = git(
		["cat-file", "--batch=%(objecttype) %(objectsize) %(rest)"],
		Buffer.from(input),
		deadline,
	);
	return decodeBlobs(entries, raw, missing);
}

export function* blobs(refs, remote, deadline) {
	const entries = [...refs];
	for (let start = 0; start < entries.length; start += BATCH_LIMIT) {
		const missing = [];
		yield* readBlobs(
			entries.slice(start, start + BATCH_LIMIT),
			missing,
			deadline,
		);
		if (missing.length) {
			const heads = [...new Set(missing.map(([, head]) => head))].sort();
			git(
				[
					"fetch",
					"--quiet",
					"--no-tags",
					"--no-write-fetch-head",
					"--no-auto-maintenance",
					"--no-write-commit-graph",
					remote,
					...heads,
				],
				undefined,
				deadline,
			);
			yield* readBlobs(missing, undefined, deadline);
		}
	}
}

export function* claimRecords(refs, remote, deadline) {
	for (const [ref, head, content] of blobs(refs, remote, deadline)) {
		if (ref === STORAGE_REF) storageConfig(head, content);
		else yield recordAt(ref, head, content);
	}
}

export function snapshot(remote, resources) {
	const refs = inventory(remote, resources);
	const records = [...claimRecords(refs, remote)].sort((a, b) =>
		a.ref < b.ref ? -1 : a.ref > b.ref ? 1 : 0,
	);
	return { records, refs };
}

export function commitRecord(path, record, message, parent) {
	const blob = git(
		["hash-object", "-w", "--stdin"],
		`${stringifyJSON(record)}\n`,
	);
	const tree = git(["mktree"], `100644 blob ${blob}\t${path}\n`);
	return git(
		["commit-tree", tree, ...(parent ? ["-p", parent] : [])],
		`${message}\n`,
	);
}
