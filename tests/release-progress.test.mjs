import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
	checkMain,
	deliver,
	npmDeployment,
	template,
	workflow,
} from "../scripts/release-flow.mjs";
import example from "../scripts/templates/release.json" with { type: "json" };

const plan = { ...template(example), pollSeconds: 0, timeoutSeconds: 2 };
const { revision, tag, version } = plan;
const tip = "d".repeat(40);
const repository = { full_name: "tomastech/umpire" };
const url = "https://github.com/tomastech/umpire/actions/runs/42";
function run(name, event = "workflow_dispatch") {
	return {
		conclusion: "success",
		event,
		head_branch: event === "release" ? tag : "main",
		head_repository: repository,
		head_sha: revision,
		id: name === "release" ? 43 : 42,
		path: `.github/workflows/${name}.yml`,
		repository,
		run_attempt: 1,
		status: "completed",
	};
}

function directory(t) {
	const root = mkdtempSync(join(tmpdir(), "umpire-release-progress-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	return root;
}

test("npm reports only confirmed environment reviews, preserves ambiguity and records stage time", async (t) => {
	const reports = [];
	const requests = [];
	let poll = 0;
	const client = {
		api(path, method) {
			assert.equal(method, undefined);
			if (path === "actions/runs/42")
				return ++poll > 4
					? run("npm")
					: { ...run("npm"), conclusion: null, status: "queued" };
			if (path === "actions/runs/42/pending_deployments")
				return poll === 1
					? [{ environment: { name: "npm" }, reviewers: [{ type: "Team" }] }]
					: [];
			if (path === `deployments?sha=${revision}&environment=npm&per_page=2`)
				return [{ environment: "npm", id: 12, sha: revision }];
			assert.equal(path, "deployments/12/statuses?per_page=1");
			return [
				{
					log_url: poll === 3 ? `${url}0` : `${url}/job/1`,
					state: poll === 2 ? "waiting" : "queued",
				},
			];
		},
		deployment: npmDeployment,
		directory: directory(t),
		recordReview(run) {
			requests.push(run.status);
			return run.status === "completed" ? undefined : "request-42";
		},
		report(stage, status, details) {
			assert.equal(
				details.requestId,
				status === "waiting-for-review" ? "request-42" : undefined,
			);
			assert.equal(stage, "npm");
			assert.equal(details.url, url);
			if (status !== "success") {
				assert.equal(details.resume, "--npm-run 42");
				assert.equal(
					details.next.startsWith("Request"),
					status === "waiting-for-review",
				);
			}
			assert(details.stageElapsedMs >= (reports.at(-1)?.elapsed ?? 0));
			reports.push({ elapsed: details.stageElapsedMs, status });
		},
		selected: { npm: "42" },
	};
	await workflow(plan, client, "npm", "workflow_dispatch");
	assert.deepEqual(requests, ["queued", "completed"]);
	assert.deepEqual(
		reports.map((row) => row.status),
		[
			"waiting-for-review",
			"deployment-unconfirmed",
			"deployment-unconfirmed",
			"queued",
			"success",
		],
	);
});

test("a later main can observe only an already published release on its history", () => {
	const read = (path) => {
		if (path === "git/ref/heads/main") return { object: { sha: tip } };
		assert.equal(path, `compare/${revision}...${tip}?per_page=1`);
		return { merge_base_commit: { sha: revision }, status: "ahead" };
	};
	checkMain(revision, read, true);
	assert.throws(() => checkMain(revision, read), /main moved/);
	assert.throws(() => checkMain(revision, read, false), /main moved/);
	assert.throws(
		() =>
			checkMain(
				revision,
				() => ({
					merge_base_commit: { sha: tip },
					object: { sha: tip },
					status: "ahead",
				}),
				true,
			),
		/no longer/,
	);
});

test("a failed deployment read cannot request approval or trigger another dispatch", async (t) => {
	const statuses = [];
	let reads = 0;
	const client = {
		api(path, method) {
			assert.equal(method, undefined);
			if (path.endsWith("pending_deployments")) throw Error("unavailable");
			assert.equal(path, "actions/runs/42");
			return ++reads === 1
				? { ...run("npm"), conclusion: null, status: "waiting" }
				: run("npm");
		},
		deployment: npmDeployment,
		directory: directory(t),
		report(_, status, details) {
			statuses.push(status);
			if (status !== "success") assert.match(details.reason, /read access/);
		},
		selected: { npm: "42" },
	};
	await workflow(plan, client, "npm", "workflow_dispatch");
	assert.deepEqual(statuses, ["deployment-unconfirmed", "success"]);
});

test("approved npm publication can progress while budget reporting runs, and safely resume after main advances", async (t) => {
	const sha256 = "c".repeat(64);
	const assets = ["", "marketplace-", "npm-"].map((prefix, id) => ({
		digest: `sha256:${sha256}`,
		id: id + 1,
		name: `umpire-${prefix}${version}.tgz`,
		size: 5,
		state: "uploaded",
	}));
	const digest = createHash("sha256")
		.update(assets.map((a) => `${sha256}  dist/${a.name}\n`).join(""))
		.digest("hex");
	const release = {
		assets,
		body: plan.notes,
		draft: false,
		id: 123,
		name: `Umpire ${version}`,
		prerelease: false,
		tag_name: tag,
		target_commitish: revision,
	};
	let advanced = true,
		started = false,
		moved = false;
	const events = [];
	const client = {
		api(path, method) {
			if (method) {
				assert.equal(path, "actions/workflows/npm.yml/dispatches");
				assert.equal(method, "POST");
				events.push("dispatch");
				started = true;
				return { workflow_run_id: 42 };
			}
			if (path === "releases/latest") return release;
			if (path === `git/ref/tags/${tag}`)
				return { object: { sha: moved ? tip : revision } };
			if (path === "actions/runs/43") return run("release");
			if (path === "actions/runs/42") return run("npm");
			if (path === "actions/runs/43/artifacts?per_page=100")
				return {
					artifacts: [
						{
							expired: false,
							name: `distribution-${revision}-1-generated-${digest}-${tip}`,
							workflow_run: { head_sha: revision, id: 43 },
						},
					],
					total_count: 1,
				};
			const [, name, event] = path.match(
				/^actions\/workflows\/([\w-]+)\.yml\/runs\?event=(\w+)/,
			);
			if (name === "hotfix-budget") events.push("budget");
			const runs = name === "npm" && !started ? [] : [run(name, event)];
			return { total_count: runs.length, workflow_runs: runs };
		},
		directory: directory(t),
		distribution(_assets, live) {
			assert.equal(live.draft, false);
		},
		main(published) {
			checkMain(
				revision,
				(path) =>
					path === "git/ref/heads/main"
						? { object: { sha: advanced ? tip : revision } }
						: { merge_base_commit: { sha: revision }, status: "ahead" },
				published,
			);
		},
		registry: () => ({ status: "waiting-for-version" }),
		release: () => release,
		report() {},
	};
	const apply = () => deliver(plan, { npm: sha256, through: "npm" }, client);
	await assert.rejects(apply(), /main moved/);
	assert.deepEqual(events, []);
	advanced = false;
	await apply();
	assert.deepEqual(events, ["dispatch", "budget"]);
	advanced = true;
	await apply();
	assert.deepEqual(events, ["dispatch", "budget", "budget"]);
	moved = true;
	await assert.rejects(apply(), /published tag/);
	assert.deepEqual(events, ["dispatch", "budget", "budget"]);
});
