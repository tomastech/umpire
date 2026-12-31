import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	chmodSync,
	mkdirSync,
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
import { distributionScope } from "../runtime/publication-git.ts";
import {
	archiveFile,
	checkImages,
	distributionPreview,
	verifyNpm,
} from "../scripts/release-flow/distribution.mjs";
import {
	deliver,
	inspectRelease,
	poll,
	releaseEvidence,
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
					expired: false,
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
	time = 119000;
	owner.heartbeat();
	assert.deepEqual(calls, ["acquire"]);
	time = 238000;
	owner.heartbeat();
	const original = record;
	record = { ...record, run: "someone else" };
	assert.throws(owner.check, /ownership/);
	record = original;
	owner.close();
	assert.deepEqual(calls, ["acquire", "status", "renew", "status", "release"]);
});
test("release polls check for a due heartbeat before another slow read", async () => {
	const events = [];
	await poll(
		plan,
		"release",
		() => {
			events.push("read");
			return { status: "waiting", value: events.length > 1 ? true : undefined };
		},
		() => {},
		() => events.push("heartbeat"),
	);
	assert.deepEqual(events, ["read", "heartbeat", "read"]);
});
test("release heartbeats stop on stale, malformed or late renewal responses", () => {
	const initial = "a".repeat(40);
	const fresh = "b".repeat(40);
	for (const renewedToken of [initial, "bad", fresh]) {
		let time = 0;
		const owner = releaseOwner(
			(_, args) => {
				const action = args[2];
				const value = (flag) => args[args.indexOf(flag) + 1];
				const renewed = action === "renew";
				if (renewed && renewedToken === fresh) time = 900000;
				if (action === "release") assert.equal(value("--expect"), fresh);
				return JSON.stringify({
					expired: false,
					expires_at: new Date(renewed ? 1140000 : 900000).toISOString(),
					resource: value("--resource"),
					run: value("--run"),
					state: action === "release" ? "released" : "active",
					token: renewed ? renewedToken : initial,
				});
			},
			() => time,
		);
		owner.check();
		time = 240000;
		assert.throws(owner.heartbeat, /renewal/);
		if (renewedToken === fresh) owner.close();
	}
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
	run_attempt: 1,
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

const digest = (value) => createHash("sha256").update(value).digest("hex");
const tree = "a".repeat(40);
const sums = draft.assets
	.map((a) => `${a.digest.slice(7)}  dist/${a.name}\n`)
	.join("");
const artifact = {
	expired: false,
	name: `distribution-${plan.revision}-1-generated-${digest(sums)}-${tree}`,
	workflow_run: { head_sha: plan.revision, id: 43 },
};

test("archive evidence is bound to the exact workflow attempt, source, paths and bytes", () => {
	const evidence = (artifacts, assets = inspectRelease(plan, draft)) =>
		releaseEvidence(
			plan,
			{
				api(path) {
					return path.endsWith("/43")
						? success("release")
						: { artifacts, total_count: artifacts.length };
				},
			},
			43,
			assets,
		);
	assert.equal(evidence([artifact]).tree, tree);
	for (const rows of [
		[],
		[artifact, artifact],
		[{ ...artifact, expired: true }],
		[{ ...artifact, name: artifact.name.replace("-1-", "-2-") }],
		[{ ...artifact, workflow_run: { ...artifact.workflow_run, id: 41 } }],
	])
		assert.throws(() => evidence(rows), /archive evidence/);
	const assets = inspectRelease(plan, draft);
	assets[0].sha256 = archiveHash;
	assert.throws(() => evidence([artifact], assets), /archive evidence/);
});

test("only previously verified archives with matching bytes can skip downloading", (t) => {
	const root = scratch(t);
	const asset = { name: "archive.tgz", sha256: digest("archive") };
	const file = archiveFile(root, asset, () => Buffer.from("archive"));
	const reuse = () =>
		archiveFile(root, asset, () => assert.fail("duplicate download"));
	assert.equal(reuse(), file);
	writeFileSync(file, "changed");
	assert.throws(reuse, /Cached release/);
});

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

test("the private preview renders the plan while binding unmasked attribution", () => {
	const identities = [
		"Avery Example <avery@example.test>",
		"Blair Sample <blair@example.test>",
	];
	const git = (tool, [action, key]) => {
		assert.equal(tool, "git");
		if (action === "ls-remote") return `${tree}\trefs/heads/marketplace`;
		assert.equal(action, "var");
		return `${identities[key === "GIT_AUTHOR_IDENT" ? 0 : 1]} 123 +0000`;
	};
	const preview = distributionPreview(plan, git);
	const scope = distributionScope(
		tree,
		identities,
		plan.revision,
		plan.tag,
		plan.notes,
	);
	assert.equal(preview.digest, digest(JSON.stringify(scope)));
	assert.equal(preview.notes, plan.notes);
	assert.equal(preview.notesDigest, digest(plan.notes));
	assert.equal(preview.tag, plan.tag);
	assert.equal(preview.source, plan.revision);
	assert.deepEqual(preview.files, scope.files);
	assert.deepEqual(preview.media, [
		`https://raw.githubusercontent.com/tomastech/umpire/${plan.revision}/docs/releases/${plan.version}/guest.png`,
	]);
	assert.equal(preview.author, "A… <a…@example.test>");
	assert.equal(preview.committer, "B… <b…@example.test>");
	assert.doesNotMatch(JSON.stringify(preview), /Avery|Blair|avery@|blair@/);
	identities[0] = "Avery Example <another@example.test>";
	assert.notEqual(distributionPreview(plan, git).digest, preview.digest);
	const held = distributionPreview({ ...plan, notes: identities[0] }, git);
	assert(!held.notes);
	assert.match(held.notesWithheld, /privately/);
	assert.equal(held.notesDigest, digest(identities[0]));
	assert(!JSON.stringify(held).includes("another@example.test"));
	assert.equal(
		distributionPreview({ ...plan, notes: "internal only" }, git).notes,
		undefined,
	);
	assert.throws(
		() => distributionPreview({ ...plan, revision: tree }, git),
		/raw images/,
	);
	identities[0] = ["password", "fictional"].join("=");
	assert.throws(() => distributionPreview(plan, git), /blocked/);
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
		report: (_, status, details) => {
			if (status === "waiting-for-review")
				assert.equal(
					details.url,
					"https://github.com/tomastech/umpire/actions/runs/42",
				);
			states.push(status);
		},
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
			if (path === "actions/runs/43/artifacts?per_page=100")
				return { artifacts: [artifact], total_count: 1 };
			if (path.startsWith("git/matching-refs/tags/")) return [];
			if (path === "releases/123" && method === "PATCH") {
				assert.equal(body.target_commitish, plan.revision);
				release.tag_name = "untagged-fixture";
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

test("draft edits pin the tag and still reject a changed tag before marketplace publication", async (t) => {
	const { client, events } = fixture(t);
	client.distributionPreview = () => ({ digest: archiveHash });
	client.generated = () => draft.body;
	const api = client.api;
	client.api = (path, method, body) => {
		const result = api(path, method, body);
		if (method === "PATCH") result.tag_name = "untagged-changed";
		return result;
	};
	await assert.rejects(
		deliver(
			{ ...plan, notes: "Approved release" },
			{ distribution: archiveHash, through: "github" },
			client,
		),
		/Release identity changed/,
	);
	assert.deepEqual(events, ["release", "notes"]);
});

test("GitHub readback identifies the separate npm decision before dispatch", async (t) => {
	const { client, events } = fixture(t);
	let preview;
	client.report = (stage, status, details) => {
		if (stage === "github" && status === "verified") preview = details.npm;
	};
	await deliver(plan, { through: "github" }, client);
	assert.deepEqual(preview, {
		distTag: "latest",
		file: draft.assets[2].name,
		package: "@tomastech/umpire",
		sha256: archiveHash,
		version: plan.version,
		workflow: ".github/workflows/npm.yml",
	});
	await assert.rejects(
		deliver(plan, { through: "npm" }, client),
		/separate npm/,
	);
	assert(!events.includes("npm"));
});

test("publication finishes before propagation and can verify later without republishing", async (t) => {
	const { client, events } = fixture(t);
	const reports = [];
	client.report = (stage, status) => reports.push(`${stage}:${status}`);
	const options = { npm: archiveHash, through: "npm" };
	const registry = client.registry;
	client.registry = (request) => {
		assert.deepEqual(request, { metadataOnly: true });
		return { status: "waiting-for-version" };
	};
	client.publicAssets = () => assert.fail("unexpected public download");
	await deliver(plan, options, client);
	await deliver(plan, { through: "npm" }, client);
	assert.deepEqual(events, ["release", "marketplace", "publish", "npm"]);
	assert(reports.includes("downloads:skipped"));
	assert(reports.includes("registry:skipped"));
	assert(!reports.includes("npm:verified"));
	client.registry = registry;
	client.publicAssets = () => {
		events.push("downloads");
		return { status: "verified", value: true };
	};
	await deliver(plan, { through: "npm", "verify-downloads": true }, client);
	assert.deepEqual(events.slice(4), ["downloads", "hosts", "installed"]);
	assert(reports.includes("npm:verified"));
});

test("npm metadata checks validate the archive without fetching a tarball", async (t) => {
	const root = scratch(t);
	const { version } = plan;
	const content = Buffer.from("npm fixture");
	writeFileSync(join(root, `umpire-npm-${version}.tgz`), content);
	const name = "@tomastech/umpire";
	const dist = {
		integrity: `sha512-${createHash("sha512").update(content).digest("base64")}`,
		tarball: `https://registry.npmjs.org/${name}/-/umpire-${version}.tgz`,
	};
	t.mock.method(globalThis, "fetch", async (url) => {
		assert.equal(url, "https://registry.npmjs.org/@tomastech%2fumpire");
		return Response.json({
			"dist-tags": { latest: version },
			versions: { [version]: { dist, name, version } },
		});
	});
	const { registry } = verifyNpm(plan, root);
	const read = () => registry({ metadataOnly: true });
	assert.equal((await read()).status, "present");
	dist.integrity = "changed";
	await assert.rejects(read(), /differs from GitHub/);
});

test("a successful release resumes without duplicating remote writes, even while the tarball is propagating", async (t) => {
	const { client, events } = fixture(t);
	const apply = (npm) =>
		deliver(plan, { npm, through: "npm", "verify-downloads": true }, client);
	await assert.rejects(apply("0".repeat(64)), /separate npm/);
	assert.deepEqual(events, ["release", "marketplace", "publish", "hosts"]);
	await apply(archiveHash);
	assert.deepEqual(events.slice(-3), ["hosts", "npm", "installed"]);
	assert.equal(events.filter((x) => x === "hosts").length, 1);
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

test("a draft stops before marketplace staging and a prior distribution decision covers only generated notes", async (t) => {
	const { client, events } = fixture(t);
	client.distribution = () => assert.fail("unexpected marketplace preparation");
	client.distributionPreview = () => ({ digest: archiveHash });
	client.generated = () => draft.body;
	const options = { distribution: archiveHash, through: "draft" };
	await assert.rejects(
		deliver(plan, { ...options, distribution: digest("different") }, client),
		/approval changed/,
	);
	assert.deepEqual(events, []);
	await deliver({ ...plan, notes: "Reviewed notes" }, options, client);
	assert.deepEqual(events, ["release", "notes"]);
	await assert.rejects(deliver(plan, options, client), /Publication held/);
	assert.deepEqual(events, ["release", "notes"]);
});

test("resuming a draft rechecks assets after reading the successful workflow", async (t) => {
	const { client, events } = fixture(t);
	const options = { through: "draft" };
	await deliver(plan, options, client);
	const live = client.release();
	client.release = () => structuredClone(live);
	const api = client.api;
	client.api = (path, ...args) => {
		if (path.endsWith("artifacts?per_page=100")) live.assets.pop();
		return api(path, ...args);
	};
	client.report = (stage) => assert.notEqual(stage, "draft");
	await assert.rejects(deliver(plan, options, client), /uploaded archive/);
	assert.deepEqual(events, ["release"]);
});

test("recovered archive bytes require exact review even when the payload matches", async (t) => {
	const { client, events } = fixture(t);
	const api = client.api;
	client.distributionPreview = () => ({ digest: archiveHash });
	client.api = (path, ...args) =>
		path.endsWith("artifacts?per_page=100")
			? {
					artifacts: [
						{
							...artifact,
							name: artifact.name.replace("-generated-", "-recovered-"),
						},
					],
					total_count: 1,
				}
			: api(path, ...args);
	await assert.rejects(
		deliver(plan, { distribution: archiveHash, through: "github" }, client),
		/Recovered archives/,
	);
	assert.deepEqual(events, ["release"]);
	await deliver(plan, { through: "draft" }, client);
});

test("resuming after a successful marketplace push keeps the original parent decision", async (t) => {
	const { client, events } = fixture(t);
	const api = client.api;
	const options = {
		distribution: archiveHash,
		through: "github",
		"verify-downloads": true,
	};
	client.distributionPreview = () => ({
		digest: events.includes("marketplace") ? digest("moved") : archiveHash,
	});
	client.api = (path, method, body) => {
		if (method === "PATCH" && body.draft === false) throw Error("interrupted");
		return api(path, method, body);
	};
	await assert.rejects(deliver(plan, options, client), /interrupted/);
	assert.deepEqual(events, ["release", "marketplace"]);
	client.api = api;
	client.distribution = (_assets, _release, refresh, proof) => {
		assert.equal(proof.tree, tree);
		refresh();
		events.push("rechecked");
	};
	await deliver(plan, options, client);
	assert.deepEqual(events, [
		"release",
		"marketplace",
		"rechecked",
		"publish",
		"hosts",
	]);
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

test("the verified marketplace and CLI stage matching files and preserve executable bits", (t) => {
	const cwd = scratch(t);
	const run = (tool, ...args) =>
		execFileSync(tool, args, {
			cwd,
			env: { ...process.env, COPYFILE_DISABLE: "1" },
			stdio: "pipe",
		});
	for (const [folder, prefix] of [
		["market/dist/plugin", "market"],
		["package", "."],
	]) {
		mkdirSync(join(cwd, folder), { recursive: true });
		const file = join(cwd, folder, "launch");
		writeFileSync(file, "content");
		chmodSync(file, 0o755);
		run(
			"tar",
			"-czf",
			prefix === "." ? "cli.tgz" : "market.tgz",
			"-C",
			prefix,
			prefix === "." ? "package" : ".",
		);
	}
	const stage = (dir) => {
		mkdirSync(join(cwd, dir));
		run(
			"python3",
			"-B",
			join(process.cwd(), "scripts/release-flow/compare.py"),
			"--stage",
			"market.tgz",
			"cli.tgz",
			dir,
		);
	};
	stage("dist");
	assert.equal(
		statSync(join(cwd, "dist/marketplace/dist/plugin/launch")).mode & 0o777,
		0o755,
	);
	assert.equal(
		readFileSync(join(cwd, "dist/plugin/launch"), "utf8"),
		"content",
	);
	chmodSync(join(cwd, "package/launch"), 0o644);
	run("tar", "-czf", "cli.tgz", "package");
	assert.throws(() => stage("different"));
});
