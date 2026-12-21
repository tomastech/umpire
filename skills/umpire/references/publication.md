# Check content before publication

Apply the same checks to private and public destinations. Write for someone who has no access to the working session. Keep raw logs, personal details, customer data and troubleshooting outside the checkout and all synced fields. Check generated text, filenames, attribution, hidden markup and linked material.

## Respond to a hold

- **Blocked** means a credential pattern matched. Remove it from every outgoing revision or field. If it was exposed, arrange rotation privately. Review cannot override a credential block.
- **Held** means the material needs inspection. Examples include machine paths, personal addresses, internal links, session identifiers, traces and attachments. Prefer removing unnecessary details. Inspect each remaining item, including image pixels and metadata, for the selected audience. Ask the operator before disclosing anything uncertain. Keep their decision private.
- Permission to publish does not clear a hold. Show the designated operator the redacted finding, operation, destination and digest. Obtain their explicit decision for each digest. Never supply the approval yourself. Record the approver, decision, time, operation, destination and digest in the private evidence outside the checkout. If approval is missing or denied, keep the hold.
- After approval, retry the same operation with `--reviewed DIGEST` using the exact digest from the hold. The CLI checks content identity. It cannot authenticate the approver. If one operation checks several inputs, pass their approved digests separated by commas. Keep commit and push decisions separate unless the operator approves [one exact commit and push](#review-one-commit-and-push-together). Review each new digest after changes.

GitHub and Jira sync check outgoing content before creation or update, including generated planning text and Jira formatting. Automatic sync leaves held changes local. Inspect the saved record and destination, then use `track sync ID --root ABS --reviewed DIGEST` for the reviewed retry. Existing ownership, conflict and destination checks still apply.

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

Check the staged index before committing. Use the same message and Git identities for the commit. Before a push, fetch the destination and check every outgoing commit from its full base SHA to the proposed head. For a first push to an empty repository, use the empty tree ID from `git hash-object -t tree /dev/null` as the base. This includes the root commit. A later deletion can leave a secret in an earlier commit. Repeat the check if any input changes. Stop on failure or incomplete inspection. Use a full checkout and split oversized changes when needed.

`publish-pr` checks the draft and outgoing commits before creating a PR. `pr-verification render` checks the combined summary, including provider results. Review the rendered text before sharing it. Report the scenario, outcome and remaining gap. For example, “Chromium passed sign-in. Firefox remains blocked because its runner is unavailable.” A substitute check has its own outcome. Keep failures and material retries visible.

## Review one commit and push together

When the operator has requested both actions, prefer one scoped review for a single ordinary commit on top of the fetched base. Use the same named branch locally and on the selected GitHub remote. Keep separate checks for signed commits, merges, multiple commits, initial publication without a parent, or a request to commit locally only. Never disable signing or hooks.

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

If held, show the redacted finding and digest. Request one explicit decision covering **both** the local commit and its push to the named repository and branch. Record the decision privately. For a clean check use the ordinary clean workflow. After approval of a held pair, use the same timestamp and approved digest.

```sh
review_publication --staged --message-file "$MESSAGE" --reviewed "$DIGEST" &&
  GIT_AUTHOR_DATE="$stamp" GIT_COMMITTER_DATE="$stamp" git commit -F "$MESSAGE"
```

Before pushing, refresh the target and confirm it still has the expected base. Run the outgoing check even after the paired approval.

```sh
head=$(git rev-parse HEAD)
review_publication --head "$head" --reviewed "$DIGEST"
```

On success only, push the verified SHA to `refs/heads/$branch` on that remote under the normal delivery rules. With `publish-pr`, pass `--reviewed-commit-and-push "$DIGEST"` alongside its normal arguments. Keep `--reviewed` for separate PR text and attachment decisions. A hook edit, a different identity, a moved base, another branch or any changed commit invalidates the pair. Stop and use the ordinary outgoing review for the actual history. A production promotion needs its own decision even when its files match.

## Coverage limits

The Git check scans each blob separately and binds the review to its object ID. Each blob must be smaller than 16 MiB. The total limit is 192 MiB of decoded blob content and 16 MiB of Git metadata. Binary files can take more space when decoded. Each attachment can contain up to 16 MiB with a combined limit of 64 MiB per command.

The checks recognize common patterns. They can miss private business context, unusual credentials, encoded data and content behind links. Inspect images, recordings and archives yourself. Linked material may change without changing the text. Recheck it before sharing.

Umpire installs no Git hooks for these checks. Direct Git, provider CLIs, browser uploads and other external tools can bypass them. Run the preflight explicitly for those paths. New claim acquisitions screen the project, scope, run and resource identifiers with Bun. Choose public-safe labels if held. Review Git attribution separately. Renewals, releases and migrations preserve existing coordination metadata. Existing history and previously published material need separate review.
