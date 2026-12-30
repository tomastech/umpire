# Umpire

**Product intake and delivery for coding agents**

Describe a feature or report a bug in chat. Umpire turns it into a task with a clear goal, writes the code and runs your project's checks.

You choose where Umpire stops. It can ask before committing or [work autonomously](skills/umpire/references/autonomous.md#resolve-authority-once-before-dependent-work) through a draft pull request. You can also authorize a merge once required checks and reviews pass. Releases still need your approval.

> $umpire Fix the board filter so it stays in place when I close a task. Run the tests and walk me through the fix. Ask me before you commit.

[Quick install](#quick-install) · [How it works](#how-the-software-factory-works) · [Watch Umpire in ChatGPT (3:15)](https://umpire.tomas.tech/watch/)

![Umpire wordmark over an illustrated eye and keyboard](docs/umpire.png)

## Quick install

**Standalone terminal**

For versions [published to npm](INSTALL.md#install-the-terminal-command), use Node.js 24 or later. npm installs the matching Bun runtime automatically. Run these commands from your project folder.

```sh
npm install -g @tomastech/umpire
umpire dashboard
umpire verify --help
```

For one session, use `npx @tomastech/umpire dashboard`. The [release archives](INSTALL.md#install-from-a-release) are also available without a coding host.

**Unsloth Studio and other coding agents**

Run `umpire onboard` to preview detected hosts, or choose one with `umpire setup --host unsloth`. Add `--apply` to install the three shared skills and prepare a local MCP connection. In Studio, import the printed file and enable the tools and skills for your chat. See the [host compatibility table](INSTALL.md#portable-skills-and-mcp).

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

## How the software factory works

| Feature                                                                                                                                                                                                                                                                                                                                                                                                                    | Screenshot                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Intake and planning**<br>Describe an idea or a bug in chat. Umpire checks for related work and records the expected result. The dashboard shows owners, deadlines and tasks that need review.                                                                                                                                                                                                                            | ![The weekly calendar and board show five tasks, including an overdue contrast check in Needs Review.](assets/umpire-dashboard.png)         |
| **Autonomous delivery**<br>Choose a task and tell Umpire where to stop. It can implement the change, run the project's checks and [review the diff](skills/review/SKILL.md). The delivery inspector shows what still needs attention.                                                                                                                                                                                      | ![The order filters passed the reload check. Delivery is waiting for a reviewer to check the results on a phone.](docs/umpire-delivery.png)        |
| **Secret handling**<br>[Set up a private test profile](skills/verify/references/authentication.md) for each project, site, environment and role. Playwright can sign in before a development or pilot review using the system credential store, including Apple Keychain on macOS. You handle production sign-in, MFA and each change.                                                                                     | ![The Fieldnotes Editor returns to the article with Post sample comment available.](docs/umpire-secrets.png)                                       |
| **Guided verification**<br>[Follow a test in Live preview](skills/verify/SKILL.md#run-guided-verification). Open a search result and press Escape. Did the filter disappear? Use [Inspect](skills/verify/references/guided-web.md#inspect-a-live-preview) to pin the problem and create a regression task. Then [replay the failure and verify the fix](skills/verify/references/guided-web.md#reproduce-an-inspect-task). | ![Step two of the guide highlights the Prepare the colour proof task and prompts the reviewer to open it.](docs/releases/1.3.0/live-preview.png)   |
| **Guest reviews (experimental)**<br>[Share one verification](https://github.com/tomastech/umpire/blob/main/docs/peer-sync.md) with a guest on your private network. Preview what they’ll see, send an expiring link and compare receipts when they reply. The guest needs a browser that trusts your HTTPS viewer. You decide whether to accept the work.                                                                  | ![A guest checks the proof title, selects Passed and can send feedback to the author.](docs/releases/1.5.0/review.png)                             |
| **Human-in-the-loop review**<br>Confirm each result or request a change, even when Playwright passes. In chat, decide whether to [authorize the next action](skills/umpire/references/publication.md), such as a commit, pull request or release.                                                                                                                                                                          | ![Playwright passed and both poster checks are confirmed. The reviewer can choose Approve review or Keep exploring.](docs/umpire-human-review.png) |

## Benchmarks

<!-- benchmarks:start -->

### Local verification

Median time across three paired runs on one Apple silicon Mac (2026-12-29). Both configurations passed the same 319 runtime tests and 80 browser tests.

| Check                                            |  Before |   After | Time saved |
| ------------------------------------------------ | ------: | ------: | ---------: |
| Runtime tests · serial to 3 workers              | 374.3 s | 197.2 s |      47.3% |
| Browser tests · 2 to 3 workers                   | 180.1 s | 130.7 s |      27.4% |
| Module boundaries · warm cache after a docs edit |  2.73 s |  0.54 s |      80.3% |

These checks can overlap. Their times do not predict merge or release time. [Trial data and setup](https://github.com/tomastech/umpire/blob/main/benchmarks/operations.md#local-verification-results)

### Published release checks

In each release below, **three matching verification requests shared one check**. Changing an input triggered a fresh check. Batching renewals for three claims cut Git exchanges **from 180 to 60** over 12 rounds.

Hosted timings are diagnostic only.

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
