#!/usr/bin/env bun
import { randomUUID } from "node:crypto";
import {
	closeSync,
	constants,
	fstatSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	realpathSync,
	renameSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { hostname } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { isDeepStrictEqual as equal } from "node:util";
import {
	decode,
	ensure,
	flags,
	GitReader,
	helpRequested,
	ProofError,
	parseFacts,
	proveObservation,
	readBounded,
	readInput,
	SHA,
	sha256,
	targetBranch,
	validPR,
	verifyRemote,
} from "./delivery_proof.mjs";
import {
	Client,
	claimsSnapshot,
	runGh,
	SnapshotError,
} from "./gh_snapshot.mjs";
import { stringifyJSON } from "./json.mjs";

const runId = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/;
const branchPrefix = "refs/heads/";
const workflows = ["intake", "delivery"];
const gitState = [
	"index.lock",
	"MERGE_HEAD",
	"CHERRY_PICK_HEAD",
	"REVERT_HEAD",
	"BISECT_START",
	"rebase-apply",
	"rebase-merge",
	"sequencer",
];
const status = [
	"status",
	"--porcelain=v1",
	"-z",
	"--untracked-files=normal",
	"--ignore-submodules=none",
];
const real = realpathSync.native;
const lstat = (path) => lstatSync(path, { throwIfNoEntry: false });
function inside(path, root) {
	const rel = relative(root, path);
	return rel !== ".." && !rel.startsWith("../") && !isAbsolute(rel);
}
function absolute(path) {
	ensure(path && isAbsolute(path), "absolute_path_required");
	if (lstat(path)) return real(path);
	const normalized = path.replace(/\/+$/, "");
	return resolve(
		real(dirname(normalized)),
		normalized.slice(normalized.lastIndexOf("/") + 1),
	);
}

function ticketName(args) {
	let ticket = args.ticket.toLowerCase();
	if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(ticket))
		ticket = `u-${ticket.slice(0, 8)}`;
	else
		ensure(/^[a-z][a-z0-9_]*-[1-9][0-9]*$/.test(ticket), "invalid_ticket_key");
	const description = args.description
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
	ensure(description, "empty_short_description");
	const name = `${ticket}-${args.type}-${description}`;
	ensure(name.length <= 200, "worktree_name_too_long");
	return { branch: name, directory: name };
}

async function inventory(git) {
	const rows = [];
	const listing = await git.read(["worktree", "list", "--porcelain", "-z"]);
	for (const entry of listing.split("\0\0")) {
		if (!entry) continue;
		const fields = new Map();
		for (const line of entry.split("\0")) {
			const split = line.indexOf(" ");
			if (split === -1) fields.set(line, "");
			else fields.set(line.slice(0, split), line.slice(split + 1));
		}
		ensure(fields.get("worktree"), "invalid_worktree_inventory");
		rows.push({
			bare: fields.has("bare"),
			branch: fields.get("branch") ?? null,
			head: fields.get("HEAD") ?? null,
			locked: fields.has("locked"),
			path: fields.get("worktree"),
			prunable: fields.has("prunable"),
		});
	}
	ensure(rows.length, "invalid_worktree_inventory");
	return rows;
}

function identity(path) {
	const info = lstatSync(path, { bigint: true });
	ensure(info.isDirectory(), "worktree_identity_changed");
	const safe = (value) =>
		Number.isSafeInteger(Number(value)) ? Number(value) : value;
	return [path, safe(info.dev), safe(info.ino)];
}

