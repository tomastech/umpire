import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { containsMount } from "../scripts/worktree_cleanup.mjs";

const scripts = fileURLToPath(new URL("../scripts", import.meta.url));
const delivery = join(scripts, "delivery_proof.mjs");
const cleanup = join(scripts, "worktree_cleanup.mjs");
const queue = join(scripts, "merge_queue.mjs");
const repo = "example/team";
const branch = "fixture/delivery";
const target = "release/trunk";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const cloneHead = () => "b".repeat(40);
const actor = "maintainer";

function fixture(t) {
	const root = realpathSync(mkdtempSync(join(tmpdir(), "umpire-proof-")));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	const env = {
		GIT_ALLOW_PROTOCOL: "",
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		HOME: root,
		PATH: `${root}:${process.env.PATH}`,
	};
	const repoDir = join(root, "repository");
	const path = join(root, "checkout with spaces");
	const save = (name, data) => {
		const file = join(root, name);
		writeFileSync(file, typeof data === "string" ? data : JSON.stringify(data));
		return file;
	};
	const responses = (...rows) => save("responses", rows);
	writeFileSync(
		join(root, "gh"),
		`#!/usr/bin/env bun
import {readFileSync, writeFileSync,appendFileSync} from "node:fs";
const args=process.argv.slice(2);
appendFileSync("requests",JSON.stringify(args)+"\\n");
const rows=JSON.parse(readFileSync("responses","utf8"));
if(!rows.length)process.exit(1);
const result=rows.shift();
writeFileSync("responses",JSON.stringify(rows));
process.stdout.write(typeof result==="string"?result:JSON.stringify(result));`,
		{ mode: 0o700 },
	);
	const requests = () =>
		readFileSync(join(root, "requests"), "utf8")
			.trim()
			.split("\n")
			.map((line) => JSON.parse(line));
	function run(file, args, expected = 0) {
		const child = spawnSync("bun", [file, ...args], {
			cwd: root,
			encoding: "utf8",
			env,
			timeout: 15000,
		});
		assert.equal(child.status, expected, child.error?.message ?? child.stderr);
		assert.equal(expected ? child.stdout : child.stderr, "");
		return JSON.parse(expected ? child.stderr : child.stdout);
	}
	function git(...args) {
		return execFileSync("git", ["-c", "core.hooksPath=/dev/null", ...args], {
			cwd: repoDir,
			encoding: "utf8",
			env,
			stdio: ["ignore", "pipe", "pipe"],
		}).trim();
	}
	function initialize() {
		mkdirSync(repoDir);
		git("init", "-b", "main");
		git("config", "user.name", "Fixture");
		git("config", "user.email", "fixture@example.invalid");
		git("remote", "add", "origin", `https://github.com/${repo}.git`);
		save("repository/.gitignore", "build/\n");
		git("add", ".gitignore");
		git("commit", "-m", "base");
		const base = git("rev-parse", "HEAD");
		git("update-ref", `refs/remotes/origin/${target}`, base);
		return base;
	}
	return {
		env,
		git,
		initialize,
		path,
		repoDir,
		requests,
		responses,
		root,
		run,
		save,
	};
}

function history(f, linked = false) {
	const base = f.initialize();
	if (linked) assert.equal(start(f, base, "delivery").resumed, false);
	else f.git("checkout", "-b", branch);
	const cwd = linked ? f.path : f.repoDir;
	const edit = (...args) => f.git("-C", cwd, ...args);
	writeFileSync(join(cwd, "change"), "accepted");
	edit("add", "change");
	edit("commit", "-m", "accepted");
	const head = edit("rev-parse", "HEAD");
	const tree = edit("rev-parse", "HEAD^{tree}");
	if (!linked) f.git("checkout", "main");
	f.git("merge", "--squash", branch);
	f.git("commit", "-m", "delivered");
	const merged = f.git("rev-parse", "HEAD");
	const packet = {
		acceptedBase: base,
		acceptedHead: head,
		acceptedTree: tree,
		baseBranch: target,
		prNumber: 42,
		repo,
		schemaVersion: 1,
	};
	const observed = {
		baseRefName: target,
		headRefName: branch,
		headRefOid: head,
		isCrossRepository: false,
		mergeCommit: { oid: merged },
		mergedAt: "2026-01-01T10:00:00Z",
		number: 42,
		state: "MERGED",
		url: `https://github.com/${repo}/pull/42`,
	};
	const accepted = f.save("accepted.json", packet);
	const args = [
		"--repo-dir",
		f.repoDir,
		"--remote",
		"origin",
		"--accepted",
		accepted,
	];
	const move = (tip) =>
		f.git("update-ref", `refs/remotes/origin/${target}`, tip);
	move(merged);
	return { accepted, args, base, head, merged, move, observed, packet };
}

