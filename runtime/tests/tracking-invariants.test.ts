import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { planningBody, planningSchema } from "@umpire/contracts/tracking-plan";
import { jiraDocument, readJiraDescription } from "../jira-description.ts";
import { draft, TrackingStore } from "../tracking-store.ts";
import { summarizeWorkloadCard } from "../workload-summary.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();
const actor = { name: "Example" };
const session = "agent:fixture.local";
const local = { creator: actor.name, sessions: [session] };
const plan = { dueDate: "2026-12-30", owner: actor.name };

async function fixture(t: TestContext) {
	const home = process.env.UMPIRE_TRACKING_HOME;
	assert.ok(home);
	const store = await TrackingStore.open(await mkdtemp(join(home, "project-")));
	t.after(() => store.close());
	return store;
}

test("planning rejects cycles in finish order and accepts a parent waiting on its child", async (t) => {
	const store = await fixture(t);
	const issue = (title: string, parent?: string) =>
		store.save(
			undefined,
			"issue",
			{ planning: { ...plan, parent }, title },
			local,
		);
	const parent = issue("Parent");
	const child = issue("Child", parent.id);
	const leaf = issue("Leaf", child.id);
	const depend = (task: typeof child, blocker: string) =>
		store.saveIfRevision(
			task.id,
			task.revision,
			{ planning: { ...task.planning, blockedBy: [blocker] } },
			local,
			actor,
		);
	assert.throws(() => depend(child, parent.id), /form a cycle/);
	assert.throws(() => depend(leaf, parent.id), /form a cycle/);
	assert.throws(() => depend(parent, parent.id), /form a cycle/);
	assert.throws(
		() => depend(child, "00000000-0000-4000-8000-000000000000"),
		/Unknown/,
	);
	assert.equal(store.get(child.id).revision, child.revision);
	const waiting = depend(parent, child.id);
	for (const task of [waiting, child, leaf])
		store.implementation(task.id, actor, session, undefined, false);
	const finish = (task: typeof child) =>
		store.implementation(
			task.id,
			actor,
			session,
			undefined,
			false,
			task.revision,
		);
	assert.throws(() => finish(waiting), /open child/);
	for (const task of [leaf, child, waiting])
		assert.equal(finish(task).state, "closed");
});

test("reparenting checks the new parent against existing blockers and descendants", async (t) => {
	const store = await fixture(t);
	const a = store.save(undefined, "issue", { title: "A" });
	const b = store.save(undefined, "issue", {
		planning: { blockedBy: [a.id] },
		title: "B",
	});
	const c = store.save(undefined, "issue", {
		planning: { parent: b.id },
		title: "C",
	});
	const reparent = (id: string, parent: string) =>
		store.save(id, "issue", { planning: { parent } });
	assert.throws(() => reparent(b.id, b.id), /cycle/);
	assert.throws(() => reparent(b.id, c.id), /cycle/);
	assert.throws(
		() =>
			store.save(b.id, "issue", {
				planning: { ...b.planning, parent: a.id },
			}),
		/cycle/,
	);
	assert.equal(reparent(b.id, a.id).planning?.parent, a.id);
	assert.throws(() => reparent(a.id, c.id), /cycle/);
	assert.deepEqual(
		store.save(b.id, "issue", {
			planning: { blockedBy: [a.id] },
		}).planning,
		b.planning,
	);
	assert.throws(
		() =>
			store.save(undefined, "issue", {
				planning: { blockedBy: [b.id], parent: b.id },
				title: "Impossible",
			}),
		/cycle/,
	);
});

test("identical planning edits keep the same revision, binding and history", async (t) => {
	const store = await fixture(t);
	const item = store.save(
		undefined,
		"issue",
		{ planning: plan, title: "Plan" },
		local,
	);
	store.record(item.id, "github:fixture/fixture", {
		key: "1",
		pending: false,
		revision: 1,
		snapshot: {
			body: planningBody("", plan, (id) => id),
			milestone: null,
			state: "open",
			title: "Plan",
		},
	});
	for (let i = 0; i < 3; i++)
		assert.deepEqual(
			store.saveIfRevision(
				item.id,
				1,
				{ planning: { dueDate: plan.dueDate } },
				local,
				actor,
			),
			item,
		);
	assert.equal(store.details(item.id).bindings[0].status, "synced");
	assert.equal(store.history(item.id).length, 1);
	assert.equal(
		store.saveIfRevision(
			item.id,
			1,
			{ planning: { dueDate: null } },
			local,
			actor,
		).revision,
		2,
	);
	assert.throws(
		() => store.saveIfRevision(item.id, 1, { title: "Stale" }, local, actor),
		/changed/,
	);
});

test("merged PRs stay closed and cannot return to draft", async (t) => {
	const store = await fixture(t);
	const pullRequest = {
		base: "main",
		draft: false,
		head: "feature",
		merged: true,
	};
	const item = store.save(undefined, "pull_request", {
		pullRequest,
		state: "closed",
		title: "Merged",
	});
	assert.throws(
		() =>
			store.save(item.id, "pull_request", {
				pullRequest: { ...pullRequest, draft: true },
			}),
		/draft/,
	);
	assert.throws(
		() => store.save(item.id, "pull_request", { state: "open" }),
		/closed/,
	);
	assert.deepEqual(store.get(item.id), item);
});

test("workload puts unstaged ready PRs in review and respects explicit stages", async (t) => {
	const store = await fixture(t);
	const pullRequest = { base: "main", head: "feature" };
	store.save(undefined, "pull_request", {
		planning: plan,
		pullRequest,
		title: "Ready",
	});
	store.save(undefined, "pull_request", {
		planning: plan,
		pullRequest: { ...pullRequest, draft: true },
		title: "Draft",
	});
	store.save(undefined, "pull_request", {
		planning: { ...plan, stage: "blocked" },
		pullRequest,
		title: "Waiting",
	});
	const card = summarizeWorkloadCard(
		store.summaryEntries(),
		"Fixture",
		new Date(2026, 11, 30, 12),
	);
	assert.deepEqual(
		card.today.open.items.map((row) => row.status),
		["in-review", "backlog", "blocked"],
	);
});

test("label descriptions preserve comma-bearing labels and ordinary provider text", () => {
	const render = (labels: string[]) =>
		planningBody("", planningSchema.parse({ labels }), (id) => id);
	const single = render(["red, blue"]);
	const pair = render(["red", "blue"]);
	assert.notEqual(single, pair);
	assert.ok(pair.endsWith("- Labels: red, blue"));
	assert.notEqual(
		render(["red, blue", "green"]),
		render(["red", "blue, green"]),
	);
	const snapshot = {
		body: single,
		milestone: null,
		state: "open" as const,
		title: "Plan",
	};
	assert.equal(
		readJiraDescription(jiraDocument(single, "plan"), "plan", snapshot).body,
		single,
	);
});

test("body normalization is stable through CLI parsing, save and readback", async (t) => {
	const store = await fixture(t);
	const body = draft.shape.body.parse("a\r\r\r\nb\rc\r\nd");
	assert.equal(body, "a\n\n\nb\nc\nd");
	const item = store.save(undefined, "issue", { body, title: "Line" });
	assert.deepEqual(store.get(item.id), item);
	assert.deepEqual(store.save(item.id, "issue", { body }), item);
});