export function containsMount(root, table) {
	return table
		.trimEnd()
		.split("\n")
		.some((line) => {
			const path = line.split(" ")[4];
			ensure(path?.startsWith("/"), "mount_inventory_unavailable");
			return inside(
				path.replace(/\\([0-7]{3})/g, (_, octal) =>
					String.fromCharCode(Number.parseInt(octal, 8)),
				),
				root,
			);
		});
}
function filesystemBlocker(root) {
	if (
		process.platform === "linux" &&
		containsMount(
			root,
			decode(
				readBounded(
					"/proc/self/mountinfo",
					1024 * 1024,
					"mount_inventory_unavailable",
				),
			),
		)
	)
		return "mounted_worktree_path";
	const device = lstatSync(root, { bigint: true }).dev;
	const stack = [root];
	while (stack.length) {
		const path = stack.pop();
		const info = lstatSync(path, { bigint: true });
		const parent = lstatSync(dirname(path), { bigint: true });
		if (
			!info.isDirectory() ||
			info.dev !== device ||
			parent.dev !== info.dev ||
			parent.ino === info.ino
		)
			return "mounted_worktree_path";
		for (const name of readdirSync(path, { encoding: "buffer" })) {
			const item = decode(name);
			if (path !== root && item.toLowerCase() === ".git")
				return "nested_git_checkout";
			const child = join(path, item);
			if (lstatSync(child).isDirectory()) stack.push(child);
		}
	}
	return null;
}

async function commonDir(git) {
	return real(
		await git.read(["rev-parse", "--path-format=absolute", "--git-common-dir"]),
	);
}
async function checkout(path, common) {
	const git = new GitReader(path, 8 * 1024 * 1024);
	ensure(
		real(path) === path &&
			(await git.read(["rev-parse", "--show-toplevel"])) === path &&
			(await commonDir(git)) === common,
		"worktree_identity_changed",
	);
	const admin = real(await git.read(["rev-parse", "--absolute-git-dir"]));
	ensure(
		dirname(admin) === join(common, "worktrees"),
		"worktree_identity_changed",
	);
	return { admin, git };
}
function privateAccess(info) {
	ensure(
		!(info.mode & 0o077) && info.uid === process.getuid(),
		"private_worktree_state_required",
	);
}
function privateState(directory, create = false) {
	if (create) {
		try {
			mkdirSync(directory, { mode: 0o700 });
		} catch (error) {
			if (error.code !== "EEXIST") throw error;
		}
	}
	const info = lstat(directory);
	if (!info) return false;
	ensure(info.isDirectory(), "private_worktree_state_required");
	privateAccess(info);
	return true;
}

async function lockState(directory, operation) {
	const fd = openSync(
		join(directory, "lock"),
		constants.O_CREAT | constants.O_RDWR | constants.O_NOFOLLOW,
		0o600,
	);
	let library;
	try {
		const info = fstatSync(fd);
		ensure(
			info.isFile() && info.nlink === 1,
			"private_worktree_state_required",
		);
		privateAccess(info);
		const { dlopen } = await import("bun:ffi");
		const symbols = { flock: { args: ["i32", "i32"], returns: "i32" } };
		if (process.platform === "darwin")
			library = dlopen("/usr/lib/libSystem.B.dylib", symbols);
		else if (process.platform === "linux") {
			try {
				library = dlopen("libc.so.6", symbols);
			} catch {
				library = dlopen("libc.so", symbols);
			}
		} else throw new ProofError("worktree_cleanup_requires_posix");
		const exclusive = 2,
			nonblocking = 4;
		ensure(
			library.symbols.flock(fd, exclusive | nonblocking) === 0,
			"worktree_operation_in_progress",
		);
		return await operation();
	} finally {
		closeSync(fd);
		library?.close();
	}
}

async function verifyCheckout(saved, path, common) {
	const { git, admin } = await checkout(path, common);
	ensure(
		equal(saved.checkout, identity(path)) &&
			equal(saved.admin, identity(admin)) &&
			equal(saved.common, identity(common)) &&
			(await git.read(["symbolic-ref", "HEAD"])) === saved.branch &&
			SHA.test(saved.start) &&
			(await git.read(["merge-base", "--is-ancestor", saved.start, "HEAD"], {
				ancestry: true,
			})),
		"worktree_identity_changed",
	);
	return git;
}

