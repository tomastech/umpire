import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
	existsSync,
	readFileSync,
	realpathSync,
	renameSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { hostname } from "node:os";
import { dirname, join, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { z } from "zod";
import { createChecks, ensure, gh, optIn } from "./pr-checks.mjs";

const sha = z.string().regex(/^[0-9a-f]{40}$/);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const keys = z.array(z.string().trim().min(1).max(240)).max(90).default([]);
function schema(project) {
	const { baseBranch, local } = project;
	return z.strictObject({
		...(!project.contributor && {
			baseBranch: z.literal(baseBranch),
			repo: z.literal(project.repo),
		}),
		areas: z.array(z.string().min(1).max(200)).min(1),
		base: sha,
		body: z.array(z.string()).min(1),
		branch: z
			.string()
			.regex(/^[a-zA-Z0-9][a-zA-Z0-9/._-]{0,180}$/)
			.refine(
				(b) =>
					b !== baseBranch && (!project.contributor || b !== "marketplace"),
			),
		bump: z.enum(["patch", "minor", "major"]).optional(),
		checks: z
			.strictObject({
				allowFailure: keys,
				allowSkipped: keys,
				optional: keys,
				required: keys,
			})
			.default({
				allowFailure: [],
				allowSkipped: [],
				optional: [],
				required: [],
			}),
		head: sha,
		issueRestId: z
			.string()
			.regex(/^[1-9]\d{0,19}$/)
			.optional(),
		local: z.array(z.enum(Object.keys(local))).min(1),
		pollSeconds: z.int().min(5).max(120).default(20),
		run: z.uuid(),
		task: z.uuid().optional(),
		timeoutSeconds: z.int().min(5).max(7200).default(1800),
		title: project.contributor
			? z
					.string()
					.regex(
						/^(?:feat|fix|perf|build|ci|chore|test|refactor|docs|style|revert)(?:\([a-z0-9./-]+\))?!?: [^\r\n]+$/,
					)
					.max(160)
			: z
					.string()
					.trim()
					.min(1)
					.max(160)
					.regex(/^[^\r\n\0]+$/),
	});
}
export function template(input, project, scriptsDir) {
	const installed = !project.contributor;
	ensure(
		project.required.length && Object.keys(project.local).length,
		"Configure required checks and local recipes with setup delivery",
	);
	const c = schema(project).parse(input);
	if (project.selectChecks) project = project.selectChecks(c);
	if (installed)
		ensure(
			c.title !== "feat: describe the change" &&
				!c.areas.includes("REPLACE_WITH_CLAIMED_AREA") &&
				c.body[0] !== "Describe what changed and why.",
			"Complete the PR starter before using it.",
		);
	const { repo, remote, baseBranch } = project;
	const checks = createChecks(project);
	const { gates } = checks;
	const flow = {
		...checks,
		api: (path, ...args) => JSON.parse(gh(`repos/${repo}/${path}`, ...args)),
		baseBranch,
		cli: installed
			? [process.execPath, "--no-env-file", process.argv[1]]
			: ["umpire"],
		installed,
		recipes: project.local,
		remote,
		scripts: installed ? scriptsDir : "scripts",
	};
	const names = Object.values(c.checks).flat();
	ensure(
		new Set(names).size === names.length &&
			new Set(c.local).size === c.local.length,
		"Duplicate check or conflicting policies",
	);
	ensure(
		![
			...c.checks.optional,
			...c.checks.allowFailure,
			...c.checks.allowSkipped,
		].some((k) => gates.includes(k)) &&
			![...c.checks.optional, ...c.checks.allowFailure].some((k) =>
				project.allowSkipped.includes(k),
			),
		"Cannot relax a project gate",
	);
	ensure(
		(!installed && c.local.includes("release")) === Boolean(c.bump),
		"Select release and its bump together",
	);
	const body = c.body
		.join("\n")
		.trim()
		.replaceAll("{{head}}", c.head)
		.replaceAll("{{base}}", c.base);
	ensure(
		body &&
			!/<!--\s*(umpire[:-]|local-record:)|^## Verification\s*$|\{\{/im.test(
				body,
			),
		"Remove reserved markers or unknown placeholders",
	);
	return { ...c, body: `${body}\n\n${optIn}\n`, flow };
}
const hash = (s) => createHash("sha256").update(s).digest("hex");
const emit = (step, data = {}) =>
	console.log(JSON.stringify({ step, ...data }));
