import { requestWebRTC } from "./webrtc.ts";
import {
	type ForwardRoute,
	prepareForwardedReview,
} from "./webrtc-forward-wire.ts";

export type { ForwardRoute };
export async function requestForwardedReview(
	route: ForwardRoute,
	json: string,
): Promise<string> {
	const { outbound, accept } = await prepareForwardedReview(route, json);
	return accept(await requestWebRTC(route.address, outbound));
}
