# From an empty project to its first verified change

Use this path for a new product. Keep the requested destination, stack, layout and first outcome. For an existing project, start with ordinary [setup](setup.md).

## Generate the selected project

Start timing when you verify the selected destination is empty, before the starter preview. Apply [security review](security-review.md) to the selected starter and the first change. Review the source revision, configuration and lifecycle scripts before installing dependencies or running project commands. Preview before writing setup files. Use the installed plugin CLI on either host.

Offer a [workspace layout](project-architecture.md) for the requested stack. Show the proposed paths and what goes in each. Use a team starter when the user or project instructions identify the approved source and revision. Otherwise offer the Angular preset for Angular or the React preset for React. Offer the default workspace for the example CLI. Include setup in place as an option. If the stack or layout is undecided, ask before generating files. Reuse an explicit choice.

For a native stack or a requested directory tree, set up in place. Map the app, domain and shared boundaries to the stack's own paths. For example, a game engine can keep its manifest at the root, compose scenes in `scenes/` and group behavior by domain in `scripts/`. Skip the JavaScript example and [continue with setup and the first task](#record-the-project-and-first-task).

Apply the [comment-free generation rule](daily-workflows.md#generate-code-without-comments) to built-in starter code and the first change. The Angular and React lint checks enforce this rule for JavaScript and TypeScript. For an approved team starter, preserve the pinned files during import and apply the rule to code you generate after import.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION"
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION" --apply
```

The default workspace includes an example CLI, a domain feature library, a shared utility and a native test command. Keep argument handling and output in the CLI. Delegate the example operation to the domain library. Its package locations, tags and targets work when the team installs Nx locally.

For a selected Angular or React stack, add `--preset angular` or `--preset react` respectively to both commands. Each preset is an independent npm workspace generated with the Nx framework plugin and adapted to the [project architecture](project-architecture.md). The Notes app mounts the domain feature. Typed data access owns persistence and the UI library renders the form. A shared utility validates note text. The generated README lists commands for local Nx, formatting, lint, types, unit tests and the Chromium journey.

In the generated Angular or React project, run the approved dependency and browser setup. Run `npm ci`, then `npm run check`. Install Chromium with `npx --no-install playwright install chromium` and run `npm run e2e`. Continue with Umpire setup. The framework presets include a project profile, an `AGENTS.md` and a linked verification skill. Plan the browser criterion from `apps/notes-e2e` and use the existing `notes-reload` recipe. Keep the selected framework and tools when replacing Notes with the first product feature.

For a team starter, add its absolute checkout or subtree and full commit to both commands.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION" --template "$TEMPLATE" --revision "$COMMIT"
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION" --template "$TEMPLATE" --revision "$COMMIT" --apply
```

Use absolute directories. The destination can be an empty folder, an unborn Git worktree, or a worktree on a single empty base commit. Preview reports the template tree, file count, lockfiles, CI, skills and native checks. Apply copies the selected files into the destination and keeps its Git identity. It uses hard links from private staging in the destination's parent. If interrupted, repeat the same command with the same plugin version or team template revision. Matching files are reused and conflicting edits are preserved. If files diverge, preserve both trees and ask the user for a new destination before retrying.

This importer supports regular and executable files, up to 16,000 files and 256 MiB. For a starter with symlinks, submodules, LFS objects, or its own generator, use its maintained generation command and reviewed version, then resume here. Keep the generator's framework, package manager and lockfile.

## Record the project and first task

1. Complete [guided setup](setup.md#open-guided-setup) in the selected root. The panel opens a preview. After confirmation, run `setup --root ABS` again. Verify that the saved configuration matches the choices and `profile.state` is `existing`. If either check is pending, report the missing step and preserve unconfirmed settings. Local task drafts can proceed while shared setup is pending.
2. After setup, record the chosen stack, component paths, ownership boundaries and native checks in the new `.umpire/project.md`. Preserve existing team guidance and check the saved file. Run `native-checks --root ABS_COMPONENT` for each affected component. If a manifest arrives later, preview setup again and review `profileRefresh.additions`.
3. Before implementation, [record the local tasks](daily-workflows.md#record-local-work). Reuse draft IDs through verification. A setup-only request ends without creating example work.

## Verify the first change

For a standalone directory, run the native check for the first observable outcome and record the result on the local task. Leave Git and remote checks pending until requested.

For Git delivery, establish the intended base. An empty default-branch commit lets the first PR contain the starter itself. A team with a reviewed seed commit can use that as its base. Publishing the initial base to a named remote needs the team's authorization. A local-only project can complete the product check with its local base.

1. Define an observable criterion at the product entry point. For Notes, save a unique value and verify it after reload. For a CLI or API with persistent data, write a unique value and read it from a fresh process. Choose the project's native acceptance suite and register its driver in the [existing profile](executable-verification.md#register-a-project-recipe). Use the [web review](../../verify/SKILL.md) for browser-visible changes.
2. When commit authority covers the reviewed change, commit it on the delivery branch. Otherwise report clone verification as pending. Use a clean second clone at that commit and install dependencies with the starter's frozen lockfile. Exercise the saved recipe through the product entry point. Confirm that a deliberate regression fails the same check and the restored revision passes.
3. For an offline first change, record a revision-bound local observation with the command below. Set the environment option when the project's driver reports an environment. The base must be an ancestor with a different tree. The profile and driver must be committed and the checkout must be clean before and after the check.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" probe-recipe --root "$CLONE" --base "$BASE_SHA" --recipe "$RECIPE" --expect "$EXPECTED"
```

The result records the base, head, tree, local outcome and observed provider evidence. A configured remote or CI file alone leaves hosted CI, pull request and deployment unobserved. Stop timing at the first passing native check that demonstrates the recorded product outcome. Tool detection and setup previews do not qualify. Record elapsed time, manual choices and whether dependencies and browsers were cached. For an appearance change, retain the images, viewport, baseline and diff and route the decision to the named reviewer.

## Hand off the pull request

For a selected GitHub target, verify the destination and base branch, enable delivery for this clone through setup, and check the host's capabilities. Use [tracked delivery](delivery.md) for work that belongs to a GitHub issue, milestone or board, including a direct PR. Otherwise use [standalone delivery](standalone-pr.md) for an explicitly requested direct PR. Reserve the branch and affected areas before starting shared work. Record the base before implementing the first change.

Freeze the criterion in the delivery run, execute `verify-recipe`, import the receipt and complete independent review at the final head. Reuse [native CI reports](executable-verification.md#reuse-native-test-and-visual-results) when the project's workflow provides them. Publish the authorized PR through the existing delivery procedure and read back the actual PR URL and head. Report human visual decisions and deployment only after observing them. Without an authorized remote, hand off the local commit and its verification result.
