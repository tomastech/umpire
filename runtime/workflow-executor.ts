import { stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { modelEnvironment } from "./assistance-contract.ts";
import { runProcess } from "./process.ts";
import type { Cite } from "./readiness.ts";
import { selectionSchema } from "./readiness-view.ts";

export function durableSpecialist(
	directory: string,
	id: string,
): Cite | undefined {
	// Explicit process-owner configuration. No ambient API keys, provider discovery, or hosted fallback.
	if (
		!process.env.UMPIRE_READINESS_MODEL_ORIGIN ||
		!process.env.UMPIRE_READINESS_MODEL
	)
		return;
	const runner = fileURLToPath(
		new URL("../workflow/dist/specialist.mjs", import.meta.url),
	);
	return async (role, facts, signal, fingerprint) => {
		if (!(await stat(runner)).isFile())
			throw new Error("Build and install the WorkflowAgent package.");
		const result = await runProcess(
			"node",
			[runner, join(directory, `workflow-${id}-${role}`)],
			{
				cwd: directory,
				env: modelEnvironment(),
				maxBytes: 28000,
				signal,
				stdin: JSON.stringify({ facts, fingerprint, id, role }),
				timeoutMs: 30000,
			},
		);
		return selectionSchema.parse(JSON.parse(result));
	};
}
