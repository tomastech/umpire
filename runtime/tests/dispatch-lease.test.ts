import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { Runtime } from "../service.ts";
import { repositoryFixture } from "./fixtures.ts";

for (const [delay, outcome] of [
	[60000, "failed"],
	[30000, "failed"],
	[29999, "succeeded"],
	[0, "uncertain"],
] as const) {
	test(`project dispatch after a ${delay} ms journal delay records ${outcome}`, async () => {
		const { root, run, directory } = await repositoryFixture();
		const runtime = new Runtime(root, true);
		const now = Date.now;
		try {
			await runtime.initialize(join(root, "state"));
			const { generation } = await runtime.open(run, directory, "origin", null);
			const start = now();
			const past = new Date(start - 1000).toISOString();
			const source = "https://github.com/example/project/pull/1";
			run.requiredClaims.push("issue-456");
			run.claims = run.requiredClaims.map((resource, i) => ({
				expiresAt: new Date(start + (i ? 60000 : 180000)).toISOString(),
				resource,
				runId: run.id,
				state: "active",
				token: randomBytes(20).toString("hex"),
			}));
			run.phase = "reconciling";
			run.evidence.push({
				actor: "agent",
				conditions: "Local fixture",
				criterionId: "AC-1",
				id: "pass",
				observedAt: past,
				result: "pass",
				revision: run.revision,
				schemaVersion: 1,
				source,
			});
			run.mainDelivery = {
				acceptedRevision: run.revision,
				fetchedMain: run.revision.head,
				mergeCommit: run.revision.head,
				parentURL: source,
				proofSource: source,
			};
			const state = await runtime.store.write(run, generation);
			const id = randomUUID();
			const prepared = await runtime.prepare(run.id, state.generation, id, {
				contentURL: "https://github.com/example/project/issues/1",
				fieldId: "field",
				fieldName: "Status",
				fromOptionId: "open",
				itemId: "item",
				kind: "project-update",
				optionName: "Done",
				projectId: "project",
				toOptionId: "done",
			});
			let sends = 0;
			const remote = runtime as unknown as {
				process: Runtime["process"];
				helper: Runtime["helper"];
			};
			const process = remote.process.bind(runtime);
			remote.process = async (exe, args, ...rest) => {
				if (exe === "git") return process(exe, args, ...rest);
				assert.equal(exe, "gh");
				if (args[0] === "api") return JSON.stringify({ id: 123 });
				assert.deepEqual(args.slice(0, 2), ["project", "item-edit"]);
				sends++;
				if (outcome === "uncertain") throw new Error("Lost response");
				return "";
			};
			remote.helper = async (name) => {
				if (name === "gh_snapshot.mjs")
					return { optionId: sends ? "done" : "open" };
				assert.equal(name, "claim.mjs");
				return Object.fromEntries(
					run.claims.map(({ resource, expiresAt, runId, state, token }) => [
						resource,
						{
							expires_at: expiresAt,
							project: run.projectURL,
							resource,
							run: runId,
							scope: [],
							state,
							token,
							updated_at: past,
							version: 1,
						},
					]),
				);
			};
			const operation = runtime.store.operation.bind(runtime.store);
			runtime.store.operation = async (...args) => {
				const doc = await operation(...args);
				if (args[3] === "running") Date.now = () => start + delay;
				return doc;
			};
			const dispatched = runtime.execute(run.id, prepared.generation, id);
			if (outcome === "succeeded") await dispatched;
			else
				await assert.rejects(
					dispatched,
					outcome === "failed" ? /Renew ownership/ : /Lost response/,
				);
			const doc = await runtime.store.read(run.id);
			assert.equal(doc.operations[0].status, outcome);
			assert.equal(doc.operations[0].attempts, 1);
			await assert.rejects(
				runtime.execute(run.id, doc.generation, id),
				/not prepared/,
			);
			assert.equal(sends, outcome === "failed" ? 0 : 1);
		} finally {
			Date.now = now;
			await runtime.close();
			await rm(root, { force: true, recursive: true });
		}
	});
}
