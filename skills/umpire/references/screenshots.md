# Pull request screenshots as evidence

Use this procedure for changes to visible text, geometry, styling, images and interactive states. Trace shared components to each affected consumer. Follow the repository's browser or preview guide. Without project limits, allow 30 seconds for startup and 15 seconds per transport call. Cap captured command output at 16 MiB. Verify process exit after a timeout.

Capture the running product's actual rendering. Never substitute generated artwork, mock pages or injected DOM/CSS for QA screenshots.

## Choose screenshot sizes

For responsive web changes, use the four sizes in the [viewport matrix](../assets/screenshot-viewports.json) for both [browser verification](../../verify/SKILL.md#collect-visual-evidence-and-hand-off) and PR screenshots. A complete project matrix replaces the defaults. A named exception overrides only that size. Include extra widths needed to reproduce a defect.

| Size   | Viewport in CSS pixels |
| ------ | ---------------------- |
| Small  | 320 × 800              |
| Medium | 768 × 1024             |
| Large  | 1440 × 960             |
| Xlarge | 1920 × 1080            |

Capture each visually changed state and theme at each required size. Use one image pixel per CSS pixel. In Playwright, use `scale: "css"` and `fullPage: false`. Check the actual viewport and saved image dimensions against the row before upload. Recapture a mismatch. Do not resize, stretch or crop the file to make it fit. Label supplementary crops and full-page views with their source row.

For a fixed native device or host constraint, record the required size, actual dimensions, scale and reason for each exception. If a required size remains unavailable, record the gap and keep visual acceptance pending.

## Choose coverage and comparable revisions

List affected routes, screens and reachable states. Include loading, error, empty, focus, hover, pressed, selected, disabled, cancelled and open states where the change affects their appearance. Use a separate row for each required size in matrix order. Separate locations, states and themes when visible content, styling or geometry differs. Record checks without images separately.

Record the full base and head SHAs for each comparison. Capture and inspect required baselines before interface edits. Read-only implementation setup can run during baseline capture.

- For a child, freeze the actual PR base SHA for the reviewed head. If that base advances, reopen the comparison and capture the new pair.
- For the aggregate parent, compare fetched main with the parent head. Check the final parent diff for views missing from the child comparisons.
- Use isolated worktrees or previews serving the verified revision and fixture for each side. Never switch the caller's or a peer's checkout. Follow [coordination](coordination.md) for shared-clone mutations.

Use a repeatable public sample or labeled synthetic input. Never create live customer records for screenshots. For each pair, match fixture ID, route, state, browser version, viewport, zoom, framing, scroll, theme, motion and other preferences. Record those conditions with the revision. Reuse an inspected capture only when those inputs match or the documented evidence reuse rule establishes equivalence.

Include the nearest section heading, changed control and any overlay trigger. If those elements do not fit together, add a separate context capture. Never alter the layout to imitate the expected result. If the baseline or a required state is unavailable, state the reason and keep that gate pending. Never invent a before image. For a new screen, capture the result after the change.

Inspect each image at one image pixel per display pixel. Pan across the full image without resizing. Compare each pair visually and record changes, clipping and overflow. Compare pixels when a criterion specifies pixel geometry or visual inspection cannot settle the difference. Match motion endpoints. Exclude only variation reproduced within the same revision, such as anti-aliasing differences. Report any unresolved discrepancies. Screenshots cannot prove keyboard behavior, lifecycle cleanup or FPS.

## Privacy and presentation

Before external publication, inspect every image, every video frame and the complete audio for disclosure risks. Visual QA samples alone cannot clear an attachment for publication. Hold any attachment with incomplete coverage.

Check visible content and file metadata for credentials, personal material, private hostnames and other restricted values. If an image needs redaction, irreversibly replace the sensitive pixels in the shared copy. Label the redaction. Preserve the tested label, state marker and container edge. If masking hides the evidence, recapture with synthetic data or hold the upload. Never upload an unsafe original. Draft status and a private board do not make public PR attachments private.

Place the inspected base and head SHAs above one comparison table. Match the displayed widths of Before and After and preserve the aspect ratios. In each caption name the location, control, state, theme, size and visible difference. Use the actual trigger and item labels. The following row illustrates a temporary attachment file.

```markdown
| Location, state, theme and size                                          | Before                                                                     | After                                                                          |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Project detail, Actions menu open, dark, 320 × 800. "Edit project" fits. | ![Actions clips the Edit project label](./shots/detail-320x800-before.png) | ![Actions shows the full Edit project label](./shots/detail-320x800-after.png) |
```

For a new screen, describe the result and use a single Screenshot column. In alt text, name the element, state and visible result. Keep an unchanged pair only to demonstrate a named visual invariant in another affected consumer. Omit empty tables and decorative images.

## Attach and maintain

The resumable `publish-pr` command sends the body without attaching files. Use an uploaded URL only after opening it with the intended access level and matching the rendered image to the reviewed capture. If upload requires an existing PR, mark the upload pending in the draft and attach the files in an authorized edit. Never send local image paths through `publish-pr` or tracker sync.

For a bound PR, use only an authorized attachment operation that never writes the PR body. Add verified URLs to the [editable local body](pull-requests.md#refresh-a-bound-pull-request) before the publication check. If no such upload path exists, keep the upload pending.

Use this example only for an unbound PR. Require the selected subcommand's installed `gh pr edit --help` or `gh pr create --help` to list `--attach`. Resolve relative paths according to that help. Keep the temporary Markdown body and images under one temporary directory. Replace the placeholders with verified values. Attach those files in the same command.

```sh
gh pr edit <pr-number> --repo <owner/repo> --body-file <temporary-dir>/pr-body.md \
  --attach '<temporary-dir>/shots/detail-320x800-before.png#Actions clips the Edit project label' \
  --attach '<temporary-dir>/shots/detail-320x800-after.png#Actions shows the full Edit project label'
```

Use Markdown for local attachment paths. Attachment commands can leave HTML image tags unchanged. If HTML is required, insert only verified uploaded URLs.

Read back the PR body and open the rendered table. Match each URL's image, dimensions, side, row and revision against the reviewed local capture. Check links, framing, rendered column widths and unresolved paths. Keep missing or unverified uploads pending. If a command fails after a partial update, read back the body before retrying and reuse successful URLs.

Keep a local map of verified URLs. Compare the base and head rendering inputs of child and parent PRs, including shared assets and styles. Reuse verified child URLs for equivalent comparisons. A new PR number alone never requires a second upload. [Browser fast paths](fast-paths.md#browser-navigation-and-evidence) cover baseline matching, navigation, recorder scope and native input setup.

If attachment support is unavailable, retain safe local captures and report the blocker. Use a different repository-approved upload path only with authorization. Never create an asset branch, commit evidence binaries or change global tools solely to work around upload support. Preserve concurrent edits under [pull request handling](pull-requests.md#publish-without-overwriting-concurrent-edits).

Recheck the base and head before publication. Apply the child base rule above first. For other revision changes, trace the diff to affected routes, components, fixtures, fonts, assets, tokens and rendering settings. Recapture pairs whose equivalence cannot be established. Record why each retained URL still applies.

Restore the previous viewport, URL, scroll, media and app settings. Reuse only an authorized session serving the expected build and fixture with restorable settings and no risk to unsaved work. Mark continuous motion checks skipped if the sample was hidden or interrupted.

## Bind verified screenshot uploads

Keep the PR in draft. When `gh pr create --attach` replaces local Markdown image paths with GitHub URLs, verify each uploaded image against its reviewed file as described above. Keep the approved local description unchanged. Save a private JSON file outside the repository with the local PR ID and revision from `track show`, the PR URL, both reviewed commit IDs and the verified pairs.

```json
{
	"id": "00000000-0000-4000-8000-000000000001",
	"revision": 1,
	"pr": "https://github.com/acme/tools/pull/42",
	"base": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
	"head": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
	"uploads": [
		{
			"path": "./shots/detail.png",
			"url": "https://github.com/user-attachments/assets/00000000-0000-4000-8000-000000000002"
		}
	]
}
```

Replace the example values. Use one distinct path and URL per image, up to 50. Use inline Markdown such as `![Detail](./shots/detail.png)` with simple relative PNG, JPEG, GIF or WebP paths. The CLI checks the URL substitutions and PR identity. It does not download the images or verify their pixels. Never use the remote text alone as proof.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" track bind "$ID" --root "$PWD" \
  --key "$NUMBER" --target github --repo "$REPO" --created-here \
  --verified-attachments "$UPLOADS_FILE"
```

A successful first bind saves the reconstructed draft and its binding together without writing to GitHub. Any managed verification summary must match the reviewed head and base. If the PR was marked ready too early, return it to draft only with authorization. On failure, inspect the original draft, uploads and revisions before retrying. Keep independent changes for review. This operation cannot replace an existing binding or resolve a held review.
