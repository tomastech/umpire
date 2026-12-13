import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createWorld } from "@workflow/world-local";
import { getHookByToken, getRun, resumeHook, start } from "workflow/api";
import { setWorld } from "workflow/runtime";
import { hasModelStep } from "./model-step.mjs";
import manifest from "./qualification/.well-known/workflow/v1/manifest.json" with {
	type: "json",
};

const [action, directory, id, token] = process.argv.slice(2);
assert(isAbsolute(directory));
const world = createWorld({ dataDir: directory });
setWorld(world);
const { POST } = await import(
	"./qualification/.well-known/workflow/v1/flow.mjs"
);
world.registerHandler("__wkf_workflow_", POST);
await world.start();
try {
	if (action === "start") {
		assert(hasModelStep(manifest));
		const workflowId =
			manifest.workflows["readiness.ts"].qualifyReadiness.workflowId;
		const key = randomUUID();
		const run = await start({ workflowId }, [key, "fictional-r1"], { world });
		const stop = Date.now() + 25000;
		while (!(await getHookByToken(key).catch(() => null))) {
			const status = await run.status;
			if (status === "failed") await run.returnValue;
			assert(Date.now() < stop, "workflow did not reach the HITL checkpoint");
			await delay(100);
		}
		console.log(JSON.stringify({ id: run.runId, token: key }));
	} else {
		const run = getRun(id);
		if (action === "cancel") {
			await run.cancel();
			assert.equal(await run.status, "cancelled");
		} else if (action === "replay") {
			assert.equal(await run.status, "completed");
			console.log(JSON.stringify(await run.returnValue));
		} else {
			assert(["approve", "stale"].includes(action));
			assert.equal((await getHookByToken(token)).runId, id);
			await resumeHook(token, {
				approved: true,
				revision: action === "approve" ? "fictional-r1" : "fictional-r2",
			});
			const result = await run.returnValue;
			assert.equal(result.citation, "source-1");
			assert.equal(result.approved, action === "approve");
			console.log(JSON.stringify(result));
		}
	}
} finally {
	await world.close();
}
