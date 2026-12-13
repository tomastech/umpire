import nx from "@nx/eslint-plugin";
import parser from "@typescript-eslint/parser";
import noCodeComments from "./skills/umpire/assets/workspace-web/scripts/no-code-comments.mjs";

const starterSources = [
	"skills/umpire/assets/workspace*/**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}",
	"skills/verify/assets/playwright-recipe.mjs",
];

const rule = [
	"error",
	{
		allow: ["^(?:\\.\\./)+package\\.json$"],
		depConstraints: [
			{
				onlyDependOnLibsWithTags: ["scope:umpire", "scope:shared", "scope:app"],
				sourceTag: "scope:app",
			},
			{
				onlyDependOnLibsWithTags: ["scope:umpire", "scope:shared"],
				sourceTag: "scope:umpire",
			},
			{
				onlyDependOnLibsWithTags: ["scope:shared"],
				sourceTag: "scope:shared",
			},
			{
				onlyDependOnLibsWithTags: ["type:feature", "type:ui", "type:util"],
				sourceTag: "type:app",
			},
			{
				onlyDependOnLibsWithTags: ["type:feature", "type:util"],
				sourceTag: "type:feature",
			},
			{
				onlyDependOnLibsWithTags: ["type:ui", "type:util"],
				sourceTag: "type:ui",
			},
			{ onlyDependOnLibsWithTags: ["type:util"], sourceTag: "type:util" },
		],
	},
];
export default [
	{
		ignores: [
			"**/.well-known/**",
			"**/.workflow*/**",
			"**/node_modules/**",
			"**/dist/**",
		],
	},
	{
		files: ["**/*.{js,mjs,ts}"],
		ignores: starterSources,
		languageOptions: { parser },
		plugins: { "@nx": nx },
		rules: { "@nx/enforce-module-boundaries": rule },
	},
	{
		files: ["tests/e2e/**/*.ts"],
		rules: {
			"@nx/enforce-module-boundaries": [
				"error",
				{
					...rule[1],
					allow: [
						...rule[1].allow,
						"^\\.\\./\\.\\./scripts/(browser_helpers|preview-dashboard)\\.mjs$",
						"^\\.\\./\\.\\./skills/umpire/assets/screenshot-viewports\\.json$",
					],
				},
			],
		},
	},
	{
		files: starterSources,
		languageOptions: {
			parser,
			parserOptions: { ecmaFeatures: { jsx: true } },
		},
		linterOptions: { noInlineConfig: true },
		plugins: { umpire: { rules: { "no-code-comments": noCodeComments } } },
		rules: { "umpire/no-code-comments": "error" },
	},
];
