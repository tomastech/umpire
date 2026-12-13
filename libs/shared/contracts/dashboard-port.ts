export function dashboardPort(value: string, ephemeral = false) {
	const port = Number(value);
	if (
		!/^[0-9]+$/.test(value) ||
		!Number.isSafeInteger(port) ||
		port < (ephemeral ? 0 : 1) ||
		port > 65535
	) {
		throw new Error("Select a valid dashboard port.");
	}
	return port;
}
