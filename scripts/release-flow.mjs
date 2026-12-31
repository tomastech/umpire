import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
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
import { releaseArea } from "../runtime/delivery/project-release.mjs";
import {
	assertPublishable,
	PublicationError,
	requiresPublicationReview,
} from "../runtime/publication.ts";
import { archiveNames } from "../runtime/publication-git.ts";
import {
	checkImages,
	command,
	distribution,
	distributionPreview,
	npmPackage,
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

const started = performance.now();
function progress(stage, status, details = {}) {
	console.log(
		JSON.stringify({
			at: new Date().toISOString(),
			elapsedMs: Math.round(performance.now() - started),
			stage,
			status,
			...details,
		}),
	);
}

export async function poll(plan, stage, read, report = progress, heartbeat) {
	const start = performance.now();
	const end = start + plan.timeoutSeconds * 1000;
	for (;;) {
		const { status, value, ...details } = await read();
		report(stage, status, {
			...details,
			stageElapsedMs: Math.round(performance.now() - start),
		});
		if (value !== undefined) return value;
		const left = end - performance.now();
		assert(left > 0, `${stage} timed out. Resume with the same template.`);
		await sleep(Math.min(left, plan.pollSeconds * 1000));
		heartbeat?.();
	}
}

export function npmDeployment(read, run, url) {
	const pending = read(`actions/runs/${run.id}/pending_deployments`);
	if (!Array.isArray(pending)) return { status: "deployment-unconfirmed" };
	if (
		pending.length === 1 &&
		pending[0]?.environment?.name === "npm" &&
		Array.isArray(pending[0].reviewers) &&
		pending[0].reviewers.length
	)
		return { environment: "npm", status: "waiting-for-review" };
	if (pending.length || run.status === "waiting")
		return { status: "deployment-unconfirmed" };
	const deployments = read(
		`deployments?sha=${run.head_sha}&environment=npm&per_page=2`,
	);
	if (!deployments.length) return { status: run.status };
	const [deployment] = deployments;
	if (
		deployments.length !== 1 ||
		!Number.isSafeInteger(deployment.id) ||
		deployment.environment !== "npm" ||
		deployment.sha !== run.head_sha
	)
		return { status: "deployment-unconfirmed" };
	const [latest] = read(`deployments/${deployment.id}/statuses?per_page=1`);
	if (
		latest?.state === "queued" &&
		(latest.log_url === url || latest.log_url?.startsWith(`${url}/`))
	)
		return { status: "queued" };
	return { status: "deployment-unconfirmed" };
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
	async function record(run) {
		if (name !== "npm" || !client.recordReview) return {};
		try {
			const requestId = await client.recordReview(run);
			return requestId ? { attempt: run.run_attempt, requestId } : {};
		} catch {
			return { requestUnavailable: true };
		}
	}
	return poll(
		plan,
		name,
		async () => {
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
				const details = await record(run);
				assert(
					run.conclusion === "success",
					`${name} did not pass. Inspect ${url} before retrying. Check npm before any publication retry.`,
				);
				return { ...details, status: "success", url, value: id };
			}
			if (
				name === "npm" &&
				client.deployment &&
				["waiting", "queued", "pending"].includes(run.status)
			) {
				const details = {
					resume: `--npm-run ${id}`,
					runStatus: run.status,
					url,
				};
				try {
					const observed = client.deployment(client.api, run, url);
					const next =
						observed.status === "waiting-for-review"
							? "Request the protected environment review at the run URL."
							: observed.status === "deployment-unconfirmed"
								? "Inspect deployment status at the run URL. Keep the same run."
								: "Continue monitoring this run.";
					const request =
						observed.status === "waiting-for-review" &&
						observed.environment === "npm"
							? await record(run)
							: {};
					return { ...observed, ...details, ...request, next };
				} catch {
					return {
						...details,
						reason: "Check deployment read access and the run URL.",
						status: "deployment-unconfirmed",
					};
				}
			}
			return {
				status: run.status === "waiting" ? "waiting-for-review" : run.status,
				url,
			};
		},
		client.report,
		client.heartbeat,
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
	const assets = archiveNames(plan.version).map((name) => {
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

export function releaseEvidence(plan, client, id, assets) {
	const run = client.api(`actions/runs/${id}`);
	assert(
		run.id === id &&
			run.head_sha === plan.revision &&
			run.status === "completed" &&
			run.conclusion === "success" &&
			Number.isSafeInteger(run.run_attempt) &&
			run.run_attempt > 0,
		"Release workflow changed",
	);
	const digest = createHash("sha256")
		.update(
			assets.map(({ name, sha256 }) => `${sha256}  dist/${name}\n`).join(""),
		)
		.digest("hex");
	const prefix = `distribution-${plan.revision}-${run.run_attempt}-`;
	const { artifacts, total_count } = client.api(
		`actions/runs/${id}/artifacts?per_page=100`,
	);
	const candidates = artifacts.filter((a) => a.name.startsWith(prefix));
	const tree = candidates[0]?.name.split("-").at(-1);
	const origin = candidates[0]?.name.slice(prefix.length).split("-")[0];
	assert(
		total_count === artifacts.length &&
			candidates.length === 1 &&
			/^[0-9a-f]{40}$/.test(tree) &&
			candidates[0].expired === false &&
			(origin === "generated" || origin === "recovered") &&
			candidates[0].name === `${prefix}${origin}-${digest}-${tree}` &&
			candidates[0].workflow_run.id === id &&
			candidates[0].workflow_run.head_sha === plan.revision,
		"Missing or conflicting release archive evidence. Inspect the selected workflow attempt.",
	);
	return { attempt: run.run_attempt, digest, id, origin, tree };
}

export function checkMain(revision, read, published) {
	const tip = read("git/ref/heads/main").object.sha;
	if (tip === revision) return;
	assert(
		published && /^[0-9a-f]{40}$/.test(tip),
		"main moved. New dispatches require the reviewed commit on main for provenance. Resume only an existing exact run.",
	);
	const comparison = read(`compare/${revision}...${tip}?per_page=1`);
	assert(
		comparison.status === "ahead" &&
			comparison.merge_base_commit?.sha === revision,
		"Published revision is no longer on main",
	);
}

export async function deliver(plan, options, client) {
	const { tag, revision, bump, notes } = plan;
	const { through, reviewed, npm } = options;
	const checkTarget = (published) => {
		client.main(published);
		if (published) {
			assert(
				client.api(`git/ref/tags/${tag}`).object.sha === revision &&
					client.api("releases/latest").id === release.id,
				"Check the published tag and latest stable release",
			);
			return;
		}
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
	await workflow(plan, client, "verify", "push");
	let release = client.release();
	checkTarget(release?.draft === false);
	const approved = options.distribution && release?.draft !== false;
	if (approved && (!release || release.body !== notes))
		assert(
			options.distribution === client.distributionPreview().digest,
			"Distribution approval changed. Review the selected release plan.",
		);
	let generated;
	const run = await workflow(
		plan,
		client,
		"release",
		"workflow_dispatch",
		release
			? undefined
			: () => {
					generated = client.generated(options.generated);
					return {
						bump,
						revision,
						...(options.generated ? { reviewed: options.generated } : {}),
					};
				},
	);
	release ??= client.release();
	assert(release, "Draft did not appear at the requested tag");
	const assets = inspectRelease(plan, release);
	const proof = releaseEvidence(plan, client, run, assets);
	if (approved && proof.origin !== "generated")
		throw new PublicationError(
			"Recovered archives require exact review. Resume without --distribution.",
		);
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
		checkTarget(!draft);
	};
	const identity = { tag_name: tag, target_commitish: revision };
	if (release.body !== notes) {
		assert(
			release.draft,
			"Published notes differ. Refusing to edit a public release.",
		);
		const target = `${repo}/releases/${release.id}`;
		const previous = createHash("sha256")
			.update(release.body ?? "")
			.digest("hex");
		if (
			!approved ||
			(release.body ?? "").trimEnd() !==
				(generated ?? client.generated(options.generated)).trimEnd()
		)
			assertPublishable({ notes, previous, target }, reviewed, true);
		refresh(true);
		client.api(`releases/${release.id}`, "PATCH", { ...identity, body: notes });
		release = { ...release, body: notes };
	}
	refresh(release.draft);
	client.report("draft", "checked", {
		assets,
		directory: client.directory,
		proof,
		revision,
		tag,
	});
	if (through === "draft") return;
	await client.distribution(assets, release, () => refresh(true), proof);
	if (release.draft) {
		refresh(true);
		client.api(`releases/${release.id}`, "PATCH", {
			...identity,
			draft: false,
			make_latest: "true",
		});
	}
	refresh(false);
	const receipt = join(client.directory, "github-verified");
	const evidence = createHash("sha256")
		.update(
			JSON.stringify({
				assets,
				notes,
				proof,
				release: release.id,
				revision,
				tag,
			}),
		)
		.digest("hex");
	const verifyDownloads = options["verify-downloads"];
	if (!verifyDownloads) client.report("downloads", "skipped", { tag });
	else if (!existsSync(receipt) || readFileSync(receipt, "utf8") !== evidence) {
		await poll(
			plan,
			"downloads",
			() => client.publicAssets(assets),
			client.report,
			client.heartbeat,
		);
		await client.hosts();
		writeFileSync(receipt, evidence, { mode: 0o600 });
	} else client.report("github", "reused", { revision, tag });
	const archive = assets[2];
	client.report("github", "verified", {
		npm: {
			distTag: "latest",
			file: archive.name,
			package: npmPackage,
			sha256: archive.sha256,
			version: plan.version,
			workflow: ".github/workflows/npm.yml",
		},
		revision,
		tag,
	});
	const budget = () => workflow(plan, client, "hotfix-budget", "release");
	if (through === "github") {
		await budget();
		return;
	}
	const waiting =
		(await client.registry({ metadataOnly: true })).status ===
		"waiting-for-version";
	const npmRun = await workflow(
		plan,
		client,
		"npm",
		"workflow_dispatch",
		waiting
			? () => {
					if (npm !== archive.sha256) {
						client.main();
						throw new PublicationError(
							`Obtain separate npm publication approval for ${tag} and supply --npm ${archive.sha256}`,
						);
					}
					refresh(false);
					return { sha256: npm, tag };
				}
			: undefined,
	);
	await budget();
	refresh(false);
	if (!verifyDownloads) {
		client.report("registry", "skipped", { tag });
		return;
	}
	await poll(
		plan,
		"registry",
		client.registry,
		client.report,
		client.heartbeat,
	);
	await client.install(npmRun);
	client.report("npm", "verified", { sha256: archive.sha256, tag });
}

export function releaseOwner(invoke = command, now = Date.now) {
	return releaseArea(
		{ remote: "origin", repo },
		"scripts/claim.mjs",
		invoke,
		now,
	);
}

async function main() {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		options: {
			apply: { type: "boolean" },
			distribution: { type: "string" },
			generated: { type: "string" },
			npm: { type: "string" },
			"npm-run": { type: "string" },
			"preview-distribution": { type: "boolean" },
			"release-run": { type: "string" },
			reviewed: { multiple: true, type: "string" },
			through: { default: "npm", type: "string" },
			"verify-downloads": { type: "boolean" },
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
			!(values.apply && values["preview-distribution"]) &&
			[...reviews, values.npm, values.generated, values.distribution].every(
				(v) => v === undefined || digest.test(v),
			),
		"Use TEMPLATE [--preview-distribution | --apply] [--through draft|github|npm] [--verify-downloads] [--distribution DIGEST] [--reviewed DIGEST] [--generated DIGEST] [--npm SHA256] [--release-run ID] [--npm-run ID]",
	);
	const plan = template(JSON.parse(readFileSync(positionals[0], "utf8")));
	const { revision, tag } = plan;
	progress("plan", values.apply ? "starting" : "preview", {
		repo,
		revision,
		tag,
		through: values.through,
		verifyDownloads: Boolean(values["verify-downloads"]),
	});
	if (!values.apply && !values["preview-distribution"]) return;
	source(plan);
	if (values["preview-distribution"])
		return progress("distribution", "preview", distributionPreview(plan));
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
	const main = (published) => checkMain(revision, api, published);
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
		if (result.status === 0) return result.stdout;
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
				if (method === "POST")
					progress(
						path.includes("/npm.yml/") ? "npm" : "release",
						"dispatching",
					);
				return api(path, method, payload);
			},
			claim: owner.check,
			deployment: npmDeployment,
			directory,
			generated,
			heartbeat: owner.heartbeat,
			main,
			async recordReview(run) {
				if (run.status !== "completed") {
					const latest = api(`actions/runs/${run.id}`);
					assert(
						latest.id === run.id &&
							latest.run_attempt === run.run_attempt &&
							latest.head_sha === run.head_sha &&
							latest.repository.full_name === repo &&
							latest.status !== "completed",
					);
				}
				const { recordNpmReview } = await import("../runtime/user-actions.ts");
				return recordNpmReview(process.cwd(), repo, run);
			},
			release,
			report(...args) {
				owner.heartbeat();
				progress(...args);
			},
			selected: { npm: values["npm-run"], release: values["release-run"] },
			...artifacts,
			...npm,
			distribution(assets, release, refresh, proof) {
				return artifacts.distribution(
					assets,
					release,
					() => {
						owner.check();
						refresh();
					},
					proof,
				);
			},
			distributionPreview: () => distributionPreview(plan),
		});
	} finally {
		try {
			owner.close();
		} finally {
			unlinkSync(lock);
			artifacts.cleanup();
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
