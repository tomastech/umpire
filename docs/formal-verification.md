# Verifying Umpire itself

## Prerequisites

For ordinary local work, select formal checks by the property affected. During explicit setup of the Umpire source checkout, follow the [contributor setup procedure](../.umpire/project.md#contributor-setup). Confirm installation authority before installing dependencies or missing tools. To prepare and run both checks manually, start at the repository root with `bun install --frozen-lockfile`, then run the following commands.

```sh
bun run setup:formal
bun run verify:lean
bun run verify:tla
```

Setup reuses Java and Elan when `java -version` and `elan --version` succeed. It installs missing tools with Homebrew. If Homebrew is unavailable, install Java 21 and Elan through your platform's package manager. Setup installs the Lean version in [formal/lean-toolchain](../formal/lean-toolchain).

Setup downloads and verifies TLC v1.7.4 into the user cache shared by Umpire checkouts. The cache is `~/Library/Caches/umpire/formal/` on macOS and `~/.cache/umpire/formal/` elsewhere. An absolute `XDG_CACHE_HOME` overrides the cache base. Before using another v1.7.4 JAR, compare its SHA-256 digest with `tlcDigest` in [runtime/tlc.ts](../runtime/tlc.ts). If the digest matches, supply the absolute path to the TLC command.

```sh
TLA2TOOLS=/absolute/path/to/tla2tools.jar bun run verify:tla
```

## Review a task's formal verification

[The project declarations](../.umpire/formal.json) map the checks to their exact proof sources and configurations, including the [broken Lean rule](../formal/Mutant.lean). The Lean runner checks the control against a deterministic mutation before attempting to compile it. Keep these declarations current when changing the toolchains or checks.

Use the [formal evidence handoff](../skills/umpire/references/executable-verification.md#selecting-a-formal-check) with the original local issue ID. For GitHub Actions, read the Verify summary's **GitHub Actions revision** and the individual Lean and TLC outcomes. Distinguish a release-only scope, failed prerequisites and cancellation. The **Submitted PR head** can be different. Review the proof links before publishing.

## Can a recipe pass with a missing or wrong observation?

The Lean theorem `accepts_iff` specifies the verdict for every finite list of trials. A pass requires at least one trial and equality of expected and actual values for each entry. Driver errors have no actual value.

The correspondence is with `observationsPass` in the TypeScript runner after validation and normalization. It assumes the project driver faithfully reports the product behavior. Environment matching is a separate runtime condition on each trial when a criterion specifies a target. Journal integrity, source identity and driver correctness have separate checks and tests.

Run `bun run verify:lean` from the repository root. It checks the theorem and compares the TypeScript result for every sequence of zero through three observations over pass, mismatch and driver error. All 40 unique vectors must agree. The negative control replaces the conjunction between the first match and the remaining matches with disjunction. The proof must fail with unsolved goals.

Rerun `bun run verify:lean` after any change to observed-value normalization or pass semantics. Record the proof, vectors and negative control. The test suite runs the profile setup command through the public recipe runner. It tests both a working version and a version with a known failure.

## Can losing a response cause a duplicate dispatch?

The model covers a single project-update receipt owned by run A. It includes preflight, dispatch, a delayed external effect, response loss or crash, readback, lease expiry and takeover by B. B has its own journal and can issue a request against the same prior remote value.

See `Runtime.execute`, `Runtime.readback` and `RunStore.operation` in the source. A's durable transition to running and the decision to send are abstracted into one step. The model checks safety, with no timing bound or promise of eventual completion. It represents one logical target and one takeover.

Run `bun run verify:operations` for exhaustive traversal using the included Node checker. It checks at-most-once dispatch per receipt and requires an observed effect before success. The second exploration permits redispatch after response loss. Require a trace that dispatches the same receipt twice.

The checker requires two traces. One shows a delayed remote effect after takeover. The other shows two independent receipts that issue requests for the same target. Those observations bound the per-receipt guarantee.

The guarded actions in [the operation model](../formal/operation-model.mjs) generate the checked-in TLA+ module and drive the portable exploration. After you change them, run `node formal/check-operations.mjs --generate`. Normal tests reject an out-of-date module.

For an independent model check, run `bun run verify:tla`. With `OperationRecovery.cfg`, require exit zero and `No error has been found`. With `OperationReplay.cfg`, require a nonzero exit, `Invariant AtMostOnce is violated` and `Redispatch`. TLC runs in a temporary working directory.

## Verify Umpire's delivery helpers

From the Umpire source checkout, run `bun run test` after you change the claim, snapshot or browser helpers. The suite exercises Python regressions against disposable remotes and the Node browser-helper fixtures. Run `bun scripts/check-references.mjs` after you change workflow links. Live GitHub permissions, the selected project's product behavior and HITL acceptance each need their own evidence.
