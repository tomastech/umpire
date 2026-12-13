# Voting board demo

Open [the walkthrough](walkthrough.html) and press **Play**. Follow task #42 from the owner's request through the agent handoffs, a failed browser check, a verified fix and human-in-the-loop approval. **Task history** reopens the evidence and jumps to the corresponding shot.

Choose **Try voting** to repeat the browser check yourself. On revision 1, vote twice as Ada. On revision 2, repeat the two votes, then switch to Ben and vote. The film reads its counts from this same in-memory board. The people, task, revisions and pull request are a worked example of the delivery procedure.

The six scenes start at 0, 4, 9, 14, 19 and 25 seconds. The [board's printmaking illustrations](../../docs/DESIGN.md) carry the task from Ready to Done. The project release pipeline handles the illustrated rollout. A later alert opens a separate task for review.

Edit `STORY` near the top of the HTML to change the cues. They count beats from zero at 120 BPM. The file embeds the illustrations, fonts and original stereo score for offline playback.

## Regenerate the walkthrough

The [production storyboard](storyboard.md) includes all six shots and the [visual storyboard](storyboard.png). The [source artwork](assets) includes the original PNGs, individual builder shots, and [generation prompts](assets/prompts.md). The [stereo WAV](assets/score.wav) can go directly into a video editor.

From the repository root, install the locked dependencies with `bun install --frozen-lockfile` and Chromium with `bun x --no-install playwright install chromium`. Rendering uses Node 24 or later and an `ffmpeg` executable with the `libx264` encoder on your PATH.

1. Run `bun x nx run voting-board-demo:sheet` and inspect the [contact sheet](contact-sheet.png). It samples every whole second.
2. Run `bun x nx run voting-board-demo:video`. This writes `apps/voting-board-demo/umpire-voting-board.mp4`, a 30-second, 1920×1080 H.264 video at 60 fps with stereo AAC audio.

Run `bun x nx run voting-board-demo:storyboard` to refresh the six-shot board. Run `node apps/voting-board-demo/export.mjs score` for the WAV and `node --test apps/voting-board-demo/walkthrough.test.mjs` for the offline voting and playback contracts.

Commit the template and reviewed contact sheet when the story changes. Git ignores the rendered MP4.