test("squash proof uses the selected target, checks ancestry and hashes original bytes without touching refs", (t) => {
	const f = fixture(t);
	const { base, head, merged, packet, observed, accepted, args, move } =
		history(f);
	const prove = (pr, expected = 0) =>
		f.run(delivery, [...args, "--pr-json", f.save("pr.json", pr)], expected);
	f.env.GIT_DIR = "/unrelated";
	const result = prove({ ...observed, body: "private" });
	assert.equal(result.deliveryTreeVerified, true);
	assert.equal(result.observedFetchedTarget, merged);
	assert.ok(!("observedFetchedMain" in result));
	assert.ok(!("body" in result.savedPullRequest));
	assert.equal(result.inputSha256.accepted, sha256(readFileSync(accepted)));
	assert.equal(
		result.inputSha256.pullRequest,
		sha256(readFileSync(join(f.root, "pr.json"))),
	);
	delete f.env.GIT_DIR;
	assert.equal(f.git("rev-parse", `refs/remotes/origin/${target}`), merged);
	for (const [changes, reason] of [
		[{ headRefOid: base }, "accepted_head_mismatch"],
		[{ mergedAt: "2026-02-29T10:00:00Z" }, "invalid_merge_time"],
		[{ number: 43 }, "pr_identity_mismatch"],
		[{ state: "OPEN" }, "not_merged_to_main"],
		[{ mergeCommit: { oid: head } }, "merge_not_on_fetched_main"],
		[{ mergeCommit: { oid: base } }, "merged_tree_mismatch"],
	]) {
		assert.equal(prove({ ...observed, ...changes }, 1).error, reason);
	}
	move(base);
	assert.equal(prove(observed, 1).error, "merge_not_on_fetched_main");
	f.save("accepted.json", '{"schemaVersion":1,"schemaVersion":1}');
	assert.equal(prove(observed, 1).error, "ambiguous_json");
	f.save("accepted.json", "0".repeat(65537));
	assert.equal(prove(observed, 1).error, "input_limit");
	f.save(
		"accepted.json",
		JSON.stringify(packet).replace(
			'"prNumber":42',
			'"prNumber":42.0000000000000001',
		),
	);
	assert.equal(prove(observed, 1).error, "invalid_input");
	f.save("accepted.json", packet);
	const withUser = new URL(`https://github.com/${repo}`);
	withUser.username = "fixture";
	f.git("remote", "set-url", "origin", withUser.href);
	assert.deepEqual(prove(observed, 1), {
		deliveryTreeVerified: false,
		error: "remote_identity_mismatch",
		readOnly: true,
	});
});

