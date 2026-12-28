import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import { z } from "zod";
import {
	assertPublishable,
	PublicationError,
	requiresPublicationReview,
} from "../runtime/publication.ts";
import {
	checkImages,
	command,
	distribution,
	source,
	verifyNpm,
} from "./release-flow/distribution.mjs";

const repo = "tomastech/umpire";
const digest = /^[a-f0-9]{64}$/;
const schema = z.strictObject({
	bump: z.enum(["patch", "minor", "major"]),
	notes: z.array(z.string()).min(1),
	pollSeconds: z.int().min(5).max(120).default(15),
	revision: z.string().regex(/^[a-f0-9]{40}$/),
	timeoutSeconds: z.int().min(30).max(7200).default(2700),
	version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/),
});

export function template(input) {
	const parsed = schema.safeParse(input);
	assert(
		parsed.success,
		"Fill in a stable version, bump, full revision and Markdown lines. See scripts/templates/release.json.",
	);
	const data = parsed.data;
	const notes = data.notes
		.join("\n")
		.replaceAll("{{revision}}", data.revision)
		.replaceAll("{{version}}", data.version);
	requiresPublicationReview(notes);
	assert(
		notes.trim() &&
			!notes.includes("{{") &&
			!/[\r\0\uFFFD]/.test(notes) &&
			notes.length <= 125000,
		"Check release text and placeholders",
	);
	return { ...data, notes, tag: `v${data.version}` };
}

function api(path, method = "GET", body) {
	const args = [
		"api",
		"--hostname",
		"github.com",
		"-H",
		"X-GitHub-Api-Version: 2026-03-10",
		`repos/${repo}/${path}`,
		"--method",
		method,
	];
	if (body) args.push("--input", "-");
	if (path === "releases?per_page=100") args.push("--paginate", "--slurp");
	return JSON.parse(command("gh", args, { input: JSON.stringify(body) }));
}

function progress(stage, status, details = {}) {
	console.log(JSON.stringify({ stage, status, ...details }));
}

export async function poll(plan, stage, read, report = progress) {
	const end = Date.now() + plan.timeoutSeconds * 1000;
	for (;;) {
		const { status, value, ...details } = await read();
		report(stage, status, details);
		if (value !== undefined) return value;
		const left = end - Date.now();
		assert(left > 0, `${stage} timed out. Resume with the same template.`);
		await sleep(Math.min(left, plan.pollSeconds * 1000));
	}
}

// Claim before POST. An interrupted or ambiguous response must never queue the same publication twice.
export async function workflow(plan, client, name, event, inputs) {
	const { revision, tag } = plan;
	const path = `actions/workflows/${name}.yml`;
	const ref = event === "release" ? tag : "main";
	const receipt = join(client.directory, `${name}.dispatch`);
	let saved = existsSync(receipt)
		? readFileSync(receipt, "utf8").split("\n")[1]
		: undefined;
	let id = client.selected?.[name] ?? saved;
	if (id !== undefined) {
		assert(
			/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)),
			"Expected a GitHub Actions run number",
		);
		id = Number(id);
	}
	const remember = (runId) => {
		saved = String(runId);
		writeFileSync(receipt, `${revision}\n${saved}`, { mode: 0o600 });
	};
	const query = `${path}/runs?event=${event}&head_sha=${revision}&branch=${ref}&per_page=2`;
	return poll(
		plan,
		name,
		() => {
			let run;
			if (id) run = client.api(`actions/runs/${id}`);
			else {
				const { workflow_runs: runs, total_count: count } = client.api(query);
				assert(
					count === runs.length && count <= 1,
					"Ambiguous workflow history. Inspect Actions and select the intended run.",
				);
				[run] = runs;
				if (!run && inputs && !existsSync(receipt)) {
					const payload = inputs();
					client.claim?.();
					client.main();
					writeFileSync(receipt, revision, { flag: "wx", mode: 0o600 });
					const result = client.api(`${path}/dispatches`, "POST", {
						inputs: payload,
						ref,
					});
					assert(
						Number.isSafeInteger(result.workflow_run_id),
						"Check GitHub Actions for the submitted workflow.",
					);
					id = result.workflow_run_id;
					remember(id);
					run = client.api(`actions/runs/${id}`);
				}
				if (!run)
					return {
						status: existsSync(receipt) ? "confirming-dispatch" : "queued",
					};
			}
			assert(
				Number.isSafeInteger(run.id) &&
					(!id || run.id === id) &&
					run.path === `.github/workflows/${name}.yml` &&
					run.event === event &&
					run.head_sha === revision &&
					run.head_branch === ref &&
					run.repository.full_name === repo &&
					run.head_repository.full_name === repo,
				"Unexpected workflow or revision",
			);
			if (event === "workflow_dispatch" && saved !== String(run.id))
				remember(run.id);
			id = run.id;
			const url = `https://github.com/${repo}/actions/runs/${id}`;
			if (run.status === "completed") {
				assert(
					run.conclusion === "success",
					`${name} did not pass. Inspect ${url} before retrying. Check npm before any publication retry.`,
				);
				return { status: "success", url, value: id };
			}
			return {
				status: run.status === "waiting" ? "waiting-for-review" : run.status,
				url,
			};
		},
		client.report,
	);
}

