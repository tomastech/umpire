import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	realpath,
	rename,
	rm,
	stat,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { type SetupChoices, setupView } from "@umpire/contracts/setup-model";
import { guidedSetup } from "../guided-setup.ts";
import {
	preferencesCommand,
	readProjectActivation,
	readSyncSettings,
	writeSyncSettings,
} from "../preferences.ts";
import { doctor } from "../prerequisites.ts";
import { runProcess } from "../process.ts";
import { runProjectSetup } from "../project-setup.ts";
import { Runtime } from "../service.ts";
import { trackingProjectId } from "../tracking-database.ts";
import { TrackingStore } from "../tracking-store.ts";
import { projectAccess } from "../workflow-access.ts";

async function fixture(run: (root: string, home: string) => Promise<void>) {
	const home = await realpath(await mkdtemp(join(tmpdir(), "umpire-guided-")));
	const root = join(home, "work");
	const env = {
		HOME: home,
		PATH: home + delimiter + process.env.PATH,
		UMPIRE_TRACKING_HOME: join(home, "private"),
		XDG_STATE_HOME: join(home, "state"),
	};
	const before = Object.fromEntries(
		Object.keys(env).map((key) => [key, process.env[key]]),
	);
	try {
		Object.assign(process.env, env);
		await mkdir(root);
		await writeFile(join(home, "gh"), "#!/bin/sh\nexit 1\n", { mode: 0o700 });
		await run(root, home);
	} finally {
		for (const [key, value] of Object.entries(before))
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		await rm(home, { force: true, recursive: true });
	}
}
test("doctor and capabilities require a stable Bun release meeting the bootstrap minimum", () =>
	fixture(async (root, home) => {
		for (const [version, ready] of [
			["1.4.3", false],
			["1.4.4-preview", false],
			["broken", false],
			["1.4", false],
			["1.4.4", true],
			["1.4.5", true],
			["1.5.0", true],
			["2.0.0", true],
		] as const) {
			await writeFile(join(home, "bun"), `#!/bin/sh\necho ${version}\n`, {
				mode: 0o700,
			});
			const report = await doctor(
				root,
				"local",
				[],
				"unverified",
				undefined,
				"direct",
				"local",
			);
			assert.equal(report.workflows.local.ready, ready, version);
			const { prerequisites } = await new Runtime(root).capabilities();
			assert.equal(prerequisites.bun, ready, version);
		}
	}));
test("a standalone first run previews without writes, verifies local tasks and reuses the saved profile", () =>
	fixture(async (root) => {
		const first = setupView.parse(await guidedSetup(root, {}));
		assert.equal(first.checkout, false);
		assert.deepEqual(first.files, [
			".umpire/config.json",
			".umpire/project.md",
		]);
		assert.deepEqual(await readdir(root), []);
		assert.ok(first.revision);
		const saved = setupView.parse(
			await guidedSetup(root, { apply: first.revision }),
		);
		assert.equal(saved.applied, true, saved.error);
		assert.equal(saved.ready, true);
		for (const manual of [true, false])
			assert.equal((await projectAccess(root, manual)).writesEnabled, false);
		assert.equal(
			saved.checks.find((c) => c.id === "local-tasks")?.status,
			"ready",
		);
		assert.deepEqual(saved.files, []);
		await writeFile(join(root, ".umpire/project.md"), "Team notes");
		const again = await guidedSetup(root, {});
		assert.equal(again.configured, true);
		assert.equal(again.ready, true);
		assert.doesNotMatch(JSON.stringify(again), /Team notes/);
		assert.equal(
			(await guidedSetup(root, { choices: { tracker: "jira" } })).revision,
			"",
		);
		assert.equal(
			await readFile(join(root, ".umpire/project.md"), "utf8"),
			"Team notes",
		);
	}));
