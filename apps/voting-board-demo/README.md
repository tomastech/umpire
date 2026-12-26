# Voting board demo

Open [the walkthrough](walkthrough.html). When **Play** below the canvas becomes available, select it. Follow task #42 from Maya's request through the agent handoffs, failed check, repair and human approval. The people, tasks, revisions, PR #43 and release pipeline are fictional. The film draws the review buttons and release checklist. They cannot approve a PR or deploy code.

The controls below the film accept input.

- **Play** changes to **Pause** during playback. If playback fails, check the time display for "Playback unavailable". Moving **Scrub** pauses the film at the chosen frame. **Mute** changes to **Unmute** until sound is restored.
- **Task history** pauses playback and opens "Task #42 · Delivery record". Choose one of eight timestamp buttons to close the dialog and seek to that entry. **Back to walkthrough** closes the dialog without seeking.
- **Try voting** pauses playback and opens the local "Night bus" example. The film and dialog use the same vote handler in separate forms. Votes in the dialog never change the film.

## Replay the vote

1. Under **Revision**, switch from the default revision 2 to **1 · Initial build**. Set **Demo voter** to Ada. Select **Vote** twice. The count changes from 0 to 1 to 2. The second vote violates the one-vote rule.
2. Select **2 · Count each voter once**. Changing revision clears the count and voter list. Confirm zero, then vote twice as Ada. The count must show 1 after each vote.
3. Switch **Demo voter** to Ben without changing revision. Vote once and confirm 2. Choose **Back to walkthrough** to close the dialog.

## Regenerate the walkthrough

In the first script in [walkthrough.html](walkthrough.html), edit `STORY.cue` inside `const STORY`. Cues count beats from zero at 120 BPM. One beat equals 0.5 seconds. The six scenes begin at 0, 4, 9, 14, 19 and 25 seconds. History also includes the repair at 11.5 seconds and the final record at 27.25 seconds.

The [production storyboard](storyboard.md) maps those scenes to the [visual storyboard](storyboard.png) and the [board illustrations](../../docs/DESIGN.md). The [source artwork](assets) contains the original PNGs, [generation prompts](assets/prompts.md) and four 724×543 crops in atlas order, `eye.png`, `enter.png`, `tablet.png` and `desk.png`. The HTML embeds the illustrations, fonts and original stereo score for offline playback. Use the [stereo WAV](assets/score.wav) in a video editor.

Use Node 24 or later and an `ffmpeg` executable with the `libx264` encoder on your PATH. From the repository root, install the locked dependencies with `bun install --frozen-lockfile` and Chromium with `bun x --no-install playwright install chromium`.

1. Run `node --test apps/voting-board-demo/walkthrough.test.mjs` to check offline voting and playback.
2. Run `bun x nx run voting-board-demo:storyboard` to refresh the six-shot board. Use `node apps/voting-board-demo/export.mjs score` to regenerate the WAV.
3. Run `bun x nx run voting-board-demo:sheet`. Compare the [contact sheet](contact-sheet.png) samples at seconds 0 through 29 with the scene ranges. Check task IDs, stage labels and clipping. Inspect fractional cues during playback.
4. Run `bun x nx run voting-board-demo:video`. Verify that `apps/voting-board-demo/umpire-voting-board.mp4` runs for 30 seconds at 1920×1080, 60 fps, with H.264 video and stereo AAC audio.

For an authorized story commit, include `walkthrough.html` and the reviewed `contact-sheet.png`. Git ignores the rendered MP4.
