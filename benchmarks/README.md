# Umpire benchmarks

Run fixed intake and delivery fixtures on demand to compare Umpire checkouts and releases.

## Local assistance

Use `bun x nx run umpire:benchmark-model` for six synthetic tasks with deterministic rules. To include a configured loopback model, choose `bun x nx run umpire:benchmark-model:local`. Run the [connection probe](../skills/umpire/references/readiness.md#task-and-verification-assistance) first.

The report lists end-to-end milliseconds and fixture matches by executor. It checks task types, duplicate IDs, theme and reload terms, and failure counts. These checks do not measure writing quality. Unavailable inference fails the requested comparison. A rules-only run marks the comparison skipped.

## Run and compare

Run the target from a clean checkout. Use the same host and trial count for both runs. By default, the benchmark runs 10 trials per fixture. Use at least 20 to compare p95 latency.

Save the first report as your baseline outside the checkout. Use its absolute path for the second run.

```sh
UMPIRE_BENCHMARK_REPEAT=20 bun x nx run umpire:benchmark

UMPIRE_BENCHMARK_REPEAT=20 \
UMPIRE_BENCHMARK_BASELINE=/absolute/path/to/baseline.json \
  bun x nx run umpire:benchmark
```

Nx builds the plugin outside the measured interval and runs fresh trials on every invocation. It reports median and p95 latency, verified trials per second, and percentage changes when a baseline is supplied. The JSON report in `dist/benchmarks/` includes the samples, version, commit, worktree status and environment. A failed trial stops the run and identifies its fixture.

Increase the suite version when the workload of a timed fixture changes.

## What the fixtures measure

- **Local task intake** creates a task through the packaged CLI and reads it back from a new SQLite tracker in a disposable Git repository.
- **Exact GitHub issue intake** resolves an issue against a fixed GitHub response and checks auto-pick ownership and exact project membership.
- **Contended batch claims** races two batches against a disposable Git remote, verifies one owner and no partial claims, then renews and releases the winning claims.
- **Delivery proof** proves an accepted squash merge and rejects a changed merge tree in disposable Git repositories.

Trial time includes process startup, fixture setup and correctness checks. The suite uses disposable data and makes no live GitHub or model requests. Use the team pilot for observed request-to-review time and team throughput, and the delivery route comparison for paired agent runs. [Team pilot report](../skills/umpire/references/team-pilot.md) · [Delivery route comparison](../docs/development.md#compare-delivery-routes)
