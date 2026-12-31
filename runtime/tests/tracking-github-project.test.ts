import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { planningBody } from "@umpire/contracts/tracking-plan";
import type { SyncSettings } from "@umpire/contracts/tracking-target";
import { githubAdapter, reconcileGithubBinding } from "../tracking-github.ts";
import { TrackingStore } from "../tracking-store.ts";
import { synchronize } from "../tracking-sync.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();
const personalProject = "https://github.com/users/acme/projects/4";
const actor = { email: "taylor@example.test", name: "Taylor" };
const claimRun = "10000000-1000-4000-8000-100000000000";
const policy: SyncSettings = {
	githubProject: "https://github.com/orgs/acme/projects/4",
	mode: "automatic",
	stages: { done: "Done", ready: "Ready" },
};
const emulator = `#!/usr/bin/env bun
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
const f = "github-fixture.json";
const s = JSON.parse(readFileSync(f, "utf8"));
const args = process.argv.slice(2);
const [method, endpoint] = args.slice(args.indexOf("--method")+1);
const payload = args.includes("--input") ? JSON.parse(await Bun.stdin.text()) : {};
function result() {
	if (endpoint === "user") return {type:"User",login:"taylor",email:"taylor@example.test"};
	if (endpoint === "repos/acme/tools") return {full_name:"acme/tools",id:s.repositoryId};
	if (endpoint.includes("git/matching-refs")) {
		const resource = endpoint.split("/").at(-1);
		return endpoint.includes("/notes/") && s.claims.includes(resource)
			? [{ref:"refs/notes/umpire/claims/"+resource,object:{sha:(resource==="intake"?"a":"b").repeat(40)}}] : [];
	}
	if (endpoint.includes("/contents/claim.json")) {
		s.claimReads++;
		writeFileSync(f, JSON.stringify(s));
		const resource = endpoint.endsWith("a".repeat(40)) ? "intake" : "issue-27";
		if (resource === "issue-27" && s.titleOnClaim) {
			s.record.title = s.titleOnClaim;
			s.titleOnClaim = null;
			writeFileSync(f, JSON.stringify(s));
		}
		return {encoding:"base64",content:Buffer.from(JSON.stringify({version:1,state:"active",run:"${claimRun}",resource,expires_at:new Date(Date.now()+60000).toISOString()})).toString("base64")};
	}
	if (method === "POST" && ["repos/acme/tools/pulls","repos/acme/tools/issues"].includes(endpoint)) {
		assert.equal(payload.body,s.record.body);
		s.writes.push({endpoint:"create",payload});
		return s.record;
	}
	if (endpoint === "repos/acme/tools/pulls/7" || endpoint === "repos/acme/tools/issues/7") {
		if (method === "GET") return s.record;
		if (method === "PATCH") { s.writes.push({ endpoint, payload }); Object.assign(s.record, payload); return s.record; }
	}
	assert.equal(endpoint, "graphql");
	const {query, variables} = payload;
	if (query.includes("query StageProject")) {
		assert.ok(query.includes(s.project.url.includes("/users/") ? "user(login:" : "organization(login:"));
		assert.deepEqual(variables,{login:"acme",number:4});
		return {data:{owner:{projectV2:s.project}}};
	}
	if (query.includes("query LinkedStageRepositories")) {
		assert.equal(variables.project, "PROJ");
		assert.ok(query.includes("repositories(first:100, after:$after)"));
		const last = variables.after === "repos-next";
		const nodes = (last ? s.linkedRepos : ["another/tools"]).map(nameWithOwner => ({nameWithOwner}));
		return {data:{node:{__typename:"ProjectV2",id:s.project.id,url:s.project.url,closed:s.project.closed,repositories:{nodes,pageInfo:{hasNextPage:!last || s.repeatCursor,endCursor:"repos-next"}}}}};
	}
	if (query.includes("query StageMembership")) {
		assert.match(query,/includeArchived:true/);
		assert.ok(query.includes("... on " + s.type));
		assert.equal(variables.content,s.record.node_id);
		const page = variables.after === "next";
		const unrelated = {id:"OTHER_ITEM",project:{id:"OTHER"},isArchived:false,value:null};
		const nodes = page ? (s.member ? [s.member] : []) : [unrelated];
		return {data:{node:{id:s.record.node_id,__typename:s.type,number:7,repository:{nameWithOwner:s.repo},projectItems:{nodes,pageInfo:{hasNextPage:!page,endCursor:page?null:"next"}}}}};
	}
	if (query.includes("addProjectV2ItemById")) {
		assert.deepEqual(variables,{project:"PROJ",content:s.record.node_id});
		assert.equal(s.member,null);
		s.writes.push({endpoint:"add",payload:variables});
		s.member = {id:"ITEM",isArchived:false,project:{id:"PROJ"},value:null};
		if (s.claimAfterAdd) s.claims.push("issue-27");
		if (s.releaseAfterAdd) s.claims = [];
		if (s.statusOnAdd) s.member.value = {__typename:"ProjectV2ItemFieldSingleSelectValue",name:"Done",optionId:"D",field:{id:"STATUS"}};
		return {data:{addProjectV2ItemById:{item:{id:"ITEM"}}}};
	}
	assert.ok(query.includes("updateProjectV2ItemFieldValue"));
	assert.equal(variables.project,"PROJ");
	assert.equal(variables.field,"STATUS");
	assert.equal(variables.item,s.member.id);
	const selected = s.project.field.options.find(option => option.id === variables.option);
	assert.ok(selected);
	s.writes.push({endpoint:"status",payload:variables});
	if (!s.loseUpdate) s.member.value = {__typename:"ProjectV2ItemFieldSingleSelectValue",name:selected.name,optionId:selected.id,field:{id:variables.field}};
	return {data:{updateProjectV2ItemFieldValue:{projectV2Item:{id:s.member.id}}}};
}
const out = result();
if (method !== "GET" && !payload.query?.startsWith("query")) writeFileSync(f, JSON.stringify(s));
console.log(JSON.stringify(out));
`;

