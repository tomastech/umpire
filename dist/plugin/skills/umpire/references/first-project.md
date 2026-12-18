# From an empty project to its first verified change

Use this path for a new product. Keep the requested destination, stack, layout and first outcome. For an existing project, start with ordinary [setup](setup.md).

## Generate the selected project

Start a timer at the empty directory. Apply [security review](security-review.md) to the selected starter and the first change. Review the source revision, configuration and lifecycle scripts before installing dependencies or running project commands. Preview before writing setup files. Use the installed plugin CLI on either host.

Offer a [workspace layout](project-architecture.md) that fits the requested stack. Show the proposed paths and what goes in each. Use the team's approved starter if available. Otherwise recommend the matching built-in preset or setup in place. If the choice is open, let the user select before you write files. Reuse an explicit choice.

For a native stack or a requested directory tree, set up in place. Map the app, domain and shared boundaries to the stack's own paths. For example, a game engine can keep its manifest at the root, compose scenes in `scenes/` and group behavior by domain in `scripts/`. Skip the JavaScript example and [continue with setup and the first task](#record-the-project-and-first-task).

Apply the [comment-free generation rule](../SKILL.md#prepare-each-request) to built-in starter code and the first change. The Angular and React lint checks enforce this rule for JavaScript and TypeScript. For an approved team starter, preserve the pinned files during import and apply the rule to code you generate after import.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION"
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION" --apply
```

The default workspace includes a thin example CLI, a domain feature library, a shared utility, and a native test command. Its package locations, tags, and targets work when the team installs Nx locally.

For a new web project, add `--preset angular` or `--preset react` to both commands. Use the selected stack from the project plan. Each preset is an independent npm workspace generated with the Nx framework plugin and adapted to the [project architecture](project-architecture.md). It includes a thin Notes app, a domain feature, typed data access, a UI library, and a shared utility. Its local Nx, dependencies, format, lint, types, unit tests and Chromium journey are defined in the generated workspace. The generated README lists its native commands.

Run `npm ci`, then `npm run check` in the generated project. Install Chromium with `npx --no-install playwright install chromium` and run `npm run e2e`. Continue with normal Umpire setup. The framework presets already include a project profile, an `AGENTS.md`, and a linked verification skill. Plan the browser criterion from `apps/notes-e2e` and use its existing `notes-reload` recipe. Keep the selected framework and tool choices when you replace Notes with the first product feature.

For a team starter, add its absolute checkout or subtree and full commit to both commands.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION" --template "$TEMPLATE" --revision "$COMMIT"
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" starter --root "$DESTINATION" --template "$TEMPLATE" --revision "$COMMIT" --apply
```

Use absolute directories. The destination can be an empty folder, an unborn Git worktree, or a worktree on a single empty base commit. Preview reports the template tree, file count, lockfiles, CI, skills and native checks. Apply copies the selected files into the destination and keeps its Git identity. It uses hard links from private staging in the destination's parent. If interrupted, repeat the same command with the same plugin version or team template revision. Matching files are reused and conflicting edits are preserved. Choose a fresh destination if the existing files have diverged.

This importer supports regular and executable files, up to 16,000 files and 256 MiB. For a starter with symlinks, submodules, LFS objects, or its own generator, use its maintained generation command and reviewed version, then resume here. Keep the generator's framework, package manager and lockfile.

## Record the project and first task

1. Complete [guided setup](setup.md#open-guided-setup) in the selected root. The panel opens a preview. After confirmation, run `setup --root ABS` again. Check that the saved configuration matches the choices and `profile.state` is `existing`. If setup is pending, report the missing step and keep unconfirmed settings unchanged.
2. After setup, record the chosen stack, component paths, ownership boundaries and native checks in the new `.umpire/project.md`. Preserve existing team guidance and check the saved file. Run `native-checks --root ABS_COMPONENT` for each affected component. If a manifest arrives later, preview setup again and review `profileRefresh.additions`.
3. Before implementing the request, [record the local tasks](daily-workflows.md#record-local-work). Local drafts work even while shared setup is pending. Keep the same IDs through verification. A setup-only request ends without creating example work.

## Verify the first change

For a standalone directory, run the native check for the first observable outcome and record the result on the local task. Leave Git and remote checks pending until requested.

For Git delivery, establish the intended base. An empty default-branch commit lets the first PR contain the starter itself. A team with a reviewed seed commit can use that as its base. Publishing the initial base to a named remote needs the team's authorization. A local-only project can complete the product check with its local base.

1. Define an observable criterion. For a web app, save an item and reload the page. For a CLI or API, write a unique value and read it from a fresh process. Choose the project's native acceptance suite and register its driver in the [existing profile](executable-verification.md#register-a-project-recipe). Use the normal [web review](../../verify/SKILL.md) for browser-visible changes.
2. Commit the change on its delivery branch. Use a clean second clone at that commit and install dependencies with the starter's frozen lockfile. Exercise the saved recipe through its real product entry point. Confirm that a deliberate regression fails the same check and that the restored revision passes.
3. For an offline first change, record a revision-bound local observation with the command below. Set the environment option when the project's driver reports an environment. The base must be an ancestor with a different tree. The profile and driver must be committed and the checkout must be clean before and after the check.

```sh
bun "$UMPIRE_PLUGIN_ROOT/runtime/cli.js" probe-recipe --root "$CLONE" --base "$BASE_SHA" --recipe "$RECIPE" --expect "$EXPECTED"
```

The result records the base, head, tree, local outcome and observed provider evidence. A configured remote or CI file alone leaves hosted CI, pull request and deployment unobserved. Record the elapsed time from empty directory to first passing native check, the actual manual choices and whether dependencies and browsers were cached. For an appearance change, retain the images, viewport, baseline and diff and route the decision to the named reviewer.

## Hand off the pull request

For a selected GitHub target, verify the destination and base branch, enable delivery for this clone through setup, and check the host's capabilities. Use [tracked delivery](delivery.md) for a named issue or board. Use [standalone delivery](standalone-pr.md) for an explicitly requested direct PR. Reserve the branch and affected areas before starting shared work. Record the base before implementing the first change.

Freeze the criterion in the delivery run, execute `verify-recipe`, import the receipt and complete independent review at the final head. Reuse [native CI reports](executable-verification.md#reuse-native-test-and-visual-results) when the project's workflow provides them. Publish the authorized PR through the existing delivery procedure and read back the actual PR URL and head. Report human visual decisions and deployment only after observing them. Without an authorized remote, hand off the local commit and its verification result.
