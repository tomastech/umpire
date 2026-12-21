import { githubProjectPattern } from "@umpire/contracts/tracking-target";
import { z } from "zod";
import { TrackingError } from "./tracking-store.ts";

type GraphQL = (
	query: string,
	variables: Record<string, unknown>,
) => Promise<unknown>;
const id = z.string().min(1);
const option = z.object({ id, name: z.string().min(1) });
const projectSchema = z.object({
	closed: z.boolean(),
	field: z.object({
		__typename: z.literal("ProjectV2SingleSelectField"),
		id,
		name: z.literal("Status"),
		options: z.array(option),
	}),
	id,
	url: z.string(),
});
const member = z.object({
	id,
	isArchived: z.boolean(),
	project: z.object({ id }),
	value: z.unknown(),
});
const fieldValue = z.object({
	__typename: z.literal("ProjectV2ItemFieldSingleSelectValue"),
	field: z.object({ id }),
	name: z.string(),
	optionId: id,
});
const pageInfo = z.object({
	endCursor: id.nullable(),
	hasNextPage: z.boolean(),
});
const repositoryPage = z.object({
	__typename: z.literal("ProjectV2"),
	closed: z.literal(false),
	id,
	repositories: z.object({
		nodes: z.array(z.object({ nameWithOwner: id })),
		pageInfo,
	}),
	url: z.string(),
});
const contentPage = z.object({
	__typename: z.enum(["Issue", "PullRequest"]),
	id,
	number: z.number().int().positive(),
	projectItems: z.object({
		nodes: z.array(member),
		pageInfo,
	}),
	repository: z.object({ nameWithOwner: z.string() }),
});
const data = z.object({
	data: z.record(z.string(), z.unknown()),
	errors: z.never().optional(),
});

