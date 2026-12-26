# Project architecture and stack selection

Use this guide when creating a workspace, adding a deployable app, or deciding
where to put a feature, library, or service. Read the repository's architecture
decisions, instructions, manifests and build targets. Use examples from sibling
components for the same deployment target in the active build graph. Preserve
existing paths, stack and dependency rules. Apply these defaults to new projects
and to gaps named in the requested change. Move existing components only
within an agreed migration.

## Choose the stack for the deployment surface

Determine which surface the change serves and which component owns it. Look
at the stack used by maintained siblings on that surface. Use that framework,
package manager, generator, and test tools for the new component. In a
repository that already uses several frameworks on one surface, follow the
owner's current architecture decision. Resolve conflicting evidence with the
owner before choosing a framework.

| Existing project and requested addition                | Decision                                                                                                                                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Two Angular web apps, one more web app                 | Use Angular and the workspace's Angular generator and tooling.                                                                                                                             |
| React web apps, another web feature or app             | Use React and follow the repository's routing, state, and component conventions.                                                                                                           |
| Swift macOS app, another macOS app                     | Reuse the Swift stack. A Tauri app for that same surface needs an explicit architecture decision.                                                                                          |
| Web apps, a first macOS app or standalone API          | Choose the native or service stack with the team. Keep its build and runtime separate. Share only versioned or owner-approved inputs, outputs and error types consumed across deployments. |
| Web and API apps, database schema or deployment config | Keep service-owned migrations with the service. Put shared provisioning under infrastructure.                                                                                              |

For a first surface, establish its stack from the product requirements and
record the decision in the project guide. A new framework competing on an
established surface requires an explicit decision that names the reason,
affected ownership, and coexistence or migration scope. Before generating
code or adding dependencies, record the selected surface, stack, owner, and
target paths in the plan.

## Place and name the new code

```text
apps/
  customer-portal/                       # Web composition and startup
  admin-console/                         # Another web deployment
  billing-api/                           # Service entry point and deployment
  desktop-macos/                         # macOS entry point
libs/
  domains/billing/
    shell/                               # Route or domain composition
    feature-invoices/                    # Invoicing use case
    data-access/                         # Domain state and persistence adapters
    ui-kit-invoice-table/                # Presentation
    util/                                # Domain models and pure helpers
  shared/
    ui-kit-design-system/                # Cross-domain UI primitives
    util-http/                           # Cross-domain HTTP helpers
    testing/                            # Shared test support
infra/
  database/                             # Shared provisioning and configuration
```

Use kebab-case paths and follow existing project naming rules. Check for
duplicate names in the workspace graph and manifests. Limit app shells to
bootstrap, routing, environment wiring and domain composition. Keep business
logic in the domain. Before extracting a library, name the separate owner,
enforced dependency rule or existing consumer that requires the boundary.
Keep single-use code in its owning library. Put feature tests beside their
code and give cross-app journeys an explicit owner.

Expose each library's supported API through one public entry point such as
`src/index.ts` and its package exports or configured TypeScript alias. Import
that entry point across projects. Keep data-access independent of UI. Keep
shared libraries independent of apps and domains. Use an agreed public
contract, a service API, or route parameters across domains. Register the
dependency with the workspace so the graph can include its consumers.

## Apply the Angular example

Keep bootstrap, `app.config.ts`, top-level routes and environment wiring in
the app shell. Use standalone components, Signals and the functional APIs
supported by the installed Angular version.

| Library       | Responsibility                                                                                                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shell`       | Export routes, lazy-load features, and provide domain-scoped state. Scope state to the shell component if it must reset on exit. Angular route injectors can persist after navigation. |
| `feature-*`   | Coordinate the use case. Read state, bind it to the view, and translate user events into commands.                                                                                     |
| `data-access` | Own HTTP, DTO mapping, and state. Expose read-only signals and commands. Follow the workspace's state convention, such as NgRx SignalStore when adopted.                               |
| `ui-kit-*`    | Present data with signal inputs, computed values, and output events. Keep HTTP and stores in the owning layers.                                                                        |
| `util`        | Hold models and pure functions. Keep Angular templates and components out of this layer.                                                                                               |

For a React app, use the same ownership and layer rules with its established
router, hooks and state tools. For a service or native app, use the
language's native module and build conventions with the same app, domain,
and shared ownership.

## Work with an existing Nx workspace

Use the repository's package manager and local Nx binary. Read `nx.json`,
the lockfile, project configuration, package scripts, and boundary lint rules.
Use a repository generator when defined. Otherwise select a locally installed
Nx generator. Preview its output with a dry run. Verify the project name,
path, tags, public entry point and declared dependencies before generation.

Use `nx show project PROJECT --json` for resolved targets, including targets
inferred by plugins. Inspect `nx graph` for project boundaries and dependents.
Inspect the task graph with `nx run-many -t TARGET --graph=stdout` when
ordering or CI inputs matter. Run the workspace's applicable lint, build,
test, and end-to-end targets through Nx. Use
`nx affected -t TARGET --base="$BASE_SHA" --head="$HEAD_SHA"`
with the project's actual comparison commits and
[native verification procedure](daily-workflows.md#resolve-native-checks-for-an-affected-component).
If the comparison commits, global inputs or consumer graph cannot be verified,
run the workspace's full required targets without affected filtering. Keep
release and CI decisions in the existing workflow.

Follow existing tags and enforcement. For a newly adopted workspace, give
each project `scope:<domain>` (or `scope:app` / `scope:shared`) and
`type:<layer>`. Configure both dimensions in the ESLint rule
`@nx/enforce-module-boundaries`.
Allow each domain to consume itself and shared capabilities. List any
approved cross-domain contract explicitly. Shared scope can depend on shared
scope. Apps compose shells, public feature entry points, and approved bootstrap dependencies. Shells can
compose features, data-access, UI and util. Features can use UI, data-access
and util. UI can use UI and util. Data-access can use data-access and util.
Util can use util. Scope test support to test entry points. Run the existing
boundary lint target when adding an import or project.

Register non-JavaScript deployables with the team's Nx plugin or
`project.json` targets that call native commands from the component
directory. Model dependencies that Nx cannot infer. Use native boundary
checks for those languages. Check the resolved project and affected graphs
before relying on Nx to select their tasks.
