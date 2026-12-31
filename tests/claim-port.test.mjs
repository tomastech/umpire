import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
	ClaimError,
	decodeBlobs,
	LEGACY_PREFIX,
	PREFIX,
	STORAGE_REF,
} from "../scripts/claim-store.mjs";

const claim = fileURLToPath(new URL("../scripts/claim.mjs", import.meta.url));
const migrate = fileURLToPath(
	new URL("../scripts/migrate_claims.mjs", import.meta.url),
);
const remote = ["--remote", "origin"];
const repo = ["--repo", "example/repo"];
const guard = {
	bypass_actors: [],
	conditions: {
		ref_name: { exclude: [], include: ["refs/heads/umpire/claims/*"] },
	},
	enforcement: "active",
	name: "Umpire legacy claim creation fence",
	rules: [{ type: "creation" }],
	target: "branch",
};

function fixture(t) {
	const root = mkdtempSync(join(tmpdir(), "umpire-claim-port-"));

	const path = (name) => join(root, name);
	const env = {
		GIT_ALLOW_PROTOCOL: "file",
		GIT_AUTHOR_EMAIL: "fixture@example.invalid",
		GIT_AUTHOR_NAME: "Fixture",
		GIT_COMMITTER_EMAIL: "fixture@example.invalid",
		GIT_COMMITTER_NAME: "Fixture",
		GIT_CONFIG_GLOBAL: "/dev/null",
		GIT_CONFIG_NOSYSTEM: "1",
		HOME: root,
		PATH: process.env.PATH,
		UMPIRE_CLAIM_RETENTION_DAYS: "0",
	};
	const bare = path("remote.git");
	const git = (args, input) =>
		execFileSync("git", args, {
			cwd: root,
			encoding: "utf8",
			env,
			input,
		}).trim();
	git(["init", "--quiet", "-b", "main"]);
	git(["init", "--quiet", "--bare", bare]);
	git(["remote", "add", "origin", bare]);
	git(["commit", "--quiet", "--allow-empty", "-m", "fixture"]);
	git(["push", "--quiet", "origin", "main"]);
	const main = git(["rev-parse", "HEAD"]);
	const ref = (name) =>
		git(["--git-dir", bare, "for-each-ref", "--format=%(objectname)", name]);
	t.after(() => {
		try {
			assert.equal(ref("refs/heads/main"), main);
		} finally {
			rmSync(root, { force: true, recursive: true });
		}
	});

	const save = (name, data) =>
		writeFileSync(
			path(name),
			typeof data === "string" ? data : JSON.stringify(data),
		);
	const read = (name) => JSON.parse(readFileSync(path(name), "utf8"));
	const seed = (ref, content, parent) => {
		const blob = git(
			["hash-object", "-w", "--stdin"],
			typeof content === "string" ? content : JSON.stringify(content),
		);
		const tree = git(
			["mktree"],
			`100644 blob ${blob}\t${ref === STORAGE_REF ? "storage.json" : "claim.json"}\n`,
		);
		const head = git(
			["commit-tree", tree, ...(parent ? ["-p", parent] : [])],
			"fixture\n",
		);
		git(["push", "--quiet", "origin", `${head}:${ref}`]);
		return head;
	};
	const setup = () => {
		git([
			"--git-dir",
			bare,
			"config",
			"receive.hideRefs",
			LEGACY_PREFIX.slice(0, -1),
		]);
		return seed(STORAGE_REF, {
			legacy_prefix: LEGACY_PREFIX,
			prefix: PREFIX,
			repository: "example/repo",
			ruleset_id: 123,
			version: 1,
		});
	};
	const args = (file, argv) => ["--no-env-file", file, ...remote, ...argv];
	const run = (argv, options = {}, file = claim) =>
		spawnSync("bun", args(file, argv), {
			cwd: root,
			encoding: "utf8",
			env: { ...env, ...options },
			timeout: 20000,
		});
	const ok = (argv, options, file) => {
		const result = run(argv, options, file);
		assert.equal(result.status, 0, result.stderr);
		return JSON.parse(result.stdout);
	};
	const fail = (argv, options, file) => {
		const result = run(argv, options, file);
		assert.equal(result.status, 1, result.stderr);
		assert.equal(result.stdout, "");
		return JSON.parse(result.stderr);
	};
	const race = (argv) =>
		new Promise((resolve) =>
			execFile(
				"bun",
				args(claim, argv),
				{ cwd: root, env, timeout: 20000 },
				(error, stdout, stderr) => resolve({ error, stderr, stdout }),
			),
		);

	// Interpose only the endpoint and API. Git always transports to a local bare remote.
	const transport = () => {
		writeFileSync(
			path("git"),
			"#!/bin/sh\n" +
				'PATH="$ORIGINAL_PATH"\n' +
				'if [ "$1" = fetch ] || [ "$1" = ls-remote ]; then echo "$*" >> reads; fi\n' +
				'if [ "$1 $2" = "remote get-url" ]; then echo "https://github.com/example/repo.git"; exit 0; fi\n' +
				'if [ "$1" = push ]; then\n' +
				'  echo "$*" >> pushes\n' +
				'  if [ -n "$RECEIPT" ]; then test -s "$RECEIPT" || exit 1; fi\n' +
				'  if [ -n "$RACE" ] && [ "$2" = "--atomic" ]; then git push -q origin "$RACE" || exit 1; fi\n' +
				'  if [ "$DROP_REPLY" = 1 ]; then git "$@"; echo private-diagnostic >&2; exit 1; fi\n' +
				'fi\nexec git "$@"\n',
			{ mode: 0o755 },
		);
		writeFileSync(
			path("gh"),
			"#!/bin/sh\n" +
				'[ "$1 $2 $3" = "api --hostname github.com" ] || exit 1\n' +
				'case "$4" in\n' +
				"  repos/example/repo) cat repository;;\n" +
				"  repos/example/repo/rulesets\\?*) cat list;;\n" +
				"  repos/example/repo/rulesets/123) cat rule;;\n" +
				'  --method) [ "$5 $6 $7 $8" = "POST repos/example/repo/rulesets --input -" ] || exit 1; cat >> posted; cp available list; exit 1;;\n' +
				"  *) exit 1;;\nesac\n",
			{ mode: 0o755 },
		);
		save("repository", {
			full_name: "example/repo",
			permissions: { admin: true },
		});
		save("rule", { ...guard, id: 123 });
		for (const file of ["list", "available"])
			save(file, [{ id: 123, name: guard.name }]);
		env.ORIGINAL_PATH = env.PATH;
		env.PATH = `${root}:${env.PATH}`;
	};
	return {
		bare,
		fail,
		git,
		ok,
		path,
		race,
		read,
		ref,
		run,
		save,
		seed,
		setup,
		transport,
	};
}

