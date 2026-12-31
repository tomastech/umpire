import assert from "node:assert/strict";
import child from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { test } from "node:test";
import {
	projectRelease,
	projectReleaseTemplate,
	watchRelease,
} from "../runtime/delivery/project-release.mjs";

const profile = {
	baseBranch: "master",
	releaseWorkflows: ["publish.yml"],
	remote: "upstream",
	repo: "example/studio",
};
const asset = "sample package";
const sha256 = createHash("sha256").update(asset).digest("hex");
const plan = {
	assets: [{ path: "studio.tgz", sha256 }],
	baseBranch: profile.baseBranch,
	notes: ["Changes in {{tag}}", "Built from {{revision}}."],
	repo: profile.repo,
	revision: "a".repeat(40),
	tag: "studio-3",
	title: "Studio 3",
};
const published = "2026-04-04T11:00:00Z";
const run = {
	conclusion: "success",
	created_at: published,
	event: "release",
	head_branch: plan.tag,
	head_repository: { full_name: profile.repo },
	head_sha: plan.revision,
	id: 81,
	path: ".github/workflows/publish.yml",
	repository: { full_name: profile.repo },
	status: "completed",
};

test("release templates bind the project and may not override workflow policy or embed approvals", () => {
	for (const patch of [
		{ repo: "example/elsewhere" },
		{ tag: "vX.Y.Z" },
		{ baseBranch: "main" },
		{ revision: "master" },
		{ releaseWorkflows: [] },
		{ publish: sha256 },
		{ command: "deploy" },
		{ tag: "../other" },
		{ assets: [{ path: "../studio.tgz", sha256 }] },
		{ assets: [...plan.assets, ...plan.assets] },
		{ notes: [["password", "fictional"].join("=")] },
	])
		assert.throws(() => projectReleaseTemplate({ ...plan, ...patch }, profile));
});

function fixture(t) {
	const before = process.cwd();
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "project-release-")));
	const calls = [],
		events = [];
	const state = {};
	const path = join(dir, "input.json");
	const env = process.env.PATH;
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
		process.env.PATH = env;
		process.chdir(before);
		rmSync(dir, { force: true, recursive: true });
	});
	process.chdir(dir);
	process.env.PATH = dir;
	writeFileSync(path, JSON.stringify(plan));
	writeFileSync("studio.tgz", asset);
	t.mock.method(console, "log", (line) => events.push(JSON.parse(line)));
	t.mock.method(child, "spawnSync", (tool, args, { input }) => {
		const flag = (name) => args[args.indexOf(name) + 1];
		const ok = (value) => ({
			status: 0,
			stdout: typeof value === "string" ? value : JSON.stringify(value),
		});
		if (tool === "git") {
			if (args[0] === "remote") {
				assert.equal(args.at(-1), profile.remote);
				return ok(`https://github.com/${profile.repo}.git`);
			}
			if (args[0] === "status") return ok("");
			assert.equal(args[0], "rev-parse");
			return ok(args.includes("HEAD") ? plan.revision : dir);
		}
		if (tool === process.execPath) {
			assert(args.includes("publication-check"));
			assert(flag("--target").includes(profile.repo));
			assert.equal(
				readFileSync(flag("--message-file"), "utf8"),
				`Studio 3\n\nChanges in studio-3\nBuilt from ${plan.revision}.`,
			);
			assert.equal(readFileSync(flag("--attachment"), "utf8"), asset);
			if (flag("--reviewed") !== sha256)
				return {
					status: 1,
					stderr: `Publication held. review digest ${sha256}`,
				};
			return ok({ checked: true });
		}
		if (tool === "python3") {
			assert.equal(args[1], join(dir, "claim.py"));
			assert.equal(flag("--remote"), profile.remote);
			return ok({
				expired: false,
				expires_at: new Date(Date.now() + 900000).toISOString(),
				resource: flag("--resource"),
				run: flag("--run"),
				state: args[2] === "release" ? "released" : "active",
				token: createHash("sha256")
					.update(flag("--resource"))
					.digest("hex")
					.slice(0, 40),
			});
		}
		assert.equal(tool, "gh");
		if (args[0] === "release") {
			assert.equal(args[1], "upload");
			assert.equal(args[2], plan.tag);
			assert.equal(flag("--repo"), `github.com/${profile.repo}`);
			assert.equal(readFileSync(args[3], "utf8"), asset);
			calls.push("upload");
			if (state.dropPrevious) state.release.assets = [];
			state.release.assets.push({
				digest: `sha256:${sha256}`,
				name: basename(args[3]),
				size: asset.length,
				state: "uploaded",
			});
			return ok("");
		}
		assert.deepEqual(args.slice(0, 3), ["api", "--hostname", "github.com"]);
		const prefix = `repos/${profile.repo}/`;
		assert(args[5].startsWith(prefix));
		const route = args[5].slice(prefix.length);
		if (route === "git/ref/heads/master")
			return ok({ object: { sha: state.base || plan.revision } });
		if (route === `compare/${plan.revision}...${state.base}?per_page=1`)
			return ok({
				merge_base_commit: { sha: state.diverged ? state.base : plan.revision },
				status: state.diverged ? "diverged" : "ahead",
			});
		if (route === `git/matching-refs/tags/${plan.tag}`)
			return ok(
				state.tag
					? [
							{
								object: { sha: state.tag, type: "commit" },
								ref: `refs/tags/${plan.tag}`,
							},
						]
					: [],
			);
		if (route === "releases?per_page=100")
			return ok([state.release ? [state.release] : []]);
		if (route === "releases") {
			assert.equal(flag("--method"), "POST");
			calls.push("create");
			state.release = {
				...JSON.parse(input),
				assets: [],
				id: 33,
				prerelease: false,
			};
			if (state.lost) return { status: 1, stderr: "uncertain" };
			return ok(state.release);
		}
		if (route === "releases/33") {
			if (flag("--method") === "GET") {
				state.directReads = (state.directReads ?? 0) + 1;
				return ok(state.replacement ?? state.release);
			}
			assert.equal(flag("--method"), "PATCH");
			assert.deepEqual(JSON.parse(input), { draft: false });
			calls.push("publish");
			state.tag = plan.revision;
			state.release.draft = false;
			state.release.published_at = published;
			return ok(state.release);
		}
		assert(route.startsWith("actions/workflows/publish.yml/runs?"));
		return ok({ total_count: 1, workflow_runs: [run] });
	});
	syncBuiltinESMExports();
	return {
		apply: (...args) =>
			projectRelease(
				[path, "--apply", "--reviewed", sha256, ...args],
				profile,
				dir,
			),
		calls,
		events,
		invoke: (...args) => projectRelease([path, ...args], profile, dir),
		state,
	};
}