function storeRecord(directory, record, data) {
	const pending = join(directory, `.record-${randomUUID()}`);
	const fd = openSync(pending, "wx", 0o600);
	try {
		try {
			writeFileSync(fd, stringifyJSON(data));
		} finally {
			closeSync(fd);
		}
		renameSync(pending, record);
	} finally {
		if (lstat(pending)) unlinkSync(pending);
	}
}

async function start(args, git, common, directory) {
	const path = absolute(args.path);
	const {
		repo,
		remote,
		branch,
		base,
		run,
		workflow,
		"cleanup-on-complete": optIn,
	} = args;
	ensure(
		lstat(dirname(path))?.isDirectory() &&
			!inside(git.directory, path) &&
			!inside(path, common),
		"invalid_worktree_path",
	);
	ensure(!branch.startsWith("-"), "invalid_branch");
	const disposable = new Set();
	for (const entry of args["disposable-ignored"]) {
		const parts = entry.split("/").filter((p) => p && p !== ".");
		ensure(
			!isAbsolute(entry) && parts.length && !parts.includes(".."),
			"disposable_path_must_be_relative",
		);
		disposable.add(parts.join("/"));
	}
	ensure(!disposable.size || optIn, "cleanup_opt_in_required");
	await git.read(["check-ref-format", branchPrefix + branch]);
	await verifyRemote(git, remote, repo);
	const target = targetBranch(args["target-branch"] ?? "main");
	ensure(branch !== target, "isolated_delivery_branch_required");
	ensure(SHA.test(base), "starting_base_mismatch");
	const scope = {
		branch: branchPrefix + branch,
		disposableIgnored: [...disposable].sort(),
		optIn,
		remote,
		repo,
		run,
		schemaVersion: 1,
		start: base,
		targetBranch: target,
		workflow,
	};
	ensure(privateState(directory, true), "private_worktree_state_required");
	return lockState(directory, async () => {
		const record = join(directory, `${run}.json`);
		const result = { base, branch, cleanupOnComplete: optIn, path, run };
		if (lstat(record)) {
			const [saved] = readInput(record);
			ensure(
				Object.entries(scope).every(([key, value]) =>
					equal(saved[key], value),
				) &&
					Array.isArray(saved.checkout) &&
					saved.checkout.length === 3 &&
					saved.checkout[0] === path,
				"run_already_has_worktree",
			);
			await verifyCheckout(saved, path, common);
			return { ...result, resumed: true };
		}
		ensure(
			(await git.read([
				"rev-parse",
				"--verify",
				`refs/remotes/${remote}/${target}^{commit}`,
			])) === base,
			"starting_base_mismatch",
		);
		ensure(!lstat(args.path), "worktree_path_in_use");
		ensure(
			!(await inventory(git))
				.slice(1)
				.some((row) => inside(path, row.path) || inside(row.path, path)),
			"nested_worktree",
		);
		await new GitReader(git.directory).read(
			["worktree", "add", "--no-track", "-b", branch, "--", path, base],
			{ timeout: 60 },
		);
		const { admin } = await checkout(path, common);
		storeRecord(directory, record, {
			...scope,
			admin: identity(admin),
			checkout: identity(path),
			common: identity(common),
		});
		return { ...result, resumed: false };
	});
}

async function trackedFilesVisible(git) {
	const entries = await git.read(["ls-files", "-v", "-z"]);
	return !entries.split("\0").some((entry) => /^[a-z]|^S /.test(entry));
}

