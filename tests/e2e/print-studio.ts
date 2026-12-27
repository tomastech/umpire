export const proof = "Prepare the colour proof";
export const description = "Check the registration marks against the proof.";
export const focusQuestion = "Did focus return to the proof task?";
export const searchQuestion = "Does the search field still contain “colour”?";
export const matchQuestion = "Can you see Prepare the colour proof?";
export const detailQuestion =
	"Does the description mention registration marks?";
export const searchTarget = {
	by: "role",
	name: "Search by title, key, assignee or label",
	role: "searchbox",
};
export const drawerTarget = { by: "testId", name: "task-description" };
export function dashboardSteps(name: string) {
	const taskTarget = { by: "testId", name };
	return [
		{
			action: { kind: "fill", target: searchTarget, value: "colour" },
			automated: "browser",
			id: "filter",
			instruction: "Search for colour.",
			observations: [
				{
					check: "visible",
					human: "review",
					id: "match",
					question: matchQuestion,
					target: taskTarget,
				},
			],
			recovery: "Clear the search and try again.",
		},
		{
			action: { kind: "click", target: taskTarget },
			automated: "browser",
			id: "open",
			instruction: "Open Prepare the colour proof.",
			observations: [
				{
					check: "text",
					expected: description,
					human: "review",
					id: "description",
					question: detailQuestion,
					target: drawerTarget,
				},
			],
			recovery: "Return to the filtered board.",
		},
		{
			action: { key: "Escape", kind: "press" },
			automated: "browser",
			id: "close",
			instruction: "Press Escape to close the task.",
			observations: [
				{
					check: "focused",
					human: "review",
					id: "focus",
					question: focusQuestion,
					target: taskTarget,
				},
				{
					check: "value",
					expected: "colour",
					human: "review",
					id: "search",
					question: searchQuestion,
					target: searchTarget,
				},
			],
			recovery: "Reopen the proof task and press Escape.",
		},
	];
}

export function printPlan(
	title: string,
	origin: string,
	head: string,
	fixture: string,
	steps: unknown[],
) {
	return {
		base: "a".repeat(head.length),
		criteria: [
			{
				authority: "agent",
				description: "Exercise the browser journey",
				id: "browser",
				required: true,
			},
			{
				authority: "human",
				description: "Inspect the highlighted results",
				id: "review",
				required: true,
			},
		],
		environment: "chromium",
		fixture,
		head,
		journeys: [{ id: "pilot", route: "/", steps, test: title }],
		preview: { build: head, origin },
		pullRequest: 3,
		repo: "example/print-studio",
		role: "Design",
		schemaVersion: 1,
	};
}
