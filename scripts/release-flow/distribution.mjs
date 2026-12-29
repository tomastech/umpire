import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { requiresPublicationReview } from "../../runtime/publication.ts";
import { publicationCheck } from "../../runtime/publication-cli.ts";
import { distributionScope } from "../../runtime/publication-git.ts";
import { versionChange } from "../verification-scope.mjs";

const repo = "tomastech/umpire";
export const npmPackage = "@tomastech/umpire";
const origin = `https://github.com/${repo}.git`;
const limit = 16 * 1024 * 1024;
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const imageLink = /!\[([^\]]*)\]\(([^)]+)\)/g;

function maskedIdentity(value) {
	const parts = /^(\p{L})[^<>\r\n]* <(\w)[^<>\s@]*@([\w.-]+)>$/u.exec(value);
	return parts ? `${parts[1]}… <${parts[2]}…@${parts[3]}>` : "redacted";
}

export function distributionPreview(
	{ revision, tag, notes },
	invoke = command,
) {
	const git = (...args) => invoke("git", args).trim();
	const base = git(
		"ls-remote",
		"--heads",
		"origin",
		"refs/heads/marketplace",
	).split("\t")[0];
	assert.match(base, /^[a-f0-9]{40}$/, "Missing marketplace branch");
	const identity = ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"].map((key) =>
		git("var", key).replace(/ \d+ [+-]\d{4}$/, ""),
	);
	const scope = distributionScope(base, identity, revision, tag, notes);
	requiresPublicationReview(scope);
	const media = releaseImages({ notes, revision }).map(({ url }) => url);
	const withheld =
		/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(notes) ||
		requiresPublicationReview(
			notes
				.replaceAll(imageLink, "[$1]")
				.replaceAll(`https://github.com/${repo}/`, ""),
		);
	const { files, target, branch, workflow } = scope;
	return {
		author: maskedIdentity(identity[0]),
		base,
		branch,
		committer: maskedIdentity(identity[1]),
		digest: hash(JSON.stringify(scope)),
		files,
		media,
		...(withheld
			? {
					notesWithheld:
						"Review the rendered plan privately against notesDigest",
				}
			: { notes }),
		notesDigest: hash(notes),
		operation: scope.operation,
		remote: scope.remote,
		source: revision,
		tag,
		target,
		version: tag.slice(1),
		workflow,
	};
}

export function archiveFile(directory, asset, fetchArchive) {
	const path = join(directory, asset.name);
	if (existsSync(path)) {
		const info = lstatSync(path);
		assert(
			info.isFile() &&
				info.size <= limit &&
				hash(readFileSync(path)) === asset.sha256,
			"Cached release archive changed",
		);
	} else {
		const archive = fetchArchive();
		assert(hash(archive) === asset.sha256, "Release archive digest mismatch");
		writeFileSync(path, archive, { flag: "wx", mode: 0o600 });
	}
	return path;
}

export function command(tool, args, options = {}) {
	try {
		return execFileSync(tool, args, {
			encoding: "utf8",
			maxBuffer: 32 * 1024 * 1024,
			stdio: "pipe",
			timeout: 60000,
			...options,
		});
	} catch (error) {
		assert.fail(
			tool +
				" " +
				args[0] +
				" failed (" +
				(error.code || error.status || error.signal) +
				"). Check prerequisites and resume with the same template.",
		);
	}
}

export function source(plan) {
	const git = (...args) => command("git", args);
	assert(
		!git("rev-parse", "--show-prefix").trim() &&
			git("rev-parse", "HEAD").trim() === plan.revision &&
			git("remote", "get-url", "origin")
				.trim()
				.match(
					/^(https:\/\/github\.com\/|git@github\.com:)tomastech\/umpire(?:\.git)?$/,
				) &&
			git("status", "--porcelain") === "",
		"Use a clean checkout of the selected tomastech/umpire commit",
	);
	const after = git("show", "HEAD:package.json");
	assert(
		JSON.parse(after).version === plan.version &&
			versionChange(git("show", "HEAD^:package.json"), after) === plan.bump &&
			git("diff", "--name-status", "HEAD^", "HEAD") === "M\tpackage.json\n" &&
			!git("diff", "--summary", "HEAD^", "HEAD"),
		"Expected only the selected version bump",
	);
}

async function download(url) {
	const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
	if ([404, 429, 502, 503, 504].includes(response.status)) return;
	assert(response.ok, `Check public download HTTP ${response.status}`);
	const chunks = [];
	let size = 0;
	for await (const part of response.body) {
		size += part.length;
		assert(size <= limit, "Unexpected download size");
		chunks.push(part);
	}
	return Buffer.concat(chunks);
}

function releaseImages({ revision, notes }) {
	const prefix = `https://raw.githubusercontent.com/${repo}/${revision}/`;
	const images = [];
	for (const [, , url] of notes.matchAll(imageLink)) {
		const path = url.slice(prefix.length);
		assert(
			url.startsWith(prefix) &&
				/^[\w./-]+\.(?:png|jpe?g|gif|webp)$/.test(path) &&
				!path.includes(".."),
			"Use raw images from the selected commit",
		);
		images.push({ path, url });
	}
	return images;
}

