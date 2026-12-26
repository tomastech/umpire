# Product workspace

Run `npm ci` and `npm test` from the workspace root. Try the example with
`npm start --workspace @workspace/example-cli -- Ada`. Replace the example
packages only when implementing the requested product's first observable
outcome. Update dependent imports and checks together.

| Path                            | Owns                                                                |
| ------------------------------- | ------------------------------------------------------------------- |
| `apps/<app>`                    | A deployable shell for a web UI, API, worker, CLI, or native app    |
| `libs/domains/<domain>/<layer>` | Features, state and data access, UI, and domain contracts           |
| `libs/shared/<capability>`      | Capabilities consumed by at least two domains                       |
| `infra/<service>`               | Shared deployment, database, and service configuration, when needed |

Use kebab-case. Name feature libraries `feature-<name>` and presentational
libraries `ui-kit-<name>`. Keep implementation private behind each library's
public entry point. Declare workspace dependencies in each consumer's manifest.
Keep app shells focused on composition and platform integration. Put business
behavior in the owning domain. Extract shared code when at least two named
domains consume the same capability. Keep single-domain reuse in its domain.

Record the stack used by each deployment surface in the project guide. Extend
the established web, macOS, Windows, or service stack within its scope. An API
can use its native runtime alongside a web UI. Agree on a migration and its
scope before adding a competing framework for an existing surface.

## Add Nx after team approval

Install Nx only after the team selects Nx and approves the version and command.
Use `npm install -D -E nx@VERSION` with that exact version.
The workspace packages and their `scope:` and `type:` tags are ready for discovery.

```sh
npx --no-install nx graph
npx --no-install nx show project @workspace/example-cli --json
npx --no-install nx run-many -t test
npx --no-install nx affected -t test --base="$BASE_SHA" --head="$HEAD_SHA"
```

Set `BASE_SHA` and `HEAD_SHA` to the verified base and head of the change. If either is unknown, run all tests. When the workspace adopts Nx
and has a native lint target, enforce scope and layer policies in that target
with `@nx/enforce-module-boundaries`. Add shared inputs and task outputs for cacheable
targets. Keep stateful or environment-dependent tasks uncached until their
inputs are modeled.