test("preview binds choices, profile and hooks and serializes simultaneous CLI and panel writers", () =>
	fixture(async (root) => {
		const original = await guidedSetup(root, {});
		const forged = await guidedSetup(root, {
			apply: original.revision,
			choices: { startup: "on" },
		});
		assert.equal(forged.stale, true);
		assert.deepEqual(await readdir(root), []);
		await mkdir(join(root, ".codex"));
		await writeFile(join(root, ".codex/hooks.json"), '{"hooks":{}}');
		assert.equal(
			(await guidedSetup(root, { apply: original.revision })).stale,
			true,
		);
		const next = await guidedSetup(root, {});
		const competing = await Promise.all([
			guidedSetup(root, { apply: next.revision }),
			guidedSetup(root, { apply: next.revision }),
		]);
		assert.equal(competing.filter((x) => x.applied).length, 1);
		const latest = await guidedSetup(root, {});
		await runProjectSetup(["--root", root, "--session-start", "on", "--apply"]);
		assert.equal(
			(await guidedSetup(root, { apply: latest.revision })).stale,
			true,
		);
		assert.equal((await guidedSetup(root, {})).choices.startup, "on");
	}));
test("Git identity is scoped to the repository and writes require an exact preview and explicit approval", () =>
	fixture(async (root) => {
		const git = (...args: string[]) => runProcess("git", args, { cwd: root });
		await git("init", "-q");
		const identity = { email: "alex@example.test", name: "Alex Lee" };
		const choices: SetupChoices = { identity, workflows: "delivery" };
		const pending = await guidedSetup(root, { choices });
		assert.equal(pending.revision, "");
		assert.match(pending.error ?? "", /Approve/);
		choices.approveWorkflows = true;
		const preview = await guidedSetup(root, { choices });
		assert.ok(preview.revision, preview.error);
		await assert.rejects(git("config", "--local", "user.name"));
		const changed = await guidedSetup(root, {
			apply: preview.revision,
			choices: { ...choices, identity: { ...identity, name: "Someone else" } },
		});
		assert.equal(changed.stale, true);
		const saved = await guidedSetup(
			root,
			{ apply: preview.revision, choices },
			async (target) =>
				(await projectAccess(target)).writesEnabled ? "enabled" : "disabled",
		);
		assert.equal(saved.applied, true, saved.error);
		assert.equal(await git("config", "--local", "user.email"), identity.email);
		await assert.rejects(git("config", "--global", "user.email"));
		assert.equal(
			saved.checks.find((c) => c.id === "host-writes")?.status,
			"ready",
		);
		assert.equal(saved.ready, false);
		assert.equal(
			(
				await guidedSetup(root, {
					choices: { identity: { ...identity, name: "bad\nname" } },
				})
			).revision,
			"",
		);
		await assert.rejects(guidedSetup(root, { argv: ["--apply"] }));
	}));
test("Jira authentication and project are rechecked without exposing credentials", () =>
	fixture(async (root, home) => {
		await writeFile(join(home, "acli"), "#!/bin/sh\nexit 1\n", { mode: 0o700 });
		const deferred: SetupChoices = {
			jiraProject: "",
			jiraSite: "",
			sync: "off",
			tracker: "jira",
		};
		const pending = await guidedSetup(root, { choices: deferred });
		assert.ok(pending.revision, pending.error);
		const local = await guidedSetup(root, {
			apply: pending.revision,
			choices: deferred,
		});
		assert.equal(local.applied, true, local.error);
		assert.equal(local.ready, true);
		assert.equal(local.checks.find((c) => c.id === "acli")?.required, false);
		assert.equal(
			local.checks.find((c) => c.id === "local-tasks")?.status,
			"ready",
		);
		assert.equal(
			(await guidedSetup(root, { choices: { sync: "manual" } })).revision,
			"",
		);
		for (const manual of [true, false])
			assert.equal((await projectAccess(root, manual)).writesEnabled, false);
		const choices: SetupChoices = {
			jiraProject: "WEB",
			jiraSite: "studio.atlassian.net",
			sync: "manual",
			tracker: "jira",
		};
		await writeFile(
			join(home, "acli"),
			'#!/bin/sh\ncase "$*" in\n--version) echo 1;;\n"jira auth status") echo "Site: studio.atlassian.net"; echo "secret token";;\n"jira project list --limit 50 --json") echo \'[{"key":"WEB","name":"Website","private":"secret token"}]\';;\n"jira project view --key WEB --json") echo \'{"key":"WEB"}\';;\n*) exit 1;;\nesac\n',
			{ mode: 0o700 },
		);
		const preview = await guidedSetup(root, { choices });
		assert.ok(preview.revision, preview.error);
		assert.doesNotMatch(JSON.stringify(preview), /secret token/);
		assert.deepEqual(preview.jiraProjects, [{ key: "WEB", title: "Website" }]);
		assert.equal(
			preview.checks.find((c) => c.id === "jira-auth")?.detail,
			choices.jiraSite,
		);
		assert.equal(preview.choices.destination, "jira:studio.atlassian.net/WEB");
		const result = await guidedSetup(root, {
			apply: preview.revision,
			choices,
		});
		assert.equal(result.applied, true, result.error);
		assert.equal(result.ready, true);
		assert.equal(
			(
				await guidedSetup(root, {
					choices: { jiraSite: "other.atlassian.net" },
				})
			).revision,
			"",
		);
	}));
