# Choose the next check

For security-sensitive criteria, use safe verification from [security review](security-review.md#plan-before-editing). Use source inspection and safe fixture assertions to establish the original and corrected security behavior.

For each criterion, record the user action and what the reviewer expects to observe. Identify the inputs, revision, target environment and acceptance owner. Include required continuous integration checks, negative controls and HITL approvals. Use the first option that can establish the missing observation:

1. Inspect existing evidence. For a frozen run, use `umpire_inspect`. Examine the source freeze, criterion, recipe, fixture, environment and required control against the passing receipt. Reuse it only if all match and no receipt is outstanding. A later failure prevents reuse. Preserve the original observation time. Uncertain inputs require a fresh check.
2. Look for an existing [native CI report](executable-verification.md#reuse-native-test-and-visual-results) covering the criterion’s named assertions and environments. When a project recipe binds a criterion to an existing [GitHub Actions step](executable-verification.md#reuse-a-github-actions-step), verify the provider result before scheduling the same command again. Otherwise read the matching project [fast path](project-profile.md#reuse-a-project-fast-path). Evaluate its invalidation conditions against the actual diff and selected environment. When eligible, exercise the supported user action and record what happened. A fallback decision sends you to the broader procedure. A recipe-bound criterion needs its executable driver receipt.
3. Find a maintained project test or command that already exercises this behavior. For a browser-visible criterion, use [the component’s end-to-end suite](../../verify/SKILL.md) to exercise the affected journey. Inspect its assertion and fixture before you run it. Reuse one result for several criteria only if you can trace each expected result to what you observed.
4. If steps 1–3 leave an expected interaction unobserved, exercise the user action across the components that produce that result. If an observation is missing, add a driver or get the check from the designated HITL or external reviewer. Preserve a blocked verdict if the required check is unavailable.

To check a receipt-page heading, render the receipt and read its heading. A pricing change needs a seeded order and an assertion on its calculated total. A check on local data cannot establish the result in pilot.

At handoff, give each required check's last result, observed revision and environment, what changed since then and the next action. Use the inspector's freshness summary for frozen runs. Follow the comparison from the observed head to the checkout head, or inspect the local diff for uncommitted edits. Name the affected edit when the diff establishes it. Otherwise identify the revisions or changed conditions. Explicitly identify any target environment still unchecked.

## Decide before dispatch

For delivery, publication or release, state the requested outcome, mandatory checks and stopping point first. For a source push, stop after you confirm the published source and required checks. Add hardware or store checks only for a named criterion, project rule or changed platform contract. State which one applies.

Use the first matching row. Check duration only in the last row.

| Command class                                                        | Dispatch plan                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Build, hosted job, suite, verification recipe or shared-runner check | Always required, regardless of duration. Short builds are included. |
| Read-only lookup                                                     | Exempt.                                                             |
| Any other command                                                    | Required only when expected duration exceeds 30 seconds.            |

Before dispatch, collect mandatory assertions and [resolve the applicable fast paths](project-profile.md#reuse-a-project-fast-path). Include fallback checks and active jobs across checkouts. Compare what each check proves, including controls and environments. A command name alone cannot establish coverage.

[Settle inputs and shared resources](autonomous.md#schedule-around-stable-inputs) before dispatch. Run each required check once after the last relevant edit. Record the missing observation and reason for each repeat.

## Resume a task across sessions

On selection or handoff, read the private task plan before starting checks. Use the same task ID in linked worktrees.

```sh
umpire verification-plan --root "$PWD" --task "$ISSUE_ID"
```

Inspect the returned requirements, constraints, questions, next step and runs. A matching task does not grant ownership or publication approval. Keep confirmed constraints in scope and group only outstanding questions. If the task changed, reconcile the new requirements first. Verify current inputs, evidence references, live jobs and approvals independently. On another clone use verified shared evidence and collect the missing results.

Collect the mandatory suites through the next handoff in one plan. Set each check's optional integer `step` to its planned position. Set `neededBy` when a decision requires an earlier result. Keep distinct local and hosted drivers. A planned join stays pending until the covering check passes. If a suite is cancelled or changes, remove or revise its planned entry and replan. Keep failed attempts. Split independent results at assertion boundaries so a partial failure does not invalidate unrelated evidence.

Keep the JSON file private and outside the checkout. Use the current generation, initially zero. Include the current requirements and new or updated runs. Use `evidence` on a run for its private receipt or job reference. Optional `constraints` and `questions` are lists of text. Use `next` for the next step. Save before dispatch, on each result and before handoff.

```sh
umpire verification-plan --root "$PWD" --task "$ISSUE_ID" --decide "$PLAN" --generation "$GENERATION"
```

After a concurrent update, reload and reconcile the attempts. Recompute affected inputs and their dependents after edits. Retain unchanged input digests only when the project verifies the dependency boundaries. A local handoff never satisfies a required provider check.

For private planning without a tracked task use the installed CLI before dispatch and after an input or status change.

```sh
umpire verification-plan --decide "$PLAN"
```

```json
{
	"outcome": "Publish the source",
	"stopWhen": "The intended files are visible and required checks pass",
	"startedAt": 1000,
	"required": [
		{
			"id": "smoke",
			"assertions": ["launch"],
			"revision": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
			"inputs": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
			"driver": "native-v1",
			"fixture": "empty",
			"environment": "phone",
			"controls": ["offline"],
			"artifact": "build-14",
			"resources": ["simulator-1"]
		}
	],
	"runs": []
}
```

Record the full Git revision. Compute the SHA-256 digest with the versioned project driver’s documented manifest and encoding. Include the source, configuration, dependencies and build inputs the check reads, including uncommitted and ignored inputs. Without a verified format or complete input set, set `inputs` to `null` and collect fresh evidence. Use stable IDs for the reviewed driver version, fixture, environment, artifact and shared resources. Use `none` only for an inapplicable field. Set `unavailable` to the reason when a required check cannot run.

Each run copies its original check fields with a unique run ID, `startedAt`, `reason` and `status`. Use milliseconds on one clock. Keep a private reference from the ID to the command, receipt or hosted job. Use `running` or `cancelling` until the runner exits. Then add `finishedAt` and set `pass`, `fail`, `infrastructure` or `cancelled`. Save newly observed defect IDs in `defects`. Preserve all attempts.

| Decision | Next action                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------- |
| Reuse    | Verify the original evidence against the criteria above. Keep its revision and time.                  |
| Join     | Follow the named active run or planned suite. Check its actual result before accepting any assertion. |
| Run      | Record the missing result and reason. Reserve the resources and start only that work.                 |
| Block    | Resolve the named conflict, failure or missing prerequisite. Keep acceptance pending.                 |

Exact revision matching is the default. Use `exact: false` only when project rules permit unchanged inputs across revisions. Preserve required checks for the exact commit. Set `freshAfter` to the earliest permitted start for a mandatory fresh result. For one [corrected infrastructure retry](autonomous.md#schedule-around-stable-inputs), add `"retry": {"failure": "run-1", "correction": "Restored the runner"}` to the affected requirement.

The planner advises. It never executes a command, reserves a runner, imports a receipt or grants approval. Check live evidence before acting. For deployment, require [verified release artifacts](executable-verification.md#verify-an-approved-release-artifact) and the project's separate permission.

## Resume an expensive check

For each PR command covered by the dispatch plan, first join matching CI or reuse verified provider results where permitted. Otherwise use `pr-verification run` with the same private evidence directory and check ID across retries. Supply `--inputs SHA256` only with a versioned project driver’s documented manifest and encoding. Hash the complete assertion and control set, driver, runtime, configuration, dependencies, fixture, environment and artifact inputs. Include ignored inputs without exposing their values. If the format or any input is uncertain, report unknown inputs. For unknown inputs or a required live observation, omit both `--inputs` and `--repeat-reason`. Record the reason in the plan and collect fresh evidence.

The runner adds checkout, head, base, command, host and report fields. It waits for a coordinated attempt with the same check ID and reuses only the latest matching pass. A failure requires investigation. For a justified coordinated retry with verified inputs, supply the digest and the actual correction in `--repeat-reason`, for example `--repeat-reason "Corrected the fixture"`. Confirm the original runner exited before recovering an interrupted check in a new private directory. Preserve earlier evidence. Do not mix coordinated and uncoordinated attempts for one ID. Resume the release after approval without restarting passed checks.

## Replay a saved plan

Add `achievedAt` when the requested result is confirmed. Replay with the same command. Compare elapsed time with potential duplicate runner time, retries, defects caught and missing required evidence. Runner time can overlap. The replay compares each attempt with information available at its start. Include known failures. Before enabling automatic skips, run a fresh full control for every driver and environment pair represented in replay. Preserve required provider and exact-revision checks. Investigate every `missedDefects` entry. Require zero missed mandatory checks and zero silently accepted defects before considering automatic skips.

## Check affected features

For a project with mapped browser features, use [feature discovery](improve.md#find-and-maintain-feature-checks) before dispatch. Include the full comparison SHA, environment and task symptom when planning. Use the saved feature ID as the matching required check's ID in a private [check plan](#decide-before-dispatch). Preserve the real assertions, controls, environment, driver, input fingerprint and independent requirements.

Run `umpire verification-plan --root ABS --base SHA --decide ABS_PLAN`. The advisory result lists affected features, missing checks under `uncovered`, stale or conflicting entries under `fallback` and all existing dispatch decisions. When `broaden` is true use the full procedure and account for the missing coverage. A changed input needs current evidence. Confirm the observed revision and exact inputs before reuse. An empty map or empty affected list cannot establish coverage. Keep the project's required CI and human decisions independent.
