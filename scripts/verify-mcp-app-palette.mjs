import { spawnSync } from "node:child_process";

const result = spawnSync(
	"bun",
	[
		"test",
		"./runtime/tests/dashboard.test.ts",
		"--test-name-pattern",
		"^packaged MCP apps include the shared Umpire palette, fonts and artwork$",
	],
	{ encoding: "utf8", timeout: 15_000 },
);
const passed = result.status === 0 && /\b1 pass\b/.test(result.stderr);
console.log(
	JSON.stringify({
		actual: passed
			? "shared Umpire palette packaged in dashboard, inspector and workload-summary"
			: "shared palette check failed",
	}),
);
