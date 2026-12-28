# Continue guided verification work

The reviewer should be able to check a release, pause to investigate an unexpected issue, create a reproducible local task and resume with the same decisions. The reference is Print Studio's **Retain the board search** journey. Escape clears the filter on the deliberately broken build and preserves it on the fix.

## Resume the source candidate

This work started on local task `U-9BBD28C4`, branch and checkout `u-9bbd28c4-feat-open-native-live-preview`. Check the task, `git worktree list` and the working tree before continuing. Preserve the existing checkout and uncommitted changes. This is a local review. Leave sync, publication and release settings alone unless requested. Check the current task status before treating the work as shipped.

Build from the checkout with `bun run build`. Test with `bun dist/plugin/runtime/cli.js verify --help` and the freshly built runtime. The installed plugin can be a different revision. The user-facing command is `umpire verify`. The internal `web-guide-*` filenames still own this behavior. Follow the [Verify procedure](../skills/verify/references/guided-web.md) and [fixture walkthrough](../docs/development.md#test-guided-web-verification).

## Reproduce the review

For an authenticated walkthrough, build the plugin and run `bun run sandbox guide`. Open the private link in the integrated browser. Expect the Fieldnotes Reader dashboard, a passing Playwright check and **0 of 2 reviewed**. Leave the decisions to the reviewer. Use the [sandbox recipes](../apps/sandbox/README.md) for guest, role and simulated production journeys.

- Run `UMPIRE_STUDIO_PROJECT=1 bun tests/e2e/preview-verification.mjs` for a disposable project with trusted browser input. Open its private dashboard in the integrated browser, choose **Verification library → Pre-release → Run 1 guide**, then **Verify fix in Live preview** on the failed search. Expect check 4, the filter set to `colour`, Playwright running in the background and zero human decisions. Leave the review open for the user. Run acceptance tests on a different disposable project.
- Run `bun tests/e2e/preview-verification.mjs` for three guides, captured attempts and opt-in session recording. Test the latest suite and the pre-release subset, the deliberate failure, **Replay failure**, **Sessions**, reruns on the fixed build and independent reviews. Use **Record → Flag** for a replay and generated Playwright regression test on synthetic data.
- Use the launcher’s printed review link for the embedded app path. Use the dashboard and Library links for task and failure entry. Each launch has its own local state. Keep private links, session files, images and machine paths out of project config. A restart is a new fixture. Keep the requested preview process alive during annotation.

## Preserve these boundaries

- [Review UI](../runtime/ui/web-guide.ts) and [project controller](../runtime/web-guide-project.ts) share a single Playwright page for preparation, user input and resumption. Allow direct interaction, resume on the expected step and keep explicit control available. Test an incorrect filter, restoring it, a transferred controller and an expired preview. Protect private controls and stop on unexpected routes, builds or unsafe actions.
- Position the guide near the visible target. Preserve the animated connector, keyboard access, reduced motion and a usable narrow viewport. Show one current action or result. Replay and automated passes never grant human approval. Keep the original failure evidence when retesting.
- [Inspect](../runtime/ui/web-guide-inspect.ts) takes a masked still on request. The Playwright path uses a viewport screenshot. The [embedded helper](../runtime/web-guide-native-snapshot.ts) renders a document copy and may differ on external assets, canvases and nested scroll positions. Check the image before saving. Keep exploring retains the live page after the last decision. Only recent same-document control names and Escape help draft detours. The reviewer corrects the steps.
- [Findings](../runtime/web-guide-findings.ts) belong to the private review. [Local task creation](../runtime/verification-library.ts) stores an annotated PNG and a bug in the tracker together. A retried promotion must create one task. Separate findings keep source context without becoming child tasks. Removing or expiring a review copy must preserve task evidence. Check dashboard opening, reload, zoom, Escape and return to the saved review. A bug task and a generated executable test have different requirements.

## Replay an Inspect task

The [dashboard task panel](../runtime/ui/dashboard-bug.ts) calls [the task regression handler](../runtime/web-guide-bug.ts) through a grant for the open local issue. The operator connects the guide and build pair. Keep the replay tied to the observed build, including findings created during a retest. Never infer executable steps from notes or run stored source. Only guided actions on a disposable single-page app are supported. A point pin needs an explicit target. Legacy recovery depends on matching the original task and PNG.

The [runner](../runtime/web-guide-regression.ts) generates the Playwright spec from validated actions and the selected assertion. It saves masked frames from a fresh run. The annotation remains available separately. Preserve two failures on the original and require two passes of the same test on the distinct fix. Neither outcome supplies reviewer approval. Follow the [task walkthrough](../skills/verify/references/guided-web.md#reproduce-an-inspect-task).

## Verify the affected paths

Start with `bun test runtime/tests/web-guide-findings.test.ts runtime/tests/setup-http.test.ts runtime/tests/verification-library.test.ts`. After building, run `bun x playwright test tests/e2e/verification-library.spec.ts`. Check both browser engines at desktop, tablet and narrow sizes in light and dark themes. Exercise cancellation, immediate input after closing Inspect, moved pins, saved findings, task creation and empty or interrupted storage. Use the [project verification recipes](project.md#verification-recipes) for broader changes. Record the tested candidate and outstanding user decisions on the local task.
