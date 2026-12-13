# Choose a Jira project

Show **Link an existing project**, **Create a new project** and **Choose later**. Choose later finishes setup with local tasks. In the setup panel, leave the site and project key blank and keep sync Off for a new project. Jira sign-in and ACLI are optional until you link a project. Reopen setup to link it later. Keep a saved destination when the user skips. Before discovery or creation, run `acli jira auth status` and show the active Jira site. If sign-in is due, let the user run `acli jira auth login` and check the active site again.

## Link an existing project

Run `acli jira project list --paginate --json`. Present the returned project names with their keys in a single-select. Let the user pick by name or number in hosts without a picker. For large lists, offer to narrow by name or key and show the matching choices. A supplied project key can go directly to the setup preview.

When the list is empty or has no matching project, offer **Create a new project** or **Choose later**. If discovery fails, show the error and offer to retry or continue locally.

## Create a new project

Ask for a name and suggest an available key. Preview the name, key, active site, template and lead before creation. A standalone software sandbox can use Jira Software Kanban and the signed-in user as lead. Use another template or lead when the user specifies one. If the key is already in use, offer to link that project or choose another key.

After the user confirms creation, recheck the active site and account. Write the confirmed values to a private temporary JSON file with a JSON serializer. For example, a Kanban project definition has this shape.

```json
{
	"name": "Example sandbox",
	"key": "EXSBX",
	"leadAccountEmail": "operator@example.com",
	"projectTypeKey": "software",
	"projectTemplateKey": "com.pyxis.greenhopper.jira:gh-simplified-kanban-classic"
}
```

Run `acli jira project create --from-json FILE` once. Remove the temporary file. If the result is uncertain, read back the exact key with `acli jira project view --key KEY --json` and confirm the intended project before linking. If creation fails, keep the workspace local and offer another selection. An account with project creation permission can complete this step.

## Save the selection

Append `--jira-site TEAM.atlassian.net --jira-project KEY` to the normal setup preview. Check the returned `config.destinations.jira`, then repeat the confirmed command with `--apply`. Setup verifies the site and project key through ACLI. Read the configuration again with `setup --root ABS`. Saving the destination keeps tasks local until the user selects them for sync.

For the company-managed Kanban template above, include `--open-status Backlog` when saving the destination. Other workflows can supply their own `--open-status` and `--closed-status` names for explicit reopen and close operations. Reusing a saved project keeps its existing status mappings.
