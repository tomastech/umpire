# Umpire benchmarks

Start with the [delivery benchmark operations guide](operations.md). Register the decision and the quality gates before changing the implementation. Hosted timings are diagnostic only.

## What runs and when

GitHub benchmarks are manual. An ordinary release verifies the version, packages both archives and records [delivery time](../.github/workflows/hotfix-budget.yml). It runs no benchmarks and leaves the README unchanged.

| Request                          | Action on `main`                                                                                                                            | Result                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Benchmark the current checkout   | Use the [offline checks](#offline-checks) locally                                                                                           | Local report                                                         |
| Run offline benchmarks on GitHub | Dispatch [Umpire benchmarks](../.github/workflows/benchmarks.yml)                                                                           | 20 trials per fixture, decision checks and concurrent delivery pilot |
| Compare agents on GitHub         | Dispatch [Paired Umpire agent benchmarks](../.github/workflows/benchmark-agents.yml)                                                        | Live comparison when dedicated settings are present                  |
| Benchmark and release            | Publish the reviewed release, then dispatch [Measure published release](../.github/workflows/release-benchmarks.yml) with the published tag | Verified reports attached to that release                            |

For **benchmark and release**, publish first. Replace `vX.Y.Z` with that exact tag. A failed measurement leaves the release available.

```sh
gh workflow run release-benchmarks.yml --ref main -f tag=vX.Y.Z
```

After a successful run, verify the `umpire-benchmarks-VERSION.json` release asset and its digest, then refresh the README. Skip both commands for a release-only request.

```sh
gh workflow run benchmark-readme.yml --ref main
```

The benchmark workflow checks the release tag against its target SHA and main history. It verifies the CLI archive digest and matches the packaged build manifest to the report. A configured live comparison uses the same revision and adds `umpire-agents-VERSION.json`. Missing agent settings produce a skip in the job summary. Failed attempts remain part of a completed comparison.

For a failed run, inspect its diagnostics and rerun the original run so the report retains its run ID. The workflow reuses verified reports and never replaces an existing upload. An incomplete or mismatched asset requires operator review. Workflow artifacts request 90 days of retention. Release assets remain available separately.

## README release summary

[Refresh README benchmarks](../.github/workflows/benchmark-readme.yml) requires manual dispatch. It selects up to three recent stable releases with benchmark assets from the latest 100 releases. It requires at least two measured releases, skips tags without reports, verifies each tag on main, checks the GitHub asset digests and matches the CLI archive's build manifest to the report. Each run link must resolve to a successful release workflow that produced the report. Older reports without a run ID require a unique match by revision and time. Invalid evidence stops the update.

The [generator](readme.py) keeps two sources separate. The local table uses the [reviewed trial data](local-verification.json) and the [local comparison protocol](operations.md#local-verification-results). Refreshing release evidence never substitutes hosted timings for those trials. A new experiment needs its own review of the inputs, outcomes and timing boundaries.

For published releases the generator checks the median and p95 against at least 20 samples per test. Hosted timings stay in the diagnostic reports. The README shows verified sources and repeatable outcomes only when all displayed releases agree. The local comparison command withholds deltas when either source is hosted or unknown.

The workflow tests the generator before committing only the marked README section to main. It uses a normal fast-forward push with the repository token, subject to branch rules. The token's push does not trigger a second verification workflow. A repeat with identical results makes no commit. For a conflicting push, run **Refresh README benchmarks** manually from main. To preview locally with a full checkout, current tags and read access through GitHub CLI, run `python3 -B benchmarks/readme.py` and inspect `git diff -- README.md`. This command writes no remote changes.

## Offline checks

From the repository root, run `bun install --frozen-lockfile` and `bun x nx run umpire:benchmark-report`. For a shorter local check, use `bun run build` then `bun --no-env-file benchmarks/report.mjs --quick`. Reports go to `dist/benchmarks/`. Compare latency only across successful timing runs with matching suite versions, environment fields and trial counts from clean checkouts. Exclude quick runs.

The [packaged workflow checks](workflows.mjs) measure time to first local task and preservation of handwritten setup guidance. The original bundle must yield `Publication held`. Appending one newline must yield `Publication blocked`. Three matching verification requests must launch one child. Changed inputs must start fresh work. A more recent failure must prevent reuse of an old pass. The report separates synthetic child delay, join lag and replay latency.

Provider fixtures measure elapsed time, calls and writes for GitHub PR recovery, manual and automatic verification sync, Jira conflicts and interrupted creation. The recovery test expects one PR in total. The [concurrent delivery pilot](../scripts/verify-concurrent-delivery.py) separates latency for successful and rejected attempts and compares batched and individual renewal exchanges. These fixtures use emulators and disposable Git remotes.

## Feature discovery and verification

Compare two trusted, distinct, standard plugin builds on the same host. Build the baseline in its own checkout and keep its `dist/plugin` outside the candidate tree. Build the candidate with `bun run build` and leave it and its tests unchanged for the whole run. Use new private output paths for each comparison.

```sh
python3 benchmarks/features.py --offline --baseline "$BASE_PLUGIN" --candidate dist/plugin --output "$TRIALS/offline.jsonl"
python3 benchmarks/features.py --chatgpt --model "$MODEL" --baseline "$BASE_PLUGIN" --candidate dist/plugin --output "$TRIALS/live.jsonl"
```

The offline run compares the baseline's exact control lookup with the candidate's report lookup. It also replays one synthetic past pass for each mapped scenario, then challenges reuse with a shared edit and a retired tag. Check `repeat`, `affected` and `unsafeDecisions`. Replay decisions alone do not measure seconds saved.

The second command requires local Codex signed in with ChatGPT and Playwright Chromium. It sends public fixture reports and one sample dashboard screenshot per arm to the model. Budget 54 ephemeral read-only sessions at low effort. Both arms enable Umpire. Each sees the same disposable project, including the same feature vocabulary represented as compatible aliases. Three rounds alternate order by case. They cover symptom reports, exact controls, a visual report, the Fieldnotes reader and three fallback cases. Each correct positive selection runs a temporary copy of the native test with a seeded fault and then its clean counterpart. Both arms drive the same candidate application. This measures finding a check and obtaining evidence for a known correction. It excludes implementing a fix, CI waits and human acceptance.

Inspect every retained failure. A nonzero exit can mean an incorrect selection, an unsafe repeat decision or a broken harness. A fallback on a positive case is a missed selection. It earns no timing credit. Compare `planner` and `answer` separately. Selection time includes plugin staging and agent startup. Failure and elapsed times run from the same start through the expected failure and clean replay respectively. Retest time covers only the clean replay. Tokens include cached input. The report gives medians for matched successes, per-case results and fallback timings separately. Compare the same checks, browser and fixture digests before interpreting a change. These small samples cannot establish a tail latency or a general speedup. Run full independent checks on the final revision.

## Skill and reference evals

The [decision catalog](evals) owns each prompt scenario, source heading, answer choices, expected decisions and remediation hints. Keep the approved Q01–Q45 IDs stable. Add at least one case for each new top-level skill or reference. Use concrete alternatives that a reviewer can distinguish from the cited section. Keep model-specific syntax and answers out of the scenario.

Run `python3 -B benchmarks/skill_evals.py check`. Quick, full and release reports run the same offline check. It verifies source coverage and headings, accepts the answer key and rejects each alternative independently. This tests the graders. A live answer is required to evaluate model behavior.

### Run a local sample

Build the plugin and authorize the selected plan first. Each case starts one fresh, read-only Codex session per repetition. `--baseline` adds a matching control without the plugin. The example uses four sessions. Each session has a 180-second limit. Use a new output filename for each experiment.

```sh
bun run build
python3 -B benchmarks/skill_evals.py run --chatgpt --model gpt-6-luna --effort low \
  --case skill-review --case q11 --baseline --runs 1 --output /tmp/umpire-sample.json
```

Use `--all` instead of `--case` only after checking the session count. Repeated runs alternate order. The model sees the problem and allowed values without the answer key, reference text or scoring hints. The report retains validated answer values, timings, usage and session fingerprints. `sourceMentioned` means a successful shell command named the source path. An automatic skill load may leave no command and a path mention alone cannot prove comprehension.

Each decision and one exact-format check carry equal weight. The format guard rejects duplicate, missing, reordered or extra fields. A case passes only at 1.0. In `summary`, inspect the failing key, source heading, miss count and correction hint. A negative delta means the plugin scored lower. Check discovery when the relevant source was never mentioned. Compare the instruction with a near miss when the source was consulted. Add the failing example as a regression case before changing guidance. A single trial is descriptive.

### Reuse the same graders

Any harness can call `skill_evals.prompt(case)` with a case from `skill_evals.catalog()` and submit its final reply to `skill_evals.grade(case, reply)`. For batch grading, supply a JSON object mapping each selected ID to the raw final response string. Use `--case` to select a subset. Keep transcripts, credentials and personal information out of fixtures.

```sh
python3 -B benchmarks/skill_evals.py grade --case q11 --responses /tmp/replies.json --output /tmp/grades.json
python3 -B benchmarks/skill_evals.py export promptfoo --case q11 --responses /tmp/replies.json --output /tmp/replay.json
promptfoo eval -c /tmp/replay.json --no-cache --no-write
```

The Promptfoo export uses the offline echo provider by default. Without `--responses`, it exercises the expected answers. To export real prompts for a configured target, pass `--provider` with that provider's ID. Run that configuration only with authorization for the provider. The target must expose the plugin if the experiment measures plugin use.

Generate Claude Code plugin evals under a **disposable copy** of the built plugin. The export only writes files. Native execution consumes Claude account usage and requires separate authorization. Keep publication off, real servers disabled and scaffold scripts off. For comparable outcomes, match repetitions, route order where possible, timeout and the 1.0 pass threshold. Keep results separate by host and model.

```sh
scratch=$(mktemp -d)
cp -R dist/plugin "$scratch/plugin"
python3 -B benchmarks/skill_evals.py export claude --output "$scratch/plugin/evals"
```

After explicit Claude authorization, a two-arm sample is `claude plugin eval "$scratch/plugin" --case q11 --runs 1 --ablation with-without --threshold 1 --no-publish --no-scaffold`. Case files and Promptfoo assertions are generated outputs. Edit only the shared catalog and grader. Decision scores cover policy selection. Use the paired implementation suites below for actual file changes, test sensitivity and handoff behavior.

## Paired agent comparison

Live inference defaults to off. Obtain the owner's authorization for the selected account and suite before running. Build the standard plugin with `bun run build`. Use Python 3.11 or later and the Codex CLI version pinned in the [agent workflow](../.github/workflows/benchmark-agents.yml). Run the harness tests without inference using `python3 -B -m unittest discover -s tests -p 'test_benchmark*.py'`.

### Local ChatGPT plan

Confirm `codex login status` reports ChatGPT. This explicit local mode uses the signed-in plan for hosted inference. All edits, tests and reports stay local. Keep Codex, Node, Python, Bun and Git on PATH. The replay suite needs Node with `--permission` and `--test-isolation=none`, the locked Zod dependency and the three [archived revisions](replays.py) in the local Git history.

```sh
python3 -B benchmarks/agents.py --chatgpt --model gpt-6-luna --effort low --suite all
```

| Suite             | Maximum sessions | Measurement                                                        |
| ----------------- | ---------------: | ------------------------------------------------------------------ |
| `queue` (default) |                6 | Three SQLite changes with hidden inputs                            |
| `replays`         |                6 | Archived CI recovery, route statistics and palette driver changes  |
| `handoff`         |                4 | Two fresh sessions per route with a concurrent update between them |
| `all`             |               16 | All three suites, reported separately by task                      |

Both routes use fresh threads, workspace-write, a five-minute limit per session and the same user prompt per pair. The runner temporarily stages the checked build under a unique marketplace name in the signed-in Codex plugin cache. It disables the installed copy for both routes. Only the Umpire route enables the staged build and receives the instruction to call `umpire_capabilities` with `projectRoot` and `accessOnly: true` before editing. The access check resolves checkout policy without running prerequisite probes. Use the full call for diagnostics. A missing or mismatched call invalidates the comparison. CI rejects ChatGPT mode.

Read the JSON in `dist/benchmarks/`. Check `sessions` for unique thread fingerprints, matching prompt hashes, usage and the selected bundle digest. Sum input and output tokens once. Cached input is already included. Review requests are observable in the terminal status. Interactive replies are disabled. Keep failures in the success denominator and compare timings only where both routes passed.

The [historical grader](replays.py) runs submitted Node tests against the original and changed implementations, checks hidden examples and records additional fault probes under `evidence`. The final shell command must be the requested check alone and succeed after the last edit. Interpret the additional probes separately from primary acceptance. The [handoff grader](handoff.py) retains the checkout and recorded passes between sessions. It changes one report and its example, checks the reuse decision using Umpire's verification planner outside the timed turns and requires a fresh pass for the affected report. Repeating an unchanged check counts as redundant work.

For both local and API runs, a routed `ready` result requires successful access, an open task card and a matching `track start` receipt for this project before the first observed source edit. A new turn requires a fresh start. An independent task needs its own card and start. Closing a task requires a matching closed card. A printed JSON receipt alone fails the comparison. The fixtures leave acceptance to the operator and keep any required final check last.

### Inspect local sessions

Compare `preflightMs` (login, staging and plugin discovery) separately from `elapsedSeconds` (the Codex process including tools). Neither value isolates inference. Historical replay `verification` counts exact check attempts, nonzero exits and retries separated by observed file changes. Shell edits may be invisible. A combined shell script cannot certify the final check.

The local runners report `references.sources` by packaged document. A read is one successful command whose output contains an exact line of at least 32 characters unique to that document. `matchedBytes` excludes line endings. `repeatedBytes` counts later occurrences of the same matched line in that session. Inspect `additionalSources` for possible extra work beyond the case source or main coding skill. Linked procedures may be required. Matches cannot prove comprehension or measure automatic host loads, clipped lines or transformed output. No matches means no observed reads.

For token estimates, install `tiktoken` in the runner's environment and set `UMPIRE_BENCHMARK_TOKENIZER=o200k_base`. Cache the encoding before a timed run. The first lookup can download encoding data. The runner encodes matched lines locally and reports null without this option. Use host usage for totals. Never add reference estimates to input tokens.

### Dedicated API project and CI

Configure a dedicated API project and budget. Set the Actions secret `UMPIRE_BENCHMARK_API_KEY` and repository variable `UMPIRE_BENCHMARK_MODEL` to a key from that project and a model available to it. For a local API run, supply both through the process environment to `python3 -B benchmarks/agents.py`. Without both settings this mode skips. It never falls back to a personal login. The manually requested job runs six sessions, each limited to five minutes. Pull request checks have no model step.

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

Suite 3 uses Python 3 to prepare the offline fixtures and launches the production Bun helpers for every claim, proof and named issue operation. It includes process startup, the disposable storage marker, a simulated delayed readback and the named issue screening step. The GitHub CLI fixture supplies fixed responses locally. The local task still uses the packaged Bun CLI. Python is a benchmark harness requirement.

Establish a fresh baseline for suite 3. Suite 2 used Python helpers, including in-process proof and issue checks. Its timing reports remain readable, but the runner withholds cross-suite deltas. Increment `suiteVersion` when fixture setup, measured command, data volume, assertions or timing boundaries change.

## Compare runtime and quality budgets

For PR and release decisions, prepare two trusted checkouts with the same frozen dependencies, templates and offline test files. Run `python3 -B benchmarks/delivery.py /path/to/before /path/to/after --trials 3 --output /tmp/delivery.json` outside Actions. Keep the output outside both trees. The driver runs three alternating rounds, measures Node startup through test completion and checks the exact test list on every attempt. It rejects skipped, repeated or missing results and changes to either checkout. These timings cover simulated provider calls. Measure the live handoffs separately using the [operations guide](operations.md).

Run the diagnostic on a quiet POSIX host with trusted local Git revisions and Git Trace2. Use `WORKTREE` for a local Bun candidate. Each side runs the same current [claim and merge-proof fixtures](runtime.py) against its own helper files and publication policy. The report records the selected runtime, individual file hashes in `sources` and the digest of the helper inventory in `files.helperManifest`. A failed or skipped test stops the run. Inspect `complete` before using a report. A failed attempt retains the earlier trials, the side, stage, round, trial and elapsed time. Round zero identifies a trace probe. Keep diagnostics separate from release reports.

Historical commits with only Python entry points run those helpers through the same CLI scenarios. A partial Bun migration fails the comparison. Older revisions must support non-branch storage, batch receipts and saved proof packets. Rerun both sides with this harness before applying budgets to historical results. A mixed-runtime comparison measures end-to-end migration cost, including interpreter startup, and cannot isolate a single code change. Named issue intake is measured only by the checkout suite.

```sh
python3 -B benchmarks/runtime.py HEAD WORKTREE --rounds 3 --trials 10 --output /tmp/runtime.json
python3 -B benchmarks/budgets.py --runtime /tmp/runtime.json
python3 -B benchmarks/budgets.py --pair /tmp/old-agents.json /tmp/new-agents.json \
  --pair /tmp/old-skills.json /tmp/new-skills.json
```

Each round reverses the previous order. Each trial starts a fresh Python process. Inspect startup through test discovery, fixture setup and cleanup, test bodies and shutdown separately. One extra untimed run per side records Git command counts and summed process times. These durations can overlap and exclude process launch. Do not subtract them from wall time. Trace files stay in a disposable directory.

Use one `--pair` per independent pair of local ChatGPT reports. Match prompts, seeds, check definitions, model and effort. Keep both versions fixed for repeated measurements of a task. A lost verified task, assertion, detected fault, handoff recovery or prior reuse fails the comparison. Every routed skill repetition must pass. Inspect new fault probes separately when no earlier result exists. Keep failed attempts in the success denominator and out of successful timing comparisons.

The default budget requires three or more matched rounds. A majority of rounds and the pooled medians must agree on a change of at least 10% in the same direction. Runtime changes must also reach 10 ms. Check total time and test-body time separately. For each routed coding task, check elapsed time, total tokens and uncached input plus output separately. The command exits nonzero for invalid evidence, quality loss or sustained regression. Runtime comparisons require local source labels and both Git traces. Rerun older unlabelled reports locally. Treat `insufficient` and `inconclusive` results as undecided. These local diagnostics do not replace release checks.

## What the fixtures measure

- **Local task intake** creates a task through the packaged CLI and reads it back from a new SQLite tracker in a disposable Git repository.
- **Exact GitHub issue intake** resolves an issue against a fixed GitHub response and checks auto-pick ownership and exact project membership.
- **Contended batch claims** races two batches against a disposable Git remote, verifies one owner and no partial claims, then renews and releases the winning claims.
- **Delivery proof** proves an accepted squash merge and rejects a changed merge tree in disposable Git repositories.

Trial time includes process startup, fixture setup and correctness checks. The suite uses disposable data and makes no live GitHub or model requests. Use the team pilot for observed request-to-review time and team throughput, and the delivery route comparison for paired agent runs. [Team pilot report](../skills/umpire/references/team-pilot.md) · [Delivery route comparison](../docs/development.md#compare-delivery-routes)
