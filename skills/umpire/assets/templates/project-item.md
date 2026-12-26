# Project item contract

Use this checklist when you add or update a project item. Keep acceptance criteria and evidence on the issue, pull request, project or milestone that owns them. Link that record from the item.

| Metadata              | Required value / verification                                                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project               | Identify the project the user selected by its owner, number, node ID and URL.                                                                                                 |
| Content               | Record the URL and content ID of the issue or pull request in the selected repository. Reuse its existing project membership.                                                 |
| Item                  | Read back the project item by its returned ID. Verify project ID, content ID, repository and issue or PR number.                                                              |
| Status                | Use the existing field option mapped to the acceptance gate. For incomplete intake use the mapped Backlog option. If absent, record missing requirements on the source issue. |
| Priority              | Use the confirmed Project priority mapping. Without one, preserve priority until the operator selects an option or approves a reusable mapping. Explain each change.          |
| Milestone             | Set the milestone on the issue or pull request. Examine its title, URL and the exit criteria this work covers.                                                                |
| Owner / labels        | Use the metadata from the repository. Claim the item when work starts. Respect other active owners.                                                                           |
| Parent / dependencies | Link the issue relationships and supporting evidence. Link each pull request to its issue and delivery parent.                                                                |
| Evidence              | Link the evidence on the source record. Keep an item in review after child integration until the parent reaches main.                                                         |

Discover field IDs and options and paginate membership before writes. If no existing field and option map to the intended value, keep that value on the source record. Explain where to find it. Never create a replacement field.

Do not create a separate schema. Read back membership and each changed field. Draft notes must become duplicate-checked real issues with complete readiness contracts before implementation. Archive/delete is not routine reconciliation.
