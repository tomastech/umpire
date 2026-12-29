# Delivery benchmark operations

## Decision before running

Optimize elapsed time to a correct, reviewable change and to a verified publication. Keep failed attempts, recovery work and compute cost visible. A faster wrong decision is a regression. GitHub-hosted run times are diagnostic only. Runner load, queue policy and operator decisions vary between runs. Do not rank releases, tune a budget or claim savings from those times.

Write down the two revisions, fixture version, expected outcomes, host, toolchain, competing work, trial count, order, thresholds and stop rules before the first trial. Keep that record outside the measured checkouts. Freeze the same tests and inputs for both sides. Treat changes to setup, fixtures, assertions, hardware or timing boundaries as a new series. Retain the old evidence. Record failures and deviations alongside successful trials.

| Decision                             | Measure                                                                                                    | Required outcomes                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Can independent changes land sooner? | First ready to last verified merge, wasted checks and peak concurrent jobs                                 | Same ordered trees, correct conflict and stale-input detection, no unapproved writes |
| Is local verification faster?        | Suite and browser wall time separately, queue time separately on hosts                                     | Same tests and browsers pass, unchanged failure detection and no new skips           |
| Can a release progress sooner?       | Authorized start to verified GitHub and npm outcomes, split review, runner queue, active steps and retries | Exact source, tag, digest and provenance, separate approvals, no duplicate dispatch  |
| Are ownership changes cheaper?       | Acquisition, blocked wait, hold time and Git calls separately                                              | One owner, atomic rejection on contention, no expired takeover or lost changes       |

## Protocol

1. Use trusted local revisions on one quiet machine. Install from the same frozen lockfile. Record OS, Git, Bun, Node, Python, CPU count and worker limits. Build both sides before timed fixtures. Disable remote cache and background Nx work. Start cold and warm series separately. Use isolated repositories, temporary homes and fake providers. Never dispatch, publish or spend model credits during a local trial.
2. First run unchanged acceptance cases at baseline. Cover a clean integration, an overlapping conflict, a changed parent, stale success, a failed check, a refused write, recovery from lost responses and a competing claim. Run new negative probes separately if the baseline lacks them. Check coverage and exact expected decisions before comparing time.
3. Alternate matched local rounds A/B, B/A, A/B. Run one side at a time. Keep the primary clock on the whole operation, including setup it requires. Use monotonic elapsed time. Record raw durations, pass counts, skips and command identity. Keep queue, review, execution, retry and optional installation costs distinct. Never add parallel durations to estimate wall time.
4. Any lost assertion, missed seeded fault, skipped required check, unverified revision, missing trace, unsafe reuse or extra external write blocks promotion. Retain failed trials in the denominator. Report time to failure separately. Reject mismatched or interrupted pairs. Investigate noise with a same-revision control and repeat the whole affected pair. Never drop a slow sample on its own.
5. For local diagnostics require at least three matched rounds. Flag a change only when a majority agree by at least 10% and 10 ms in the same direction and the pooled medians agree. Inspect both total and test time, outliers, runner consumption and recovery. Otherwise report inconclusive. Report p95 only at 20 matching samples per fixture per side. For a release claim preregister three alternating pairs of 50 trials per fixture per side and independently review results. One full-suite pass is descriptive only.
6. Compare like outcomes. Local synthetic timings cannot establish hosted time saved or human productivity. Validate live effects separately on comparable authorized deliveries. Retain the original provider checks. Never skip approval or publish automatically on the strength of a timing report.

Use [the runtime and quality budgets](README.md#compare-runtime-and-quality-budgets) for matched Git proofs and claims. Use [the offline checks](README.md#offline-checks) for fixture correctness. Keep real release data and logs outside the source tree. Record the decision, supporting evidence, uncertainty and next test after each experiment.

## Local verification results

The [three pairs of measurements](local-verification.json) describe a development experiment on 29 December 2026. Each percentage in the project README is the decrease in median wall time divided by the baseline median. Use the full precision seconds in the data file. This experiment measured local checks only. It cannot establish a speed change between published releases.

We used one 10-core Apple silicon Mac running macOS 27.2.1, Bun 1.4.4, Node 26.15.1, Git 2.54.0 and Python 3.15.3. We built separate checkouts from `3abf2029` with the same frozen lockfile. We timed one command at a time through exit, with the Nx daemon and remote cache off. A is the baseline and B is the proposed change. We ran A then B, reversed the order and repeated the original order. We planned the two repeats after seeing the first pair. The data file identifies the source manifests for each experimental variant.

- **Runtime.** We compared `bun test --timeout=30000 ./runtime/tests/` with the same command using `--parallel=3`. The first experiment registered 14 tests twice. We excluded that pair (360.216 s and 200.481 s), moved the shared fixture out of the test module on both sides and restarted with A2 and B2. Each run matched all case names and the same six opt-in skips. The six cases passed separately.
- **Browser.** We compared `bun x --no-install playwright test --workers=2` with three workers on A and B. All 74 Chromium and six WebKit cases passed without retries or skips. The hosted job keeps two workers. Four tests reached their time limits in three-worker CI run 52537645768. The local comparison does not establish a safe concurrency increase on hosted runners.
- **Module boundaries.** We primed the local cache, then ran `bun run boundaries` after the same harmless documentation edits on A2 and B2. An invalid import missed the cache and failed. Restoring the file recovered the pass. The warm result does not apply to a cold build.

Total time for contended claims, squash proof and simulated PR and release decisions was inconclusive. The first concurrency pilot and a separate quick provider check failed, then passed in isolation. Their causes remain unconfirmed. We also discarded a Markdown cache that increased cold time. None of those attempts contributed to the three verification comparisons.
