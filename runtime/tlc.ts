import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

export const tlaToolsVersion = "1.7.4";
export const tlcDigest =
	"936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88";

export function cachedTlcJar() {
	const override = process.env.XDG_CACHE_HOME ?? "";
	const cache = isAbsolute(override)
		? override
		: process.platform === "darwin"
			? join(homedir(), "Library", "Caches")
			: join(homedir(), ".cache");
	return join(cache, "umpire", "formal", `tla2tools-${tlaToolsVersion}.jar`);
}
