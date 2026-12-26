# Notes project profile

Follow the workspace's [instructions](../AGENTS.md) and [README](../README.md).

| Component                             | Responsibilities                     | Verification                   |
| ------------------------------------- | ------------------------------------ | ------------------------------ |
| `apps/notes`                          | Web startup and composition          | Build and type check           |
| `libs/domains/notes/feature-notes`    | Notes coordination and user feedback | Unit and browser tests         |
| `libs/domains/notes/data-access`      | Notes persistence                    | Unit and browser tests         |
| `libs/domains/notes/ui-kit-note-form` | Accessible note editing              | Boundary lint and browser test |
| `libs/shared/util-note-text`          | Shared note text validation          | Unit and affected tests        |
| `apps/notes-e2e`                      | Browser journeys                     | `nx run notes-e2e:e2e`         |

For browser work, plan verification in `apps/notes-e2e` and use its
`apps/notes-e2e/src/notes.spec.ts` journey through the Notes app. The
`notes-reload` recipe saves a note and reloads in the same isolated Chromium
context. Verify the **Note** textbox value and **Saved note** region both
show the normalized saved text. Expect `1/1 browser checks passed on the first attempt`
in `chromium`. The project runner starts and stops the app.

```umpire-recipes
[{ "id": "notes-reload", "driver": "scripts/verify-notes.mjs" }]
```

```umpire-native
{
  "graphInputsReviewed": true,
  "consumers": [
    {
      "project": "notes-e2e",
      "target": "e2e",
      "covers": ["apps/notes-e2e/src/notes.spec.ts"]
    }
  ]
}
```

Recheck the consumer mapping after an input, target, or project dependency
changes. Run full native checks if the base, head, target inputs or consumer
graph cannot be verified.