const load = (file) => JSON.parse(readFileSync(file, "utf8"));
function save(file, content) {
	const tmp = `${file}.${randomUUID()}`;
	writeFileSync(tmp, content, { flag: "wx", mode: 0o600 });
	renameSync(tmp, file);
}
function command(program, args, env = {}) {
	const result = spawnSync(program, args, {
		encoding: "utf8",
		env: {
			...process.env,
			...env,
			GH_PROMPT_DISABLED: "1",
			GIT_TERMINAL_PROMPT: "0",
		},
		maxBuffer: 2 ** 21,
		timeout: 120000,
	});
	if (result.status !== 0) {
		const review = result.stderr?.match(
			/(?:review digest |digest[: ]+)([a-f0-9]{64})/i,
		);
		const operation = program === process.execPath ? args[2] : args[0];
		if (review) emit("approval", { digest: review[1], operation });
		const e = new Error(
			program +
				" " +
				operation +
				" failed. Inspect private diagnostics and read back before retrying.",
		);
		if (review) e.approval = true;
		if (
			program === "umpire" ||
			program === "python3" ||
			program === process.execPath
		)
			process.stderr.write(result.stderr ?? "");
		throw e;
	}
	return result.stdout.trimEnd();
}
const git = (...args) => command("git", args);
function invoke(c, args, env) {
	const [program, ...prefix] = c.flow.cli;
	return command(program, [...prefix, ...args], env);
}
function revisions(c, number) {
	return { base: c.base, head: c.head, number, repo: c.flow.repo };
}
function targetRevision(c) {
	const ref = `refs/heads/${c.flow.baseBranch}`;
	const [commit, name] = git("ls-remote", "--refs", c.flow.remote, ref).split(
		"\t",
	);
	ensure(name === ref, "Could not confirm the remote target");
	return sha.parse(commit);
}
function compareBase(c, observed) {
	ensure(
		observed === c.base,
		`Target branch changed. Expected ${c.base}, observed ${sha.safeParse(observed).success ? observed : "an unavailable revision"}. Update the base and reverify.`,
	);
}
function current(pr, c) {
	compareBase(c, pr.baseRefOid);
	ensure(
		pr.headRefName === c.branch && pr.headRefOid === c.head,
		`Head changed. Expected ${c.head}, observed ${sha.safeParse(pr.headRefOid).success ? pr.headRefOid : "an unavailable revision"}. Reverify the new revision.`,
	);
}

export async function watch(
	c,
	read,
	{
		now = Date.now,
		sleep = delay,
		report = emit,
		heartbeat = () => {},
		settled = () => true,
		once = false,
		waitAll = false,
	} = {},
) {
	const deadline = now() + 1000 * c.timeoutSeconds;
	let previous;
	for (;;) {
		const pr = read();
		current(pr, c);
		ensure(pr.state === "OPEN" || once, "PR is no longer open");
		const rows = c.flow.classify(pr.checks, c.checks);
		const blocking = rows.filter((r) => r.blocking);
		const changed = rows.filter(
			(r) =>
				!previous?.some((last) => JSON.stringify(last) === JSON.stringify(r)),
		);
		const removed =
			previous
				?.filter((r) => !rows.some((row) => row.key === r.key))
				.map((r) => r.key) ?? [];
		if (!previous || changed.length || removed.length)
			report("checks", {
				changed,
				...revisions(c, pr.number),
				remaining: blocking.length,
				removed,
			});
		if (!blocking.length) {
			if (settled(pr, rows)) return { pr, rows };
			if (!previous || changed.length)
				report("awaiting-summary", { number: pr.number });
			ensure(
				now() < deadline,
				"The hosted table is stale. Inspect Refresh PR verification and resume.",
			);
		}
		ensure(
			!blocking.some((r) => !["Pending", "Missing"].includes(r.outcome)) ||
				(waitAll &&
					now() < deadline &&
					blocking.some((r) => ["Pending", "Missing"].includes(r.outcome))),
			"Blocking check failed. Fix the revision or rerun the failed workflow and resume.",
		);
		ensure(
			!once && now() < deadline,
			"Checks pending. Resume this template after inspecting missing or delayed jobs.",
		);
		previous = rows;
		await sleep(Math.min(c.pollSeconds * 1000, Math.max(0, deadline - now())));
		heartbeat();
	}
}

