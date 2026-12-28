import { createChecks, ensure } from "./pr-checks.mjs";

// Keep local recipes, release settings and other private fields off GitHub.
export function verificationWorkflow({
	repo,
	baseBranch,
	workflows,
	required,
	allowSkipped,
}) {
	const profile = { allowSkipped, baseBranch, repo, required, workflows };
	createChecks(profile);
	const names = Object.keys(workflows);
	const json = JSON.stringify(profile);
	const githubTokenExpression = "${{ github.token }}";
	ensure(
		names.length > 0 && !/\$\{\{|[\p{Cc}\p{Zl}\p{Zp}]/u.test(json),
		"Select trusted workflows without GitHub expressions",
	);
	return `name: Refresh PR verification

on:
  workflow_run:
    workflows: ${JSON.stringify(names)}
    types: [in_progress, completed]

permissions:
  actions: read
  checks: read
  contents: read
  issues: read
  pull-requests: write
  statuses: read

concurrency:
  group: pr-verification-\${{ github.event.workflow_run.head_sha }}
  cancel-in-progress: false

jobs:
  refresh:
    if: github.event.workflow_run.event == 'pull_request' && github.event.workflow_run.head_repository.full_name == github.repository && github.repository == '${repo}'
    runs-on: ubuntu-latest
    timeout-minutes: 3
    steps:
      # Use only the trusted default branch. Never check out PR code.
      - uses: actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6
        with:
          ref: \${{ github.sha }}
          persist-credentials: false
          sparse-checkout: .github/umpire/pr-checks.mjs
          sparse-checkout-cone-mode: false
      - run: node .github/umpire/pr-checks.mjs
        env:
          UMPIRE_CHECKS_PROFILE: >-
            ${json}
          GH_TOKEN: ${githubTokenExpression}
`;
}
