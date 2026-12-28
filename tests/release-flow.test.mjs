import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkImages } from "../scripts/release-flow/distribution.mjs";
import {
	deliver,
	inspectRelease,
	poll,
	releaseOwner,
	template,
	workflow,
} from "../scripts/release-flow.mjs";
import example from "../scripts/templates/release.json" with { type: "json" };

const plan = { ...template(example), pollSeconds: 0, timeoutSeconds: 2 };
const repository = { full_name: "tomastech/umpire" };
test("the release owner renews while waiting and never writes through changed ownership", () => {
	let time = 0;
	let record;
	const calls = [];
	const owner = releaseOwner(
		(tool, args) => {
			assert.equal(tool, "python3");
			const action = args[2];
			calls.push(action);
			const value = (k) => args[args.indexOf(k) + 1];
			if (action === "acquire")
				record = {
					expires_at: new Date(time + 900000).toISOString(),
					resource: value("--resource"),
					run: value("--run"),
					state: "active",
					token: createHash("sha256").update(action).digest("hex").slice(0, 40),
				};
			if (action === "renew" || action === "release") {
				assert.equal(value("--expect"), record.token);
				record = {
					...record,
					expires_at: new Date(time + 900000).toISOString(),
					state: action === "renew" ? "active" : "released",
					token: createHash("sha256").update(action).digest("hex").slice(0, 40),
				};
			}
			return JSON.stringify(record);
		},
		() => time,
	);
	owner.heartbeat();
	assert.deepEqual(calls, []);
	owner.check();
	time = 600000;
	owner.heartbeat();
	const original = record;
	record = { ...record, run: "someone else" };
	assert.throws(owner.check, /ownership/);
	record = original;
	owner.close();
	assert.deepEqual(calls, ["acquire", "status", "renew", "status", "release"]);
});
const success = (name, event = "workflow_dispatch") => ({
	conclusion: "success",
	event,
	head_branch: event === "release" ? plan.tag : "main",
	head_repository: repository,
	head_sha: plan.revision,
	id: name === "release" ? 43 : 42,
	path: `.github/workflows/${name}.yml`,
	repository,
	status: "completed",
});
const archiveHash = "c".repeat(64);
const draft = {
	assets: ["", "marketplace-", "npm-"].map((prefix, id) => ({
		digest: `sha256:${["a", "b", "c"][id].repeat(64)}`,
		id: id + 1,
		name: `umpire-${prefix}${plan.version}.tgz`,
		size: 12,
		state: "uploaded",
	})),
	body: plan.notes,
	draft: true,
	id: 123,
	name: `Umpire ${plan.version}`,
	prerelease: false,
	tag_name: plan.tag,
	target_commitish: plan.revision,
};

function scratch(t) {
	const dir = mkdtempSync(join(tmpdir(), "release-fixture-"));
	t.after(() => rmSync(dir, { force: true, recursive: true }));
	return dir;
}

test("the release example pins images and never accepts credentials, authority or a command field", async () => {
	assert(plan.notes.includes(`/${example.revision}/`));
	assert(plan.notes.includes(example.version));
	for (const field of [
		{ reviewed: archiveHash },
		{ npm: archiveHash },
		{ command: "build" },
		{ revision: "main" },
		{ version: "1.2.3-beta" },
		{ pollSeconds: -1 },
		{ notes: ["{{missing}}"] },
		{ notes: [["password", "fictional"].join("=")] },
	])
		assert.throws(() => template({ ...example, ...field }));
	await assert.rejects(
		checkImages({ ...plan, notes: "![old](https://example.org/stale.png)" }),
		/raw images/,
	);
});

test("incomplete or conflicting GitHub metadata fails before promotion", () => {
	assert.equal(inspectRelease(plan, draft)[2].sha256, archiveHash);
	for (const patch of [
		{ tag_name: "v2.0.0" },
		{ target_commitish: "main" },
		{ prerelease: true },
		{ assets: draft.assets.slice(1) },
		{ assets: [...draft.assets, draft.assets[1]] },
	]) {
		assert.throws(() => inspectRelease(plan, { ...draft, ...patch }));
	}
});

