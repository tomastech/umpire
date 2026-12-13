# Learn project fast paths

`$umpire improve` is an explicit request to look for reusable shortcuts in this conversation. Use the current project's checkout or worktree. This workflow works without a GitHub project, a delivery run or an existing profile.

1. Inspect the user actions, commands, tool results and corrections already visible in this session for this project. Identify a shorter repeatable procedure that produced the intended observation, its prerequisites, and when to use the full check. If there is no demonstrated improvement, report that and stop. If the relevant session context is unavailable, ask for the missing steps. Never mine unrelated chats, logs or browser history.
2. Read existing entries under `.umpire/fast-paths/` and match by component and trigger. Skip duplicates. Extract the minimum shareable procedure. Use project-relative paths, fixture aliases and environment configuration names. Remove captured data, credentials, session IDs, absolute workstation paths and private URLs. For a website, save one root-relative route. Resolve its origin from the environment the user selected at use time. A successful local check provides evidence only for that local run.
3. For each new candidate, send one JSON object on stdin to `bun <plugin-root>/runtime/cli.js improve --root <absolute-project-root>`. The default previews the canonical entry and destination without writing. When session evidence identifies a file, directory or environment that needs the broader check, offer it under `fallbackOn`. Show the candidate, observed result, conditions and fallback for approval. Let the user choose which entries to save, edit or discard. If an entry needs an edit, preview the revised content. With no selection, leave the project alone.
4. For each selected candidate, pass the same JSON to the same command with `--apply`. It creates `.umpire/fast-paths/<id>.json`. A repeated save of identical content is harmless. A conflicting ID preserves the existing file. To change an existing entry, show the proposed diff. Wait for the user's selection. Apply only the selected edit to the current contents. Leave changes unstaged for the developer to inspect and commit. Do not create a branch, stage, commit or push as part of improve.

For example, after you examine the total on a seeded receipt, propose an entry like this:

```json
{
	"id": "cart-receipt",
	"component": "apps/shop",
	"trigger": "Verify the receipt page for a seeded test order",
	"route": "/orders/receipt",
	"steps": [
		"Use the project's receipt fixture in the selected environment.",
		"Open the route and compare the visible order total with the fixture."
	],
	"expected": "The receipt shows the seeded order total.",
	"fallbackOn": {
		"paths": ["apps/shop/pricing", "services/orders"],
		"environments": ["production"]
	},
	"reviewOnFallback": "Which order consumers could report an incorrect total?",
	"fallback": "Run the full checkout flow if order creation, authentication or pricing changed."
}
```

For CLI, API, mobile or manual checks, omit the route when it is unnecessary. Include the real command or user action and its observable result. For reuse, inspect the entry and its prerequisites, then run `bun <plugin-root>/runtime/cli.js fast-path --root <absolute-project-root> --id <id>`.

For a web route add `--origin <selected-http-or-https-origin>`. Local, pilot and production can supply different origins for the same path. A missing origin requires an environment selection. The resolver prints the instructions and resolved URL. Execute only steps appropriate to the selected environment and the user's authority, and collect fresh evidence. Stale entries fall back to the project's full check.

Save `reviewOnFallback` when a broader check needs an independent reviewer. Record the question that reviewer must answer.

With path conditions, pass `--base <comparison-base-commit-sha>` from the selected change. Paths are literal repository-relative files or directories. The resolver checks committed changes from the merge base, staged and unstaged edits and untracked files. With environment conditions, pass `--environment <project-alias>` from the same project configuration that supplies the selected origin.

If the target cannot be identified, use the fallback. If any rule matches, use the full check. A `fallback` decision includes its reason and next procedure. A `focused` decision still requires checking the prose prerequisites and collecting the observation. Changing origin always requires evidence for the selected environment.

## Resolve a known product control

Save one entry for one observed feature and control. Include its user-facing names, project-relative source, fixture file and native test, the test tag, the root-relative route and the expected browser state. Inspect the project profile and the actual test to confirm the fixture and environment. Keep the origin supplied by the current run.

For example, the dashboard's **Next week** control starts in the Print Studio workload calendar. Normal discovery locates the control markup, the week-navigation listener, the preview fixture and the tagged Playwright check. A verified feature entry can specify all four once. On a later run select the checkout and its fixture's origin, normalize the control name, open the resolved route and run the named native scenario to collect new evidence. The URL alone does not verify the change.

If multiple controls match, narrow the query to the feature or use normal discovery. If the source, test, tag or fixture moved, run the full discovery procedure. Refresh the reviewed entry through the improvement workflow after the replacement path is demonstrated. A linked worktree reads only the entries present at its own revision. A project without a matching entry uses its own normal discovery.

For this example run `fast-path --root ABS --control "Next week" --feature "Workload calendar" --environment chromium --origin ORIGIN`. Supply the origin of the current checkout's preview. Exact control names and reviewed aliases ignore case and repeated spaces. The result identifies the fixture, sources, test, and tag. Run that scenario at the current revision and use its fresh result for acceptance.
