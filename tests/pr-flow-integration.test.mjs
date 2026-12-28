import assert from "node:assert/strict";
import child from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { main } from "../scripts/pr-flow.mjs";
import example from "../scripts/templates/pr.json" with { type: "json" };
import { umpireChecks } from "../scripts/umpire-checks.mjs";

const read = (file) => readFileSync(file, "utf8");
const save = (file, data) => writeFileSync(file, JSON.stringify(data));
const hash = (s) => createHash("sha256").update(s).digest("hex");
const digest = "d".repeat(64);
const account = { login: "author" };
function job(label, i) {
	const [workflow, name] = label.split(" / ");
	return {
		checkSuite: {
			app: { slug: "github-actions" },
			workflowRun: {
				databaseId: workflow === "Verify" ? 7 : 8,
				event: "pull_request",
				workflow: { name: workflow },
			},
		},
		conclusion: "SUCCESS",
		databaseId: 100 + i,
		name,
		status: "COMPLETED",
	};
}

test("draft, resume a held update and prove an uncertain merge without publishing twice", (t) =>
	delivery(t));

test("installed delivery uses the selected project, pilot branch and local checks throughout", (t) =>
	delivery(t, {
		allowSkipped: [],
		baseBranch: "pilot",
		local: { smoke: ["Smoke test", "npm", "run", "smoke"] },
		remote: "upstream",
		repo: "Acme/Website",
		required: ["Project CI / acceptance"],
		workflows: { "Project CI": ["acceptance"] },
	}));

