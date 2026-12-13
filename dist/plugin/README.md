# Umpire

**Software factory**

<img src="assets/umpire.png" alt="Umpire’s yellow mascot" width="192">

Umpire is a software factory for starting new digital products and maintaining existing ones. Follow a consistent product development lifecycle from intake through delivery, with built-in practices for planning, verification, and review.

Use **Umpire**, **Umpire Verify** and **Umpire Review** in Codex and Claude Code. Each repository supplies its own conventions, checks and approval rules.

[Explore the voting board demo](https://github.com/tomastech/umpire/blob/main/apps/voting-board-demo/README.md) · [Follow a bug from report to merge in Codex](https://github.com/tomastech/umpire/blob/main/apps/umpire-codex-demo/README.md)

## Example requests

- "I'm testing our shop's checkout on mobile. As I flag bugs in the browser, log each one with steps to reproduce it and any failed requests you can see."
- "Fix the bugs we logged in yesterday's mobile checkout test. As each fix is ready, send me the test results and a quick way to verify it."
- "Customers keep asking support for copies of their invoices. Check what the shop already supports. Create a milestone for the work needed to let customers download invoices from their accounts."
- "Review Morgan's branch for the mobile checkout fix. Rerun the checkout end-to-end tests, then walk me through placing a test order so I can sign off."
- "Open the Umpire dashboard for the shop and show me what's due this week."
- "I just cloned the shop repo. Check whether I can track tasks locally and run the checkout tests from here. Tell me what's missing."
- "Review my invoice export fix against `main`. The CSV should include every invoice that matches the active filters and that the signed-in user can access. Tell me which cases still need evidence."
- "Pick up the 'Remember order filters after refresh' task from the Umpire backlog. Check its dependencies and verify that the selected filters survive a reload. Leave the branch and test results ready for review."

### Quick install

**Codex app and CLI**

```sh
codex plugin marketplace add tomastech/umpire --ref marketplace
codex plugin add umpire@umpire
```

**Claude Code**

```sh
claude plugin marketplace add 'tomastech/umpire#marketplace'
claude plugin install umpire@umpire
```

Open a new project chat and run `$umpire setup`. Choose Local to keep a private backlog. You can connect GitHub or Jira later.

[Install and update Umpire](INSTALL.md) · [Work sessions](skills/umpire/SKILL.md#choose-a-workflow) · [Use the dashboard](skills/umpire/references/dashboard.md) · [Track tasks, pull requests and milestones](skills/umpire/references/tracking.md) · [Contributor guides and lifecycle diagram](https://github.com/tomastech/umpire/tree/main/docs)

## How work moves

```mermaid
flowchart TD
    Task[Define the task and acceptance criteria] --> Build[Implement the change in an isolated checkout]
    Build --> Check[Run checks and review this revision]
    Check -->|Rework| Build
    Check -->|Passed| Review{Human approval}
    Review -->|Changes requested| Build
    Review -->|Merge authorized| Merge[Merge and verify what landed]
    Merge --> Close[Close the task and return to the backlog]
    Close --> Task
```

## Security review

See the [security policy](SECURITY.md) for private vulnerability reporting and safe contributions.

When Umpire handles a code change, its workflow reviews it for security issues, fixes confirmed findings within scope, and records the result before handoff. Project rules supply additional controls and approved checks. Automated security checks use synthetic data in disposable local fixtures. [Security review procedure](skills/umpire/references/security-review.md)

- Use the ASVS requirements and implementation guidance to choose controls. [ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0), [OWASP Cheat Sheet index](https://cheatsheetseries.owasp.org/IndexASVS.html)
- Use WSTG 5.0 development guidance for coverage and WSTG 4.2 for released test references. [WSTG development](https://github.com/OWASP/wstg/#readme), [WSTG 4.2](https://wstg.owasp.org/v4.2/)
- Review skill trust boundaries against the published public-review categories. [OWASP Agentic Skills Top 10](https://owasp.github.io/www-project-agentic-skills-top-10/#summary-table)

## Dashboard and workload summary

<img src="assets/umpire-dashboard.png" alt="Voting Board with five tasks, the weekly calendar, Overdue and Upcoming views">

In Codex, run `$umpire summary` to see what is due and what moved to Done.

<img src="assets/umpire-workload.png" alt="Voting Board workload showing open and completed tasks for today and this week">

Open the dashboard to see your tasks and pull requests for this week. Linked worktrees share a private tracker under `~/.umpire`. The board shows changes and sync status as work progresses. Sync tasks and milestones to GitHub or Jira, and pull requests to GitHub. Off keeps work local. Manual sync sends the records you select. Automatic sync can publish on save. Create private drafts with `--local-only` until you choose to publish them. Review incoming text changes before accepting them. For GitHub delivery, Umpire reserves the work, verifies the change against its acceptance criteria and opens a pull request for review.

In hosted ChatGPT, a scoped readiness connection can check one checkout or read a saved report. ChatGPT and Claude chat can also open the board through a separately configured [dashboard connection](INSTALL.md#connect-the-project-dashboard).

To manage tasks in a browser, run `bun run dashboard` from the checkout to open its board, or run `bun run dashboard --root /absolute/path/to/project` from the source checkout and open the address it prints. The [standalone dashboard](INSTALL.md#standalone-browser-dashboard) also runs from an installed plugin. For a read-only preview, run `bun run preview`. For browser-facing changes, Umpire's [Umpire Verify](skills/verify/SKILL.md) guides checks with the project's browser runner and collects visual evidence before human review.

Start with the [Nx-ready workspace, Angular or React preset, or your team’s approved starter](skills/umpire/references/first-project.md) and verify the first change in a clean clone. When extending a repository, use its [architecture, stack, and native checks](skills/umpire/references/project-architecture.md).

For release work, Umpire can [verify a GitHub merge queue](skills/umpire/references/merge-queue.md), [observe a rollout and recovery](skills/umpire/references/rollout-evidence.md), and [measure delivery through a team pilot](skills/umpire/references/team-pilot.md).

[Run the offline benchmarks](https://github.com/tomastech/umpire/blob/main/benchmarks/README.md) to measure task intake, claim contention and delivery verification on your machine.

## Umpire capability map

<img src="assets/umpire-capability-map.png" alt="Umpire capability map">

See [Umpire map](https://github.com/tomastech/umpire/blob/main/docs/lifecycle/umpire-map.html)

## Author and license

Created by [Tomas Jurkevičius](https://github.com/tomastech). Umpire is available under the [MIT License](LICENSE). Third-party components, including the bundled fonts and Milkdown assets, retain their own licenses.