async function fixture(
	t: TestContext,
	kind: "issue" | "pull_request",
	projectUrl = policy.githubProject,
) {
	const root = await mkdtemp(join(tmpdir(), "umpire-project-status-"));
	const path = process.env.PATH;
	process.env.PATH = `${root}:${path}`;
	t.after(async () => {
		process.env.PATH = path;
		await rm(root, { force: true, recursive: true });
	});
	await writeFile(join(root, "gh"), emulator, { mode: 0o700 });
	const store = await TrackingStore.open(root);
	t.after(() => store.close());
	const item = store.save(
		undefined,
		kind,
		{
			planning: { owner: actor.name, stage: "ready" },
			title: "Mapped work",
			...(kind === "pull_request" && {
				pullRequest: { base: "main", draft: false, head: "feature" },
			}),
		},
		{
			assigneeIdentity: `git:${actor.email}`,
			creator: actor.name,
			creatorEmail: actor.email,
		},
	);
	const file = join(root, "github-fixture.json");
	const state = {
		claimAfterAdd: false,
		claimReads: 0,
		claims: [] as string[],
		linkedRepos: ["Acme/Tools"],
		loseUpdate: false,
		member: null as null | {
			id: string;
			isArchived: boolean;
			project: { id: string };
			value: unknown;
		},
		project: {
			closed: false,
			field: {
				__typename: "ProjectV2SingleSelectField",
				id: "STATUS",
				name: "Status",
				options: [
					{ id: "R", name: "Ready" },
					{ id: "D", name: "Done" },
				],
			},
			id: "PROJ",
			url: projectUrl,
		},
		record: {
			assignees: [{ login: "taylor" }],
			body: `${planningBody("", item.planning, (id) => id)}\n\n<!-- local-record:${item.id} -->`,
			id: 27,
			labels: [],
			milestone: null,
			node_id: "NODE",
			number: 7,
			state: "open",
			title: item.title,
			user: { login: "taylor" },
			...(kind === "pull_request" && {
				base: { ref: "main" },
				draft: false,
				head: { ref: "feature" },
				merged: false,
			}),
		},
		releaseAfterAdd: false,
		repeatCursor: false,
		repo: "acme/tools",
		repositoryId: 201,
		statusOnAdd: false,
		titleOnClaim: null as string | null,
		type: kind === "issue" ? "Issue" : "PullRequest",
		writes: [] as { endpoint: string; payload: Record<string, unknown> }[],
	};
	const save = (s: typeof state) => writeFile(file, JSON.stringify(s));
	await save(state);
	const read = async () =>
		JSON.parse(await readFile(file, "utf8")) as typeof state;
	const adapter = githubAdapter(root, "acme/tools", {
		...policy,
		githubProject: projectUrl,
	});
	return { adapter, item, read, root, save, store };
}

