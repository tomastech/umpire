# Developing Umpire

For a disposable walkthrough of guest feedback, see [Private verification review](peer-sync.md). The [peer draft guide](peer-replication.md) covers selected draft exchange between approved devices.

Umpire turns feature requests and bug reports into tested changes. This guide explains how to develop Umpire using its own intake, verification and delivery workflows.

For another repository, [set up project delivery](../skills/umpire/references/project-delivery.md) and [release a project on GitHub](project-release.md).

See how [Umpire 1.4.0 checks access by role](releases/1.4.0/README.md) in the [Fieldnotes web sandbox](../apps/sandbox/README.md).

[Open the interactive Umpire guide](lifecycle/index.html) in a browser from a local checkout. Start with the capability map to see how setup, local tracking and sync, verification, and pull request delivery fit together. Switch to the product lifecycle to follow the local, standalone PR, and tracked GitHub routes through their stopping points and approval gates. Select a labeled node and open a source link in its details. Check the file and highlighted lines at the revision pinned in that diagram.

Open the [capability map](lifecycle/umpire-map.html) or the [product lifecycle](lifecycle/umpire.html) on its own to use the full browser window.

| Request                        | Entry and stopping point                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configure a project            | [`$umpire setup`](../skills/umpire/references/setup.md) records the tracker, review policy, enabled GitHub workflows and startup choice. The main skill resumes the original request.                                                                                                                                                                                  |
| Plan, verify or review locally | [Umpire](../skills/umpire/SKILL.md) plans by criterion. [Umpire Verify](../skills/verify/SKILL.md) exercises journeys in the project's browser runner. [Umpire Review](../skills/review/SKILL.md) checks a diff against its actual base. Local work can finish without a board.                                                                                        |
| Track issues and milestones    | [Local tracking](../skills/umpire/references/tracking.md) maintains the work records. The [dashboard](../skills/umpire/references/dashboard.md) shows the board, calendar and task details. Writable views save permitted changes locally. Off keeps work local. Manual sync sends selected records. Automatic attempts publication on save unless the record is held. |
| Refine the backlog             | [Intake](../skills/umpire/references/intake.md) selects the project, checks duplicates, refines criteria and dependencies, then reads back the changed records. An intake-only request ends here.                                                                                                                                                                      |
| Implement a selected issue     | [Delivery](../skills/umpire/references/delivery.md) reserves eligible work before creating a checkout. A direct task uses one PR to main. Stacked work adds child verification and integration.                                                                                                                                                                        |
| Take a report through a PR     | Enable both workflows. Pass an issue to delivery after verifying scope, ownership, criteria and dependencies. Return a discovery to intake only if the selected outcome requires it. Delivery-only reports proposed follow-ups.                                                                                                                                        |
| Publish a standalone PR        | An [explicit request or project maintenance rule](../skills/umpire/references/standalone-pr.md) selects the repository and scope. Publish one PR to main under repository claims.                                                                                                                                                                                      |
| Inspect or improve a check     | [Readiness](../skills/umpire/references/readiness.md) inspects a checkout or frozen run. On request, [improve](../skills/umpire/references/improve.md) saves selected, demonstrated fast paths for a later run.                                                                                                                                                        |

## Where checks enter the loop

