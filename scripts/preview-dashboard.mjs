import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { startBrowserDashboard } from "@umpire/dashboard-server";

export function startDashboardPreview({
	project = process.cwd(),
	port = 4173,
	runtimeDirectory = fileURLToPath(
		new URL("../dist/plugin/runtime/", import.meta.url),
	),
} = {}) {
	return startBrowserDashboard({ port, project, runtimeDirectory });
}

if (import.meta.main) {
	const { values } = parseArgs({
		options: { port: { type: "string" }, project: { type: "string" } },
	});
	const preview = await startDashboardPreview(values);
	console.log(`Umpire dashboard: ${preview.url}`);
	for (const signal of ["SIGTERM", "SIGINT"])
		process.once(signal, () => void preview.close());
}