async function inspect(common, row, paths, record) {
	const reasons = [];
	if (!record) reasons.push("no_creation_record");
	else if (!record.optIn) reasons.push("cleanup_not_enabled");
	if (row.locked || row.prunable || row.bare || !row.branch) {
		reasons.push("locked_missing_bare_or_detached");
		return { status: "blocked", ...row, reasons };
	}
	if (paths.some((path) => path !== row.path && inside(path, row.path)))
		reasons.push("nested_worktree");
	let ignored = [],
		retainedIgnored = [];
	try {
		const { git, admin } = await checkout(row.path, common);
		if (
			record &&
			(!equal(identity(row.path), record.checkout) ||
				!equal(identity(admin), record.admin) ||
				row.branch !== record.branch)
		)
			reasons.push("worktree_identity_or_branch_changed");
		if (gitState.some((name) => lstat(join(admin, name))))
			reasons.push("git_operation_in_progress");
		const files = (await git.read([...status, "--ignored=matching"])).split(
			"\0",
		);
		ignored = files
			.filter((file) => file.startsWith("!! "))
			.map((file) => file.slice(3));
		retainedIgnored = ignored.filter(
			(entry) => !record?.disposableIgnored.includes(entry.replace(/\/+$/, "")),
		);
		if (retainedIgnored.length) reasons.push("ignored_files");
		if (files.some((file) => file && !file.startsWith("!! ")))
			reasons.push("worktree_has_changes");
		if (!reasons.length && !(await trackedFilesVisible(git)))
			reasons.push("tracked_file_inspection_incomplete");
	} catch {
		reasons.push("worktree_state_unavailable");
	}
	return {
		status: reasons.length ? "blocked" : "candidate",
		...row,
		ignored,
		reasons,
		retainedIgnored,
	};
}

async function verifyCloseout(args, git, common, record, head) {
	ensure(args.complete && args.quiescent, "completion_and_quiescence_required");
	await verifyRemote(git, record.remote, record.repo);
	const operator = args["operator-run"] ?? args.run;
	if (record.workflow === "intake") {
		ensure(operator === args.run, "intake_requires_creating_run");
		ensure(head === record.start && !args.accepted, "intake_head_changed");
	} else {
		ensure(args.accepted, "accepted_delivery_packet_required");
		ensure(
			!inside(absolute(args.accepted), record.checkout[0]),
			"acceptance_packet_must_be_outside_worktree",
		);
		const [packet] = readInput(args.accepted);
		const pr = packet.prNumber;
		ensure(
			validPR(pr) &&
				packet.repo === record.repo &&
				packet.baseBranch === (record.targetBranch ?? "main") &&
				packet.acceptedHead === head,
			"accepted_delivery_mismatch",
		);
		const [raw] = await runGh(
			[
				"pr",
				"view",
				String(pr),
				"--repo",
				`github.com/${record.repo}`,
				"--json",
				"number,url,state,headRefOid,headRefName,baseRefName,mergeCommit,mergedAt,isCrossRepository",
			],
			15,
			65536,
		);
		const observed = parseFacts(raw);
		ensure(
			observed?.isCrossRepository === false &&
				typeof observed.headRefName === "string" &&
				branchPrefix + observed.headRefName === record.branch,
			"delivery_branch_mismatch",
		);
		await proveObservation(git.directory, record.remote, observed, packet);
	}
	const delivery = `delivery-${sha256(record.branch.slice(branchPrefix.length))}`;
	let { claims } = await claimsSnapshot(new Client(), record.repo);
	const clone = `clone-${sha256(`${hostname()}:${common}`)}`;
	let expires;
	if (args.apply) {
		const token = process.env.UMPIRE_CLEANUP_CLONE_TOKEN;
		const guard = claims.find((claim) => claim.resource === clone);
		ensure(
			token &&
				Object.is(guard?.token, token) &&
				guard.run === operator &&
				guard.state === "active",
			"live_clone_claim_required",
		);
		expires = Date.parse(guard.expires_at);
		ensure(expires > Date.now() + 90000, "clone_claim_expires_soon");
		claims = claims.filter((claim) => claim.resource !== clone);
	} else {
		ensure(
			!claims.some(
				(claim) => claim.resource === clone && claim.state === "active",
			),
			"active_or_expired_clone_claim",
		);
	}
	const relevant = claims.filter(
		(claim) =>
			claim.run === args.run ||
			claim.run === operator ||
			claim.resource === delivery,
	);
	ensure(
		relevant.every((claim) => claim.state === "released"),
		"active_or_expired_claim",
	);
	ensure(
		relevant.some(
			(claim) =>
				claim.run === operator &&
				claim.resource !== clone &&
				(record.workflow === "intake" || claim.resource === delivery),
		),
		"claim_release_unverified",
	);
	return expires;
}

