import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { bundleFiles } from "./bundle-files.mjs";

const [mode = "--preview", ...extra] = process.argv.slice(2);
assert(
	["--preview", "--local", "--publish"].includes(mode) && !extra.length,
	"Select preview, local or publish",
);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const root = realpathSync(".");
const directory = resolve("dist/marketplace");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const version = json("package.json").version;
const main = git("rev-parse", "HEAD");
const revision = { head: main, tree: git("rev-parse", "HEAD^{tree}") };
const branch = "refs/heads/marketplace";
const previous = git("rev-parse", branch);
const priorBuild = JSON.parse(
	git("show", `${previous}:dist/plugin/build.json`),
);

function cleanSource() {
	assert.equal(
		git("symbolic-ref", "HEAD"),
		"refs/heads/main",
		"Use the main checkout",
	);
	assert.equal(git("rev-parse", "HEAD"), main, "Source moved");
	assert.equal(
		git("status", "--porcelain"),
		"",
		"Clean the source checkout first",
	);
}

function parts(value) {
	assert.match(value, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
	return value.split(".").map(BigInt);
}

function newer(prior = priorBuild.version) {
	const a = parts(version),
		b = parts(prior);
	const index = a.findIndex((v, i) => v !== b[i]);
	return index !== -1 && a[index] > b[index];
}

async function candidate() {
	assert.equal(realpathSync(directory), directory);
	const inventory = json(join(directory, "dist/plugin/build.json"));
	assert.deepEqual(
		inventory.sourceRevision,
		revision,
		"Rebuild from clean main",
	);
	assert.equal(inventory.version, version);
	assert.equal(inventory.hooks, false);
	for (const name of ["plugin.json", ".claude-plugin/plugin.json"])
		assert.equal(json(join(directory, "dist/plugin", name)).version, version);
	const files = await bundleFiles(directory);
	const expected = {};
	const claude = ".claude-plugin/marketplace.json";
	const catalog = json(claude);
	catalog.plugins[0].source = "./dist/plugin";
	assert.deepEqual(json(join(directory, claude)), catalog, claude);
	expected[claude] = files[claude];
	for (const name of [".agents/plugins/marketplace.json", "LICENSE"]) {
		assert.deepEqual(
			readFileSync(join(directory, name)),
			readFileSync(name),
			name,
		);
		expected[name] = files[name];
	}
	assert.deepEqual(
		readFileSync(join(directory, "dist/plugin/build.json")),
		readFileSync("dist/plugin/build.json"),
	);
	expected["dist/plugin/build.json"] = files["dist/plugin/build.json"];
	for (const [name, hash] of Object.entries(inventory.files))
		expected[`dist/plugin/${name}`] = hash;
	assert.deepEqual(files, expected, "Unexpected marketplace contents");
	const scratch = mkdtempSync(join(tmpdir(), "umpire-marketplace-"));
	try {
		const common = git(
			"rev-parse",
			"--path-format=absolute",
			"--git-common-dir",
		);
		const index = (...args) =>
			execFileSync(
				"git",
				[`--git-dir=${common}`, `--work-tree=${directory}`, ...args],
				{
					cwd: directory,
					encoding: "utf8",
					env: { ...process.env, GIT_INDEX_FILE: join(scratch, "index") },
				},
			).trim();
		index("read-tree", "--empty");
		index("add", "--force", "--", ".");
		assert.deepEqual(
			index("ls-files", "-z").split("\0").filter(Boolean).sort(),
			Object.keys(expected).sort(),
		);
		const format = git("rev-parse", "--show-object-format");
		for (const row of index("ls-files", "--stage", "-z")
			.split("\0")
			.filter(Boolean)) {
			const [metadata, path] = row.split("\t");
			const [mode, object, stage] = metadata.split(" ");
			assert(
				(mode === "100644" || mode === "100755") && stage === "0",
				"Unexpected marketplace file mode",
			);
			const data = readFileSync(join(directory, path));
			assert.equal(
				createHash("sha256").update(data).digest("hex"),
				expected[path],
				"Package changed while staging",
			);
			const raw = createHash(format)
				.update(`blob ${data.length}\0`)
				.update(data)
				.digest("hex");
			assert.equal(
				object,
				raw,
				"Git transformed packaged bytes. Check clean filters and line endings.",
			);
		}
		return index("write-tree");
	} finally {
		rmSync(scratch, { force: true, recursive: true });
	}
}

function remote() {
	assert(
		git("remote", "get-url", "--push", "--all", "origin") ===
			git("remote", "get-url", "origin"),
		"Use a single matching origin for fetch and push",
	);
	const refs = new Map(
		git("ls-remote", "--heads", "origin", "main", "marketplace")
			.split("\n")
			.map((line) => line.split("\t").reverse()),
	);
	assert.equal(
		refs.get("refs/heads/main"),
		main,
		"Update main before publishing",
	);
	return refs.get(branch);
}

function destination() {
	const tree = git("worktree", "list", "--porcelain", "-z")
		.split("\0\0")
		.find((entry) => entry.split("\0").includes(`branch ${branch}`));
	assert(tree, "Check out the marketplace branch in a dedicated worktree");
	const path = realpathSync(tree.split("\0")[0].slice(9));
	const run = (...args) => git("-C", path, ...args);
	assert.notEqual(path, root);
	assert.equal(run("symbolic-ref", "HEAD"), branch);
	assert.equal(run("rev-parse", "HEAD"), previous, "Marketplace moved");
	assert.equal(
		run("status", "--porcelain", "--ignored"),
		"",
		"Clean the marketplace worktree first",
	);
	assert.deepEqual(
		run("ls-tree", "--name-only", "HEAD").split("\n"),
		[".agents", ".claude-plugin", "LICENSE", "dist"],
		"Unexpected distribution branch",
	);
	return run;
}

cleanSource();
const tree = await candidate();
const same = git("rev-parse", `${previous}^{tree}`) === tree;
const state = same ? "unchanged" : newer() ? "ready" : "version-conflict";
console.log(JSON.stringify({ previous, revision, state, tree, version }));
if (mode !== "--preview") {
	assert(
		state !== "version-conflict",
		"Bump the release version before replacing different content",
	);
	cleanSource();
	const run = destination();
	const upstream = mode === "--publish" ? remote() : null;
	if (upstream && upstream !== previous) {
		assert(
			same &&
				git("rev-list", "--parents", "-1", previous) ===
					`${previous} ${upstream}`,
			"Synchronize the marketplace branch before publishing",
		);
	}
	if (mode === "--publish")
		assert(upstream, "Missing marketplace branch at origin");
	let head = previous;
	if (!same) {
		head = git(
			"commit-tree",
			tree,
			"-p",
			previous,
			"-m",
			`chore(release): package Umpire ${version}`,
		);
		destination()("merge", "--ff-only", head);
	}
	assert.equal(run("rev-parse", "HEAD"), head);
	assert.equal(run("rev-parse", "HEAD^{tree}"), tree);
	if (mode === "--publish" && upstream !== head) {
		cleanSource();
		assert.equal(remote(), upstream, "Remote moved");
		assert(
			newer(
				JSON.parse(git("show", `${upstream}:dist/plugin/build.json`)).version,
			),
			"Remote version is already in use",
		);
		try {
			git("push", "origin", `${head}:${branch}`);
		} catch (error) {
			if (remote() !== head) throw error;
		}
		assert.equal(remote(), head, "Check remote publication before retrying");
	}
	console.log(JSON.stringify({ head, published: mode === "--publish" }));
}