export async function checkImages(plan) {
	for (const { path, url } of releaseImages(plan)) {
		const bytes = await download(url);
		assert(
			bytes?.equals(
				command("git", ["show", `${plan.revision}:${path}`], {
					encoding: null,
				}),
			),
			"Release image is unavailable or changed",
		);
	}
}

export function distribution(plan, options, directory, report) {
	const { version, revision, tag, notes } = plan;
	const root = join(directory, "source");
	const market = join(directory, "marketplace");
	const dist = join(root, "dist");
	let stagedDist = false;
	const run = (tool, args) =>
		command(tool, args, { cwd: root, timeout: 600000 }).trim();
	const git = (...args) => run("git", args);
	const remote = (name) =>
		git("ls-remote", "--heads", "origin", `refs/heads/${name}`).split("\t")[0];
	const marketplace = (mode) =>
		JSON.parse(
			run("bun", ["scripts/marketplace.mjs", mode]).split("\n").at(-1),
		);

	async function distribution(assets, release, refresh, proof) {
		if (!existsSync(root)) {
			command(
				"git",
				["clone", "--branch", release.draft ? "main" : tag, origin, root],
				{
					timeout: 300000,
				},
			);
			if (!release.draft) {
				assert.equal(git("rev-parse", "HEAD"), revision, "Published tag moved");
				git("switch", "-c", "main", revision);
			}
		}
		assert(
			git("remote", "get-url", "--all", "origin") === origin &&
				git("remote", "get-url", "--all", "--push", "origin") === origin &&
				git("rev-parse", "HEAD") === revision &&
				!git("status", "--porcelain"),
			"Check the private release clone",
		);
		if (!existsSync(market))
			git(
				"worktree",
				"add",
				"--no-track",
				"-b",
				"marketplace",
				market,
				"origin/marketplace",
			);
		assert(
			git("-C", market, "branch", "--show-current") === "marketplace" &&
				!git("-C", market, "status", "--porcelain", "--ignored"),
			"Check the private marketplace worktree",
		);
		const files = assets.map((asset) =>
			archiveFile(directory, asset, () =>
				command(
					"gh",
					[
						"api",
						"--hostname",
						"github.com",
						"-H",
						"Accept: application/octet-stream",
						`repos/${repo}/releases/assets/${asset.id}`,
					],
					{ encoding: null, maxBuffer: limit },
				),
			),
		);
		assert(
			!existsSync(dist),
			"Inspect the previous staging directory before resuming.",
		);
		mkdirSync(dist, { mode: 0o700 });
		stagedDist = true;
		run("python3", [
			"-B",
			fileURLToPath(new URL("compare.py", import.meta.url)),
			"--stage",
			files[1],
			files[0],
			dist,
		]);
		const preview = marketplace("--preview");
		assert(
			preview.version === version &&
				preview.revision.head === revision &&
				preview.tree === proof.tree &&
				["ready", "unchanged"].includes(preview.state),
			"Conflicting marketplace build",
		);
		report("archives", "matched", { tree: preview.tree });
		if (release.draft) {
			const message = join(directory, "message.txt");
			const body = join(directory, "notes.md");
			writeFileSync(message, `chore(release): package Umpire ${version}\n`);
			writeFileSync(body, notes);
			const staged = preview.state === "ready";
			const base = staged
				? preview.previous
				: git("-C", market, "rev-parse", "HEAD^");
			const guard = (...args) =>
				publicationCheck(
					[
						"--root",
						market,
						"--commit-and-push",
						"--remote",
						"origin",
						"--target",
						repo,
						"--base",
						base,
						"--release",
						tag,
						"--source",
						revision,
						"--notes-file",
						body,
						...assets.flatMap((a) => ["--attachment", join(directory, a.name)]),
						...(options.reviewed ? ["--reviewed", options.reviewed] : []),
						...args,
					],
					options.distribution
						? {
								approval: options.distribution,
								hashes: assets.map((a) => a.sha256),
								tree: preview.tree,
							}
						: undefined,
				);
			let checked;
			if (staged) {
				assert(remote("marketplace") === base, "Marketplace moved");
				const stamp = `${Math.floor(statSync(directory).birthtimeMs / 1000)} +0000`;
				process.env.GIT_AUTHOR_DATE = stamp;
				process.env.GIT_COMMITTER_DATE = stamp;
				git("-C", market, "read-tree", preview.tree);
				try {
					checked = await guard("--staged", "--message-file", message);
				} finally {
					git("-C", market, "read-tree", "HEAD");
				}
				refresh();
				marketplace("--local");
			}
			const head = git("-C", market, "rev-parse", "HEAD");
			if (checked)
				assert(head === checked.expectedHead, "Marketplace commit changed");
			await guard("--head", head);
			refresh();
			assert(
				git("-C", market, "rev-parse", "HEAD^{tree}") === preview.tree &&
					marketplace("--publish").head === head,
				"Marketplace publication changed",
			);
		}
		assert(
			remote("marketplace") === git("-C", market, "rev-parse", "HEAD") &&
				git("-C", market, "rev-parse", "HEAD^{tree}") === preview.tree,
			"Published marketplace does not match the reviewed tree",
		);
		report("marketplace", "verified", { tree: preview.tree });
	}

	async function publicAssets(assets) {
		for (const { name, sha256 } of assets) {
			const bytes = await download(
				`https://github.com/${repo}/releases/download/${tag}/${name}`,
			);
			if (!bytes) return { status: "propagating" };
			assert(hash(bytes) === sha256, "Unexpected public release download");
		}
		return { status: "verified", value: true };
	}

	function hosts() {
		for (const host of ["codex", "plugin"]) {
			run("python3", ["-B", `tests/${host}_smoke.py`, "--public-marketplace"]);
			report(host === "plugin" ? "claude" : "codex", "installed");
		}
	}

	function cleanup() {
		if (stagedDist) rmSync(dist, { recursive: true });
	}
	return { cleanup, distribution, hosts, publicAssets };
}