function blocked(result, reason) {
	return { ...result, reasons: [...result.reasons, reason], status: "blocked" };
}

function publicError(error, fallback) {
	if (error instanceof ProofError) return error.message;
	if (error instanceof SnapshotError) return error.code;
	return fallback;
}

async function close(args, git, common, record) {
	ensure(
		record && equal(record.common, identity(common)),
		"no_creation_record",
	);
	const path = record.checkout[0];
	ensure(!inside(real(process.cwd()), path), "leave_worktree_before_closeout");
	const rows = (await inventory(new GitReader(git.directory))).slice(1);
	const row = rows.find((entry) => entry.path === path);
	if (!row && !lstat(path)) return { path, status: "already_absent" };
	ensure(row, "worktree_registration_missing");
	let result = await inspect(
		common,
		row,
		rows.map((r) => r.path),
		record,
	);
	if (result.status === "blocked") return result;
	let expires;
	try {
		expires = await verifyCloseout(args, git, common, record, row.head);
	} catch (error) {
		return blocked(result, publicError(error, "delivery_observation_invalid"));
	}
	if (args.apply) {
		const freshRows = (await inventory(new GitReader(git.directory))).slice(1);
		const fresh = freshRows.find((entry) => entry.path === path);
		ensure(equal(fresh, row), "worktree_changed_before_removal");
		result = await inspect(
			common,
			fresh,
			freshRows.map((r) => r.path),
			record,
		);
		if (result.status === "blocked") return result;
	}
	const blocker = filesystemBlocker(path);
	if (blocker) return blocked(result, blocker);
	if (!args.apply) return { ...result, status: "eligible" };
	ensure(expires > Date.now() + 70000, "clone_claim_expires_soon");
	try {
		await new GitReader(git.directory).read(
			["worktree", "remove", "--", path],
			{ timeout: 60 },
		);
	} catch (error) {
		if (!(error instanceof ProofError)) throw error;
	}
	const listed = (await inventory(new GitReader(git.directory))).some(
		(entry) => entry.path === path,
	);
	ensure(!listed && !lstat(path), "removal_unconfirmed");
	return { ...result, status: "removed" };
}

function readRecords(directory, run) {
	const records = new Map();
	if (!privateState(directory)) return records;
	const entries = run
		? [`${run}.json`]
		: readdirSync(directory).filter((name) => name.endsWith(".json"));
	for (const name of entries) {
		const path = join(directory, name);
		const info = lstat(path);
		if (!info) continue;
		ensure(info.isFile(), "invalid_creation_record");
		const [data] = readInput(path);
		ensure(
			data.schemaVersion === 1 &&
				data.run === name.slice(0, -5) &&
				typeof data.optIn === "boolean" &&
				workflows.includes(data.workflow) &&
				Array.isArray(data.disposableIgnored),
			"invalid_creation_record",
		);
		records.set(data.run, data);
	}
	return records;
}

function parseArguments(action, argv) {
	switch (action) {
		case "name": {
			const args = flags(argv, ["ticket", "type", "description"]);
			ensure(
				["feat", "fix", "chore", "docs", "refactor", "test", "hotfix"].includes(
					args.type,
				),
				"invalid_arguments",
			);
			return args;
		}
		case "start": {
			const args = flags(
				argv,
				["root", "run", "path", "branch", "repo", "remote", "base", "workflow"],
				["target-branch"],
				["cleanup-on-complete"],
				["disposable-ignored"],
			);
			ensure(workflows.includes(args.workflow), "invalid_arguments");
			return args;
		}
		case "check":
			return flags(argv, ["root", "run", "path"]);
		case "cleanup":
			return flags(
				argv,
				["root"],
				["run", "operator-run", "accepted"],
				["dry-run", "complete", "quiescent", "apply"],
				["path"],
			);
		default:
			throw new ProofError("invalid_arguments");
	}
}

