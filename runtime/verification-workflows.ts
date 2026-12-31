import { parse } from "yaml";
import { z } from "zod";

const defaults = z
	.object({
		run: z.object({ "working-directory": z.string().optional() }).optional(),
	})
	.optional();
const workflow = z.object({
	defaults,
	env: z.unknown().optional(),
	jobs: z.record(
		z.string(),
		z.object({
			defaults,
			env: z.unknown().optional(),
			"runs-on": z.unknown(),
			steps: z
				.array(
					z.object({
						env: z.unknown().optional(),
						if: z.unknown().optional(),
						run: z.string().optional(),
						"working-directory": z.string().optional(),
					}),
				)
				.max(256)
				.optional(),
			strategy: z.unknown().optional(),
		}),
	),
});

export function parseWorkflow(source: string) {
	return workflow.safeParse(
		parse(source, { maxAliasCount: 0, uniqueKeys: true }),
	);
}
export const standaloneCheck =
	/^(?:(?:python3? -m )?pytest|python3? -m unittest(?: discover)?|cargo test(?: --locked)?|go test \.\/\.\.\.|swift test|dotnet test|bun x --no-install playwright test|npx --no-install playwright test|node --test|bun test)$/;
