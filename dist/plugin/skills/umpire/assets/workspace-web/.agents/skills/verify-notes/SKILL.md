---
name: verify-notes
description: Run the Notes workspace checks, including the browser save and reload journey.
---

# Verify Notes

Run `npm run check` for formatting, boundary lint, types, unit tests, and the
production build. Run `npm run e2e` for the browser journey. Use the workspace's
actual Git comparison commits to select affected checks.

For a browser acceptance criterion, use the Notes browser project and the
`notes-reload` recipe listed in the
[project profile](../../../.umpire/project.md). Confirm the note remains after
reload. Keep the Playwright report and failure trace with the tested revision.
