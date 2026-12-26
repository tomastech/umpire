# Umpire benchmarks

Follow the [release link in the installation guide](../INSTALL.md#install-from-a-release) or run `gh release list --repo tomastech/umpire`. For releases built with this workflow, download `umpire-benchmarks-VERSION.json` from the release assets. A configured live comparison adds `umpire-agents-VERSION.json`. Match each report’s revision and bundle digest to its release. Within one release the offline and agent reports must agree. Older releases can lack reports.

## What runs and when

| Trigger                                                       | Work                                                                                             | Evidence                                                                     |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Pull request to main affecting the plugin, fixtures or CI     | One trial per timing fixture and all offline decision checks                                     | [Offline workflow](../.github/workflows/benchmarks.yml) summary and JSON     |
| Mondays at 04:17 UTC or manual dispatch                       | 20 trials per fixture, decision checks and concurrent delivery pilot                             | Offline workflow summary and JSON                                            |
| First of each month at 05:31 UTC or manual dispatch from main | Conditional live runs with and without Umpire                                                    | [Agent workflow](../.github/workflows/benchmark-agents.yml) summary and JSON |
| [Draft GitHub release](../.github/workflows/release.yml)      | Full offline suite on the verified package, then the conditional comparison on the same revision | Versioned JSON assets retained with the release                              |

Actions artifacts request 90 days of retention. The release assets remain available independently of Actions retention. Wait for the full draft workflow before publishing. A retry retains uploaded assets on the matching draft. Add missing files and replace only incomplete `starter` uploads. Stop on a mismatched release revision. A run with missing agent settings records a skip in the job summary. If a configured host fails or the expected route cannot be confirmed, inspect the failed run and its diagnostic report before retrying. Failed task attempts remain part of a completed comparison.

## Offline checks

From the repository root, run `bun install --frozen-lockfile` and `bun x nx run umpire:benchmark-report`. For the shorter PR run, use `bun run build` then `bun --no-env-file benchmarks/report.mjs --quick`. Reports go to `dist/benchmarks/`. Compare latency only across successful timing runs with matching suite versions, environment fields and trial counts from clean checkouts. Exclude quick runs.

The [packaged workflow checks](workflows.mjs) measure time to first local task and preservation of handwritten setup guidance. The original bundle must yield `Publication held`. Appending one newline must yield `Publication blocked`. Three matching verification requests must launch one child. Changed inputs must start fresh work. A more recent failure must prevent reuse of an old pass. The report separates synthetic child delay, join lag and replay latency.

Provider fixtures measure elapsed time, calls and writes for GitHub PR recovery, manual and automatic verification sync, Jira conflicts and interrupted creation. The recovery test expects one PR in total. The [concurrent delivery pilot](../scripts/verify-concurrent-delivery.py) separates latency for successful and rejected attempts and compares batched and individual renewal exchanges. These fixtures use emulators and disposable Git remotes.

## Paired agent comparison

Live inference defaults to off. Only the owner can authorize spending by configuring a dedicated API project and budget. Credentials alone grant no spending authorization. To enable the authorized comparison, set the Actions secret `UMPIRE_BENCHMARK_API_KEY` and repository variable `UMPIRE_BENCHMARK_MODEL` to a key from that project and a model available to it. The scheduled job runs six Codex sessions, each limited to five minutes. Pull request checks have no model step. The comparison never falls back to a personal login.

For a local live run, use Python 3.11 or later and the Codex CLI version pinned in the agent workflow. Build with `bun run build`. Supply both settings to `python3 -B benchmarks/agents.py` through the process environment. The command skips when either is missing. To run the offline harness tests without inference, use `python3 -B -m unittest discover -s tests -p test_benchmark_agents.py`.

The [runner](agents.py) prepares three SQLite queue tasks. Implement an owner summary, repair missing and misordered tickets, and migrate a query to a view. For each task both agents receive the same base commit, task, example test, model and limits. Execution order alternates. Each session has a fresh home and repository. Only the routed session installs the packaged plugin, receives the Umpire instruction and must demonstrate a successful capabilities call.

The evaluator checks the submitted query against the same hidden rows and view policies without using the route label. It checks the edit scope and final example run. Only matched successes contribute to the time comparison. The report records unsuccessful attempts, missed checks, incorrect claims about missing inputs or network access, review requests, repeated checks of identical SQL, and available token counts. Repeated check time covers the example query and database setup. Dollar cost remains unknown when the host supplies only usage counts. Reports exclude prompts, transcripts, generated code and private paths.

Before the first measurement, the owner must approve and register the release count, matched task cohorts and scoring criteria. Keep single-pair results and results without prior registration descriptive. Later approval cannot qualify earlier data. Use [reviewer-scored comparisons](../docs/development.md#compare-delivery-routes) on those matched project tasks before drawing conclusions about team productivity.

## Local assistance

Use `bun x nx run umpire:benchmark-model` for deterministic rules. To include a configured loopback model, choose `bun x nx run umpire:benchmark-model:local`. Run the [connection probe](../skills/umpire/references/readiness.md#task-and-verification-assistance) first.

Six required examples check exact output, including the direction of failure counts, the reload outcome, the original revision and mandatory review. Score paraphrases as exact-match misses. Keep qualitative feedback separate from the six required assertions. Eight challenge cases cover all four planning types, similar but distinct reports, and a paraphrased duplicate. Review per-type errors and duplicate precision and recall. Challenge misses are diagnostic. Invalid responses and unavailable requested inference fail the check. A rules-only run marks the model comparison skipped.

## Run and compare

Run `bun x nx run umpire:benchmark` for fixture timings. The timing target defaults to 10 trials per fixture. The combined `benchmark-report` runs 20 in full and release modes and one in quick mode. Use clean checkouts, the same host and equal trial counts. Display p95 only for 20 or more matching trials per fixture.

Save the first successful timing JSON of each pair outside the checkout. Pass its absolute path in `UMPIRE_BENCHMARK_BASELINE` for the second run. The comparison withholds deltas if the environment or trial counts differ or either checkout is dirty. It omits p95 deltas below 20 trials. At 20 trials the second-slowest sample determines p95. Reserve the same host for both routes. Record competing jobs and exclude affected pairs from release comparisons. For release decisions, we recommend preregistering three alternating pairs (A/B, B/A, A/B) of 50 trials per fixture per side. Run `UMPIRE_BENCHMARK_REPEAT=50 bun x nx run umpire:benchmark` on each side. Record which revision ran first in each pair. The combined report fixes its own trial count and clears the baseline.

```sh
UMPIRE_BENCHMARK_REPEAT=20 bun x nx run umpire:benchmark

UMPIRE_BENCHMARK_REPEAT=20 \
UMPIRE_BENCHMARK_BASELINE=/absolute/path/to/baseline.json \
  bun x nx run umpire:benchmark
```

Nx builds the plugin outside the measured interval and runs fresh trials on every invocation. The table reports median latency, p95 at 20 or more trials and verified trials per second. It adds percentage changes for comparable baselines. The JSON report in `dist/benchmarks/` includes the samples, version, commit, worktree status and environment. A failed trial stops the run and identifies its fixture.

Suite 2 includes non-branch storage setup in the timed contended claim fixture. Establish a new baseline before comparing it with later builds. Increment `suiteVersion` when fixture setup, measured command, data volume, assertions or timing boundaries change.

## What the fixtures measure

- **Local task intake** creates a task through the packaged CLI and reads it back from a new SQLite tracker in a disposable Git repository.
- **Exact GitHub issue intake** resolves an issue against a fixed GitHub response and checks auto-pick ownership and exact project membership.
- **Contended batch claims** races two batches against a disposable Git remote, verifies one owner and no partial claims, then renews and releases the winning claims.
- **Delivery proof** proves an accepted squash merge and rejects a changed merge tree in disposable Git repositories.

Trial time includes process startup, fixture setup and correctness checks. The suite uses disposable data and makes no live GitHub or model requests. Use the team pilot for observed request-to-review time and team throughput, and the delivery route comparison for paired agent runs. [Team pilot report](../skills/umpire/references/team-pilot.md) · [Delivery route comparison](../docs/development.md#compare-delivery-routes)