const legacy = (resource, state = "released") => ({
	expires_at: "2020-01-01T00:15:00Z",
	project: "owner/1",
	resource,
	run: "run-a",
	scope: ["test"],
	state,
	updated_at: "2020-01-01T00:00:00Z",
	version: 1,
});

test("cat-file validates byte lengths, UTF-8, framing and ref order", () => {
	const refs = [
		[`${PREFIX}a`, "a".repeat(40)],
		[STORAGE_REF, "b".repeat(40)],
	];
	const first = `blob 4 ${refs[0][0]}\né\r\n\n`;
	const second = `blob 2 ${STORAGE_REF}\n{}\n`;
	const decode = (raw) =>
		[...decodeBlobs(refs, Buffer.from(raw))].map((row) => row[2]);
	assert.deepEqual(decode(first + second), ["é\r\n", "{}"]);
	for (const bad of [
		second + first,
		first,
		first + second.slice(0, -1),
		first + second + second,
		first.replace("blob", "tree") + second,
		first.replace("4", "3") + second,
		Buffer.from(first + second).fill(
			255,
			first.indexOf("é"),
			first.indexOf("é") + 1,
		),
	]) {
		assert.throws(() => decode(bad), ClaimError);
	}
});

test("expired ownership survives cleanup, replacement refs and stale tokens", (t) => {
	const { ok, fail, git, ref, setup, seed } = fixture(t);
	setup();
	const released = seed(`${PREFIX}old`, legacy("old"));
	const active = seed(`${PREFIX}owned`, legacy("owned", "active"));
	git(["replace", active, released]);
	const acquire = ["acquire", "--run", "run-b", "--resource"];
	assert.equal(fail([...acquire, "owned"]).status, "occupied");
	const first = ok(
		[...acquire, "constructor", "--scope", "src/app", "--scope", "src/lib"],
		{ UMPIRE_CLAIM_RETENTION_DAYS: "7" },
	);
	assert.equal(ref(`${PREFIX}owned`), active);
	assert.equal(ref(`${PREFIX}old`), "");
	assert.deepEqual(first.scope, ["src/app", "src/lib"]);
	assert.equal(
		Date.parse(first.expires_at) - Date.parse(first.updated_at),
		900000,
	);
	const owner = ["--resource", "constructor", "--expect", first.token];
	fail(["release", "--run", "run-a", ...owner]);
	const renewed = ok(["renew", "--run", "run-b", ...owner]);
	assert.notEqual(renewed.token, first.token);
	fail(["renew", "--run", "run-b", ...owner]);
	assert.equal(
		ok(["batch-status", "--resource", "constructor", "--resource", "missing"])
			.constructor.token,
		renewed.token,
	);
	const releasedClaim = ok([
		"release",
		"--run",
		"run-b",
		"--resource",
		"constructor",
		"--expect",
		renewed.token,
	]);
	assert.equal(releasedClaim.state, "released");
	assert.equal(ok([...acquire, "constructor"]).state, "active");
});

