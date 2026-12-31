# Check readiness

## Standalone MCP hosts and hosted ChatGPT

A coding host can load the skills independently of the local `umpire-mcp` server. For access limited to readiness, an MCP client or an owner-managed Secure MCP Tunnel can launch `umpire-scoped-mcp` over stdio. Choose the scope on the machine that holds the repository. Tool callers receive report fields and citation IDs. They cannot supply local paths, enumerate other projects, or invoke GitHub mutations through this entry point.

```sh
umpire-scoped-mcp --checkout /absolute/repository --journal /absolute/private/umpire
umpire-scoped-mcp --report /absolute/selected.umpire-run
```

Use the first command for a standalone check, with `umpire_checkout_readiness` followed by `umpire_checkout_report`. The second shares exactly one existing report through `umpire_shared_readiness`, including while its owner is running. Configure the chosen command on your authorized tunnel host and connect that tunnel in the intended ChatGPT workspace. The packaged commands were exercised with an MCP client over stdio. Workspace pairing, access and egress are separate owner actions.

## Task and verification assistance

The direct Bun installation runs one-shot assistance and `model probe` without Node. The durable specialist workflow uses Node.js 24 or later for saved runs and replay.

For explicitly selected local inference, set the two model variables in [Coding-host workflow](#coding-host-workflow) in the Umpire process. The default rules executor needs no model configuration. Keep credentials outside the checkout. Restart the process after configuration changes. The setup preview, `model status` and doctor check configuration without contacting the model. Use `model probe` for one synthetic structured inference. Unsupported settings, malformed output and unavailable models stop local requests. No cloud provider or fallback is selected.

Call `umpire_assist` with `executor` set to `rules` or `local` and one `request` object. Alternatively pass just the request JSON on standard input to the installed CLI with `assist --executor rules` or `assist --executor local`.

- For classification, supply `{"operation":"classify","text":"Save crashes on reload"}`.
- For duplicate suggestions, supply `{"operation":"duplicates","text":"Save crashes","candidates":[{"id":"T1","title":"Save crashes on reload"}]}`. Supply 1–20 reviewed candidates. Inspect each suggested record by ID and compare its symptom, scope and outcome before accepting a match.
- For a proposed title and criterion, supply `{"operation":"refine","text":"Persist the selected theme after a reload."}`.
- For failure summaries, supply `operation` set to `failure`, the full commit SHA in `head`, `status` set to `fail`, the check label in `check` and the failed action and expected and observed results in `observed`. Use 1–2,000 characters after trimming whitespace. Exclude logs and private data.

Include only the reviewed fields required by the chosen operation. Exclude logs, credentials and private text. Treat all output as an untrusted draft. Check the original observation and current scope before applying any recommendation. The tool cannot edit tasks, approve work or change verification outcomes.

## Coding-host workflow

Select the checkout or the frozen delivery the user named. Use `umpire_readiness_run` with a fresh request UUID, an explicit target and the selected executor. Keep that request ID on retry. A checkout reports the checked-out revision and whether the tree is clean. A frozen run also reports its gate, current blockers, operation readback requirements and evidence sources.

Use `rules` by default. Select `host` when the user or project requires specialist citation selection and the host supports delegation. Dispatch the scout and evidence checker independently using the existing bounded read-only role profiles. Give each specialist only its role's facts, exact request identity and snapshot fingerprint. Ask for one to six citation IDs. Return the results on the same tool and target with `returned.role`, `returned.fingerprint` and `returned.citations`. Correct a rejected result once within the same evidence scope.

If delegation is unavailable, select `rules` at start for serial, offline checks. Report outstanding specialist review separately. New attempts after a terminal cancellation or changed revision require a new request ID.

The owner tool returns a private `.umpire-run` path. Show it to the user on request. Open the original file with `umpire_readiness_view` to follow progress or replay a historical report. Opening the view never claims the journal. Closing the owner leaves the saved report available. Use the existing operation ID and the operation readback tool for an uncertain write.

Use `workflow-agent` only when the operator selects the configured private oMLX workflow. Set `UMPIRE_READINESS_MODEL_ORIGIN` to its exact HTTP loopback origin and `UMPIRE_READINESS_MODEL` to `Qwen3.8-27B` or `Qwen3.8-27B-4bit` in the Umpire process configuration.

If the owner selected an authenticated instance, supply its key through `UMPIRE_READINESS_MODEL_KEY` there. Each specialist uses the packaged WorkflowAgent on Node 24 within its assigned scope. It uses a private SQLite Local World, an in-process queue handler and an opaque provider binding. Reads and recovery stay local. Local World is the workflow library's development backend.

Checkout checks report the commit and the current branch or detached HEAD. They report locally recorded upstream divergence and paths with staged, unstaged, untracked or unmerged changes. An uncommitted checkout always blocks readiness. The check excludes nested submodule contents and never reads untracked document contents.
