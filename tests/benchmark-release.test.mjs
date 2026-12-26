import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const gh = `gh() {
 case "$1 $2" in
 "release view") echo "$DRAFT" ;;
 "release download") echo "$OFFLINE" > "$RUNNER_TEMP/umpire-benchmarks-$VERSION.json" ;;
 "run download") echo "$REPORT" > "$dir/umpire-agents-run.json" ;;
 "release upload") [[ "$3" = "v$VERSION" && "$4" = "$dir/umpire-agents-$VERSION.json" ]] && cat "$4" ;;
 *) return 1 ;;
 esac
}`;

test("agent benchmarks start and attach only on the matching unfinished draft", (t) => {
	const { draft, attach } = JSON.parse(
		execFileSync(
			"bun",
			[
				"--no-env-file",
				"-e",
				"console.log(JSON.stringify(Bun.YAML.parse(await Bun.stdin.text()).jobs))",
			],
			{
				input: readFileSync(
					new URL("../.github/workflows/release.yml", import.meta.url),
				),
			},
		),
	);
	const paired = draft.steps.find((step) => step.id === "paired").run;
	const upload = attach.steps.find((step) =>
		step.run?.includes("gh release upload"),
	).run;
	const root = mkdtempSync(join(tmpdir(), "umpire-release-pair-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	const revision = "a".repeat(40),
		version = "1.2.3";
	const bundleDigest = createHash("sha256")
		.update(JSON.stringify({ version }))
		.digest("hex");
	mkdirSync(join(root, "dist/plugin"), { recursive: true });
	writeFileSync(
		join(root, "dist/plugin/build.json"),
		JSON.stringify({ version }),
	);
	const output = join(root, "output");
	const pending = { assets: [], isDraft: true, targetCommitish: revision };
	const report = {
		bundleDigest,
		dirty: false,
		pairs: [{}, {}, {}],
		revision,
		version,
	};
	const run = (script, release = pending, changes = {}) => {
		writeFileSync(output, "");
		return spawnSync("bash", ["-eo", "pipefail", "-c", `${gh}\n${script}`], {
			cwd: root,
			encoding: "utf8",
			env: {
				DIGEST: bundleDigest,
				DRAFT: JSON.stringify(release),
				GITHUB_OUTPUT: output,
				OFFLINE: JSON.stringify({
					bundleDigest: changes.offlineDigest ?? bundleDigest,
					checkout: {
						dirty: false,
						revision: changes.offlineHead ?? revision,
						version,
					},
					mode: "release",
					passed: true,
				}),
				PATH: process.env.PATH,
				RELEASE_SHA: revision,
				REPORT: JSON.stringify({ ...report, ...changes }),
				REVISION: revision,
				RUNNER_TEMP: root,
				TMPDIR: root,
				VERSION: version,
			},
			timeout: 10000,
		});
	};
	const start = run(paired);
	assert.equal(start.status, 0, start.stderr);
	assert.equal(
		readFileSync(output, "utf8"),
		`version=${version}\ndigest=${bundleDigest}\n`,
	);
	const accepted = run(upload);
	assert.equal(accepted.status, 0, accepted.stderr);
	assert.deepEqual(JSON.parse(accepted.stdout), report);
	for (const release of [
		{ ...pending, isDraft: false },
		{
			...pending,
			assets: [{ name: "umpire-agents-1.2.3.json", state: "uploaded" }],
		},
	]) {
		assert.equal(run(paired, release).status, 0);
		assert.equal(readFileSync(output, "utf8"), "");
		assert.equal(run(upload, release).stdout, "");
	}
	const changed = { ...pending, targetCommitish: "0".repeat(40) };
	assert.notEqual(run(paired, changed).status, 0);
	assert.notEqual(run(upload, changed).status, 0);
	assert.notEqual(
		run(paired, pending, { offlineHead: changed.targetCommitish }).status,
		0,
	);
	assert.equal(readFileSync(output, "utf8"), "");
	for (const offlineDigest of ["invalid\noutput=x", "c".repeat(64)]) {
		assert.notEqual(
			run(paired, pending, { offlineDigest }).status,
			0,
			offlineDigest,
		);
		assert.equal(readFileSync(output, "utf8"), "");
	}
	for (const changes of [
		{ revision: "0".repeat(40) },
		{ version: "1.2.2" },
		{ bundleDigest: "0".repeat(64) },
		{ dirty: true },
		{ pairs: [] },
	]) {
		const result = run(upload, pending, changes);
		assert.notEqual(result.status, 0);
		assert.equal(result.stdout, "");
	}
});