test("live preflight waits once and binds the final policy checks to the same head and target", (t) => {
	const f = fixture(t);
	const { base, head, observed, args } = history(f);
	const check = {
		__typename: "CheckRun",
		conclusion: "SUCCESS",
		name: "verify",
		status: "COMPLETED",
	};
	const pr = {
		...observed,
		baseRefOid: base,
		isDraft: false,
		mergeStateStatus: "CLEAN",
		reviewDecision: "APPROVED",
		state: "OPEN",
		statusCheckRollup: [check],
	};
	const pending = {
		...pr,
		statusCheckRollup: [{ ...check, status: "IN_PROGRESS" }],
	};
	const ref = {
		object: { sha: base, type: "commit" },
		ref: `refs/heads/${target}`,
	};
	const flags = [...args, "--live", "--preflight", "--policy-check", "verify"];
	f.responses(pending, ref, pr, pr, ref);
	const result = f.run(delivery, [...flags, "--wait-seconds", "1"]);
	assert.equal(result.preflightTargetVerified, true);
	assert.equal(result.fetchedTargetObject, false);
	assert.equal(result.inputSha256.targetRef, sha256(JSON.stringify(ref)));
	assert.deepEqual(result.passedPolicyChecks, ["verify"]);
	const calls = f.requests();
	assert.equal(calls.length, 5);
	assert.equal(calls[1].at(-1), `repos/${repo}/git/ref/heads/${target}`);
	assert.deepEqual(calls[0], calls[3]);
	for (const [changes, reason] of [
		[{ headRefOid: base }, "accepted_head_mismatch"],
		[{ baseRefOid: head }, "accepted_base_changed"],
		[{ statusCheckRollup: [check, check] }, "ambiguous_policy_check"],
		[
			{ statusCheckRollup: Array(100).fill(check) },
			"unbounded_policy_check_rollup",
		],
		[
			{ reviewDecision: "REVIEW_REQUIRED" },
			"github_merge_requirements_pending",
		],
	]) {
		f.responses({ ...pr, ...changes }, ref);
		assert.equal(f.run(delivery, flags, 1).error, reason);
	}
	f.responses(
		{
			...pr,
			statusCheckRollup: [
				...pending.statusCheckRollup,
				{ ...check, conclusion: "FAILURE", name: "other" },
			],
		},
		ref,
	);
	assert.equal(
		f.run(delivery, [...flags, "--policy-check", "other"], 1).error,
		"policy_check_not_passed",
	);
	assert.equal(
		f.run(delivery, [...args, "--live", "--policy-check", "verify"], 1).error,
		"policy_requires_open_preflight",
	);
});

test("live proof fetches only the observed missing object without changing refs", (t) => {
	const f = fixture(t);
	const { base, merged, observed, args, move } = history(f);
	move(base);
	const endpoint = `https://github.com/${repo}.git`;
	const ref = {
		object: { sha: merged, type: "commit" },
		ref: `refs/heads/${target}`,
	};
	f.responses(observed, ref);
	const calls = join(f.root, "git-calls");
	const wrapper = join(f.root, "git");
	writeFileSync(
		wrapper,
		`#!/usr/bin/env bun
import {appendFileSync} from "node:fs";
const args=process.argv.slice(2);
appendFileSync(${JSON.stringify(calls)},JSON.stringify({args,protocol:process.env.GIT_ALLOW_PROTOCOL})+"\\n");
if(args.includes("fetch"))process.exit(0);
if(args.includes("cat-file")&&args.includes("-e"))process.exit(1);
if(!["remote","cat-file","ls-remote","merge-base","rev-parse"].includes(args[4]))process.exit(2);
const env={...process.env,PATH:${JSON.stringify(process.env.PATH)},GIT_ALLOW_PROTOCOL:""};
const result=Bun.spawnSync(["git",...args],{env});
process.stdout.write(result.stdout);
process.exit(result.exitCode);`,
		{ mode: 0o700 },
	);
	const result = f.run(delivery, [...args, "--live"]);
	assert.equal(result.deliveryTreeVerified, true);
	assert.equal(result.fetchedTargetObject, true);
	const requests = readFileSync(calls, "utf8")
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
	const network = requests.filter((r) => r.protocol);
	assert.equal(network.length, 1);
	const [{ args: fetchArgs, protocol }] = network;
	assert.equal(protocol, "https:ssh");
	assert.deepEqual(fetchArgs.slice(fetchArgs.indexOf("fetch")), [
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
		merged,
	]);
	rmSync(wrapper);
	assert.equal(f.git("rev-parse", `refs/remotes/origin/${target}`), base);
});