test("a missing claim is distinct from an unavailable or ambiguous remote", (t) => {
	const { setup, git, ok, fail, path, bare } = fixture(t);
	setup();
	const status = ["status", "--resource", "available"];
	assert.equal(ok(status), null);
	git(["remote", "set-url", "--push", "origin", path("different.git")]);
	assert.match(fail(status).error, /endpoint/);
	git(["remote", "set-url", "--push", "origin", bare]);
	git(["remote", "set-url", "--add", "--push", "origin", bare]);
	assert.match(fail(status).error, /endpoint/);
	git(["config", "--unset-all", "remote.origin.pushurl"]);
	git(["remote", "set-url", "origin", path("absent.git")]);
	assert.match(fail(status).error, /ls-remote failed/);
});

test("warm reads refresh remote heads and fetch only missing objects", (t) => {
	const { setup, transport, git, bare, path, ok } = fixture(t);
	setup();
	transport();
	const create = (state, parent) => {
		const server = (args, input) => git(["--git-dir", bare, ...args], input);
		const blob = server(
			["hash-object", "-w", "--stdin"],
			JSON.stringify(legacy("remote", state)),
		);
		const tree = server(["mktree"], `100644 blob ${blob}\tclaim.json\n`);
		const head = server(
			["commit-tree", tree, ...(parent ? ["-p", parent] : [])],
			"remote\n",
		);
		server(["update-ref", `${PREFIX}remote`, head]);
		return head;
	};
	const status = ["status", "--resource", "remote"];
	const first = create("active");
	assert.equal(ok(status).token, first);
	assert.equal(ok(status).token, first);
	const next = create("released", first);
	assert.equal(ok(status).token, next);
	const reads = readFileSync(path("reads"), "utf8").trim().split("\n");
	assert.equal(reads.filter((args) => args.startsWith("ls-remote ")).length, 3);
	assert.deepEqual(
		reads
			.filter((args) => args.startsWith("fetch "))
			.map((args) => args.split(" origin ")[1]),
		[first, next],
	);
});

