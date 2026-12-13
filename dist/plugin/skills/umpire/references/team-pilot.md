# Measure a team delivery pilot

Start with five engineers. Compare the same service and change type before and after activation. Expand to 15 and then 50 only after the named pilot owner reviews each cohort. Stagger services across cohorts to give teams time to learn and preserve useful comparison windows. An organization-wide average can hide a slower service or a change in work mix.

Run the report against a local JSON file. It reads the supplied evidence and prints the measurements, their coverage and the owner's recorded decision.

```sh
bun <plugin-root>/runtime/cli.js pilot --plan /absolute/team/pilot.json
```

## Record the plan before activation

Use `schemaVersion: 1`, a timezone-qualified current or historical reporting cutoff `asOf`, and a `cohorts` array. Each entry has `size` equal to 5, 15 or 50. Empty and missing cohorts appear on hold. Use stable pseudonymous participant IDs and reference the source roster with `rosterSource`. The output reports headcount.

For each cohort, register a `protocol` with the pilot `owner`, approval time `at`, evidence `source`, the full list of matched `groups` as service/changeType pairs and a nonempty list of expected failure-case IDs in `seeds`. Include visual and E2E regressions, stale successful results and duplicate write attempts from the applicable seeded suite. Keep the dated registration in the team's normal system of record.

Each measured group has `service`, `changeType`, `baseline`, `pilot` and an `agreement`. The service owner records the thresholds, minimum sample and coverage before the pilot starts. Use the same definitions, sources, observation horizon, calendar conditions and attribution rules in both periods. Record any staffing, release, outage or mix changes in the linked agreement. Review each stratum before interpreting an apparent time saving.

```json
{
	"owner": "Service lead",
	"source": "https://example.com/decisions/approved-protocol",
	"at": "2026-10-01T09:00:00Z",
	"minSamples": 20,
	"minCoveragePct": 95,
	"thresholds": {
		"reviewReadyReductionPct": 20,
		"duplicateCiReductionPct": 30,
		"firstFailureIncreasePct": 0
	}
}
```

The sample and coverage values illustrate an owner's prospective decision. Choose a floor that supports a meaningful p90 for the service. The three proposed targets are a 20% decrease in median review-ready time, 30% fewer duplicate CI minutes per request and no increase in first-failure p90. The report evaluates both the agreed targets and the proposals. A zero starting value makes a requested percentage reduction unknown. Equal or better first-failure time can still pass when its baseline is zero.

## Supply the service observations

Each window needs inclusive `start`, exclusive `end`, `source`, `workComplete`, `deploymentsComplete`, `work` and `deployments`. End the baseline before pilot measurement starts. Use timezone-qualified timestamps. Mark a census complete only after reconciling the full intake or release system, including work that never reached a pull request. Use equal follow-up periods for outcomes. Keep an incomplete inventory or unfinished event visible through missing values. A partial window can still produce a descriptive report.

Every work row needs a stable `id`, its request time `at`, observation `source` and an `outcome` of `completed`, `failed`, `abandoned` or `open` at the recorded cutoff. Supply row-level `observedAt` when its source records a later observation. The reporter rejects timestamps or elapsed event times that exceed the cutoff and owner decisions made before observed evidence. Assign every ID to one service/change group per cohort. Link the event ledger containing the timestamps, CI jobs and review history. A row can contain the following measured values.