test("Git stderr, total output and wall time are bounded without leaking diagnostics", (t) => {
	const f = fixture(t);
	const script = f.save(
		"reader.mjs",
		[
			`import {GitReader} from ${JSON.stringify(delivery)}`,
			'try{console.log(JSON.stringify(await new GitReader(process.cwd(),128).read(["rev-parse","HEAD"],{timeout:0.5})));}',
			"catch(error){console.log(JSON.stringify(error.message));}",
		].join("\n"),
	);
	writeFileSync(
		join(f.root, "git"),
		'#!/usr/bin/env bun\nswitch(process.env.FAKE){case "slow":await Bun.sleep(10000);break;case "flood":console.error("private".repeat(10));console.log("x".repeat(64));break;default:console.log([process.env.GIT_OPTIONAL_LOCKS,process.env.GIT_NO_LAZY_FETCH,process.env.GIT_NO_REPLACE_OBJECTS,process.env.GIT_CONFIG_GLOBAL,process.env.GIT_ALLOW_PROTOCOL].join(","));}',
		{ mode: 0o700 },
	);
	assert.equal(f.run(script, []), "0,1,1,/dev/null,");
	f.env.FAKE = "flood";
	assert.equal(f.run(script, []), "git_output_limit");
	f.env.FAKE = "slow";
	assert.equal(f.run(script, []), "git_timeout");
});

function start(f, base, workflow = "intake", optIn = true) {
	return f.run(cleanup, [
		"start",
		"--root",
		f.repoDir,
		"--run",
		"fixture",
		"--path",
		f.path,
		"--branch",
		branch,
		"--repo",
		repo,
		"--remote",
		"origin",
		"--target-branch",
		target,
		"--base",
		base,
		"--workflow",
		workflow,
		...(optIn
			? ["--cleanup-on-complete", "--disposable-ignored", "build"]
			: []),
	]);
}
function close(f, ...args) {
	return f.run(cleanup, [
		"cleanup",
		"--root",
		f.repoDir,
		"--run",
		"fixture",
		"--complete",
		"--quiescent",
		...args,
	]);
}
function claims(f, workflow = "intake", expires = 300000) {
	const nodes = [];
	function add(resource, state, token) {
		const text = JSON.stringify({
			expires_at: new Date(Date.now() + expires).toISOString(),
			project: "fixture",
			resource,
			run: "fixture",
			scope: [],
			state,
			updated_at: new Date().toISOString(),
			version: 1,
		});
		const object = {
			__typename: "Blob",
			isBinary: false,
			isTruncated: false,
			text,
		};
		nodes.push({
			name: resource,
			target: {
				__typename: "Commit",
				oid: token,
				tree: { entries: [{ name: "claim.json", object }] },
			},
		});
	}
	const page = (nodes) => ({
		data: {
			repository: {
				nameWithOwner: repo,
				refs: {
					nodes,
					pageInfo: { hasNextPage: false },
					totalCount: nodes.length,
				},
			},
		},
	});
	add(
		workflow === "intake" ? "intake" : `delivery-${sha256(branch)}`,
		"released",
		"a".repeat(40),
	);
	if (f.env.UMPIRE_CLEANUP_CLONE_TOKEN)
		add(
			`clone-${sha256(`${hostname()}:${join(f.repoDir, ".git")}`)}`,
			"active",
			cloneHead(),
		);
	return [page(nodes), page([])];
}

test("worktree identity, opt-in and ignored output protect a linked checkout", (t) => {
	const f = fixture(t);
	const base = f.initialize();
	const name = f.run(cleanup, [
		"name",
		"--ticket",
		"abcde123-1234-1234-1234-123456789012",
		"--type",
		"fix",
		"--description",
		"Check / Git!",
	]);
	assert.deepEqual(name, {
		branch: "u-abcde123-fix-check-git",
		directory: "u-abcde123-fix-check-git",
	});
	assert.equal(start(f, base, "delivery", false).resumed, false);
	assert.equal(start(f, base, "delivery", false).resumed, true);
	assert.deepEqual(start(f, base, "delivery", true).reasons, [
		"run_already_has_worktree",
	]);
	assert.deepEqual(close(f, "--apply").reasons, ["cleanup_not_enabled"]);
	const check = () =>
		f.run(cleanup, [
			"check",
			"--run",
			"fixture",
			"--root",
			f.repoDir,
			"--path",
			f.path,
		]);
	assert.equal(check().clean, true);
	f.git("-C", f.path, "update-index", "--assume-unchanged", ".gitignore");
	assert.equal(check().clean, false);
	assert.equal(existsSync(f.path), true);
	assert.equal(
		containsMount(
			f.path,
			"30 41 8:1 / " +
				f.path.replaceAll(" ", "\\040") +
				"/build rw - ext4 /dev/x rw",
		),
		true,
	);
});

