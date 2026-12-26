# Verifying Umpire itself

## Prerequisites

Use these optional checks from the Umpire source checkout. Install the project dependencies with `bun install --frozen-lockfile`. Explicit Umpire setup runs the contributor setup command for this repository. To do the same from a terminal, run these commands from the repository root.

```sh
bun run setup:formal
bun run verify:lean
bun run verify:tla
```

Setup installs missing Java and Elan with Homebrew and reuses working installations. If Homebrew is unavailable, install Java 21 and Elan through your platform's package manager. Setup installs the Lean version in [formal/lean-toolchain](../formal/lean-toolchain).

Setup downloads and verifies TLC v1.7.4 into the user cache shared by Umpire checkouts. The cache is `~/Library/Caches/umpire/formal/` on macOS and `~/.cache/umpire/formal/` elsewhere. An absolute `XDG_CACHE_HOME` overrides the cache base. To use another v1.7.4 JAR, supply its absolute path to the TLC command.

```sh
TLA2TOOLS=/absolute/path/to/tla2tools.jar bun run verify:tla
```

## Review a task's formal verification

[The project declarations](../.umpire/formal.json) map the checks to their exact proof sources and configurations, including the [broken Lean rule](../formal/Mutant.lean). The Lean runner checks the control against a deterministic mutation before attempting to compile it. Keep these declarations current when changing the toolchains or checks.

Use the [formal evidence handoff](../skills/umpire/references/executable-verification.md#selecting-a-formal-check) with the original local issue ID. For GitHub Actions, read the Verify summary's **GitHub Actions revision** and the individual Lean and TLC outcomes. Distinguish a release-only scope, failed prerequisites and cancellation. The **Submitted PR head** can be different. Review the proof links before publishing.

## Can a recipe pass with a missing or wrong observation?

The Lean theorem `accepts_iff` specifies the verdict for every finite list of trials. A pass requires at least one trial and equality of expected and actual values for each entry. Driver errors have no actual value.

The correspondence is with `observationsPass` in the TypeScript runner after validation and normalization. It assumes the project driver faithfully reports the product behavior. Environment matching is a separate runtime condition on each trial when a criterion specifies a target. Journal integrity, source identity and driver correctness have separate checks and tests.

Run `bun run verify:lean` in the source directory. It checks the theorem and compares 40 short sequences with the production TypeScript function. It also checks that the theorem fails if "either" replaces "all".

Rerun it when observation or verdict semantics change. The test suite runs the profile setup command through the public recipe runner. It tests both a working version and a version with a known failure.

## Can losing a response cause a duplicate dispatch?

The model covers a single project-update receipt owned by run A. It includes preflight, dispatch, a delayed external effect, response loss or crash, readback, lease expiry and takeover by B. B has its own journal and can issue a request against the same prior remote value.

See `Runtime.execute`, `Runtime.readback` and `RunStore.operation` in the source. A's durable transition to running and the decision to send are abstracted into one step. The model checks safety, with no timing bound or promise of eventual completion. It represents one logical target and one takeover.

Run `bun run verify:operations` for exhaustive traversal using the included Node checker. It checks at-most-once dispatch per receipt and requires an observed effect before success. A second exploration deliberately permits redispatch after a lost response and must expose a duplicate.

The checker requires two traces. One shows a delayed remote effect after takeover. The other shows two independent receipts that issue requests for the same target. Those observations bound the per-receipt guarantee.

The guarded actions in [the operation model](../formal/operation-model.mjs) generate the checked-in TLA+ module and drive the portable exploration. After you change them, run `node formal/check-operations.mjs --generate`. Normal tests reject an out-of-date module.

For an independent model check, run `bun run verify:tla`. The normal configuration must succeed and the replay configuration must produce the specific invariant violation. TLC runs in a temporary working directory.

## Verify Umpire's delivery helpers

From the Umpire source checkout, run `bun run test` after you change the claim, snapshot or browser helpers. The suite exercises Python regressions against disposable remotes and the Node browser-helper fixtures. Run `bun scripts/check-references.mjs` after you change workflow links. Live GitHub permissions, the selected project's product behavior and HITL acceptance each need their own evidence.
