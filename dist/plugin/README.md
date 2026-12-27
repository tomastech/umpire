# Umpire

**Software factory**

![Umpire wordmark over an illustrated eye and keyboard](docs/umpire.png)

Umpire is a software factory for starting new digital products and maintaining existing ones. Set up a project, track tasks, plan changes, run checks, review a diff or deliver an authorized pull request.

Use **Umpire**, **Umpire Verify** and **Umpire Review** in Codex and Claude Code.

Each repository supplies its own conventions, checks and approval rules.

## Example requests

- "I'm testing our shop's checkout on mobile. As I flag bugs in the browser, log each one with steps to reproduce it and the action, method, sanitized route and status or transport error for each observed request failure. Exclude credentials and payloads."
- "Fix the findings from mobile checkout session SHOP-42. For each fix, send me the test results, starting screen, fixture, steps, expected result and one failure check."
- "Customers keep asking support for copies of their invoices. Compare account access today with customers downloading their own invoices. Create a milestone covering the missing steps, access checks and dependencies."
- "Review Morgan's branch for the mobile checkout fix. Rerun the checkout end-to-end tests, then walk me through placing a test order and record my decision against the reviewed commit. Keep feedback in chat."
- "Open the Umpire dashboard for the shop and show me tasks due this Monday through Sunday in the project’s time zone. Show the scope and assignee filters."
- "I just cloned the shop repo. Check whether I can track tasks locally and run the checkout tests from here. For each operation, separate missing prerequisites from unchecked and optional tools."
- "Review my invoice export fix against `main`. The CSV should include every invoice that matches the active filters and that the signed-in user can access. Tell me which cases still need evidence."
- "Pick up the 'Remember order filters after refresh' task from the Umpire backlog. Check its dependencies and verify that the selected filters survive a reload. Leave me the local branch, revision, test results and missing evidence. Stop before publishing."

## Umpire features

### Dashboard

See what’s due this week and who owns each task. Filter the board by sprint or teammate to spot overdue work and tasks waiting for review.

![The weekly calendar and board show five tasks, including an overdue contrast check in Needs Review.](assets/umpire-dashboard.png)

### Guided Verification

Follow a Playwright test in a live preview. Take over to explore, pin a problem on the page and save the steps to reproduce it. Resume the guide where you left off.

![Step two of the guide highlights the Prepare the colour proof task and prompts the reviewer to open it.](docs/releases/1.3.0/live-preview.png)

### Autonomous delivery

Choose a task and tell Umpire where to stop. It can implement the change, run checks and open a pull request. The delivery inspector shows what passed and what still needs your review.

![The order filters passed the reload check. Delivery is waiting for a reviewer to check the results on a phone.](docs/umpire-delivery.png)

### Human-in-the-loop

Review each step in the live preview and request changes if something looks wrong. Once you’ve confirmed every result and Playwright passes, you decide whether to approve the build.

![Playwright passed and both poster checks are confirmed. The reviewer can choose Approve review or Keep exploring.](docs/umpire-human-review.png)

## Quick install

**Standalone terminal**