test("reacquisition rejects the whole retention cleanup without revoking a confirmed claim", (t) => {
	const { setup, seed, transport, run, ref } = fixture(t);
	setup();
	const first = seed(`${PREFIX}first`, legacy("first"));
	const second = seed(`${PREFIX}second`, legacy("second"));
	const next = seed("refs/heads/candidate", legacy("first", "active"), first);
	transport();
	const result = run(["acquire", "--resource", "fresh", "--run", "run-b"], {
		RACE: `${next}:${PREFIX}first`,
		UMPIRE_CLAIM_RETENTION_DAYS: "7",
	});
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stderr, /cleanup deferred/);
	assert.equal(ref(`${PREFIX}fresh`), JSON.parse(result.stdout).token);
	assert.equal(ref(`${PREFIX}first`), next);
	assert.equal(ref(`${PREFIX}second`), second);
});

test("racing batches elect one owner without partial acquisition", async (t) => {
	const { ok, race, setup, path, fail, git, bare } = fixture(t);
	setup();
	const candidates = ["a", "b"].map((key) => [
		"batch",
		"--batch-action",
		"acquire",
		"--run",
		key,
		"--receipt",
		path(key),
		"--claim",
		"shared",
		"--claim",
		key,
	]);
	const results = await Promise.all(candidates.map(race));
	assert.equal(
		results.filter((result) => !result.error).length,
		1,
		JSON.stringify(results),
	);
	const winner = JSON.parse(results.find((result) => !result.error).stdout);
	const owner = winner.claims[0].run;
	assert.deepEqual(ok(["batch-readback", "--receipt", path(owner)]), winner);
	assert.deepEqual(
		ok(["list"])
			.map((row) => row.resource)
			.sort(),
		[owner, "shared"],
	);
	git(["--git-dir", bare, "config", "receive.advertiseAtomic", "false"]);
	fail([
		"batch",
		"--batch-action",
		"release",
		"--run",
		owner,
		"--from-receipt",
		path(owner),
		"--receipt",
		path("release"),
		"--claim",
		"shared",
		"--claim",
		owner,
	]);
	assert.deepEqual(ok(["batch-readback", "--receipt", path(owner)]), winner);
	fail(["batch-readback", "--receipt", path("release")]);
});

test("durable receipts survive lost replies and confirm only exact changes", (t) => {
	const { ok, fail, transport, setup, path, read, save, seed } = fixture(t);
	setup();
	seed(`${PREFIX}old`, legacy("old", "active"));
	transport();
	const receipt = path("receipt");
	const request = path("request");
	save("request", {
		action: "acquire",
		claims: [{ expect: null, resource: "issue" }],
		run: "run-b",
	});
	const acquire = ["batch", "--request", request, "--receipt", receipt];
	const error = fail(acquire, { DROP_REPLY: "1", RECEIPT: receipt });
	assert.match(error.error, /read back/);
	assert.doesNotMatch(error.error, /private-diagnostic/);
	assert.equal(statSync(receipt).mode & 0o777, 0o600);
	const intended = read("receipt");
	assert.equal(
		intended.endpoint,
		createHash("sha256")
			.update("https://github.com/example/repo.git")
			.digest("hex"),
	);
	const readback = ["batch-readback", "--receipt", receipt];
	const result = ok([...readback, "--resource", "old", "--resource", "absent"]);
	assert.equal(result.claims[0].token, intended.changes[0].token);
	assert.equal(result.observed.old.expired, true);
	assert.deepEqual(Object.keys(result.observed), ["old"]);
	fail([...readback, "--resource", "issue"]);
	save("request", {
		action: "acquire",
		claims: [{ expect: null, resource: "other" }],
		run: "run-b",
	});
	fail(acquire);
	assert.deepEqual(read("receipt"), intended);
	assert.equal(
		readFileSync(path("pushes"), "utf8").trim().split("\n").length,
		1,
	);
	save("receipt", { ...intended, endpoint: "different" });
	fail(readback);
	const renewal = path("renewal");
	const prior = ok(["status", "--resource", "old"]);
	const renewed = ok([
		"batch",
		"--batch-action",
		"renew",
		"--run",
		"run-a",
		"--claim",
		`old=${prior.token}`,
		"--receipt",
		renewal,
	]);
	assert.equal(renewed.leaseGap, true);
	assert.equal(read("renewal").changes[0].priorExpiry, prior.expires_at);
	ok([
		"batch",
		"--batch-action",
		"release",
		"--run",
		"run-a",
		"--from-receipt",
		renewal,
		"--claim",
		"old",
		"--receipt",
		path("release"),
	]);
	fail(["batch-readback", "--receipt", renewal]);
});

