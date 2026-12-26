# Intake and backlog management

Use intake to plan projects and milestones, add or update issues, split work and set priorities. Use it to assess issues, repair dependencies and record gaps that delivery reveals. Apply metadata-only changes from the verified primary checkout. Use delivery for requested committed plan changes.

## Select and inspect

Follow [project and scope selection](select-project.md) before mutation. Resolve the repository, project, mode, intended outcome, and limits. For an explicit existing item, use [named-target discovery](github-discovery.md#inspect-a-named-target) and read its applicable scope and dependencies. For new work or board selection, read the project description or README, all milestones, and every page of project items. Check applicable issues, comments, parents, dependencies and linked pull requests.

Linking a Jira or GitHub project saves a destination. Keep the dashboard and local task/PR inventory local. Discovery is read-only, including duplicate matches, dependencies and work from other teams. Before creating a local placeholder, binding, reserving, assigning, adding project membership or editing an existing record, establish the operator’s selection. A request such as “work on SHOP-42” selects that issue in the verified site and project. For a group or a filter such as “the team's bugs”, show the concrete keys and obtain a selection before acting. Carry that selection through the requested work. Keep already assigned work with its current assignee until an explicit handoff.

For automatic selection in a requested delivery run, use the [operator candidate query](github-discovery.md#inspect-project-issues-and-pull-requests). Apply the same scope rule to every iteration and backlog fallback. When a duplicate belongs to another person, show its reference and ask whether to work on it. A match alone authorizes neither adopting it nor creating a duplicate.

Inspect committed source and evidence when a duplicate, implementation status, prerequisite or acceptance claim depends on them. Search repository-wide for duplicates before you create a resource. A missing project entry is not a missing issue. Verify the selected clone and remote and run the enabled intake doctor before metadata writes. Record the run ID, repository, project, and intended target in the checkpoint. Open a source-bound run only when delivery needs an isolated checkout.

Follow the [coordination guide](coordination.md). Before task edits, acquire the issue claim. Before duplicate-sensitive creation or shared contract changes, acquire the applicable short intake, project or milestone claims. After you acquire the creation lock, repeat discovery. Another session can create the same issue, project, milestone, entry or parent pull request before you acquire the lock.

Inspect existing issue ownership before you change acceptance or priority. Contact its run rather than rewriting its active contract. Release short locks after verified writes. For authorized coordination, send the verified resource ID and URL only to runs that own overlapping work or an explicit dependency. When no issue exists yet, the intake lock protects creation. The new issue then gets its own claim for further edits.

Use the selected [project profile](project-profile.md) to find the product guide, labels, milestones, privacy constraints and acceptance owners. Examine current tracker membership, field options and parent relationships during discovery.

## Refine using canonical templates

| Resource                                        | Template and destination                                                                                                                                                                                                                                                                            |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project                                         | [Project](../assets/templates/project.md): description/README. Retain outcome IDs, repositories, scope and completion authority. Use the requested or policy-defined visibility. If neither specifies it, resolve Public or Private before creation. Private board does not hide repository issues. |
| Milestone                                       | [Milestone](../assets/templates/milestone.md): repository milestone description. Link outcome IDs, prerequisites, exits and evidence. Use dates from an explicit instruction or linked approved schedule. Resolve conflicts before changing dates.                                                  |
| Umbrella, implementation, bug or research issue | [Issue](../assets/templates/issue.md): real repository issue body, linked parent/sub-issue and native blocked-by relationships where supported. Umbrellas map child coverage and do not enter implementation.                                                                                       |
| Project entry                                   | Follow the [project item template](../assets/templates/project-item.md). Add the issue or pull request, or reuse its existing entry. Set the field values. Keep criteria on the linked record. Draft notes remain intake only.                                                                      |
| Claim, blocker, evidence or handoff             | [Checkpoint](../assets/templates/checkpoint.md): update the run's existing issue or pull request comment. Record evidence, not a second backlog.                                                                                                                                                    |

Select the repository template for the resource type. Preserve its required sections and add the corresponding Umpire contract fields once. Replace every instructional placeholder in actual resources. Give each task a specific result and measurable criteria with identifiers. Specify failure cases, the check, its pass threshold and the acceptance owner.

Link the milestone, parent, dependencies and evidence. Record explicit unknowns. A checklist of activities alone is insufficient. Group steps with one acceptance observation together. Create a child for each independently accepted outcome and map each child to its parent or milestone exit. Look for dependency cycles, contradictory scope, and orphan criteria. Keep incomplete scope in Backlog. If a missing HITL decision prevents the next permitted action, mark the task Blocked and record the decision and owner. Never mark the task Ready on an assumed answer.

For delivery alone, report a proposed follow-up without creating or adding a record. In an intake-then-delivery run, use duplicate-checked intake for an in-scope follow-up and add it to the selected project. Implement the follow-up only after checking story scope, run limits, readiness and reservation. Otherwise leave the issue in the backlog. An out-of-scope discovery does not authorize creating another project or broadening the current delivery. Explain the concrete proposed scope change and obtain the missing decision before dependent mutations.

## Apply and verify

Start the task in [local tracking](tracking.md) with `track create issue --local-only` so you can verify scope and claims before publication. Use the operator’s Git identity and leave the initial assignment to Umpire. To hand off a task after publication, follow the [assignment and adoption steps](tracking.md#sync-a-selected-record). Record the implementing chat in the private session field. Update the local record when it already has a binding. With the scope and claims verified, sync the selected records to the exact destination and read back their creator and assignee. Keep the local ID for offline work and the returned issue number for GitHub operations.

For a selected GitHub issue, look up the exact repository, issue kind and number. Reuse a matching binding. If none exists, create one local placeholder with `track create issue --local-only` using the verified number and bind it with `track bind ID --key NUMBER --target github --repo OWNER/REPO --root ABS`. The binding is read-only. Follow the [existing-record rule](tracking.md#manage-an-existing-record) before managing the issue, and use [sync review](tracking.md#sync-a-selected-record) for held details. Keep private session references out of issue text and checkpoints.

After you verify a newly created GitHub issue, [show its task card in the requesting chat](tracking.md#show-new-tasks-inline). Use the confirmed repository and issue number.

Use `gh project create/edit/link` for projects and `gh project item-add/item-edit` for membership and status. For a known project and verified issue or pull request node, use the exact membership claim in [coordination](coordination.md#ownership-and-atomic-claims). Reuse existing membership and read back the item ID before any field write. Put the project contract in its README or description. Use `gh project edit --readme` if the installed command supports it.

For project creation, read back identity, visibility, linked repository and contract before you add work. Do not delete resources, remove existing scope, or rewrite completed acceptance evidence as routine backlog grooming.

Write the resource first. Then set its milestone, parent and dependencies. Update project membership and fields, then read the changes back. Use native sub-issue and blocked-by relationships. Use documented textual links only when the provider lacks the relationship type. A permission or write failure leaves the relationship incomplete. REST issue IDs, issue numbers, GraphQL IDs and project item/field IDs differ.

If a relationship write fails, record incomplete metadata and keep the task out of Ready. Do not silently drop the dependency.

After every mutation, examine the returned resource and intended metadata. On timeout/failure inspect remote state first. Never blindly duplicate a project, milestone, issue, entry, pull request, or comment. Concurrent body edits require re-reading and preserving the new material. Changed acceptance criteria retain their change reason/history and invalidate affected evidence. Do not modify another active run's claimed contract without resolving ownership.

Apply [Acceptance gates](acceptance-gates.md) before Ready. Repeat intake for the requested story or milestone. Link the records you created or changed. Report exit criteria coverage, open decisions, dependencies and next eligible tasks.

In intake-then-delivery mode, proceed only with ready work under the same selected scope. For intake alone, report the backlog state and release the run's claims. Run [enrolled worktree closeout](reconciliation.md#opt-in-worktree-closeout) for a resumed intake run with an enrolled checkout. Closing/reopening milestones or the project requires the evidence specified for that transition.
