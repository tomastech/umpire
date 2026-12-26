import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
	mkdir,
	readdir,
	realpath,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { isAbsolute, join, relative, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { sha } from "@umpire/contracts/contracts";
import {
	formalPresentation,
	proofURL,
} from "@umpire/contracts/dashboard-model";
import { githubRepo } from "@umpire/contracts/tracking-target";
import { fromMarkdown } from "mdast-util-from-markdown";
import { z } from "zod";
import {
	acceptancePhase,
	assignmentBlockers,
	criterionObservations,
	observationBlocker,
} from "./gates.ts";
import { boundJournal } from "./journal.ts";
import { readSyncSettings } from "./preferences.ts";
import { processEnvironment, runProcess } from "./process.ts";
import { readBoundedText } from "./project-profile.ts";
import { assertPublishable } from "./publication.ts";
import { parseVerificationJournal } from "./store.ts";
import { recordedSuffix } from "./tracking-github.ts";
import { humanCreator } from "./tracking-identity.ts";
import {
	draft,
	itemId,
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";
import { receiptBlockers } from "./verification.ts";

const checkId = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/);
const line = (max: number) =>
	z
		.string()
		.trim()
		.min(1)
		.max(max)
		.regex(/^[^\p{C}\p{Zl}\p{Zp}]+$/u);
const link = z
	.url({ protocol: /^https$/ })
	.max(1024)
	.refine((value) => {
		const url = new URL(value);
		return !url.username && !url.password;
	});
const status = z.enum([
	"pass",
	"fail",
	"pending",
	"skipped",
	"blocked",
	"unreported",
]);
const row = z.object({
	label: line(160),
	link: link.optional(),
	result: line(240).optional(),
	status,
});
const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
const record = row.extend({
	base: sha,
	fingerprint: fingerprint.optional(),
	head: sha,
	reason: line(200).optional(),
	schemaVersion: z.literal(1),
});
type Row = z.infer<typeof row> & { proofs?: { path: string; url: string }[] };
type Revision = Pick<z.infer<typeof record>, "base" | "head">;

const start = "<!-- umpire:verification:start -->";
const end = "<!-- umpire:verification:end -->";
const tableHeader = "| Check | Status | Result |\n| --- | --- | --- |";
const labels: Record<Row["status"], string> = {
	blocked: "Blocked",
	fail: "Fail",
	pass: "Pass",
	pending: "Pending",
	skipped: "Skipped",
	unreported: "Not reported",
};

function absolute(value: string | undefined) {
	if (!value || !isAbsolute(value))
		throw new TrackingError("Select an absolute verification path.");
	return value;
}

function markdown(value: string) {
	return value.replace(
		/[&#<>"'@\\|[\]()*_\x60~]/g,
		(character) => `&#${character.charCodeAt(0)};`,
	);
}

function requireObservation(entry: Row) {
	if (
		[entry.label, entry.result].some(
			(text) =>
				text &&
				/\b(?:I|we)\s+(?:[a-z]+[\s,]+){0,3}(?:verified|tried|tested|ran|did|used|checked|switched|attempted|debugged|fixed|reran|retried|restarted|had|couldn|could not|worked|struggled|managed)\b/i.test(
					text,
				),
		)
	)
		throw new TrackingError(
			"Describe the observed result. Keep personal troubleshooting notes private.",
		);
	if (
		(entry.status === "blocked" || entry.status === "skipped") &&
		(!entry.result ||
			/^(?:blocked|skipped|n\/a|unknown|not run)[.!]?$/i.test(entry.result))
	)
		throw new TrackingError("Give a reason for a skipped or blocked check.");
	if (
		(entry.status === "pass" || entry.status === "fail") &&
		!entry.result &&
		!entry.link
	)
		throw new TrackingError(
			"Give an observed result or evidence link for a completed check.",
		);
}

function withHistory(entry: Row, earlier: Row["status"][]): Row {
	requireObservation(entry);
	const counts = new Map<Row["status"], number>();
	for (const outcome of earlier)
		if (outcome !== "pass" && outcome !== "pending")
			counts.set(outcome, (counts.get(outcome) ?? 0) + 1);
	if (!counts.size) return entry;
	const summary = [...counts]
		.map(([outcome, count]) => `${labels[outcome]} × ${count}`)
		.join(", ");
	return {
		...entry,
		result: [entry.result, `Earlier attempts — ${summary}`]
			.filter(Boolean)
			.join(" · "),
	};
}

function summaryRange(body: string) {
	const startAt = body.indexOf(start);
	const endAt = body.indexOf(end);
	if (
		(startAt === -1) !== (endAt === -1) ||
		(startAt !== -1 &&
			(startAt >= endAt ||
				body.lastIndexOf(start) !== startAt ||
				body.lastIndexOf(end) !== endAt ||
				(startAt > 0 && body[startAt - 1] !== "\n") ||
				!/^\r?\n/.test(body.slice(startAt + start.length)) ||
				body[endAt - 1] !== "\n" ||
				(endAt + end.length < body.length &&
					!/^\r?\n/.test(body.slice(endAt + end.length)))))
	)
		throw new TrackingError(
			"The PR has ambiguous verification markers. Repair the managed section before refreshing.",
		);
	return { endAt, startAt };
}

export function publishedSummaryBase(body: string, head: string) {
	const { startAt, endAt } = summaryRange(body);
	const headings = fromMarkdown(body).children.filter(
		(node) =>
			node.type === "heading" &&
			node.children.length === 1 &&
			node.children[0].type === "text" &&
			node.children[0].value.toLowerCase() === "verification",
	);
	if (
		startAt === -1 ||
		headings.length !== 1 ||
		headings[0].position?.start.offset !== body.indexOf("\n", startAt) + 1
	)
		throw new TrackingError(
			"Render one visible verification summary with pr-verification render.",
		);
	const content = body
		.slice(startAt + start.length, endAt)
		.replaceAll("\r\n", "\n");
	const revision =
		/^\n## Verification\n\nHead \x60([0-9a-f]+)\x60 · base \x60([0-9a-f]+)\x60\n\n/.exec(
			content,
		);
	if (
		revision?.[1] !== head ||
		!sha.safeParse(head).success ||
		revision[2].length !== head.length
	)
		throw new TrackingError(
			"Render the verification summary again for the selected PR head.",
		);
	const table = content.slice(revision[0].length, -1);
	if (!table.startsWith(`${tableHeader}\n`))
		throw new TrackingError(
			"Record checks before publishing the verification summary.",
		);
	for (const line of table.slice(tableHeader.length + 1).split("\n")) {
		const cells = /^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/.exec(line);
		const outcome = status.options.find((key) => labels[key] === cells?.[2]);
		if (!cells?.[1].trim() || !outcome || !cells[3].trim())
			throw new TrackingError(
				"Render the verification summary with a result or reason for each check.",
			);
		requireObservation({ label: cells[1], result: cells[3], status: outcome });
	}
	return revision[2];
}

export async function formalRows(
	root: string,
	task: string,
	head: string,
	repo?: string,
): Promise<Row[]> {
	const store = await TrackingStore.openReadOnly(
		(await trackingSource(root)).primary,
	);
	if (!store) throw new TrackingError("Select an existing local task.");
	try {
		if (store.get(task).kind !== "issue")
			throw new TrackingError("Select a task for formal verification.");
		return store.formalResults(task).map((entry) => {
			const { status, warning } = formalPresentation(entry, head);
			const proofs = entry.sources.flatMap((source) => {
				const url = proofURL(entry, source);
				return url &&
					(!repo || repo.toLowerCase() === entry.repo?.toLowerCase())
					? [{ path: source.path, url }]
					: [];
			});
			return {
				label: `Formal · ${entry.origin === "local" ? "Local" : "GitHub Actions"} · ${entry.property}`,
				proofs,
				result: [
					warning,
					entry.head ?? "Uncommitted",
					entry.reason,
					entry.command,
					`Declared tool · ${entry.tool}`,
					entry.observedTool && `Observed tool · ${entry.observedTool}`,
					proofs.length < entry.sources.length &&
						"Proof inputs unavailable or private",
				]
					.filter(Boolean)
					.join(" · "),
				status,
			};
		});
	} finally {
		store.close();
	}
}

export function verificationBody(
	body: string,
	revision: Revision,
	rows: Row[],
	reviewed?: string,
	destination?: { repo?: string; number?: string },
) {
	const { startAt, endAt } = summaryRange(body);
	for (const entry of rows) requireObservation(entry);
	const table = rows.length
		? [
				tableHeader,
				...rows.map((entry) => {
					const result = entry.result ? markdown(entry.result) : "";
					const evidence = entry.link
						? "[Evidence](<" +
							new URL(entry.link).href.replace(/[<>\\|]/g, encodeURIComponent) +
							">)"
						: "";
					return (
						"| " +
						markdown(entry.label) +
						" | " +
						labels[entry.status] +
						" | " +
						([
							result,
							evidence,
							...(entry.proofs ?? []).map(
								({ path, url }) => `[${markdown(path)}](<${url}>)`,
							),
						]
							.filter(Boolean)
							.join(" · ") || "No completion recorded") +
						" |"
					);
				}),
			].join("\n")
		: "No check results are recorded for this revision.";
	const block = [
		start,
		"## Verification",
		"",
		`Head \x60${revision.head}\x60 · base \x60${revision.base}\x60`,
		"",
		table,
		end,
	].join("\n");
	const marker =
		/\n{0,2}<!-- (?:local-record|umpire-tracking):[0-9a-f-]{36} -->\s*$/.exec(
			body,
		);
	const suffix = marker ? body.slice(marker.index) : "";
	const content = marker ? body.slice(0, marker.index) : body;
	const gap = content.endsWith("\n\n")
		? ""
		: content.endsWith("\n")
			? "\n"
			: "\n\n";
	const output =
		startAt === -1
			? (content ? content + gap : "") +
				block +
				(suffix ? `\n\n${suffix.trimStart()}` : "\n")
			: body.slice(0, startAt) + block + body.slice(endAt + end.length);
	if (Buffer.byteLength(output) > 64 * 1024)
		throw new TrackingError(
			"The verification summary exceeds the PR body limit.",
		);
	assertPublishable({ body: output, destination, rows }, reviewed);
	return output;
}

export async function cleanRevision(
	directory: string,
	base: string | undefined,
): Promise<Revision> {
	const git = (...args: string[]) =>
		runProcess("git", args, { cwd: directory, localGitOnly: true });
	const baseSha = sha.parse(base);
	const [root, head, resolvedBase, changes] = await Promise.all([
		git("rev-parse", "--show-toplevel"),
		git("rev-parse", "HEAD"),
		git("rev-parse", "--verify", `${baseSha}^{commit}`),
		git("status", "--porcelain", "--untracked-files=normal"),
	]);
	if (
		(await realpath(root)) !== directory ||
		changes ||
		resolvedBase !== baseSha
	)
		throw new TrackingError(
			"Use a clean worktree root and an exact base commit.",
		);
	return { base: baseSha, head: sha.parse(head) };
}

function checkDirectory(dir: string, revision: Revision) {
	return join(dir, `${revision.head}-${revision.base}`);
}

async function writeCheck(
	dir: string,
	attempt: string,
	revision: Revision,
	result: Row & { fingerprint?: string; reason?: string },
) {
	const target = checkDirectory(dir, revision);
	await mkdir(target, { mode: 0o700, recursive: true });
	if ((await realpath(target)) !== target)
		throw new TrackingError(
			"Use a private evidence directory without symlinks.",
		);
	const temp = join(target, `.${randomUUID()}`);
	try {
		await writeFile(
			temp,
			JSON.stringify({ ...result, ...revision, schemaVersion: 1 }),
			{
				flag: "wx",
				mode: 0o600,
			},
		);
		await rename(temp, join(target, attempt));
	} finally {
		await rm(temp, { force: true });
	}
}

async function reserveCheck(
	dir: string,
	revision: Revision,
	id: string,
	key: string,
	repeat?: string,
) {
	const target = checkDirectory(dir, revision);
	await mkdir(target, { mode: 0o700, recursive: true });
	if ((await realpath(target)) !== target)
		throw new TrackingError(
			"Use a private evidence directory without symlinks.",
		);
	const lock = join(target, `${id}.running`);
	const until = Date.now() + 30 * 60 * 1000;
	let joined = false;
	while (true) {
		try {
			await mkdir(lock, { mode: 0o700 });
			break;
		} catch (error) {
			if (
				(error as NodeJS.ErrnoException).code !== "EEXIST" ||
				Date.now() > until
			)
				throw new TrackingError(
					"Check ownership is uncertain. Inspect the active check before resuming.",
				);
			if (!joined) process.stderr.write("Joining an active verification.\n");
			joined = true;
			await delay(500);
		}
	}
	const release = () => rm(lock, { recursive: true });
	try {
		const files = (await readdir(target))
			.filter((name) => name.startsWith(`${id}.`) && name.endsWith(".json"))
			.sort();
		const latest = files.at(-1);
		if (!latest) return { reason: "No previous receipt.", release };
		if (
			files.length > 500 ||
			files.some(
				(name) =>
					!/^\d{20}$/.test(name.split(".")[1]) ||
					!z.uuid().safeParse(name.split(".")[2]).success ||
					name.split(".").length !== 4,
			) ||
			files.at(-2)?.split(".")[1] === latest.split(".")[1] ||
			Number(latest.split(".")[1]) > Date.now()
		)
			throw new TrackingError("Verification history is ambiguous.");
		const history = await Promise.all(
			files.map(async (name) =>
				record.parse(
					JSON.parse(await readBoundedText(join(target, name), 4096)),
				),
			),
		);
		const last = history.at(-1);
		if (
			!last ||
			history.some(
				(r) =>
					r.base !== revision.base ||
					r.head !== revision.head ||
					r.status === "pending",
			)
		)
			throw new TrackingError(
				"Resolve outstanding verification or revision changes first.",
			);
		if (!repeat && last.status === "pass" && last.fingerprint === key) {
			await release();
			process.stderr.write("Reused the matching verification receipt.\n");
			return;
		}
		if (!repeat && last.status !== "pass")
			throw new TrackingError(
				"Inspect the previous result. Supply --repeat-reason for a corrected run.",
			);
		return { reason: repeat ?? "Verification inputs changed.", release };
	} catch (error) {
		await release();
		throw error;
	}
}

async function readChecks(dir: string, revision: Revision) {
	const target = checkDirectory(dir, revision);
	const files = await readdir(target).catch((error: NodeJS.ErrnoException) => {
		if (error.code === "ENOENT") return [];
		throw error;
	});
	if (files.length && (await realpath(target)) !== target)
		throw new TrackingError(
			"Use a private evidence directory without symlinks.",
		);
	const attempts = files.filter((name) => name.endsWith(".json")).sort();
	if (attempts.length > 500)
		throw new TrackingError(
			"Use a new evidence directory after 500 attempts for one revision.",
		);
	const checks = new Map<string, { time: string; entry: Row }[]>();
	for (const name of attempts) {
		const [check, time, uuid, extension] = name.split(".");
		if (
			extension !== "json" ||
			!/^[0-9]{20}$/.test(time) ||
			!z.uuid().safeParse(uuid).success
		)
			throw new TrackingError("Invalid local verification receipt name.");
		const key = checkId.parse(check);
		const { head, base, label, link, result, status } = record.parse(
			JSON.parse(await readBoundedText(join(target, name), 4096)),
		);
		if (head !== revision.head || base !== revision.base)
			throw new TrackingError(
				"A check receipt belongs to a different revision.",
			);
		const history = checks.get(key) ?? [];
		history.push({ entry: { label, link, result, status }, time });
		checks.set(key, history);
	}
	if (checks.size > 100)
		throw new TrackingError("Use at most 100 checks per verification summary.");
	return [...checks.values()].map((history) => {
		const latest = history[history.length - 1];
		const tied = history.at(-2)?.time === latest.time;
		const entry: Row = tied
			? {
					label: latest.entry.label,
					result: "Simultaneous attempts. Run this check again.",
					status: "blocked",
				}
			: latest.entry;
		return withHistory(
			entry,
			(tied ? history : history.slice(0, -1)).map(({ entry }) => entry.status),
		);
	});
}

async function runRows(
	directory: string,
	runId: string,
	repo: string,
	revision: Revision,
): Promise<Row[]> {
	const journal = await boundJournal(directory);
	const { run, delegations } = parseVerificationJournal(
		JSON.parse(
			await readBoundedText(
				join(journal, `${z.uuid().parse(runId)}.json`),
				2 * 1024 * 1024,
			),
		),
	);
	if (
		run.id !== runId ||
		run.repo.toLowerCase() !== repo.toLowerCase() ||
		run.revision.head !== revision.head ||
		run.revision.base !== revision.base
	)
		throw new TrackingError(
			"The verification journal belongs to a different repository or revision.",
		);
	const now = Date.now();
	const decisions = assignmentBlockers(run, delegations, acceptancePhase(run));
	const receipts = await receiptBlockers(journal, run);
	return run.criteria.map((criterion) => {
		const { latest, current, tied } = criterionObservations(run, criterion.id);
		const label = `Observation for ${criterion.id}`;
		if (!latest)
			return withHistory(
				row.parse({
					label,
					result: tied
						? "Simultaneous observations. Repeat this check."
						: "Current observation due",
					status: tied ? "blocked" : "pending",
				}),
				current.map((entry) => entry.result),
			);
		let reason: string | undefined;
		if (criterion.required && latest.result === "pass") {
			const applies = (message: string) =>
				message.startsWith(`${criterion.id}: `);
			reason = observationBlocker(criterion, latest, now, "public");
			if (!reason && receipts.some(applies))
				reason = "verification receipt missing, changed or pending import";
			if (!reason && decisions.some(applies))
				reason = "required review or decision outstanding";
		}
		const recipe = latest.receipt && `Recipe ${latest.receipt.recipe}`;
		const reporter = recipe ?? (latest.actor === "agent" ? "Agent" : "Human");
		return withHistory(
			row.parse({
				label,
				result: reason
					? `${reporter} reported a pass · ${reason}`
					: (recipe ?? `Recorded ${latest.actor} observation`),
				status: reason ? "blocked" : latest.result,
			}),
			current.slice(1).map((entry) => entry.result),
		);
	});
}

const rollup = z.discriminatedUnion("__typename", [
	z.object({
		__typename: z.literal("CheckRun"),
		conclusion: z.string().nullish(),
		detailsUrl: z.string().nullish(),
		name: line(160),
		status: z.string(),
	}),
	z.object({
		__typename: z.literal("StatusContext"),
		context: line(160),
		state: z.string(),
		targetUrl: z.string().nullish(),
	}),
]);

function ciStatus(value: string | null | undefined): Row["status"] {
	switch (value) {
		case "SUCCESS":
			return "pass";
		case "SKIPPED":
		case "NEUTRAL":
			return "skipped";
		case "FAILURE":
		case "ERROR":
		case "TIMED_OUT":
		case "STARTUP_FAILURE":
			return "fail";
		case "CANCELLED":
		case "ACTION_REQUIRED":
		case "STALE":
			return "blocked";
		default:
			return "pending";
	}
}

const pullSnapshot = z.object({
	baseRefName: z.string().optional(),
	baseRefOid: sha,
	body: z.string(),
	headRefName: z.string().optional(),
	headRefOid: sha,
	headRepositoryOwner: z.object({ login: z.string() }).nullish(),
	state: z.string().optional(),
	statusCheckRollup: z.array(rollup).max(99).nullable(),
	title: z.string().optional(),
	url: z.url(),
});

async function pullBody(
	root: string,
	repo: string,
	number: string,
	pull: z.infer<typeof pullSnapshot>,
	trackedId?: string,
) {
	let store: TrackingStore | null = null;
	try {
		const { primary, git } = await trackingSource(root);
		const target = `github:${repo.toLowerCase()}`;
		const actor = trackedId && (await humanCreator(root, git));
		if (trackedId) {
			const settings = await readSyncSettings(primary);
			if (settings.mode !== "off" && settings.destination !== target)
				throw new TrackingError(
					"This PR's repository differs from your sync destination.",
				);
		}
		store = await TrackingStore.openReadOnly(primary);
		const item = store?.byRemote("pull_request", target, number);
		if (!actor) {
			if (item)
				process.stderr.write(
					"Tracked PR preview only. Render with --tracked-id ID and use track edit for an authorized update.\n",
				);
			return pull.body;
		}
		if (!store || !item || item.id !== trackedId)
			throw new TrackingError(
				"Select the local PR bound to this GitHub pull request.",
			);
		const binding = store.binding(item.id, target);
		if (
			!binding ||
			binding.key !== number ||
			binding.pending ||
			binding.review ||
			binding.revision !== item.revision
		)
			throw new TrackingError(
				"Resolve the pending local changes or review before refreshing this PR.",
			);
		if (
			!store.access(item.id, actor).canEdit ||
			(binding.external &&
				!store.existingManagement(item.id, target, number, actor))
		)
			throw new TrackingError(
				"This pull request is read-only for the current operator.",
			);

		const marker = binding.external ? "" : recordedSuffix(item, pull.body);
		const branch = item.pullRequest;
		if (
			!branch ||
			item.state !== "open" ||
			pull.state !== "OPEN" ||
			branch.base !== pull.baseRefName ||
			(branch.head !== pull.headRefName &&
				(!pull.headRepositoryOwner ||
					!pull.headRefName ||
					branch.head !==
						`${pull.headRepositoryOwner.login}:${pull.headRefName}`)) ||
			pull.title !== binding.snapshot.title ||
			marker === undefined ||
			pull.body !== binding.snapshot.body + marker
		)
			throw new TrackingError(
				"The GitHub PR changed since the last sync. Review the changes before refreshing verification.",
			);
		process.stderr.write(
			`Local PR revision ${item.revision}. Save with track edit --local-only --if-revision ${item.revision}.\n`,
		);
		return item.body;
	} catch (error) {
		if (trackedId) throw error;
		process.stderr.write(
			"GitHub preview only. Could not check the local PR binding.\n",
		);
		return pull.body;
	} finally {
		store?.close();
	}
}

async function pullChecks(
	root: string,
	repo: string,
	number: string,
	revision: Revision,
	trackedId?: string,
) {
	const response = await runProcess(
		"gh",
		[
			"pr",
			"view",
			number,
			"--repo",
			`github.com/${repo}`,
			"--json",
			"baseRefName,baseRefOid,body,headRefName,headRefOid,headRepositoryOwner,state,statusCheckRollup,title,url",
		],
		{ cwd: root, timeoutMs: 30_000 },
	);
	const pull = pullSnapshot.parse(JSON.parse(response));
	if (
		pull.url.toLowerCase() !==
			`https://github.com/${repo.toLowerCase()}/pull/${number}` ||
		pull.headRefOid !== revision.head ||
		pull.baseRefOid !== revision.base
	)
		throw new TrackingError("The GitHub pull request or its revision changed.");
	const rows = (pull.statusCheckRollup ?? []).map((check): Row => {
		const native = check.__typename === "CheckRun";
		const url = link.safeParse(native ? check.detailsUrl : check.targetUrl);
		const destination = url.success ? new URL(url.data) : undefined;
		const prefix = `/${repo.toLowerCase()}/actions/runs/`;
		const path = destination?.pathname.toLowerCase();
		const run =
			destination?.origin === "https://github.com" &&
			!destination.search &&
			!destination.hash &&
			path?.startsWith(prefix) &&
			/^([0-9]+)(?:\/job\/[0-9]+)?\/?$/.exec(path.slice(prefix.length));
		const outcome = native
			? check.status === "COMPLETED"
				? check.conclusion
				: check.status
			: check.state;
		return {
			label: `CI · ${native ? check.name : check.context}`,
			link: run
				? `https://github.com/${repo}/actions/runs/${run[1]}`
				: undefined,
			result: `GitHub reported ${line(64).parse(outcome ?? "no conclusion")} for the submitted head`,
			status: ciStatus(outcome),
		};
	});
	rows.sort((left, right) => left.label.localeCompare(right.label));
	if (!rows.length)
		rows.push({
			label: "GitHub CI",
			result: "No check runs reported for this pull request revision",
			status: "unreported",
		});
	return { body: await pullBody(root, repo, number, pull, trackedId), rows };
}

export async function prVerification(args: string[]) {
	const [action, ...input] = args;
	const separator = input.indexOf("--");
	const command = separator === -1 ? [] : input.slice(separator + 1);
	const { values } = parseArgs({
		args: separator === -1 ? input : input.slice(0, separator),
		options: {
			base: { type: "string" },
			"body-file": { type: "string" },
			"evidence-dir": { type: "string" },
			id: { type: "string" },
			inputs: { type: "string" },
			journal: { type: "string" },
			label: { type: "string" },
			link: { type: "string" },
			pr: { type: "string" },
			"repeat-reason": { type: "string" },
			repo: { type: "string" },
			result: { type: "string" },
			reviewed: { type: "string" },
			root: { type: "string" },
			run: { type: "string" },
			status: { type: "string" },
			task: { type: "string" },
			"tracked-id": { type: "string" },
		},
	});
	if (values.reviewed !== undefined && action !== "render")
		throw new TrackingError(
			"Use --reviewed only when rendering a verification summary.",
		);
	const inputs = fingerprint.optional().parse(values.inputs);
	const repeat = line(200).optional().parse(values["repeat-reason"]);
	if ((inputs && action !== "run") || (repeat && !inputs))
		throw new TrackingError(
			"Use --inputs with run for controlled verification.",
		);
	const trackedId = itemId.optional().parse(values["tracked-id"]);
	const task = itemId.optional().parse(values.task);
	if (task && action !== "render")
		throw new TrackingError("Use --task with render.");
	if (trackedId && (action !== "render" || !values.pr))
		throw new TrackingError(
			"Use --tracked-id with render --repo OWNER/REPO --pr NUMBER.",
		);
	const root = await realpath(absolute(values.root));
	const dir = await realpath(absolute(values["evidence-dir"]));
	const where = relative(root, dir);
	if (
		where === "" ||
		(!isAbsolute(where) && where !== ".." && !where.startsWith(`..${sep}`))
	)
		throw new TrackingError(
			"Store verification evidence outside the checkout.",
		);
	const revision = await cleanRevision(root, values.base);
	if (action === "render") {
		if (
			command.length ||
			Boolean(values.pr) === Boolean(values["body-file"]) ||
			Boolean(values.journal) !== Boolean(values.run) ||
			((values.pr || values.run) && !values.repo)
		)
			throw new TrackingError(
				"Render with one --body-file or --repo and --pr. A typed --run also needs --journal and --repo.",
			);
		const repo = values.repo && githubRepo.parse(values.repo);
		const number =
			values.pr &&
			z
				.string()
				.regex(/^[1-9][0-9]{0,9}$/)
				.parse(values.pr);
		const pr =
			number && repo
				? pullChecks(root, repo, number, revision, trackedId)
				: undefined;
		const [local, typed, observed, formal] = await Promise.all([
			readChecks(dir, revision),
			values.run && repo
				? runRows(absolute(values.journal), values.run, repo, revision)
				: [],
			pr,
			task ? formalRows(root, task, revision.head, repo) : [],
		]);
		const body =
			observed?.body ??
			(await readBoundedText(absolute(values["body-file"]), 64 * 1024));
		if ((await cleanRevision(root, revision.base)).head !== revision.head)
			throw new TrackingError(
				"The checkout changed during verification rendering.",
			);
		const output = verificationBody(
			body,
			revision,
			[...local, ...typed, ...formal, ...(observed?.rows ?? [])],
			values.reviewed,
			{ number, repo },
		);
		if (trackedId && draft.shape.body.safeParse(output).data !== output)
			throw new TrackingError(
				"The refreshed description does not fit the local PR. Shorten it before syncing.",
			);
		process.stdout.write(output);
		return;
	}
	if (
		(action !== "run" && action !== "record") ||
		(action === "run"
			? !command.length || values.status
			: command.length || !values.status)
	)
		throw new TrackingError(
			"Run a check with pr-verification run ... -- COMMAND, or record a pending, skipped or blocked check.",
		);
	const check = checkId.parse(values.id);
	const fields = {
		label: line(160).parse(values.label),
		link: link.optional().parse(values.link),
		result: line(240).optional().parse(values.result),
	};
	const key = inputs
		? createHash("sha256")
				.update(
					JSON.stringify({
						arch: process.arch,
						bun: process.versions.bun,
						command,
						fields,
						inputs,
						node: process.version,
						platform: process.platform,
						revision,
						root,
					}),
				)
				.digest("hex")
		: undefined;
	const reservation = key
		? await reserveCheck(dir, revision, check, key, repeat)
		: undefined;
	try {
		if (
			key &&
			(await cleanRevision(root, revision.base)).head !== revision.head
		)
			throw new TrackingError(
				"Revision changed while waiting for verification.",
			);
		if (key && !reservation) return;
		const attempt = `${check}.${Date.now().toString().padStart(20, "0")}.${randomUUID()}.json`;
		if (action === "record") {
			const entry = {
				...fields,
				status: z.enum(["pending", "skipped", "blocked"]).parse(values.status),
			};
			requireObservation(entry);
			await writeCheck(dir, attempt, revision, entry);
			return;
		}
		requireObservation({ ...fields, status: "pending" });
		await writeCheck(dir, attempt, revision, {
			label: fields.label,
			status: "pending",
		});
		let code: number | null;
		try {
			code = await new Promise((resolve, reject) => {
				const child = spawn(command[0], command.slice(1), {
					cwd: root,
					env: processEnvironment(),
					stdio: ["ignore", "inherit", "inherit"],
				});
				child.once("error", reject);
				child.once("exit", resolve);
			});
		} catch {
			await writeCheck(dir, attempt, revision, {
				label: fields.label,
				result: "Command could not start",
				status: "blocked",
			});
			process.exitCode = 1;
			return;
		}
		const after = await cleanRevision(root, revision.base);
		if (after.head !== revision.head)
			throw new TrackingError(
				"The checkout changed during verification. Run the check again.",
			);
		const outcome =
			code === 0
				? {
						...fields,
						result: fields.result ?? "Command passed",
						status: "pass" as const,
					}
				: {
						label: fields.label,
						result:
							code === null
								? "Command interrupted"
								: `Command exited with status ${code}`,
						status: code === null ? ("blocked" as const) : ("fail" as const),
					};
		await writeCheck(dir, attempt, revision, {
			...outcome,
			fingerprint: key,
			reason:
				reservation?.reason ??
				"No complete input digest. Collect fresh evidence.",
		});
		if (code !== 0) process.exitCode = 1;
	} finally {
		await reservation?.release();
	}
}