export function verifyNpm({ version, revision }, directory) {
	const name = npmPackage;
	const url = "https://registry.npmjs.org/";
	const tarball = `${url + name}/-/umpire-${version}.tgz`;
	const file = join(directory, `umpire-npm-${version}.tgz`);
	async function registry({ metadataOnly = false } = {}) {
		const raw = await download(`${url}@tomastech%2fumpire`);
		assert(raw, "Cannot read npm package history");
		const info = JSON.parse(raw);
		const pkg = info.versions[version];
		if (!pkg) return { status: "waiting-for-version" };
		const expected = readFileSync(file);
		const integrity = `sha512-${createHash("sha512").update(expected).digest("base64")}`;
		assert(
			pkg.name === name &&
				pkg.version === version &&
				pkg.dist.integrity === integrity &&
				pkg.dist.tarball === tarball,
			"Published npm artifact differs from GitHub",
		);
		if (metadataOnly) return { status: "present" };
		if (info["dist-tags"].latest !== version)
			return { status: "waiting-for-latest" };
		const bytes = await download(tarball);
		if (!bytes) return { status: "waiting-for-download" };
		assert(bytes.equals(expected), "npm byte comparison failed");
		return { status: "matched", value: true };
	}
	function install(runId) {
		const cwd = mkdtempSync(join(tmpdir(), "umpire-install-"));
		try {
			const env = {
				HOME: cwd,
				npm_config_cache: join(cwd, "cache"),
				npm_config_ignore_scripts: "true",
				npm_config_registry: url,
				PATH: process.env.PATH,
			};
			const run = (tool, ...args) =>
				command(tool, args, { cwd, env, timeout: 180000 }).trim();
			writeFileSync(
				join(cwd, "package.json"),
				'{"private":true,"name":"release-check","version":"0.0.0"}',
			);
			run(
				"npm",
				"install",
				"--include=optional",
				"--no-audit",
				"--no-fund",
				`${name}@${version}`,
			);
			const audit = JSON.parse(
				run("npm", "audit", "signatures", "--json", "--include-attestations"),
			);
			const installed = audit.verified?.find(
				(row) => row.name === name && row.version === version,
			);
			const envelope = installed?.attestationBundles?.find(
				(row) => row.predicateType === "https://slsa.dev/provenance/v1",
			)?.bundle.dsseEnvelope;
			assert(
				envelope,
				"Expected verified npm provenance. Check npm CLI attestation support.",
			);
			const { subject, predicate } = JSON.parse(
				Buffer.from(envelope.payload, "base64").toString("utf8"),
			);
			const { externalParameters, resolvedDependencies } =
				predicate.buildDefinition;
			const sha512 = createHash("sha512")
				.update(readFileSync(file))
				.digest("hex");
			assert(
				subject.some((s) => s.digest.sha512 === sha512) &&
					externalParameters.workflow.path === ".github/workflows/npm.yml" &&
					externalParameters.workflow.ref === "refs/heads/main" &&
					externalParameters.workflow.repository ===
						`https://github.com/${repo}` &&
					resolvedDependencies.some((d) => d.digest.gitCommit === revision) &&
					predicate.runDetails.metadata.invocationId.startsWith(
						`https://github.com/${repo}/actions/runs/${runId}/attempts/`,
					),
				"npm provenance does not match the reviewed workflow, source and archive",
			);
			assert(
				run("npx", "--offline", "--yes", `${name}@${version}`, "--version") ===
					version,
				"Fresh npm install reported the wrong version",
			);
		} finally {
			rmSync(cwd, { force: true, recursive: true });
		}
	}
	return { install, registry };
}
