# Product workspace

Run `npm ci` and `npm test` from the workspace root. Try the example with
`npm start --workspace @workspace/example-cli -- Ada`. Replace the example
packages with the first product slice when you choose its stack.

| Path                            | Owns                                                                |
| ------------------------------- | ------------------------------------------------------------------- |
| `apps/<app>`                    | A deployable shell for a web UI, API, worker, CLI, or native app    |
| `libs/domains/<domain>/<layer>` | Features, state and data access, UI, and domain contracts           |
| `libs/shared/<capability>`      | Reusable capabilities with several consumers                        |
| `infra/<service>`               | Shared deployment, database, and service configuration, when needed |

Use kebab-case. Name feature libraries `feature-<name>` and presentational
libraries `ui-kit-<name>`. Keep implementation private behind each library's
public entry point. Declare workspace dependencies in each consumer's manifest.
Keep app shells focused on composition and platform integration. Put business
behavior in the owning domain. Add a shared library when several domains need
the same capability.

Record the stack used by each deployment surface in the project guide. Extend
the established web, macOS, Windows, or service stack within its scope. An API
can use its native runtime alongside a web UI. Agree on a migration and its
scope before adding a competing framework for an existing surface.

## Add Nx when the team needs it

Install an exact, reviewed Nx version with `npm install -D -E nx@VERSION`.
The workspace packages and their `scope:` and `type:` tags are ready for discovery.

```sh
npx --no-install nx graph
npx --no-install nx show project @workspace/example-cli --json
npx --no-install nx run-many -t test
npx --no-install nx affected -t test --base="$BASE_SHA" --head="$HEAD_SHA"
```

Use the workspace's actual comparison commits. As the workspace grows, connect
its native lint target to the `@nx/enforce-module-boundaries` ESLint rule and enforce its scope and
layer policies. Add shared inputs and task outputs when introducing cacheable
targets. Keep stateful or environment-dependent tasks uncached until their
inputs are modeled.