function ownership(c, dir, guard) {
	const { repo, remote, api, scripts } = c.flow;
	const receipt = join(dir, "claims.json");
	const resources = [
		`delivery-${hash(c.branch)}`,
		...c.areas.map((area) => `area-${hash(area)}`),
		...(c.issueRestId ? [`issue-${c.issueRestId}`] : []),
	];
	const claim = (action, ...args) =>
		JSON.parse(
			command("python3", [
				"-B",
				join(scripts, "claim.py"),
				action,
				"--remote",
				remote,
				...args,
			]),
		);
	function check() {
		guard?.();
		const batch = claim("batch-readback", "--receipt", receipt);
		ensure(
			batch.leaseGap === false &&
				batch.claims.length === resources.length &&
				resources.every((resource) =>
					batch.claims.some(
						(a) =>
							a.resource === resource &&
							a.run === c.run &&
							a.state === "active" &&
							!a.expired,
					),
				),
			"Reconfirm delivery and area ownership",
		);
		return batch;
	}
	let last = 0;
	function release() {
		const path = join(dir, "released.json");
		if (existsSync(path)) {
			const saved = claim("batch-readback", "--receipt", path);
			ensure(
				saved.claims.every(
					(entry) => entry.run === c.run && entry.state === "released",
				),
				"Inspect the uncertain release receipt",
			);
			return;
		}
		check();
		const result = claim(
			"batch",
			"--batch-action",
			"release",
			"--run",
			c.run,
			"--from-receipt",
			receipt,
			"--receipt",
			path,
			...resources.flatMap((r) => ["--claim", r]),
		);
		ensure(
			result.claims.length === resources.length &&
				result.claims.every(
					(entry) => entry.state === "released" && entry.run === c.run,
				),
			"Verify ownership release",
		);
		emit("ownership-released");
	}
	function heartbeat() {
		if (Date.now() - last < 240000) return;
		const prior = check();
		const fresh = join(dir, `renew-${randomUUID()}.json`);
		const batch = claim(
			"batch",
			"--batch-action",
			"renew",
			"--run",
			c.run,
			"--from-receipt",
			receipt,
			"--receipt",
			fresh,
			...resources.flatMap((r) => ["--claim", r]),
		);
		ensure(!batch.leaseGap, "Claim renewal gap. Inspect the new receipt.");
		renameSync(fresh, receipt);
		last = Date.now();
		emit("ownership-renewed");
		// The helper measures a renewed batch against the preceding expiry.
		if (
			prior.claims.some((a) => Date.parse(a.expires_at) < Date.now() + 360000)
		) {
			last = 0;
			heartbeat();
		}
	}
	function lock(resource, fn) {
		check();
		const a = claim(
			"acquire",
			"--run",
			c.run,
			"--resource",
			resource,
			"--project",
			repo,
		);
		ensure(
			a.run === c.run &&
				!a.expired &&
				a.state === "active" &&
				a.resource === resource &&
				sha.safeParse(a.token).success,
			"Short claim unavailable",
		);
		try {
			return fn({
				UMPIRE_TRACKING_CLAIM_RUN: c.run,
				UMPIRE_TRACKING_CLAIM_TOKEN: sha.parse(a.token),
			});
		} finally {
			claim(
				"release",
				"--run",
				c.run,
				"--resource",
				resource,
				"--expect",
				a.token,
			);
		}
	}
	const clone = () =>
		"clone-" +
		hash(
			hostname() +
				":" +
				realpathSync(
					git("rev-parse", "--path-format=absolute", "--git-common-dir"),
				),
		);
	return {
		check,
		clone: (fn) => lock(clone(), fn),
		heartbeat,
		membership: (project, content, fn) =>
			lock(`project-item-${hash(`${project}\n${content}`)}`, fn),
		pr: (number, fn) => {
			const issue = api(`issues/${number}`);
			ensure(
				issue.number === number &&
					Number.isSafeInteger(issue.id) &&
					issue.pull_request,
				"Cannot identify PR ownership",
			);
			return lock(`issue-${issue.id}`, fn);
		},
		receipt,
		release,
	};
}

async function verify(c, dir, options, owner) {
	const { recipes, repo, cli, installed } = c.flow;
	const common = [
		"--root",
		process.cwd(),
		"--base",
		c.base,
		"--evidence-dir",
		dir,
	];
	if (options.repeat)
		ensure(
			c.local.includes(options.repeat) && options.reason,
			"Choose an existing check and a reason for repetition",
		);
	for (const id of c.local) {
		const [label, ...args] = recipes[id];
		if (!installed && id === "release") args.push(c.base, c.bump);
		const selected =
			options.repeat === id ? ["--repeat-reason", options.reason] : [];
		emit("local", { id });
		owner.heartbeat();
		const child = spawn(
			cli[0],
			[
				...cli.slice(1),
				"pr-verification",
				"run",
				...common,
				"--inputs",
				hash(
					c.head +
						c.base +
						process.version +
						(installed ? JSON.stringify([repo, c.baseBranch, args]) : ""),
				),
				"--id",
				id,
				"--label",
				label,
				...selected,
				"--",
				...args,
			],
			{ stdio: ["ignore", 2, 2] },
		);
		let failure;
		const timer = setInterval(() => {
			try {
				owner.heartbeat();
			} catch (e) {
				failure = e;
				clearInterval(timer);
			}
		}, 30000);
		try {
			const code = await new Promise((ok, fail) => {
				child.once("error", fail);
				child.once("exit", ok);
			});
			if (failure) throw failure;
			ensure(
				code === 0,
				"Local " +
					id +
					" failed. Inspect the failure before --repeat " +
					id +
					" --reason TEXT.",
			);
		} finally {
			clearInterval(timer);
		}
	}
	const draft = join(dir, "draft.md");
	save(draft, c.body);
	const body = invoke(c, [
		"pr-verification",
		"render",
		...common,
		"--body-file",
		draft,
		"--repo",
		repo,
		...(c.task ? ["--task", c.task] : []),
		...options.review,
	]);
	ensure(
		!/ \| (?:Pending|Not reported|Blocked|Fail) \| /.test(body),
		"Resolve outstanding verification before publication",
	);
	return body;
}

function checkRemote({ remote, repo }) {
	for (const target of [["--all"], ["--push", "--all"]]) {
		const url = git("remote", "get-url", ...target, remote);
		ensure(
			["https://github.com/", "git@github.com:", "ssh://git@github.com/"].some(
				(prefix) => [prefix + repo, `${prefix + repo}.git`].includes(url),
			),
			"Select the configured GitHub remote",
		);
	}
}

function syncPreview({ repo }, sync, access) {
	const { mode, destination, githubProject } = sync ?? {};
	const lifecycleSupported =
		["manual", "automatic"].includes(mode) &&
		destination === `github:${repo.toLowerCase()}`;
	const missingPrerequisites = [];
	if (!access?.writesEnabled || !access.workflows?.includes("delivery"))
		missingPrerequisites.push("Enable delivery for this checkout");
	if (!lifecycleSupported)
		missingPrerequisites.push(
			"Select Manual or Automatic sync to this repository",
		);
	return {
		destination,
		githubProject,
		lifecycleSupported,
		missingPrerequisites,
		mode,
	};
}

