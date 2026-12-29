# Umpire 1.5.0 · Can you check this on your phone?

The task says **Prepare the colour proof**. You can see it on your laptop. Can someone else see the same title on their phone?

Umpire 1.5.0 introduces an experimental way to share a single verification. A guest opens a link in their browser and sends the result back to your dashboard. They can do it without a repository account or an Umpire installation.

## See exactly what you’re sharing

In the [Print Studio pilot](../../peer-sync.md#start-with-a-disposable-project), open **Prepare the colour proof** and choose **Share review**. Add a short note and preview the invitation. Check the task title, revision, build and questions before creating a link. The task description, replay and screenshots stay on your machine.

![The author previews the proof title and one question before creating the invitation.](preview.png)

## Give the guest a choice

Open the link in a private window and choose **Open review**. If the title matches, choose **Passed**. If you can’t reach the screen you need, choose **Blocked**. **Failed** and **Uncertain** let you distinguish a problem from a question you can’t answer yet.

![A guest marks the proof title as Passed and can send feedback to the author.](review.png)

## Check the receipt

Choose **Send feedback**, then **Refresh inbox** on the author’s dashboard. Compare the receipt on both screens. If the connection drops after Umpire saves the answer, retrying the same submission returns the same receipt.

Choose **Revoke link**. The guest can no longer open the invitation. Their earlier answer stays with the revision they checked. The local reviewer still decides whether to accept the work.

![The author’s inbox keeps the result and receipt after the invitation is revoked.](inbox.png)

## Try it on your own network

The disposable demo uses two browser windows on one computer. To try another device, [prepare a private host](../../peer-sync.md#prepare-a-private-host) with a trusted HTTPS viewer and a private UDP route. In our Mac-to-iPhone test, Safari opened the review without a warning after the phone trusted the viewer certificate. WebRTC Direct carried the feedback without a signaling service or relay.

Sharing is off by default. Keep the link private. The first person to open the review can claim it. Use sample data while we qualify more networks, browsers and devices.

The [Sync SDK](../../peer-replication.md) also lets paired devices edit a selected draft offline and reconcile changes when they reconnect. Pairing is separate from sharing a guest review.