test("legacy GitHub access allows manual writes until setup explicitly disables workflows", () =>
	fixture(async (root, home) => {
		await runProcess("git", ["init", "-q"], { cwd: root });
		await runProjectSetup(["--root", root, "--tracker", "github", "--apply"]);
		assert.equal((await projectAccess(root)).writesEnabled, false);
		assert.equal((await projectAccess(root, true)).writesEnabled, true);
		await runProjectSetup(["--root", root, "--workflows", "none", "--apply"]);
		const access = await projectAccess(root, true);
		assert.deepEqual(access.workflows, []);
		assert.equal(access.writesEnabled, false);
		await assert.rejects(
			readdir(join(home, "state", "umpire", "workflow-access")),
			{ code: "ENOENT" },
		);
	}));
test("GitHub discovers open linked Projects, verifies the exact repository and protects account-bound sync", () =>
	fixture(async (root, home) => {
		const git = (...args: string[]) => runProcess("git", args, { cwd: root });
		await git("init", "-q");
		await git("remote", "add", "origin", "https://github.com/studio/orbit.git");
		const url = "https://github.com/users/studio/projects/4";
		const inventory = JSON.stringify({
			data: {
				repository: {
					projectsV2: {
						nodes: [
							{ closed: true, title: "Archived", url: `${url}1` },
							{ closed: false, title: "Orbit", url },
						],
						pageInfo: { endCursor: null, hasNextPage: false },
					},
				},
			},
		});
		const account = join(home, "account");
		await writeFile(account, "alex");
		await writeFile(
			join(home, "gh"),
			`#!/bin/sh
case "$*" in
--version|"auth status "*) exit 0;;
"api --hostname github.com user --jq .login") cat "${account}";;
"api --hostname github.com --method GET user") printf '{"login":"%s","email":"alex@example.test","id":9,"type":"User"}' "$(cat "${account}")";;
"repo view https://github.com/studio/orbit --json viewerPermission --jq .viewerPermission") echo WRITE;;
"api --hostname github.com graphql "*) echo '${inventory}';;
*) exit 1;;
esac
`,
			{ mode: 0o700 },
		);
		const choices: SetupChoices = {
			githubProject: url,
			identity: { email: "alex@example.test", name: "Alex" },
			sync: "automatic",
			tracker: "github",
		};
		const first = await guidedSetup(root, { choices });
		assert.deepEqual(first.projects, [{ title: "Orbit", url }]);
		assert.ok(first.revision, first.error);
		assert.equal(first.choices.destination, "github:studio/orbit");
		assert.equal(
			(
				await guidedSetup(root, {
					choices: { ...choices, githubProject: `${url}1` },
				})
			).revision,
			"",
		);
		await writeFile(account, "other");
		assert.equal(
			(await guidedSetup(root, { apply: first.revision, choices })).stale,
			true,
		);
		assert.deepEqual(await readdir(root), [".git"]);
		const next = await guidedSetup(root, { choices });
		const saved = await guidedSetup(root, { apply: next.revision, choices });
		assert.equal(saved.applied, true, saved.error);
		assert.equal(saved.ready, true);
		assert.equal(saved.choices.githubProject, url);
		assert.equal(saved.choices.sync, "automatic");
		for (const manual of [true, false]) {
			const access = await projectAccess(root, manual);
			assert.deepEqual(access.workflows, []);
			assert.equal(access.writesEnabled, false);
		}
		await runProjectSetup([
			"--root",
			root,
			"--workflows",
			"delivery",
			"--apply",
		]);
		assert.equal((await projectAccess(root)).writesEnabled, true);
		const off: SetupChoices = { workflows: "none" };
		const disable = await guidedSetup(root, { choices: off });
		assert.ok(disable.revision, disable.error);
		assert.equal(
			(await guidedSetup(root, { apply: disable.revision, choices: off }))
				.applied,
			true,
		);
		assert.equal((await projectAccess(root, true)).writesEnabled, false);
	}));
