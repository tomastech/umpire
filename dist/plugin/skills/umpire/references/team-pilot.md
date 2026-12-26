# Measure a team delivery pilot

Start with five engineers. Compare the same service and change type before and after activation. Expand to 15 and then 50 only after the named pilot owner reviews each cohort. Stagger services across cohorts. Before each activation, register start, end, follow-up horizon, calendar exclusions and matching service and change type. An organization-wide average can hide a slower service or a change in work mix.

Run the report against a local JSON file. It reads the supplied evidence and prints the measurements, their coverage and the owner's recorded decision.

```sh
bun <plugin-root>/runtime/cli.js pilot --plan /absolute/team/pilot.json
```

## Count pilot events

Before measurement, the service owner registers all three event definitions. Apply them to both periods.

- **Review** — Count only the first substantive human review. Bot comments and later reviews add zero.
- **Failure** — Count a confirmed failure of a required product check even if a later attempt passes. Record the first failure time.
- **Intervention** — Count each distinct human intervention once. An original prompt and any same-prompt retries count as one intervention total. A timeout retry adds zero.

For a sequence without a reporting cutoff, write the review total as `0 before the first substantive human review → 1 at that review`. Use this range in every summary. Give a single review count only when a cutoff is specified.

## Review productivity claims

One fast matched pair supports descriptive results only. Before the first measurement, the owner must approve and register all three protocol fields — release count, matched task cohorts and scoring criteria. Without that prior approval or any required field, make no productivity claim.

## Compare Umpire benchmarks

Live inference defaults to off. The dedicated API workflow requires an owner-approved project, budget, key and model. A saved login never authorizes spending. The separate local ChatGPT mode requires explicit authorization for the selected plan and suite.

Start the delivery clock at request submission. Stop at the first independently reviewable revision with all required evidence. For failure, record time to stop. Exclude reviewer waiting time. Compare handoff durations only when both routes pass.

For each fixture, withhold p95 below 20 matching trials. Report p95 at 20 or more matching trials. Never pool fixtures to reach the minimum.

For a release decision, recommend preregistering three alternating pairs (A/B, B/A, A/B) before measurement. Run 50 trials per fixture on each side of each pair. Match the host, suite, environment and trial count across clean checkouts. This rule applies only to Umpire benchmark fixtures.

## Record the plan before activation

Use `schemaVersion: 1`, a timezone-qualified current or historical reporting cutoff `asOf`, and a `cohorts` array. Each entry has `size` equal to 5, 15 or 50. Empty and missing cohorts appear on hold. Use stable pseudonymous participant IDs and reference the source roster with `rosterSource`. The output reports headcount.

For each cohort, register a `protocol` with the pilot `owner`, approval time `at`, evidence `source`, the full list of matched `groups` as service/changeType pairs and a nonempty list of expected failure-case IDs in `seeds`. Include visual and E2E regressions, stale successful results and duplicate write attempts from the applicable seeded suite. Keep the dated registration in the team's normal system of record.

