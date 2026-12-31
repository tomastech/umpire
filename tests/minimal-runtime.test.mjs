import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { parseJSON, stringifyJSON } from "../scripts/json.mjs";

const plugin = fileURLToPath(new URL("../dist/plugin", import.meta.url));
test("helper JSON rejects duplicate escaped keys and preserves filesystem and provider IDs", () => {
	const source =
		'{"ids":[12345678901234567890],"escaped":"}\\"","nested":{"ids":2}}';
	assert.equal(stringifyJSON(parseJSON(source)), source);
	assert.throws(() => parseJSON('{"id":1,"\\u0069d":2}'), /Duplicate/);
	assert.throws(() => parseJSON("1e400"), /Invalid/);
});

test("packaged verification, tracking and delivery work on a restricted PATH", {
	skip: process.platform === "win32",
}, (t) => {
	const home = realpathSync(mkdtempSync(join(tmpdir(), "umpire-minimal-")));
	t.after(() => rmSync(home, { force: true, recursive: true }));
	const root = join(home, "project");
	const bin = join(home, "bin");
	mkdirSync(root);
	mkdirSync(bin);
	const bun = join(bin, "bun");
	symlinkSync(
		execFileSync("bun", ["-e", "process.stdout.write(process.execPath)"], {
			encoding: "utf8",
		}),
		bun,
	);
	const env = {
		HOME: home,
		PATH: bin,
		TMPDIR: home,
		UMPIRE_DATA_DIR: join(home, "data"),
		UMPIRE_TRACKING_HOME: join(home, "tracker"),
	};
	const run = (...args) => {
		const result = spawnSync(
			bun,
			["--no-env-file", join(plugin, "runtime/cli.js"), ...args],
			{ cwd: root, encoding: "utf8", env, timeout: 20000 },
		);
		assert.equal(result.status, 0, result.stderr);
		return JSON.parse(result.stdout);
	};
	const plan = ["verification-plan", "--root", root];
	writeFileSync(
		join(root, "package.json"),
		JSON.stringify({
			name: "minimal",
			packageManager: "bun@1.4.4",
			scripts: { "test:unit": "bun --version" },
		}),
	);
	const [p] = run(...plan).proposals;
	assert.deepEqual(p.argv, ["bun", "run", "test:unit"]);
	const validated = run(...plan, "--id", p.id, "--validate", p.digest);
	assert.equal(validated.pass, true);
	mkdirSync(join(root, "scripts"));
	mkdirSync(join(root, ".umpire"), { recursive: true });
	writeFileSync(join(root, p.driver), validated.driverSource);
	writeFileSync(
		join(root, ".umpire/project.md"),
		"```umpire-recipes\n" +
			JSON.stringify([validated.registration]) +
			"\n```\n",
	);
	assert.equal(
		run(
			"probe-recipe",
			"--root",
			root,
			"--recipe",
			p.id,
			"--expect",
			p.expected,
		).pass,
		true,
	);
	const task = run(
		"track",
		"create",
		"issue",
		"--local-only",
		"--root",
		root,
		"--title",
		"Minimal runtime",
	);
	assert.equal(
		run("track", "show", task.id, "--root", root).title,
		"Minimal runtime",
	);
	for (const name of [
		"claim",
		"migrate_claims",
		"gh_snapshot",
		"delivery_proof",
		"worktree_cleanup",
		"project_update_plan",
		"pilot_report",
		"rollout_evidence",
		"merge_queue",
	]) {
		for (const dir of ["scripts", "skills/umpire/scripts"]) {
			const path = join(plugin, dir, name);
			assert.match(readFileSync(`${path}.py`, "utf8"), /execvp/);
			execFileSync(bun, ["--no-env-file", `${path}.mjs`, "--help"], {
				cwd: root,
				env,
				stdio: "pipe",
			});
		}
	}
	symlinkSync(
		execFileSync("which", ["git"], { encoding: "utf8" }).trim(),
		join(bin, "git"),
	);
	for (const cmd of ["git-upload-pack", "git-receive-pack"]) {
		const path = join(
			execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim(),
			cmd,
		);
		symlinkSync(path, join(bin, cmd));
	}
	const git = (...args) =>
		execFileSync("git", args, { cwd: root, env, stdio: "pipe" });
	git("init", "-q");
	git("init", "--bare", "-q", join(home, "origin.git"));
	git("remote", "add", "origin", join(home, "origin.git"));
	git("config", "user.name", "Fixture");
	git("config", "user.email", "fixture@example.invalid");
	git(
		"--git-dir",
		join(home, "origin.git"),
		"config",
		"receive.hideRefs",
		"refs/heads/umpire/claims",
	);
	writeFileSync(
		join(root, "storage.json"),
		JSON.stringify({
			legacy_prefix: "refs/heads/umpire/claims/",
			prefix: "refs/notes/umpire/claims/",
			repository: "example/repo",
			ruleset_id: 123,
			version: 1,
		}),
	);
	git("add", "storage.json");
	git("commit", "-qm", "seed");
	git("push", "-q", "origin", "HEAD:refs/notes/umpire/storage");
	const claim = (action, ...args) =>
		run(
			"claim",
			action,
			"--resource",
			"minimal",
			"--remote",
			"origin",
			...args,
		);
	const first = claim("acquire", "--run", "fixture");
	assert.equal(claim("status").token, first.token);
	assert.equal(
		claim("release", "--run", "fixture", "--expect", first.token).state,
		"released",
	);
});
