import { createHash } from "node:crypto";
import { lstat, mkdir } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { configuredModel } from "@umpire/runtime/assistance-contract";
import {
	factSchema,
	roleSchema,
	selectionSchema,
	specialistInputLimit,
} from "@umpire/runtime/readiness-view";
import { createWorld } from "@workflow/world-local";
import { getRun, start } from "workflow/api";
import { setWorld } from "workflow/runtime";
import { z } from "zod";
import { suggest } from "./assist.ts";
import { localModel } from "./local-model.ts";
import manifest from "./production/.well-known/workflow/v1/manifest.json" with {
	type: "json",
};
import { bindModel } from "./production/model.ts";

async function run() {
	const directory = process.argv[2];
	if (!directory || (!isAbsolute(directory) && directory !== "--assist"))
		throw new Error("Private state directory required.");
	let bytes = 0;
	const parts = [];
	for await (const chunk of process.stdin) {
		bytes += chunk.length;
		if (bytes > specialistInputLimit) throw new Error("Input exceeds limit.");
		parts.push(chunk);
	}
	const input = JSON.parse(Buffer.concat(parts).toString("utf8"));
	if (directory === "--assist") {
		process.stdout.write(JSON.stringify(await suggest(input)));
		return;
	}
	const { role, facts, id, fingerprint } = z
		.strictObject({
			facts: z.array(factSchema).min(1).max(40),
			fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
			id: z.uuid(),
			role: roleSchema,
		})
		.parse(input);
	if (!facts.every((fact) => fact.role === role))
		throw new Error("Invalid specialist scope.");
	const config = configuredModel();
	if (config.status !== "configured")
		throw new Error("Local model configuration required");
	const { origin, model } = config;
	const identity = createHash("sha256")
		.update(JSON.stringify([id, fingerprint, role, model, origin, facts]))
		.digest("hex");
	const signal = AbortSignal.timeout(22000);
	bindModel((binding) => {
		if (binding !== identity)
			throw new Error("Local provider binding changed.");
		return localModel(
			{ key: process.env.UMPIRE_READINESS_MODEL_KEY, model, origin },
			signal,
			32000,
		);
	});
	await mkdir(directory, { mode: 0o700, recursive: true });
	const info = await lstat(directory);
	if (
		!info.isDirectory() ||
		info.mode & 0o077 ||
		info.uid !== process.getuid?.()
	)
		throw new Error("Private state directory required.");
	process.umask(0o077);
	const world = createWorld({ dataDir: directory });
	setWorld(world);
	const { POST } = await import(
		"./production/.well-known/workflow/v1/flow.mjs"
	);
	world.registerHandler("__wkf_workflow_", POST);
	try {
		await world.start();
		const workflowId =
			manifest.workflows["specialist.ts"].consultSpecialist.workflowId;
		async function admit(token) {
			try {
				const job = await start({ workflowId }, [identity, role, facts], {
					experimental_hook: { experimental_minRetention: "30 days", token },
					world,
				});
				return { job, recovered: false };
			} catch (error) {
				if (
					error?.name !== "HookConflictError" ||
					typeof error.conflictingRunId !== "string"
				)
					throw error;
				return { job: getRun(error.conflictingRunId), recovered: true };
			}
		}
		let { job, recovered } = await admit(identity);
		// Only an explicit subsequent invocation may retry a proved terminal model failure.
		if (recovered && (await job.status) === "failed")
			({ job } = await admit(`${identity}-retry`));
		const result = selectionSchema.parse(await job.returnValue);
		if (
			new Set(result.citations).size !== result.citations.length ||
			result.citations.some((id) => !facts.some((fact) => fact.id === id))
		)
			throw new Error("Invalid returned citations.");
		process.stdout.write(JSON.stringify(result));
	} finally {
		await world.close();
	}
}
run().catch(() => {
	process.stderr.write(
		"Readiness workflow could not complete. Verify the selected Local model and resume.\n",
	);
	process.exitCode = 1;
});
