import { randomBytes } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { createServer } from "node:http";
import { isAbsolute } from "node:path";
import { guidedSetup } from "./guided-setup.ts";

export async function serveSetup(directory: string, html: string) {
	if (!isAbsolute(directory))
		throw new Error("Select an absolute project directory");
	const root = await realpath(directory);
	return serveLocalView("setup", html, (input) =>
		guidedSetup(root, input, "unavailable"),
	);
}

type ViewName = "setup" | "review";
type View = {
	capture: boolean;
	findings: boolean;
	respond: (input: unknown) => Promise<unknown>;
};
export type LocalViewGroup = { listener?: ReturnType<typeof listen> };

export function localViewGroup(): LocalViewGroup {
	return {};
}

export async function serveLocalView(
	name: ViewName,
	html: string,
	respond: View["respond"],
	port = 0,
	capture = false,
	group = localViewGroup(),
	findings = false,
) {
	group.listener ??= listen(name, port);
	const pending = group.listener;
	const shared = await pending.catch((error) => {
		if (group.listener === pending) delete group.listener;
		throw error;
	});
	if (shared.name !== name || (port !== 0 && shared.port !== port))
		throw new Error("Use one view type and port per local view group.");
	return shared.add(html, { capture, findings, respond });
}

async function listen(name: ViewName, port: number) {
	const pages = new Map<string, string>();
	const views = new Map<string, View>();
	const server = createServer(async (req, res) => {
		res.setHeader("Cache-Control", "no-store");
		res.setHeader("Referrer-Policy", "no-referrer");
		res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
		res.setHeader("X-Content-Type-Options", "nosniff");
		const reject = (code: number) => {
			res.writeHead(code);
			res.end();
		};
		if (req.headers.host !== address) return reject(403);
		if (req.method === "GET") {
			const page = pages.get(req.url ?? "");
			if (page === undefined) return reject(404);
			res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
			res.end(page);
			return;
		}
		if (req.method !== "POST" || req.url !== `/${name}`) return reject(404);
		const viewKey = req.headers[`x-umpire-${name}`];
		const session = typeof viewKey === "string" && views.get(viewKey);
		if (
			req.headers.origin !== `http://${address}` ||
			!session ||
			req.headers["content-type"]?.split(";")[0] !== "application/json"
		)
			return reject(403);
		try {
			const chunks: Buffer[] = [];
			let size = 0;
			const large =
				name === "review" &&
				(session.capture && req.headers["x-umpire-clip"] === "1"
					? "capture"
					: session.findings && req.headers["x-umpire-finding"] === "1"
						? "save-finding"
						: undefined);
			for await (const chunk of req) {
				size += chunk.length;
				if (size > (large ? 10 * 1024 * 1024 : 32768)) return reject(413);
				chunks.push(chunk);
			}
			const input = JSON.parse(Buffer.concat(chunks).toString());
			if (large && input?.action !== large) return reject(413);
			const view = await session.respond(input);
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify(view));
		} catch {
			reject(400);
		}
	});
	let address = "";
	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(port, "127.0.0.1", resolve);
	});
	const bound = server.address();
	if (!bound || typeof bound === "string") throw new Error("No setup address");
	address = `127.0.0.1:${bound.port}`;
	server.once("close", () => {
		pages.clear();
		views.clear();
	});
	return {
		add(html: string, view: View) {
			if (!server.listening) throw new Error("The local review has ended.");
			const path = `/${randomBytes(32).toString("hex")}`;
			const token = randomBytes(32).toString("hex");
			const page = html
				.replace("connect-src 'none'", "connect-src 'self'")
				.replace(
					"</head>",
					`<meta name="umpire-${name}-token" content="${token}"></head>`,
				);
			pages.set(path, page);
			views.set(token, view);
			return { server, url: `http://${address}${path}` };
		},
		name,
		port: bound.port,
	};
}

export async function startSetup(root: string) {
	const html = await readFile(new URL("./setup.html", import.meta.url), "utf8");
	const { url } = await serveSetup(root, html);
	console.log(url);
}
