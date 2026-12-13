import type { dashboardSummary } from "@umpire/contracts/dashboard-model";
import {
	type SyncSettings,
	syncStage,
} from "@umpire/contracts/tracking-target";
import type { z } from "zod";
import { element, node } from "./dashboard-board.ts";
import { populateSyncModes } from "./sync-options.ts";
import { stageLabels } from "./widget-metadata.ts";

type Configuration = NonNullable<
	z.infer<typeof dashboardSummary>["data"]["sync"]
>;
const stages = syncStage.options;

export function syncSettingsDialog(
	save: (settings: SyncSettings) => Promise<void>,
) {
	const trigger = element<HTMLButtonElement>("sync-settings-open");
	const dialog = element<HTMLDialogElement>("sync-settings");
	const mode = element<HTMLSelectElement>("sync-mode");
	populateSyncModes(mode);
	const destination = element<HTMLSelectElement>("sync-destination");
	const mappings = element<HTMLFieldSetElement>("sync-mappings");
	const submit = element<HTMLButtonElement>("sync-save");
	const cancel = element<HTMLButtonElement>("sync-cancel");
	const status = element("sync-settings-status");
	let config: Configuration | undefined;
	let openedConfig: Configuration | undefined;
	let version = 0;
	const inputs = stages.map((stage) => {
		const label = node("label", stageLabels[stage], "form-field");
		const input = node("input");
		input.maxLength = 100;
		label.append(input);
		mappings.append(label);
		return input;
	});
	function fields(reset = false) {
		const selected = openedConfig?.destinations.find(
			(entry) => entry.key === destination.value,
		);
		element("sync-destination-field").hidden = mode.value === "off";
		mappings.hidden =
			mode.value === "off" ||
			!selected ||
			(selected.key.startsWith("github:") && !selected.githubProject);
		submit.disabled = mode.value !== "off" && !selected;
		if (reset) {
			inputs.forEach((input, i) => {
				input.value =
					selected?.key === openedConfig?.settings.destination &&
					selected?.githubProject === openedConfig?.settings.githubProject
						? (openedConfig?.settings.stages?.[stages[i]] ?? "")
						: "";
			});
		}
	}
	trigger.addEventListener("click", () => {
		if (!config) return;
		openedConfig = config;
		mode.value = config.settings.mode;
		destination.replaceChildren(
			...(config.destinations.length > 1
				? [new Option("Choose a destination", "")]
				: []),
			...config.destinations.map(
				({ key, label, githubProject }) =>
					new Option(
						githubProject ? `${label} · ${githubProject}` : label,
						key,
					),
			),
		);
		if (config.settings.destination)
			destination.value = config.settings.destination;
		for (const option of mode.options)
			option.disabled =
				option.value !== "off" && config.destinations.length === 0;
		fields(true);
		status.textContent = config.unavailable
			? "Could not read the project's destinations. You can turn sync off or check the project configuration."
			: config.destinations.length
				? ""
				: "Configure a Jira project or GitHub repository in setup to enable sync.";
		dialog.showModal();
		mode.focus();
	});
	mode.addEventListener("change", () => fields());
	destination.addEventListener("change", () => fields(true));
	cancel.addEventListener("click", () => dialog.close());
	dialog.addEventListener("cancel", (event) => {
		if (cancel.disabled) event.preventDefault();
	});
	submit.addEventListener("click", async () => {
		if (!openedConfig || submit.disabled) return;
		const selected = openedConfig.destinations.find(
			(entry) => entry.key === destination.value,
		);
		const next: SyncSettings = { mode: mode.value as SyncSettings["mode"] };
		if (next.mode !== "off" && selected) {
			next.destination = selected.key;
			if (selected.githubProject) next.githubProject = selected.githubProject;
			if (!mappings.hidden) {
				const values = Object.fromEntries(
					stages.flatMap((stage, i) => {
						const value = inputs[i].value.trim();
						return value ? [[stage, value]] : [];
					}),
				);
				if (Object.keys(values).length) next.stages = values;
			}
		}
		const opened = version;
		submit.disabled = cancel.disabled = true;
		status.textContent = "Saving sync settings…";
		try {
			await save(next);
			if (version === opened) dialog.close();
		} catch (error) {
			if (version === opened)
				status.textContent =
					error instanceof Error
						? error.message
						: "Could not save sync settings.";
		} finally {
			if (version === opened) {
				cancel.disabled = false;
				fields();
			}
		}
	});
	return {
		reset() {
			version++;
			config = undefined;
			openedConfig = undefined;
			trigger.hidden = true;
			dialog.close();
			cancel.disabled = false;
		},
		update(value: Configuration | undefined, unavailable = false) {
			config = value;
			trigger.hidden = !value && !unavailable;
			trigger.disabled = unavailable;
			trigger.textContent = unavailable ? "Sync unavailable" : "Sync settings";
			trigger.ariaLabel = unavailable
				? "Sync settings unavailable"
				: "Sync settings";
			trigger.title = unavailable
				? "Check the Umpire configuration for this project."
				: "Sync settings";
		},
	};
}
