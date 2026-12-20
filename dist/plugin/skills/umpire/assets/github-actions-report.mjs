import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { inspectActionsStep } from "./github-actions-step.mjs";

const execute = promisify(execFile);
const limit = 16 * 1024 * 1024;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
function requireValue(value, message) {
	if (!value) throw new Error(message);
}
async function bytes(command, args, maxBuffer = limit) {
	return (
		await execute(command, args, {
			encoding: "buffer",
			maxBuffer,
			timeout: 30000,
		})
	).stdout;
}
function member(name) {
	requireValue(
		typeof name === "string" &&
			name.length <= 512 &&
			/^[\w./ -]+$/.test(name) &&
			name.split("/").every((s) => s && s !== "." && s !== "..") &&
			!name.startsWith("-"),
		"Select an exact relative archive member",
	);
	return name;
}
function specs(suite) {
	return [...suite.specs, ...(suite.suites ?? []).flatMap(specs)];
}
// A selected Playwright spec ID is reliable only in a single-project spec. The JSON
// reporter coalesces same-location specs from different projects under its first ID.
function firstAttempt(test) {
	return (
		test.expectedStatus === "passed" &&
		test.results.length === 1 &&
		test.results[0].retry === 0
	);
}
function pngSize(buffer) {
	requireValue(
		buffer.length >= 45 &&
			buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
			buffer.readUInt32BE(8) === 13 &&
			buffer.toString("ascii", 12, 16) === "IHDR" &&
			buffer.subarray(-8, -4).toString("ascii") === "IEND",
		"Expected a PNG image",
	);
	return [buffer.readUInt32BE(16), buffer.readUInt32BE(20)];
}
async function visualState(visual, selected, read, head, repository) {
	const { testId, width, height, actual, baseline, diff } = visual;
	const { test } = selected.find((s) => s.id === testId) ?? {};
	requireValue(
		test && [width, height].every((n) => Number.isSafeInteger(n) && n > 0),
		"Select a tested viewport",
	);
	const result = test.results[0];
	const viewports = result.attachments.filter(
		(a) =>
			a.name === (visual.viewportAttachment ?? "umpire-viewport") &&
			a.contentType === "application/json",
	);
	requireValue(
		viewports.length === 1 &&
			typeof viewports[0].body === "string" &&
			viewports[0].body.length <= 2048,
		"Missing measured browser viewport",
	);
	const viewport = JSON.parse(Buffer.from(viewports[0].body, "base64"));
	requireValue(
		viewport.width === width &&
			viewport.height === height &&
			Number.isFinite(viewport.deviceScaleFactor) &&
			viewport.deviceScaleFactor > 0,
		"Browser viewport differs from the criterion",
	);
	async function attachment(source) {
		member(source.member);
		const matches = result.attachments.filter(
			(a) => a.name === source.attachment && a.contentType === "image/png",
		);
		requireValue(
			matches.length === 1,
			"Expected one named native PNG attachment",
		);
		// The reviewed upload layout maps the reporter's original path to this ZIP entry.
		const file = matches[0].path?.replaceAll("\\", "/");
		requireValue(
			file === source.member || file?.endsWith(`/${source.member}`),
			"Attachment path differs from the archive member",
		);
		const data = await read(source.member);
		const size = pngSize(data);
		requireValue(
			size[0] === width && size[1] === height,
			"Viewport dimensions differ",
		);
		return sha256(data);
	}
	const capture = await attachment(actual);
	const state = {
		actual: actual.member,
		capture,
		deviceScaleFactor: viewport.deviceScaleFactor,
		height,
		state: "captured",
		testId,
		width,
	};
	if (!baseline) return state;
	const file = member(baseline.path);
	const blob = (
		await bytes("git", ["rev-parse", "--verify", `${head}:${file}`], 256)
	)
		.toString()
		.trim();
	requireValue(
		/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(baseline.blob) &&
			blob === baseline.blob,
		"Visual baseline changed",
	);
	const expected = await bytes("git", ["cat-file", "blob", blob]);
	requireValue(
		String(pngSize(expected)) === String([width, height]),
		"Baseline dimensions differ",
	);
	Object.assign(state, { baseline: file, baselineBlob: blob });
	if (capture === sha256(expected))
		return { ...state, state: "baseline-matched" };
	requireValue(
		diff &&
			diff.member !== actual.member &&
			diff.attachment !== actual.attachment,
		"A changed comparison requires its native diff",
	);
	const stem = actual.attachment.match(/^(.+)-actual(\.png)?$/);
	const reference = baseline.expected;
	requireValue(
		stem &&
			reference?.attachment === `${stem[1]}-expected${stem[2] ?? ""}` &&
			diff.attachment === `${stem[1]}-diff${stem[2] ?? ""}` &&
			new Set([actual.member, reference.member, diff.member]).size === 3 &&
			(await attachment(reference)) === sha256(expected),
		"Native comparison used a different baseline",
	);
	const diffDigest = await attachment(diff);
	const changed = {
		...state,
		diff: diff.member,
		diffDigest,
		expected: reference.member,
		state: "changed",
	};
	if (!visual.approval) return changed;
	const { owner, pr } = visual.approval;
	requireValue(
		typeof owner === "string" && Number.isSafeInteger(pr) && pr > 0,
		"Select the designated owner and PR",
	);
	const reviews = JSON.parse(
		await bytes(
			"gh",
			[
				"api",
				"--hostname",
				"github.com",
				`repos/${repository}/pulls/${pr}/reviews?per_page=100`,
			],
			512 * 1024,
		),
	);
	requireValue(
		Array.isArray(reviews) && reviews.length < 100,
		"Incomplete owner review history",
	);
	const decision = reviews
		.filter(
			(r) =>
				r.user?.login === owner &&
				r.user?.type === "User" &&
				r.state !== "COMMENTED" &&
				r.state !== "PENDING",
		)
		.at(-1);
	const statement = `Approve visual ${testId} at ${head} ${width}x${height} baseline ${blob} actual ${capture} diff ${diffDigest}`;
	if (
		!decision ||
		decision.commit_id !== head ||
		decision.state !== "APPROVED" ||
		!Number.isSafeInteger(decision.id) ||
		decision.id <= 0 ||
		!decision.body?.split(/\r?\n/).includes(statement)
	)
		return changed;
	const review = decision.id;
	return {
		...changed,
		owner,
		review: `https://github.com/${repository}/pull/${pr}#pullrequestreview-${review}`,
		state: "owner-approved",
	};
}
export async function githubActionsReport(options) {
	const { artifact, project, reports, testIds, visual } = options;
	requireValue(
		typeof artifact === "string" &&
			artifact &&
			typeof project === "string" &&
			project &&
			Array.isArray(reports) &&
			reports.length > 0 &&
			reports.length <= 32 &&
			new Set(reports).size === reports.length &&
			Array.isArray(testIds) &&
			testIds.length > 0 &&
			testIds.length <= 32 &&
			testIds.every((x) => typeof x === "string" && x && x.length <= 160) &&
			new Set(testIds).size === testIds.length,
		"Select unique required reports and test IDs",
	);
	reports.forEach(member);
	return inspectActionsStep(
		options,
		async ({ api, head, id, repository }) => {
			const listing = await api(
				`runs/${id}/artifacts?name=${encodeURIComponent(artifact)}&per_page=2`,
			);
			const item = listing.artifacts?.[0];
			requireValue(
				listing.total_count === 1 &&
					listing.artifacts.length === 1 &&
					item?.name === artifact &&
					item.expired === false &&
					item.workflow_run?.id === id &&
					item.workflow_run.head_sha === head &&
					Number.isSafeInteger(item.id) &&
					item.id > 0 &&
					Number.isSafeInteger(item.size_in_bytes) &&
					item.size_in_bytes > 0 &&
					item.size_in_bytes <= limit &&
					/^sha256:[a-f0-9]{64}$/.test(item.digest),
				"Expected one immutable artifact for this run and revision",
			);
			const archive = await bytes("gh", [
				"api",
				"--hostname",
				"github.com",
				`repos/${repository}/actions/artifacts/${item.id}/zip`,
			]);
			requireValue(
				archive.length === item.size_in_bytes &&
					`sha256:${sha256(archive)}` === item.digest,
				"Actions artifact digest or size differs",
			);
			const dir = await mkdtemp(join(tmpdir(), "umpire-native-report-"));
			try {
				const zip = join(dir, "artifact.zip");
				await writeFile(zip, archive, { mode: 0o600 });
				const names = (await bytes("unzip", ["-Z1", zip], 1024 * 1024))
					.toString()
					.trimEnd()
					.split("\n");
				let remaining = 32 * 1024 * 1024;
				async function read(name) {
					requireValue(
						names.filter((s) => s === member(name)).length === 1 &&
							remaining > 0,
						"Missing or duplicate report member",
					);
					const buffer = await bytes(
						"unzip",
						["-p", zip, name],
						Math.min(remaining, limit),
					);
					remaining -= buffer.length;
					return buffer;
				}
				const shards = new Set();
				const selected = [];
				for (const file of reports) {
					const report = JSON.parse(await read(file));
					const metadata = report.config?.metadata;
					const revisions = [
						metadata?.gitCommit?.hash,
						metadata?.ci?.commitHash,
					].filter((x) => x !== undefined);
					requireValue(
						revisions.length > 0 &&
							revisions.every((rev) => rev === head) &&
							Array.isArray(report.errors) &&
							report.errors.length === 0,
						"Native report revision or global errors differ",
					);
					const shard = report.config.shard ?? { current: 1, total: 1 };
					requireValue(
						shard.total === reports.length &&
							Number.isInteger(shard.current) &&
							shard.current >= 1 &&
							shard.current <= reports.length &&
							!shards.has(shard.current),
						"Missing, duplicate or unexpected shard",
					);
					shards.add(shard.current);
					requireValue(
						report.config.projects.some((p) => p.id === project) &&
							report.suites
								.flatMap(specs)
								.some((s) => s.tests.some((t) => t.projectId === project)),
						"Shard has no results for the required environment",
					);
					for (const spec of report.suites.flatMap(specs)) {
						if (!testIds.includes(spec.id)) continue;
						const test = spec.tests[0];
						requireValue(
							spec.tests.length === 1 &&
								test.projectId === project &&
								firstAttempt(test) &&
								!selected.some((s) => s.id === spec.id),
							"Ambiguous, skipped or retried native assertion",
						);
						if (!visual || spec.id !== visual.testId)
							requireValue(
								test.status === "expected" &&
									test.results[0].status === "passed",
								"Required native assertion failed",
							);
						else
							requireValue(
								(test.status === "expected" &&
									test.results[0].status === "passed") ||
									(test.status === "unexpected" &&
										test.results[0].status === "failed"),
								"Visual assertion did not finish",
							);
						selected.push({ id: spec.id, shard: shard.current, test });
					}
				}
				requireValue(
					selected.length === testIds.length,
					"Required native assertion is missing",
				);
				const observation = visual
					? await visualState(visual, selected, read, head, repository)
					: undefined;
				const assertionFailed = selected.some(
					(s) => s.test.results[0].status !== "passed",
				);
				const artifactURL = `https://github.com/${repository}/actions/runs/${id}/artifacts/${item.id}`;
				return {
					actual: observation
						? (assertionFailed ? "failed native test, visual " : "visual ") +
							observation.state
						: `passed ${testIds.join(", ")}`,
					artifact: artifactURL,
					ci: {
						digest: item.digest,
						reports,
						tests: selected.map(({ id, shard }) => ({ id, shard })),
						...(observation && { visual: observation }),
					},
					environment: project,
				};
			} finally {
				await rm(dir, { force: true, recursive: true });
			}
		},
		Boolean(visual),
	);
}