function prerequisites(c, options, hasStandalone = !c.issueRestId) {
	const root = process.cwd();
	const access =
		options.access ??
		JSON.parse(
			command("bun", [
				"--no-env-file",
				"-e",
				'import {projectAccess} from "./runtime/workflow-access.ts"; console.log(JSON.stringify(await projectAccess(process.cwd())))',
			]),
		);
	const doctor = JSON.parse(
		invoke(c, [
			"doctor",
			"--root",
			root,
			"--workflow",
			c.issueRestId ? "delivery" : "standalone-delivery",
			"--host-writes",
			"enabled",
		]),
	);
	const syncSettings =
		options.sync ??
		JSON.parse(invoke(c, ["setup", "--root", root])).sync?.settings;
	const preview = syncPreview(c.flow, syncSettings, access);
	if (
		preview.lifecycleSupported &&
		preview.mode === "automatic" &&
		!doctor.prLifecycle?.includes("automatic")
	) {
		preview.lifecycleSupported = false;
		preview.missingPrerequisites.push(
			"Use a CLI that supports Automatic PR lifecycle sync",
		);
	}
	if (hasStandalone && syncSettings?.githubProject && !doctor.prLifecycle) {
		preview.lifecycleSupported = false;
		preview.missingPrerequisites.push(
			"Use a CLI that supports standalone sync without Project writes",
		);
	}
	if (!doctor.ready)
		preview.missingPrerequisites.push(
			...(doctor.pending?.length
				? doctor.pending
				: ["Check delivery prerequisites with doctor"]),
		);
	return { sync: syncSettings, ...preview };
}

function membership(repo, n, url) {
	const [, kind, login, number] =
		/^https:\/\/github\.com\/(users|orgs)\/([a-z0-9-]+)\/projects\/([1-9]\d*)$/i.exec(
			url,
		) ?? [];
	ensure(login, "Select a canonical GitHub Project URL");
	const [owner, name] = repo.split("/");
	const { data, errors } = JSON.parse(
		gh(
			"graphql",
			"-f",
			`query=query ProjectMembership($login:String!,$project:Int!,$owner:String!,$name:String!,$n:Int!) {
		account:${kind === "users" ? "user" : "organization"}(login:$login) { projectV2(number:$project) { id url closed } }
		repository(owner:$owner,name:$name) { pullRequest(number:$n) {
			id number projectItems(first:100,includeArchived:true) { totalCount nodes {
				id isArchived project { id } status:fieldValueByName(name:"Status") {
					... on ProjectV2ItemFieldSingleSelectValue { name }
				}
			} }
		} }
	}`,
			"-f",
			`login=${login}`,
			"-F",
			`project=${number}`,
			"-f",
			`owner=${owner}`,
			"-f",
			`name=${name}`,
			"-F",
			`n=${n}`,
		),
	);
	const project = data?.account?.projectV2;
	const pull = data?.repository?.pullRequest;
	const items = pull?.projectItems;
	ensure(
		!errors &&
			project?.id &&
			project.closed === false &&
			project.url.toLowerCase() === url.toLowerCase() &&
			pull?.id &&
			pull.number === n &&
			Array.isArray(items?.nodes) &&
			items.nodes.length === items.totalCount,
		"Cannot verify GitHub Project membership",
	);
	const matches = items.nodes.filter((row) => row.project.id === project.id);
	const [entry] = matches;
	ensure(
		!matches.length ||
			(matches.length === 1 && entry.id && entry.isArchived === false),
		"Inspect archived or conflicting Project membership",
	);
	return {
		contentId: pull.id,
		itemId: entry?.id,
		projectId: project.id,
		status: entry?.status?.name ?? null,
		url,
	};
}

