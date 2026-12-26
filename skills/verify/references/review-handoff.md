# Send browser observations with a review assignment

Use this handoff when the project has a maintained recipe for the requested journey and the assignment permits running the recipe on the reviewed revision before dispatch.

1. Run the recipe on the assigned revision and environment with a disposable fixture. For a frozen Umpire run, use the [verification command and its per-trial artifact directory](../../umpire/references/executable-verification.md#bind-and-execute-a-delivery-check). Keep observations from failed checks, too.
2. Collect the actions and what the browser showed at each checkpoint, in order. Include the triggering control, its state and the resulting content in the same fixture. For a disclosure, for example, capture the revealed body as well as the control state. For a visual comparison, give the frozen reference ID, actual dimensions, comparison metric, result and configured tolerance. Retain both images. Preserve unexpected values and identify any missing observations.
3. Include the observations themselves in the reviewer's first message with the criteria, revision and environment. Keep the full trace and screenshots available for inspection. The reviewer judges each criterion from the recorded state. Use the interactive browser procedure for missing observations after inspecting the trace.

## Read a missing value from a Playwright trace

When the recipe records a trace, inspect the action from the same test attempt before replaying the browser. For Umpire's three Chromium fast paths, append `--trace on` to retain successful runs too. In a private working directory, use the project's installed Playwright executable. Its trace commands share the trace opened in that directory. For example, inspect Engineer 110 immediately after reopening the team picker.

```sh
playwright trace open /path/to/trace.zip
playwright trace actions --grep 'toBeFocused|soft toBeVisible'
playwright trace action ACTION_ID
playwright trace snapshot ACTION_ID --phase after -- eval 'document.querySelector(`[aria-label="Filter by Engineer 110"]`)?.getAttribute("aria-pressed")'
playwright trace close
```

Select the assertion for **Filter by Engineer 110** immediately after reopening the team picker. Use the recorded keyboard action and focus assertion to verify where Escape returned focus. For an inline PR, read the ordered URLs in the `host-link-requests` attachment. A passing image assertion establishes the configured tolerance. Quote an exact pixel count only when the comparison reports one. If the trace lacks the required observation, record the gap and identify any fresh run separately.

For an exploratory journey, or when the recipe or evidence does not match the assignment, use the [interactive browser procedure](../SKILL.md#run-the-browser-journey).