export function inspectRelease(plan, release) {
	assert(
		Number.isSafeInteger(release.id) &&
			release.target_commitish === plan.revision &&
			release.tag_name === plan.tag &&
			release.name === `Umpire ${plan.version}` &&
			release.prerelease === false &&
			typeof release.draft === "boolean",
		"Release identity changed",
	);
	const assets = ["", "marketplace-", "npm-"].map((prefix) => {
		const name = `umpire-${prefix}${plan.version}.tgz`;
		const asset = release.assets.find((a) => a.name === name);
		assert(
			asset?.state === "uploaded" &&
				Number.isSafeInteger(asset.id) &&
				asset.size > 0 &&
				asset.size <= 16 * 1024 * 1024 &&
				/^sha256:[a-f0-9]{64}$/.test(asset.digest),
			`Check the uploaded archive ${name}`,
		);
		return { id: asset.id, name, sha256: asset.digest.slice(7) };
	});
	assert(
		release.assets.length === assets.length,
		"Unexpected release attachments",
	);
	return assets;
}

export async function deliver(plan, options, client) {
	const { tag, revision, bump, notes } = plan;
	const { through, reviewed, npm } = options;
	const checkTarget = () => {
		client.main();
		const refs = client.api(`git/matching-refs/tags/${tag}`);
		assert(
			refs.every(
				({ ref, object }) =>
					ref !== `refs/tags/${tag}` ||
					(object.type === "commit" && object.sha === revision),
			),
			"Tag conflicts with the approved revision",
		);
	};
	checkTarget();
	await workflow(plan, client, "verify", "push");
	let release = client.release();
	if (!release) {
		await workflow(plan, client, "release", "workflow_dispatch", () => {
			client.generated(options.generated);
			return {
				bump,
				revision,
				...(options.generated ? { reviewed: options.generated } : {}),
			};
		});
		release = client.release();
	} else await workflow(plan, client, "release", "workflow_dispatch");
	assert(release, "Draft did not appear at the requested tag");
	const assets = inspectRelease(plan, release);
	const refresh = (draft) => {
		const live = client.release(release.id);
		assert(
			live &&
				live.id === release.id &&
				live.draft === draft &&
				live.body === release.body,
			"Release or notes changed. Recheck the draft.",
		);
		assert.deepEqual(
			inspectRelease(plan, live),
			assets,
			"Release assets changed",
		);
		checkTarget();
	};
	if (release.body !== notes) {
		assert(
			release.draft,
			"Published notes differ. Refusing to edit a public release.",
		);
		const target = `${repo}/releases/${release.id}`;
		const previous = createHash("sha256")
			.update(release.body ?? "")
			.digest("hex");
		assertPublishable({ notes, previous, target }, reviewed, true);
		refresh(true);
		client.api(`releases/${release.id}`, "PATCH", { body: notes });
		release = { ...release, body: notes };
		refresh(true);
	}
	client.report("draft", "checked", {
		assets,
		directory: client.directory,
		revision,
		tag,
	});
	await client.distribution(assets, release, () => refresh(true));
	if (through === "draft") return;
	if (release.draft) {
		refresh(true);
		client.api(`releases/${release.id}`, "PATCH", {
			draft: false,
			make_latest: "true",
		});
	}
	refresh(false);
	assert(
		client.api(`git/ref/tags/${tag}`).object.sha === revision &&
			client.api("releases/latest").id === release.id,
		"Check the published tag and latest stable release",
	);
	await poll(
		plan,
		"downloads",
		() => client.publicAssets(assets),
		client.report,
	);
	await client.hosts();
	client.report("github", "verified", { revision, tag });
	await workflow(plan, client, "hotfix-budget", "release");
	if (through === "github") return;
	const archive = assets[2];
	const waiting = (await client.registry()).status === "waiting-for-version";
	const npmRun = await workflow(
		plan,
		client,
		"npm",
		"workflow_dispatch",
		waiting
			? () => {
					if (npm !== archive.sha256)
						throw new PublicationError(
							`Obtain separate npm publication approval for ${tag} and supply --npm ${archive.sha256}`,
						);
					refresh(false);
					return { sha256: npm, tag };
				}
			: undefined,
	);
	await poll(plan, "registry", client.registry, client.report);
	await client.install(npmRun);
	client.report("npm", "verified", { sha256: archive.sha256, tag });
}

