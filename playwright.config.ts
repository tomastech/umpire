import { join, resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const evidence = resolve(process.env.UMPIRE_E2E_OUTPUT_DIR ?? "dist/e2e");

export default defineConfig({
	forbidOnly: true,
	outputDir: join(evidence, "results"),
	projects: [
		{ name: "chromium", testIgnore: "**/native-dashboard-appearance.spec.ts" },
		{
			name: "webkit",
			testMatch: [
				"**/native-dashboard-appearance.spec.ts",
				"**/sandbox.spec.ts",
			],
			use: { browserName: "webkit" },
		},
	],
	reporter: [["list"], ["json", { outputFile: join(evidence, "report.json") }]],
	retries: 0,
	snapshotPathTemplate: "{testDir}/snapshots/{arg}{ext}",
	testDir: "./tests/e2e",
	updateSnapshots: "none",
	use: {
		browserName: "chromium",
		colorScheme: "light",
		deviceScaleFactor: 1,
		locale: "en-GB",
		reducedMotion: "reduce",
		screenshot: "only-on-failure",
		timezoneId: "UTC",
		trace: "retain-on-failure",
		viewport: { height: 960, width: 1440 },
	},
	webServer: {
		command: "bun tests/e2e/serve.ts",
		cwd: import.meta.dirname,
		gracefulShutdown: { signal: "SIGTERM", timeout: 5000 },
		wait: { stdout: /(?<umpire_preview_url>http:\/\/127\.0\.0\.1:\d+)/ },
	},
});
