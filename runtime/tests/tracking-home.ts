import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach } from "node:test";

export function isolateTrackingHome() {
	let directory: string;
	const variables = ["UMPIRE_TRACKING_HOME", "XDG_STATE_HOME"];
	let previous: (string | undefined)[];
	beforeEach(async () => {
		previous = variables.map((name) => process.env[name]);
		directory = await mkdtemp(join(tmpdir(), "umpire-tracking-home-"));
		const tracking = join(directory, "tracking");
		await mkdir(tracking);
		process.env.UMPIRE_TRACKING_HOME = tracking;
		process.env.XDG_STATE_HOME = join(directory, "state");
	});
	afterEach(async () => {
		for (const [index, name] of variables.entries()) {
			const value = previous[index];
			if (value === undefined) delete process.env[name];
			else process.env[name] = value;
		}
		await rm(directory, { force: true, recursive: true });
	});
}
