# Verifying Umpire itself

## Prerequisites

For ordinary local work, select formal checks by the property affected. During explicit setup of the Umpire source checkout, follow the [contributor setup procedure](../.umpire/project.md#contributor-setup). Confirm installation authority before installing dependencies or missing tools. To prepare and run both checks manually, start at the repository root with `bun install --frozen-lockfile`, then run the following commands.

```sh
bun run setup:formal
bun run verify:lean
bun run verify:tla
```

Setup reuses Java and Elan when `java -version` and `elan --version` succeed. It installs missing tools with Homebrew. If Homebrew is unavailable, install Java 21 and Elan through your platform's package manager. Setup installs the Lean version in [formal/lean-toolchain](../formal/lean-toolchain).

Setup downloads and verifies the TLA+ tools 1.7.4 JAR into the user cache shared by Umpire checkouts. The cache is `~/Library/Caches/umpire/formal/` on macOS and `~/.cache/umpire/formal/` elsewhere. An absolute `XDG_CACHE_HOME` overrides the cache base. The TLC runner verifies the bytes before launching Java. Its engine banner has a separate version. For offline use, compare the JAR's SHA-256 digest with `tlcDigest` in [runtime/tlc.ts](../runtime/tlc.ts). If the digest matches, supply the absolute path to the TLC command.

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

## Which other invariants does Lean check?

`bun run verify:lean` checks the following models with warnings treated as errors. Each theorem quantifies over its modeled inputs. The runtime and helper tests check how the implementations correspond to the models. The proofs assume validated input and the stated storage and provider behavior. They do not verify the compilers, filesystems, browser or providers.

| Model                                   | Guarantee and boundary                                                                                                                                                                                                                                                             | Regression examples                                                                                                                                                                            |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Recovery](../formal/Recovery.lean)     | A single receipt commits a renewal at most once under atomic file replacement and generation checks. A gap requires an appended pass strictly later than its marker. Completed runs stay complete.                                                                                 | [Interruption, restart, clock skew and capacity](../runtime/tests/renewal-recovery.test.ts)                                                                                                    |
| [Tracking](../formal/Tracking.lean)     | Given an acyclic retained graph, traversing child and blocker prerequisites prevents new finish cycles. Other theorems cover repeated edits, merged state, review stage, labels and line endings.                                                                                  | [SQLite plans and workload display](../runtime/tests/tracking-invariants.test.ts)                                                                                                              |
| [Planning](../formal/Planning.lean)     | For a single available check with matching known inputs, compatible revision and coverage, reuse agrees with completion. A tied cancellation revokes the pass. The model also covers duplicate time, root and interpreter discovery, blocker display and specialist message sizes. | [Check histories](../runtime/tests/check-decisions.test.ts) and [large runs](../runtime/tests/inspector.test.ts)                                                                               |
| [Acceptance](../formal/Acceptance.lean) | Bounded publication preserves readable files. Resolved path overlap broadens a recheck. On the same browser observation, exact visible text and unexpired decisions are required.                                                                                                  | [Receipt round trip](../runtime/tests/verification.test.ts), [live review](../runtime/tests/web-guide-session.test.ts) and [browser regression](../runtime/tests/web-guide-regression.test.ts) |
| [Delivery](../formal/Delivery.lean)     | Repeated samples confirm the compared facts. Simultaneous success additionally needs overlapping observation windows and no intervening change back to the same value. Other theorems cover index flags, distinct commit IDs, scope length and exact release attachment sets.      | [Queue changes](../tests/test_merge_queue.py), [claims](../tests/test_claim.py) and [draft attachments](../tests/project-release.test.mjs)                                                     |

For renewal, the journal reserves two evidence rows per required criterion before dispatch. One records a possible lease gap and one permits revalidation. The 2 MiB file limit still applies. The byte proof budgets 1 KiB for the readback envelope, 1 KiB per resource and 4 KiB each for the marker and fresh observation. Larger observations and unrelated later writes can exhaust the remaining space. Keep existing receipts when a run reaches capacity.

## Can losing a response cause a duplicate dispatch?

The model covers a single project-update receipt owned by run A. It includes preflight, dispatch, a delayed external effect, response loss or crash, readback, lease expiry and takeover by B. B has its own journal and can issue a request against the same prior remote value.

See `Runtime.execute`, `Runtime.readback` and `RunStore.operation` in the source. The model separates the durable transition to running from the decision to send. Expiry closes the dispatch window. The runtime checks the earliest observed lease deadline with a 30-second margin again after the journal write. This assumes a reliable clock and no early replacement of a live lease. It cannot fence a request already sent. The model checks safety for one logical target and one takeover, with no promise of eventual completion.

Run `bun run verify:operations` for exhaustive traversal using the included Node checker. It checks at-most-once dispatch per receipt and requires an observed effect before success. The second exploration permits redispatch after response loss. Require a trace that dispatches the same receipt twice.

The checker also removes the final authorization guard and requires a stale dispatch trace. In the normal model it checks refusal after expiry, a delayed remote effect after takeover, and two independent receipts issuing requests for the same target. A fourth trace shows a crash before sending followed by a successor's change. Successful readback establishes the observed field value. It cannot establish who changed it.

The guarded actions in [the operation model](../formal/operation-model.mjs) generate the checked-in TLA+ module and drive the portable exploration. After you change them, run `node formal/check-operations.mjs --generate`. Normal tests reject an out-of-date module.

For an independent model check, run `bun run verify:tla`. With `OperationRecovery.cfg`, require exit zero and `No error has been found`. With `OperationReplay.cfg`, require a nonzero exit, `Invariant AtMostOnce is violated` and `Redispatch`. TLC runs in a temporary working directory.

## Verify Umpire's delivery helpers

From the Umpire source checkout, run `bun run test` after you change the claim, snapshot or browser helpers. The suite exercises Python regressions against disposable remotes and the Node browser-helper fixtures. Run `bun scripts/check-references.mjs` after you change workflow links. Live GitHub permissions, the selected project's product behavior and HITL acceptance each need their own evidence.
