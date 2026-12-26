# Brodie voice source

`brodie-source.flac` preserves the original mono Brodie narration from HeyGen. `brodie-alignment.json` contains the spoken text and character timing. The script matches that timing to the 122 approved cues in `subtitles.srt`.

Install Python 3.10 or later, NumPy and FFmpeg. Run all commands below from `apps/umpire-codex-demo/`. To inspect the proposed timing without writing files, run `python3 voice-source/prepare-brodie.py --inspect`.

The script preserves speaking speed. Its `plan_pauses()` function compares the natural edit with the target of 9,000 frames at 30 fps. A longer edit needs cuts in quiet intervals. A shorter edit needs extra pauses at chapter boundaries. For cuts, `removable_pauses()` checks 5 ms windows for peak amplitude ≤0.006 and RMS ≤0.0025. It preserves the script's margins around spoken cues.

Run the preparation script to write `build/narration-brodie.wav` and `build/subtitles-brodie.srt`.

```sh
python3 voice-source/prepare-brodie.py
```

Check the reported duration against 300 seconds and the end-card hold against two seconds. Verify the 122 output cues against the recording and the original cue order, text and line breaks. If they differ, keep the approved pair in place.

Only for an approved replacement take, replace the narration and captions together before rendering. These commands overwrite both working files.

```sh
ffmpeg -y -i build/narration-brodie.wav -c:a flac narration-brodie.flac
cp build/subtitles-brodie.srt subtitles-brodie.srt
```

Return to the [render instructions](../README.md#render-from-a-checkout) to test timing and inspect the exported video.