For versions [published to npm](INSTALL.md#install-the-terminal-command), use Node.js 24 or later. npm installs the matching Bun runtime automatically. Run these commands from your project folder.

```sh
npm install -g @tomastech/umpire
umpire dashboard
umpire verify --help
```

For one session, use `npx @tomastech/umpire dashboard`. The [release archives](INSTALL.md#install-from-a-release) are also available without a coding host.

**Codex app and CLI**

```sh
codex plugin marketplace add tomastech/umpire --ref marketplace
codex plugin add umpire@umpire
```

**Claude Desktop**

In **Plugins → Add → Add marketplace → Add from a repository**, enter `tomastech/umpire`. Select **Sync**, then install **Umpire**. See [which features work in each Claude app](INSTALL.md#install-in-claude-desktop).

**Claude Code**

```sh
claude plugin marketplace add 'tomastech/umpire#marketplace'
claude plugin install umpire@umpire
```

Open a new project chat and run `$umpire setup`. For a private backlog, choose Local and verify that sync is Off before saving tasks. Connect GitHub or Jira later if you want to share records.

To [install the terminal commands](INSTALL.md#install-the-terminal-command), ask `$umpire install CLI` in that chat. Then run `umpire dashboard` from your project folder or `umpire verify --help` for [guided verification](skills/verify/SKILL.md#run-guided-verification).

[Install and update Umpire](INSTALL.md) · [Work sessions](skills/umpire/SKILL.md#choose-a-workflow) · [Use the dashboard](skills/umpire/references/dashboard.md) · [Track tasks, pull requests and milestones](skills/umpire/references/tracking.md) · [Contributor guides and lifecycle diagram](https://github.com/tomastech/umpire/tree/main/docs)

## Benchmarks

<!-- benchmarks:start -->

In each release below, **three matching verification requests shared one check**. Changing an input triggered a fresh check. Batching renewals for three claims cut Git exchanges **from 180 to 60** over 12 rounds.

**v1.2.4 → v1.2.5** · 20 offline trials per test and release

- Create and list a local task — median **up 19%** (235 → 279 ms), p95 375 → 314 ms.
- Look up a GitHub issue by number — median **up 18%** (253 → 298 ms), p95 328 → 323 ms.
- Verify a squash merge — median **up 29%** (823 → 1,062 ms), p95 1,190 → 1,419 ms.
- Resolve competing claims — median **up 67%** (1,809 → 3,017 ms), p95 2,582 → 4,077 ms.

[v1.2.5](https://github.com/tomastech/umpire/actions/runs/52003466332) ([JSON](https://github.com/tomastech/umpire/releases/download/v1.2.5/umpire-benchmarks-1.2.5.json)) · [v1.2.4](https://github.com/tomastech/umpire/actions/runs/51994871224) ([JSON](https://github.com/tomastech/umpire/releases/download/v1.2.4/umpire-benchmarks-1.2.4.json)) · [v1.2.3](https://github.com/tomastech/umpire/actions/runs/51920357981) ([JSON](https://github.com/tomastech/umpire/releases/download/v1.2.3/umpire-benchmarks-1.2.3.json)) · [Benchmark methodology](https://github.com/tomastech/umpire/blob/main/benchmarks/README.md)

<!-- benchmarks:end -->

## Access and privacy

The plugin starts a local MCP server with Bun. In Claude, use Claude Code or a local Cowork session for these tools. See [runtime setup and troubleshooting](INSTALL.md#runtime-options). Umpire can read and edit project files, run Git, Python, Node.js, project commands and browser tests, and save tasks and review evidence on this computer. Project commands can download dependencies and contact services. Optional runtime setup downloads Bun from GitHub after approval.

The host receives tool results. Start with **Local** and sync **Off** to keep tasks local. Configured GitHub or Jira sync can send edits automatically. Authorized delivery can push code, publish coordination records and open or merge pull requests. Optional connections can share a dashboard with a host or send selected facts to a local model. Read the [privacy policy](PRIVACY.md) for what is stored, sent and retained.

### Service privacy policies

Review the policies of the services you use, including [Anthropic](https://www.anthropic.com/legal/privacy), [OpenAI](https://openai.com/policies/privacy-policy/), [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), [Atlassian](https://www.atlassian.com/legal/privacy-policy) and [npm](https://docs.npmjs.com/policies/privacy/).

## Security review

[How Umpire reviews changes](skills/umpire/references/security-review.md) · [Report a vulnerability](SECURITY.md)

<details>
<summary>OWASP references</summary>

[ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0) · [Cheat Sheet index](https://cheatsheetseries.owasp.org/IndexASVS.html) · [WSTG development](https://github.com/OWASP/wstg/#readme) · [WSTG 4.2](https://wstg.owasp.org/v4.2/) · [Agentic Skills Top 10](https://owasp.github.io/www-project-agentic-skills-top-10/#summary-table)

</details>

## Author and license

Created by [Tomas Jurkevičius](https://github.com/tomastech). Umpire is available under the [MIT License](LICENSE). Third-party components, including the bundled fonts and Milkdown assets, retain their own licenses.

### Terms of use

The [MIT License](LICENSE) governs use, distribution and warranty of Umpire. Use only projects and accounts you are authorized to access. Connected services have their own terms. For help, [open a public issue](https://github.com/tomastech/umpire/issues) with a fictional reproduction. Use the [private reporting procedure](SECURITY.md) for security or sensitive data concerns.
