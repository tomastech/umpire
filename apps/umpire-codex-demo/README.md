# Umpire in Codex

![Title frame from the Umpire in Codex walkthrough](preview.jpg)

This five-minute video follows one voting-board bug through three Codex chats. Brodie supplies the AI narration via HeyGen. The dashboard, inline cards, inspector and voting replay use captured demo data. The Codex conversations and GitHub actions are reenactments. The film neither operates a live GitHub project nor supplies evidence of a real merge.

## Resume editing

Open [the stage](stage.html). Right Arrow advances one shot and Left Arrow returns one. Neither key wraps at the ends. In `shots`, each entry contains the draft start time, chapter index, lane index, title, description, view and optional note. Keep the start times strictly increasing from zero. Each chapter must start on a shot.

Resolve a capture key to the matching PNG in [captures](captures). Before replacement, check the task, revision, voter and count for that shot. Keep the source tag in the upper-right corner of the example panel. Use "Packaged Umpire · demo data" for packaged views, "Voting-board demo capture" for recorded votes and "Workflow reenactment" for simulated steps. Check that the required PNGs decode. A fallback drawing cannot substantiate a capture.

Use the [print-studio design guide](../../docs/DESIGN.md) and [voting-board artwork](../voting-board-demo/assets). The example occupies the left panel, the explanation sits at right and the current task stage has a filled dot below. In chat shots, the current chat has a yellow row in the left sidebar.

Keep the [timed transcript](transcript.txt) verbatim with the approved [lossless narration](narration-brodie.flac). Use the transcript's whole-second markers to locate speech. For frame timing, `planEdit()` in [render.mjs](render.mjs) maps the [original shot timing](subtitles.srt) to the [Brodie captions](subtitles-brodie.srt). Keep matching text, order and line breaks across all 122 cue pairs. The approved audio already includes the final two-second hold. Use the [original recording, character timing and preparation script](voice-source/README.md) to rebuild the stem.

## Match the narration to the screen

Use the following transcript times to check the pictured example. Keep the distinction between the playback, a demonstration replay and a real delivery decision.

| Narration cue               | What to show or verify                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:15 · Overview             | The map is the four-stage "Umpire delivery board" diagram. Umpire tracks the bug. The voting page demonstrates the bug. On one proposal, Ada's second click must leave her first vote counted once. Ben's first vote must add one.                                                                                                                 |
| 0:29 · Project setup        | Use the voting-board checkout. Show **Setup preview** before applying any setting. The example uses GitHub, Risk-based review and Intake and delivery. A starter applies to an empty project. An existing repository keeps its structure, instructions and checks.                                                                                 |
| 0:47 · Local records        | Off keeps records local. Manual publishes selected records. Automatic permits eligible task sync on save. GitHub and Jira are task destinations. These examples grant no authority to publish.                                                                                                                                                     |
| 0:58 · Workload             | Show the weekly calendar above the lanes, expanding it if collapsed. In the project chat, `$umpire summary` separates work due and work completed today and this week.                                                                                                                                                                             |
| 1:06 · Voting-board test    | "Log issues as I go" refers to distinct findings about the voting page. Start revision 1 with Ada selected and zero votes. Click **Vote** twice. Report the page, revision, steps and expected 1 versus observed 2. Compare those details with existing reports before creating a task. Apply the configured sync policy separately.               |
| 1:24 · Task card            | In **Voting-board test**, locate U-3F0BAD6D, "Count each voter once". Check the reproduction, expected counts, observed count and verification step. This bug has one criterion. Use milestone planning for separately reviewable outcomes or ordered dependencies.                                                                                |
| 1:48 · Delivery             | Pass U-3F0BAD6D to **Deliver the fix** in the same project. Show the simulated binding to GitHub issue #42 on the existing local record. Never infer a live repository or Project from the demo identifiers.                                                                                                                                       |
| 2:02 · Ownership            | Before editing, check dependencies, PRs, branch state, active claims and checkpoints. Show the reservation of the issue, branch and voting area, then the isolated worktree. The competing attempt illustrates an ownership conflict. Leave the claim intact. Inspect read-only or choose eligible, authorized work without overlapping ownership. |
| 2:27 · In progress          | Find U-3F0BAD6D in the In progress lane. Confirm that the card still links to demo issue #42.                                                                                                                                                                                                                                                      |
| 2:33 · Browser verification | Reproduce Ada's repeat on revision 1 before editing. Revision 2 counts distinct voters. In "Browser · Voting board", start from zero and check the arrow-linked tiles for Ada, Ada, Ben. Expect 0 → 1 → 1 → 2. Record the criterion and tested revision.                                                                                           |
| 3:09 · Evidence             | Identify required project and branch checks. Compare each result's revision, inputs and configuration with the new head. Apply the reuse rules per check and rerun affected checks. Show the tested head and base, results and reviewed shareable links in **Verification**.                                                                       |
| 3:23 · Needs Review         | Show draft PR #43, its revision-2 browser evidence and the pending human decision. Move the example task to Needs Review. In **Review PR #43**, identify the actual head and base before inspecting the comparison.                                                                                                                                |
| 3:47 · Human sign-off       | For live acceptance, the designated reviewer opens the tested build and performs the clicks. From zero, Ada's two votes produce 1 then 1. Without resetting, switch to Ben and vote once for 2. Record the reviewer's observations and decision separately from automation. Watching the video supplies no sign-off.                               |
| 4:02 · Changes and merge    | Requested changes return to the same PR. Identify its new head and refresh affected checks. On "PR #43 · Merge decision", check Approval, Checks, Reviewed revision and Authority. Verify live provider approvals and required checks separately. The maintainer authorizes the merge independently of human acceptance.                           |
| 4:16 · Closeout             | Verify that PR #43 merged into main and the accepted change is present. Apply the project's completion checks before Done. Follow U-3F0BAD6D from the Done lane to PR #43, the browser check and human acceptance.                                                                                                                                 |
| 4:33 · Other workflows      | Check later findings for duplicates by trigger and expected result. Record a distinct bug separately. Backlog inspection, milestone planning and review of an existing PR can each run independently. The final review chat presents the evidence for the engineer's decision.                                                                     |

## Render from a checkout

Use Node 24 or later, Bun, Chromium for Playwright, and `ffmpeg` and `ffprobe` on your PATH. FFmpeg needs the H.264 `libx264` and AAC encoders. From the repository root, install the locked dependencies and browser. Repeat the corresponding setup step if the lockfile or required Chromium build changes.

```sh
bun install --frozen-lockfile
bun x --no-install playwright install chromium
```

Run `bun x nx run umpire-codex-demo:test` to check caption matching, frame boundaries and the final hold. Then generate the contact sheet and render the video. Both targets run offline after setup.

```sh
bun x nx run umpire-codex-demo:sheet
bun x nx run umpire-codex-demo:video
```

Compare all 51 tiles in `apps/umpire-codex-demo/build/contact-sheet.jpg` with `shots` in order. Check title, stage, record, source tag and clipping. The same directory contains `umpire-in-codex.mp4` and `umpire-in-codex.srt` after rendering.

Verify the exported video at 1920×1080 and 30 fps. Check the seven chapters, 122 English captions and narration alignment during playback. The approved cut has 9,000 frames. Its closing card begins at zero-based frame 8,940 and remains visible for two seconds.
