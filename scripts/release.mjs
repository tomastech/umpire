import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { assertPublishable } from "../runtime/publication.ts";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const clean = () => git("status", "--porcelain", "--untracked-files=normal");
const manifestAt = (commit) => git("show", `${commit}:package.json`);

export function nextRelease(original, bump = "patch") {
	assert.ok(
		["patch", "minor", "major"].includes(bump),
		"Select patch, minor or major",
	);
	const field =
		/^\t"version": "(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)"(,?)$/m;
	const match = original.match(field);
	assert.ok(match, "Base must have a stable release version");
	const [, major, minor, patch, comma] = match;
	assert.equal(JSON.parse(original).version, `${major}.${minor}.${patch}`);
	const version =
		bump === "major"
			? `${BigInt(major) + 1n}.0.0`
			: bump === "minor"
				? `${major}.${BigInt(minor) + 1n}.0`
				: `${major}.${minor}.${BigInt(patch) + 1n}`;
	return {
		contents: original.replace(field, `\t"version": "${version}"${comma}`),
		version,
	};
}

function releaseNotes(base, destination, reviewed) {
	assert.equal(
		git("rev-parse", "--is-shallow-repository").trim(),
		"false",
		"Fetch the full Git history before preparing a release",
	);
	const version = JSON.parse(manifestAt(base)).version;
	const changes = git(
		"log",
		"--first-parent",
		"--diff-merges=first-parent",
		"--no-patch",
		"--format=%H",
		base,
		"--",
		"package.json",
	).trim();
	let introduced = base;
	for (const commit of changes.split("\n")) {
		if (JSON.parse(manifestAt(commit)).version !== version) break;
		introduced = commit;
	}

	const pullRequests = new Map();
	const commits = git(
		"rev-list",
		"--reverse",
		"--first-parent",
		`${introduced}..${base}`,
	).trim();
	for (const commit of commits.split("\n").filter(Boolean)) {
		const pages = JSON.parse(
			execFileSync(
				"gh",
				[
					"api",
					"--paginate",
					"--slurp",
					`repos/{owner}/{repo}/commits/${commit}/pulls?per_page=100`,
				],
				{ encoding: "utf8" },
			),
		);
		for (const pr of pages.flat()) {
			if (
				pr.merged_at &&
				pr.base.ref === "main" &&
				pr.merge_commit_sha === commit
			)
				pullRequests.set(pr.number, pr.title.replace(/\s+/g, " "));
		}
	}
	const lines = [...pullRequests].map(
		([number, title]) => `- ${title} (#${number})`,
	);
	const notes = [
		"## Included pull requests",
		"",
		...(lines.length ? lines : [`No pull requests merged since ${version}.`]),
	].join("\n");
	assertPublishable({ base, destination, notes }, reviewed);
	return notes;
}

function prepare(reviewed, bump, worktree) {
	assert.equal(
		git("rev-parse", "--show-prefix").trim(),
		"",
		"Run at the project root",
	);
	const current = git("branch", "--show-current").trim();
	if (worktree) {
		assert.ok(
			current &&
				current !== "main" &&
				git("rev-parse", "--absolute-git-dir") !==
					git("rev-parse", "--path-format=absolute", "--git-common-dir"),
			"Use a reserved branch in a linked worktree",
		);
	} else assert.equal(current, "main", "Check out main first");
	assert.equal(clean(), "", "Release checkout must be clean");
	git("fetch", "origin", "main");
	const base = git("rev-parse", "FETCH_HEAD").trim();
	assert.equal(
		git("rev-parse", "HEAD").trim(),
		base,
		"Start from the current origin/main commit",
	);
	const { contents, version } = nextRelease(manifestAt(base), bump);
	const notes = releaseNotes(base, "commit", reviewed);

	assert.equal(clean(), "", "Release checkout changed while collecting notes");
	assert.equal(git("branch", "--show-current").trim(), current);
	assert.equal(git("rev-parse", "HEAD").trim(), base);
	const subject = `chore(release): bump Umpire to ${version}`;
	if (worktree) {
		writeFileSync("package.json", contents);
		console.log(`${subject}\n\n${notes}`);
		return;
	}
	const branch = `release/v${version}`;
	git("switch", "-c", branch, base);
	writeFileSync("package.json", contents);
	process.stdout.write(
		git("commit", "-m", subject, "-m", notes, "--", "package.json"),
	);
	console.log(`Created ${branch}. Open a pull request against main.`);
}

if (import.meta.main) {
	const args = process.argv.slice(2);
	let reviewed;
	if (args.at(-2) === "--reviewed") {
		reviewed = args.pop();
		args.pop();
		assert.ok(/^[a-f0-9]{64}$/.test(reviewed), "Supply one review digest.");
	}
	const bumps = args.filter((value) => value !== "--worktree");
	if (
		bumps.length <= 1 &&
		bumps.every((value) => ["--minor", "--major"].includes(value)) &&
		new Set(args).size === args.length
	)
		prepare(reviewed, bumps[0]?.slice(2), args.includes("--worktree"));
	else {
		assert.ok(
			args.length === 2 &&
				args[0] === "notes" &&
				/^[a-f0-9]{40}$/.test(args[1]),
			"Usage: bun scripts/release.mjs [[--minor|--major] [--worktree] | notes BASE_SHA] [--reviewed DIGEST]",
		);
		console.log(releaseNotes(args[1], "release", reviewed));
	}
}
