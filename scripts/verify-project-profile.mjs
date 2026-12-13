import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const cli = resolve(
	existsSync("runtime/cli.ts") ? "runtime/cli.ts" : "runtime/cli.js",
);
const root = await mkdtemp(join(tmpdir(), "umpire-profile-probe-"));
const profile = join(root, ".umpire", "project.md");
const invoke = (...flags) =>
	JSON.parse(
		execFileSync("bun", [cli, "profile", "--root", root, ...flags], {
			encoding: "utf8",
		}),
	);
try {
	let actual;
	switch (process.argv[2]) {
		case "delivery": {
			invoke("--apply");
			const custom = "# Custom project\n\nPreserve our acceptance fixture.\n";
			await writeFile(profile, custom);
			const result = invoke("--apply");
			actual =
				result.content === custom &&
				(await readFile(profile, "utf8")) === custom
					? "custom profile preserved"
					: "custom profile lost";
			break;
		}
		case "preview":
			invoke();
			actual = existsSync(profile) ? "profile written" : "no profile written";
			break;
		default:
			throw new Error("Unknown profile scenario");
	}
	console.log(JSON.stringify({ actual }));
} finally {
	await rm(root, { force: true, recursive: true });
}
