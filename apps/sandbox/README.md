# Fieldnotes web sandbox

Fieldnotes is Umpire’s local test website. Use the same article, client record and accounts for hands-on verification and [Playwright tests](../../tests/e2e/sandbox.spec.ts). Each launch starts a fresh loopback server and discards its state on exit. The app is for contributors and stays outside the distributed plugin.

## Run a session

From the repository root, run `bun install --frozen-lockfile` and `bun x --no-install playwright install chromium` once. Run `bun run build` before using the guide and after changing the review UI.

| Try saying                                         | Run from the repository root | Expected result                                                                                                                  |
| -------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| “Let's verify Fieldnotes as a guest.”              | `bun run sandbox`            | Read the public article. **Sign in to comment** runs the Editor flow and returns to the article. Posting needs a separate click. |
| “Show the Fieldnotes admin dashboard as a Reader.” | `bun run sandbox reader`     | One form opens the dashboard. Expand **Show client details**. Both edit buttons stay disabled.                                   |
| “Check that a Fieldnotes Editor can comment.”      | `bun run sandbox editor`     | The article leads to email, then password. The launcher checks **Post sample comment** without posting.                          |
| “Guide me through the Fieldnotes dashboard.”       | `bun run sandbox guide`      | Inspect read-only access, then expand the client details. Playwright checks both steps. The reviewer owns both decisions.        |
| “Let me try Fieldnotes production with MFA.”       | `bun run sandbox production` | The operator signs in, handles simulated MFA and confirms or cancels each fictional change. Sign out to repeat.                  |

Open the printed private link in the requesting chat’s integrated browser. Keep the process running. Use the full pilot link once, then stay in that tab. A new role needs a new launch. Stop with Ctrl+C or let the session expire after 30 minutes. Use `--external` only for requested separate Chromium debugging. For a terminal smoke test, append `--check` to a mode.

## Keep the session private

The pilot uses generated credentials in memory. An [Editor recipe](editor.json) starts at a gated action and a [Reader recipe](reader.json) starts at login. Both pass through Umpire’s profile setup and removal. Only when specifically requested, append `--keychain` to `reader`, `editor` or `guide` on a local Mac. The launcher creates a unique disposable Keychain item and verifies removal before returning the link. Never enter real credentials. See [authenticated verification](../../skills/verify/references/authentication.md) for private setup on a real test project.

The website issues a separate browser session after a checked login. In the guide, the app session stays in background Playwright. Keep private links, credentials, cookies and recordings out of reports. The production simulator accepts no profile and connects to no real service. Hand it to the operator before sign-in. Automation of its fictional controls is confined to disposable test runs.

## Extend the sandbox

Run `bun x --no-install playwright install webkit` for the second browser. After building, run `bun x --no-install playwright test tests/e2e/sandbox.spec.ts` or include it with `bun run test:e2e`.

- Add a route and its permission checks in [site.ts](site.ts), and its accessible controls in [views.ts](views.ts). Keep the fixture local and use synthetic data.
- For an authenticated flow, update the role recipe and [signed-in assertions](check.mjs). Verify denied writes on the server as well as disabled controls in the browser.
- For a guided step, update [guide.ts](guide.ts) and check the visible target and reviewer progress separately. Use the [Print Studio fixture](../../docs/development.md#test-guided-web-verification) for recording, replay and deliberate regressions.
- Add a journey with the sandbox helper in [sandbox.spec.ts](../../tests/e2e/sandbox.spec.ts). Each case gets its own process and browser context with traces, screenshots and video disabled. WebKit and Chromium exercise the user-facing session. Umpire’s private login and guide checks use Chromium.
