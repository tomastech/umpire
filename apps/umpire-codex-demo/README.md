# Umpire in Codex

![Title frame from the Umpire in Codex walkthrough](preview.jpg)

This five-minute demo follows a voting-board bug through three Codex chats, from intake to a verified merge. The dashboard, task cards, inspector and voting replay use captured demo data. The Codex conversations and GitHub actions are labeled reenactments. Brodie supplies the AI narration via HeyGen.

## Resume editing

- Open [the stage](stage.html) and use the left and right arrow keys to inspect the shots. Edit the `shots` array to change the order, copy or screen shown. Replace a PNG in [captures](captures) to update a screenshot. The stage also uses the shared [print-studio design guide](../../docs/DESIGN.md) and [voting-board artwork](../voting-board-demo/assets).
- Read the [timed transcript](transcript.txt) for the approved spoken words. The renderer maps the [original shot timing](subtitles.srt) to the [Brodie captions](subtitles-brodie.srt) by matching cues in order. When copying edits across caption files, keep the same text and line breaks in corresponding cues.
- The [lossless narration](narration-brodie.flac) contains the approved voice-only edit and its final two-second hold. Use the [original recording, character timing and preparation script](voice-source/README.md) to revisit the pause edits or rebuild the stem.

## Render from a checkout

Use Node 24 or later, Bun, Chromium for Playwright, and `ffmpeg` and `ffprobe` on your PATH. FFmpeg needs the H.264 `libx264` and AAC encoders. From the repository root, install the locked dependencies and browser once:

```sh
bun install --frozen-lockfile
bun x --no-install playwright install chromium
```

Generate the contact sheet to review the 51 shots, then render the video:

```sh
bun x nx run umpire-codex-demo:sheet
bun x nx run umpire-codex-demo:video
```

Open `apps/umpire-codex-demo/build/contact-sheet.jpg` to review the frames. The same directory contains `umpire-in-codex.mp4` and `umpire-in-codex.srt` after the video render. The approved cut is 1920 × 1080 at 30 fps, with seven chapters and 122 English captions. Once dependencies are installed, both targets run offline.

Run `bun x nx run umpire-codex-demo:test` to check the timing contract.
