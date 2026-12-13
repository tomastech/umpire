# Pull request screenshots as evidence

Read for a change users can see, including shared components rendered in multiple places. Use the repository's browser/preview guide and available browser tools. Capture the running product's actual rendering. Generated artwork, mock pages and injected DOM/CSS are not QA screenshots.

## Choose screenshot sizes

Use these viewport widths for standard screenshot evidence.

| Size   | Viewport width |
| ------ | -------------- |
| Small  | 320 CSS px     |
| Medium | 768 CSS px     |
| Large  | 1440 CSS px    |
| Xlarge | 1920 CSS px    |

Choose the standard sizes that cover the affected layouts. Automated captures can load the [viewport matrix](../assets/screenshot-viewports.json). Its heights are suggested starting points. Follow any additional viewport requirements in the project's capture matrix.

Use this same matrix in [Playwright visual comparisons](../../verify/SKILL.md#collect-visual-evidence-and-hand-off). A matching inspected capture can serve the automated journey and the pull request comparison when its fixture, state, environment and revision match.

If an edge case needs a different width or full-screen capture is impractical, use a responsive viewport that shows the relevant state. Record the actual viewport width and height and the reason for the exception. Match the viewport and crop in each before-and-after pair.

## Choose coverage and comparable revisions

Trace changed components to their consumers. List the affected routes and screens. Record the viewport, theme, motion and scroll position. Include applicable states for loading, errors, empty content, focus, hover, selection and open controls.

Give distinct locations separate rows when their context matters. Cover the repository's required matrix. Prioritize captures that explain the visible change rather than attaching every redundant frame. Record checks not represented by an image separately.

For before and after, record base and head SHAs. For a child use its actual pull request base.

For the aggregate parent use current main and the parent head. Compare the child screenshots with the final parent diff to identify missing views. Run both revisions with matching viewport, crop, theme, preference, data and state. Use isolated worktrees or existing verified previews. Never switch the caller's or a peer's checkout to capture the baseline. Shared-clone mutations still follow [coordination](coordination.md).

Use deterministic public fixtures or synthetic input where appropriate and identify them as such. Do not create live/customer data solely for screenshots. If a baseline or necessary state is unavailable, record the missing evidence and reason. Do not invent a before image. For a new screen, capture the result after the change. Required unavailable evidence keeps the relevant acceptance gate pending.

Keep enough heading, nearby controls and overlay trigger to identify the location. Crop irrelevant chrome, but preserve evidence of the bug and consistent framing within a pair. Do not alter layout to imitate the expected result. Inspect every image. Compare each pair visually.

If necessary, compare the pixels. Exclude differences due to anti-aliasing or variable motion before you report a change. An image cannot prove keyboard behavior, lifecycle cleanup or FPS.

## Privacy and presentation

Prefer public/local sample data at capture time. Remove credentials, personal captures, private hostnames and other sensitive values before upload. Inspect images at readable size. When redaction is needed, irreversibly replace sensitive pixels in the output image, label the redaction, and retain relevant labels/context. Do not upload an unsafe original or obscure evidence needed to judge the change. Draft content and a private board do not make public pull request attachments private.

In each caption, name the change the reviewer can see. For a change to an existing screen, use this table:

```markdown
| Location and state           | Before                                              | After                                             |
| ---------------------------- | --------------------------------------------------- | ------------------------------------------------- |
| Project detail, mobile, dark | ![Project detail before](./shots/detail-before.png) | ![Project detail after](./shots/detail-after.png) |
```

New screens can use `Location | Screenshot`. Design alternatives can use `Treatment | Screenshot`. Include theme rows or columns when appearance differs.

An unchanged image is useful when it demonstrates that another affected consumer still works. Omit empty tables and decorative evidence. Give images meaningful alt text. Remove unresolved local paths before you call a public pull request's visual evidence complete.

## Attach and maintain

Examine the installed `gh pr edit --help` / `gh pr create --help` for `--attach` rather than assuming a CLI version. When supported, put relative Markdown image paths in a temporary body file and attach those files in the same command. Resolve paths according to installed help. Keeping the body and shots under one temporary directory avoids ambiguity. Example, after replacing placeholders with verified values:

```sh
gh pr edit <pr-number> --repo <owner/repo> --body-file <temporary-dir>/pr-body.md \
  --attach '<temporary-dir>/shots/detail-before.png#Project detail before' \
  --attach '<temporary-dir>/shots/detail-after.png#Project detail after'
```

Read back the pull request body to verify uploaded URLs replaced the intended references. The attachment command can leave HTML image tags unchanged. Prefer Markdown, or obtain the uploaded URLs before you compose HTML. An attachment command can update the pull request partially before failing. Read back the body before you retry and reuse the successful URLs.

Keep a local record of the verified URL for each shareable image. Reuse the verified child URLs in the parent when source/state/base equivalence keeps those captures valid. Do not reupload solely for a different pull request number. [Browser fast paths](fast-paths.md#browser-navigation-and-evidence) cover matching baselines, navigation/recorder scope and corrected native input setup. Required baseline capture can overlap read-only implementation setup, but precedes interface edits and must be inspected.

If attachment support is unavailable, retain safe local captures and report the upload blocker. Use another repository-approved upload path only when available and authorized. Do not create an asset branch, commit evidence binaries or change global tools solely to work around upload support. Pull request updates must preserve concurrent edits under [pull request handling](pull-requests.md#publish-without-overwriting-concurrent-edits).

If a head or base change affects an image, capture the affected comparison again. Give a reason for each unaffected URL you keep. Restore temporary viewport, URL, scroll, media and app preferences, and reuse the existing browser/server where safe. Hidden or interrupted motion checks remain skipped.
