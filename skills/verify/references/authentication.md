# Verify a signed-in journey

Check the project, deployment, environment, role and authorization before login. Verify the deployment independently. A profile name cannot establish which service runs at an address. Stop if the target is uncertain.

| Entry point                         | Check                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Public site                         | Check the anonymous page. Start there and open its sign-in link.                                      |
| Public post with gated comments     | Check the guest restriction. Open the comment control and verify the return to that post after login. |
| Login first                         | Start at the login route. Omit the control that opens login.                                          |
| Production, MFA or cross-origin SSO | Use the [human handoff](#keep-production-under-human-control).                                        |

Use the least privileged role. Test restrictions with a separate read-only account. Never substitute an administrator when a test fails.

## Set up a private test account

Use a trusted checkout and reviewed dependencies. Umpire loads the project's Playwright installation. Never sign in on an untrusted pull request, preview or runner. Never request credentials in chat, host questions, task fields or browser tool calls.

Prepare the nonsecret steps from the project's login component, test fixtures or public page. Offer a [flow file](#reuse-a-login-flow) so the user only needs to review it and enter credentials. Have the user run setup in a **private terminal** from the project directory. Substitute the verified origin without a trailing slash. Use HTTPS or loopback HTTP. Install the project's Playwright Chromium first.

```sh
umpire verify auth setup --root . --profile pilot/Editor --origin https://pilot.example
```

The wizard asks for paths and CSS selectors. Use one unique main-page control per selector. Leave **open** blank for login first. Leave **next** blank if both inputs appear together. Supply only login POST paths. Choose a marker visible only to this role on every reviewed page.

Check the destination, role and steps before typing `save`. Enter both credentials at the hidden prompts. Cancel with Ctrl+C. Repeat setup to rotate an account or replace its steps. Use a separate profile such as `dev/Reader` for another role or environment.

Umpire uses the system credential store through Bun. macOS uses Keychain. Linux needs a running Secret Service. Windows uses Credential Manager with local persistence. Each entry binds the canonical project directory, exact origin including port, environment and case-sensitive role. A new checkout needs its own setup. An unavailable vault stops login.

### Reuse a login flow

For repeatable setup, save the following as `.umpire/login-editor.json` in the project. This example opens a gated comment form and uses two screens.

```json
{
	"entry": "/posts/first",
	"open": "#comment",
	"userField": "#email",
	"next": "#next",
	"passwordField": "#password",
	"submit": "#sign-in",
	"post": ["/session"],
	"landing": "/posts/first",
	"ready": "[data-testid='editor-menu']"
}
```

Omit optional keys instead of supplying empty strings. List up to two POST paths for staged forms. Keep login paths and resources on one origin without queries or fragments. Use a password input for the password. Choose stable identifiers without personal data.

```sh
umpire verify auth setup --root . --profile pilot/Editor --origin https://pilot.example --flow .umpire/login-editor.json
umpire verify auth check --root . --profile pilot/Editor --origin https://pilot.example
```

Setup copies the reviewed steps into the vault. Changing the file cannot redirect a saved profile. **Check** verifies sign-in in headless Chromium and verifies the landing page again in a fresh context.

For a walkthrough, open the project's approved local entry point or [Live preview](#review-with-live-preview) in the requesting chat’s integrated browser. Use a project-provided sign-in handoff or the signed-in guide. Never copy Playwright cookies, credentials or session files into the integrated browser. If neither route is available, let the user sign in privately there.

Use `umpire verify auth open --external --root . --profile pilot/Editor --origin https://pilot.example` only for requested separate Chromium debugging or a required feature the integrated browser lacks. Explain the limitation and close the window when finished.

### Existing Playwright projects

Keep the native test target and its assertions. If it uses `.env`, keep that file ignored and private. Commit only blank names in `.env.example`. Inspect the template and fixture code without opening the real file. Let the operator enter the test credentials once in the wizard. Umpire does not import or delete the file. Bun and project tools can load environment files automatically. Keep unrelated secrets out of the test process.

For an additional Playwright check, put the signed-in steps in a trusted project module such as `tests/editor.mjs`.

```js
import { expect } from "@playwright/test";

export default async function checkEditor(page) {
	await page.getByRole("button", { name: "Write a comment" }).click();
	await expect(page.getByRole("textbox", { name: "Comment" })).toBeVisible();
}
```

```sh
umpire verify auth check --root . --profile pilot/Editor --origin https://pilot.example --script tests/editor.mjs
```

Review the script and its imports before use. It runs with local process privileges and receives a signed-in Playwright page. Use only a trusted module selected for this run. Reuse its assertions in the native suite. This check does not run the Playwright Test runner or replace required CI.

Use only disposable fixtures for writes. Obtain explicit human confirmation before modifying existing data. Stop before unexpected writes. Disable traces, video, screenshots, HAR files, debug logging and saved browser state. Never run the recording adapter with authenticated tests. Keep CI accounts in the provider's protected secret store and away from untrusted changes.

When asked to [save a fast path](../../umpire/references/improve.md), keep only project-relative paths, role, environment alias and expected result. Include the guest check and failure recovery. Recheck the target before each run. Keep sessions, private URLs and credentials out of the recipe.

## Review with Live preview

Prepare the [web guide](guided-web.md#prepare-the-guide) for the signed-in portion. Set `"authentication": "pilot"` or `"authentication": "dev"`, `"role": "Editor"` and `"environment": "chromium"`. Use the matching preview origin and build. Start each journey at an authenticated route. Never model credential entry as guide actions. Regenerate the guide after changes.

Use the private session directory and verified build from the [review procedure](guided-web.md#open-the-review).

```sh
umpire verify review --guide "$REVIEW/guide.json" --session "$REVIEW" \
  --native --background --root "$PROJECT" --preview "$PREVIEW" --build "$HEAD" \
  --profile pilot/Editor --task "$TASK" --dashboard
```

Omit `--task "$TASK" --dashboard` for a private review without a local task. Use `--start OBSERVATION` to revisit a specific result. Open the private review link in the integrated browser. The connected dashboard and background checks use the same local authorization. A plain dashboard launch cannot retrieve an account.

Login finishes before review. Only private Playwright contexts receive browser state. Project checks retain the declared routes, build header and read-only restrictions. Use a separate approved test for a form submission. The operator decides each result. A test pass never grants approval.

Use synthetic data even after sign-in. Mark private content with `data-umpire-private`. Account names can still appear in the live view. Do not share links or captures. Each reviewer needs a separate private session. Authenticated reviews disable recording, Inspect attachments and shared reviewer codes.

Review access lasts up to 30 minutes. If the role marker disappears, the session expires or the build changes, stop and recheck the target. Restart the command with a fresh private session directory. Do not retry failed passwords automatically. Recheck a changed origin with a separately approved profile. Close active sessions before removal.

```sh
umpire verify auth forget --root . --profile pilot/Editor --origin https://pilot.example
```

Removal deletes that vault entry. Revoke active sessions at the application if needed.

## Keep production under human control

The CLI rejects production profiles. There is no flag to grant automated production access. A dev or pilot label cannot verify the deployment. Never relabel a production site or point a trusted test script at it. Verify the destination again after a redirect or environment change.

Never save or automate production credentials. Require the operator for **every** production login, including reauthentication. Stop recording and hand over the browser before credentials, MFA, passkeys or recovery. The operator signs in privately. Never request a code, session file, token or exported cookie. Resume only after the operator confirms the destination, role and permitted observation.

On test deployments, Umpire stops when it detects a visible password or one-time-code challenge at a signed-in checkpoint. Custom prompts and push notifications may lack detectable fields. If any challenge appears, stop and use the same private handoff even if the role marker remains visible.

For **each** production change, stop again. Identify the record, proposed change, impact and recovery. Have the operator confirm and perform the action. This includes preferences, comments and client data. Approval to sign in cannot authorize a change. Never automate a production replay or transfer a live session into Playwright. Record only the redacted observation and outstanding decision.

For example, permission to change a display preference covers only that preference. Stop again before changing a client record. **Continue** in a guided check permits that step within the read-only preview. It cannot grant permission to write production data.
