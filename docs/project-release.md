# Release a project on GitHub

Use the installed CLI from the project root. Use [project delivery setup](../skills/umpire/references/project-delivery.md) and run `umpire setup delivery --root "$PWD"` to check the selected GitHub repository, remote and base branch. Save the settings with `--apply`. Keep the release template outside the checkout. The checkout must be clean at the same full commit as the configured remote base.

## Fill in a release

Generate a starter with `umpire flow release --template > "$HOME/studio-release.json"`. This fills in the repository, base branch and current commit. Replace the tag, title and notes. A completed plan looks like this.

```json
{
	"repo": "example/studio",
	"baseBranch": "master",
	"revision": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
	"tag": "studio-3",
	"title": "Studio 3",
	"notes": [
		"Studio now exports a print proof.",
		"",
		"[Read the guide](https://github.com/example/studio/blob/{{revision}}/docs/printing.md)"
	],
	"assets": []
}
```

In notes, `{{tag}}` and `{{revision}}` expand to the selected values. For each optional asset, include `path` relative to the project root and `sha256` from `shasum -a 256 dist/studio.tgz`. Use regular files with distinct basenames. Each file can be up to 16 MiB, with up to 32 files and 64 MiB total. The helper checks private snapshots of the bytes it will upload.

## Review and publish

```sh
plan="$HOME/studio-release.json"
umpire flow release "$plan"
umpire flow release "$plan" --apply --through draft
```

Preview validates the template and local assets. Applying requires delivery write access, Manual sync to this repository and permission to create the GitHub draft. The helper checks publication policy and acquires the release area before writing. If publication is held, review the title, notes, files and audience. Once the operator approves, repeat the command with `--reviewed DIGEST`. A detected credential blocks the release.

Review the verified draft and its asset digests. After the operator approves publishing this exact draft, use the digest from the `draft` event. Include any previously required `--reviewed DIGEST` again.

```sh
umpire flow release "$plan" --apply --through publish --publish "$approved_digest"
```

A new GitHub release can trigger other services. Review the project’s release workflows and deployment destinations before approving. To monitor them, include `"releaseWorkflows": ["publish.yml"]` in the project’s complete delivery settings file and save it with `umpire setup delivery --root "$PWD" --config FILE --apply`. Choose workflow filenames that run once on the published release. The helper checks the release event, tag, repository, commit and timing. It waits for every selected workflow to succeed. Complete any protected approvals in GitHub. Each project owns its own deployment and package checks.

## Resume after interruption

Keep the same checkout and template. Inspect the JSON progress events and the linked GitHub run. Use `pollSeconds` and `timeoutSeconds` in the template to adjust the 15-second polling interval and 30-minute wait. After resolving a failure, rerun the same command. A matching draft accepts only missing files. A published release resumes verification. The helper stops on changed content, a conflicting tag, an ambiguous workflow history or a moved branch.

If creation lost its response, check GitHub for the matching draft before retrying. A private marker under the shared Git directory prevents another creation attempt from that checkout. Clear the reported marker only after confirming that no draft was created and no request is still in flight.
