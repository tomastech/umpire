# Delivery inspector design

The inspector shows what blocks the next gate for a selected delivery run and which evidence could change that decision. The lead owns the decision. GitHub owns delivery status. The inspector displays stored observations from the [plugin runtime](../skills/umpire/references/plugin.md#inspector).

## Reading order and interaction

Place the mascot beside **Umpire delivery** and its introduction, "Inspect the evidence, ownership and next gate for this run." Put **Refresh view** at the end of the header. Show connection feedback and the next gate across the full width.

Above 680px, use `minmax(0, 1.65fr) minmax(220px, 1fr)`. Put **Acceptance evidence** and **Assignments** in the first column. Use the second for **Run context**, ownership, dependencies and operations. At 680px or less, move the button below the introduction. Stack **Run context** after **Assignments** with a top separator.

For each criterion, show the latest observation's revision and recorded environment when available. Identify mismatches with the frozen revision or required environment and state why a new check is necessary. Link **Evidence** to the latest observation matching the frozen revision. Show **Changes since this check** when the head changed and a comparison URL is available. Use native disclosures for **Evidence history** and **Source revision**.

Follow the host's light or dark theme, using the system preference when the host supplies neither. Use the [shared Umpire palette](DESIGN.md#colors), Archivo Black headings, Archivo prose and horizontal separators. Write every status in text. Use `--accent` for links, focus and satisfied results. Use `--pending`, mapped to `--status`, for missing evidence, stale notices and errors. Keep the reason visible.

**Refresh view** reads the selected journal once per activation. Ignore repeat activations during a read. Preserve the previous observations and focus during loading, cancellation or failure. Report the connection or read result in `#connection` until the next status change. At `observedAt` plus 60 seconds, mark the visible view stale without starting another read. A successful read establishes what the journal contained at that time.

## Inspector validation

Run the following from the standalone Umpire source directory after installing its dependencies. Build the bundle before starting the fixture so the replay exercises the packaged HTML, server and MCP Apps bridge.

```sh
bun run build
bun runtime/tests/preview.ts
```

Keep that terminal open. Copy the printed loopback URL. In a second terminal at the same source directory, run the replay with that URL and a new output directory. Use the Google Chrome executable specified in `runtime/tests/browser-check.mjs`. If the executable is missing, report the path and mark the replay unverified.

```sh
bun runtime/tests/browser-check.mjs "http://127.0.0.1:PORT" "/absolute/path/to/new-output-directory"
```

Replace `PORT` with the printed port. The replay uses fictional records and its own Chrome profile. Inspect the full-page captures and `report.json`, including the HTML hash and browser version. Stop the fixture with Ctrl-C when finished.

- Inspect both themes at the [standard screenshot widths](../skills/umpire/references/screenshots.md#choose-screenshot-sizes). Check the 684px host frame and the stacked layout at 680px or less.
- Activate **Refresh view**, **Evidence history** and **Source revision** by keyboard. Check focus after render and frame height after expansion and collapse. Verify zero transition duration with reduced motion.
- Check an unbroken identifier longer than its column and literal angle-bracket text. Verify wrapping without loss and text-only rendering.
- Confirm progress during loading, a stale notice after one minute and preserved observations on failure or cancellation. Check recovery instructions when no run or host is available.
- Record installed-client checks separately from the SDK fixture. Live GitHub actions and human-in-the-loop (HITL) acceptance require their own evidence.
