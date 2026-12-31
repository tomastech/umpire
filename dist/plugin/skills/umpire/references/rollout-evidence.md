# Observe a rollout

Use the project's existing deployment and health reporters to answer whether the accepted change is healthy at a specific destination. The release owner sets the destination, artifact, trusted publishers and health policy before viewing results. Umpire reads the resulting records. The project's release system retains control over deployment, promotion and rollback.

## Run the observer

Run `rollout --plan /absolute/path/to/plan.json` with the Umpire CLI. From an Umpire source checkout, run `bun --no-env-file scripts/rollout_evidence.mjs --plan /absolute/path/to/plan.json`. The command prints one JSON observation. Read its `state` field. Exit code zero means an observation was returned, including when it is pending.

Use a project-owned plan such as this one. The example values represent a fictional service. Point `runFile` to the existing Umpire run journal with its reconciled `run.mainDelivery` record. Keep the resolved local path in private configuration. Use a placeholder in shared examples.

```json
{
	"schemaVersion": 1,
	"repository": "acme/store",
	"runFile": "/absolute/path/to/umpire/state/run-uuid.json",
	"deploymentId": 4810,
	"task": "deploy",
	"environment": "production-eu",
	"artifact": "ghcr.io/acme/store",
	"build": { "appId": 987, "name": "store image provenance" },
	"health": {
		"appId": 654,
		"name": "production-eu store canary",
		"signal": "checkout-errors",
		"minSamples": 100,
		"minWindowSeconds": 300,
		"maxAgeSeconds": 900,
		"maxErrorBasisPoints": 50
	}
}
```

The first provider reads support GitHub.com merged pull requests, deployments, deployment statuses and GitHub App check runs. The observer uses `GH_TOKEN`, then `GITHUB_TOKEN`, then the signed-in GitHub CLI account for github.com. For private data the active account needs read access to pull requests, checks and deployments. Public repositories can also be read anonymously.

Umpire ties the accepted feature head to the merged PR on the recorded integration branch. Legacy runs default to main. For a merge queue the observer checks the primary PR and the terminal PR in the reconciled group. The deployment and build must use the terminal group commit. The receipt retains both the primary merge and the group.

Configure distinct build and health check identities using each publisher’s GitHub App ID and check name. Both may use the same trusted GitHub App with different names. The observer discovers the latest uniquely matching checks at the commit. Verify that only the release owner’s approved publishers can use the configured ID and name pairs, especially when both use GitHub Actions. Report unverified write controls to the release owner. Use a dedicated service and destination for the health check and the GitHub environment. The release task defaults to `deploy`. Other tasks in the same environment, such as database migration, cannot stand in for the release.

## Supply actual build and health observations

The build publisher's completed successful check must run on the integrated commit. Its `output.summary` is a JSON object containing the exact content digest of the shipped artifact. Here and below use raw JSON in the check summary.

```json
{
	"schemaVersion": 1,
	"artifact": "ghcr.io/acme/store",
	"digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
}
```

The health publisher reads the digest actually serving at the destination from the release controller and takes the signal from the team's monitoring or smoke probe. It publishes a completed check on the deployment's source commit, using that same artifact naming convention. Copying a requested image tag, a test archive checksum or the expected digest from the build leaves the release unqualified. A team using this adapter must trust and review the code that produced each report. Teams whose provider lacks these check summaries will see pending evidence until their existing reporter can supply the observations.

```json
{
	"schemaVersion": 1,
	"artifact": "ghcr.io/acme/store",
	"digest": "sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
	"deploymentId": 4810,
	"environment": "production-eu",
	"signal": "checkout-errors",
	"windowStart": "2026-11-26T12:10:00Z",
	"windowEnd": "2026-11-26T12:15:00Z",
	"samples": 200,
	"failures": 1
}
```

Here, one failed checkout out of 200 is 50 basis points and meets the example threshold. Umpire checks the counts, window length, freshness, publisher conclusion and deployment status. For a failing canary, the health publisher uses a failure conclusion. Once the controller confirms rollout has stopped, its summary can also include `"stoppedAt":"2026-11-26T12:16:00Z"`. Require `windowEnd ≤ stoppedAt ≤ completed_at`, including both endpoints.

## Observe recovery

When the release owner restores a previously healthy artifact, append this object to the plan. Use the new rollback deployment, the earlier known-good deployment and its original health check.

```json
"recovery": {
  "deploymentId": 4811,
  "priorDeploymentId": 4800,
  "priorHealthCheckId": 32100
}
```

The restored deployment's fresh health summary must include `"recoveredFromDeploymentId":4810`. When the release system uses a different task for rollback, set `recovery.task` to its name. The observer checks the newest deployment in the service environment regardless of task. An unrelated later task leaves the older candidate unverified. It verifies the original failed health and stop, the subsequent restoration, its link to that failure, a matching digest from the earlier healthy deployment, and fresh health at the current destination. Keep the candidate and recovery records separate when reporting outcomes.

| State       | What the observer established                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `verified`  | The current destination passed its configured health check while serving the accepted build digest.                                                        |
| `failed`    | The current candidate failed its health threshold. The receipt includes the stop time when the controller reported it.                                     |
| `recovered` | The candidate failed and stopped. The current destination passed on the previous healthy artifact.                                                         |
| `pending`   | Required evidence was unavailable, stale, ambiguous, changed during observation or did not match. See `reason` and the facts already read in `provenance`. |

The result applies at `observedAt`. Rerun to refresh current health. A new deployment attempt requires a fresh health window even if the provider reuses the deployment ID. The observer re-reads the build, current canary, deployment and status before returning. Each result is a sampled observation. Inaccessible provider records, unrelated newer deployments and deleted historical status records can leave an older rollout pending. For every destination named in the release claim, report its own result and observation time. Mark unobserved regions unverified.

## Try a public negative control

Save the following as a plan and run the same command. This public GitHub CLI deployment recorded success. A deployment-only plan returns `pending` with `integration_missing` when its records can be read. An inaccessible provider returns `pending` with `provider_unavailable`. This demonstrates how the observer handles an ordinary success label.

```json
{
	"schemaVersion": 1,
	"repository": "cli/cli",
	"environment": "production",
	"deploymentId": 8071379223
}
```
