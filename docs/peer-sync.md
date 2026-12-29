# Try a private verification review

This experimental feature is off by default. A task author shares one current guide with a guest who has a browser. The guest can report observations. A receipt records what the host saved for that revision. Only the normal Umpire workflow can accept work.

## Start with a disposable project

From the repository root with its pinned Bun toolchain, run

```sh
bun install --frozen-lockfile
bun scripts/build.mjs
bun tests/e2e/peer-review-preview.ts
```

Open the printed **dashboard** address on this computer. Choose **Prepare the colour proof** and **Share review**. Check the preview and create one link. Copy it to a private browser window on the same computer. Choose **Open review**, answer the question and send feedback. Refresh the author's inbox and compare the two receipts. Revoke the invitation and try the original link again. Stop the demo with Ctrl+C to discard the synthetic project. This exercise uses separate loopback HTTP origins. It requires no native download and does not exercise WebRTC.

For the commands below, use the built CLI even when a different Umpire version is installed.

```sh
umpire_sync() {
  bun dist/plugin/runtime/cli.js sync "$@"
}
umpire_sync --help
umpire_sync runtime
```

## Choose a route

| Route          | Requirements                                                                                             | What happens when unavailable                                                                                   |
| -------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Local preview  | `serve --root "$PROJECT" --allow-guest --local` on a project with an existing verification               | The link works only on the host. A second device cannot use it.                                                 |
| Direct         | A trusted HTTPS origin reachable by the guest and a private IPv4 UDP route to the author                 | WebRTC Direct uses a pinned peer and no configured ICE servers. The viewer reports an unavailable route.        |
| Volunteer      | Same viewer origin, an explicitly reserved volunteer, guest UDP to that volunteer and author HTTPS to it | The viewer tries the volunteer after direct transport failure. A reservation expires independently of the link. |
| HTTPS fallback | Author explicitly adds `--https-fallback`                                                                | On transport failure the guest can submit to the viewer origin over HTTPS.                                      |
| HTTPS only     | Author explicitly adds `--https-only`                                                                    | No native dependency. No WebRTC or volunteer attempt.                                                           |

A private-network review still needs a reachable viewer. A volunteer cannot bootstrap an unreachable origin. If policy blocks all approved paths, the guest must wait or coordinate with the author. No tunnel, public signaling, third-party ICE service or tracker is created. Do not ignore a browser certificate warning. Avoid proxies that log request bodies. The private IPv4 filter excludes public, carrier-grade NAT and IPv6 addresses. A VPN may filter multicast or peer traffic even when both machines have private addresses.

## Prepare a private host

The private listener checks the immediate client's address. A private reverse proxy can hide the original address. Keep the listener behind approved network controls and never expose it through a public proxy. The page advertises a digest of its routes. The complete link discloses the selected peer addresses, ports and identifiers to its holder. After a WebRTC host restart, issue a fresh invitation.

The host limits the complete guest response to 44 KiB of UTF-8, including its review ID and expiry. Shorten the questions or choose a smaller guide if a preview fails.

Use a synthetic task until the routes and data controls have been independently reviewed. Choose the permitted private interface, a trusted hostname, and absolute certificate and key paths. Use a protected key file. Keep the dashboard on the author machine. Only the guest origin should be reachable remotely.

```sh
umpire_sync runtime --archive "$APPROVED_ARCHIVE"
umpire_sync serve --root "$PROJECT" --allow-guest \
  --bind "$PRIVATE_IP" --hostname "$REVIEW_HOST" --cert "$CERT" --key "$KEY" --port "$PORT"
```

The runtime preview shows the resolved platform, version, destination and source without connecting. The offline archive path avoids registry access. For an approved mirror, preview with `--mirror "$BASE_URL"` and repeat with `--download` to install. Passing `--download` to the host also authorises provisioning on a cache miss. The default download contacts the npm registry. For an offline environment use an approved archive or a verified cache. No link, discovery announcement, dashboard view or MCP tool authorises installation.

The [native loader](../runtime/peer-sync/webrtc-native.ts) pins archive and binary sizes and SHA-256 digests, permits one native file, checks cache permissions, then verifies the binary again before use. The helper checks the library version and required APIs. The package pins node-datachannel 0.33.7 with libdatachannel 0.24.6, libp2p 3.6.2 and its WebRTC transport 8.0.5. The [build plugin](../scripts/webrtc-build.mjs) redirects the native binding to the verified load. Loro 1.21.3 ships with the separate replica bundle. See the [dependency lock](../bun.lock) for the complete resolution.

| Environment                                                                    | Current qualification                                                                                                                                                          |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Apple silicon Mac                                                              | Chromium loopback checks covered Direct and volunteer fallback. A Mac and iPhone exchanged a review and feedback over WebRTC Direct on the same Wi-Fi.                         |
| Intel Mac and Linux x64 or ARM64 with glibc or musl                            | Target pins present. Native runtime and cache behaviour still need qualification on each system.                                                                               |
| Windows x64 or ARM64                                                           | Native loading disabled pending safe ACL checks.                                                                                                                               |
| Chromium, WebKit and Firefox                                                   | Synthetic interface journeys exercised. Direct loopback transport exercised in Chromium and WebKit. Firefox direct transport did not complete the initial loopback experiment. |
| Other mobile devices, managed browsers, proxies, VPNs and assistive technology | Unqualified. Test the actual environment before making a support commitment.                                                                                                   |

In the iPhone pilot, Safari displayed a warning until the phone trusted the viewer certificate. Use a hostname and certificate the guest already trusts. If the browser warns about the connection, stop and check the host configuration. The pilot did not establish compatibility with managed networks or other phones.

