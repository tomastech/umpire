import { requestWebRTC } from "@umpire/runtime/webrtc";
import { requestForwardedReview } from "@umpire/runtime/webrtc-forward";
import { mountReview } from "@umpire/widgets/sync-review";

const root = document.querySelector("main");
if (!root) throw Error("Missing viewer");
const invitation =
	/^#([a-f0-9]{64})(?:~([a-zA-Z0-9_-]{1,1400}))?(?:\.([a-f0-9]{24})\.([a-f0-9]{64})\.([a-f0-9]{64})\.(\d{13}))?$/.exec(
		location.hash,
	);
history.replaceState(null, "", location.pathname);
const pin = root.dataset.pin;
async function routes(): Promise<[string?, string?]> {
	const encoded = invitation?.[2];
	if (!pin && !encoded) return [];
	if (pin && encoded) {
		const digest = await crypto.subtle.digest(
			"SHA-256",
			new TextEncoder().encode(encoded),
		);
		if (
			Array.from(new Uint8Array(digest), (n) =>
				n.toString(16).padStart(2, "0"),
			).join("") === pin
		)
			return JSON.parse(
				atob(encoded.replaceAll("-", "+").replaceAll("_", "/")),
			);
	}
	throw Error("The review host changed. Request a fresh invitation.");
}
const fallback = root.dataset.fallback === "true";
async function exchange(value: unknown) {
	const [address, volunteer] = await routes();
	const body = JSON.stringify(value);
	let raw: string | undefined;
	if (address) {
		try {
			raw = await requestWebRTC(address, body);
		} catch {
			if (!fallback && !invitation?.[3])
				throw Error("No permitted route. Check the network and retry.");
		}
	}
	if (!raw && volunteer && invitation?.[3]) {
		const [, , , id, key, permit, expires] = invitation;
		try {
			raw = await requestForwardedReview(
				{ address: volunteer, expires: Number(expires), id, key, permit },
				body,
			);
		} catch {
			if (!fallback)
				throw Error(
					"The volunteer is unavailable. Ask the author to check the route.",
				);
		}
	}
	if (!raw && fallback) {
		const response = await fetch("/reply", {
			body,
			cache: "no-store",
			credentials: "omit",
			headers: { "Content-Type": "application/json" },
			method: "POST",
			redirect: "error",
			signal: AbortSignal.timeout(15000),
		});
		if (response.ok) raw = await response.text();
	}
	if (!raw || raw.length > 65536)
		throw Error("Review unavailable. Ask the author to check the invitation.");
	const result = JSON.parse(raw);
	if (!result || result.error)
		throw Error("Review unavailable. Check the link, session or expiry.");
	return result;
}
if (invitation)
	mountReview(root, exchange, invitation[1], Boolean(invitation[3]));
else
	root.textContent =
		"Open the full invitation from the author to review this task.";