| Field                                   | Observation                                                                                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `correctFeedbackMinutes`                | Request to the first actionable, correct feedback, checked against the accepted outcome.                                                                    |
| `reviewReadyMinutes`                    | Request to the first independently reviewable revision with its required evidence.                                                                          |
| `reviewWaitMinutes`, `queueWaitMinutes` | Review-ready to first reviewer action, and enqueue to integration or exit. Use zero for a verified direct path with zero queue wait.                        |
| `hadFailure`, `firstFailureMinutes`     | Whether any qualifying failure occurred, and request to the first correct failure signal. Include cases that were later fixed or abandoned.                 |
| `runnerMinutes`, `duplicateCiMinutes`   | Sum of actual runner minutes across jobs including retries, and its redundant subset. Match duplicates by the same check, revision, inputs and environment. |
| `duplicateWorkMinutes`, `manualPrompts` | Human or agent minutes spent repeating already completed work, and the count of manual interventions in the delivery workflow.                              |
| `prOpenToMergeMinutes`                  | Optional descriptive measure from provider PR timestamps. It has its own distribution.                                                                      |

Omit unavailable values or use `null`. Supply zero only when the evidence establishes zero. The report prints p50 (median), p90 (nearest rank), sample size, eligible denominator, missing count and total. First-failure coverage uses observed failure cases and reports unclassified requests separately. Duplicate CI comparison uses the mean minutes per observed request so differently sized windows remain comparable. Raw totals and distributions remain available.

Every production deployment has its own unique `id`, service-owned timestamp `at` and evidence `source`. Assign one primary change type using the registered attribution rule. Record `leadMinutes` from the relevant commit to successful production delivery when observed, `failed` for a deployment that needed immediate intervention, `recoveryMinutes` from that failure to service restored, and `rework` for an unplanned deployment caused by a production incident. Use the same commit attribution for comparable deployment batches. Link the release and incident records. These definitions follow DORA’s software delivery performance metrics.

The report compares completed requests and production deployments per calendar day, median change lead time, change failure rate, median recovery time and deployment rework rate. Rate differences are percentage points. Each group lists observed deterioration in throughput, lead time, failure rate, recovery or rework under `observedRegressions`. The three performance thresholds can pass even when a production outcome worsens. The owner weighs these changes, failures, abandonments, open requests, missing classifications, distribution tails and recovery sample size before deciding. A short pilot with no observed incidents has no recovery-time estimate. Use the owner's review to account for quality regressions or other confounders.

## Record each cohort decision

Supply one entry per expected seeded negative in `seeds`, with `id`, boolean `accepted`, the result time `observedAt` and a result `source`. Use the terminal product acceptance verdict. Record the complete audit of logical provider operations and their readbacks as `writeAudit` with `checkedOperations`, `duplicateWrites`, `complete`, `observedAt` and `source`. A successful retry of the same logical write counts once when readback confirms one provider effect. Count extra effects as duplicate writes. An empty audit cannot establish zero duplicates.

Run the report, examine the matched results and copy the cohort's `evidenceDigest` into the owner's decision record. Record `choice` as `expand`, `hold` or `stop`, plus `owner`, `at`, `source` and `digest`. Re-run with that decision. The owner must match the registered pilot owner and decide after the measured window, the actual reviewer actions and the dated seed and audit results. Changes to the supplied cohort evidence require a new decision. Verify the source records with their owners. The digest identifies the supplied evidence and the reporter takes no external action.

Only complete matched evidence, passing thresholds, every seeded negative rejected, zero duplicate writes and the matching owner's expansion decision produce `owner-approved`. The next cohort's activation must follow that decision. Missing evidence, inadequate volume, missing decisions and later-stage data collected out of sequence stay on hold. Approval of the 50-engineer cohort records the owner's conclusion at that size.

## Start from available PR history

Query the team's repository for all PRs opened in a fixed time window. Retain open and closed records.

```sh
gh pr list --repo "$REPOSITORY" --state all --limit 1000 \
  --search "created:$WINDOW_START..$WINDOW_END" \
  --json title,url,createdAt,mergedAt,state |
  bun "${UMPIRE_PLUGIN_ROOT:?}/runtime/cli.js" track screen
```

Group the records by the declared service and change type. Use the time from PR opening to merge only for that metric. Leave request intake, correct feedback, runner minutes and production outcomes unknown until their own sources are available. Mark the inventory incomplete when the query hits its limit or misses work that never reached a PR.
