#!/usr/bin/env bun
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { devNull } from "node:os";
import { isAbsolute } from "node:path";
import { parseArgs } from "node:util";
import { parseJSON, stringifyJSON } from "./json.mjs";

export const SHA = /^[0-9a-f]{40}$/;
export const REPO =
	/^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const notice =
	"Offline Git facts only; saved-input freshness, HITL acceptance, claims, merge authorization and issue/project completion are not established.";
const liveNotice =
	"Live GitHub observations and Git tree facts only. Git objects may be downloaded locally. HITL acceptance, claims, merge authorization and issue/project completion are separate gates.";
const pending = ["policy_check_pending", "missing_policy_check"];

export class ProofError extends Error {}

export function ensure(condition, code) {
	if (!condition) throw new ProofError(code);
}

export const sha256 = (value) =>
	createHash("sha256").update(value).digest("hex");
export const object = (value) =>
	value !== null && typeof value === "object" && !Array.isArray(value);
export const matches = (expression, value) =>
	typeof value === "string" && expression.test(value);

export function flags(
	argv,
	required,
	optional = [],
	switches = [],
	repeatable = [],
) {
	const options = Object.create(null);
	for (const key of [...required, ...optional])
		options[key] = { type: "string" };
	for (const key of switches)
		options[key] = { default: false, type: "boolean" };
	for (const key of repeatable)
		options[key] = { default: [], multiple: true, type: "string" };
	try {
		const { values } = parseArgs({
			allowPositionals: false,
			args: argv,
			options,
			strict: true,
		});
		ensure(
			required.every((key) => values[key] !== undefined),
			"invalid_arguments",
		);
		return values;
	} catch {
		throw new ProofError("invalid_arguments");
	}
}

export function readBounded(path, limit, code) {
	const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
	try {
		ensure(fstatSync(fd).isFile(), "invalid_input_file");
		const data = Buffer.alloc(limit + 1);
		let length = 0;
		while (length <= limit) {
			const read = readSync(fd, data, length, data.length - length, null);
			if (!read) return data.subarray(0, length);
			length += read;
		}
		throw new ProofError(code);
	} finally {
		closeSync(fd);
	}
}

export const decode = (bytes) =>
	new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
const identityNumbers = new Set([
	"schemaVersion",
	"prNumber",
	"number",
	"primary",
	"id",
	"run_attempt",
	"workflow_id",
	"total_count",
]);

export function parseFacts(data) {
	try {
		const fractionalArrays = new WeakSet();
		const result = parseJSON(
			typeof data === "string" ? data : decode(data),
			(owner, key, source) => {
				if (/^-?\d+$/.test(source)) return;
				if (identityNumbers.has(key))
					throw new SyntaxError("Non-integer identity");
				if (Array.isArray(owner)) fractionalArrays.add(owner);
			},
		);
		ensure(!fractionalArrays.has(result?.workflows), "invalid_queue_policy");
		return result;
	} catch (error) {
		if (error.code === "ambiguous_json") throw new ProofError("ambiguous_json");
		throw error;
	}
}

export function readInput(path) {
	ensure(isAbsolute(path), "absolute_input_required");
	try {
		const data = readBounded(path, 65536, "input_limit");
		const value = parseFacts(data);
		ensure(object(value), "invalid_input");
		return [value, sha256(data)];
	} catch (error) {
		if (error instanceof ProofError) throw error;
		throw new ProofError("invalid_input");
	}
}

