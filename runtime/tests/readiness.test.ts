import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { MockLanguageModelV4 } from "ai/test";
import { observeReadiness, Readiness } from "../readiness.ts";
import { localReadinessAgent } from "../readiness-agent.ts";
import { checkoutSource } from "../readiness-source.ts";
import { repositoryFixture } from "./fixtures.ts";

test("native host specialists can finish out of order and replay across owner restart without executing", async () => {
	const fixture = await repositoryFixture();
	const id = randomUUID();
	const dir = join(fixture.root, "views");
	const capture = () => checkoutSource(id, fixture.directory, null);
	const signal = new AbortController().signal;
	const first = new Readiness(dir);
	try {
		const initial = await first.run(id, capture, "host", signal);
		assert.equal(initial.report.state, "awaiting-host");
		assert(
			initial.report.source.facts.some((fact) =>
				fact.text.includes("fixture/child"),
			),
		);
		const fingerprint = initial.report.source.fingerprint;
		await first.run(id, capture, "host", signal, undefined, {
			citations: ["gate-0"],
			fingerprint,
			role: "evidence-checker",
		});
		assert.equal((await observeReadiness(initial.path)).ownerConnected, true);
		await first.close();
		assert.equal((await observeReadiness(initial.path)).ownerConnected, false);
		const second = new Readiness(dir);
		try {
			const joined = await second.run(id, capture, "host", signal, undefined, {
				citations: ["source-1"],
				fingerprint,
				role: "scout",
			});
			assert.equal(joined.report.state, "complete");
			assert.equal(joined.report.findings.length, 2);
			assert.equal(joined.report.source.ready, false);
			const persisted = await readFile(initial.path, "utf8");
			assert(!persisted.includes(fixture.directory));
			await second.close();
			const offline = await observeReadiness(initial.path);
			assert.deepEqual(offline.findings, joined.report.findings);
			assert.equal(offline.historical, true);
			const alias = join(dir, "alias.umpire-run");
			await symlink(initial.path, alias);
			await assert.rejects(observeReadiness(alias));
		} finally {
			await second.close();
		}
	} finally {
		await first.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("a cancellation while rechecking the source wins over a late successful read", async () => {
	const fixture = await repositoryFixture();
	const id = randomUUID();
	const owner = new Readiness(join(fixture.root, "views"));
	const snapshot = await checkoutSource(id, fixture.directory, null);
	let reads = 0;
	try {
		const work = await owner.run(
			id,
			async () => {
				if (++reads === 2) await owner.cancel(id);
				return snapshot;
			},
			"rules",
			new AbortController().signal,
		);
		assert.equal(work.report.state, "cancelled");
		assert.equal((await observeReadiness(work.path)).ownerConnected, false);
	} finally {
		await owner.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("changed source and cancellation are terminal, a missing model pauses, and late results cannot complete", async () => {
	const fixture = await repositoryFixture();
	const owner = new Readiness(join(fixture.root, "views"));
	const signal = new AbortController().signal;
	const id = randomUUID();
	const capture = () => checkoutSource(id, fixture.directory, null);
	try {
		const pending = await owner.run(id, capture, "local-model", signal);
		assert.equal(pending.report.state, "paused");
		await writeFile(join(fixture.directory, "extra.md"), "source changed");
		assert.equal(
			(await owner.run(id, capture, "local-model", signal)).report.state,
			"stale",
		);
		let enteredResolve!: () => void;
		let settleResolve!: () => void;
		const entered = new Promise<void>((resolve) => {
			enteredResolve = resolve;
		});
		const settle = new Promise<void>((resolve) => {
			settleResolve = resolve;
		});
		const other = randomUUID();
		const late = owner.run(
			other,
			() => checkoutSource(other, fixture.directory, null),
			"local-model",
			signal,
			async () => {
				enteredResolve();
				await settle;
				return { citations: ["source-1"] };
			},
		);
		await entered;
		await owner.cancel(other);
		settleResolve();
		assert.equal((await late).report.state, "cancelled");
		assert.equal(
			(await observeReadiness(owner.path(other))).findings.length,
			0,
		);
	} finally {
		await owner.close();
		await rm(fixture.root, { force: true, recursive: true });
	}
});

test("AI SDK specialist calls use only their own facts and complete checkpoints replay offline", async () => {
	const directory = await mkdtemp(join(tmpdir(), "umpire-sdk-citations-"));
	const owner = new Readiness(directory);
	const id = randomUUID();
	let calls = 0;
	const source = {
		blockers: ["HITL approval pending"],
		facts: [
			{ id: "source-1", role: "scout" as const, text: "A" },
			{ id: "gate-0", role: "evidence-checker" as const, text: "B" },
		],
		fingerprint: "b".repeat(64),
		origin: "delivery" as const,
		projectURL: null,
		ready: false,
		repository: "example/project",
		revision: "a".repeat(40),
		runId: id,
	};
	const model = new MockLanguageModelV4({
		doGenerate: async (options) => {
			calls++;
			const input = JSON.stringify(options.prompt);
			const scout = input.includes("source-1");
			assert.equal(input.includes("gate-0"), !scout);
			return {
				content: [
					{
						text: JSON.stringify({
							citations: [scout ? "source-1" : "gate-0"],
						}),
						type: "text",
					},
				],
				finishReason: { raw: "stop", unified: "stop" },
				usage: {
					inputTokens: { cacheRead: 0, cacheWrite: 0, noCache: 1, total: 1 },
					outputTokens: { reasoning: 0, text: 1, total: 1 },
				},
				warnings: [],
			};
		},
	});
	try {
		const result = await owner.run(
			id,
			async () => source,
			"local-model",
			new AbortController().signal,
			localReadinessAgent(() => model),
		);
		assert.equal(result.report.state, "complete");
		assert.equal(calls, 2);
		await owner.close();
		const saved = await observeReadiness(result.path);
		assert.equal(saved.findings.length, 2);
		assert.equal(calls, 2);
	} finally {
		await owner.close();
		await rm(directory, { force: true, recursive: true });
	}
});