export async function run([action, ...argv]) {
	const args = parseArguments(action, argv);
	if (action === "name") return ticketName(args);
	ensure(process.platform !== "win32", "worktree_cleanup_requires_posix");
	const root = absolute(args.root);
	const git = new GitReader(root);
	const [primary, ...rows] = await inventory(git);
	ensure(primary.path === root && !primary.bare, "primary_checkout_required");
	const common = await commonDir(git);
	const directory = join(common, "umpire-worktrees");
	if (args.run !== undefined) ensure(runId.test(args.run), "invalid_run_id");
	if (action === "start") return start(args, git, common, directory);
	if (action === "check") {
		const saved = readRecords(directory, args.run).get(args.run);
		ensure(saved?.workflow === "delivery", "recorded_delivery_required");
		const linked = await verifyCheckout(saved, absolute(args.path), common);
		await verifyRemote(linked, saved.remote, saved.repo);
		return {
			branch: saved.branch.slice(branchPrefix.length),
			clean:
				!(await linked.read(status)) && (await trackedFilesVisible(linked)),
			head: await linked.read(["rev-parse", "HEAD"]),
			repo: saved.repo,
			targetBranch: saved.targetBranch ?? "main",
		};
	}
	if (args.run !== undefined) {
		ensure(
			!args.path.length && !(args.apply && args["dry-run"]),
			"invalid_cleanup_selection",
		);
		ensure(
			args["operator-run"] === undefined || runId.test(args["operator-run"]),
			"invalid_run_id",
		);
		ensure(privateState(directory), "no_creation_record");
		const operation = () =>
			close(args, git, common, readRecords(directory, args.run).get(args.run));
		return args.apply ? lockState(directory, operation) : operation();
	}
	ensure(
		!(
			args.apply ||
			args.complete ||
			args.quiescent ||
			args.accepted ||
			args["operator-run"]
		),
		"run_required_for_closeout",
	);
	const paths = new Set(args.path.map(absolute));
	const registered = rows.map((row) => row.path);
	ensure(
		[...paths].every((path) => registered.includes(path)),
		"unknown_linked_worktree",
	);
	const records = new Map();
	for (const record of readRecords(directory).values()) {
		if (equal(record.common, identity(common)))
			records.set(record.checkout[0], record);
	}
	const worktrees = [];
	for (const row of rows) {
		if (paths.size && !paths.has(row.path)) continue;
		const item = await inspect(common, row, registered, records.get(row.path));
		worktrees.push(
			item.status === "candidate"
				? blocked(item, "run_closeout_required")
				: item,
		);
	}
	return { dryRun: true, worktrees };
}

if (import.meta.main && helpRequested(process.argv.slice(2))) {
	console.log(`Name, enroll and inspect Umpire worktrees.
Usage: bun worktree_cleanup.mjs COMMAND OPTIONS
  name --ticket KEY --type feat|fix|chore|docs|refactor|test|hotfix --description TEXT
  start --root DIR --run ID --path DIR --branch NAME --repo OWNER/REPO --remote NAME
        --base SHA --workflow intake|delivery [--target-branch NAME]
        [--cleanup-on-complete [--disposable-ignored RELATIVE_PATH ...]]
  check --root DIR --run ID --path DIR
  cleanup --root DIR [--path DIR ...] [--dry-run]
  cleanup --root DIR --run ID [--operator-run ID] [--accepted FILE]
          [--complete --quiescent] [--dry-run | --apply]`);
} else if (import.meta.main) {
	try {
		console.log(stringifyJSON(await run(process.argv.slice(2)), 2));
	} catch (error) {
		console.log(
			stringifyJSON({
				reasons: [publicError(error, "worktree_state_unavailable")],
				status: "blocked",
			}),
		);
	}
}