function delivery(c, dir, owner, options) {
	const { repo, remote, baseBranch, api, inspect, refresh, classify, scripts } =
		c.flow;
	const root = process.cwd();
	const state = join(dir, "tracking.json");
	const file = join(dir, "summary.md");
	const cli = (args, env) =>
		JSON.parse(invoke(c, ["track", ...args, "--root", root], env));
	const base = ["--root", root, "--base", c.base];
	const checkRef = () => {
		ensure(
			git("branch", "--show-current") === c.branch &&
				git("rev-parse", "HEAD") === c.head &&
				!git("status", "--porcelain"),
			"Use the clean, committed delivery branch",
		);
		compareBase(c, targetRevision(c));
	};
	checkRemote(c.flow);
	ensure(
		statSync(".git").isFile() && !git("rev-parse", "--show-prefix"),
		"Use the recorded delivery worktree root",
	);
	const common = realpathSync(
		git("rev-parse", "--path-format=absolute", "--git-common-dir"),
	);
	const record = load(join(common, "umpire-worktrees", `${c.run}.json`));
	const { dev, ino } = statSync(root);
	ensure(
		record.schemaVersion === 1 &&
			record.repo === repo &&
			record.run === c.run &&
			record.remote === remote &&
			record.workflow === "delivery" &&
			record.targetBranch === baseBranch &&
			record.branch === `refs/heads/${c.branch}` &&
			JSON.stringify(record.checkout) === JSON.stringify([root, dev, ino]),
		"Wrong registered delivery checkout",
	);
	git("merge-base", "--is-ancestor", sha.parse(record.start), c.head);
	const { sync: syncSettings, missingPrerequisites } = prerequisites(
		c,
		options,
	);
	ensure(!missingPrerequisites.length, missingPrerequisites.join(". "));
	git("check-ref-format", "--branch", c.branch);
	git("merge-base", "--is-ancestor", c.base, c.head);
	ensure(c.base !== c.head, "Empty delivery");
	const operator = JSON.parse(gh("user")).login;
	const read = (number) => {
		const p = inspect(number);
		ensure(
			p.headRefName === c.branch &&
				p.author?.login === operator &&
				p.assignees.nodes.length === 1 &&
				p.assignees.nodes[0].login === operator,
			"PR branch or ownership changed",
		);
		if (options.through === "draft")
			ensure(
				p.state === "OPEN" && p.isDraft === true,
				"Draft delivery requires an open draft PR. Check the authorized stage.",
			);
		return p;
	};
	let item;
	if (existsSync(state)) {
		const saved = load(state);
		ensure(
			saved.run === c.run && saved.branch === c.branch,
			"Use one private directory per delivery",
		);
		item = cli(["show", z.uuid().parse(saved.id)]);
		ensure(
			item.kind === "pull_request" &&
				item.pullRequest?.head === c.branch &&
				item.pullRequest.base === baseBranch,
			"Wrong tracker binding",
		);
	}
	function binding() {
		const links = item?.bindings ?? [];
		ensure(
			links.length === 0 ||
				(links.length === 1 &&
					links[0].target === `github:${repo.toLowerCase()}` &&
					!links[0].pending &&
					/^\d+$/.test(links[0].key)),
			"Inspect the pending or conflicting binding",
		);
		return Number(links[0]?.key);
	}
	function edit(title, body, transition) {
		save(file, body);
		const args = ["--local-only", "--title", title, "--body-file", file];
		if (!item) {
			item = cli([
				"create",
				"pull_request",
				"--draft",
				"--base",
				baseBranch,
				"--head",
				c.branch,
				...args,
			]);
			save(
				state,
				JSON.stringify({ branch: c.branch, id: item.id, run: c.run }),
			);
			emit("local-draft", { id: item.id });
		} else if (
			item.title !== title ||
			item.body !== body ||
			(transition === "--ready" && item.pullRequest.draft) ||
			(transition === "--merged" && !item.pullRequest.merged)
		) {
			const updated = cli([
				"edit",
				item.id,
				"--if-revision",
				String(item.revision),
				...args,
				...(transition ? [transition] : []),
			]);
			item = cli(["show", item.id]);
			ensure(item.revision === updated.revision, "Concurrent local edit");
		}
	}
	const pending = join(dir, "pending-sync.json");
	const identity = ({ title, body }) => hash(JSON.stringify([title, body]));
	function sync(n, title, body, transition, expectedHead = c.head) {
		const key = String(n);
		ensure(n === binding(), "Unexpected pull request");
		const stage =
			transition === "--merged" || item.state === "closed"
				? "done"
				: (item.planning?.stage ?? "backlog");
		const url = c.issueRestId && syncSettings.githubProject;
		const board = url && membership(repo, n, url);
		const mapped = board && syncSettings.stages?.[stage];
		const missing = mapped && !board.itemId;
		const changed = item.body !== body || item.title !== title || transition;
		if (
			!missing &&
			!changed &&
			item.bindings[0].status === "synced" &&
			!existsSync(pending)
		) {
			if (board) emit("project", board);
			return;
		}
		const previous = existsSync(pending)
			? load(pending).before
			: identity(item);
		save(
			pending,
			JSON.stringify({
				after: identity({ body, title }),
				before: previous,
				head: c.head,
				number: n,
				transition,
			}),
		);
		edit(title, body, transition);
		const args = [
			"sync",
			item.id,
			"--target",
			"github",
			"--repo",
			repo,
			"--if-revision",
			String(item.revision),
			...options.review,
		];
		if (transition) args.push("--pr-lifecycle");
		if (!c.issueRestId && syncSettings.githubProject) args.push("--standalone");
		owner.pr(n, (env) => {
			const dispatch = () => {
				const live = read(n);
				if (transition === "--merged")
					ensure(
						live.state === "MERGED" && live.headRefOid === c.head,
						"Verify the merged head",
					);
				else {
					current(live, { ...c, head: expectedHead });
					ensure(live.state === "OPEN", "Closed pull request");
				}
				cli(args, env);
			};
			if (mapped)
				owner.membership(board.projectId, board.contentId, () => {
					const locked = membership(repo, n, url);
					ensure(
						locked.projectId === board.projectId &&
							locked.contentId === board.contentId &&
							locked.itemId === board.itemId,
						"Project membership changed before sync",
					);
					dispatch();
				});
			else dispatch();
		});
		item = cli(["show", item.id]);
		ensure(
			item.bindings.some(
				(b) =>
					b.status === "synced" &&
					b.key === key &&
					b.target === `github:${repo.toLowerCase()}`,
			),
			"Verify local sync before continuing",
		);
		if (board) {
			const after = membership(repo, n, url);
			ensure(
				after.projectId === board.projectId &&
					after.contentId === board.contentId &&
					(!board.itemId || after.itemId === board.itemId) &&
					(!missing || (after.itemId && after.status === mapped)),
				"Check Project membership and status before resuming",
			);
			emit("project", after);
		}
		unlinkSync(pending);
	}
	function reconcile(pr, ready) {
		if (existsSync(pending)) {
			const saved = load(pending);
			ensure(
				saved.number === pr.number &&
					saved.head === c.head &&
					[saved.before, saved.after].includes(identity(item)) &&
					[saved.before, saved.after].includes(identity(pr)) &&
					(!saved.transition || (saved.transition === "--ready" && ready)),
				"Resume the original sync stage after confirming its revision and description",
			);
			return;
		}
		ensure(
			pr.title === item.title && pr.isDraft === item.pullRequest.draft,
			"Review provider edits before updating this PR",
		);
		if (pr.body === item.body) return;
		const revision =
			/\nHead \x60([a-f0-9]{40})\x60 · base \x60([a-f0-9]{40})\x60/.exec(
				item.body,
			);
		ensure(
			revision && pr.title === item.title,
			"Review edits before reconciling CI",
		);
		const old = { baseRefOid: revision[2], headRefOid: revision[1] };
		ensure(
			refresh(pr.body, old, []) === refresh(item.body, old, []),
			"Someone edited the description. Review the change.",
		);
		// Acknowledge only the deterministic table for this head. Stale rows wait
		// for the next workflow event, never accepting arbitrary provider prose.
		ensure(
			pr.body === refresh(item.body, old, classify(pr.checks)),
			"PR checks changed during sync. Wait for the next refresh or review the table.",
		);
		sync(pr.number, item.title, pr.body, undefined, pr.headRefOid);
	}
	function publish(body) {
		edit(c.title, body);
		const flags = c.issueRestId
			? ["--issue-rest-id", c.issueRestId]
			: ["--standalone"];
		const p = owner.clone(() =>
			JSON.parse(
				invoke(c, [
					"publish-pr",
					item.id,
					"--root",
					root,
					"--run",
					c.run,
					"--repo",
					repo,
					"--remote",
					remote,
					"--head-sha",
					c.head,
					"--claim-receipt",
					owner.receipt,
					...c.areas.flatMap((a) => ["--area", a]),
					...flags,
					...options.pair,
					...options.review,
				]),
			),
		);
		item = cli(["show", item.id]);
		ensure(
			p.number === binding() && p.head === c.head && p.repo === repo,
			"Read back the published draft",
		);
		const pr = read(p.number);
		emit("draft", { number: p.number, url: p.url });
		return pr;
	}
	function update(pr, body, ready = false) {
		ensure(pr.state === "OPEN", "Closed pull request");
		compareBase(c, pr.baseRefOid);
		reconcile(pr, ready);
		if (pr.headRefOid !== c.head) {
			git("merge-base", "--is-ancestor", pr.headRefOid, c.head);
			invoke(c, [
				"publication-check",
				...base,
				"--head",
				c.head,
				"--target",
				repo,
				...options.review,
			]);
			owner.clone(() => {
				checkRef();
				const live = read(pr.number);
				compareBase(c, live.baseRefOid);
				ensure(
					live.state === "OPEN" &&
						live.headRefOid === pr.headRefOid &&
						live.body === pr.body,
					"PR moved before push",
				);
				git(
					"push",
					"--no-follow-tags",
					"--recurse-submodules=no",
					`--force-with-lease=refs/heads/${c.branch}:${pr.headRefOid}`,
					remote,
					`${c.head}:refs/heads/${c.branch}`,
				);
			});
			pr = read(pr.number);
		}
		current(pr, c);
		const proposed = refresh(body, pr, classify(pr.checks));
		sync(
			pr.number,
			c.title,
			proposed,
			ready && pr.isDraft ? "--ready" : undefined,
		);
		const after = read(pr.number);
		current(after, c);
		ensure(
			after.state === "OPEN" &&
				after.title === c.title &&
				after.body === proposed &&
				(!ready || !after.isDraft),
			"PR changed before readback. Inspect it before resuming.",
		);
		return after;
	}
	function proof(n, preflight) {
		const packet = join(dir, "accepted.json");
		save(
			packet,
			JSON.stringify({
				acceptedBase: c.base,
				acceptedHead: c.head,
				acceptedTree: git("rev-parse", `${c.head}^{tree}`),
				baseBranch,
				prNumber: n,
				repo,
				schemaVersion: 1,
			}),
		);
		const result = JSON.parse(
			command("python3", [
				"-B",
				join(scripts, "delivery_proof.py"),
				"--live",
				"--repo-dir",
				root,
				"--remote",
				remote,
				"--accepted",
				packet,
				...(preflight ? ["--preflight"] : []),
			]),
		);
		const observedFetchedTarget = sha.parse(result.observedFetchedTarget);
		if (preflight) {
			ensure(result.preflightTargetVerified === true, "Target proof failed");
			compareBase(c, observedFetchedTarget);
			return;
		}
		ensure(result.deliveryTreeVerified === true, "Merge proof failed");
		return {
			mergeCommit: sha.parse(result.savedPullRequest?.mergeCommit?.oid),
			observedFetchedTarget,
		};
	}
	function finish(pr) {
		ensure(
			pr.state === "MERGED" && pr.headRefOid === c.head,
			"Verify the merged head",
		);
		const verified = proof(pr.number, false);
		sync(pr.number, item.title, item.body, "--merged");
		owner.release();
		emit("merged", {
			...revisions(c, pr.number),
			...verified,
			verifiedTree: true,
		});
	}
	function merge(pr) {
		const n = pr.number;
		const subject = join(dir, "squash.txt");
		save(subject, c.title);
		invoke(c, [
			"publication-check",
			"--target",
			`${repo}#${n}`,
			"--message-file",
			subject,
			...options.review,
		]);
		owner.clone(() => {
			checkRef();
			const rules = api(`rules/branches/${encodeURIComponent(baseBranch)}`);
			ensure(
				Array.isArray(rules) && !rules.some((r) => r.type === "merge_queue"),
				"Use the repository merge queue",
			);
			proof(n, true);
			const live = read(n);
			current(live, c);
			requireMergeable(live, c, pr);
			const feedback = [
				`issues/${n}/comments`,
				`pulls/${n}/reviews`,
				`pulls/${n}/comments`,
			].map((path) =>
				api(`${path}?per_page=100`, "--paginate", "--slurp").flat(),
			);
			if (feedback.some((page) => page.length)) {
				const id = hash(JSON.stringify([repo, n, c.head, c.base, feedback]));
				if (options.feedback !== id) {
					emit("review-feedback", { digest: id, number: n });
					throw Object.assign(
						new Error(
							"Review all comments and decisions, then confirm resolved feedback with --feedback DIGEST.",
						),
						{ approval: true },
					);
				}
			}
			const final = read(n);
			current(final, c);
			requireMergeable(final, c, pr);
			options.guard?.();
			const result = api(
				`pulls/${n}/merge`,
				"--method",
				"PUT",
				"-f",
				`sha=${c.head}`,
				"-f",
				"merge_method=squash",
				"-f",
				`commit_title=${c.title}`,
				"-f",
				"commit_message=",
			);
			ensure(
				result.merged === true,
				"Merge is unconfirmed. Read back before retrying.",
			);
		});
		finish(read(n));
	}
	function settled(pr, rows) {
		if (existsSync(pending) || pr.body === item.body) return true;
		// A workflow_run update can trail the final job conclusion.
		ensure(
			refresh(pr.body, pr, []) === refresh(item.body, pr, []),
			"Someone edited the description. Review the change.",
		);
		return refresh(item.body, pr, rows) === pr.body;
	}
	return { binding, checkRef, finish, merge, publish, read, settled, update };
}

