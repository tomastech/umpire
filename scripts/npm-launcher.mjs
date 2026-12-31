#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { basename, join } from "node:path";

const require = createRequire(import.meta.url);
const windows = process.platform === "win32";
const os = windows ? "windows" : process.platform;
const cpu = process.arch === "arm64" ? "aarch64" : process.arch;
const musl =
	os === "linux" && !process.report.getReport().header.glibcVersionRuntime;
const platform = `@oven/bun-${os}-${cpu}${musl ? "-musl" : ""}${cpu === "x64" ? "-baseline" : ""}`;
const version = require("../package.json").optionalDependencies[platform];
let bun;
try {
	if (!version || require(`${platform}/package.json`).version !== version)
		throw new Error("Missing matching Bun runtime");
	bun = require.resolve(`${platform}/bin/${windows ? "bun.exe" : "bun"}`);
} catch {
	console.error(
		version
			? `Umpire requires ${platform}@${version}. Reinstall @tomastech/umpire with --include=optional.`
			: `Umpire does not support ${process.platform}/${process.arch}.`,
	);
	process.exit(1);
}

const entry = join(
	import.meta.dirname,
	"../runtime",
	basename(import.meta.filename),
);
const args = [entry, ...process.argv.slice(2)];
if (
	[
		"claim",
		"migrate-claims",
		"snapshot",
		"project-update-plan",
		"delivery-proof",
	].includes(args[1]) ||
	args[1] === "onboard" ||
	((args[1] === "setup" || args[1] === "doctor") &&
		(args.length === 2 ||
			args.some((arg) => arg === "--host" || arg.startsWith("--host="))))
)
	args.unshift("--no-env-file");
if (!windows) process.execve(bun, [bun, ...args], process.env);
const result = spawnSync(bun, args, { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
