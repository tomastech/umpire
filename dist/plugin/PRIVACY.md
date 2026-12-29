# Umpire privacy policy

Umpire runs in your development environment. Local task tracking works without an Umpire account. The selected coding host processes your prompts, tool inputs and results under its own settings. A local task can still appear in a conversation when you ask the host to work with it.

## What stays on the machine

- Optional [test profiles](skills/verify/references/authentication.md) store the username, password and login steps in the operating system's credential store. Umpire keeps Playwright session state in memory. Close active reviews before running `umpire verify auth forget`. Removing a profile cannot revoke a session at the website.

- To plan and resume work, Umpire stores project settings, tasks, assignees, Git or operating system identity, activity, provider references and, when available, chat identifiers. The local database is under `~/.umpire/tracking/` or the configured `UMPIRE_TRACKING_HOME`. Shared project profiles and approved startup settings can also live in the checkout.
- Run journals, approval records and evidence can contain repository paths, revisions, command output and task details. Journals use the configured data directory or the host's plugin storage. The dashboard remembers recent project folders. Browser storage can contain display preferences, review notes and session state.
- Guided browser checks can capture page content, screenshots, interactions and notes. Use fictional data and exclude private pages and fields. Private clips and findings normally expire after seven days. Cleanup runs on access or during active sessions. Evidence attached to tasks, exported files and backups have separate lifetimes.

## When information leaves the machine

- An authenticated check sends test credentials to the approved application. Only use trusted test deployments and project code. A selected Playwright script can access the signed-in page, use the network and write files.

- The coding host can receive files, tool results and review evidence needed for your request. Optional hosted connections expose selected project data through the configured tunnel or proxy. A configured local model receives selected task facts through a loopback endpoint. Check how that endpoint handles requests.
- GitHub or Jira sync sends selected records to the configured destination. Automatic sync can send eligible changes as you save them. Git operations and authorized delivery are separate from task sync. They can transfer source code, attribution, branches, review text and coordination records such as project scope, run IDs and timestamps. Public repositories and issues can expose these records to anyone.
- Experimental peer sharing is off by default and separate from tracker sync. A review link reveals network addresses and lets its first guest read the previewed title, summary, revision, build and questions. Umpire stores the review and feedback in a local, unencrypted database. Revoking the link preserves earlier feedback. Only share sample data during the pilot.
- Optional discovery advertises temporary hints on the local network. A volunteer forwarding an encrypted review can see network addresses and traffic sizes. Pairing devices separately lets them exchange a selected draft. Native WebRTC setup can download a verified package from npm or a configured mirror with your permission.
- Installation and updates contact the distribution host or package registry. The Claude manifest lists known destinations for local tools, GitHub, Jira and npm. This list is informational. Your Git remotes, project scripts, tests and browser sessions may contact additional services. Review the [service privacy policies](README.md#service-privacy-policies) and your organization's settings.

## Retention and control

Turn off sync and disconnect integrations to stop further sharing through them. Revoke service access at the provider. Uninstalling the plugin can leave project settings, local tracking, evidence and run history in place. These records have no general automatic expiry.

Before removing local records, finish or reconcile pending operations, stop running servers and back up anything you need. Remove only the selected project's database, associated journal and evidence, including copies you exported. Clear site data for the dashboard and review pages separately. Deleting a local copy does not erase provider records, chat history or Git history. Manage those copies with the relevant host or administrator.

For private questions or requests about data you shared with the maintainer, follow the [private contact instructions](SECURITY.md). Keep credentials, private paths and personal records out of public issues.