| Decision                              | Evidence and owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Can work start?                       | The lead checks scope, issue and area ownership, acceptance criteria and prerequisites. Keep incomplete scope in Backlog. Use Blocked when a prerequisite prevents progress. Name the decision and owner. [Selection](../skills/umpire/references/select-project.md) and [dependency rules](../skills/umpire/references/acceptance-gates.md#dependency-rule)                                                                                                                                                  |
| Who works on the layer?               | The scout locates callers, the researcher resolves external questions and the evidence checker examines proof. The lead implements or assigns an authorized implementer. An operator needs authority for the specific operation. [Work planning](../skills/umpire/references/daily-workflows.md) and [agent roles](../skills/umpire/references/plugin.md#contracts-and-agent-roles)                                                                                                                           |
| Does the behavior meet its criterion? | Match evidence to the revision, fixture and environment. Check existing evidence first. Name the missing observation and select the first check that establishes it. Broaden when a fast path does not cover the change. Run a bound recipe and collect any required human-in-the-loop (HITL) observation. [Check selection](../skills/umpire/references/choose-check.md) and [executable verification](../skills/umpire/references/executable-verification.md)                                               |
| Can children integrate?               | Review each head and base, CI, approvals and cumulative behavior. Verify the remote stack or single child, merge into the delivery branch and inspect the resulting head. The issue stays open. [Child integration](../skills/umpire/references/acceptance-gates.md#child-integration-gate)                                                                                                                                                                                                                   |
| Can the delivery PR go to main?       | Review the diff against fetched main. Resolve findings, repeat affected checks and mark the PR ready for human review or checks triggered by ready status. Wait for required checks and approvals. Leave merging to an authorized maintainer unless the protected procedure and explicit authorization permit agent merge. [Handoff](../skills/umpire/references/acceptance-gates.md#human-in-the-loop-review) and [protected merge](../skills/umpire/references/autonomous.md#optional-protected-main-merge) |
| Is the outcome complete?              | Confirm the merged delivery PR and accepted changes on fetched main. Reconcile fully accepted issues and board entries. Check milestone exits separately. Refresh eligible work within scope or checkpoint the blocker. [Completion](../skills/umpire/references/acceptance-gates.md#completion-gate) and [reconciliation](../skills/umpire/references/reconciliation.md)                                                                                                                                     |

## Contributor guides

- [Development checks and route comparisons](development.md)
- [Benchmarks and latest results](../benchmarks/README.md)
- [Formal verification of Umpire](formal-verification.md)
- [Product mission, workflow and supported hosts](PRODUCT.md)
- [Dashboard, inline widget and inspector design](DESIGN.md)
- [Delivery inspector behavior and browser replay](inspector.md)

Keep guidance for changing Umpire in this directory. Put procedures that Umpire uses on a consumer project in the [main skill](../skills/umpire/SKILL.md), its [operational references](../skills/umpire/references/delivery.md) or the corresponding Verify or Review skill. The [build script](../scripts/build.mjs) assembles those files into the plugin.

## Concurrent delivery pilot

Run `python3 -B scripts/verify-concurrent-delivery.py` from the repository root. The pilot exercises the production claim helper with 300 logical starts, 12 concurrent workers, and two disposable bare Git remotes. It tests one ticket shared across two Project identities, independent tasks, lost responses, and repeated renewals. It reports local claim latency, the number of published branches, and Git exchanges for batch and scalar renewals. Measure GitHub and CI capacity in a provider pilot.

## Updating the diagrams

Edit the [Archify map source](lifecycle/umpire-map.json) when capabilities or their relationships change. Edit the [workflow source](lifecycle/umpire.json) when a route, stopping point, or gate changes. Set each changed diagram's repository revision to a commit that contains the behavior and verify its cited line ranges there. From the repository root, use the installed Archify CLI to regenerate the corresponding standalone page.

```sh
node "$ARCHIFY_ROOT/bin/archify.mjs" finalize architecture \
  docs/lifecycle/umpire-map.json docs/lifecycle/umpire-map.html \
  --repo-root . --quality showcase --no-update-notice --out-dir "$(mktemp -d)"
node "$ARCHIFY_ROOT/bin/archify.mjs" finalize workflow \
  docs/lifecycle/umpire.json docs/lifecycle/umpire.html \
  --repo-root . --quality showcase --no-update-notice --out-dir "$(mktemp -d)"
node docs/lifecycle/brand.mjs
bunx playwright test tests/e2e/lifecycle.spec.ts --project=chromium
```

Set `ARCHIFY_ROOT` to the installed skill directory. Keep the editable JSON and rendered HTML together. Archify writes a local delivery receipt beside each HTML file. The [branding script](lifecycle/brand.mjs) embeds the [shared theme](../runtime/ui/theme.css), licensed fonts, mascot and [diagram styles](lifecycle/diagram.css) into both pages. Rerun it after changing these assets. It also retains the sibling filename check and restores Umpire's `navigateToParent` so the filename, query and fragment stay separate. Open both views from the guide and verify light and dark appearance, SVG exports and the source revision, file and lines of each changed node.

For a service pilot, [prepare the matched cohort plan](../skills/umpire/references/team-pilot.md). The [sample baseline](../tests/fixtures/pilot/umpire-pr-baseline.json) shows four fictional pull requests. It includes only the time from opening each pull request to merging it.
