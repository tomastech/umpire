export const guides = [
	{
		art: "enter",
		command: "umpire setup --host unsloth",
		id: "hosts",
		size: [1080, 640],
	},
	{
		art: "tablet",
		id: "intake",
		size: [720, 456],
	},
	{
		art: "printworks",
		command: "umpire dashboard --port 0",
		id: "dashboard",
		size: [1152, 960],
	},
	{
		art: "release-globe",
		command:
			'umpire track create issue --local-only --root "$PWD" --title "Keep the owner filter"',
		id: "sync",
		size: [720, 364],
	},
	{
		art: "eye",
		command: 'umpire verify library --root "$PWD"',
		id: "verification",
		size: [1280, 908],
	},
	{
		art: "enter",
		command:
			'umpire verify auth setup --root "$PWD" --profile pilot/Editor --origin https://pilot.example',
		id: "profiles",
		size: [1280, 960],
	},
	{
		art: "eye",
		id: "reviews",
		size: [700, 260],
	},
	{
		art: "printworks",
		id: "delivery",
		size: [1080, 1160],
	},
	{
		art: "release-globe",
		command: "bun tests/e2e/peer-review-preview.ts",
		id: "guest",
		size: [850, 420],
	},
];
