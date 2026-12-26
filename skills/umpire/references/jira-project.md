# Choose a Jira project

Offer **Link an existing project**, **Create a new project** and **Choose later**. **Choose later** finishes setup with local tasks and preserves a saved destination. If no destination exists, leave the site and project key blank and keep sync Off. Jira sign-in and ACLI are optional until you link a project. Reopen setup to link one later. Before discovery or creation, run `acli jira auth status` and show the active site. If sign-in is due, let the user run `acli jira auth login` and check the site again.

## Link an existing project

Run `acli jira project list --paginate --json`. Present project names with keys in a single-select. If the list exceeds the picker capacity, offer a name or key filter. In chat, offer filtering before numbering the name and key pairs. Accept a displayed index or unique name. Ask for the key if a name repeats. A supplied key can go directly to the setup preview.

When the list is empty or has no matching project, offer **Create a new project** or **Choose later**. If discovery fails, show the error and offer to retry or continue locally.

## Create a new project

Ask for a name and check the suggested key against the selected site's project list. Treat availability as unverified until the site confirms the key. If the key is in use, offer to link that project or choose another key. For a standalone software sandbox, offer Jira Software Kanban with the signed-in user as lead. Honor the user's template and lead selection. Preview the name, key, active site, template and lead before creation.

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

Run `acli jira project create --from-json FILE` once. Remove the temporary file. After a timeout, lost response or missing project ID, run `acli jira project view --key KEY --json`. Verify the site, key and intended project before linking. Never retry creation while its outcome is unknown. If creation fails, keep the workspace local and offer another selection. Creation requires project creation permission.

## Save the selection

Append `--jira-site TEAM.atlassian.net --jira-project KEY` to the setup preview. Check `config.destinations.jira`, then repeat the confirmed command with `--apply`. Setup verifies the site and project key through ACLI. Read the configuration again with `setup --root ABS`. Saving a destination alone sends no records. With Manual, select one record per sync. With Automatic, eligible later changes trigger sync.

For the company-managed Kanban template above, include `--open-status Backlog` when saving the destination. Other workflows can supply their own `--open-status` and `--closed-status` names for explicit reopen and close operations. Reusing a saved project keeps its existing status mappings.