## Keep the invitation private

The preview contains the task title, optional author summary, revision, build and observation questions. Check every field for sensitive content. Filters can miss secrets in normal text. Authenticated guides are rejected. The guest receives no task body, screenshots, replay, repository, provider credentials or general-purpose commands. The viewer renders a fixed interface from the author host. It cannot accept executable widgets from an invitation.

Anyone holding the full link can claim the review. The first guest to open it claims it for a browser session. The viewer removes the fragment from the address bar before showing content. Clipboard managers, chat systems, browser extensions and anyone who receives the original message may still see the link. Never paste it into a public chat, issue, build log or screenshot. To announce a review in chat, manually send an approved summary and arrange private delivery separately.

The guest may return one set of passed, failed, uncertain or blocked observations. The host rejects unexpected fields and refuses a different second submission. After a lost response use **Retry sending** in the same window. Closing the window can lose unsent responses. A newer task revision makes prior feedback historical. Private SQLite storage on the host holds the projection and receipts in plaintext under user file permissions. It stores a digest of the invitation. Links expire within 24 hours. Old reviews are pruned on ledger opening for writes or issuance after 30 days past expiry. The ledger caps records at 512. Revocation stops subsequent access and keeps received observations.

```sh
umpire_sync inbox --root "$PROJECT" --task "$TASK" --guide "$GUIDE"
umpire_sync revoke --root "$PROJECT" --task "$TASK" --guide "$GUIDE" --review "$REVIEW"
```

Find the task UUID and guide fingerprint in `umpire verify library --root "$PROJECT"`. Use the review UUID from `sync inbox` for revocation. Setting `UMPIRE_SYNC_INBOX_ROOT` to the absolute project directory for a local MCP process opts into the read-only `umpire_review_inbox` tool. It takes only the task and guide. The tool exposes guest feedback and expected questions to that host. Creating a link still requires the author's dashboard preview. The guest origin has no MCP endpoint.

## Volunteer and discovery

Discovery is an independent opt-in. Run `umpire_sync discover --bind "$PRIVATE_IP"` to listen on one private interface. Add `--advertise` to send rotating hints. The hints expire, identify no task and confer no trust. Multicast is local to the network. A hint never triggers a connection, pairing or forwarding. Confirm the volunteer separately with its operator.

1. Prepare the volunteer runtime. Create a private, owner-only JSON file outside the repository. Set `enabled` to true, `ip` to its private address, `port` and `webRTCPort` to approved numeric ports, and `tls.cert` and `tls.key` to PEM strings. Supply a unique random 32-byte `token` as 64 lowercase hexadecimal characters. Protect it like the TLS key. The certificate must cover the volunteer IP.
2. Run `umpire_sync volunteer --config "$VOLUNTEER_FILE"` on the volunteer. Send the resulting public address and endpoint to the author over an authenticated channel. Deliver the secret separately. Keep it out of command arguments.
3. On the author host prepare another owner-only JSON file with `enabled` set to true, matching `address`, `endpoint` and `token`, and optionally a trusted `ca` PEM string. Add `--relay-config "$AUTHOR_FILE"` to the private direct host command. Check the volunteer details in the author preview.
4. The reservation covers one invitation for up to 15 minutes from startup and 16 exchanges. It carries encrypted review traffic to the reserving author only. The volunteer sees endpoint addresses, timing and message sizes. A malicious volunteer can delay or discard traffic. The guest needs a working route to the original viewer even when direct UDP fails. Stop both processes and rotate the shared secret before reuse.

The [paired draft guide](peer-replication.md) covers separate device pairing, persistent encrypted outboxes, snapshots, membership changes and one-hop custody. Custody is an SDK capability for eligible encrypted peer updates. It does not host a guest review while the author is offline. The paired CLI exchanges a selected draft and never imports it into a live tracker automatically.

## Qualification and rollback

Run local checks with a previously approved archive for the current host.

```sh
bun run check
bun run typecheck
bun run test
bun scripts/verify-directories.mjs
bun x --no-install playwright test tests/e2e/peer-review.spec.ts tests/e2e/sync-review.spec.ts
UMPIRE_WEBRTC_TEST_ARCHIVE="$APPROVED_ARCHIVE" bun test --timeout=45000 \
  runtime/tests/sync-host.test.ts runtime/tests/webrtc.test.ts runtime/tests/webrtc-forward.test.ts
umpire_sync self-test --peers 100
```

The browser transport tests enable loopback only in test bundles. Full network qualification requires an unmodified build on separate devices with internet access blocked. The 1.5.0 experimental pilot did not establish that condition. Check cold, warm and offline provisioning, failed trust, denied UDP, a dropped acknowledgement, stale feedback, revoked access, storage pressure and restart. Record the OS, client, route, build and receipt count without including invitations. Verify a disabled host makes no discovery announcements. A simulation of 100 peers gives no production throughput guarantee.

The helper runs in a child process with a minimal environment. This does not provide an OS sandbox. Require independent security review of filesystem and network isolation, native loading, endpoint policy, dependency provenance and key storage before handling sensitive work. Do not expose the pilot to the public internet.

To stop sharing, revoke existing links, stop the host, volunteer, discovery and paired listeners, and remove the MCP opt-in. Set `UMPIRE_SYNC_DISABLED=1` before restarting. Verify the sharing action is absent and a former invitation fails. CLI revocation remains available. Keep encrypted pending drafts and keys together under their separate access controls. Preserve revocations and ordinary tracker state during rollback. Stop all helpers before quarantining a suspect versioned cache. Restore a verified build and manually confirm the intended routes before re-enabling sharing.
