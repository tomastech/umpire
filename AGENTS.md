# Umpire contributor instructions

Use these instructions when changing Umpire itself. Start with the [project profile](.umpire/project.md) for workflow routing and verification recipes. The [contributor guides](docs/README.md) explain the delivery lifecycle and link to the relevant procedures.

For every new task-backed branch or worktree, use the exact branch name and directory basename returned by [Umpire's naming command](skills/umpire/references/worktrees-and-stacks.md#name-new-checkouts-and-branches). Omit the `codex/` prefix. Keep the recorded branch and worktree on resume and after title changes.

## Find the owning source

- [Applications](apps) own the CLI, MCP servers and browser entry. The [runtime](runtime) owns delivery and tracking. [Shared contracts](libs/shared/contracts) define the data used by the runtime and [browser widgets](runtime/ui). Runtime tests live in [`runtime/tests/`](runtime/tests).
- [`skills/`](skills) contains the Umpire, Umpire Verify and Umpire Review skills. Keep contributor guidance in [`docs/`](docs) and procedures for using Umpire on other projects in the skills.
- [`scripts/`](scripts) contains build and verification helpers. [`tests/`](tests) covers helpers, workflows and host integration. [`formal/`](formal) contains operation and acceptance models.

## Verify the change

Run checks from the repository root. Match each changed behavior or documentation claim to a project recipe. Check the trigger and fallback paths. Run any required checks the recipe leaves uncovered.

- `bun scripts/check-references.mjs` checks local Markdown links and heading references.
- `bun run check` checks Biome and Nx module boundaries. `bun run typecheck` checks the runtime and workflow TypeScript projects.
- `bun run test` runs `check`, `verify:operations` and the Nx test targets, including the build. Run applicable type, browser, host and formal toolchain checks separately. See the [development guide](docs/development.md#verification) for packaged and host-specific checks.

Use [semantic subjects](skills/umpire/references/pull-requests.md#write-commit-subjects) for Umpire commits, pull request titles and squash commits.
