export function hasModelStep(manifest) {
	return Object.entries(manifest.steps).some(
		([path, steps]) =>
			/(?:^|\/)node_modules\/@ai-sdk\/workflow\/dist\/index\.js$/.test(path) &&
			steps.doGenerateStep,
	);
}
