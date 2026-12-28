# Release Umpire from a template

For other repositories, use the [project release guide](project-release.md). Umpire’s own release process also verifies its marketplace and npm packages.

Start after the version-only PR has merged. Check out its full commit on clean, current `main` in tomastech/umpire. Use the [release procedure](development.md#release-verification) for package review, operator decisions and prerequisites. Have Git, authenticated GitHub CLI, Bun, Node, Python 3, npm with signature and attestation support, Codex CLI and Claude Code available.

Finish the version PR's claim handoff first. The helper acquires the `release` area before publication, renews ownership while polling and releases it on completion, failure or a review hold. After an interrupted process, check the last run UUID and follow [claim recovery](../skills/umpire/references/coordination.md) before resuming.

Copy [the illustrated example](../scripts/templates/release.json) to a private file outside the checkout. Replace the example revision, bump, version and Markdown lines. The example uses a shortened 1.4.0 story. It does not reproduce the published notes. Use `{{version}}` and `{{revision}}` to bind text, links and images to the release. Markdown images must use raw GitHub URLs from the selected commit. The helper checks each image against its Git blob.

```sh
plan="$HOME/umpire-release.json"
bun run flow:release "$plan"
bun run flow:release "$plan" --apply --through draft
```

The first command validates the template offline. The second requires authority to create and update the draft. It waits for Verify on the selected main commit, dispatches [Draft GitHub release](../.github/workflows/release.yml) once and checks its result. If generated PR titles need review, inspect `bun scripts/release.mjs notes "$(git rev-parse HEAD^)"` privately. After approval pass `--generated "$titles_digest"`. If the illustrated notes replace the draft text, review both versions and pass the approved `--reviewed "$notes_digest"` on the next invocation.

## Promote the draft

The helper rebuilds from the selected source in a dedicated clone and compares file names, modes and bytes with all three downloaded GitHub archives. The JSON progress event for the draft gives their location and SHA-256 digests. Inspect the archives, media, metadata, notes and Git attribution. Choose the [paired marketplace and release review](../skills/umpire/references/publication.md#coordinate-a-release) explicitly. Run through `github` to obtain the review digest. Only supply it after the operator approves this exact marketplace commit and push, GitHub release and its three archives.

```sh
bun run flow:release "$plan" --apply --through github
bun run flow:release "$plan" --apply --through github --reviewed "$release_digest"
```

The staged and outgoing checks bind the decision to the dedicated checkout. Publication verifies the marketplace tree, promotes the draft, reads back the stable tag and public downloads, installs from the marketplace in disposable Codex and Claude profiles and waits for the delivery budget workflow. Keep the draft and branch unchanged during review.

## Publish and verify npm

Obtain separate authorization for the verified npm archive. Pass its SHA-256, leaving the decision on the protected environment to a human reviewer in GitHub. The helper displays the run URL while waiting. It never submits a deployment review.

```sh
bun run flow:release "$plan" --apply --npm "$npm_sha256"
```

The default target is `npm`. When each decision is already granted, supply the relevant flags in one invocation. Approvals belong outside the template. The same command resumes after a review or interruption. The [npm workflow](../.github/workflows/npm.yml) publishes the verified GitHub asset. Registry metadata can precede the tarball. The helper waits for both, checks `latest`, SHA-512 and all bytes, then checks signatures, source and workflow provenance and the CLI version in a fresh npm installation.

## Monitor and recover

Read one JSON event per line. A session can monitor `stage`, `status`, the run URL and the exit code. Keep logs private. `pollSeconds` sets the observation interval and `timeoutSeconds` bounds each wait.

| Exit | Next step                                                                                          |
| ---- | -------------------------------------------------------------------------------------------------- |
| 0    | Check the final event for `preview` or `complete` and the selected target.                         |
| 2    | Present the exact held content and destination to the operator. Resume with their approved digest. |
| 1    | Inspect the failed stage or unexpected change. Resolve it and resume with the same template.       |

Use the same checkout and revision. State lives under `$(git rev-parse --git-common-dir)/umpire-release/REVISION`. The `active` file contains the process ID. Clear a stale lock only after confirming the old process has stopped. A dispatch marker is written before each request. When a response is lost, the helper looks for the matching workflow and waits. It refuses to dispatch again on uncertainty or to choose between multiple runs. Confirm absence in GitHub before clearing a marker. If a job failed, inspect the run, fix its cause and rerun that run with separate authority. Before any npm retry check whether the version already exists or is still propagating. Never retry a successful publication for a download delay. A source change needs a new revision and review.

The helper records the run ID returned by GitHub workflow dispatch. When the history is ambiguous or a failed run needed corrected inputs, inspect Actions and select an existing run with `--release-run ID` or `--npm-run ID`. The helper checks its repository, revision, branch, workflow and event before following it.

Run `node --test tests/release-flow.test.mjs` for offline failure, review, recovery and replay checks.
