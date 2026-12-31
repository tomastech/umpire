import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
	existsSync,
	mkdtempSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { z } from "zod";
import { matchesGitHubRemote } from "../github-remote.ts";
import { readBoundedBytes, readBoundedText } from "../project-profile.ts";
import { requiresPublicationReview } from "../publication.ts";

const sha = z.string().regex(/^[a-f0-9]{40}$/);

// Serialize release writers in different clones. Use the same area as the
// version PR and recheck ownership before every external change.
export function releaseArea({ repo, remote }, helper, invoke, now = Date.now) {
	const resource = `area-${createHash("sha256").update("release").digest("hex")}`;
	const run = randomUUID();
	let active;
	const call = (action, ...args) =>
		JSON.parse(
			invoke("bun", [
				"--no-env-file",
				helper,
				action,
				"--remote",
				remote,
				"--resource",
				resource,
				"--run",
				run,
				...args,
			]),
		);
	const renewalDue = () =>
		active && Date.parse(active.expires_at) - now() <= 12 * 60_000;
	const isActive = (record) =>
		record?.state === "active" &&
		record.resource === resource &&
		record.run === run &&
		sha.safeParse(record.token).success &&
		record.expired === false &&
		Date.parse(record.expires_at) > now();
	function check() {
		const observed = active
			? call("status")
			: call("acquire", "--project", repo, "--scope", "release");
		assert(
			isActive(observed) &&
				(!active || Object.is(active.token, observed.token)),
			"Check release ownership before resuming.",
		);
		active = observed;
		if (renewalDue()) {
			const expiry = Date.parse(active.expires_at);
			const renewed = call("renew", "--expect", active.token);
			assert(
				isActive(renewed) &&
					renewed.token !== active.token &&
					Date.parse(renewed.expires_at) > expiry,
				"Release claim renewal not confirmed.",
			);
			active = renewed;
			assert(
				now() < expiry && !renewalDue(),
				"Release claim renewal was late. Recheck ownership.",
			);
		}
	}
	function heartbeat() {
		if (renewalDue()) check();
	}
	function close() {
		if (!active) return;
		const done = call("release", "--expect", active.token);
		assert(
			done?.run === run &&
				done.resource === resource &&
				done.state === "released",
			"Check the release claim before retrying.",
		);
		active = undefined;
	}
	return { check, close, heartbeat, run };
}

const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const digest = /^[a-f0-9]{64}$/;
const ref = z
	.string()
	.regex(/^[A-Za-z0-9][A-Za-z0-9_./-]{0,179}$/)
	.refine(
		(name) =>
			!name.includes("..") &&
			name
				.split("/")
				.every(
					(p) =>
						p && !p.startsWith(".") && !p.endsWith(".") && !p.endsWith(".lock"),
				),
	);
const schema = z.strictObject({
	assets: z
		.array(z.strictObject({ path: ref, sha256: z.string().regex(digest) }))
		.max(32)
		.default([]),
	baseBranch: ref,
	notes: z.array(z.string()).min(1),
	pollSeconds: z.int().min(5).max(120).default(15),
	repo: z.string(),
	revision: sha,
	tag: ref,
	timeoutSeconds: z.int().min(5).max(7200).default(1800),
	title: z
		.string()
		.trim()
		.min(1)
		.max(240)
		.regex(/^[^\r\n\0]+$/),
});

export function projectReleaseTemplate(input, profile) {
	const parsed = schema.safeParse(input);
	assert(
		parsed.success,
		"Check the release template fields, tag, full revision and asset paths and digests.",
	);
	const plan = parsed.data;
	assert(
		plan.tag !== "vX.Y.Z" &&
			plan.title !== "Release title" &&
			plan.notes[0] !== "Describe what changed.",
		"Complete the release starter before applying it.",
	);
	assert(
		plan.repo === profile.repo && plan.baseBranch === profile.baseBranch,
		"Release destination does not match project setup.",
	);
	const body = plan.notes
		.join("\n")
		.replaceAll("{{tag}}", plan.tag)
		.replaceAll("{{revision}}", plan.revision);
	assert(
		body.trim() &&
			body.length <= 125000 &&
			!/[\r\0\uFFFD]/.test(body) &&
			!body.includes("{{"),
		"Use nonempty Markdown and supported placeholders.",
	);
	const names = plan.assets.map((a) => basename(a.path).toLowerCase());
	assert(
		new Set(names).size === names.length,
		"Duplicate release asset names.",
	);
	requiresPublicationReview([plan.title, body, names]);
	return { ...plan, body, workflows: profile.releaseWorkflows ?? [] };
}

