# Project item contract

Use this checklist when you add or update a project item. Keep acceptance criteria and evidence on the issue, pull request, project or milestone that owns them. Link that record from the item.

| Metadata              | Required value / verification                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Project               | Identify the project the user selected by its owner, number, node ID and URL.                                                 |
| Content               | Record the URL and content ID of the issue or pull request in the selected repository. Reuse its existing project membership. |
| Item                  | Record the project item ID returned by GitHub and verify it. Issue numbers and content IDs identify different records.        |
| Status                | Map the actual field option to the acceptance gate. Put incomplete intake work in Backlog.                                    |
| Priority              | Choose an existing option based on the milestone and its dependencies. Explain any priority change.                           |
| Milestone             | Set the milestone on the issue or pull request. Examine its title, URL and the exit criteria this work covers.                |
| Owner / labels        | Use the metadata from the repository. Claim the item when work starts. Respect other active owners.                           |
| Parent / dependencies | Link the issue relationships and supporting evidence. Link each pull request to its issue and delivery parent.                |
| Evidence              | Link the evidence on the source record. Keep an item in review after child integration until the parent reaches main.         |

Discover field IDs/options and paginate membership before writes. If the board has no suitable field, keep the information on the original record. Explain where to find it.

Do not create a separate schema. Read back membership and each changed field. Draft notes must become duplicate-checked real issues with complete readiness contracts before implementation. Archive/delete is not routine reconciliation.
