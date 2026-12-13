import { githubRepo } from "@umpire/contracts/tracking-target";

const prefixes = [
	"https://github.com/",
	"git@github.com:",
	"ssh://git@github.com/",
];

function remotePath(url: string) {
	const prefix = prefixes.find((value) => url.startsWith(value));
	return prefix && url.slice(prefix.length);
}

export function githubRemoteRepository(url: string) {
	return githubRepo.safeParse(remotePath(url)?.replace(/\.git$/, "")).data;
}

export function matchesGitHubRemote(repo: string, fetch: string, push: string) {
	const path = remotePath(fetch);
	return (
		fetch === push &&
		githubRepo.safeParse(repo).success &&
		(path === repo || path === `${repo}.git`)
	);
}