test("metadata, file and JSON validation precede publication", (t) => {
	const { ok, fail, save, seed, path, setup, ref, run } = fixture(t);
	setup();
	const acquire = ["acquire", "--run", "run-a", "--resource", "issue"];
	for (const scope of [
		"/Users/private/app",
		`${"a".repeat(199)}🚀`,
		`ghp_${"A".repeat(36)}`,
		"..",
		"file:private",
	]) {
		const error = fail([...acquire, "--scope", scope]);
		assert.match(error.error, /publication withheld/);
		assert.ok(!error.error.includes(scope));
	}
	assert.equal(run([...acquire, "--resource", "other"]).status, 2);
	assert.equal(run(["status", "--resource", "../main"]).status, 2);
	const request = path("request");
	const receipt = path("receipt");
	const batch = ["batch", "--request", request, "--receipt", receipt];
	const data = {
		action: "acquire",
		claims: [{ expect: null, resource: "issue" }],
		run: "run-a",
	};
	for (const bad of [
		{ ...data, scope: Array(31).fill("a") },
		{ ...data, project: "p".repeat(201) },
		{ ...data, claims: Array(101).fill(data.claims[0]) },
		JSON.stringify(data).replace('"run":', '"r\\u0075n":"other","run":'),
		" ".repeat(131073),
	]) {
		save("request", bad);
		fail(batch);
	}
	save("request", data);
	symlinkSync(request, path("link"));
	fail(["batch", "--request", path("link"), "--receipt", receipt]);
	assert.equal(existsSync(receipt), false);
	assert.equal(ref(`${PREFIX}issue`), "");
	assert.equal(
		ok([...acquire, "--scope", "a".repeat(200)]).scope[0].length,
		200,
	);
	seed(
		`${PREFIX}malformed`,
		JSON.stringify(legacy("malformed")).replace(
			'"version":1',
			'"version":2,"version":1',
		),
	);
	fail(["status", "--resource", "malformed"]);
	seed(`${PREFIX}clock`, {
		...legacy("clock"),
		expires_at: "2020-02-31T00:00:00Z",
	});
	fail(["status", "--resource", "clock"]);
});

