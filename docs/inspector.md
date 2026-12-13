# Delivery inspector design

The inspector helps a developer answer one question about a selected delivery run. What blocks the next gate, and what evidence would change that decision? The lead owns the decision and GitHub owns delivery status. The inspector displays stored observations from the [plugin runtime](../skills/umpire/references/plugin.md#inspector).

## Reading order and interaction

Place the run title, a short introduction and **Refresh view** first. Show connection feedback and the next gate across the full width. Give evidence and assignments the larger desktop column. Put run context, claim ownership, dependencies and operation receipts alongside them.

On narrow screens, put context below the evidence. For each criterion, show the revision and environment of the last observation. Give the reason for a new check. If the head changed, show the commit comparison. Use native disclosures for source revisions and evidence history.

Use the [shared Umpire palette](DESIGN.md#colors) and give every status a text label. Cobalt identifies links, focus and satisfied results. Warm red marks stale or missing evidence. Respect the host's light or dark theme. Set headings in Archivo Black and prose in Archivo. The packaged mascot and horizontal rules identify the inspector as part of Umpire.

Refresh the selected run on demand. Preserve the visible observations and keyboard focus during loading, cancellation or failure. Keep stale and disconnected states visible. A successful read establishes what the journal contains at that time.

## Inspector validation

Run the following from the **standalone Umpire source directory** after installing its dependencies. Build the bundle before you start the fixture so the replay exercises the packaged HTML, server and MCP Apps bridge.

```sh
bun run build
bun runtime/tests/preview.ts
```

Keep that terminal open. Copy the loopback URL it prints. In a second terminal at the same source directory, run the replay with that URL and a fresh output directory. The replay currently uses Google Chrome at its standard macOS application path.

```sh
bun runtime/tests/browser-check.mjs "http://127.0.0.1:PORT" "/absolute/path/to/new-output-directory"
```

Replace `PORT` with the printed port. The replay uses fictional records and its own Chrome profile. Inspect the full-page captures and `report.json`, including the HTML hash and browser version. Stop the fixture with Ctrl-C when finished.

Review both themes at the [standard screenshot widths](../skills/umpire/references/screenshots.md#choose-screenshot-sizes). The replay also captures a 684 px host frame and uses narrow viewports for targeted interaction and state checks.

Review keyboard refresh and disclosures, focus retention, reduced motion and frame resizing. Check long identifiers, untrusted text, and loading, stale, failure, cancellation, empty and disconnected states. Record installed-client checks separately from the SDK fixture. Live GitHub actions and HITL acceptance require their own evidence.
