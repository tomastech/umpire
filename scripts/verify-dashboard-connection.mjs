import { spawnSync } from "node:child_process";

const proxy = "./runtime/tests/dashboard-proxy.test.ts";
const scenario = process.argv[2];
const boundaries = scenario === "proxy-boundaries";
if (scenario !== "delivery" && !boundaries) {
	throw new Error("Unknown dashboard connection scenario");
}

const tests = boundaries
	? [
			proxy,
			"--test-name-pattern",
			"forwards only MCP headers and rejects upstream redirects",
		]
	: [proxy, "./runtime/tests/onboarding.test.ts"];
const result = spawnSync("bun", ["test", "--timeout", "30000", ...tests], {
	encoding: "utf8",
	timeout: 60_000,
});
const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
const passed = result.status === 0 && /\b[1-9]\d* pass\b/.test(output);
const actual = passed
	? boundaries
		? "dashboard proxy boundaries verified"
		: "dashboard setup and HTTPS proxy verified"
	: "dashboard connection fixture failed";
console.log(JSON.stringify({ actual }));