// Serialize release writers in different clones. Use the same area as the
// version PR and recheck ownership before every external change.
export function releaseOwner(invoke = command, now = Date.now) {
	const resource = `area-${createHash("sha256").update("release").digest("hex")}`;
	const run = randomUUID();
	let active;
	const call = (action, ...args) =>
		JSON.parse(
			invoke("python3", [
				"-B",
				"scripts/claim.py",
				action,
				"--remote",
				"origin",
				"--resource",
				resource,
				"--run",
				run,
				...args,
			]),
		);
	function check() {
		const observed = active
			? call("status")
			: call("acquire", "--project", repo, "--scope", "release");
		assert(
			observed?.state === "active" &&
				observed.resource === resource &&
				observed.run === run &&
				/^[a-f0-9]{40}$/.test(observed.token) &&
				(!active || Object.is(active.token, observed.token)) &&
				!observed.expired &&
				Date.parse(observed.expires_at) > now(),
			"Check release ownership before resuming.",
		);
		active = observed;
		if (Date.parse(active.expires_at) - now() < 360000) {
			const renewed = call("renew", "--expect", active.token);
			assert(
				renewed.run === run &&
					renewed.resource === resource &&
					renewed.state === "active" &&
					Date.parse(renewed.expires_at) > now() + 360000,
				"Release claim renewal not confirmed.",
			);
			active = renewed;
		}
	}
	function heartbeat() {
		if (active && Date.parse(active.expires_at) - now() < 360000) check();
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

async function main() {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		options: {
			apply: { type: "boolean" },
			generated: { type: "string" },
			npm: { type: "string" },
			"npm-run": { type: "string" },
			"release-run": { type: "string" },
			reviewed: { multiple: true, type: "string" },
			through: { default: "npm", type: "string" },
		},
	});
	const reviews = values.reviewed ?? [];
	assert(
		positionals.length === 1 &&
			["draft", "github", "npm"].includes(values.through) &&
			[values["npm-run"], values["release-run"]].every(
				(id) =>
					id === undefined ||
					(/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id))),
			) &&
			[...reviews, values.npm, values.generated].every(
				(v) => v === undefined || digest.test(v),
			),
		"Use TEMPLATE [--apply] [--through draft|github|npm] [--reviewed DIGEST] [--generated DIGEST] [--npm SHA256] [--release-run ID] [--npm-run ID]",
	);
	const plan = template(JSON.parse(readFileSync(positionals[0], "utf8")));
	const { revision, tag } = plan;
	progress("plan", values.apply ? "starting" : "preview", {
		repo,
		revision,
		tag,
		through: values.through,
	});
	if (!values.apply) return;
	source(plan);
	await checkImages(plan);
	const directory = join(
		command("git", [
			"rev-parse",
			"--path-format=absolute",
			"--git-common-dir",
		]).trim(),
		"umpire-release",
		revision,
	);
	mkdirSync(directory, { mode: 0o700, recursive: true });
	const options = { ...values, reviewed: reviews.join(",") || undefined };
	const main = () =>
		assert(
			api("git/ref/heads/main").object.sha === revision,
			"main moved. Stop and compare the selected revision.",
		);
	const release = (id) => {
		if (id) return api(`releases/${id}`);
		const results = api("releases?per_page=100")
			.flat()
			.filter((row) => row.tag_name === tag);
		assert(results.length <= 1, "Multiple releases for this tag");
		return results[0];
	};
	const generated = (reviewed) => {
		const base = command("git", ["rev-parse", "HEAD^"]).trim();
		const result = spawnSync(
			"bun",
			[
				"scripts/release.mjs",
				"notes",
				base,
				...(reviewed ? ["--reviewed", reviewed] : []),
			],
			{ encoding: "utf8", timeout: 120000 },
		);
		if (result.status === 0) return;
		const hold = result.stderr?.match(/review digest ([a-f0-9]{64})/);
		if (hold)
			throw new PublicationError(
				`Review generated notes before dispatch. Once approved, use --generated ${hold[1]}`,
			);
		assert.fail(
			`Check the generated release notes with bun scripts/release.mjs notes ${base}`,
		);
	};
	const owner = releaseOwner();
	const artifacts = distribution(plan, options, directory, progress);
	const npm = verifyNpm(plan, directory);
	const lock = join(directory, "active");
	assert(
		!existsSync(lock),
		`Release already started. Inspect the active lock in ${directory}`,
	);
	writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
	try {
		progress("delivery", "monitoring", { run: owner.run });
		await deliver(plan, options, {
			api(path, method, payload) {
				if (method === "PATCH") owner.check();
				return api(path, method, payload);
			},
			claim: owner.check,
			directory,
			generated,
			main,
			release,
			report(...args) {
				owner.heartbeat();
				progress(...args);
			},
			selected: { npm: values["npm-run"], release: values["release-run"] },
			...artifacts,
			...npm,
			distribution(assets, release, refresh) {
				return artifacts.distribution(assets, release, () => {
					owner.check();
					refresh();
				});
			},
		});
	} finally {
		try {
			owner.close();
		} finally {
			unlinkSync(lock);
		}
	}
	progress(values.through, "complete", { revision, tag });
}

if (import.meta.main)
	main().catch((error) => {
		const held =
			error instanceof PublicationError &&
			!error.message.includes("Publication blocked");
		const message =
			error instanceof PublicationError ||
			error instanceof assert.AssertionError
				? error.message
				: "Check the template, credentials, network and local tools. Resume with the same inputs.";
		progress("release", held ? "approval-required" : "failed", { message });
		process.exitCode = held ? 2 : 1;
	});
