# Pull request screenshots as evidence

Read for a change users can see, including shared components rendered in multiple places. Use the repository's browser/preview guide and available browser tools. Capture the running product's actual rendering. Generated artwork, mock pages and injected DOM/CSS are not QA screenshots.

## Choose screenshot sizes

Capture the changed state at all four sizes for responsive web changes. Use the [viewport matrix](../assets/screenshot-viewports.json) for both [browser verification](../../verify/SKILL.md#collect-visual-evidence-and-hand-off) and PR screenshots. Capture the viewport at one image pixel per CSS pixel. In Playwright, use `scale: "css"` and `fullPage: false`.

| Size   | Viewport in CSS pixels |
| ------ | ---------------------- |
| Small  | 320 × 800              |
| Medium | 768 × 1024             |
| Large  | 1440 × 960             |
| Xlarge | 1920 × 1080            |

Check the browser's actual viewport and each saved image's pixel dimensions. Match them to the row before upload. Recapture a mismatch. Do not resize, stretch or crop the file to make it fit. Add detail crops and full-page views only as supplementary evidence. Reuse an inspected capture when its fixture, state, environment and revision match.

Follow an explicit project capture matrix or a fixed native device or host constraint. Record the required size, actual dimensions, scale and reason for each exception. Add any extra breakpoint needed to reproduce a bug. If a required size is unavailable, record the gap and keep visual acceptance pending.

## Choose coverage and comparable revisions

Trace changed components to their consumers. List the affected routes and screens. Record the viewport, theme, motion and scroll position. Include applicable states for loading, errors, empty content, focus, hover, selection and open controls.

Give each required size its own row in matrix order. Separate locations, states and themes when they show different behavior. Record checks without an image separately.

For before and after, record base and head SHAs. For a child use its actual pull request base.

For the aggregate parent use current main and the parent head. Compare the child screenshots with the final parent diff to identify missing views. Run both revisions with matching viewport, crop, theme, preference, data and state. Use isolated worktrees or existing verified previews. Never switch the caller's or a peer's checkout to capture the baseline. Shared-clone mutations still follow [coordination](coordination.md).

Use deterministic public fixtures or synthetic input where appropriate and identify them as such. Do not create live/customer data solely for screenshots. If a baseline or necessary state is unavailable, record the missing evidence and reason. Do not invent a before image. For a new screen, capture the result after the change. Required unavailable evidence keeps the relevant acceptance gate pending.

Keep enough heading, nearby controls and overlay trigger to identify the location. Use the same browser, zoom, scroll position and framing within a pair. Do not alter layout to imitate the expected result. Inspect every image at full size. Compare each pair visually and record what changed, including any unexpected clipping or overflow.

If necessary, compare the pixels. Exclude differences due to anti-aliasing or variable motion before you report a change. An image cannot prove keyboard behavior, lifecycle cleanup or FPS.

## Privacy and presentation

Prefer public/local sample data at capture time. Remove credentials, personal captures, private hostnames and other sensitive values before upload. Inspect images at readable size. When redaction is needed, irreversibly replace sensitive pixels in the output image, label the redaction, and retain relevant labels/context. Do not upload an unsafe original or obscure evidence needed to judge the change. Draft content and a private board do not make public pull request attachments private.

Name the change the reviewer can see in each caption. Use one comparison table with equal before and after columns. The example shows one row in the temporary attachment file.

```markdown
| Location, state, theme and size                         | Before                                                   | After                                                |
| ------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| Project detail, open menu, dark, 320 × 800. Label fits. | ![Clipped menu label](./shots/detail-320x800-before.png) | ![Full menu label](./shots/detail-320x800-after.png) |
```

For a new screen, use the same captions and a single Screenshot column. Keep each image's aspect ratio. Include the inspected base and head SHAs above the table.

An unchanged image is useful when it demonstrates that another affected consumer still works. Omit empty tables and decorative evidence. Give images meaningful alt text. Remove unresolved local paths before you call a public pull request's visual evidence complete.

## Attach and maintain

The resumable `publish-pr` command sends the body without attaching files. Use verified uploaded URLs. If upload requires an existing PR, record the upload as pending in the draft and attach the files in an authorized edit. Never send local image paths through `publish-pr` or tracker sync.

For a bound PR, use an authorized upload path that leaves the PR body unchanged. Add the verified URLs to the [editable local body](pull-requests.md#refresh-a-bound-pull-request) before the publication check. If no such path exists, keep the upload pending.

Use the following example only for an unbound PR. Check the installed `gh pr edit --help` or `gh pr create --help` for `--attach`. When supported, use relative Markdown image paths in a temporary body file and attach those files in the same command. Resolve paths according to installed help. Keep the body and shots under one temporary directory. Replace the placeholders with verified values.

```sh
gh pr edit <pr-number> --repo <owner/repo> --body-file <temporary-dir>/pr-body.md \
  --attach '<temporary-dir>/shots/detail-320x800-before.png#Clipped menu label' \
  --attach '<temporary-dir>/shots/detail-320x800-after.png#Full menu label'
```

Read back the pull request body and open the rendered table. Confirm that each uploaded URL loads the intended image for that row, side and revision. Verify its original dimensions and compare it with the inspected local capture. Check for broken links, unresolved paths and unequal framing. Keep missing or unverified uploads pending. The attachment command can leave HTML image tags unchanged. Prefer Markdown, or obtain the uploaded URLs before you compose HTML. An attachment command can update the pull request partially before failing. Read back the body before you retry and reuse the successful URLs.

Keep a local record of the verified URL for each shareable image. Reuse the verified child URLs in the parent when source/state/base equivalence keeps those captures valid. Do not reupload solely for a different pull request number. [Browser fast paths](fast-paths.md#browser-navigation-and-evidence) cover matching baselines, navigation/recorder scope and corrected native input setup. Required baseline capture can overlap read-only implementation setup, but precedes interface edits and must be inspected.

If attachment support is unavailable, retain safe local captures and report the upload blocker. Use another repository-approved upload path only when available and authorized. Do not create an asset branch, commit evidence binaries or change global tools solely to work around upload support. Pull request updates must preserve concurrent edits under [pull request handling](pull-requests.md#publish-without-overwriting-concurrent-edits).

If a head or base change affects an image, capture the affected comparison again. Give a reason for each unaffected URL you keep. Restore temporary viewport, URL, scroll, media and app preferences, and reuse the existing browser/server where safe. Hidden or interrupted motion checks remain skipped.
