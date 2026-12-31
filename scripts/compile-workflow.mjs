import { readFile, writeFile } from "node:fs/promises";
import { StandaloneBuilder } from "@workflow/builders";

// Keep the VM and steps separate so esbuild can share the SDK with the runner.
class PluginBuilder extends StandaloneBuilder {
	createCombinedBundle(options) {
		return super.createCombinedBundle({
			...options,
			bundleFinalOutput: false,
			externalizeNonSteps: true,
		});
	}
}

const directory = ".well-known/workflow/v1";
await new PluginBuilder({
	buildTarget: "standalone",
	sourcemap: false,
	stepsBundlePath: `${directory}/__step_registrations.mjs`,
	webhookBundlePath: `${directory}/webhook.mjs`,
	workflowsBundlePath: `${directory}/flow.mjs`,
	workingDir: process.cwd(),
}).build();

// Bun's peer suffix changes with unrelated lock entries. These two generated
// module IDs are persisted in existing 1.6.6 runs, including the fetch step.
for (const name of ["flow.mjs", "__step_registrations.mjs", "manifest.json"]) {
	const file = `${directory}/${name}`;
	const source = await readFile(file, "utf8");
	const stable = source
		.replace(
			/\.bun\/workflow@5\.6\.1\+[a-f0-9]{16}\//g,
			".bun/workflow@5.6.1+db47da4d671cbc66/",
		)
		.replace(
			/\.bun\/@ai-sdk\+workflow@2\.0\.105\+[a-f0-9]{16}\//g,
			".bun/@ai-sdk+workflow@2.0.105+1f0b0765080eac1e/",
		);
	if (stable !== source) await writeFile(file, stable);
}