test("joining a Local team preserves existing personal Jira sync and verifies exact keys without discovery", () =>
	fixture(async (root, home) => {
		await runProjectSetup(["--root", root, "--apply"]);
		const file = join(root, ".umpire/config.json");
		const config = JSON.parse(await readFile(file, "utf8"));
		config.destinations = {
			jira: { project: "WEB", site: "studio.atlassian.net" },
		};
		await writeFile(file, JSON.stringify(config));
		await writeFile(
			join(home, "acli"),
			'#!/bin/sh\ncase "$*" in\n--version) echo 1;;\n"jira auth status") echo "Site: studio.atlassian.net";;\n"jira project view --key WEB --json") echo \'{"key":"WEB"}\';;\n*) exit 1;;\nesac\n',
			{ mode: 0o700 },
		);
		await runProjectSetup([
			"--root",
			root,
			"--sync-mode",
			"manual",
			"--sync-destination",
			"jira:studio.atlassian.net/WEB",
			"--apply",
		]);
		const first = await guidedSetup(root, {});
		assert.equal(first.ready, true, first.error);
		assert.deepEqual(first.jiraProjects, []);
		const saved = await guidedSetup(root, { apply: first.revision });
		assert.equal(saved.applied, true, saved.error);
		assert.equal(saved.choices.sync, "manual");
		await writeFile(join(home, "acli"), "#!/bin/sh\nexit 1\n");
		const offline = await guidedSetup(root, {});
		assert.equal(offline.ready, false);
		assert.equal(
			offline.checks.find((c) => c.id === "jira-project")?.status,
			"needs-attention",
		);
		const off = await guidedSetup(root, { choices: { sync: "off" } });
		assert.ok(off.revision, off.error);
	}));
async function linkedCheckout(root: string, home: string) {
	const git = (...args: string[]) => runProcess("git", args, { cwd: root });
	await git("init", "-q");
	await git(
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=test@example.test",
		"-c",
		"commit.gpgsign=false",
		"commit",
		"--allow-empty",
		"-qm",
		"fixture",
	);
	const linked = join(home, "linked");
	await git("worktree", "add", "-q", "-b", "other", linked);
	return linked;
}
test("editing startup in an explicitly disabled worktree preserves the primary delivery approval", () =>
	fixture(async (root, home) => {
		const linked = await linkedCheckout(root, home);
		const configure = (path: string, value: string) =>
			runProjectSetup([
				"--root",
				path,
				"--tracker",
				"github",
				"--workflows",
				value,
				"--apply",
			]);
		await configure(linked, "none");
		await configure(root, "delivery");
		assert.equal((await projectAccess(root)).writesEnabled, true);
		const choices: SetupChoices = { startup: "on", workflows: "none" };
		const preview = await guidedSetup(linked, { choices });
		assert.ok(preview.revision, preview.error);
		assert.equal(preview.files.includes(".umpire/config.json"), false);
		const result = await guidedSetup(linked, {
			apply: preview.revision,
			choices,
		});
		assert.equal(result.applied, true, result.error);
		assert.equal(result.choices.startup, "on");
		assert.equal((await projectAccess(linked, true)).writesEnabled, false);
		assert.equal((await projectAccess(root)).writesEnabled, true);
	}));