test("the private POSIX lock prevents competing start or cleanup operations", (t) => {
	const f = fixture(t);
	const base = f.initialize();
	assert.equal(start(f, base).resumed, false);
	const lock = join(f.repoDir, ".git", "umpire-worktrees", "lock");
	const script = f.save(
		"lock.mjs",
		`
 import {dlopen} from "bun:ffi";
 import {openSync} from "node:fs";
 const symbols={flock:{args:["i32","i32"],returns:"i32"}};
 let libc;
 try{libc=dlopen(process.platform==="darwin"?"/usr/lib/libSystem.B.dylib":"libc.so.6",symbols);}
 catch{libc=dlopen("libc.so",symbols);}
 if(libc.symbols.flock(openSync(process.argv[2],"r+"),2)!==0)process.exit(1);
 const child=Bun.spawnSync([process.execPath,...process.argv.slice(3)]);
 process.stdout.write(child.stdout);
 `,
	);
	const result = f.run(script, [
		lock,
		cleanup,
		"cleanup",
		"--run",
		"fixture",
		"--root",
		f.repoDir,
		"--apply",
	]);
	assert.deepEqual(result.reasons, ["worktree_operation_in_progress"]);
	assert.equal(start(f, base).resumed, true);
});

test("cleanup requires a released claim, fresh clone token and a final safe checkout", (t) => {
	const f = fixture(t);
	const base = f.initialize();
	assert.equal(start(f, base).cleanupOnComplete, true);
	f.responses(...claims(f));
	assert.equal(close(f).status, "eligible");
	assert.equal(existsSync(f.path), true);
	f.responses(...claims(f));
	assert.deepEqual(close(f, "--apply").reasons, ["live_clone_claim_required"]);
	f.env.UMPIRE_CLEANUP_CLONE_TOKEN = cloneHead();
	f.responses(...claims(f, "intake", 30000));
	assert.deepEqual(close(f, "--apply").reasons, ["clone_claim_expires_soon"]);
	const nested = join(f.path, "build", ".GIT");
	mkdirSync(nested, { recursive: true });
	f.responses(...claims(f));
	assert.deepEqual(close(f, "--apply").reasons, ["nested_git_checkout"]);
	rmSync(nested, { recursive: true });
	f.responses(...claims(f));
	assert.equal(close(f, "--apply").status, "removed");
	assert.equal(f.git("rev-parse", branch), base);
	assert.equal(close(f, "--apply").status, "already_absent");
});

test("delivery cleanup requires a merged PR on the accepted branch and exact Git tree", (t) => {
	const f = fixture(t);
	const { accepted, observed, head } = history(f, true);
	f.env.UMPIRE_CLEANUP_CLONE_TOKEN = cloneHead();
	const remove = () => close(f, "--apply", "--accepted", accepted);
	f.responses({ ...observed, state: "OPEN" });
	assert.deepEqual(remove().reasons, ["not_merged_to_main"]);
	f.responses({ ...observed, isCrossRepository: true });
	assert.deepEqual(remove().reasons, ["delivery_branch_mismatch"]);
	assert.equal(existsSync(f.path), true);
	f.responses(observed, ...claims(f, "delivery"));
	assert.equal(remove().status, "removed");
	assert.equal(f.git("rev-parse", branch), head);
});

