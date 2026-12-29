import { fileURLToPath } from "node:url";

export function webRTCBinding() {
	return {
		name: "umpire-webrtc-binding",
		setup(build) {
			const options = build.config ?? build.initialOptions;
			options.define = { ...options.define, UMPIRE_WEBRTC_BUNDLED: "true" };
			const path = fileURLToPath(
				new URL("../runtime/peer-sync/webrtc-native.ts", import.meta.url),
			);
			build.onLoad(
				{
					filter:
						/[\\/]node-datachannel[\\/]dist[\\/]esm[\\/]lib[\\/]node-datachannel\.mjs$/,
				},
				() => ({
					contents: `import { verifiedWebRTCBinding } from ${JSON.stringify(path)}; export default verifiedWebRTCBinding();`,
					loader: "js",
				}),
			);
		},
	};
}
