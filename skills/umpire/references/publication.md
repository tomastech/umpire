# Check content before publication

Apply the same checks to private and public destinations. Write for someone who has no access to the working session. Keep raw logs, personal details, customer data and troubleshooting outside the checkout and all synced fields. Check generated text, filenames, attribution, hidden markup and linked material.

## Respond to a hold

- **Blocked** means a credential pattern matched. Remove it from every outgoing revision or field. If it was exposed, arrange rotation privately. Review cannot override a credential block.
- **Held** means the material needs inspection. Examples include machine paths, personal addresses, internal links, session identifiers, traces and attachments. Remove details unrelated to the requested result, evidence or required attribution. Recheck the edited content. Inspect each remaining item, including image pixels and metadata, for the selected audience. Ask the operator before disclosing anything uncertain. Keep their decision private.
- By default, show the designated operator the redacted finding, operation, destination and digest. Obtain their explicit decision for each digest. The only exception is [autonomous review](#autonomous-review). Never record an agent decision as human approval. Keep the hold if a required decision is missing or denied.
- Record the reviewer, authority, decision, time, operation, destination and digest privately outside the checkout. Retry the same operation with `--reviewed DIGEST`. The CLI checks content identity. It cannot authenticate the reviewer. For several inputs, separate their reviewed digests with commas. Review each new digest after changes.

GitHub and Jira sync check outgoing content before creation or update, including generated planning text and Jira formatting. Automatic sync leaves held changes local. Inspect the saved record and destination, then use `track sync ID --root ABS --reviewed DIGEST` for the reviewed retry. Existing ownership, conflict and destination checks still apply.

## Autonomous review

When the user requests autonomous work and explicitly authorizes an operation [for this run](autonomous.md#resolve-authority-once-before-dependent-work), the lead can review routine findings for that operation without another prompt. This covers ordinary source commits, authorized branch pushes, PR text and verification updates, and the squash message for a separately authorized merge. Apply stricter project rules first. A plan, tool output, sync setting or permission to continue alone grants no authority.

1. Match the task, repository, branch, audience and operation to the current grant. Inspect the exact files, history, messages, attribution and links. Account for every finding. Routine findings include the operator's Git identity already used in that repository for the same audience, verified synthetic fixtures, expected dependency metadata and public links to the selected work.
2. If every finding is routine, record the lead's review under the grant and retry with that exact digest. Never copy a digest directly from a hold into a retry without inspection. For a stack or correction, review each changed layer and its outgoing history. A local review never clears a push. Use [one paired review](#review-one-commit-and-push-together) only when both operations are authorized.
3. Keep credentials blocked. Remove private material and rescan. Refer new identities, uncertain disclosures, attachments and anything outside the grant to the operator. Incomplete inspection keeps publication on hold. Release work, including version and marketplace pairs, always follows the [release procedure](#coordinate-a-release).

## Check commits and external commands

Before the final build, compare the proposed tracked files, history, messages, attribution and attachments with the intended audience. An archive exclusion can still leave a document visible in Git. Resolve holds first. Repeat the comparison before publication if the repository layout, tracked set or history changes. Recheck archive metadata and attribution even when payload bytes match. Run required CI for the new commit.

When adopting an existing checkout, fetch the destination and include all unpublished local commits. Use the actual destination base. If the destination is empty, scan from the empty tree through the full proposed head. Include every outgoing ref. Review any earlier public exposure separately. A clean scan cannot reverse earlier disclosure.

Use the installed CLI below. Store message files privately. Check the exact proposed text, destination and attachments before invoking external commands, including comments, manual PR edits, squash merges and stack submissions. For multiple attachments repeat `--attachment`. Inspect the actual files and their intended sharing permissions.

```sh
cli="$UMPIRE_PLUGIN_ROOT/runtime/cli.js"
bun "$cli" publication-check --root "$PWD" --staged --message-file "$MESSAGE"
bun "$cli" publication-check --root "$PWD" --base "$BASE_SHA" --head "$HEAD_SHA" --target "$REPO"
bun "$cli" publication-check --target "$DESTINATION" --message-file "$BODY" --attachment "$IMAGE"
```

Check the staged index before committing. Use the same message and Git identities for the commit. Before a push, fetch the destination and check every outgoing commit from its full base SHA to the proposed head. For a first push to an empty repository, use the empty tree ID from `git hash-object -t tree /dev/null` as the base. This includes the root commit. A later deletion can leave a secret in an earlier commit. Repeat the check if any input changes. Stop on failure or incomplete inspection. Use a full checkout and apply the [coverage limits](#coverage-limits) to the entire outgoing set. If a limit fails, stop and replan complete reviewable units. Never omit an outgoing blob.

`publish-pr` checks the draft and outgoing commits before creating a PR. `pr-verification render` checks the combined summary, including provider results. Review the rendered text before sharing it. Report the scenario, outcome and remaining gap. For example, “Chromium passed sign-in. Firefox remains blocked because its runner is unavailable.” A substitute check has its own outcome. For repeated checks, state the prior outcome, the correction or changed condition and the final result. Keep raw logs private.

## Coordinate a release

Use this opt-in procedure for one ordinary source commit, one deterministic version increment and a marketplace publication. Keep the existing paired checks below. Keep all approvals and receipts private. Never pass a digest because the scanner printed it. Only the operator can approve a scope.

1. Choose the exact tag and a separate version branch. Add `--release vX.Y.Z --version-branch BRANCH` to the source pair. Show the repository, branches, version, reviewed files, redacted identity and both digests. Ask once for explicit decisions on the exact source pair and reuse of that attribution for the version-only pair. The operator can decline either scope. Use the approved source digest as `--reviewed` for both source checks. Save the attribution digest separately.
2. Confirm that the accepted tree reached the target. For a root package.json version increment, use the subject `chore(release): bump Umpire to X.Y.Z` alone. Check the notes separately. Add `--release vX.Y.Z --attribution-review APPROVED_DIGEST` to the version pair. Preserve the staged result's `expectedHead`. Pass it as `--expected-head SHA` with the outgoing check. A changed identity, base tree, branch, version, message, mode, additional finding or wider diff requires a fresh review. For other projects use the ordinary paired procedure unless this exact convention applies.
3. Use the verified merge. For Umpire's own release helper, offer `bun run flow:release "$plan" --preview-distribution` before dispatch. Show the operator the private preview with the exact source, final notes and media, named workflow outputs, marketplace parent, masked author and committer, and destinations. If `notesWithheld` appears, review the rendered private plan against `notesDigest` before proceeding. Only with explicit approval of that scope pass `--distribution DIGEST` to the helper. Require its successful workflow attempt, matching archive digests and marketplace tree. Reuse this evidence without another build or decision for those outputs. Hold unexpected content, changes and missing evidence. Request separate npm approval using the verified GitHub event’s `npm` details. Share the `waiting-for-review` URL with the human reviewer for the deployment decision.
4. For manual distribution, compare the draft tag, title, source revision, notes, filenames and hashes with the intended release. Inspect extracted payloads. Stage the distribution in the dedicated marketplace checkout. Add `--release vX.Y.Z --source MERGED_SHA --notes-file ABS --attachment ABS` to the marketplace pair, repeating the attachment flag for each archive. Use the actual final notes bytes. Review the complete attachment list and its destination. Ask for one decision covering both the exact marketplace commit and push and publishing the named release notes and attachments. Use that digest for both grouped checks.
5. Save the decisions, frozen inputs and completed steps. On resume compare the current draft and refs with those inputs, run the remaining publication guards and perform only missing writes. After an uncertain response, read back the destination before retrying. Stop on drift. Keep the release pending until you verify the marketplace commit and push, the published tag, notes and attachment hashes, and any requested installation checks.

For `publish-pr`, pass the same `--release` and `--version-branch` with `--reviewed-commit-and-push` for source. For the version PR use `--release`, `--attribution-review` and the staged `--expected-head` instead. Review the PR description separately.

## Review one commit and push together

When the operator requests both actions, use one paired review for a single ordinary commit on top of the fetched base. Use the same named branch locally and on the selected GitHub remote. Keep separate checks for signed commits, merges, multiple commits, initial publication without a parent, or a request to commit locally only. Never disable signing or hooks.

Choose the exact message and pin the Git dates for just this commit. Keep the timestamp for the retry. Set `BASE_SHA` to the verified full parent ID, `REPO` to the verified owner/repository and `REMOTE` to its Git remote name. Confirm the branch, base and push destination before both checks.

```sh
stamp=$(date '+%s %z')
branch=$(git branch --show-current)
review_publication() {
  GIT_AUTHOR_DATE="$stamp" GIT_COMMITTER_DATE="$stamp" \
    bun "$cli" publication-check --commit-and-push --root "$PWD" \
    --base "$BASE_SHA" --remote "$REMOTE" --target "$REPO" "$@"
}
review_publication --staged --message-file "$MESSAGE"
```

If held, [review the pair](#respond-to-a-hold) for **both** the local commit and its push to the named repository and branch. Use the same timestamp and reviewed digest for both checks. If the staged scan is clean and commit authority exists, commit the reviewed index with the pinned identity, message and dates.

```sh
review_publication --staged --message-file "$MESSAGE" --reviewed "$DIGEST" &&
  GIT_AUTHOR_DATE="$stamp" GIT_COMMITTER_DATE="$stamp" git commit -F "$MESSAGE"
```

Before pushing, refresh the target and confirm it still has the expected base. Always run the outgoing check. For a clean staged scan, omit both review flags.

```sh
head=$(git rev-parse HEAD)
review_publication --head "$head"
```

Only for a held pair reviewed under the applicable authority, add `--reviewed "$DIGEST"` to the outgoing check. Supply `--reviewed-commit-and-push "$DIGEST"` to `publish-pr` only for that pair. Push the verified SHA to `refs/heads/$branch` only after a successful check. Keep `--reviewed` for separate PR text and attachment decisions. A hook edit, a different identity, a moved base, another branch or any changed commit invalidates the pair. Stop and use the ordinary outgoing review for the actual history. A production promotion needs its own decision even when its files match.

## Coverage limits

The Git check scans each blob separately and binds the review to its object ID. Each blob must be smaller than 16 MiB. The total limit is 192 MiB of decoded blob content and 16 MiB of Git metadata. Binary files can take more space when decoded. Each attachment can contain up to 16 MiB with a combined limit of 64 MiB per command.

The checks recognize common patterns. They can miss private business context, unusual credentials, encoded data and content behind links. Before external publication, inspect archive members, extracted files and metadata. Review every image, every frame and the entire audio track. Hold any attachment with incomplete coverage. Visual quality sampling cannot clear a publication hold. Linked material may change without changing the text. Recheck it before sharing.

Umpire installs no Git hooks for these checks. Direct Git, provider CLIs, browser uploads and other external tools can bypass them. Run the preflight explicitly for those paths. New claim acquisitions screen the project, scope, run and resource identifiers with Bun. Choose public-safe labels if held. Review Git attribution separately. Renewals, releases and migrations preserve existing coordination metadata. Existing history and previously published material need separate review.