const emit = (stage, status, details = {}) =>
	console.log(JSON.stringify({ stage, status, ...details }));
function hold(flag, value) {
	emit("release", "approval-required", { digest: value, flag });
	throw Object.assign(
		new Error(
			`Review the exact release and supply ${flag} only after operator approval.`,
		),
		{ approval: true },
	);
}
function run(tool, args, input) {
	const result = spawnSync(tool, args, {
		encoding: "utf8",
		env: { ...process.env, GH_PROMPT_DISABLED: "1", GIT_TERMINAL_PROMPT: "0" },
		input,
		maxBuffer: 32 * 1024 * 1024,
		timeout: 90000,
	});
	if (result.status !== 0) {
		if (tool === process.execPath) {
			const review = result.stderr?.match(/review digest ([a-f0-9]{64})/);
			if (review) hold("--reviewed", review[1]);
			assert.fail(
				"Publication blocked. Inspect the selected title, notes and assets privately.",
			);
		}
		assert.fail(
			`${tool} failed. Check access and read back the release before resuming.`,
		);
	}
	return result.stdout.trimEnd();
}

async function stage(plan, dir) {
	const root = realpathSync(".");
	let remaining = 64 * 1024 * 1024;
	const assets = [];
	for (const { path, sha256 } of plan.assets) {
		const source = join(root, path);
		assert(
			realpathSync(source) === source,
			"Use regular project files without symlinks.",
		);
		const bytes = await readBoundedBytes(
			source,
			Math.min(remaining, 16 * 1024 * 1024),
		);
		remaining -= bytes.length;
		assert(
			bytes.length && hash(bytes) === sha256,
			"Check the release asset size and SHA-256.",
		);
		const name = basename(path);
		const snapshot = join(dir, name);
		writeFileSync(snapshot, bytes, { flag: "wx", mode: 0o600 });
		assets.push({ name, sha256, size: bytes.length });
	}
	return assets;
}

function checkRelease(plan, release, expectedId) {
	const { revision, tag, title, body, assets } = plan;
	assert(
		Number.isSafeInteger(release.id) &&
			release.id > 0 &&
			(expectedId === undefined || release.id === expectedId) &&
			release.target_commitish === revision &&
			release.tag_name === tag &&
			release.name === title &&
			release.body === body &&
			release.prerelease === false &&
			typeof release.draft === "boolean",
		"Release ID, target, type, title or notes changed. Inspect GitHub before resuming.",
	);
	const missing = new Set(assets.map((a) => a.name));
	for (const item of release.assets) {
		const entry = assets.find((a) => a.name === item.name);
		assert(
			entry &&
				missing.delete(item.name) &&
				item.state === "uploaded" &&
				item.size === entry.size &&
				item.digest === `sha256:${entry.sha256}`,
			"Unexpected, incomplete or changed release asset.",
		);
	}
	assert(
		release.draft || !missing.size,
		"A published release is missing assets.",
	);
	return missing;
}

export async function watchRelease(plan, published, client) {
	const { tag, revision, repo, timeoutSeconds, pollSeconds } = plan;
	const pending = new Set(plan.workflows);
	const end = Date.now() + timeoutSeconds * 1000;
	while (pending.size) {
		for (const name of pending) {
			const query = new URLSearchParams({
				branch: tag,
				event: "release",
				head_sha: revision,
				per_page: "2",
			});
			const { workflow_runs: runs, total_count: count } = client.api(
				`actions/workflows/${encodeURIComponent(name)}/runs?${query}`,
			);
			assert(
				count === runs.length && count <= 1,
				"Ambiguous release workflow history.",
			);
			const [job] = runs;
			if (!job) {
				client.report(name, "queued");
				continue;
			}
			assert(
				Number.isSafeInteger(job.id) &&
					job.path === `.github/workflows/${name}` &&
					job.event === "release" &&
					job.head_branch === tag &&
					job.head_sha === revision &&
					job.repository.full_name === repo &&
					job.head_repository.full_name === repo &&
					Date.parse(job.created_at) >= Date.parse(published),
				"Unexpected workflow, tag, revision or release time.",
			);
			const url = `https://github.com/${repo}/actions/runs/${job.id}`;
			client.report(
				name,
				job.status === "completed" ? job.conclusion : job.status,
				{ url },
			);
			if (job.status === "completed") {
				assert(
					job.conclusion === "success",
					`Check the failed release workflow at ${url} before retrying.`,
				);
				pending.delete(name);
			}
		}
		if (!pending.size) return;
		assert(
			Date.now() < end,
			"Release workflow wait timed out. Resume with the same template.",
		);
		await sleep(Math.min(pollSeconds * 1000, end - Date.now()));
	}
}

