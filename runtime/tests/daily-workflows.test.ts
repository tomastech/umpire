import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import {
	type AgentResult,
	type Assignment,
	dispatch,
} from "@umpire/contracts/contracts";
import { Runtime } from "../service.ts";
import { fingerprint, runScopeURL } from "../store.ts";
import { planWork } from "../work-plan.ts";
import { repositoryFixture } from "./fixtures.ts";

test("work planning routes browser criteria through Verify, including web consumers of shared code", () => {
	const criterion = {
		criterionId: "AC-1",
		risks: [],
		unknownOwner: false,
		work: "bug-fix" as const,
	};
	const expected = {
		runner: "playwright",
		skill: "umpire:verify",
		surface: "web",
	};
	for (const entry of [
		"runtime/ui/dashboard.html",
		"apps/blog/page.svelte",
		"views/index.html.erb",
		"packages/shared/Invoice.web.tsx",
	]) {
		assert.deepEqual(
			planWork({ ...criterion, entryPoints: [entry] }).e2e,
			expected,
		);
	}
	const explicit = planWork({
		...criterion,
		entryPoints: ["views.py"],
		surface: "web",
	});
	assert.deepEqual(explicit.e2e, expected);
	assert.match(explicit.verification, /original revision/);
	assert.equal(
		planWork({ ...criterion, entryPoints: ["mobile/App.tsx"] }).e2e,
		undefined,
	);
	assert.equal(
		planWork({
			...criterion,
			entryPoints: ["docs/export.html"],
			surface: "other",
		}).e2e,
		undefined,
	);
});

test("daily plans select the lead, a regression check, or independent specialists by observed need", () => {
	const input = {
		criterionId: "AC-1",
		risks: [],
		unknownOwner: false,
		work: "maintenance" as const,
	};
	const copy = planWork(input);
	assert.deepEqual(copy.investigations, []);
	assert.equal(copy.review.role, "lead");
	const optional = planWork({
		...input,
		advisoryQuestion: "When did the old serializer retire?",
	});
	assert.equal(optional.investigations[0].decision.required, false);
	const regression = planWork({ ...input, work: "bug-fix" }).verification;
	assert.match(regression, /original revision/);
	assert.match(
		regression,
		/source inspection or safe local fixture assertions/,
	);
	const upgrade = planWork({
		...input,
		externalQuestion: "Can v2 read v1 records?",
		projectReviewQuestion: "Which stored record fails to load?",
		unknownOwner: true,
	});
	assert.deepEqual(
		upgrade.investigations.map((i) => i.role),
		["scout", "researcher"],
	);
	assert.equal(upgrade.review.question, "Which stored record fails to load?");
	assert.equal(upgrade.review.role, "evidence-checker");
	assert.equal(
		planWork({ ...input, risks: ["access"], work: "feature" }).review.role,
		"evidence-checker",
	);
});

