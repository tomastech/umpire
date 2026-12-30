# Review and delivery

Use `D` and `W` from [editing](editing.md). Work inside a fresh, private output directory. Review the files before sharing them with anyone.

## Offline review

```sh
R="$W/review-01"
node "$D/scripts/check-player.cjs" "$R"
ffmpeg -v error -xerror -nostdin -i "$R/Umpire.mp4" -f null -
ffprobe -v error -show_chapters -show_streams "$R/Umpire.mp4"
unzip -t "$R/Umpire.zip"
```

Open `index.html` from the complete folder. In Codex, prefer the available panel opener with a browser target, its local file URL and right placement. If the host cannot open files, serve just the review folder on a loopback port and open that URL. Keep the local server available. Check the visible player, chapter dropdown, elapsed time, captions, Save MP4, transcript, WAV, SRT and VTT where present. Confirm the downloaded ZIP opens offline after extraction. Keep the charcoal and cream player, yellow download button, Archivo fonts and original Umpire mark.

- Watch the full film. Check words against clicks and the first, middle and last spoken captions. Inspect every transition and the frame just before and after each mask. Listen for chopped joins, loud marks, clipping and drift. Confirm chapter times start at zero and the last phrase resolves before the outro. Check at phone and actual desktop size.
- Capture the spoken language and intended settings. If a browser or physical device is unavailable, state that. The checker loads local media, validates links and tries Chromium and installed WebKit. It cannot judge the story or grant publication permission.
- Keep recordings, source edit plans, original provider data, private IDs, unrelated artwork and cookies outside any download. Treat the review ZIP and clean voice stem as private. Never publish the review folder to Pages.

## YouTube handoff

For a requested upload kit, prepare a separate folder with the reviewed full-resolution MP4, a readable 16:9 JPEG, SRT and alternative VTT, plain text title, description, comma-separated tags and a brief upload checklist. Show the user the actual title and link the files. Check current first-party requirements when preparing a public upload.

- Make a concrete title. In the first two lines describe the outcome and the problem that made it worth checking. Link the verified docs and public repo. For this project the destinations are `https://umpire.tomas.tech/` and `https://github.com/tomastech/umpire`. Match the film’s tense and point of view. Avoid claims the recording cannot support.
- Convert chapter metadata to one line per timestamp and label. Start at `00:00`. Combine short logo beats with the adjacent chapter. For manual chapters use at least three, each at least ten seconds. Omit them on very short clips. Check the final interval too. Keep relevant tags concise.
- Recommend private playback review after processing. Check caption language and upload one timed track, thumbnail legibility, links, audience and disclosure settings. Keep the public video URL only after it exists. Upload and visibility changes require separate authorization.

## Docs handoff

```sh
python3 -B "$D/scripts/video.py" web "$R/Umpire.mp4" "$W/web-01"
```

Use this preset for a captioned English widescreen review with its transcript and poster. It outputs an H.264/AAC streaming copy up to 1920 pixels wide and separate public sidecars. Inspect file size, readability and privacy. Keep the original master. Use a unique public filename for each film. If the project update is requested, follow the docs README. Keep duration, localized copy, chapters, canonical watch URL, poster, original publication date and media URL consistent across HTML, sharing metadata, VideoObject and sitemap. Exercise native play controls, chapter deep links, English captions, language switches and the no-script fallback. After authorized deployment verify public range requests and Google’s live tools. Separate readiness from actual indexing.