export class GitReader {
	constructor(directory, outputLimit = 65536) {
		ensure(isAbsolute(directory), "absolute_repository_required");
		this.directory = directory;
		this.outputLimit = outputLimit;
		this.deadline = performance.now() + 60000;
		this.environment = {
			...Object.fromEntries(
				Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")),
			),
			GIT_ALLOW_PROTOCOL: "",
			GIT_CONFIG_GLOBAL: devNull,
			GIT_CONFIG_NOSYSTEM: "1",
			GIT_NO_LAZY_FETCH: "1",
			GIT_NO_REPLACE_OBJECTS: "1",
			GIT_OPTIONAL_LOCKS: "0",
			GIT_TERMINAL_PROMPT: "0",
		};
	}
	async read(args, { ancestry = false, timeout = 5, fetch = false } = {}) {
		const remaining = Math.min(
			timeout * 1000,
			this.deadline - performance.now(),
		);
		ensure(remaining > 0, "proof_timeout");
		const detached = fetch && process.platform !== "win32";
		let child;
		try {
			child = spawn(
				"git",
				[
					"-c",
					"core.fsmonitor=false",
					"-c",
					`core.hooksPath=${devNull}`,
					...args,
				],
				{
					cwd: this.directory,
					detached,
					env: fetch
						? { ...this.environment, GIT_ALLOW_PROTOCOL: "https:ssh" }
						: this.environment,
					stdio: ["ignore", "pipe", "pipe"],
				},
			);
		} catch {
			throw new ProofError("git_unavailable");
		}
		const chunks = [];
		let size = 0;
		const stop = () => {
			try {
				if (detached && child.pid) process.kill(-child.pid, "SIGKILL");
				else if (child.exitCode === null) child.kill("SIGKILL");
			} catch {}
		};
		const code = await new Promise((resolve, reject) => {
			let timer = setTimeout(() => fail("git_timeout"), remaining);
			function fail(reason) {
				clearTimeout(timer);
				stop();
				child.stdout?.destroy();
				child.stderr?.destroy();
				reject(new ProofError(reason));
			}
			child.once("error", () => fail("git_unavailable"));
			child.once("exit", () => {
				clearTimeout(timer);
				timer = setTimeout(() => fail("git_pipe_timeout"), 1000);
			});
			child.once("close", (status) => {
				clearTimeout(timer);
				if (detached) stop();
				resolve(status);
			});
			for (const stream of [child.stdout, child.stderr]) {
				stream?.on("error", () => fail("git_pipe_failure"));
				stream?.on("data", (chunk) => {
					size += chunk.length;
					if (size > this.outputLimit) return fail("git_output_limit");
					if (stream === child.stdout) chunks.push(chunk);
				});
			}
		});
		ensure(code === 0 || (ancestry && code === 1), "git_read_failed");
		if (ancestry) return code === 0;
		try {
			return decode(Buffer.concat(chunks)).replace(/\r?\n$/, "");
		} catch {
			throw new ProofError("git_read_failed");
		}
	}
}

export async function verifyRemote(git, remote, repo) {
	ensure(matches(REPO, repo), "invalid_repository");
	ensure(
		matches(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/, remote),
		"invalid_remote",
	);
	const endpoint = await git.read(["remote", "get-url", "--all", remote]);
	const push = await git.read(["remote", "get-url", "--push", "--all", remote]);
	ensure(
		endpoint && !endpoint.includes("\n") && push === endpoint,
		"ambiguous_remote",
	);
	ensure(
		["https://github.com/", "git@github.com:", "ssh://git@github.com/"].some(
			(prefix) =>
				endpoint === prefix + repo || endpoint === `${prefix + repo}.git`,
		),
		"remote_identity_mismatch",
	);
	return endpoint;
}

export function targetBranch(value) {
	ensure(
		typeof value === "string" &&
			value.length <= 200 &&
			value !== "HEAD" &&
			!value.startsWith("refs/") &&
			!value.endsWith(".") &&
			!value.includes("..") &&
			value
				.split("/")
				.every(
					(part) =>
						/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(part) &&
						!part.endsWith(".lock"),
				),
		"invalid_target_branch",
	);
	return value;
}

export const validPR = (number) =>
	Number.isInteger(number) && number > 0 && number <= 2147483647;
function validatePacket(packet) {
	const keys = [
		"schemaVersion",
		"repo",
		"prNumber",
		"baseBranch",
		"acceptedHead",
		"acceptedBase",
		"acceptedTree",
	];
	ensure(
		Object.keys(packet).length === keys.length &&
			keys.every((key) => Object.hasOwn(packet, key)) &&
			packet.schemaVersion === 1,
		"invalid_packet",
	);
	ensure(matches(REPO, packet.repo), "invalid_repository");
	ensure(validPR(packet.prNumber), "invalid_pr_number");
	targetBranch(packet.baseBranch);
	for (const field of ["acceptedHead", "acceptedBase", "acceptedTree"])
		ensure(matches(SHA, packet[field]), "invalid_sha");
}

