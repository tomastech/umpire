import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export async function tlsFixture(root: string) {
	const cert = join(root, "cert.pem");
	const key = join(root, "key.pem");
	const config = join(root, "tls.cnf");
	await writeFile(
		config,
		"[req]\ndistinguished_name=subject\nx509_extensions=extensions\nprompt=no\n[subject]\nCN=localhost\n[extensions]\nsubjectAltName=DNS:localhost, IP:127.0.0.1\n",
	);
	const generation = spawnSync(
		"openssl",
		[
			"req",
			"-x509",
			"-newkey",
			"rsa:2048",
			"-nodes",
			"-days",
			"1",
			"-config",
			config,
			"-keyout",
			key,
			"-out",
			cert,
		],
		{ encoding: "utf8", timeout: 5000 },
	);
	assert.equal(generation.status, 0, generation.stderr);
	return {
		cert: await readFile(cert, "utf8"),
		key: await readFile(key, "utf8"),
	};
}
