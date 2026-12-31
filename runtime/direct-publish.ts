import { createHash } from "node:crypto";
import { lstat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { sha } from "@umpire/contracts/contracts";
import { githubRepo } from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { matchesGitHubRemote } from "./github-remote.ts";
import { publishedSummaryBase } from "./pr-verification.ts";
import { ProcessFailure, runProcess } from "./process.ts";
import { readBoundedText } from "./project-profile.ts";
import { assertPublishable } from "./publication.ts";
import { checkCommitAndPush, checkCommits } from "./publication-git.ts";
import { githubAdapter, githubApi, githubOperator } from "./tracking-github.ts";
import { humanCreator } from "./tracking-identity.ts";
import {
	itemId,
	TrackingError,
	TrackingStore,
	trackingSource,
} from "./tracking-store.ts";
import { synchronize } from "./tracking-sync.ts";
import { projectAccess } from "./workflow-access.ts";

const side = z.object({
	ref: z.string(),
	repo: z.object({ full_name: z.string() }),
});
const user = z.object({ login: z.string() });
const pull = z.object({
	assignees: z.array(user),
	base: side.extend({ sha: sha.optional() }),
	body: z.string().nullable(),
	draft: z.boolean(),
	head: side.extend({ sha }),
	number: z.number().int().positive(),
	state: z.enum(["open", "closed"]),
	title: z.string(),
	user,
});
const claimBatch = z.object({
	claims: z.array(
		z.object({
			expired: z.literal(false),
			resource: z.string(),
			run: z.string(),
			state: z.literal("active"),
		}),
	),
	leaseGap: z.literal(false),
});

export async function publishPullRequest(args: string[]) {
	const { positionals, values } = parseArgs({
		allowPositionals: true,
		args,
		options: {
			area: { multiple: true, type: "string" },
			"attribution-review": { type: "string" },
			"claim-receipt": { type: "string" },
			"expected-head": { type: "string" },
			"head-sha": { type: "string" },
			"issue-rest-id": { type: "string" },
			release: { type: "string" },
			remote: { type: "string" },
			repo: { type: "string" },
			reviewed: { type: "string" },
			"reviewed-commit-and-push": { type: "string" },
			root: { type: "string" },
			run: { type: "string" },
			standalone: { type: "boolean" },
			"version-branch": { type: "string" },
		},
	});
	const receipt = values["claim-receipt"];
	const {
		release: tag,
		"version-branch": versionBranch,
		"attribution-review": attribution,
		"expected-head": expectedHead,
		"reviewed-commit-and-push": paired,
	} = values;
	if (
		tag !== undefined ||
		versionBranch !== undefined ||
		attribution !== undefined ||
		expectedHead !== undefined
	) {
		if (
			!tag ||
			!(
				(versionBranch && paired && !attribution && !expectedHead) ||
				(attribution && expectedHead && !paired && !versionBranch)
			)
		)
			throw new TrackingError(
				"Select the approved release source pair or version-only pair.",
			);
	}
	if (
		positionals.length !== 1 ||
		!values.root ||
		!receipt ||
		!isAbsolute(receipt) ||
		!values.area?.length ||
		Boolean(values.standalone) === Boolean(values["issue-rest-id"])
	)
		throw new TrackingError(
			"Select one local draft ID, --root ABS, --repo, --remote, --run, --head-sha, --claim-receipt ABS, each --area and either --issue-rest-id or --standalone.",
		);
	const id = itemId.parse(positionals[0]);
	const repo = githubRepo.parse(values.repo);
	const remote = z
		.string()
		.regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/)
		.parse(values.remote);
	const headSha = sha.parse(values["head-sha"]);
	const run = z.uuid().parse(values.run);
	const issue = z
		.string()
		.regex(/^[1-9][0-9]{0,19}$/)
		.optional()
		.parse(values["issue-rest-id"]);
	const areas = values.area.map((key) => z.string().min(1).max(200).parse(key));
	const access = await projectAccess(values.root);
	const root = access.projectRoot;
	if (!access.writesEnabled || !access.workflows?.includes("delivery"))
		throw new TrackingError(
			"Enable GitHub delivery for this checkout before publication.",
		);
	if (issue && access.tracker !== "github")
		throw new TrackingError(
			"Use --standalone for repository-only delivery with Local or Jira tracking.",
		);
	if (!(await lstat(join(root, ".git"))).isFile())
		throw new TrackingError("Use the owning linked delivery worktree.");

	const git = (...argv: string[]) =>
		runProcess("git", argv, { cwd: root, env: { GIT_TERMINAL_PROMPT: "0" } });
	const store = await TrackingStore.open(root);
	try {
		let unlock: () => void = store.lock(id, "direct-publication");
		try {
			const adapter = githubAdapter(root, repo, undefined, false, headSha);
			const item = store.get(id);
			const binding = store.binding(id, adapter.target);
			const branch = item.pullRequest;
			if (
				item.kind !== "pull_request" ||
				item.state !== "open" ||
				!branch ||
				!branch.draft ||
				branch.head === branch.base ||
				binding?.pending ||
				binding?.review
			)
				throw new TrackingError(
					"Select an open local draft with a distinct delivery branch and no unresolved binding.",
				);
			assertPublishable(
				{ body: item.body, branch, headSha, id, repo, title: item.title },
				values.reviewed,
			);
			const verificationBase = publishedSummaryBase(item.body, headSha);
			const headRef = `refs/heads/${branch.head}`;
			const baseRef = `refs/heads/${branch.base}`;
			const expectedBase = `${verificationBase}\t${baseRef}`;
			const moved = new TrackingError(
				"The target branch moved. Render the verification summary again for the current base.",
			);
			await git("check-ref-format", headRef);
			await git("check-ref-format", baseRef);
			const actor = await humanCreator(root, (await trackingSource(root)).git);
			if (
				store.syncAuthority(id, actor, "github") !== "owned" ||
				actor.email?.toLowerCase() !==
					store.show(id).local?.creatorEmail?.toLowerCase()
			)
				throw new TrackingError(
					"Publish the draft as its recorded human creator and owner.",
				);
			const operator = await githubOperator(root);
			const hash = (value: string) =>
				createHash("sha256").update(value).digest("hex");
			const required = [
				`delivery-${hash(branch.head)}`,
				...areas.map((area) => `area-${hash(area)}`),
				...(issue ? [`issue-${issue}`] : []),
			];
			const common = await git(
				"rev-parse",
				"--path-format=absolute",
				"--git-common-dir",
			);
			const recordPath = join(common, "umpire-worktrees", `${run}.json`);
			const verifySource = async () => {
				const record = await readBoundedText(recordPath, 8192).catch(() => {
					throw new TrackingError(
						"Select the recorded worktree and target for this delivery run.",
					);
				});
				const { dev, ino } = await lstat(root);
				const source = z
					.object({
						branch: z.literal(headRef),
						checkout: z.tuple([
							z.literal(root),
							z.literal(dev),
							z.literal(ino),
						]),
						remote: z.literal(remote),
						repo: z.literal(repo),
						run: z.literal(run),
						schemaVersion: z.literal(1),
						start: sha,
						targetBranch: z.literal(branch.base),
						workflow: z.literal("delivery"),
					})
					.safeParse(JSON.parse(record));
				if (!source.success || source.data.start.length !== headSha.length)
					throw new TrackingError(
						"Select the recorded worktree and target for this delivery run.",
					);
				const fetch = await git("remote", "get-url", "--all", remote);
				const push = await git("remote", "get-url", "--push", "--all", remote);
				if (!matchesGitHubRemote(repo, fetch, push))
					throw new TrackingError(
						"The configured fetch and push remote must identify the selected GitHub repository.",
					);
				if (
					(await git("symbolic-ref", "HEAD")) !== headRef ||
					(await git("rev-parse", "HEAD")) !== headSha ||
					(await git("status", "--porcelain")) ||
					store.get(id).revision !== item.revision ||
					store.syncAuthority(id, actor, "github") !== "owned"
				)
					throw new TrackingError(
						"The local draft, ownership, or clean delivery checkout changed.",
					);
				if (source.data.start === headSha)
					throw new TrackingError(
						"Commit the delivery before publishing the draft.",
					);
				await git(
					"merge-base",
					"--is-ancestor",
					source.data.start,
					headSha,
				).catch(() => {
					throw new TrackingError(
						"The submitted head must descend from the recorded starting base.",
					);
				});
			};
			const verifyWrite = async (creating = false) => {
				await verifySource();
				if (
					creating &&
					(await git("ls-remote", "--refs", remote, baseRef)) !== expectedBase
				)
					throw moved;
				const claims = claimBatch.safeParse(
					JSON.parse(
						await runProcess(
							"bun",
							[
								"--no-env-file",
								fileURLToPath(new URL("../scripts/claim.mjs", import.meta.url)),
								"batch-readback",
								"--remote",
								remote,
								"--receipt",
								receipt,
							],
							{ cwd: root },
						),
					),
				);
				if (
					!claims.success ||
					claims.data.claims.some((claim) => claim.run !== run) ||
					!required.every((resource) =>
						claims.data.claims.some((claim) => claim.resource === resource),
					)
				)
					throw new TrackingError(
						"Select a current receipt for this run's delivery, declared areas, and any tracked issue claim.",
					);
			};
			const lookup = async () => {
				const query = new URLSearchParams({
					head: `${repo.split("/")[0]}:${branch.head}`,
					per_page: "100",
					state: "all",
				});
				const matches = z
					.array(z.array(pull))
					.parse(
						await githubApi(
							root,
							"GET",
							`repos/${repo}/pulls?${query}`,
							undefined,
							true,
						),
					)
					.flat();
				if (matches.length === 0 && !binding) return undefined;
				const [found] = matches;
				if (
					matches.length !== 1 ||
					found.state !== "open" ||
					found.head.ref !== branch.head ||
					found.head.sha !== headSha ||
					found.base.ref !== branch.base ||
					found.base.sha !== verificationBase ||
					[found.head, found.base].some(
						(ref) => ref.repo.full_name.toLowerCase() !== repo.toLowerCase(),
					) ||
					found.user.login.toLowerCase() !== operator ||
					found.assignees.length !== 1 ||
					found.assignees[0].login.toLowerCase() !== operator ||
					(binding
						? binding.key !== String(found.number)
						: !found.draft ||
							found.title !== item.title ||
							(found.body ?? "").trimEnd() !== item.body.trimEnd())
				)
					throw new TrackingError(
						`GitHub has a conflicting pull request for this delivery${matches.length === 1 ? ` (#${found.number})` : ""}. Inspect it before retrying.`,
					);
				if (
					binding &&
					publishedSummaryBase(found.body ?? "", headSha) !== verificationBase
				)
					throw new TrackingError(
						"Refresh the published verification summary for the current base.",
					);
				return found;
			};

			await verifySource();
			let found = await lookup();
			const reused = found !== undefined;
			if (!found) {
				const remoteHead = () => git("ls-remote", "--refs", remote, headRef);
				const expected = `${headSha}\t${headRef}`;
				const refs = (
					await git("ls-remote", "--refs", remote, baseRef, headRef)
				).split("\n");
				if (!refs.includes(expectedBase)) throw moved;
				const observed = refs.includes(expected);
				if (refs.length !== (observed ? 2 : 1))
					throw new TrackingError(
						"The remote delivery branch points to another revision.",
					);
				if (paired !== undefined || tag)
					await checkCommitAndPush(
						root,
						{ base: verificationBase, head: headSha },
						{ remote, target: repo },
						paired,
						tag ? { attribution, expectedHead, tag, versionBranch } : undefined,
					);
				else
					await checkCommits(
						root,
						verificationBase,
						headSha,
						values.reviewed,
						repo,
					);
				if (!observed) {
					await verifyWrite(true);
					await git(
						"push",
						"--no-follow-tags",
						"--recurse-submodules=no",
						`--force-with-lease=${headRef}:`,
						remote,
						`${headSha}:${headRef}`,
					).catch(async (error: unknown) => {
						if (
							!(error instanceof ProcessFailure) ||
							(await remoteHead()) !== expected
						)
							throw error;
					});
				}
				await verifyWrite(true);
				if ((await remoteHead()) !== expected)
					throw new TrackingError(
						"GitHub did not confirm the pushed revision.",
					);
				await runProcess(
					"gh",
					[
						"pr",
						"create",
						"--repo",
						`github.com/${repo}`,
						"--head",
						branch.head,
						"--base",
						branch.base,
						"--draft",
						"--assignee",
						"@me",
						`--title=${item.title}`,
						"--body-file",
						"-",
					],
					{ cwd: root, env: { GH_PROMPT_DISABLED: "1" }, stdin: item.body },
				).catch((error: unknown) => {
					if (!(error instanceof ProcessFailure)) throw error;
				});
				found = await lookup();
				if (!found)
					throw new TrackingError(
						"GitHub did not confirm draft creation. Retry publication to check the destination first.",
					);
			} else await verifyWrite();
			// Binding acquires the same item lock and rechecks the exact head and local revision.
			unlock();
			unlock = () => {};
			await synchronize(store, id, adapter, actor, {
				createdHere: true,
				expectedRevision: item.revision,
				externalKey: String(found.number),
				reviewed: values.reviewed,
			});
			return {
				base: branch.base,
				draft: found.draft,
				head: headSha,
				id,
				number: found.number,
				publication: reused ? "reused" : "confirmed",
				repo,
				url: `https://github.com/${repo}/pull/${found.number}`,
			};
		} finally {
			unlock();
		}
	} catch (error) {
		if (error instanceof ProcessFailure) throw new TrackingError(error.message);
		throw error;
	} finally {
		store.close();
	}
}
