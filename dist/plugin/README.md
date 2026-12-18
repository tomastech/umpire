# Umpire

**Software factory**

<img src="assets/umpire.png" alt="Umpire’s yellow mascot" width="192">

Umpire is a software factory for starting new digital products and maintaining existing ones. Follow a consistent product development lifecycle from intake through delivery, with built-in practices for planning, verification, and review.

Use **Umpire**, **Umpire Verify** and **Umpire Review** in Codex and Claude Code.

Each repository supplies its own conventions, checks and approval rules.

https://github.com/user-attachments/assets/241ec24a-99dd-48a8-aeda-c46f008cc1e0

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

## Umpire in ChatGPT Desktop

I used Umpire to build [Starlight Sleigh](https://github.com/tomastech/starlight-sleigh) from scratch, then switched to [tomas.tech](https://tomas.tech/lab/building-umpire) to publish the game’s story.

<img src="assets/umpire-chatgpt-desktop.webp" alt="ChatGPT Desktop showing Umpire’s workload summary in chat and the tomas.tech dashboard alongside it, with all 15 items in Done.">

Run `$umpire summary` to see what’s due and what you finished in the current project. Here, I completed 10 items that day and 15 that week. Run `$umpire dashboard` to see the tasks and pull requests alongside the chat.

[Read the summary](skills/umpire/references/tracking.md#summarize-workload) · [Open the dashboard](INSTALL.md#standalone-browser-dashboard) · [Explore the capability map](https://github.com/tomastech/umpire/blob/main/docs/lifecycle/umpire-map.html)

## Security review

[How Umpire reviews changes](skills/umpire/references/security-review.md) · [Report a vulnerability](SECURITY.md)

<details>
<summary>OWASP references</summary>

[ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0) · [Cheat Sheet index](https://cheatsheetseries.owasp.org/IndexASVS.html) · [WSTG development](https://github.com/OWASP/wstg/#readme) · [WSTG 4.2](https://wstg.owasp.org/v4.2/) · [Agentic Skills Top 10](https://owasp.github.io/www-project-agentic-skills-top-10/#summary-table)

</details>

## Author and license

Created by [Tomas Jurkevičius](https://github.com/tomastech). Umpire is available under the [MIT License](LICENSE). Third-party components, including the bundled fonts and Milkdown assets, retain their own licenses.
