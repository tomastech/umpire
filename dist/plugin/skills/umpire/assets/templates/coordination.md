# Claim display and agent message

After the run acquires the claim, update its existing issue checkpoint. Fill in each field. Replace the example revision with the last confirmed head SHA. Include a short shared-resource claim only for the operation that uses it. GitHub stores ownership in the claim ref.

```text
<!-- claim:v1 -->
Run: <unique-run-uuid>
Resource: issue-<REST-issue-id>
Claim ref: <exact ref returned by claim.py; notes after cutover or legacy heads>
Claim token: 0000000000000000000000000000000000000000
State: Active | Released | Ownership uncertain
Heartbeat / expiry (UTC): <timestamps>
Project / issue / parent PR: <canonical-links>
Reserved areas: <canonical-area-keys-and-claim-refs>
Current work / next action: <bounded-result-and-resume-pointer>
```

For native session messages or a concrete GitHub coordination request, adapt:

```text
Coordination: <start | dependency | contract change | conflict | handoff | released>
From run: <uuid>; to run: <uuid>
Scope: <project/issue/PR URLs and canonical areas>
Ownership: <resource/ref/token and current state>
Change or intended action: <concrete action and relevant head SHA>
Requested response / unblock evidence: <specific agreement or action, or none>
```

Use native session tools to contact a peer. If the host cannot reach the peer, use the issue or parent pull request checkpoint. Keep private session details out of public comments.

Before a transfer, the owner updates its checkpoint and releases the claim. The receiver acquires the claim under its own UUID. The receiver then examines the current state. A message or an expired claim does not transfer ownership.
