export function populateSyncModes(select: HTMLSelectElement) {
	select.replaceChildren(
		new Option("Off — keep work local", "off"),
		new Option("Manual — sync a selected task", "manual"),
		new Option("Automatic — sync each local change", "automatic"),
	);
}
