import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readSyncSettings, syncWriteGuard } from "../preferences.ts";
import {
	autoSyncChanged,
	getSyncConfiguration,
	getSyncProblem,
	saveSyncSettings,
	selectedAdapter,
	syncSelected,
} from "../sync-policy.ts";
import { TrackingStore } from "../tracking-store.ts";
import { isolateTrackingHome } from "./tracking-home.ts";

isolateTrackingHome();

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