test("a lost response never resubmits, and matching run readback supports waiting for a protected deployment", async (t) => {
	let run,
		posts = 0;
	const states = [];
	const client = {
		api(path, method) {
			if (method === "POST") {
				posts++;
				throw Error("transport lost");
			}
			if (path.includes("runs?"))
				return { total_count: run ? 1 : 0, workflow_runs: run ? [run] : [] };
			assert.equal(path, "actions/runs/42");
			return run.status === "waiting" && run.head_sha === plan.revision
				? success("npm")
				: run;
		},
		directory: scratch(t),
		main() {},
		report: (_, status) => states.push(status),
	};
	const start = () =>
		workflow(
			{ ...plan, timeoutSeconds: 0 },
			client,
			"npm",
			"workflow_dispatch",
			() => ({ sha256: archiveHash, tag: plan.tag }),
		);
	await assert.rejects(start, /transport lost/);
	await assert.rejects(start, /timed out/);
	run = { ...success("npm"), conclusion: null, status: "waiting" };
	assert.equal(await workflow(plan, client, "npm", "workflow_dispatch"), 42);
	assert.equal(posts, 1);
	assert.deepEqual(states, [
		"confirming-dispatch",
		"waiting-for-review",
		"success",
	]);
	run = { ...run, head_sha: "b".repeat(40) };
	await assert.rejects(start, /Unexpected workflow/);
	run = { ...success("npm"), conclusion: "failure" };
	await assert.rejects(start, /did not pass/);
	assert.equal(posts, 1);
});

