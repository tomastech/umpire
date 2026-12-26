# Umpire

**Software factory**

<img src="assets/umpire.png" alt="Umpire’s yellow mascot" width="192">

Umpire is a software factory for starting new digital products and maintaining existing ones. Set up a project, track tasks, plan changes, run checks, review a diff or deliver an authorized pull request.

Use **Umpire**, **Umpire Verify** and **Umpire Review** in Codex and Claude Code.

Each repository supplies its own conventions, checks and approval rules.

https://github.com/user-attachments/assets/241ec24a-99dd-48a8-aeda-c46f008cc1e0

[Explore the voting board demo](https://github.com/tomastech/umpire/blob/main/apps/voting-board-demo/README.md) · [Follow a bug from report to merge in Codex](https://github.com/tomastech/umpire/blob/main/apps/umpire-codex-demo/README.md)

## Example requests

- "I'm testing our shop's checkout on mobile. As I flag bugs in the browser, log each one with steps to reproduce it and the action, method, sanitized route and status or transport error for each observed request failure. Exclude credentials and payloads."
- "Fix the findings from mobile checkout session SHOP-42. For each fix, send me the test results, starting screen, fixture, steps, expected result and one failure check."
- "Customers keep asking support for copies of their invoices. Compare account access today with customers downloading their own invoices. Create a milestone covering the missing steps, access checks and dependencies."
- "Review Morgan's branch for the mobile checkout fix. Rerun the checkout end-to-end tests, then walk me through placing a test order and record my decision against the reviewed commit. Keep feedback in chat."
- "Open the Umpire dashboard for the shop and show me tasks due this Monday through Sunday in the project’s time zone. Show the scope and assignee filters."
- "I just cloned the shop repo. Check whether I can track tasks locally and run the checkout tests from here. For each operation, separate missing prerequisites from unchecked and optional tools."
- "Review my invoice export fix against `main`. The CSV should include every invoice that matches the active filters and that the signed-in user can access. Tell me which cases still need evidence."
- "Pick up the 'Remember order filters after refresh' task from the Umpire backlog. Check its dependencies and verify that the selected filters survive a reload. Leave me the local branch, revision, test results and missing evidence. Stop before publishing."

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

Open a new project chat and run `$umpire setup`. For a private backlog, choose Local and verify that sync is Off before saving tasks. Connect GitHub or Jira later if you want to share records.

[Install and update Umpire](INSTALL.md) · [Work sessions](skills/umpire/SKILL.md#choose-a-workflow) · [Use the dashboard](skills/umpire/references/dashboard.md) · [Track tasks, pull requests and milestones](skills/umpire/references/tracking.md) · [Contributor guides and lifecycle diagram](https://github.com/tomastech/umpire/tree/main/docs)

## Umpire in ChatGPT Desktop

I used Umpire to build [Starlight Sleigh](https://github.com/tomastech/starlight-sleigh) from scratch, then switched to [tomas.tech](https://tomas.tech/lab/building-umpire) to publish the game’s story.

<img src="assets/umpire-chatgpt-desktop.webp" alt="ChatGPT Desktop showing Umpire’s workload summary in chat and the tomas.tech dashboard alongside it, with all 15 items in Done.">

Run `$umpire summary` to see what’s due and what you finished in the current project. Here, I completed 10 items that day and 15 that week. Run `$umpire dashboard` to open the planner for tasks and pull requests. In this ChatGPT Desktop view, the planner appears to the right of the chat. Placement depends on the host.

[Read the summary](skills/umpire/references/tracking.md#summarize-workload) · [Open the dashboard](INSTALL.md#standalone-browser-dashboard) · [Explore the capability map](https://github.com/tomastech/umpire/blob/main/docs/lifecycle/umpire-map.html)

## Benchmarks

<!-- benchmarks:start -->

In each release below, **three matching verification requests shared one check**. Changing an input triggered a fresh check. Batching renewals for three claims cut Git exchanges **from 180 to 60** over 12 rounds.

**v1.2.3 → v1.2.4** · 20 offline trials per test and release

- Create and list a local task — median **down 16%** (279 → 235 ms), p95 367 → 375 ms.
- Look up a GitHub issue by number — median **down 23%** (328 → 253 ms), p95 367 → 328 ms.
- Verify a squash merge — median **down 35%** (1,274 → 823 ms), p95 2,001 → 1,190 ms.
- Resolve competing claims — median **down 52%** (3,734 → 1,809 ms), p95 4,237 → 2,582 ms.

[v1.2.4](https://github.com/tomastech/umpire/actions/runs/51994871224) ([JSON](https://github.com/tomastech/umpire/releases/download/v1.2.4/umpire-benchmarks-1.2.4.json)) · [v1.2.3](https://github.com/tomastech/umpire/actions/runs/51920357981) ([JSON](https://github.com/tomastech/umpire/releases/download/v1.2.3/umpire-benchmarks-1.2.3.json)) · [v1.2.2](https://github.com/tomastech/umpire/actions/runs/51880091265) ([JSON](https://github.com/tomastech/umpire/releases/download/v1.2.2/umpire-benchmarks-1.2.2.json)) · [Benchmark methodology](https://github.com/tomastech/umpire/blob/main/benchmarks/README.md)

<!-- benchmarks:end -->

## Security review

[How Umpire reviews changes](skills/umpire/references/security-review.md) · [Report a vulnerability](SECURITY.md)

<details>
<summary>OWASP references</summary>

[ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0) · [Cheat Sheet index](https://cheatsheetseries.owasp.org/IndexASVS.html) · [WSTG development](https://github.com/OWASP/wstg/#readme) · [WSTG 4.2](https://wstg.owasp.org/v4.2/) · [Agentic Skills Top 10](https://owasp.github.io/www-project-agentic-skills-top-10/#summary-table)

</details>

## Author and license

Created by [Tomas Jurkevičius](https://github.com/tomastech). Umpire is available under the [MIT License](LICENSE). Third-party components, including the bundled fonts and Milkdown assets, retain their own licenses.
