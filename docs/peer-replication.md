# Peer draft replication

The [internal SDK](../runtime/peer-sync/replica.ts) exchanges drafts between approved devices. The host must opt in. Starting Umpire, opening a project or changing provider sync has no effect on a replica. The SDK opens no network listener, finds no peers and holds no task or provider handle.

## Run a disposable check

From the repository root, run the focused integration tests and a synthetic cohort.

```sh
bun test --timeout=30000 runtime/tests/replica.test.ts
bun -e 'import { replicaSelfCheck } from "./runtime/peer-sync/replica.ts"; for (const n of [2,10,100]) console.log(await replicaSelfCheck(n))'
```

Each run opens independent in-memory SQLite sessions with temporary device identities. An owner shares one document per editor. Both sides edit before exchanging updates and retrying an acknowledgement. With 100 peers, expect 99 converged documents, 198 deliveries, 99 duplicate receipts and zero outstanding updates. Timing includes key generation. The check runs in one process and excludes discovery, network performance and user acceptance.

## Connect two running hosts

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
