# Notes workspace

This Nx workspace saves one note locally. The live app exercises the domain
feature, form, persistence adapter, and shared text validation. Replace the
Notes domain when you add the first product feature.

## Develop and verify

Use a Node.js version allowed by `engines` in `package.json`. Install the
dependencies and run the app from the workspace root.

```sh
npm ci
npm run dev
```

Run the full checks and install Chromium. Start the Notes journey in an
isolated Chromium context without a saved note. Save and reload in that
same context.

```sh
npm run check
npx --no-install playwright install chromium
npm run e2e
```

`npm run check` runs the formatter, comment check, and Nx's lint, typecheck,
test, and build targets. Fix formatting with `npm run format`. Use
`npx --no-install nx graph` to inspect dependencies and
`npx --no-install nx show project notes --json` to read resolved tasks.
For a known comparison, run the comment check before the affected targets.

```sh
npm run lint:comments &&
npx --no-install nx affected -t lint typecheck test build --base="$BASE_SHA" --head="$HEAD_SHA"
```

Run the Notes browser target when its app or dependencies are affected.

## Project layout

| Path                                  | Owns                                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------- |
| `apps/notes`                          | Web entry point, styles, and wiring                                                     |
| `libs/domains/notes/feature-notes`    | Save flow and status text below the form. Preserve the previous saved value on failure. |
| `libs/domains/notes/data-access`      | Typed browser persistence                                                               |
| `libs/domains/notes/ui-kit-note-form` | Visible Note label associated with the textarea, then Save note in keyboard order.      |
| `libs/shared/util-note-text`          | Note text normalization                                                                 |
| `apps/notes-e2e`                      | Save and reload journey                                                                 |

Use kebab-case names, public entry points, and the existing Nx layer and scope
tags. Follow [AGENTS.md](AGENTS.md) when extending the workspace.

## Umpire setup

Use Umpire setup at the project root to select the tracker and review policy.
The [profile](.umpire/project.md) and [verification skill](.agents/skills/verify-notes/SKILL.md)
already select the native checks. Choose the Codex agents in setup if your
host uses them. Claude Code loads agents from the Umpire plugin.