function observationTarget(observation, packet, preflight) {
	ensure(
		observation.number === packet.prNumber &&
			observation.url ===
				`https://github.com/${packet.repo}/pull/${packet.prNumber}`,
		"pr_identity_mismatch",
	);
	const open = preflight && observation.state === "OPEN";
	ensure(
		(open || observation.state === "MERGED") &&
			observation.baseRefName === packet.baseBranch,
		"not_merged_to_main",
	);
	ensure(
		observation.headRefOid === packet.acceptedHead,
		"accepted_head_mismatch",
	);
	return open;
}

export async function proveObservation(
	directory,
	remote,
	observation,
	packet,
	preflight = false,
) {
	validatePacket(packet);
	const open = observationTarget(observation, packet, preflight);
	const git = new GitReader(directory);
	await verifyRemote(git, remote, packet.repo);
	const tip = await git.read([
		"rev-parse",
		"--verify",
		`refs/remotes/${remote}/${packet.baseBranch}^{commit}`,
	]);
	ensure(SHA.test(tip), "invalid_fetched_main");
	return proveTree(git, observation, packet, tip, open);
}

async function proveTree(git, observation, packet, tip, open) {
	const { acceptedHead: head, acceptedBase: base, acceptedTree: tree } = packet;
	const commit = async (sha) =>
		ensure(
			(await git.read(["cat-file", "-t", sha])) === "commit",
			"invalid_commit_object",
		);
	const treeAt = (sha) => git.read(["rev-parse", "--verify", `${sha}^{tree}`]);
	const ancestor = (a, b) =>
		git.read(["merge-base", "--is-ancestor", a, b], { ancestry: true });
	await commit(head);
	await commit(base);
	ensure((await treeAt(head)) === tree, "accepted_tree_mismatch");
	ensure(await ancestor(base, head), "accepted_base_mismatch");
	const proof = {
		acceptedPacket: packet,
		notice,
		observedFetchedTarget: tip,
		readOnly: true,
		schemaVersion: 1,
	};
	if (packet.baseBranch === "main") proof.observedFetchedMain = tip;
	if (open) {
		ensure(
			observation.baseRefOid === base && tip === base,
			"accepted_base_changed",
		);
		return { ...proof, preflightTargetVerified: true };
	}
	const { number, url, state, headRefOid, baseRefName, mergedAt, mergeCommit } =
		observation;
	const merged = mergeCommit?.oid;
	ensure(matches(SHA, merged), "invalid_merge_commit");
	ensure(
		matches(/^[0-9]{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/, mergedAt) &&
			!mergedAt.startsWith("0000") &&
			Number.isFinite(Date.parse(mergedAt)) &&
			new Date(mergedAt).toISOString() === mergedAt.replace("Z", ".000Z"),
		"invalid_merge_time",
	);
	if (merged !== tip) await commit(merged);
	ensure(await ancestor(base, merged), "merged_base_mismatch");
	if (merged !== tip)
		ensure(await ancestor(merged, tip), "merge_not_on_fetched_main");
	ensure((await treeAt(merged)) === tree, "merged_tree_mismatch");
	return {
		...proof,
		deliveryTreeVerified: true,
		savedPullRequest: {
			baseRefName,
			headRefOid,
			mergeCommit: { oid: merged },
			mergedAt,
			number,
			state,
			url,
		},
	};
}

export function verifyCheckResults(observation, names) {
	const rows = observation.statusCheckRollup;
	ensure(Array.isArray(rows) && rows.every(object), "missing_policy_checks");
	let waiting;
	for (const name of names) {
		ensure(
			typeof name === "string" &&
				name.length > 0 &&
				Array.from(name).length <= 200,
			"invalid_policy_check",
		);
		const matched = rows.filter(
			(row) => (Object.hasOwn(row, "name") ? row.name : row.context) === name,
		);
		if (!matched.length) {
			waiting ??= "missing_policy_check";
			continue;
		}
		ensure(matched.length === 1, "ambiguous_policy_check");
		const [row] = matched;
		const check = row.__typename === "CheckRun";
		const context = row.__typename === "StatusContext";
		if (
			(check &&
				["QUEUED", "REQUESTED", "WAITING", "PENDING", "IN_PROGRESS"].includes(
					row.status,
				)) ||
			(context && ["EXPECTED", "PENDING"].includes(row.state))
		) {
			waiting ??= "policy_check_pending";
			continue;
		}
		ensure(
			(check && row.status === "COMPLETED" && row.conclusion === "SUCCESS") ||
				(context && row.state === "SUCCESS"),
			"policy_check_not_passed",
		);
	}
	if (waiting) throw new ProofError(waiting);
}

function policyProof(proof, observation, names, accepted, pullRequest) {
	if (names.length) {
		ensure(proof.preflightTargetVerified, "policy_requires_open_preflight");
		verifyCheckResults(observation, names);
		ensure(
			observation.isDraft === false &&
				observation.mergeStateStatus === "CLEAN" &&
				["", null, "APPROVED"].includes(observation.reviewDecision),
			"github_merge_requirements_pending",
		);
		proof.passedPolicyChecks = names;
	}
	return { ...proof, inputSha256: { accepted, pullRequest } };
}

async function githubObservation(args, timeout = 25) {
	const { runGh, SnapshotError } = await import("./gh_snapshot.mjs");
	try {
		const [raw] = await runGh(args, timeout, 1024 * 1024);
		const observation = parseFacts(raw);
		ensure(object(observation), "invalid_github_observation");
		return [observation, sha256(raw)];
	} catch (error) {
		if (error instanceof SnapshotError)
			throw new ProofError("github_observation_failed");
		throw error;
	}
}

function readPr(packet, fields, timeout) {
	return githubObservation(
		[
			"pr",
			"view",
			String(packet.prNumber),
			"--repo",
			`github.com/${packet.repo}`,
			"--json",
			fields,
		],
		timeout,
	);
}
function boundedChecks(observation) {
	const rows = observation.statusCheckRollup;
	ensure(
		Array.isArray(rows) && rows.length < 100,
		"unbounded_policy_check_rollup",
	);
}

async function fetchTarget(git, endpoint, tip) {
	try {
		await git.read(["cat-file", "-e", tip]);
		return false;
	} catch (error) {
		if (!(error instanceof ProofError) || error.message !== "git_read_failed")
			throw error;
	}
	ensure(
		(await git.read(["ls-remote", "--get-url", endpoint])) === endpoint,
		"remote_identity_mismatch",
	);
	await git.read(
		[
			"-c",
			"credential.https://github.com.helper=",
			"-c",
			"credential.https://github.com.helper=!gh auth git-credential",
			"fetch",
			"--no-tags",
			"--no-prune",
			"--no-prune-tags",
			"--no-recurse-submodules",
			"--no-auto-maintenance",
			"--no-write-commit-graph",
			"--no-write-fetch-head",
			"--refmap=",
			endpoint,
			tip,
		],
		{ fetch: true, timeout: 25 },
	);
	return true;
}

export async function proveDelivery(args) {
	const {
		accepted,
		remote,
		preflight,
		"repo-dir": directory,
		"policy-check": names,
	} = args;
	const [packet, packetHash] = readInput(accepted);
	if (!args.live) {
		const [observation, prHash] = readInput(args["pr-json"]);
		const proof = await proveObservation(
			directory,
			remote,
			observation,
			packet,
			preflight,
		);
		return policyProof(proof, observation, names, packetHash, prHash);
	}
	validatePacket(packet);
	const { repo, baseBranch: branch } = packet;
	const git = new GitReader(directory);
	const endpoint = await verifyRemote(git, remote, repo);
	const fields =
		"number,url,state,headRefOid,baseRefName,baseRefOid,mergeCommit,mergedAt" +
		(preflight
			? ",isDraft,reviewDecision,mergeStateStatus,statusCheckRollup"
			: "");
	const [observation, prHash] = await readPr(packet, fields);
	const open = observationTarget(observation, packet, preflight);
	if (names.length) boundedChecks(observation);
	const [ref, refHash] = await githubObservation([
		"api",
		"--method",
		"GET",
		"--hostname",
		"github.com",
		`repos/${repo}/git/ref/heads/${branch}`,
	]);
	const tip = ref.object?.sha;
	ensure(
		ref.ref === `refs/heads/${branch}` &&
			ref.object?.type === "commit" &&
			matches(SHA, tip),
		"invalid_target_observation",
	);
	if (open)
		ensure(
			tip === observation.baseRefOid && tip === packet.acceptedBase,
			"accepted_base_changed",
		);
	const fetchedTargetObject = await fetchTarget(git, endpoint, tip);
	ensure(
		(await git.read(["cat-file", "-t", tip])) === "commit",
		"invalid_fetched_main",
	);
	const proof = await proveTree(git, observation, packet, tip, open);
	const result = policyProof(proof, observation, names, packetHash, prHash);
	result.inputSha256.targetRef = refHash;
	return {
		...result,
		fetchedTargetObject,
		livePullRequest: observation,
		liveTargetRef: ref,
		notice: liveNotice,
	};
}

function waitingReason(error) {
	if (error instanceof ProofError && pending.includes(error.message))
		return error.message;
	throw error;
}

async function waitForPreflight(args, seconds) {
	const [packet, packetHash] = readInput(args.accepted);
	validatePacket(packet);
	const proveSamePacket = async () => {
		const proof = await proveDelivery(args);
		ensure(
			proof.inputSha256.accepted === packetHash,
			"accepted_packet_changed",
		);
		return proof;
	};
	let waiting;
	try {
		return await proveSamePacket();
	} catch (error) {
		waiting = waitingReason(error);
	}
	const started = performance.now();
	const deadline = started + seconds * 1000;
	while (true) {
		const remaining = deadline - performance.now();
		ensure(remaining > 0, waiting);
		await Bun.sleep(Math.min(15000, Math.ceil(remaining)));
		const [observation] = await readPr(
			packet,
			"number,url,state,headRefOid,baseRefName,baseRefOid,statusCheckRollup",
			Math.min(25, Math.max(1, (deadline - performance.now()) / 1000)),
		);
		ensure(
			observationTarget(observation, packet, true),
			"policy_requires_open_preflight",
		);
		ensure(
			observation.baseRefOid === packet.acceptedBase,
			"accepted_base_changed",
		);
		boundedChecks(observation);
		try {
			verifyCheckResults(observation, args["policy-check"]);
			break;
		} catch (error) {
			waiting = waitingReason(error);
		}
	}
	const ciWaitSeconds = Math.round(performance.now() - started) / 1000;
	ensure(readInput(args.accepted)[1] === packetHash, "accepted_packet_changed");
	return { ...(await proveSamePacket()), ciWaitSeconds };
}

export async function main(argv) {
	const args = flags(
		argv,
		["repo-dir", "remote", "accepted"],
		["pr-json", "wait-seconds"],
		["live", "preflight"],
		["policy-check"],
	);
	ensure(args.live !== (args["pr-json"] !== undefined), "invalid_arguments");
	const checks = args["policy-check"].length;
	ensure(!checks || args.preflight, "policy_requires_open_preflight");
	if (args["wait-seconds"] !== undefined) {
		ensure(/^[+-]?\d+$/.test(args["wait-seconds"]), "invalid_arguments");
		const seconds = Number(args["wait-seconds"]);
		ensure(
			args.live && args.preflight && checks && seconds >= 1 && seconds <= 900,
			"invalid_wait_options",
		);
		return waitForPreflight(args, seconds);
	}
	return proveDelivery(args);
}

export function helpRequested(argv) {
	return argv.some((arg) => arg === "--help" || arg === "-h");
}

if (import.meta.main && helpRequested(process.argv.slice(2))) {
	console.log(`Prove a delivery tree from an accepted packet and saved or live GitHub facts.
Usage: bun delivery_proof.mjs --repo-dir DIR --remote NAME --accepted FILE
  (--pr-json FILE | --live) [--preflight] [--policy-check NAME ...] [--wait-seconds 1..900]
Repeat --policy-check for required checks on an open PR. Waiting requires a live preflight.`);
} else if (import.meta.main) {
	try {
		console.log(stringifyJSON(await main(process.argv.slice(2))));
	} catch (error) {
		console.error(
			stringifyJSON({
				deliveryTreeVerified: false,
				error:
					error instanceof ProofError ? error.message : "delivery_proof_failed",
				readOnly: true,
			}),
		);
		process.exitCode = 1;
	}
}