test("a downstream project previews, reviews, resumes the same draft, publishes once and observes its configured workflow", async (t) => {
	const { calls, events, invoke, apply, state } = fixture(t);
	await invoke();
	await assert.rejects(invoke("--apply"), (e) => e.approval === true);
	assert.deepEqual(calls, []);
	await apply();
	const approval = events.find((e) => e.stage === "draft").digest;
	assert.deepEqual(calls, ["create", "upload"]);
	assert.equal(state.directReads, 1);
	state.replacement = { ...state.release, id: 34 };
	await assert.rejects(apply(), /Release ID/);
	delete state.replacement;
	state.base = "b".repeat(40);
	await assert.rejects(apply(), /Remote base moved/);
	delete state.base;
	await assert.rejects(
		apply("--through", "publish", "--publish", sha256),
		(e) => e.approval === true,
	);
	assert(state.release.draft);
	await apply("--through", "publish", "--publish", approval);
	state.base = "b".repeat(40);
	await apply("--through", "publish");
	state.diverged = true;
	await assert.rejects(apply("--through", "publish"), /no longer on/);
	state.tag = state.base;
	await assert.rejects(apply("--through", "publish"), /tag conflicts/);
	assert.deepEqual(calls, ["create", "upload", "publish"]);
	assert(
		events.some((e) => e.stage === "publish.yml" && e.status === "success"),
	);
});

test("conflicting refs, altered assets and uncertain draft creation cannot trigger a duplicate write", async (t) => {
	const { apply, state, calls } = fixture(t);
	state.tag = "b".repeat(40);
	await assert.rejects(apply(), /tag conflicts/);
	delete state.tag;
	state.lost = true;
	await assert.rejects(apply(), /gh failed/);
	const saved = state.release;
	delete state.release;
	await assert.rejects(apply(), /already attempted/);
	state.release = saved;
	await apply();
	state.release.assets[0].digest = `sha256:${"c".repeat(64)}`;
	await assert.rejects(apply(), /release asset/);
	assert.deepEqual(calls, ["create", "upload"]);
});

test("the last upload cannot verify a draft missing an earlier asset", async (t) => {
	const { apply, state, events, calls } = fixture(t);
	writeFileSync("second.tgz", asset);
	const assets = [...plan.assets, { path: "second.tgz", sha256 }];
	writeFileSync("input.json", JSON.stringify({ ...plan, assets }));
	state.dropPrevious = true;
	await assert.rejects(apply(), /Draft assets changed/);
	assert.deepEqual(calls, ["create", "upload", "upload"]);
	assert(!events.some((e) => e.stage === "draft"));
	state.dropPrevious = false;
	await apply();
	assert.deepEqual(calls, ["create", "upload", "upload", "upload"]);
	assert(events.some((e) => e.stage === "draft" && e.status === "verified"));
});

test("local drift and symlinks stop before the first write", async (t) => {
	const { apply, calls } = fixture(t);
	writeFileSync("studio.tgz", "changed");
	await assert.rejects(apply(), /SHA-256/);
	rmSync("studio.tgz");
	symlinkSync("input.json", "studio.tgz");
	await assert.rejects(apply(), /without symlinks/);
	assert.deepEqual(calls, []);
});

test("release workflow monitoring rejects older runs, wrong heads, failures and indefinite waits", async () => {
	const p = { ...projectReleaseTemplate(plan, profile), timeoutSeconds: 0 };
	for (const patch of [
		{ created_at: "2020-01-01" },
		{ head_sha: "b".repeat(40) },
		{ conclusion: "failure" },
		{ event: "push" },
		{ status: "waiting" },
	])
		await assert.rejects(
			watchRelease(p, published, {
				api: () => ({ total_count: 1, workflow_runs: [{ ...run, ...patch }] }),
				report() {},
			}),
		);
});
