import { guides } from "./guides.mjs";
import { messages } from "./locales.mjs";

const pages = [
	{
		art: "printworks",
		id: "overview",
	},
	{
		art: "printworks",
		id: "watch",
	},
	{
		art: "enter",
		id: "quickstart",
		panel: "codex",
	},
	{
		art: "tablet",
		id: "examples",
		panel: "plan-example",
	},
	{
		art: "eye",
		id: "features",
	},
	{
		art: "release-globe",
		id: "architecture",
		panel: "map",
	},
	{
		art: "tablet",
		id: "verify",
		panel: "verify-example",
		section: "examples",
	},
	{
		art: "eye",
		id: "review",
		panel: "review-example",
		section: "examples",
	},
	{
		art: "printworks",
		id: "lifecycle",
		panel: "lifecycle",
		section: "architecture",
	},
	{
		art: "eye",
		id: "privacy",
	},
	{
		art: "enter",
		id: "terms",
	},
	{
		art: "release-globe",
		id: "license",
	},
];

export function pagesFor(lang) {
	const text = messages[lang];
	const value = (key) => {
		if (!text[key]) throw Error("Missing page text " + key);
		return text[key];
	};
	function metadata(id) {
		return {
			description: value(id + "Description"),
			lines: [value(id + "First"), value(id + "Last")],
		};
	}
	return [
		...pages.map((page) => ({
			...page,
			...metadata(page.id),
			title: value(page.id + "Title"),
		})),
		...guides.map(({ id, art, command, size }) => {
			const name = value(id === "guest" ? "navGuest" : id + "Name");
			return {
				art,
				id,
				name,
				panel: id,
				section: "features",
				size,
				title: `${name} | Umpire Docs`,
				...metadata(id),
				caption: value(id + "Caption"),
				example: command ?? value(id + "Example"),
				exampleTitle: value(id + "ExampleTitle"),
				recovery: value(id + "Recovery"),
				steps: [1, 2, 3, 4].map((number) => value(id + "Step" + number)),
			};
		}),
	];
}