test("linked worktrees validate the primary sync mapping before preview and apply", () =>
	fixture(async (root, home) => {
		const linked = await linkedCheckout(root, home);
		const primary = "https://github.com/users/studio/projects/1";
		const branch = "https://github.com/users/studio/projects/2";
		for (const path of [root, linked]) {
			await runProjectSetup([
				"--root",
				path,
				"--tracker",
				"github",
				"--github-repo",
				"studio/orbit",
				"--github-project",
				path === root ? primary : branch,
				"--apply",
			]);
		}
		const args = [
			"--root",
			linked,
			"--sync-mode",
			"manual",
			"--sync-destination",
			"github:studio/orbit",
		];
		await assert.rejects(runProjectSetup(args), /primary worktree/);
		await assert.rejects(
			runProjectSetup([...args, "--sync-github-project", branch, "--apply"]),
			/primary worktree/,
		);
		assert.deepEqual(await readSyncSettings(root), { mode: "off" });
		const match = [...args, "--github-project", primary];
		await runProjectSetup(match);
		await runProjectSetup([...match, "--apply"]);
		assert.deepEqual(await readSyncSettings(root), {
			destination: "github:studio/orbit",
			githubProject: primary,
			mode: "manual",
		});
	}));
test("private tasks, activation and sync preserve the primary checkout across a device change", () =>
	fixture(async (root, home) => {
		const linked = await linkedCheckout(root, home);
		const clone = join(home, "clone");
		await runProcess("git", ["clone", "-q", "--local", root, clone], {
			cwd: home,
		});
		const info = await stat(root, { bigint: true });
		if (info.birthtimeNs <= 0n || info.ino <= 0n) return;
		const directory = join(home, "private");
		assert.equal(await TrackingStore.openExisting(linked), null);
		await assert.rejects(readdir(directory), { code: "ENOENT" });
		const sync = {
			destination: "github:studio/orbit",
			mode: "manual",
		} as const;
		await preferencesCommand([
			"project",
			"--root",
			linked,
			"--state",
			"off",
			"--apply",
		]);
		await writeSyncSettings(root, sync);
		const store = await TrackingStore.open(linked);
		try {
			store.save(undefined, "issue", { title: "Private task" });
		} finally {
			store.close();
		}
		const current = await trackingProjectId(root);
		const deviceFile = (await readdir(directory)).find((name) =>
			name.endsWith(".device"),
		);
		assert(deviceFile);
		const binding = join(directory, deviceFile);
		if (process.getuid) assert.equal((await stat(binding)).mode & 0o077, 0);
		await rm(binding);
		assert.equal(await readProjectActivation(linked), "off");
		assert.equal(await readFile(binding, "utf8"), String(info.dev));
		const oldDevice = String(info.dev + 1n);
		const old = createHash("sha256")
			.update(
				JSON.stringify([oldDevice, String(info.ino), String(info.birthtimeNs)]),
			)
			.digest("hex");
		for (const prefix of ["activation", "sync"])
			await rename(
				join(directory, `${prefix}-${current}.json`),
				join(directory, `${prefix}-${old}.json`),
			);
		await rename(
			join(directory, "tracking", current),
			join(directory, "tracking", old),
		);
		await writeFile(binding, oldDevice);
		for (const path of [root, linked]) {
			assert.equal(await readProjectActivation(path), "off");
			assert.deepEqual(await readSyncSettings(path), sync);
			const reader = await TrackingStore.open(path);
			try {
				assert.equal(reader.list()[0]?.title, "Private task");
			} finally {
				reader.close();
			}
		}
		assert.equal(await readProjectActivation(clone), undefined);
		assert.deepEqual(await readSyncSettings(clone), { mode: "off" });
		assert.equal(await TrackingStore.openReadOnly(clone), null);
		await writeFile(join(directory, `activation-${current}.json`), '"on"', {
			mode: 0o600,
		});
		await assert.rejects(
			readProjectActivation(root),
			/Conflicting private project data/,
		);
		await writeFile(binding, "invalid");
		await assert.rejects(
			readSyncSettings(linked),
			/Invalid private project device/,
		);
	}));