export async function deliverProjectRelease(plan, options, client) {
	const { repo, baseBranch, tag, revision, title, body, assets, workflows } =
		plan;
	const { api, owner, report } = client;
	const current = (id) => {
		client.source();
		const tagRef = api(`git/matching-refs/tags/${tag}`).find(
			(row) => row.ref === `refs/tags/${tag}`,
		);
		let target = tagRef?.object;
		if (target?.type === "tag" && /^[a-f0-9]{40}$/.test(target.sha))
			target = api(`git/tags/${target.sha}`).object;
		assert(
			!tagRef || (target?.type === "commit" && target.sha === revision),
			"Release tag conflicts with the approved revision.",
		);
		let release;
		if (id !== undefined) {
			release = api(`releases/${id}`);
			checkRelease(plan, release, id);
		} else {
			const matches = api("releases?per_page=100")
				.flat()
				.filter((row) => row.tag_name === tag);
			assert(matches.length <= 1, "Several releases use this tag.");
			[release] = matches;
			if (release) checkRelease(plan, release);
		}
		const tip = api(`git/ref/heads/${baseBranch}`).object.sha;
		if (release?.draft === false) {
			assert(target, "Published tag missing.");
			if (tip !== revision) {
				assert(/^[a-f0-9]{40}$/.test(tip), "Invalid release branch tip.");
				const comparison = api(`compare/${revision}...${tip}?per_page=1`);
				assert(
					comparison.status === "ahead" &&
						comparison.merge_base_commit?.sha === revision,
					"Published revision is no longer on the release branch.",
				);
			}
		} else
			assert(
				tip === revision,
				"Remote base moved. Review the release revision.",
			);
		return release;
	};
	let release = current();
	if (!release || release.draft) {
		if (options.publish)
			assert(
				release?.draft && !checkRelease(plan, release).size,
				"Recheck the draft and assets before publishing.",
			);
		client.preflight();
		owner.check();
		const previous = release;
		release = current(previous?.id);
		assert(
			release?.id === previous?.id && release?.draft === previous?.draft,
			"Release changed while checking ownership.",
		);
		if (options.publish)
			assert(
				!checkRelease(plan, release).size,
				"Draft assets changed during approval.",
			);
		if (!release) {
			client.reserve();
			const created = api("releases", "POST", {
				body,
				draft: true,
				name: title,
				tag_name: tag,
				target_commitish: revision,
			});
			release = current();
			assert(
				release?.draft && release.id === created.id,
				"Draft creation uncertain. Read back before retrying.",
			);
		}
		const id = release.id;
		for (const name of checkRelease(plan, release)) {
			owner.check();
			release = current();
			assert(
				release?.draft && checkRelease(plan, release, id).has(name),
				"Draft changed before upload.",
			);
			client.upload(name);
			release = current(id);
			assert(
				release?.draft && !checkRelease(plan, release, id).has(name),
				"Check the uploaded release asset.",
			);
			report("asset", "verified", { name });
		}
		assert(
			!checkRelease(plan, release, id).size,
			"Draft assets changed during upload. Recheck the draft before approval.",
		);
		const approval = hash(
			JSON.stringify({
				assets,
				baseBranch,
				body,
				id,
				repo,
				revision,
				tag,
				title,
				workflows,
			}),
		);
		report("draft", "verified", {
			assets,
			digest: approval,
			id,
			revision,
			tag,
		});
		if (options.through === "draft") return;
		if (options.publish !== approval) hold("--publish", approval);
		owner.check();
		release = current();
		assert(
			release?.draft && !checkRelease(plan, release, id).size,
			"Draft changed before publishing.",
		);
		api(`releases/${id}`, "PATCH", { draft: false });
		release = current(id);
		assert(
			release?.draft === false && release.id === id,
			"Publication uncertain. Read back before retrying.",
		);
	}
	owner.close();
	report("publish", "verified", { id: release.id, revision, tag });
	if (options.through === "publish") {
		await watchRelease(plan, release.published_at, client);
		const verified = current(release.id);
		assert(
			verified?.id === release.id && !verified.draft,
			"Published release changed during verification.",
		);
	}
}

