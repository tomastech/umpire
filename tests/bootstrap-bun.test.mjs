import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("bootstrap previews a private runtime, rejects corrupt downloads and reuses a compatible executable", async () => {
	const root = await mkdtemp(join(tmpdir(), "umpire bootstrap "));
	const windows = process.platform === "win32";
	const script = fileURLToPath(
		new URL(
			`../skills/umpire/scripts/bootstrap-bun.${windows ? "ps1" : "sh"}`,
			import.meta.url,
		),
	);
	const system = windows
		? [join(process.env.SystemRoot, "System32"), process.env.SystemRoot]
		: ["/usr/bin", "/bin"];
	const run = (apply = false, entry = script) =>
		spawnSync(
			windows
				? join(
						process.env.SystemRoot,
						"System32",
						"WindowsPowerShell",
						"v1.0",
						"powershell.exe",
					)
				: "/bin/sh",
			[
				...(windows ? ["-NoProfile", "-File"] : []),
				entry,
				...(entry === script ? [] : [script]),
				...(apply ? [windows ? "-ApplyInstall" : "--apply"] : []),
			],
			{
				encoding: "utf8",
				env: {
					...process.env,
					BUN_INSTALL: root,
					HOME: root,
					PATH: [root, ...system].join(delimiter),
					USERPROFILE: root,
				},
			},
		);
	const exe = join(root, windows ? "bun.cmd" : "bun");
	const fake = (v) =>
		writeFile(exe, windows ? `@echo ${v}\r\n` : `#!/bin/sh\necho ${v}\n`, {
			mode: 0o755,
		});
	try {
		await fake("1.3.9");
		const preview = run();
		assert.equal(preview.status, 0, preview.stderr);
		assert.match(
			preview.stdout,
			/bun-v1\.4\.4.*SHA-256 [a-f0-9]{64}.*privately/,
		);
		await assert.rejects(access(join(root, ".umpire")), { code: "ENOENT" });
		await fake("1.4.4.1");
		assert.match(run().stdout, /verify SHA-256/);
		let entry = script;
		if (windows) {
			entry = join(root, "corrupt-download.ps1");
			await writeFile(
				entry,
				[
					"param([string]$Bootstrap)",
					"$ErrorActionPreference = 'Stop'",
					"function Invoke-WebRequest {",
					"    param([switch]$UseBasicParsing, $Uri, $OutFile, $TimeoutSec)",
					"    [System.IO.File]::WriteAllText($OutFile, 'corrupted')",
					"}",
					"& $Bootstrap -ApplyInstall",
				].join("\r\n"),
			);
		} else {
			await writeFile(
				join(root, "curl"),
				'#!/bin/sh\nwhile [ "$1" != --output ]; do shift; done\necho corrupted > "$2"\n',
				{ mode: 0o755 },
			);
		}
		const rejected = run(!windows, entry);
		assert.notEqual(rejected.status, 0);
		assert.match(rejected.stderr, /checksum mismatch/);
		await assert.rejects(
			access(
				join(root, ".umpire/runtime/bun-1.4.4", windows ? "bun.exe" : "bun"),
			),
			{ code: "ENOENT" },
		);
		await fake("1.4.4");
		for (const apply of [false, true])
			assert.equal(run(apply).stdout.trim(), exe);
	} finally {
		await rm(root, { force: true, recursive: true });
	}
});