export function requireMergeable(pr, c, expected) {
	ensure(
		pr.reviewThreads?.totalCount === pr.reviewThreads?.nodes?.length &&
			pr.reviewThreads?.nodes.every((thread) => thread.isResolved),
		"Resolve open review threads and check the full feedback inventory",
	);
	ensure(
		pr.state === "OPEN" &&
			!pr.isDraft &&
			pr.body === expected.body &&
			pr.title === expected.title &&
			pr.mergeable === "MERGEABLE" &&
			["CLEAN", "UNSTABLE"].includes(pr.mergeStateStatus) &&
			[null, "", "APPROVED"].includes(pr.reviewDecision),
		"Merge or review requirements are pending",
	);
	const rows = c.flow.classify(pr.checks, c.checks);
	ensure(
		!rows.some((r) => r.blocking) &&
			c.flow.refresh(pr.body, pr, rows) === pr.body,
		"Checks or PR evidence changed. Resume verification.",
	);
}
export async function awaitRerun(
	c,
	run,
	before,
	read,
	heartbeat,
	sleep = delay,
	now = Date.now,
) {
	const failed = before.checks.filter(
		(check) =>
			check.checkSuite?.workflowRun?.databaseId === run.id &&
			check.conclusion !== "SUCCESS" &&
			check.conclusion !== "SKIPPED",
	);
	const until = now() + c.timeoutSeconds * 1000;
	for (;;) {
		const { attempt, pr } = read();
		current(pr, c);
		ensure(
			pr.state === "OPEN" &&
				attempt.id === run.id &&
				attempt.head_sha === c.head,
			"Rerun identity changed",
		);
		if (
			attempt.run_attempt > run.run_attempt &&
			failed.length &&
			failed.every((old) =>
				pr.checks.some(
					(check) =>
						check.name === old.name &&
						check.checkSuite?.workflowRun?.databaseId === run.id &&
						check.databaseId !== old.databaseId,
				),
			)
		)
			return;
		ensure(
			now() < until,
			"Rerun not visible. Inspect Actions and resume without --rerun.",
		);
		heartbeat();
		await sleep(Math.min(c.pollSeconds * 1000, Math.max(0, until - now())));
	}
}
async function apply(c, dir, options) {
	const { repo, api, classify } = c.flow;
	const owner = ownership(c, dir, options.guard);
	const flow = delivery(c, dir, owner, options);
	const number = flow.binding();
	if (number) {
		const pr = flow.read(number);
		if (pr.state === "MERGED") return flow.finish(pr);
		ensure(pr.state === "OPEN", "Investigate the closed PR");
	}
	flow.checkRef();
	const body = await verify(c, dir, options, owner);
	await options.confirm?.();
	flow.checkRef();
	let pr = number ? flow.read(number) : flow.publish(body);
	if (number && pr.headRefOid !== c.head) pr = flow.update(pr, body);
	current(pr, c);
	if (options.rerun) {
		const id = Number(options.rerun);
		ensure(
			classify(pr.checks, c.checks).some(
				(r) => r.run === id && ["Fail", "Blocked"].includes(r.outcome),
			),
			"Choose a failed Actions run for this revision",
		);
		const run = api(`actions/runs/${id}`);
		ensure(
			run.head_sha === c.head &&
				run.status === "completed" &&
				run.event === "pull_request" &&
				run.pull_requests.some((p) => p.number === pr.number),
			"Wrong workflow run",
		);
		owner.check();
		const live = flow.read(pr.number);
		current(live, c);
		ensure(live.state === "OPEN", "Closed pull request");
		gh(
			`repos/${repo}/actions/runs/${id}/rerun-failed-jobs`,
			"--method",
			"POST",
		);
		emit("rerun", { id, number: pr.number });
		await awaitRerun(
			c,
			run,
			pr,
			() => ({ attempt: api(`actions/runs/${id}`), pr: flow.read(pr.number) }),
			owner.heartbeat,
		);
	}
	if (options.through === "draft") {
		flow.update(flow.read(pr.number), body);
		return emit("draft-confirmed", revisions(c, pr.number));
	}
	const { pr: checked } = await watch(c, () => flow.read(pr.number), {
		heartbeat: owner.heartbeat,
		settled: flow.settled,
	});
	await options.confirm?.();
	const approved = flow.update(checked, body, options.through !== "checks");
	emit(approved.isDraft ? "verified" : "ready", revisions(c, pr.number));
	if (options.through === "merge") flow.merge(approved);
}