export async function projectRelease(
	args,
	profile,
	scriptsDir,
	permissions = {},
) {
	const { values, positionals } = parseArgs({
		allowPositionals: true,
		args,
		options: {
			apply: { type: "boolean" },
			publish: { type: "string" },
			reviewed: { multiple: true, type: "string" },
			through: { default: "draft", type: "string" },
		},
	});
	const reviews = values.reviewed ?? [];
	assert(
		positionals.length === 1 &&
			["draft", "publish"].includes(values.through) &&
			(!values.publish || values.through === "publish") &&
			[...reviews, values.publish].every(
				(v) => v === undefined || digest.test(v),
			),
		"Use flow release FILE [--apply] [--through draft|publish] [--reviewed DIGEST] [--publish DIGEST].",
	);
	const plan = projectReleaseTemplate(
		JSON.parse(await readBoundedText(resolve(positionals[0]), 1024 * 1024)),
		profile,
	);
	const { repo, tag, revision, baseBranch, workflows } = plan;
	const dir = mkdtempSync(join(tmpdir(), "umpire-release-"));
	const owner = releaseArea(profile, join(scriptsDir, "claim.mjs"), run);
	try {
		plan.assets = await stage(plan, dir);
		emit("release", values.apply ? "starting" : "preview", {
			assets: plan.assets,
			baseBranch,
			repo,
			revision,
			tag,
			workflows,
		});
		if (!values.apply) return;
		await permissions.confirm?.();
		const git = (...args) => run("git", args);
		const remote = profile.remote;
		const client = {
			api(path, method = "GET", payload) {
				if (method !== "GET") permissions.guard?.();
				return JSON.parse(
					run(
						"gh",
						[
							"api",
							"--hostname",
							"github.com",
							"--method",
							method,
							`repos/${repo}/${path}`,
							...(payload ? ["--input", "-"] : []),
							...(path === "releases?per_page=100"
								? ["--paginate", "--slurp"]
								: []),
						],
						JSON.stringify(payload),
					),
				);
			},
			owner,
			preflight() {
				const text = join(dir, ".release");
				writeFileSync(text, `${plan.title}\n\n${plan.body}`, { mode: 0o600 });
				const result = run(process.execPath, [
					...(process.versions.bun ? ["--no-env-file"] : []),
					resolve(process.argv[1]),
					"publication-check",
					"--target",
					`${repo} releases ${tag} ${revision}`,
					"--message-file",
					text,
					...plan.assets.flatMap((a) => ["--attachment", join(dir, a.name)]),
					...(reviews.length ? ["--reviewed", reviews.join(",")] : []),
				]);
				assert(
					JSON.parse(result).checked === true,
					"Publication check was not confirmed.",
				);
			},
			report: emit,
			reserve() {
				const marker = join(
					git("rev-parse", "--path-format=absolute", "--git-common-dir"),
					`umpire-release-${hash(`${repo}#${tag}`)}`,
				);
				assert(
					!existsSync(marker),
					`Draft submission already attempted. Check GitHub before clearing ${marker}`,
				);
				writeFileSync(marker, revision, { flag: "wx", mode: 0o600 });
			},
			source() {
				assert(
					matchesGitHubRemote(
						repo,
						git("remote", "get-url", "--all", remote),
						git("remote", "get-url", "--push", "--all", remote),
					) &&
						git("rev-parse", "HEAD") === revision &&
						!git("status", "--porcelain"),
					"Check the selected remote and clean release checkout.",
				);
			},
			upload(name) {
				permissions.guard?.();
				run("gh", [
					"release",
					"upload",
					tag,
					join(dir, name),
					"--repo",
					`github.com/${repo}`,
				]);
			},
		};
		await deliverProjectRelease(plan, values, client);
		emit("release", "complete", {
			repo,
			revision,
			tag,
			through: values.through,
		});
	} finally {
		try {
			owner.close();
		} finally {
			rmSync(dir, { force: true, recursive: true });
		}
	}
}
