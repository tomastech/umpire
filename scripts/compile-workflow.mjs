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