function useClaim(t: TestContext, resource: "intake" | "issue-27") {
	const previous = {
		GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL,
		GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME,
		UMPIRE_TRACKING_CLAIM_RUN: process.env.UMPIRE_TRACKING_CLAIM_RUN,
		UMPIRE_TRACKING_CLAIM_TOKEN: process.env.UMPIRE_TRACKING_CLAIM_TOKEN,
	};
	process.env.GIT_COMMITTER_NAME = actor.name;
	process.env.GIT_COMMITTER_EMAIL = actor.email;
	process.env.UMPIRE_TRACKING_CLAIM_RUN = claimRun;
	process.env.UMPIRE_TRACKING_CLAIM_TOKEN = (
		resource === "intake" ? "a" : "b"
	).repeat(40);
	t.after(() => {
		for (const [key, value] of Object.entries(previous)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	});
}

test("a legacy binding keeps its history until a distinct resource and a closed record are confirmed", async (t) => {
	const { adapter, item, read, root, save, store } = await fixture(t, "issue");
	const snapshot = await adapter.read(item, "7");
	delete snapshot.github;
	store.record(item.id, adapter.target, { key: "7", pending: false, snapshot });
	const inspect = () =>
		reconcileGithubBinding(store, root, item.id, "acme/tools", "7");
	const state = await read();
	state.record.title = "Renamed";
	await save(state);
	assert.equal((await inspect()).action, "confirm-current");
	state.record.body = "<!-- local-record:another -->";
	await save(state);
	assert.equal((await inspect()).action, null);
	store.move(item.id, item.revision, "done", actor);
	assert.equal((await inspect()).action, "archive-stale");
	state.record.body = "";
	await save(state);
	assert.equal((await inspect()).action, null);
	assert.equal(store.binding(item.id, adapter.target)?.key, "7");
	assert.deepEqual((await read()).writes, []);
});

for (const kind of ["issue", "pull_request"] as const) {
	test(`a reused GitHub repository or ${kind} number cannot redirect a sync`, async (t) => {
		const { adapter, item, read, save, store } = await fixture(t, kind);
		const snapshot = await adapter.read(item, "7");
		store.record(item.id, adapter.target, {
			key: "7",
			pending: false,
			snapshot,
		});
		const saved = store.binding(item.id, adapter.target);
		assert.deepEqual(saved?.snapshot.github, { itemId: 27, repositoryId: 201 });
		const state = await read();
		for (const change of [
			{ repositoryId: 202 },
			{ record: { ...state.record, id: 28 } },
		]) {
			await save({ ...state, ...change });
			await assert.rejects(
				synchronize(store, item.id, adapter, actor),
				/binding changed.*track reconcile/,
			);
			assert.deepEqual(store.binding(item.id, adapter.target), saved);
			assert.deepEqual((await read()).writes, []);
		}
	});

	test(`first publication of a coordinated ${kind} sets its Project status under intake`, async (t) => {
		const { adapter, item, store, read, save } = await fixture(t, kind);
		useClaim(t, "intake");
		await save({ ...(await read()), claims: ["intake"] });
		const result = await synchronize(store, item.id, adapter, actor);
		assert.equal(result.key, "7");
		assert.equal((await read()).claimReads, 1);
		assert.deepEqual(
			(await read()).writes.map((w) => w.endpoint),
			["create", "add", "status"],
		);
		assert.equal(
			store.binding(item.id, adapter.target)?.snapshot.providerStatus,
			"Ready",
		);
		store.move(item.id, store.get(item.id).revision, "done", actor);
		await assert.rejects(
			synchronize(store, item.id, adapter, actor),
			/active resource claim/,
		);
		assert.deepEqual(
			(await read()).writes.map((w) => w.endpoint),
			["create", "add", "status"],
		);
	});
	test(`moving a bound ${kind} to Done syncs a personal Project and respects its native lifecycle`, async (t) => {
		const { adapter, item, store, read } = await fixture(
			t,
			kind,
			personalProject,
		);
		const snapshot = await adapter.read(item, "7");
		assert.equal(snapshot.providerStatus, null);
		store.record(item.id, adapter.target, {
			key: "7",
			pending: false,
			revision: item.revision,
			snapshot,
		});
		await synchronize(store, item.id, adapter, actor);
		store.move(item.id, store.get(item.id).revision, "done", actor);
		await synchronize(store, item.id, adapter, actor);
		await synchronize(store, item.id, adapter, actor);
		const state = await read();
		assert.equal(state.record.state, kind === "issue" ? "closed" : "open");
		if (kind === "pull_request") {
			assert.equal(state.record.merged, false);
			assert.equal(state.record.draft, false);
		}
		assert.equal(store.get(item.id).state, "closed");
		assert.deepEqual(
			state.writes.map((write) => [write.endpoint, write.payload.option]),
			[
				["add", undefined],
				["status", "R"],
				...(kind === "issue" ? [["repos/acme/tools/issues/7", undefined]] : []),
				["status", "D"],
			],
		);
		assert.equal(
			store.binding(item.id, adapter.target)?.snapshot.providerStatus,
			"Done",
		);
	});
}

test("local paths still require review specific to the Project owner type", async (t) => {
	const { item, store, root, read } = await fixture(t, "issue");
	useClaim(t, "intake");
	store.save(item.id, undefined, { body: "See /Users/private-person/report" });
	const digests = new Set<string>();
	for (const githubProject of [policy.githubProject, personalProject]) {
		const adapter = githubAdapter(root, "acme/tools", {
			...policy,
			githubProject,
		});
		await assert.rejects(
			synchronize(store, item.id, adapter, actor),
			(error: Error) => {
				const digest = /review digest ([a-f0-9]{64})/.exec(error.message)?.[1];
				assert.ok(digest);
				digests.add(digest);
				return true;
			},
		);
	}
	assert.equal(digests.size, 2);
	assert.deepEqual((await read()).writes, []);
});

test("cached claim content cannot authorize a write after the live ref disappears", async (t) => {
	const { adapter, item, store, read, save } = await fixture(t, "issue");
	useClaim(t, "intake");
	await save({ ...(await read()), claims: ["intake"], releaseAfterAdd: true });
	await assert.rejects(
		synchronize(store, item.id, adapter, actor),
		/active resource claim/,
	);
	assert.deepEqual(
		(await read()).writes.map((w) => w.endpoint),
		["create", "add"],
	);
});

test("initial Project placement stops when another run claims the new item", async (t) => {
	const { adapter, item, store, read, save } = await fixture(t, "issue");
	useClaim(t, "intake");
	await save({ ...(await read()), claimAfterAdd: true, claims: ["intake"] });
	await assert.rejects(
		synchronize(store, item.id, adapter, actor),
		/already claimed/,
	);
	assert.deepEqual(
		(await read()).writes.map((w) => w.endpoint),
		["create", "add"],
	);
});

test("GitHub update preserves a provider edit made during the initial claim check", async (t) => {
	const { adapter, item, read, save } = await fixture(t, "issue");
	useClaim(t, "issue-27");
	const current = await adapter.read(item, "7");
	await save({
		...(await read()),
		claims: ["issue-27"],
		titleOnClaim: "Edited in GitHub",
	});

	await assert.rejects(
		adapter.update(item, "7", current, { ...current, title: "Edited locally" }),
		/GitHub item changed during sync/,
	);
	const observed = await read();
	assert.equal(observed.record.title, "Edited in GitHub");
	assert.deepEqual(observed.writes, []);
});

test("existing Project placement stops when another run claims the item", async (t) => {
	const { adapter, item, store, read, save } = await fixture(t, "issue");
	store.record(item.id, adapter.target, {
		key: "7",
		pending: false,
		revision: item.revision,
		snapshot: await adapter.read(item, "7"),
	});
	await save({ ...(await read()), claimAfterAdd: true });

	await assert.rejects(
		synchronize(store, item.id, adapter, actor),
		/active resource claim/,
	);
	assert.deepEqual(
		(await read()).writes.map((write) => write.endpoint),
		["add"],
	);
});

test("accepting remote Project Status preserves the native issue state", async (t) => {
	const { adapter, item, store, read, save } = await fixture(t, "issue");
	const state = await read();
	const status = {
		__typename: "ProjectV2ItemFieldSingleSelectValue",
		field: { id: "STATUS" },
		name: "Ready",
		optionId: "R",
	};
	state.member = {
		id: "ITEM",
		isArchived: false,
		project: { id: "PROJ" },
		value: status,
	};
	await save(state);
	store.record(item.id, adapter.target, {
		key: "7",
		pending: false,
		revision: item.revision,
		snapshot: await adapter.read(item, "7"),
	});
	state.member.value = { ...status, name: "Done", optionId: "D" };
	await save(state);

	await assert.rejects(
		synchronize(store, item.id, adapter, actor),
		/Remote tracking fields changed/,
	);
	const review = store.binding(item.id, adapter.target)?.review;
	assert.ok(review);
	assert.deepEqual(review.fields, ["providerStatus"]);
	const { token } = review;
	await assert.rejects(
		synchronize(store, item.id, adapter, actor, {
			resolution: { choice: "remote", token },
		}),
		/GitHub issue state and Project Status disagree/,
	);
	assert.equal(store.get(item.id).state, "open");
	assert.equal((await read()).record.state, "open");
	assert.deepEqual((await read()).writes, []);
});

test("first placement preserves a different Status assigned when GitHub adds the card", async (t) => {
	const { adapter, item, store, read, save } = await fixture(t, "issue");
	useClaim(t, "intake");
	await save({ ...(await read()), claims: ["intake"], statusOnAdd: true });
	await assert.rejects(
		synchronize(store, item.id, adapter, actor),
		/different initial Project Status/,
	);
	assert.deepEqual(
		(await read()).writes.map((w) => w.endpoint),
		["create", "add"],
	);
});

for (const [scenario, pending, occupied] of [
	["retry finishes an absent placement", true, false],
	["retry holds an independently set status", true, true],
	["first publication holds an independently set status", false, true],
] as const) {
	test(scenario, async (t) => {
		const { adapter, item, store, read, save } = await fixture(t, "issue");
		useClaim(t, pending ? "issue-27" : "intake");
		const state = await read();
		state.claims = pending ? ["intake", "issue-27"] : ["intake"];
		if (occupied)
			state.member = {
				id: "ITEM",
				isArchived: false,
				project: { id: "PROJ" },
				value: {
					__typename: "ProjectV2ItemFieldSingleSelectValue",
					field: { id: "STATUS" },
					name: "Done",
					optionId: "D",
				},
			};
		await save(state);
		if (pending)
			store.record(item.id, adapter.target, {
				key: "7",
				pending: true,
				snapshot: {
					...(await adapter.read(item, "7")),
					providerStatus: "Ready",
				},
			});
		if (occupied) {
			await assert.rejects(
				synchronize(store, item.id, adapter, actor),
				/Remote tracking fields changed/,
			);
			assert.deepEqual(store.binding(item.id, adapter.target)?.review?.fields, [
				"providerStatus",
			]);
			assert.deepEqual(
				(await read()).writes.map((write) => write.endpoint),
				pending ? [] : ["create"],
			);
		} else {
			await synchronize(store, item.id, adapter, actor);
			await synchronize(store, item.id, adapter, actor);
			assert.deepEqual(
				(await read()).writes.map((w) => w.endpoint),
				["add", "status"],
			);
		}
	});
}

test("Project mapping verifies the exact option, content and membership before writing and checks readback", async (t) => {
	const { adapter, item, read, save } = await fixture(t, "issue");
	const state = await read();
	state.member = {
		id: "ITEM",
		isArchived: true,
		project: { id: "PROJ" },
		value: null,
	};
	await save(state);
	await assert.rejects(adapter.read(item, "7"), /archived/);
	state.member.isArchived = false;
	state.repo = "other/tools";
	await save(state);
	await assert.rejects(
		adapter.read(item, "7"),
		/selected issue or pull request/,
	);
	state.repo = "acme/tools";
	state.project.field.options.push({ id: "R2", name: "Ready" });
	await save(state);
	await assert.rejects(adapter.read(item, "7"), /one Status option/);
	state.project.field.options.pop();
	state.loseUpdate = true;
	await save(state);
	const current = await adapter.read(item, "7");
	await assert.rejects(
		adapter.update(item, "7", current, { ...current, providerStatus: "Ready" }),
		/did not confirm the mapped Project Status/,
	);
	assert.deepEqual(
		(await read()).writes.map((write) => write.endpoint),
		["status"],
	);
});

test("an unlinked repository cannot add a new Project item and an existing verified item still syncs", async (t) => {
	const { adapter, item, read, save } = await fixture(t, "issue");
	const current = await adapter.read(item, "7");
	const desired = { ...current, providerStatus: "Ready" };
	const state = await read();
	state.linkedRepos = ["acme/tools-other"];
	await save(state);
	await assert.rejects(
		adapter.update(item, "7", current, desired),
		/Link this repository/,
	);
	assert.deepEqual((await read()).writes, []);
	state.repeatCursor = true;
	await save(state);
	await assert.rejects(
		adapter.update(item, "7", current, desired),
		/incomplete linked repositories/,
	);
	assert.deepEqual((await read()).writes, []);
	state.member = {
		id: "ITEM",
		isArchived: false,
		project: { id: "PROJ" },
		value: null,
	};
	await save(state);
	await adapter.update(item, "7", current, desired);
	assert.deepEqual(
		(await read()).writes.map((write) => write.endpoint),
		["status"],
	);
});

test("repository-only sync keeps PR lifecycle and rejects creating a previously closed PR", async (t) => {
	const { item, read, root } = await fixture(t, "pull_request");
	const adapter = githubAdapter(root, "acme/tools", { mode: "manual" });
	const current = await adapter.read(item, "7");
	assert.equal(current.providerStatus, undefined);
	await adapter.update(item, "7", current, {
		...current,
		draft: true,
		merged: true,
		state: "closed",
	});
	await adapter.operator?.(actor);
	await assert.rejects(
		adapter.create({ ...item, state: "closed" }, current, () => assert.fail()),
		/Bind the existing/,
	);
	assert.deepEqual((await read()).writes, []);
});