test("setup verifies an exact creation fence and reads back a lost atomic migration", (t) => {
	const { ok, fail, save, seed, transport, path, ref, read } = fixture(t);
	const released = seed(`${LEGACY_PREFIX}old`, legacy("old"));
	const active = seed(`${LEGACY_PREFIX}owned`, legacy("owned", "active"));
	transport();
	const preflight = ["preflight", "--resource", "owned"];
	assert.equal(ok(preflight).fence, "setup-required");
	save("list", []);
	save("repository", {
		full_name: "example/repo",
		permissions: { admin: false },
	});
	fail(["ensure", ...repo], {}, migrate);
	assert.equal(existsSync(path("posted")), false);
	assert.equal(ref(STORAGE_REF), "");
	save("repository", {
		full_name: "example/repo",
		permissions: { admin: true },
	});
	assert.deepEqual(ok(["ensure", ...repo], { DROP_REPLY: "1" }, migrate), {
		storage: "ready",
	});
	assert.deepEqual(read("posted"), guard);
	assert.equal(
		readFileSync(path("pushes"), "utf8").trim().split("\n").length,
		1,
	);
	assert.equal(ref(`${PREFIX}old`), released);
	assert.equal(ref(`${LEGACY_PREFIX}old`), "");
	assert.equal(ref(`${LEGACY_PREFIX}owned`), active);
	assert.equal(ok(preflight).fence, "verified");
	fail(["acquire", "--run", "next", "--resource", "owned"]);
	const receipt = path("release");
	const releasedBatch = ok([
		"batch",
		"--batch-action",
		"release",
		"--run",
		"run-a",
		"--claim",
		`owned=${active}`,
		"--receipt",
		receipt,
	]);
	assert.equal(releasedBatch.claims[0].ref, `${PREFIX}owned`);
	assert.equal(read("release").changes[0].ref, `${LEGACY_PREFIX}owned`);
	assert.deepEqual(ok(["batch-readback", "--receipt", receipt]), releasedBatch);
	save("rule", { ...guard, bypass_actors: undefined, id: 123 });
	assert.equal(ok(preflight).fence, "ruleset-access-required");
	assert.match(fail(["ensure", ...repo], {}, migrate).error, /withheld/);
	for (const invalid of [
		{ bypass_actors: [{}] },
		{ enforcement: "disabled" },
		{ rules: [{ type: "update" }] },
		{ conditions: { ref_name: { exclude: [], include: ["~ALL"] } } },
	]) {
		save("rule", { ...guard, id: 123, ...invalid });
		assert.equal(ok(preflight).fence, "unconfirmed");
		fail(["acquire", "--resource", "new", "--run", "run-c"]);
		assert.equal(ref(`${PREFIX}new`), "");
	}
});

test("saved migration plans reject unsafe inputs and concurrent owners atomically", (t) => {
	const { ok, fail, save, seed, transport, path, ref, git, bare } = fixture(t);
	const first = seed(`${LEGACY_PREFIX}first`, legacy("first"));
	const second = seed(`${LEGACY_PREFIX}second`, legacy("second"));
	transport();
	const plan = ok(["plan", ...repo], {}, migrate);
	assert.deepEqual(plan.moves, [
		{ head: first, resource: "first" },
		{ head: second, resource: "second" },
	]);
	assert.deepEqual(plan.requiredGuard, guard);
	const apply = ["apply", "--plan", path("plan"), "--ruleset-id", "123"];
	for (const invalid of [
		{ ...plan, moves: [{ head: first, resource: "../../main" }] },
		{ ...plan, moves: [...plan.moves, ...plan.moves] },
		JSON.stringify(plan).replace('"schemaVersion":1', '"schemaVersion":1.0'),
		JSON.stringify(plan).replace('"moves":', '"moves":[],"moves":'),
	]) {
		save("plan", invalid);
		fail(apply, {}, migrate);
	}
	save("plan", plan);
	symlinkSync(path("plan"), path("link"));
	fail(["apply", "--plan", path("link"), "--ruleset-id", "123"], {}, migrate);
	assert.equal(existsSync(path("pushes")), false);
	git(["--git-dir", bare, "config", "receive.advertiseAtomic", "false"]);
	fail(apply, {}, migrate);
	git(["--git-dir", bare, "config", "receive.advertiseAtomic", "true"]);
	const racer = seed("refs/heads/candidate", legacy("first", "active"), first);
	fail(apply, { RACE: `${racer}:${LEGACY_PREFIX}first` }, migrate);
	fail(apply, {}, migrate);
	assert.equal(ref(`${LEGACY_PREFIX}first`), racer);
	assert.equal(ref(`${LEGACY_PREFIX}second`), second);
	assert.equal(ref(STORAGE_REF), "");
	assert.equal(ref(`${PREFIX}second`), "");
	save("plan", ok(["plan", ...repo], {}, migrate));
	const result = ok(apply, {}, migrate);
	assert.equal(result.migrated, 1);
	assert.equal(result.remainingLegacyClaims, 1);
	assert.equal(ref(`${PREFIX}second`), second);
	assert.equal(ref(`refs/umpire-migration-backup/${second}`), "");
	assert.equal(
		git(["rev-parse", `refs/umpire-migration-backup/${second}`]),
		second,
	);
});
