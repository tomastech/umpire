import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { publishPullRequest } from "../direct-publish.ts";
import { readSyncSettings, syncWriteGuard } from "../preferences.ts";
import { runProjectSetup } from "../project-setup.ts";
import { Runtime } from "../service.ts";
import {
	autoSyncChanged,
	getSyncConfiguration,
	getSyncProblem,
	saveSyncSettings,
	selectedAdapter,
	syncSelected,
} from "../sync-policy.ts";
import { TrackingStore } from "../tracking-store.ts";
import { repositoryFixture } from "./fixtures.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

test("Jira delivery accepts a standalone PR run and refuses GitHub issue operations", async () => {
	const { directory, git, root, run } = await repositoryFixture();
	const runtime = new Runtime(root);
	try {
		await runProjectSetup([
			"--root",
			directory,
			"--tracker",
			"jira",
			"--workflows",
			"delivery",
			"--apply",
		]);
		await git("add", ".umpire");
		await git("commit", "-m", "chore: configure Jira delivery");
		run.revision.head = await git("rev-parse", "HEAD");
		run.workflow = "delivery";
		run.deliveryMode = "direct";
		await runtime.initialize(join(root, "state"));
		await assert.rejects(
			runtime.open(run, directory, "origin", null),
			/repository-only delivery/,
		);
		run.projectURL = null;
		await runtime.open(run, directory, "origin", null);
		await assert.rejects(
			publishPullRequest([
				crypto.randomUUID(),
				"--root",
				directory,
				"--repo",
				run.repo,
				"--remote",
				"origin",
				"--run",
				run.id,
				"--area",
				"record.md",
				"--head-sha",
				run.revision.head,
				"--claim-receipt",
				join(root, "receipt.json"),
				"--issue-rest-id",
				"123",
			]),
			/Use --standalone/,
		);
	} finally {
		await runtime.close();
		await rm(root, { force: true, recursive: true });
	}
});

test("local sync consent is private to one project and pinned to its selected destination", async () => {
	const dir = await mkdtemp(join(tmpdir(), "umpire-sync-consent-"));
	try {
		const primary = join(dir, "primary"),
			other = join(dir, "other");
		const config = {
			destinations: {
				jira: { project: "TEAM", site: "example.atlassian.net" },
			},
			review: "risk-based",
			schemaVersion: 1,
			tracker: "jira",
		};
		const file = join(primary, ".umpire", "config.json");
		for (const project of [primary, other]) {
			await mkdir(join(project, ".umpire"), { recursive: true });
			await writeFile(
				join(project, ".umpire", "config.json"),
				JSON.stringify(config),
			);
		}
		const { settings, destinations } = await getSyncConfiguration(primary);
		assert.deepEqual(settings, { mode: "off" });
		await assert.rejects(
			syncSelected(primary, crypto.randomUUID()),
			/Sync is off/,
		);
		const manual = {
			destination: destinations[0].key,
			mode: "manual" as const,
		};
		await saveSyncSettings(primary, manual);
		assert.deepEqual(await readSyncSettings(primary), manual);
		assert.deepEqual(await readSyncSettings(other), { mode: "off" });
		assert.deepEqual(JSON.parse(await readFile(file, "utf8")), config);
		const guard = await syncWriteGuard(primary, manual);
		guard();
		await saveSyncSettings(primary, {
			destination: manual.destination,
			mode: "automatic",
		});
		assert.throws(guard, /Sync settings changed/);
		config.destinations.jira.project = "OTHER";
		await writeFile(file, JSON.stringify(config));
		await assert.rejects(
			selectedAdapter(primary, await readSyncSettings(primary)),
			/current project destination/,
		);
		await writeFile(file, "invalid config");
		assert.equal((await getSyncConfiguration(primary)).unavailable, true);
		await saveSyncSettings(primary, { mode: "off" });
		const disabled = await readSyncSettings(primary);
		assert.equal(disabled.mode, "off");
		assert.equal(disabled.destination, manual.destination);
		assert.equal(
			await autoSyncChanged(primary, crypto.randomUUID()),
			undefined,
		);
	} finally {
		await rm(dir, { force: true, recursive: true });
	}
});

test("a failed automatic dispatch keeps the local revision and records a retry for only that task", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-sync-failure-"));
	try {
		const config = {
			destinations: { github: { repo: "acme/test" } },
			review: "risk-based",
			schemaVersion: 1,
			tracker: "github",
		};
		await mkdir(join(root, ".umpire"));
		const path = join(root, ".umpire", "config.json");
		await writeFile(path, JSON.stringify(config));
		const store = await TrackingStore.open(root);
		const first = store.save(undefined, "issue", { title: "First" }),
			other = store.save(undefined, "issue", { title: "Other" });
		store.close();
		assert.equal(await autoSyncChanged(root, first.id), undefined);
		await saveSyncSettings(root, {
			destination: "github:acme/test",
			mode: "automatic",
		});
		assert.equal(await getSyncProblem(root, first.id), undefined);
		config.destinations.github.repo = "other/team";
		await writeFile(path, JSON.stringify(config));
		const failure = await autoSyncChanged(root, first.id);
		assert.equal(failure?.synced, false);
		assert.match(
			failure?.message ?? "",
			/Saved locally.*current project destination/,
		);
		assert.equal(await getSyncProblem(root, first.id), failure?.message);
		assert.equal(await getSyncProblem(root, other.id), undefined);
		const read = await TrackingStore.openReadOnly(root);
		try {
			assert.equal(read?.get(first.id).revision, first.revision);
			assert.deepEqual(read?.show(first.id).bindings, []);
		} finally {
			read?.close();
		}
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});

test("Local tracking keeps pull requests out of Jira and ignores stale GitHub Projects", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire-local-sync-"));
	try {
		const path = join(root, ".umpire");
		await mkdir(path);
		const config = {
			destinations: {
				github: { repo: "acme/test" },
				jira: { project: "TEAM", site: "example.atlassian.net" },
			},
			review: "risk-based",
			schemaVersion: 1,
			tracker: "github",
		};
		const file = join(path, "config.json");
		await writeFile(file, JSON.stringify(config));
		const githubProject = "https://github.com/users/acme/projects/1";
		await writeFile(join(path, "github-project"), githubProject);
		const policy = {
			destination: "github:acme/test",
			githubProject,
			mode: "automatic" as const,
		};
		await saveSyncSettings(root, policy);
		await writeFile(file, JSON.stringify({ ...config, tracker: "local" }));
		await assert.rejects(
			selectedAdapter(root, policy),
			/current project destination/,
		);
		const { destinations } = await getSyncConfiguration(root);
		assert.ok(destinations.every((d) => !d.githubProject));
		await saveSyncSettings(root, {
			destination: "jira:example.atlassian.net/TEAM",
			mode: "automatic",
		});
		const store = await TrackingStore.open(root);
		const pr = store.save(undefined, "pull_request", {
			pullRequest: { base: "main", draft: true, head: "feature" },
			title: "Show a preview",
		});
		store.close();
		for (const created of [true, false]) {
			const result = await autoSyncChanged(root, pr.id, created);
			assert.equal(result?.synced, false);
			assert.equal(await getSyncProblem(root, pr.id), undefined);
		}
		await assert.rejects(
			syncSelected(root, pr.id),
			/Pull requests sync to GitHub/,
		);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
