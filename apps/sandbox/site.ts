import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { type Change, type Role, view } from "./views.ts";

declare const Bun: {
	serve(options: {
		development: boolean;
		fetch(request: Request): Promise<Response>;
		hostname: string;
		maxRequestBodySize: number;
		port: number;
	}): { port: number; stop(force: boolean): Promise<void> };
};

const desk = readFileSync(new URL("./assets/desk.png", import.meta.url));
export const build = createHash("sha256")
	.update(desk)
	.update(readFileSync(import.meta.filename))
	.update(readFileSync(new URL("./views.ts", import.meta.url)))
	.update(readFileSync(new URL("./styles.css", import.meta.url)))
	.update(readFileSync(new URL("./lake.svg", import.meta.url)))
	.digest("hex");

export function website(mode: Role | "production") {
	const prod = mode === "production";
	const role = prod ? "Editor" : mode;
	const state = { client: false, comment: false, preference: false, prod };
	const account = { pass: randomUUID(), user: `${randomUUID()}@example.test` };
	const cookie = `fn_${randomUUID()}`;
	let entry = "";
	let guest = "";
	let connect: (() => Promise<void>) | undefined;
	let session = "",
		challenge = "",
		pending: { change: Change; ticket: string } | undefined;
	let origin = "";
	const server = Bun.serve({
		development: false,
		async fetch(req) {
			const url = new URL(req.url);
			const path = url.pathname;
			const post = req.method === "POST";
			const browser = req.headers
				.get("cookie")
				?.split(/;\s*/)
				.find((x) => x.startsWith(`${cookie}=`))
				?.slice(cookie.length + 1);
			const signed = !!session && browser === session;
			const headers = {
				"Cache-Control": "no-store",
				"Content-Security-Policy":
					"default-src 'none'; img-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
				"Referrer-Policy": "same-origin",
				"X-Umpire-Build": build,
			};
			const page = (screen: string, status = 200, extra = {}) =>
				new Response(
					view(screen, { ...state, role: signed ? role : undefined, ...extra }),
					{
						headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
						status,
					},
				);
			const deny = () => page("denied", 403);
			function redirect(location: string, value?: string) {
				return new Response(null, {
					headers: {
						...headers,
						location,
						...(value !== undefined
							? {
									"Set-Cookie":
										cookie +
										"=" +
										value +
										"; HttpOnly; SameSite=Strict; Path=/" +
										(!value ? "; Max-Age=0" : ""),
								}
							: {}),
					},
					status: 303,
				});
			}
			if (
				url.origin !== origin ||
				req.headers.get("host") !== url.host ||
				url.search ||
				(!post && req.method !== "GET") ||
				(post && req.headers.get("origin") !== origin)
			)
				return deny();
			if (!post && path === "/assets/desk.png")
				return new Response(desk, {
					headers: { ...headers, "Content-Type": "image/png" },
				});
			if (!post && path === "/")
				return redirect(prod ? "/operator" : "/article");
			const form = () => req.formData().catch(() => undefined);
			if (!prod) {
				if (!post && path === entry) {
					entry = "";
					if (connect) {
						guest = randomUUID();
						return redirect("/article", guest);
					}
					if (!session) return deny();
					session = randomUUID();
					return redirect(role === "Reader" ? "/admin" : "/article", session);
				}
				if (guest && browser === guest && connect) {
					if (!post && path === "/article")
						return page("article", 200, { guest: true });
					if (post && path === "/enter") {
						const signIn = connect;
						connect = undefined;
						guest = "";
						try {
							await signIn();
						} catch {
							return deny();
						}
						if (!session) return deny();
						session = randomUUID();
						return redirect("/article", session);
					}
				}
				if (!post && ["/article", "/login", "/staged"].includes(path))
					return page(path.slice(1));
				if (post && path === "/session") {
					const data = await form();
					if (
						!data ||
						data.get("user") !== account.user ||
						data.get("pass") !== account.pass
					)
						return deny();
					session = randomUUID();
					return redirect(role === "Reader" ? "/admin" : "/article", session);
				}
			} else {
				if (!post && path === "/operator" && !signed) {
					challenge = "";
					return page("operator");
				}
				if (post && path === "/operator" && !signed) {
					challenge = randomUUID();
					return redirect("/challenge", challenge);
				}
				if (
					!post &&
					path === "/challenge" &&
					challenge &&
					browser === challenge
				)
					return page("challenge", 200, { ticket: challenge });
				if (post && path === "/mfa" && challenge && browser === challenge) {
					const ticket = (await form())?.get("ticket");
					if (!challenge || ticket !== challenge || browser !== challenge)
						return deny();
					challenge = "";
					pending = undefined;
					session = randomUUID();
					return redirect("/admin", session);
				}
			}
			if (!signed) return deny();
			if (!post && path === "/admin") {
				pending = undefined;
				return page("admin");
			}
			if (post && path === "/logout") {
				session = challenge = "";
				pending = undefined;
				return redirect(prod ? "/operator" : "/article", "");
			}
			if (!post || role !== "Editor") return deny();
			if (!prod && path === "/comment") {
				state.comment = true;
				return redirect("/article");
			}
			for (const name of ["preference", "client"] as const) {
				if (prod && path === `/request/${name}`) {
					pending = { change: name, ticket: randomUUID() };
					return page("confirm", 200, pending);
				}
				if (!prod && path === `/${name}`) {
					state[name] = !state[name];
					return redirect("/admin");
				}
			}
			if (prod && path === "/confirm" && pending) {
				const ticket = (await form())?.get("ticket");
				if (browser !== session || !pending || pending.ticket !== ticket)
					return deny();
				const { change } = pending;
				pending = undefined;
				state[change] = !state[change];
				return redirect("/admin");
			}
			return deny();
		},
		hostname: "127.0.0.1",
		maxRequestBodySize: 4096,
		port: 0,
	});
	origin = `http://127.0.0.1:${server.port}`;
	function invite(onSignIn?: () => Promise<void>) {
		if (prod || (!onSignIn && !session)) throw Error("No pilot to open.");
		connect = onSignIn;
		entry = `/open/${randomUUID()}`;
		return origin + entry;
	}
	return { account, invite, origin, stop: () => server.stop(true) };
}