test("linked worktrees serialize setup and reject stale profile changes without writing settings", () =>
	fixture(async (root, home) => {
		const linked = await linkedCheckout(root, home);
		const preview = await guidedSetup(linked, {});
		await mkdir(join(linked, ".umpire"));
		await writeFile(
			join(linked, ".umpire/project.md"),
			"Updated by another session",
		);
		assert.equal(
			(await guidedSetup(linked, { apply: preview.revision })).stale,
			true,
		);
		assert.deepEqual(await readdir(join(linked, ".umpire")), ["project.md"]);
		await runProjectSetup(["--root", linked, "--apply"], async () => {
			assert.ok((await readdir(root)).includes(".umpire-setup.lock"));
			assert.equal(
				(await readdir(linked)).includes(".umpire-setup.lock"),
				false,
			);
		});
		assert.equal(
			await readFile(join(linked, ".umpire/project.md"), "utf8"),
			"Updated by another session",
		);
	}));
test("failed clone approval reads back partial settings, releases the lock and supports retry", () =>
	fixture(async (root, home) => {
		await runProcess("git", ["init", "-q"], { cwd: root });
		const choices: SetupChoices = {
			approveWorkflows: true,
			workflows: "delivery",
		};
		const before = await guidedSetup(root, { choices });
		const state = join(home, "state");
		await writeFile(state, "unavailable");
		const failed = await guidedSetup(root, { apply: before.revision, choices });
		assert.equal(failed.applied, false);
		assert.equal(failed.configured, true);
		assert.match(failed.error ?? "", /approval/);
		assert.equal(failed.revision, "");
		assert.equal(failed.choices.workflows, "none");
		assert.equal((await readdir(root)).includes(".umpire-setup.lock"), false);
		await rm(state);
		const retry = await guidedSetup(root, { choices });
		const recovered = await guidedSetup(root, {
			apply: retry.revision,
			choices,
		});
		assert.equal(recovered.applied, true, recovered.error);
		assert.equal(recovered.choices.workflows, "delivery");
	}));
test("fresh-chat startup remains visible without blocking verified local work", () =>
	fixture(async (root, home) => {
		const choices: SetupChoices = { startup: "on" };
		const first = await guidedSetup(root, { choices });
		await assert.rejects(readdir(join(home, "private")), { code: "ENOENT" });
		const saved = await guidedSetup(root, { apply: first.revision, choices });
		assert.equal(saved.ready, true, saved.error);
		assert.equal(saved.checks.find((c) => c.id === "startup")?.required, false);
		assert.equal(
			saved.checks.find((c) => c.id === "startup")?.status,
			"needs-attention",
		);
		await assert.rejects(readdir(join(home, "private")), { code: "ENOENT" });
	}));
test("an existing single-host startup migrates its legacy hook only on confirmation", () =>
	fixture(async (root) => {
		await runProjectSetup(["--root", root, "--session-start", "on", "--apply"]);
		const file = join(root, ".codex/hooks.json");
		const original = JSON.parse(await readFile(file, "utf8"));
		const command = original.hooks.SessionStart[0].hooks[0].command;
		const context = JSON.parse(command.slice(6, -1)).hookSpecificOutput
			.additionalContext;
		const legacy = structuredClone(original);
		legacy.hooks.SessionStart[0].hooks[0].command = `bun -e "console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'SessionStart',additionalContext:'${context}'}}))"`;
		await writeFile(file, JSON.stringify(legacy));
		await rm(join(root, ".claude/settings.json"));
		const preview = await guidedSetup(root, {});
		assert.equal(preview.choices.startup, "on");
		assert.deepEqual(preview.files, [".codex/hooks.json"]);
		assert.deepEqual(JSON.parse(await readFile(file, "utf8")), legacy);
		const saved = await guidedSetup(root, { apply: preview.revision });
		assert.equal(saved.applied, true, saved.error);
		assert.deepEqual(JSON.parse(await readFile(file, "utf8")), original);
		assert.deepEqual(await readdir(join(root, ".claude")), []);
	}));
