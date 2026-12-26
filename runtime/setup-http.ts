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

export async function serveLocalView(
	name: "setup" | "review",
	html: string,
	respond: (input: unknown) => Promise<unknown>,
) {
	const path = `/${randomBytes(32).toString("hex")}`;
	const token = randomBytes(32).toString("hex");
	const page = html
		.replace("connect-src 'none'", "connect-src 'self'")
		.replace(
			"</head>",
			`<meta name="umpire-${name}-token" content="${token}"></head>`,
		);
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
		if (req.method === "GET" && req.url === path) {
			res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
			res.end(page);
			return;
		}
		if (req.method !== "POST" || req.url !== `/${name}`) return reject(404);
		if (
			req.headers.origin !== `http://${address}` ||
			req.headers[`x-umpire-${name}`] !== token ||
			req.headers["content-type"]?.split(";")[0] !== "application/json"
		)
			return reject(403);
		try {
			const chunks: Buffer[] = [];
			let size = 0;
			for await (const chunk of req) {
				size += chunk.length;
				if (size > 32768) return reject(413);
				chunks.push(chunk);
			}
			const view = await respond(JSON.parse(Buffer.concat(chunks).toString()));
			res.writeHead(200, { "Content-Type": "application/json" });
			res.end(JSON.stringify(view));
		} catch {
			reject(400);
		}
	});
	let address = "";
	await new Promise<void>((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve);
	});
	const bound = server.address();
	if (!bound || typeof bound === "string") throw new Error("No setup address");
	address = `127.0.0.1:${bound.port}`;
	return { server, url: `http://${address}${path}` };
}

export async function startSetup(root: string) {
	const html = await readFile(new URL("./setup.html", import.meta.url), "utf8");
	const { url } = await serveSetup(root, html);
	console.log(url);
}
