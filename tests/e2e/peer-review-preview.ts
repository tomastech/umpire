import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { createCanonicalTempRoot } from "../../scripts/browser_helpers.mjs";
import { dashboardSteps, printPlan, proof } from "./print-studio.ts";

const cli = join(
	process.env.UMPIRE_E2E_TARGET ?? process.cwd(),
	"dist/plugin/runtime/cli.js",
);
const scratch = await createCanonicalTempRoot("umpire-peer-review-");
const root = join(scratch, "Print Studio");
const env = {
	GIT_COMMITTER_EMAIL: "design@example.test",
	GIT_COMMITTER_NAME: "Design",
	HOME: scratch,
	PATH: process.env.PATH,
	UMPIRE_DATA_DIR: join(scratch, "private"),
	UMPIRE_SYNC_DISABLED: process.env.UMPIRE_SYNC_DISABLED,
	UMPIRE_TRACKING_HOME: join(scratch, "tracking"),
	XDG_STATE_HOME: join(scratch, "state"),
};
function run(...args: string[]) {
	return execFileSync("bun", [cli, ...args], {
		cwd: root,
		encoding: "utf8",
		env,
	});
}

try {
	await mkdir(root);
	const notes = join(scratch, "private.txt");
	await writeFile(notes, "Internal print notes");
	const { id } = JSON.parse(
		run(
			"track",
			"create",
			"issue",
			"--local-only",
			"--root",
			root,
			"--title",
			proof,
			"--body-file",
			notes,
		),
	);
	const guide = join(scratch, "guide.json");
	const input = join(scratch, "input.json");
	const { pullRequest: _pullRequest, ...plan } = printPlan(
		"Check the proof title",
		"http://127.0.0.1:8080",
		"b".repeat(40),
		"Print Studio",
		dashboardSteps("task-#1").slice(0, 1),
	);
	await writeFile(input, JSON.stringify(plan));
	const guideBody = run("verify", "plan", "--input", input);
	await writeFile(guide, guideBody);
	run("verify", "library", "--root", root, "--task", id, "--guide", guide);
	if (process.stdout.isTTY)
		console.log(
			`On the dashboard, open “${proof}” and choose Share review. Open the copied invitation in a private window on this device. Press Ctrl+C here to stop and discard the demo.`,
		);
	const child = spawn(
		"bun",
		[cli, "sync", "serve", "--root", root, "--allow-guest", "--local"],
		{ cwd: root, env, stdio: "inherit" },
	);
	for (const signal of ["SIGINT", "SIGTERM"])
		process.once(signal, () => child.kill("SIGTERM"));
	const [code] = await once(child, "exit");
	process.exitCode = code ?? 1;
	if (process.argv.includes("--verify-inbox")) {
		const { guideId } = JSON.parse(guideBody);
		const scope = ["--root", root, "--task", id, "--guide", guideId];
		const inbox = JSON.parse(run("sync", "inbox", ...scope));
		assert.equal(inbox.invitations.length, 1);
		assert(inbox.invitations[0].revoked);
		assert.equal(inbox.invitations[0].feedback.length, 1);
		const client = new Client({ name: "local-review-check", version: "0.1.0" });
		try {
			await client.connect(
				new StdioClientTransport({
					args: [join(dirname(cli), "server.js")],
					command: "bun",
					cwd: root,
					env: {
						...Object.fromEntries(
							Object.entries(env).filter(
								(entry): entry is [string, string] => !!entry[1],
							),
						),
						UMPIRE_SYNC_INBOX_ROOT: root,
					},
				}),
			);
			const read = await client.callTool({
				arguments: { guide: guideId, task: id },
				name: "umpire_review_inbox",
			});
			assert.deepEqual(
				JSON.parse(JSON.stringify(read.structuredContent)).data,
				inbox,
			);
			const refused = await client.callTool({
				arguments: { action: "issue", guide: guideId, task: id },
				name: "umpire_review_inbox",
			});
			assert(refused.isError);
		} finally {
			await client.close();
		}
	}
} finally {
	await rm(scratch, { force: true, recursive: true });
}