function fixture(t) {
	const events = [];
	const runs = new Map([
		["verify", success("verify", "push")],
		["hotfix-budget", success("hotfix-budget", "release")],
	]);
	let release;
	const record = (name) => events.push(name);
	const client = {
		api(path, method, body) {
			const name = path.match(/^actions\/workflows\/([\w-]+)\.yml\//)?.[1];
			if (name && method === "POST") {
				record(name);
				if (name === "release") {
					assert.deepEqual(body.inputs, {
						bump: plan.bump,
						revision: plan.revision,
					});
					release = structuredClone(draft);
				}
				if (name === "npm") {
					assert(!release.draft);
					assert.deepEqual(body.inputs, { sha256: archiveHash, tag: plan.tag });
				}
				runs.set(name, success(name));
				return { workflow_run_id: runs.get(name).id };
			}
			if (name)
				return {
					total_count: runs.has(name) ? 1 : 0,
					workflow_runs: runs.has(name) ? [runs.get(name)] : [],
				};
			if (path === "actions/runs/42") return runs.get("npm");
			if (path === "actions/runs/43") return runs.get("release");
			if (path.startsWith("git/matching-refs/tags/")) return [];
			if (path === "releases/123" && method === "PATCH") {
				Object.assign(release, body);
				record("body" in body ? "notes" : "publish");
				return release;
			}
			if (path === "releases/latest") return release;
			if (path === `git/ref/tags/${plan.tag}`)
				return { object: { sha: plan.revision } };
			assert.fail(`Unexpected API ${path}`);
		},
		directory: scratch(t),
		distribution(_assets, live, refresh) {
			if (live.draft) {
				refresh();
				record("marketplace");
			}
		},
		generated() {},
		hosts() {
			record("hosts");
		},
		install() {
			record("installed");
		},
		main() {},
		publicAssets() {
			return { status: "verified", value: true };
		},
		registry() {
			return runs.has("npm")
				? { status: "matched", value: true }
				: { status: "waiting-for-version" };
		},
		release: () => release && structuredClone(release),
		report() {},
	};
	return { client, events };
}

test("resuming pins the operator-selected run and rejects a different branch", async (t) => {
	const client = {
		api(path) {
			if (path.includes("runs?"))
				return {
					total_count: 2,
					workflow_runs: [success("npm"), success("npm")],
				};
			if (path === "actions/runs/99")
				return { ...success("npm"), head_branch: "other", id: 99 };
			assert.equal(path, "actions/runs/42");
			return success("npm");
		},
		directory: scratch(t),
		report() {},
	};
	const read = () => workflow(plan, client, "npm", "workflow_dispatch");
	await assert.rejects(read, /Ambiguous/);
	client.selected = { npm: "42" };
	assert.equal(await read(), 42);
	client.selected = { npm: "99" };
	await assert.rejects(read, /Unexpected/);
	delete client.selected;
	assert.equal(await read(), 42);
});

test("a tag created after drafting blocks the marketplace and GitHub writes", async (t) => {
	const { client, events } = fixture(t);
	const api = client.api;
	client.api = (path, ...args) =>
		path.startsWith("git/matching-refs/tags/") && events.includes("release")
			? [
					{
						object: { sha: "f".repeat(40), type: "commit" },
						ref: `refs/tags/${plan.tag}`,
					},
				]
			: api(path, ...args);
	await assert.rejects(
		deliver(plan, { through: "github" }, client),
		/Tag conflicts/,
	);
	assert.deepEqual(events, ["release"]);
});

test("a successful release resumes without duplicating remote writes, even while the tarball is propagating", async (t) => {
	const { client, events } = fixture(t);
	const apply = (npm) => deliver(plan, { npm, through: "npm" }, client);
	await assert.rejects(apply("0".repeat(64)), /separate npm/);
	assert.deepEqual(events, ["release", "marketplace", "publish", "hosts"]);
	await apply(archiveHash);
	assert.deepEqual(events.slice(-3), ["hosts", "npm", "installed"]);
	let reads = 0;
	client.registry = () =>
		++reads < 3
			? { status: "waiting-for-download" }
			: { status: "matched", value: true };
	await apply();
	assert.equal(reads, 3);
	assert.deepEqual(
		events.filter((x) =>
			["release", "marketplace", "publish", "npm"].includes(x),
		),
		["release", "marketplace", "publish", "npm"],
	);
});

test("changing draft notes holds the exact text. A stale digest or shifted archive prevents publication", async (t) => {
	const { client, events } = fixture(t);
	const update = (notes, reviewed) =>
		deliver({ ...plan, notes }, { reviewed, through: "draft" }, client);
	const notes = "Reviewed change";
	const pending = await update(notes).catch((error) => error);
	const digest = pending.message.match(/review digest ([a-f0-9]{64})/)[1];
	await assert.rejects(update(`${notes} edited`, digest), /Publication held/);
	assert.deepEqual(events, ["release"]);
	client.distribution = () => {};
	await update(notes, digest);
	assert.deepEqual(events, ["release", "notes"]);
	const release = client.release();
	client.distribution = () => {
		release.assets[0].digest = `sha256:${"d".repeat(64)}`;
		client.release = () => release;
	};
	await assert.rejects(
		deliver({ ...plan, notes }, { through: "github" }, client),
		/assets changed/,
	);
	assert(!events.includes("publish"));
});

test("timeouts stay pending and archive comparison rejects links and altered contents", async (t) => {
	await assert.rejects(
		poll(
			{ ...plan, timeoutSeconds: 0 },
			"npm",
			() => ({ status: "waiting" }),
			() => {},
		),
		/timed out/,
	);
	const cwd = scratch(t);
	const tar = (name) => execFileSync("tar", ["-czf", name, "payload"], { cwd });
	const file = join(cwd, "payload");
	writeFileSync(file, "public");
	tar("expected.tgz");
	const compare = (name) =>
		execFileSync(
			"python3",
			[
				"-B",
				"scripts/release-flow/compare.py",
				join(cwd, "expected.tgz"),
				join(cwd, name),
			],
			{ stdio: "pipe" },
		);
	compare("expected.tgz");
	writeFileSync(file, "changed");
	tar("other.tgz");
	assert.throws(() => compare("other.tgz"));
	rmSync(file);
	symlinkSync("other.tgz", file);
	tar("link.tgz");
	assert.throws(() => compare("link.tgz"));
});