Each measured group has `service`, `changeType`, `baseline` and `pilot`. For a registered group include its complete `agreement`. If registration is missing, omit `agreement` and report descriptive results only. Before measurement, the service owner records thresholds, minimum sample, coverage and [pilot event definitions](#count-pilot-events). Use the same definitions, sources, observation horizon, calendar conditions and attribution rules in both periods. Record staffing, release, outage or mix changes with the evidence. Review each stratum before interpreting an apparent time saving.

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

Before measurement begins, the service owner must register the sample floor and coverage threshold for each cohort and service group. The example values are illustrative. Require an integer `minSamples` of at least 2 and `minCoveragePct` greater than 0 and at most 100. Without that registration, report descriptive results only. The three proposed targets are a 20% decrease in median review-ready time, 30% fewer duplicate CI minutes per request and no increase in first-failure p90. The report evaluates both the agreed targets and the proposals. A zero starting value makes a requested percentage reduction unknown. Equal or better first-failure time can still pass when its baseline is zero.

## Supply the service observations

Each window needs inclusive `start`, exclusive `end`, `source`, `workComplete`, `deploymentsComplete`, `work` and `deployments`. End the baseline before pilot measurement starts. Use timezone-qualified timestamps. Mark a census complete only after reconciling the full intake or release system, including work that never reached a pull request. Use equal follow-up periods for outcomes. Keep an incomplete inventory or unfinished event visible through missing values. A partial window can still produce a descriptive report.

Every work row needs a stable `id`, its request time `at`, observation `source` and an `outcome` of `completed`, `failed`, `abandoned` or `open` at the recorded cutoff. Supply row-level `observedAt` when its source records a later observation. The reporter rejects timestamps or elapsed event times that exceed the cutoff and owner decisions made before observed evidence. Assign every ID to one service/change group per cohort. Link the event ledger containing the timestamps, CI jobs and review history. A row can contain the following measured values.

| Field                                   | Observation                                                                                                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `correctFeedbackMinutes`                | Request to the earliest timestamped feedback naming a reproducible defect or required change confirmed by the accepted outcome.                                               |
| `reviewReadyMinutes`                    | Request to the first time an independent reviewer could access both the revision and all required pre-review evidence.                                                        |
| `reviewWaitMinutes`, `queueWaitMinutes` | Review-ready to first substantive human review. Exclude bots. Queue wait runs from enqueue to integration or exit. Use zero only for a verified direct path without a wait.   |
| `hadFailure`, `firstFailureMinutes`     | Whether a required product check had a confirmed failure, and request to its first confirmed failure signal. Include cases that were later fixed or abandoned.                |
| `runnerMinutes`, `duplicateCiMinutes`   | Sum of actual runner minutes across jobs including retries, and its redundant subset. Match duplicates by the same check, revision, inputs and environment.                   |
| `duplicateWorkMinutes`, `manualPrompts` | Count human or agent minutes repeating completed work. Count distinct human interventions once each. Bots and retries of the same prompt add zero, including after a timeout. |
| `prOpenToMergeMinutes`                  | Optional descriptive measure from provider PR timestamps. It has its own distribution.                                                                                        |

Omit unavailable values or use `null`. Supply zero only when the evidence establishes zero. The report prints p50 (median), p90 (nearest rank), sample size, eligible denominator, missing count and total. First-failure coverage uses observed failure cases and reports unclassified requests separately. Duplicate CI comparison uses the mean minutes per observed request so differently sized windows remain comparable. Raw totals and distributions remain available.

Every production deployment has its own unique `id`, service-owned timestamp `at` and evidence `source`. Assign one primary change type and select the starting commit under the registered attribution rule. Record `leadMinutes` from that commit to successful production delivery. Require three registered service definitions to evaluate failure and recovery — incident criteria, intervention window and sustained recovery signal. Set `failed` from the criteria and window. Measure `recoveryMinutes` from failure until the signal meets its sustained recovery condition. Record `rework` for an unplanned deployment caused by a production incident. Leave undefined or unobserved values unknown. Never infer zero failures. Link the release and incident records. These definitions follow DORA’s software delivery performance metrics.

The report compares completed requests and production deployments per calendar day, median change lead time, change failure rate, median recovery time and deployment rework rate. Rate differences are percentage points. Each group lists observed deterioration in throughput, lead time, failure rate, recovery or rework under `observedRegressions`. The three performance thresholds can pass even when a production outcome worsens. The owner weighs these changes, failures, abandonments, open requests, missing classifications, distribution tails and recovery sample size before deciding. A short pilot with no observed incidents has no recovery-time estimate. Use the owner's review to account for quality regressions or other confounders.

## Record each cohort decision

Supply one entry per expected seeded negative in `seeds`, with `id`, boolean `accepted`, the result time `observedAt` and a result `source`. Use the terminal product acceptance verdict. Record the complete audit of logical provider operations and their readbacks as `writeAudit` with `checkedOperations`, `duplicateWrites`, `complete`, `observedAt` and `source`. A successful retry of the same logical write counts once when readback confirms one provider effect. Count extra effects as duplicate writes. An empty audit cannot establish zero duplicates.

Run the report, examine the matched results and copy the cohort's `evidenceDigest` into the owner's decision record. Record `choice` as `expand`, `hold` or `stop`, plus `owner`, `at`, `source` and `digest`. Re-run with that decision. The owner must match the registered pilot owner and decide after the measured window, the actual reviewer actions and the dated seed and audit results. Changes to the supplied cohort evidence require a new decision. Verify the source records with their owners. The digest identifies the supplied evidence and the reporter takes no external action.

Only complete matched evidence, passing thresholds, every seeded negative rejected, zero duplicate writes and the matching owner's expansion decision produce `owner-approved`. The next cohort's activation must follow that decision. Missing evidence, inadequate volume, missing decisions and later-stage data collected out of sequence stay on hold. Approval of the 50-engineer cohort records the owner's conclusion at that size.

## Start from available PR history

Query the team’s repository for open and closed PRs. After screening, retain records with `start ≤ createdAt < end` for the registered window and reconcile the count with the source.

```sh
gh pr list --repo "$REPOSITORY" --state all --limit 1000 \
  --search "created:$WINDOW_START..$WINDOW_END" \
  --json title,url,createdAt,mergedAt,state |
  bun "${UMPIRE_PLUGIN_ROOT:?}/runtime/cli.js" track screen
```

Group the records by the declared service and change type. Use the time from PR opening to merge only for that metric. Leave request intake, correct feedback, runner minutes and production outcomes unknown until their own sources are available. Mark the inventory incomplete when the query hits its limit or misses work that never reached a PR.