async function delivery(t, project) {
	const { repo, baseBranch, remote, required } = project ?? {
		...umpireChecks,
		remote: "origin",
	};
	const target = `github:${repo.toLowerCase()}`;
	const cli = project ? process.execPath : "umpire";
	const [label, ...recipe] = project?.local.smoke ?? [
		"Documentation links",
		"bun",
		"scripts/check-references.mjs",
	];
	const c = {
		...example,
		checks: {},
		local: [project ? "smoke" : "links"],
		run: randomUUID(),
		...(project && {
			baseBranch,
			body: ["Check the preview."],
			branch: "feature/preview",
			repo,
		}),
	};
	const { head, base, branch, run } = c;
	const nodes = required.map(job);
	const commit = {
		oid: head,
		statusCheckRollup: { contexts: { nodes, totalCount: nodes.length } },
	};
	const old = process.cwd();
	const path = process.env.PATH;
	const dir = realpathSync(mkdtempSync(join(tmpdir(), "umpire-flow-")));
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
		process.env.PATH = path;
		process.chdir(old);
		rmSync(dir, { force: true, recursive: true });
	});
	const root = join(dir, "checkout");
	const common = join(dir, "common");
	const scripts = project ? join(dir, "installed", "scripts") : "scripts";
	const file = join(dir, "plan.json");
	mkdirSync(root);
	mkdirSync(join(common, "umpire-worktrees"), { recursive: true });
	writeFileSync(join(root, ".git"), `gitdir: ${common}`);
	const { dev, ino } = statSync(root);
	save(join(common, "umpire-worktrees", `${run}.json`), {
		branch: `refs/heads/${branch}`,
		checkout: [root, dev, ino],
		remote,
		repo,
		run,
		schemaVersion: 1,
		start: base,
		targetBranch: baseBranch,
		workflow: "delivery",
	});
	save(file, c);
	process.chdir(root);
	// Fail closed if a subprocess is added outside the mocks.
	process.env.PATH = root;
	const active = (resource) => ({
		expired: false,
		expires_at: new Date(Date.now() + 900000).toISOString(),
		resource,
		run,
		state: "active",
		token: hash(resource).slice(0, 40),
	});
	const claims = [
		active(`delivery-${hash(branch)}`),
		active(`area-${hash(c.areas[0])}`),
	];
	const receipt = join(dir, "claims.json");
	save(receipt, { claims });
	const locks = new Set();
	const events = [];
	const calls = [];
	const pr = {
		assignees: { nodes: [account] },
		author: account,
		baseRefName: baseBranch,
		baseRefOid: base,
		commits: { nodes: [{ commit }] },
		headRefName: branch,
		headRefOid: head,
		headRepository: { nameWithOwner: repo },
		isDraft: true,
		mergeable: "MERGEABLE",
		mergeStateStatus: "CLEAN",
		number: 46,
		reviewDecision: null,
		reviewThreads: { nodes: [], totalCount: 0 },
		state: "OPEN",
	};
	const item = {
		bindings: [],
		id: randomUUID(),
		kind: "pull_request",
		pullRequest: { base: baseBranch, draft: true, head: branch },
		revision: 1,
		state: "open",
	};
	const git = {
		branch,
		remote: `https://github.com/${repo}.git`,
		"rev-parse --git-common-dir": common,
		"rev-parse --path-format=absolute": common,
		"rev-parse --show-prefix": "",
		"rev-parse HEAD": head,
		[`rev-parse ${head}^{tree}`]: "e".repeat(40),
		"check-ref-format": "",
		"ls-remote": `${base}\trefs/heads/${baseBranch}`,
		"merge-base": "",
		status: "",
	};
	function invoke(program, args, env) {
		const value = (name) => {
			assert.ok(args.includes(name), name);
			return args[args.indexOf(name) + 1];
		};
		if (program === "git") {
			if (args[0] === "remote") assert.equal(args.at(-1), remote);
			if (args[0] === "ls-remote")
				assert.deepEqual(args.slice(-2), [remote, `refs/heads/${baseBranch}`]);
			const output =
				git[args[0] === "rev-parse" ? args.slice(0, 2).join(" ") : args[0]];
			assert.notEqual(output, undefined, args.join(" "));
			return output;
		}
		if (program === "python3") {
			assert.equal(value("--remote"), remote);
			if (args[1] === join(scripts, "delivery_proof.py")) {
				const proof = JSON.parse(read(value("--accepted")));
				assert.equal(proof.baseBranch, baseBranch);
				assert.equal(proof.repo, repo);
				assert.equal(proof.acceptedBase, base);
				assert.equal(proof.acceptedHead, head);
				assert.equal(proof.prNumber, pr.number);
				assert.equal(args.includes("--preflight"), pr.state === "OPEN");
				calls.push(args.includes("--preflight") ? "preflight" : "proof");
				return {};
			}
			assert.equal(args[1], join(scripts, "claim.py"));
			if (args[2] === "batch-readback" || args[2] === "batch") {
				if (args[2] === "batch") {
					if (value("--batch-action") === "release") {
						calls.push("release");
						for (const entry of claims) entry.state = "released";
					}
					save(value("--receipt"), { claims });
				}
				return { claims, leaseGap: false };
			}
			const resource = value("--resource");
			assert.equal(value("--run"), run);
			if (args[2] === "acquire") {
				assert.equal(value("--project"), repo);
				assert.ok(!locks.has(resource));
				locks.add(resource);
				return active(resource);
			}
			assert.equal(args[2], "release");
			assert.equal(value("--expect"), active(resource).token);
			assert.ok(locks.delete(resource));
			return { state: "released" };
		}
		if (!project && program === "bun")
			return { workflows: ["delivery"], writesEnabled: true };
		assert.equal(program, cli);
		if (args[0] === "doctor") {
			assert.equal(value("--workflow"), "standalone-delivery");
			return { ready: true };
		}
		if (!project && args[0] === "setup")
			return { sync: { settings: { destination: target, mode: "manual" } } };
		if (args[0] === "publication-check") {
			assert.equal(value("--target"), `${repo}#46`);
			assert.equal(read(value("--message-file")), c.title);
			calls.push("review");
			return {};
		}
		assert.equal(value("--root"), root);
		if (args[0] === "pr-verification") {
			assert.equal(args[1], "render");
			assert.equal(value("--repo"), repo);
			return (
				read(value("--body-file")) +
				"\n<!-- umpire:verification:start -->\n## Verification\n\nHead `" +
				head +
				"` · base `" +
				base +
				"`\n\n| Check | Status | Result |\n| --- | --- | --- |\n| " +
				label +
				" | Pass | Command passed |\n<!-- umpire:verification:end -->\n"
			);
		}
		if (args[0] === "publish-pr") {
			assert.equal(args[1], item.id);
			assert.equal(value("--claim-receipt"), receipt);
			assert.equal(value("--remote"), remote);
			assert.equal(value("--head-sha"), head);
			assert.equal(value("--repo"), repo);
			assert.ok(args.includes("--standalone"));
			assert.ok([...locks].some((r) => r.startsWith("clone-")));
			Object.assign(pr, { body: item.body, title: item.title });
			item.bindings.push({
				key: "46",
				pending: false,
				status: "synced",
				target,
			});
			calls.push("draft");
			return {
				head,
				number: pr.number,
				repo,
				url: `https://github.com/${repo}/pull/46`,
			};
		}
		assert.equal(args[0], "track");
		if (args[1] === "show") return item;
		if (args[1] !== "create") {
			assert.equal(args[2], item.id);
			assert.equal(value("--if-revision"), String(item.revision));
		}
		if (args[1] === "sync") {
			assert.equal(value("--repo"), repo);
			assert.equal(env.UMPIRE_TRACKING_CLAIM_RUN, run);
			assert.equal(env.UMPIRE_TRACKING_CLAIM_TOKEN, active("issue-12").token);
			assert.ok(locks.has("issue-12"));
			if (args.includes("--pr-lifecycle")) pr.isDraft = item.pullRequest.draft;
			Object.assign(pr, { body: item.body, title: item.title });
			item.bindings[0].status = "synced";
			return { id: item.id, key: "46", target };
		}
		assert.ok(args.includes("--local-only"));
		if (args[1] === "create") {
			assert.equal(args[2], "pull_request");
			assert.equal(value("--base"), baseBranch);
			assert.equal(value("--head"), branch);
			assert.ok(args.includes("--draft"));
		} else {
			assert.equal(args[1], "edit");
			if (
				item.body === read(value("--body-file")) &&
				item.title === value("--title") &&
				args.includes("--ready") &&
				!item.pullRequest.draft
			)
				return item;
			item.revision++;
			item.bindings[0].status = "modified";
			if (args.includes("--ready")) item.pullRequest.draft = false;
			if (args.includes("--merged")) {
				item.pullRequest.merged = true;
				item.state = "closed";
			}
		}
		Object.assign(item, {
			body: read(value("--body-file")),
			title: value("--title"),
		});
		return item;
	}
	t.mock.method(console, "log", (s) => events.push(JSON.parse(s)));
	function cliArgs(program, args) {
		if (!project || program !== cli) return args;
		assert.deepEqual(args.slice(0, 2), ["--no-env-file", process.argv[1]]);
		return args.slice(2);
	}
	t.mock.method(child, "spawn", (program, argv) => {
		assert.equal(program, cli);
		const args = cliArgs(program, argv);
		assert.deepEqual(args.slice(0, 2), ["pr-verification", "run"]);
		assert.equal(args[args.indexOf("--id") + 1], c.local[0]);
		assert.equal(args[args.indexOf("--label") + 1], label);
		assert.deepEqual(args.slice(args.indexOf("--")), ["--", ...recipe]);
		const p = new EventEmitter();
		queueMicrotask(() => p.emit("exit", 0));
		return p;
	});
	t.mock.method(child, "spawnSync", (program, argv, { env }) => {
		const args = cliArgs(program, argv);
		if (
			program === cli &&
			args[1] === "sync" &&
			args.includes("--pr-lifecycle") &&
			pr.isDraft &&
			!args.includes(digest)
		) {
			return {
				status: 1,
				stderr: `Publication held for review digest ${digest}`,
			};
		}
		const result = invoke(program, args, env);
		return {
			status: 0,
			stdout: typeof result === "string" ? result : JSON.stringify(result),
		};
	});
	t.mock.method(child, "execFileSync", (program, args) => {
		assert.equal(program, "gh");
		assert.deepEqual(args.slice(0, 3), ["api", "--hostname", "github.com"]);
		const endpoint = args[3];
		if (endpoint === "user") return JSON.stringify(account);
		if (endpoint === "graphql") {
			const [owner, name] = repo.split("/");
			assert.ok(
				args.includes(`owner=${owner}`) && args.includes(`name=${name}`),
			);
			return JSON.stringify({ data: { repository: { pullRequest: pr } } });
		}
		assert.ok(endpoint.startsWith(`repos/${repo}/`));
		if (endpoint.endsWith("/issues/46"))
			return JSON.stringify({ id: 12, number: 46, pull_request: {} });
		if (endpoint.endsWith("/pulls/46/merge")) {
			assert.ok(args.includes("PUT"));
			assert.ok(args.includes(`sha=${head}`));
			assert.ok(args.includes("merge_method=squash"));
			assert.equal(pr.isDraft, false);
			assert.equal(pr.state, "OPEN");
			calls.push("merge");
			pr.state = "MERGED";
			throw Error("lost merge response");
		}
		assert.ok(
			endpoint.endsWith(`/rules/branches/${baseBranch}`) ||
				endpoint.includes("?per_page=100"),
		);
		return "[]";
	});
	syncBuiltinESMExports();
	const permissions = project
		? {
				access: { workflows: ["delivery"], writesEnabled: true },
				sync: { destination: target, mode: "manual" },
			}
		: undefined;
	const apply = (stage, ...extra) =>
		main(
			[file, "--apply", "--through", stage, ...extra],
			project,
			scripts,
			permissions,
		);
	await main([file], project, scripts);
	assert.equal(events.at(-1).step, "preview");
	assert.equal(events.at(-1).repo, repo);
	assert.equal(events.at(-1).baseBranch, baseBranch);
	assert.deepEqual(events.at(-1).gates, required);
	if (project) {
		for (const wrong of [{ repo: umpireChecks.repo }, { baseBranch: "main" }]) {
			save(file, { ...c, ...wrong });
			await assert.rejects(apply("draft"), { name: "ZodError" });
		}
		save(file, c);
	}
	assert.equal(
		child.spawnSync.mock.callCount() +
			child.spawn.mock.callCount() +
			child.execFileSync.mock.callCount(),
		0,
	);
	if (permissions) {
		permissions.sync.destination = `github:${umpireChecks.repo}`;
		await assert.rejects(apply("draft"), /Manual sync/);
		permissions.sync.destination = target;
	}
	claims[0].expired = true;
	await assert.rejects(apply("draft"), /ownership/);
	assert.deepEqual(calls, []);
	claims[0].expired = false;
	if (permissions) {
		permissions.confirm = async () => {
			throw new Error("Delivery disabled during checks");
		};
		await assert.rejects(apply("draft"), /disabled during checks/);
		assert.deepEqual(calls, []);
		delete permissions.confirm;
	}
	await apply("draft");
	assert.equal(pr.isDraft, true);
	assert.match(
		pr.body,
		project ? /CI · acceptance \| Pass/ : /CI · verify \| Pass/,
	);
	assert.ok(pr.body.includes(`https://github.com/${repo}/actions/runs/`));
	pr.baseRefName = "another";
	await assert.rejects(apply("ready"), /Wrong or incomplete pull request/);
	pr.baseRefName = baseBranch;
	const initial = pr.body;
	save(file, { ...c, body: [...c.body, "Additional result."] });
	const diagnostic = t.mock.method(process.stderr, "write", () => true);
	await assert.rejects(apply("ready"), { approval: true });
	diagnostic.mock.restore();
	const held = item.revision;
	assert.equal(pr.body, initial);
	assert.equal(pr.isDraft, true);
	assert.equal(locks.size, 0);
	assert.ok(events.some((e) => e.step === "approval" && e.digest === digest));
	await assert.rejects(
		apply("draft", "--reviewed", digest),
		/original sync stage/,
	);
	assert.equal(pr.isDraft, true);
	await apply("ready", "--reviewed", digest);
	assert.equal(item.revision, held);
	assert.equal(pr.isDraft, false);
	assert.match(pr.body, /Additional result\./);
	await assert.rejects(apply("merge"), /lost merge response/);
	await apply("merge");
	assert.equal(events.at(-1).step, "merged");
	assert.equal(item.pullRequest.merged, true);
	assert.equal(item.bindings[0].status, "synced");
	assert.equal(locks.size, 0);
	assert.deepEqual(calls, [
		"draft",
		"review",
		"preflight",
		"merge",
		"proof",
		"release",
	]);
}
