# Browser navigation and evidence handoff

Keep this manifest local. Fill in the fields that apply. Use the selectors and commands in the project's source and guides.

| Field           | What to record                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source          | Record the base and head commits and trees, the running bundle's revision and its input hashes.                                                          |
| Browser         | Identify the shared tab or page, or name the replay, profile and server this run owns.                                                                   |
| Readiness       | Record the URL, visible state, ready control or selector, timeout and cleanup owner.                                                                     |
| Before capture  | Open the affected section or disclosure. Record safe fixture identifiers, viewport, device pixel ratio, theme, motion setting, crop and scroll position. |
| After capture   | Match the fixtures, capture timing, framing and preferences. Name the new branch and state.                                                              |
| Navigation      | Save the host's segment snapshot before reload. Record the document generation and take a fresh selector snapshot afterward.                             |
| Input           | Record the native pointer or keyboard action. For Enter over the Chrome DevTools Protocol, include the carriage return.                                  |
| Lifecycle       | Record both response scopes and the conditions that hide, close, reset, navigate, change data or end the session.                                        |
| Instrumentation | Identify which response deliveries the test controls. Retain the server data and status. Do not replace rendered data.                                   |
| Visual check    | Restore native fetch. Record the pointer and focus state. Do not inject markup or styles.                                                                |
| Results         | Record assertions, failures, report and source revisions, screenshot hashes and inspection results.                                                      |
| Cleanup         | Restore the shared viewport, preferences, URL and scroll position. Stop only processes this run owns and make sure that they exit.                       |
| Upload          | Match each safe image to its verified public URL. Reuse it for the child and parent while the capture remains valid.                                     |

When you use a CDP transport, keep `send` and the actual target/session IDs from the owning replay. Import the [small helpers](../../../../scripts/browser_helpers.mjs) rather than copying a complete browser driver. They provide canonical temporary-root creation, bounded visibility/readiness waits and native Enter. They neither authorize navigation nor own an unrelated browser. Use installed browser tools when they already supply the needed behavior.

Separate failures in the driver (temp aliases, missing Enter data, hidden primary, broken selector/readiness setup) from observed application failures. Fix the demonstrated cause. Do not disable app visibility/security guards or weaken assertions to make the replay pass. Inspect real captures separately from interaction assertions.
