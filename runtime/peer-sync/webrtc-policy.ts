declare const UMPIRE_WEBRTC_FIXTURE: boolean;

export function privateIPv4(ip: string) {
	if (
		typeof UMPIRE_WEBRTC_FIXTURE !== "undefined" &&
		UMPIRE_WEBRTC_FIXTURE === true
	)
		return ip === "127.0.0.1";
	if (!/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(ip)) return false;
	const octets = ip.split(".").map(Number);
	const [first, second] = octets;
	return (
		octets.every((value) => value <= 255) &&
		(first === 10 ||
			(first === 172 && second >= 16 && second <= 31) ||
			(first === 192 && second === 168))
	);
}

export function pinnedAddress(address: string) {
	const parts =
		/^\/ip4\/([0-9.]+)\/udp\/([1-9]\d{0,4})\/webrtc-direct\/certhash\/(uEi[A-Za-z0-9_-]{44})\/p2p\/(12D3KooW[1-9A-HJ-NP-Za-km-z]{44})$/.exec(
			address,
		);
	if (!parts || !privateIPv4(parts[1]) || Number(parts[2]) > 65535)
		throw Error("Expected a pinned private WebRTC Direct address");
	return parts[4];
}
