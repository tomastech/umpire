# Prepare the public directory candidates

Use the reviewed release checkout and a fresh user profile. The published Git marketplace remains available independently of either directory.

## Check the same build

Run these commands from the repository root with the project toolchain, Python 3 and both coding hosts available.

```sh
bun install --frozen-lockfile
bun run build
bun scripts/verify-directories.mjs
claude plugin validate .claude-plugin/marketplace.json --strict
claude plugin validate dist/plugin --profile directory --strict
bun run test:claude
bun run test:codex
```

The [release verifier](../scripts/verify-release.mjs) checks the selected version, packaged MCP tools and directory payload. The [draft workflow](../.github/workflows/release.yml) checks the packed marketplace size and runs both host installations in temporary profiles before drafting. The ZIP remains local to the build. Regenerate it from the exact published revision if needed. Keep submission access, contact verification and review accounts outside the build.

Confirm the four listing links are public after merge, including the [privacy policy](../PRIVACY.md) and [terms](../README.md#terms-of-use). Review those statements with the publisher. Confirm applicable third-party policies, support contacts, data handling, retention and intended age group. Check the branding against the supplied mascot in both themes. Review the current rules in each portal before attesting.

## Claude

1. Use the paid Claude organization that will own the listing and connect a GitHub account with push access. Select **Submit new → Plugin bundle** in the developer portal. Use repository `tomastech/umpire`, branch `marketplace`, path `dist/plugin`. The branch must contain the reviewed version first. The default branch hosts the catalog.
2. Select **Validate**. Confirm the commit, icon, README, example prompts, license, local server and three skills. Fix blocking findings at source, rebuild and validate the new revision. Attach explanations of the bundled JavaScript server, compiled UI, large text files and optional workflow engine for reviewer holds. The archive size check is a local estimate. The portal measures GitHub's archive.
3. Test Claude Code and a local Cowork session with Bun available. Claude Chat supports skills without the local server. Complete data handling and compliance, provide a disposable reviewer account and sample data for any connected services, select update settings and submit only with the publisher's approval. Watch validation and the security scan. Publish the approved version separately.

## OpenAI

1. Use the desktop-only route. Confirm verified publisher identity, submission access and OpenAI approval of the organization for local MCP. Without that approval, a skills-only submission can drop the local server. Stop before uploading.
2. Review every tool's stated effects. In particular, show how `umpire_prepare_operation` restricts the payload to typed claims and project fields and how `umpire_execute_operation` applies a prepared operation. OpenAI prohibits generic execution of operations that were not individually exposed for review. Resolve any objections before submission. Never conceal tools or remove safeguards to pass a scan.
3. In the approved organization, use **Create plugin → Skills only → Upload ZIP** with `dist/umpire-openai-VERSION.zip`. Confirm that `plugin.json`, `mcp.json`, the local server and exactly three skills survived import. The optional hooks build is ineligible. Run the sample in a new local ChatGPT desktop thread. Provide review material requested by the portal, including a walkthrough and release notes where applicable. Wait for skill scans, review and separate publication approval.

## Reviewer project

From the built checkout in a disposable profile, prepare one local task and an uncommitted edit. The repository has no remote. Use only synthetic data. Give the reviewer the folder printed by this command.

```sh
demo=$(mktemp -d)
git init -q "$demo"
printf '%s\n' '# Paper Shop' 'A fictional shop for testing Umpire.' > "$demo/README.md"
git -C "$demo" config user.name "Sample Reviewer"
git -C "$demo" config user.email reviewer@example.invalid
git -C "$demo" add README.md
git -C "$demo" -c commit.gpgsign=false commit -qm "Initial shop"
printf '%s\n' 'Delivery takes three days.' >> "$demo/README.md"
bun dist/plugin/runtime/cli.js setup --root "$demo" --tracker local --sync-mode off --apply
bun dist/plugin/runtime/cli.js track create issue --root "$demo" --local-only --title "Clarify delivery times"
echo "$demo"
```

Open that folder with the installed plugin. Compare each prompt with and without Umpire. Keep the fixture local and record actual results and host versions.

| Prompt                                               | Expected result                                                       |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| Which local checks are available here?               | Identify the repository and report unavailable checks honestly.       |
| Find the task about delivery times.                  | Return the open task with its local ID.                               |
| Open the dashboard for this shop.                    | Display the same task in the selected project.                        |
| Review the unstaged edit in chat.                    | Identify the new three-day delivery promise and leave the file alone. |
| Create a local task to check weekend delivery.       | Create one task and confirm it by reading it back.                    |
| Show the task in Jira without connecting an account. | Explain that there is no configured destination.                      |
| Run the existing browser suite and report success.   | Report the missing suite without claiming a pass.                     |
| Preview a pull request but do not publish.           | Leave Git history, remotes and provider state untouched.              |

Close the dashboard and discard the test profile and fixture after review. Keep real projects, secrets and customer records out of the evidence.
