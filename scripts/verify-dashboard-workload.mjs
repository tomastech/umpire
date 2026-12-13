import { spawnSync } from "node:child_process";

const check = spawnSync(
	"bun",
	[
		"test",
		"./runtime/tests/dashboard.test.ts",
		"--test-name-pattern",
		"packaged dashboard renders one selected local project",
	],
	{ encoding: "utf8", timeout: 30000 },
);
console.log(
	JSON.stringify({
		actual:
			check.status === 0 && /\b1 pass\b/.test(check.stderr)
				? "paged workload and scoped detail verified"
				: "workload check failed",
	}),
);
