# Release Umpire from a template

For other repositories, use the [project release guide](project-release.md). Umpire’s own release process also verifies its marketplace and npm packages.

Start after the version-only PR has merged. Check out its full commit on clean, current `main` in tomastech/umpire. Use the [release procedure](development.md#release-verification) for package review, operator decisions and prerequisites. Have Git, authenticated GitHub CLI, Bun, Node and Python 3 available. For optional download checks, also install Codex CLI, Claude Code and npm with signature and attestation support.

Finish the version PR's claim handoff first. The helper acquires the `release` area before publication, renews ownership while polling and releases it on completion, failure or a review hold. After an interrupted process, check the last run UUID and follow [claim recovery](../skills/umpire/references/coordination.md) before resuming.

Copy [the illustrated example](../scripts/templates/release.json) to a private file outside the checkout. Replace the example revision, bump, version and Markdown lines. The example uses a shortened 1.4.0 story. It does not reproduce the published notes. Use `{{version}}` and `{{revision}}` to bind text, links and images to the release. Markdown images must use raw GitHub URLs from the selected commit. The helper checks each image against its Git blob.

```sh
plan="$HOME/umpire-release.json"
bun run flow:release "$plan"
bun run flow:release "$plan" --apply --through draft
```

The first command validates the template offline. The second requires authority to create and update the draft. It waits for Verify on the selected main commit, dispatches [Draft GitHub release](../.github/workflows/release.yml) once and checks its result. Draft-only runs stop before preparing the marketplace. If generated PR titles need review, inspect `bun scripts/release.mjs notes "$(git rev-parse HEAD^)"` privately. After approval pass `--generated "$titles_digest"`. If the illustrated notes replace the draft text, review both versions and pass the approved `--reviewed "$notes_digest"` on the next invocation.

## Authorize the generated distribution in advance

For a single decision before dispatch, use this optional path from the verified merge. Keep the preview private. Its `distribution` event shows the source commit, tag, rendered notes, pinned media URLs, three output names, workflow, marketplace parent, masked Git author and committer, and destinations. The approval digest still covers both full identities. If `notesWithheld` appears, review the private plan with the version and revision placeholders expanded and check the SHA-256 of that exact text against `notesDigest` before requesting approval.

Show the operator the preview and obtain explicit permission to replace generated draft notes, commit and push the verified marketplace tree and publish the GitHub release as latest. Use the preview digest only for that decision. Source and version approvals alone do not authorize publication.

```sh
bun run flow:release "$plan" --preview-distribution
bun run flow:release "$plan" --apply --through github --distribution "$approved_digest"
```

The workflow records the three SHA-256 checksums and marketplace tree for its revision and attempt. The helper requires a matching, unexpired Actions artifact on the successful run. It checks GitHub’s current attachment digests and verifies the downloaded bytes before staging the marketplace. It rejects a different source, parent, attribution, tree or package and still checks for credentials. Unexpected draft edits require their own review. Stop on missing evidence or a changed input and inspect the run. Never use a template as authorization.

## Promote the draft

For review after the build, run through `github` to prepare a dedicated clone and obtain the [paired marketplace and release review](../skills/umpire/references/publication.md#coordinate-a-release) digest. Inspect the archives in the reported private directory, media, metadata, notes and Git attribution. Only supply the digest after the operator approves this exact marketplace commit and push, GitHub release and its three archives. Use this path for recovered uploads whose original archive bytes differ from a rerun, even if all files and modes match. For expired evidence, obtain permission to rerun the workflow or use the [manual distribution procedure](development.md#package-and-distribute-a-release).

```sh
bun run flow:release "$plan" --apply --through github
bun run flow:release "$plan" --apply --through github --reviewed "$release_digest"
```

Both paths check the staged and outgoing commit, verify the marketplace tree and promote the draft. The helper sends the approved tag and source commit with both the notes update and promotion. It reads back the release after each write and checks that the stable tag points to the approved commit and the release is latest. Keep the draft and branch unchanged during review. Resumes check cached bytes against the current hashes.

Publishing starts the independent delivery budget workflow. A run through `github` waits for that report. A run through `npm` lets the report run during npm publication and checks its outcome before completion. A reporting failure after publication requires investigation. Never republish to repair a report.

## Publish and verify npm

The `github` event with status `verified` includes an `npm` field with the package, version, distribution tag, workflow, archive name and SHA-256. Obtain separate authorization to publish that archive. Pass its approved SHA-256 to the helper. Send the human reviewer the run URL from the `waiting-for-review` event for the protected GitHub environment. The helper never submits a deployment review.

```sh
bun run flow:release "$plan" --apply --npm "$npm_sha256"
```

The default target is `npm`. When each decision is already granted, supply the relevant flags in one invocation. Approvals belong outside the template. The same command resumes after a review or interruption. The helper checks npm metadata for an existing version before dispatch. The [npm workflow](../.github/workflows/npm.yml) verifies the approved GitHub asset and publishes it with provenance. By default the helper checks workflow success and the published release again, then reports public download and registry checks as `skipped`. The new version may take time to appear on npm.

Keep main at the approved version commit through npm dispatch. The protected environment permits only main and provenance must identify that exact commit. Once dispatched, resume from the clean version checkout even if main has advanced. The helper checks that the revision remains an ancestor of main, the published tag still resolves to that revision, the release is still latest and the selected run and archives match. If main advanced before dispatch, the release maintainer should inspect the matching Actions history and npm version. Resume an existing exact run with `--npm-run ID`. If none exists, stop for a new release decision. Never rewind main, move the published tag or reuse approval on a replacement version.

### Optional download checks

Add `--verify-downloads` during publication or resume with the same plan and checkout after publication. A successful recorded run is reused. To check GitHub and the marketplace alone, include `--through github`.

```sh
bun run flow:release "$plan" --apply --verify-downloads
```

The helper checks the public GitHub downloads and installs the marketplace in disposable Codex and Claude Code profiles. It reuses these checks only for the same release, assets, notes, tree and successful workflow attempt. For npm it waits for `latest` and the tarball, compares SHA-512 and all bytes, then checks signatures, source and workflow provenance and the CLI version in a fresh installation. If propagation takes longer than the timeout, resume the check without dispatching a new publication.

## Monitor and recover

Read one JSON event per line. Each event includes `at` in UTC and `elapsedMs` since this invocation started. Poll events include `stageElapsedMs` since observation of that stage began. These measurements include provider reads and sleeps. Resuming starts a new clock. Use timestamps to identify gaps and provider job records to separate queue and execution time. Keep logs private. `pollSeconds` sets the observation interval and `timeoutSeconds` bounds each wait.

For npm, `waiting-for-review` confirms pending reviewers on the protected environment. A queued workflow can still need that review. When GitHub reports inconsistent or ambiguous deployment details, `deployment-unconfirmed` includes the run URL and original `runStatus`. Inspect the linked run. If interrupted, append the reported `resume` arguments to the same approved command to continue observing that exact run. Never infer approval or a runner shortage from the queue alone.

| Exit | Next step                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------- |
| 0    | Check the final event for `preview` or `complete` and the selected target.                         |
| 2    | Present the exact held content and destination to the operator. Resume with their approved digest. |
| 1    | Inspect the failed stage or unexpected change. Resolve it and resume with the same template.       |

Use the same checkout and revision. State lives under `$(git rev-parse --git-common-dir)/umpire-release/REVISION`. The `active` file contains the process ID. Clear a stale lock only after confirming the old process has stopped. A dispatch marker is written before each request. When a response is lost, the helper looks for the matching workflow and waits. It refuses to dispatch again on uncertainty or to choose between multiple runs. Confirm absence in GitHub before clearing a marker. If a job failed, inspect the run, fix its cause and rerun that run with separate authority. Before any npm retry check whether the version already exists or is still propagating. Never retry a successful publication for a download delay. A source change needs a new revision and review.

The helper records the run ID returned by GitHub workflow dispatch. When the history is ambiguous or a failed run needed corrected inputs, inspect Actions and select an existing run with `--release-run ID` or `--npm-run ID`. The helper checks its repository, revision, branch, workflow and event before following it. If an interruption left `source/dist` in the private release directory, confirm the old process has stopped and move that staging directory aside before resuming. Preserve the cached archives.

Run `node --test tests/release-flow.test.mjs tests/release-progress.test.mjs` for offline failure, review, recovery and replay checks.
