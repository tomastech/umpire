# Voting board storyboard

30 seconds · 1920 × 1080 · 60 fps · stereo · 120 BPM

Maya asks for one vote per person on the Night bus proposal. The worked example follows task #42 through a failed replay, a repair and Maya's decision on PR #43. The film and interactive demo use the same vote handler with separate in-memory forms. A revision change resets the board. Revision 1 counts clicks. Revision 2 counts distinct voter names.

![Six shots showing Maya’s request, the printworks, the voting check, human review, rollout and follow-up](storyboard.png)

Use the [walkthrough](walkthrough.html) as the timing reference. The scene functions below read `STORY.cue`. Each interval includes its start and ends at the next cut. Coordinates are canvas pixels from the top left unless marked as source pixels.

| Time    | Picture and action                                                                                                                                                                                                                                                                                                    |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–4 s   | `spark()` opens on Maya's eye. Show Ready at upper right and the 853×419 request slip at (66, 512). It reads "Build a voting board. One vote per person." Cut to the key at 2.30 s. At 3.30 s, show **Authorized** and expand the yellow ring from atlas point (1150, 289) until the cut.                             |
| 4–9 s   | `assembly()` moves into the press with rays from source pixel (1187, 323). The lead claims #42. Fan three proofs from (1355, 330). Activate **Scout** at beat 9.5, **Implementer** at 11.5 and **Operator** at 14 as they trace, build and prepare the replay.                                                        |
| 9–14 s  | `checks()` moves the press behind the result slip at (66, 229) and Night bus at (1074, 424). Ada votes twice. At 9.85 s show "Review blocked" and "2 clicks · 1 voter". Expected 1, observed 2. Continue playback. At 11.50 s reset to revision 2. Ada's votes give 1 then 1. Ben's vote gives 2 and "Replay passed". |
| 14–19 s | Match the rotating cyan ring in `checks()` to `steering()` at (1350, 620). Show PR #43, Ada's repeat and Ben's first vote. Draw **Request changes** beside **Approve & merge**. Follow the scripted pointer. Change the second stamp to **Approved** at 17.20 s and **Merged** at 18.20 s.                            |
| 19–25 s | In `deployment()` move the horizontal crop anchor from 0.28 to 0.84. Confirm the accepted change on main at 20.15 s. Switch the masthead to Done and animate the stamp around (1662, 758) for 0.9 beat. At 21.50 s check "Release reports healthy" and start the four yellow node rings.                              |
| 25–30 s | `closeLoop()` returns to Maya's desk. The traffic alert opens task #44. At 26.30 s that task reads "Patch ready for review". At 27.25 s return to "Task #42 delivered." Place the 108×108 mascot at (103, 453) and 311×98 wordmark at (241, 475). Cut to the final background as specified below.                     |

The film draws the review stamps, merge decision and release checklist. They accept no input and initiate no provider action. In an actual project, identify the designated reviewer and verify merge authority separately.

Use the [original stereo score](assets/score.wav) without changing pitch, levels or tempo. Keep the six sound segments aligned with picture cuts at 0, 4, 9, 14, 19 and 25 seconds. The final hit at 29.125 s falls between video frames. Fill the canvas with `#060605` from the first frame at or after the cue, zero-based frames 1748 through 1799. Preserve the audio tail through 30 s.

## Reuse the artwork

Read the [builder atlas](assets/builder-atlas.png) in row order. Use cell 0 for the eye, 1 for the keypress, 2 for review and 3 for the desk. Use [Printworks](assets/printworks.png) and [Release globe](assets/release-globe.png) as separate backgrounds. Follow the [master placement notes](assets/prompts.md) for source coordinates and crop boundaries.

Use the original letterpress blocks for [Ready](../../runtime/ui/assets/ready.webp), roller for [In progress](../../runtime/ui/assets/in-progress.webp), clipped proofs for [Needs Review](../../runtime/ui/assets/code-review.webp) and completion stamp for [Done](../../runtime/ui/assets/done.webp). Show the Done stamp only after confirmation on main.

For a recut, align the six scenes to beats 0, 8, 18, 28, 38, 50 and 60. The [contact sheet](contact-sheet.png) samples every whole second from 0 through 29. Inspect transitions, fractional cues and the audio tail during playback.