test("queue checks bind both cohort members to one workflow attempt and one atomic landing", (t) => {
	const f = fixture(t);
	const [base, a, b, ga, gb] = "abcde"
		.split("")
		.map((letter) => letter.repeat(40));
	const members = [
		{ groupHead: ga, head: a, number: 1 },
		{ groupHead: gb, head: b, number: 2 },
	];
	const plan = {
		base,
		enqueuer: actor,
		members,
		primary: 2,
		repo,
		targetBranch: target,
		workflows: [17],
	};
	const args = ["--plan", f.save("plan.json", plan)];
	const start = "2026-01-01T10:00:00.000001Z",
		end = "2026-01-01T10:00:00.000009Z";
	const commit = (sha, parent) => ({ parents: [{ sha: parent }], sha });
	function member(index, landed = false) {
		const { head, number, groupHead } = members[index];
		const entry = {
			enqueuer: { login: actor },
			id: `entry-${number}`,
			mergeQueue: { id: "queue" },
		};
		const pr = {
			baseRefName: target,
			headRefOid: head,
			number,
			state: landed ? "MERGED" : "OPEN",
			url: `https://github.com/${repo}/pull/${number}`,
		};
		if (landed) {
			pr.mergeCommit = { oid: groupHead };
			pr.timelineItems = {
				nodes: [
					{ ...entry, __typename: "AddedToMergeQueueEvent", createdAt: start },
					{
						__typename: "RemovedFromMergeQueueEvent",
						beforeCommit: { oid: groupHead },
						createdAt: end,
						mergeQueue: entry.mergeQueue,
						reason: "merged",
					},
					{
						__typename: "MergedEvent",
						commit: { oid: groupHead },
						mergeRefName: target,
					},
				],
				pageInfo: { hasPreviousPage: false },
			};
		} else
			pr.mergeQueueEntry = {
				...entry,
				baseCommit: { oid: index ? ga : base },
				enqueuedAt: start,
				headCommit: { oid: groupHead },
			};
		return {
			data: {
				repository: {
					nameWithOwner: repo,
					pullRequest: pr,
					ref: { target: { oid: landed ? gb : base } },
				},
			},
		};
	}
	const cohort = (landed) => [
		member(0, landed),
		commit(ga, base),
		member(1, landed),
		commit(gb, ga),
	];
	const check = (changes) => ({
		total_count: 1,
		workflow_runs: [
			{
				conclusion: "success",
				created_at: start,
				event: "merge_group",
				head_branch: `gh-readonly-queue/${target}/group`,
				head_repository: { full_name: repo },
				head_sha: gb,
				id: 777,
				repository: { full_name: repo },
				run_attempt: 1,
				status: "completed",
				updated_at: end,
				workflow_id: 17,
				...changes,
			},
		],
	});
	function observe(...rows) {
		f.responses(...rows);
		return f.run(queue, args);
	}
	assert.equal(
		observe(...cohort(false), check({ conclusion: "failure" })).state,
		"failed",
	);
	assert.equal(
		observe(...cohort(false), check({}), check({ run_attempt: 2 })).reason,
		"group_checks_changed",
	);
	assert.equal(
		observe(...cohort(false), check({}), check({}), member(0), member(1)).state,
		"tested",
	);
	const replacement = member(0);
	replacement.data.repository.pullRequest.mergeQueueEntry.id = "replacement";
	assert.equal(
		observe(...cohort(false), check({}), check({}), replacement).reason,
		"replacement_group_required",
	);
	assert.equal(
		observe(
			...cohort(true),
			check({ updated_at: "2026-01-01T10:00:00.000010Z" }),
		).reason,
		"checks_outside_shared_queue_window",
	);
	const activity = (before) =>
		"HTTP/2 200 OK\r\n\r\n" +
		JSON.stringify([
			{
				activity_type: "merge_queue_merge",
				after: gb,
				before,
				id: 44,
				ref: `refs/heads/${target}`,
			},
		]);
	assert.equal(
		observe(...cohort(true), check({}), check({}), activity(ga)).reason,
		"atomic_queue_landing_unobserved",
	);
	const redirected =
		'HTTP/2 200 OK\r\nLink: <https://other.invalid/repos/example/team/activity?page=2>; rel="next"\r\n\r\n[]';
	assert.equal(
		observe(...cohort(true), check({}), check({}), redirected, activity(base), {
			base: gb,
			status: "identical",
		}).reason,
		"invalid_plan_or_unavailable_provider",
	);
	assert.equal(
		observe(...cohort(true), check({}), check({}), activity(base), {
			base: gb,
			status: "identical",
		}).state,
		"landed",
	);
	for (const request of f.requests()) {
		assert.deepEqual(request.slice(0, 3), ["api", "--hostname", "github.com"]);
		assert.ok(
			request[3] === "graphql"
				? request[5].startsWith("query=query(")
				: request[3] === "--method" && request[4] === "GET",
		);
	}
});
