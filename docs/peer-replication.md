# Peer draft replication

The [internal SDK](../runtime/peer-sync/replica.ts) exchanges drafts between approved devices. The host must opt in. Starting Umpire, opening a project or changing provider sync has no effect on a replica. The SDK opens no network listener, finds no peers and holds no task or provider handle.

## Run a disposable check

From the repository root, run the focused integration tests and a synthetic cohort.

```sh
bun test --timeout=30000 runtime/tests/replica.test.ts runtime/tests/paired.test.ts
bun -e 'import { replicaSelfCheck } from "./runtime/peer-sync/replica.ts"; for (const n of [2,10,100]) console.log(await replicaSelfCheck(n))'
```

Each run opens independent in-memory SQLite sessions with temporary device identities. An owner shares one document per editor. Both sides edit before exchanging updates and retrying an acknowledgement. With 100 peers, expect 99 converged documents, 198 deliveries, 99 duplicate receipts and zero outstanding updates. Timing includes key generation. The check runs in one process and excludes discovery, network performance and user acceptance.

## Send one draft from the CLI

The [paired commands](../runtime/peer-sync/paired.ts) open one connection only when you run `listen` or `send` with `--allow-peer`. Their [TLS transport](../runtime/peer-sync/paired-transport.ts) requires mutual TLS 1.3, the exact approved certificates, the selected IP addresses and the signed document grant. The tests use OpenSSL and disposable loopback certificates. LAN and VPN operation still need physical-device qualification. Guest review links, browser WebRTC and discovery cannot pair a device.

### Prepare each host

Use an owner-only directory outside any Git checkout for `STATE`. Provision a distinct TLS certificate in `cert.pem` and an owner-only unencrypted PEM private key in `key.pem`. Use a self-signed leaf with its exact private IPv4 address as an IP subject alternative name, valid for both client and server use. For the loopback check, use a separate state directory and identity for each participant and the IPv4 loopback address on both sides.

Supply `STORAGE_KEY_FILE` from approved storage. It must be an owner-only file containing exactly 32 random bytes outside both the state directory and any Git checkout. Use canonical absolute paths without symlinks. The hosts need distinct keys. Keep the keys private. The following shell function supplies local paths to each invocation.

```sh
umpire_peer() {
  umpire sync peer "$@" --state "$STATE" --storage-key "$STORAGE_KEY_FILE"
}
umpire_peer identity
```

Exchange the public JSON output through an approved channel. Each host should confirm the other device's complete `trust` fingerprint independently before setting `REMOTE_TRUST`. That fingerprint binds its public signing and encryption keys to its TLS certificate. Save the verified public JSON as `REMOTE_CARD`. Keep private key files on their original host.

### Pair and edit

Agree on one new opaque `DOCUMENT` ID, the designated owner's `identity.id`, a positive membership `EPOCH` and an `EXPIRES` time in Unix milliseconds within 24 hours. Use the same values on both sides. Pair each host with the other host's card.

```sh
umpire_peer pair --document "$DOCUMENT" --trust "$REMOTE_TRUST" \
  --owner "$OWNER_ID" --epoch "$EPOCH" --expires "$EXPIRES" < "$REMOTE_CARD"
umpire_peer show --document "$DOCUMENT"
```

Review the draft before sending it. Standard input to `edit` accepts selected draft fields as JSON. It queues an encrypted update locally. To guard against concurrent edits, pass the exact `version` string from `show` as `--version`.

```sh
printf '%s\n' '{"title":"Keep search","notes":"Try the keyboard"}' |
  umpire_peer edit --document "$DOCUMENT"
```

### Exchange and recover

On each device set `LOCAL_IP` to its own selected address and `REMOTE_IP` to its counterpart. Choose one matching TCP port. Both addresses must be private IPv4 literals or both must be IPv4 loopback. Start the receiving command first.

```sh
umpire_peer listen --allow-peer --document "$DOCUMENT" \
  --bind "$LOCAL_IP" --peer "$REMOTE_IP" --port "$PORT"
```

Within 30 seconds, send the oldest pending update from the other host.

```sh
umpire_peer send --allow-peer --document "$DOCUMENT" \
  --bind "$LOCAL_IP" --peer "$REMOTE_IP" --port "$PORT"
```

The connection closes after one update and its signed receipt. Check `show` on each device. Repeat these two commands for remaining updates or reverse roles for edits in the other direction. After a lost acknowledgement, retry the same pair of commands. A `pending` result indicates missing history. Check disclosure before adding `--snapshot` to a new send to include all authorised history, including deleted text. Then retry the earlier pending operation.

To renew, repeat pairing with a higher epoch and fresh expiry. If `reviewRequired` is set, inspect the retained draft and run `umpire_peer confirm --document "$DOCUMENT" --version "$VERSION"` before sharing again. Confirmation applies only to the local draft. Use an explicit snapshot to share a retained draft after renewal. Run `umpire_peer unpair --document "$DOCUMENT"` to erase that document and its pending work locally. This permanently retires the ID on that host. Setting `UMPIRE_SYNC_DISABLED=1` disables the paired command without erasing data.

## Integrate a host-provided stream