export function githubProjectStatus(url: string, query: GraphQL) {
	const match = githubProjectPattern.exec(url);
	if (!match) throw new TrackingError("Select a canonical GitHub Project URL.");
	const ownerType = url.startsWith("https://github.com/users/")
		? "user"
		: "organization";
	const owner = match[1];
	const number = Number(match[2]);

	async function destination(label: string) {
		const result = data.parse(
			await query(
				`query StageProject($login: String!, $number: Int!) {
				owner: ${ownerType}(login:$login) { projectV2(number:$number) {
					id url closed field(name:"Status") {
						__typename ... on ProjectV2SingleSelectField { id name options { id name } }
					}
				} }
			}`,
				{ login: owner, number },
			),
		);
		const parsed = z
			.object({ projectV2: projectSchema })
			.safeParse(result.data.owner);
		if (
			!parsed.success ||
			parsed.data.projectV2.url.toLowerCase() !== url.toLowerCase() ||
			parsed.data.projectV2.closed
		)
			throw new TrackingError(
				"GitHub did not confirm the selected open Project and its Status field.",
			);
		const project = parsed.data.projectV2;
		const options = project.field.options.filter(
			(option) => option.name === label,
		);
		if (options.length !== 1 || !options[0])
			throw new TrackingError(
				`The selected GitHub Project needs one Status option named "${label}". Check the stage mapping.`,
			);
		return { optionId: options[0].id, project };
	}

	async function requireLinkedRepository(projectId: string, repo: string) {
		const cursors = new Set<string>();
		let after: string | null = null;
		for (let page = 0; page < 100; page++) {
			const result = data.parse(
				await query(
					`query LinkedStageRepositories($project: ID!, $after: String) {
					node(id:$project) { __typename ... on ProjectV2 {
						id url closed repositories(first:100, after:$after) {
							nodes { nameWithOwner } pageInfo { hasNextPage endCursor }
						}
					} }
				}`,
					{ after, project: projectId },
				),
			);
			const project = repositoryPage.safeParse(result.data.node);
			if (
				!project.success ||
				project.data.id !== projectId ||
				project.data.url.toLowerCase() !== url.toLowerCase()
			)
				throw new TrackingError(
					"GitHub did not confirm the selected open Project while checking its linked repositories.",
				);
			const repositories = project.data.repositories;
			if (
				repositories.nodes.some(
					({ nameWithOwner }) =>
						nameWithOwner.toLowerCase() === repo.toLowerCase(),
				)
			)
				return;
			if (!repositories.pageInfo.hasNextPage)
				throw new TrackingError(
					"Link this repository to the selected GitHub Project before adding an issue or pull request.",
				);
			after = repositories.pageInfo.endCursor;
			if (!after || cursors.has(after)) break;
			cursors.add(after);
		}
		throw new TrackingError(
			"GitHub returned incomplete linked repositories for the selected Project.",
		);
	}

	async function membership(
		project: z.infer<typeof projectSchema>,
		repo: string,
		kind: "Issue" | "PullRequest",
		number: number,
		contentId: string,
	) {
		const cursors = new Set<string>();
		let after: string | null = null;
		let selected: z.infer<typeof member> | undefined;
		do {
			const result = data.parse(
				await query(
					`query StageMembership($content: ID!, $after: String) {
					node(id:$content) { __typename ... on ${kind} {
						id number repository { nameWithOwner }
						projectItems(first:100, after:$after, includeArchived:true) {
							pageInfo { hasNextPage endCursor }
							nodes { id isArchived project { id } value:fieldValueByName(name:"Status") {
								__typename ... on ProjectV2ItemFieldSingleSelectValue {
									optionId name field { ... on ProjectV2SingleSelectField { id } }
								}
							} }
						}
					} }
				}`,
					{ after, content: contentId },
				),
			);
			const content = contentPage.parse(result.data.node);
			if (
				content.__typename !== kind ||
				content.id !== contentId ||
				content.number !== number ||
				content.repository.nameWithOwner.toLowerCase() !== repo.toLowerCase()
			)
				throw new TrackingError(
					"GitHub Project content differs from the selected issue or pull request.",
				);
			for (const entry of content.projectItems.nodes) {
				if (entry.project.id !== project.id) continue;
				if (selected || entry.isArchived)
					throw new TrackingError(
						"The selected GitHub Project membership is archived or ambiguous.",
					);
				selected = entry;
			}
			const page = content.projectItems.pageInfo;
			if (!page.hasNextPage) break;
			if (!page.endCursor || cursors.has(page.endCursor))
				throw new TrackingError(
					"GitHub returned incomplete Project membership.",
				);
			after = page.endCursor;
			cursors.add(after);
		} while (after);
		if (!selected || selected.value === null)
			return { itemId: selected?.id, optionId: null, status: null };
		const value = fieldValue.parse(selected.value);
		if (
			value.field.id !== project.field.id ||
			!project.field.options.some(
				(option) => option.id === value.optionId && option.name === value.name,
			)
		)
			throw new TrackingError(
				"GitHub did not confirm the selected Status field value.",
			);
		return {
			itemId: selected.id,
			optionId: value.optionId,
			status: value.name,
		};
	}

	return {
		destination,
		async entry(
			repo: string,
			kind: "Issue" | "PullRequest",
			number: number,
			contentId: string,
			label: string,
		) {
			const { project, optionId } = await destination(label);
			const read = () => membership(project, repo, kind, number, contentId);
			const current = await read();
			return {
				status: current.status,
				async update(beforeDispatch?: () => void | Promise<void>) {
					const fresh = await read();
					if (
						fresh.itemId !== current.itemId ||
						(fresh.optionId !== optionId && fresh.optionId !== current.optionId)
					)
						throw new TrackingError(
							"GitHub Project membership or Status changed during sync. Read the item again.",
						);
					if (fresh.optionId === optionId) return;
					let itemId = fresh.itemId;
					if (!itemId) {
						await requireLinkedRepository(project.id, repo);
						await beforeDispatch?.();
						const result = data.parse(
							await query(
								`mutation AddStageItem($project: ID!, $content: ID!) {
								addProjectV2ItemById(input:{projectId:$project,contentId:$content}) { item { id } }
							}`,
								{ content: contentId, project: project.id },
							),
						);
						itemId = z
							.object({ item: z.object({ id }) })
							.parse(result.data.addProjectV2ItemById).item.id;
						const added = await read();
						if (added.itemId !== itemId)
							throw new TrackingError(
								"GitHub did not confirm the new Project membership.",
							);
						if (added.optionId === optionId) return;
						if (added.optionId !== null)
							throw new TrackingError(
								"GitHub set a different initial Project Status. Sync the item again to review it.",
							);
					}
					await beforeDispatch?.();
					const updated = data.parse(
						await query(
							`mutation UpdateStage($project: ID!, $item: ID!, $field: ID!, $option: String!) {
							updateProjectV2ItemFieldValue(input:{projectId:$project,itemId:$item,fieldId:$field,value:{singleSelectOptionId:$option}}) { projectV2Item { id } }
						}`,
							{
								field: project.field.id,
								item: itemId,
								option: optionId,
								project: project.id,
							},
						),
					);
					const returned = z
						.object({ projectV2Item: z.object({ id }) })
						.parse(updated.data.updateProjectV2ItemFieldValue);
					const observed = await read();
					if (
						returned.projectV2Item.id !== itemId ||
						observed.itemId !== itemId ||
						observed.optionId !== optionId
					)
						throw new TrackingError(
							"GitHub did not confirm the mapped Project Status.",
						);
				},
			};
		},
		identity: { number: match[2], owner, ownerType },
	};
}
