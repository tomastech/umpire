---
name: verify-notes
description: Run the Notes workspace checks, including the browser save and reload journey.
---

# Verify Notes

Run `npm run check` for formatting, boundary lint, types, unit tests, and the
production build. Run `npm run e2e` for the browser journey. Select affected
checks with the change's verified base and head. Run full checks when either
revision or the consumer mapping is unknown.

For a browser acceptance criterion, use the Notes browser project and the
`notes-reload` recipe listed in the
[project profile](../../../.umpire/project.md). After **Save note**, verify
the status reads "Note saved." Reload and compare both the **Note** textbox
value and the **Saved note** region with the normalized input. Keep the
Playwright report and failure trace with the tested revision.