test("GitHub publication verifies the human operator outside Git and standalone delivery checks writes without discovering Projects", () =>
	fixture(async (root, home) => {
		const marker = join(home, "unexpected-project-query");
		const permission = join(home, "permission");
		await writeFile(permission, "READ");
		await writeFile(
			join(home, "gh"),
			`#!/bin/sh
case "$*" in
--version|"auth status "*) exit 0;;
"api --hostname github.com user --jq .login") echo alex;;
"api --hostname github.com --method GET user") echo '{"login":"alex","email":"alex@example.test","id":9,"type":"User"}';;
"api --hostname github.com --method GET user/emails") echo '[{"email":"secret@example.test","verified":false}]';;
"repo view https://github.com/studio/orbit --json viewerPermission --jq .viewerPermission") echo WRITE;;
"repo view --json url --jq .url") echo https://github.com/studio/orbit;;
"repo view --json nameWithOwner,viewerPermission "*) printf 'studio/orbit\\t%s' "$(cat "${permission}")";;
"api --hostname github.com graphql "*) touch "${marker}";exit 1;;
*) exit 1;;
esac
`,
			{ mode: 0o700 },
		);
		const remote = await guidedSetup(root, {
			choices: {
				githubRepo: "studio/orbit",
				sync: "manual",
				tracker: "github",
			},
		});
		assert.equal(remote.checkout, false);
		assert.equal(
			remote.checks.find((c) => c.id === "github-operator")?.status,
			"needs-attention",
		);
		assert.equal(remote.revision, "");
		await rm(marker, { force: true });
		const git = (...args: string[]) => runProcess("git", args, { cwd: root });
		await git("init", "-q");
		await git("config", "user.name", "Alex");
		await git("config", "user.email", "other@example.test");
		await git(
			"-c",
			"commit.gpgsign=false",
			"commit",
			"--allow-empty",
			"-qm",
			"fixture",
		);
		const choices: SetupChoices = {
			approveWorkflows: true,
			workflows: "delivery",
		};
		const before = await guidedSetup(root, { choices }, "enabled");
		assert.equal(
			before.checks.find((c) => c.id === "github-operator")?.status,
			"needs-attention",
		);
		assert.equal(
			before.checks.find((c) => c.id === "checkout-repository")?.status,
			"needs-attention",
		);
		assert.doesNotMatch(JSON.stringify(before), /secret@example/);
		const saved = await guidedSetup(
			root,
			{ apply: before.revision, choices },
			"enabled",
		);
		assert.equal(saved.applied, true, saved.error);
		assert.equal(saved.ready, false);
		await git("config", "user.email", "alex@example.test");
		await writeFile(permission, "WRITE");
		const after = await guidedSetup(root, {}, "enabled");
		assert.equal(after.ready, true, JSON.stringify(after.checks));
		await assert.rejects(readFile(marker), { code: "ENOENT" });
	}));
test("Local inventories optional tools by version only without signing in or blocking readiness", () =>
	fixture(async (root, home) => {
		const marker = join(home, "unexpected");
		for (const name of ["gh", "acli", "python3"])
			await writeFile(
				join(home, name),
				`#!/bin/sh
if [ "$*" != "--version" ]; then touch "${marker}"; exit 1; fi
echo 1
`,
				{ mode: 0o700 },
			);
		const initial = await guidedSetup(root, {});
		for (const id of ["gh", "acli", "python3"]) {
			const check = initial.checks.find((c) => c.id === id);
			assert.equal(check?.required, false);
			assert.equal(check.status, "ready");
		}
		assert.equal(
			initial.checks.some((c) => c.id.endsWith("-auth")),
			false,
		);
		await assert.rejects(readFile(marker), { code: "ENOENT" });
	}));