1. Establish the effective project, administrator and device policy locally. Require explicit permission before opening a replica. Supply `openReplica({database, key, enabled: true})` with a canonical absolute file path in an existing owner-only directory outside the checkout. Use a separate database and 32-byte wrapping key per host and project. Retrieve the key from approved host storage. Never pass it in CLI arguments, logs, project files or a remote message.
2. Verify each public `peer.identity` fingerprint through the existing authenticated pairing channel. Pin the device and transport identities together. Choose a new opaque document ID for one task and audience. On both hosts call `peer.subscribe({document, epoch, expires, owner, members})` with the same locally approved values. Use a positive epoch, an expiry in Unix milliseconds within 24 hours, the owner's device ID and at most eight public identities including both hosts. Every subscriber may edit every shared field. Keep the local task mapping private.
3. Preview explicitly selected text. Call `author.edit(document, {title, description, notes, criteria})` with just the selected fields. Criteria have stable IDs and text. Start fresh for a different audience. A shared document retains earlier edits, including deleted text. Never seed private history. Render all incoming text inertly.
4. On an explicitly selected private interface or VPN, establish a mutually authenticated connection to the pinned peer. The host verifies the expected identity, endpoint, project policy and active subscription before handing over a dedicated binary duplex stream. Pass no address obtained from an update. The [stream adapter](../runtime/peer-sync/replica-stream.ts) consumes one exchange, caps updates at 192 KiB and receipts at 2 KiB, and closes the stream within five seconds. The loopback test uses synthetic plain sockets to exercise framing only.

```ts
// Receiving host. These pins come from local configuration.
await acceptReplicaUpdate(editor, inboundStream, {
	document,
	epoch,
	sender: authorId,
});

// Sending host, concurrently. Keep the same operation ID on retry.
const next = author
	.pending()
	.find(
		(p) =>
			p.document === document &&
			p.recipient === editorId &&
			p.mode === "direct",
	);
if (next)
	await sendReplicaUpdate(author, outboundStream, editorId, next.operation);
```

5. After a disconnect, reopen with the same key and retry the pending operation. An applied receipt follows the SQLite commit. A pending receipt means predecessors are missing. Over the same authorised channel request `editor.version(document)`. Queue missing updates with `author.syncNow(document, editorId, version)`, or omit the version for the complete authorised history. Send that operation on a fresh stream. Retry the original operation to collect its final receipt. Discarding an outbox merely because a volunteer or network accepted a frame can lose work.
6. Use `read(document)` and `status(document)` to compare incoming drafts separately. For a local draft edit, pass its expected `version(document)` as the third argument. Review concurrent text and conflicting criteria before calling `confirmDraft(document, expectedVersion)`. A rejected merge leaves both the previous state and sender copy recoverable. Any adoption into Umpire remains a separate local action through the ordinary editor with an expected task revision and fresh criteria verification.

## Optional one-hop delivery

Enable `relay: true` for live forwarding or `custody: true` for delayed delivery independently on each participating host. Disable both wherever inspection of plaintext is required. A volunteer sees routing metadata, size and timing. It has no document key.

- Pass `{ mode: "live", via: volunteerId }` or `{ mode: "custody", via: volunteerId }` as the fourth argument to `edit` or `syncNow`. The sender signs that choice with the exact operation, scope, epoch and recipient. Each volunteer independently approves `reserve({document, epoch, operation, sender, recipient, mode, expires})`. Supply verified public identities, a lifetime under one hour and an expiry before the update expires. Never expose reservation creation as a remote command.
- For live transfer, the volunteer calls `forward(ticket, packet)` and passes only the resulting envelope to the already pinned recipient. The recipient calls `receive(packet, authenticatedVolunteerId)`. Obtain this ID from the connection. Send the signed receipt back to `sender.settle(receipt)`. A second volunteer cannot reuse the reservation. Two live routes may be active. A per-sender and aggregate transfer budget applies.
- For custody, persist with `hold(ticket, packet)` and return its signed receipt to `sender.settle(held, volunteerIdentity)`. Keep the sender copy. Later, verify the recipient before calling `held(ticket, recipientId)`. After the recipient applies the envelope, `finish(ticket, receipt)` replaces the held copy with the signed final receipt. On sender reconnection call `finalReceipt(ticket, senderId)`, settle it and `release(ticket)`. Maximum copy size is 32 KiB with 1 MiB per sender and 10 MiB overall. Quota failure leaves the sender responsible for retry.
- Expired reservations deny reads. Call `prune()` on the host's maintenance schedule to erase expired data. Reopening also prunes expired or disabled routes. Release individual reservations on revocation. No background service runs after shutdown.

## Removal, recovery and limits

Increase the epoch on each remaining device and reissue a local subscription with only the retained members. Disconnect and revoke the removed device's routes. Each packet uses a fresh AES-256-GCM key wrapped for one recipient using RSA-OAEP with SHA-256. Ed25519 signs envelopes, receipts and proposals. No shared group key or dynamic group protocol is used. Devices in a partition learn about removal only on reconnection or expiry. Previously disclosed content cannot be recalled.

Review old outstanding work with `reviewEpoch(document, oldEpoch)`. Revalidate the retained draft before `confirmDraft` permits sharing again. An offline `proposeClaim(document)` is tentative. Only the designated replica owner can call `decideClaim(proposal, approve)` to select one winner. This does not claim a tracker item or authorise delivery. Use existing Umpire coordination for those operations.

Keep the new wrapping key recoverable before calling `rotateStorageKey(newKey)`. Verify a reopen before retiring the old key and account for older backups. Losing the key loses access to stored work. Close with `close()`. Explicit `unsubscribe(document)` erases the local shared draft, queued updates and quarantined epochs and retains a local tombstone. It leaves local tasks and other devices unchanged.

History is capped at 128 KiB of validated Loro JSON updates. The SDK refuses writes at quota instead of silently compacting. The candidate document shares the host WASM runtime. Process-level memory isolation, automatic revocation distribution, operating-system key storage integration, malicious-peer qualification and multi-device performance remain outside this fixture. Keep the feature disabled when those guarantees are required.