test("feature delivery waits for required decisions and independent review at the consuming phase", async () => {
	const { root, run, directory, git } = await repositoryFixture();
	const runtime = new Runtime(root);
	try {
		run.capabilities.namedAgents = true;
		run.capabilities.subagents = true;
		run.criteria[0].independentReview = { producer: "engineer-1" };
		run.revision.criteriaHash = fingerprint(run.criteria);
		const now = Date.now();
		const expiry = new Date(now + 600000).toISOString();
		const { head: token } = run.revision;
		run.claims.push({
			expiresAt: expiry,
			resource: "issue-123",
			runId: run.id,
			state: "active",
			token,
		});
		const claim = {
			expires_at: expiry,
			project: "example/1",
			resource: "issue-123",
			run: run.id,
			scope: [],
			state: "active",
			token,
			updated_at: new Date(now).toISOString(),
			version: 1,
		};
		await writeFile(
			join(root, "claim.py"),
			`import json\nprint(json.dumps(${JSON.stringify(claim)}))`,
		);
		run.evidence.push({
			actor: "agent",
			conditions: "Access fixture",
			criterionId: "AC-1",
			id: "route-tested",
			observedAt: new Date(now).toISOString(),
			result: "pass",
			revision: run.revision,
			schemaVersion: 1,
			source: runScopeURL(run),
		});
		await runtime.initialize(join(root, "journal"));
		let { generation } = await runtime.open(run, directory, "origin", null);
		const task = (
			id: string,
			before: NonNullable<Assignment["decision"]>["before"],
			required = true,
		): Assignment => ({
			access: "read",
			deadline: expiry,
			decision: {
				before,
				criterionId: "AC-1",
				id,
				interaction: "one-shot",
				required,
			},
			id: randomUUID(),
			output: "Cite the caller",
			question: id,
			resources: [],
			revision: run.revision,
			role: "scout",
			runId: run.id,
			schemaVersion: 1,
			stopConditions: ["Source changed"],
		});
		async function assign(a: Assignment) {
			const result = await runtime.assign(run.id, generation, a);
			generation = result.generation;
			return result.plan;
		}
		async function record(a: Assignment, fields: Partial<AgentResult> = {}) {
			const result = await runtime.recordResult(run.id, generation, {
				assignmentId: a.id,
				checks: [{ name: "Direct route", result: "pass" }],
				gaps: [],
				revision: run.revision,
				runId: run.id,
				schemaVersion: 1,
				sources: [runScopeURL(run)],
				status: "completed",
				summary: "Checked the fixture",
				...fields,
			});
			generation = result.generation;
		}
		const advance = async (phase: typeof run.phase) => {
			generation = (await runtime.setPhase(run.id, generation, phase))
				.generation;
		};
		const owner = task("route-owner", "implementing");
		const delayed = task("historical-notes", "integrating", false);
		const consumer = task("consumer", "handoff");
		assert.ok(consumer.decision);
		consumer.decision.dependsOn = [{ criterionId: "AC-1", id: "route-owner" }];
		assert.equal((await assign(owner)).mode, "bounded-subagent");
		await assign(delayed);
		await assert.rejects(assign(consumer), /prerequisite/);
		await assert.rejects(advance("implementing"), /route-owner/);
		await record(owner, { status: "blocked" });
		await assert.rejects(advance("implementing"), /blocked/);
		const retried = { ...owner, id: randomUUID() };
		await assign(retried);
		await record(retried);
		await assign(consumer);
		await advance("implementing");
		await advance("verifying");
		await assert.rejects(advance("integrating"), /independent review/);
		const review = task("review", "integrating");
		review.role = "evidence-checker";
		assert.ok(review.decision);
		Object.assign(review.decision, { interaction: "follow-up", review: true });
		assert.throws(() =>
			dispatch(
				{
					...run,
					capabilities: {
						...run.capabilities,
						namedAgents: false,
						subagents: false,
					},
				},
				review,
			),
		);
		assert.equal((await assign(review)).mode, "named");
		await assert.rejects(record(review), /verdict/);
		await assert.rejects(
			record(review, { review: { reviewer: "engineer-1", verdict: "pass" } }),
			/distinct reviewer/,
		);
		await record(review, {
			review: { reviewer: "checker-1", verdict: "changes-requested" },
		});
		await assert.rejects(advance("integrating"), /changes-requested/);
		const revisit = { ...review, id: randomUUID() };
		await assign(revisit);
		await assert.rejects(
			record(revisit, {
				gaps: ["missing trace"],
				review: { reviewer: "checker-1", verdict: "pass" },
			}),
		);
		await record(revisit, {
			review: { reviewer: "checker-1", verdict: "pass" },
		});
		assert.equal((await runtime.inspect(run.id)).gate.ready, true);
		await advance("integrating");
		await assert.rejects(advance("handoff"), /consumer/);
		await record(consumer);
		await advance("handoff");
		await record(delayed, { status: "cancelled" });
		await git("commit", "--allow-empty", "-m", "New review revision");
		const doc = await runtime.store.read(run.id);
		doc.run.revision.head = await git("rev-parse", "HEAD");
		await runtime.open(doc.run, directory, "origin", generation);
		const stale = await runtime.inspect(run.id);
		assert.equal(stale.gate.ready, false);
		assert(
			stale.gate.blockers.some((message) =>
				message.includes("independent review pass required"),
			),
		);
	} finally {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
	}
});