export async function main(args, project, scriptsDir, permissions = {}) {
	const string = { type: "string" };
	const { positionals, values: v } = parseArgs({
		allowPositionals: true,
		args,
		options: {
			apply: { type: "boolean" },
			"attribution-review": string,
			"expected-head": string,
			feedback: string,
			once: { type: "boolean" },
			preflight: { type: "boolean" },
			reason: string,
			release: string,
			repeat: string,
			rerun: string,
			reviewed: { ...string, multiple: true },
			"reviewed-commit-and-push": string,
			through: { ...string, default: "checks" },
			"version-branch": string,
			"wait-all": { type: "boolean" },
			watch: string,
		},
	});
	ensure(
		(v.preflight
			? positionals.length > 0 && !v.apply && !v.watch
			: positionals.length === 1) &&
			["draft", "checks", "ready", "merge"].includes(v.through) &&
			!(v.apply && v.watch) &&
			(!v.once || v.watch) &&
			(!v["wait-all"] || (v.watch && !v.once)),
		"Use the PR helper with TEMPLATE [--preflight [TEMPLATE ...] | --watch NUMBER [--once|--wait-all] | --apply --through draft|checks|ready|merge]",
	);
	const pair = [];
	for (const key of [
		"reviewed-commit-and-push",
		"attribution-review",
		"expected-head",
		"release",
		"version-branch",
	]) {
		if (v[key] !== undefined) pair.push(`--${key}`, v[key]);
	}
	const file = realpathSync(positionals[0]);
	const c = template(load(file), project, scriptsDir);
	const { repo, gates, inspect, baseBranch } = c.flow;
	if (v.watch) {
		const n = Number(v.watch);
		await watch(c, () => inspect(n), { once: v.once, waitAll: v["wait-all"] });
		return emit("verified", revisions(c, n));
	}
	if (v.preflight) {
		const plans = [
			c,
			...positionals
				.slice(1)
				.map((path) => template(load(realpathSync(path)), project, scriptsDir)),
		];
		checkRemote(c.flow);
		const observedBase = targetRevision(c);
		const { sync: _, ...settings } = prerequisites(
			plans.find((plan) => plan.issueRestId) ?? c,
			permissions,
			plans.some((plan) => !plan.issueRestId),
		);
		return emit("preflight", {
			...settings,
			baseBranch,
			observedBase,
			order: plans.map(({ base, head, branch }, i) => ({
				base,
				branch,
				head,
				recheckAfter: plans[i - 1]?.branch,
				stale: base !== observedBase,
			})),
			repo,
		});
	}
	if (!v.apply)
		return emit("preview", {
			...(permissions.access &&
				syncPreview(c.flow, permissions.sync, permissions.access)),
			base: c.base,
			baseBranch,
			branch: c.branch,
			checks: c.checks,
			gates,
			head: c.head,
			local: c.local,
			repo,
			through: v.through,
		});
	const dir = dirname(file);
	ensure(
		!dir.startsWith(process.cwd() + sep) &&
			dir !== process.cwd() &&
			(statSync(dir).mode & 0o077) === 0,
		"Keep each template and receipts in a private directory outside the checkout",
	);
	const reviewed = v.reviewed?.map((d) => digest.parse(d)).join(",");
	const lock = join(dir, "active");
	writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
	try {
		await apply(c, dir, {
			...v,
			...permissions,
			pair,
			review: reviewed ? ["--reviewed", reviewed] : [],
		});
	} finally {
		unlinkSync(lock);
	}
}
