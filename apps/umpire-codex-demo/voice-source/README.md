# Brodie voice source

`brodie-source.flac` preserves the original mono Brodie narration from HeyGen. `brodie-alignment.json` contains the spoken text and character timing.

To build the narration and subtitles again, install Python 3.10 or later, NumPy, and FFmpeg. Run this command from the demo app directory.

```sh
python3 voice-source/prepare-brodie.py
```

The script writes `build/narration-brodie.wav` and `build/subtitles-brodie.srt`. It shortens quiet pauses to fit the five-minute edit while preserving the original speaking speed. Add `--inspect` to print the timing adjustments without writing files.

To use the rebuilt take, run `ffmpeg -y -i build/narration-brodie.wav -c:a flac narration-brodie.flac` and `cp build/subtitles-brodie.srt subtitles-brodie.srt` from the demo app directory before rendering.
