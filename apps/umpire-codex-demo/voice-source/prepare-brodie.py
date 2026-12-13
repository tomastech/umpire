#!/usr/bin/env python3
"""Fit the Brodie take and its supplied character timing to the retained visual edit."""

import argparse
import json
import math
import re
import subprocess
import unicodedata
import wave
from pathlib import Path

import numpy as np


RATE = 48_000
FPS = 30
SAMPLES_PER_FRAME = RATE // FPS
CHAPTERS = (0, 28, 63, 106, 149, 200, 255)
END_CARD = 2
TARGET = 300


def canonical(character):
    return "".join(char for char in unicodedata.normalize("NFKC", character).casefold()
                   if char.isalnum())


def seconds(timestamp):
    hours, minutes, seconds, milliseconds = map(int, re.split("[:,]", timestamp))
    return hours * 3600 + minutes * 60 + seconds + milliseconds / 1000


def timestamp(samples):
    total_s, ms = divmod(round(samples * 1000 / RATE), 1000)
    minute, second = divmod(total_s, 60)
    hour, minute = divmod(minute, 60)
    return f"{hour:02}:{minute:02}:{second:02},{ms:03}"


def read_cues(path):
    cues = []
    for block in re.split(r"\n\s*\n", path.read_text(encoding="utf-8").strip()):
        number, stamps, *lines = block.splitlines()
        assert int(number) == len(cues) + 1 and 1 <= len(lines) <= 2
        start = seconds(stamps.split(" --> ")[0])
        cues.append((start, lines, canonical(" ".join(lines))))
    assert len(cues) == 122
    return cues


def alignment_candidates(data):
    if not isinstance(data, dict):
        return
    records = data.get("original_characters")
    if records:
        yield tuple([record[field] for record in records]
                    for field in ("text", "start_time", "end_time"))
    for prefix in ("alignment", "normalized_alignment", "character_timestamps", "data", "result"):
        if prefix in data:
            yield from alignment_candidates(data[prefix])
    keys = ("characters", "character_start_times_seconds", "character_end_times_seconds")
    if all(key in data for key in keys):
        yield tuple(data[key] for key in keys)


def match_alignment(data, cues, audio_frames):
    expected = "".join(cue[2] for cue in cues)
    for characters, starts, ends in alignment_candidates(data):
        if not len(characters) == len(starts) == len(ends):
            continue
        records = [(part, float(start), float(end))
                   for character, start, end in zip(characters, starts, ends)
                   for part in canonical(character)]
        actual = "".join(part for part, _, _ in records)
        if actual == expected:
            break
    else:
        raise ValueError("No character timing stream matches the approved narration text.")
    if not all(math.isfinite(start) and math.isfinite(end) and 0 <= start <= end
               and end <= audio_frames / RATE + .05 for _, start, end in records):
        raise ValueError("Character timing falls outside the supplied audio.")
    if any(left[1] > right[1] + .01 for left, right in zip(records, records[1:])):
        raise ValueError("Character timing goes backward.")

    intervals = []
    offset = 0
    for _, _, text in cues:
        relevant = records[offset:offset + len(text)]
        intervals.append((round(relevant[0][1] * RATE),
                          round(max(end for _, _, end in relevant) * RATE)))
        offset += len(text)
    if any(first[0] >= second[0] for first, second in zip(intervals, intervals[1:])):
        raise ValueError("The timed cues are out of sequence.")
    return intervals


def ffmpeg(args, payload=None):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *args], input=payload,
                          capture_output=True, check=True)


def loudness(audio):
    result = ffmpeg(["-f", "f32le", "-ar", str(RATE), "-ac", "2", "-i", "pipe:0",
                     "-af", "ebur128=framelog=verbose:peak=true", "-f", "null", "-"],
                    audio.astype("<f4").tobytes())
    stats = result.stderr.decode()
    return tuple(float(re.findall(pattern, stats)[-1]) for pattern in
                 (r"I:\s*(-?\d+(?:\.\d+)?) LUFS", r"Peak:\s*(-?\d+(?:\.\d+)?) dBFS"))


def final_spoken_end(audio, last_word):
    # Keep any audible tail after the provider's final character timestamp.
    block = RATE // 100
    full = audio[:len(audio) // block * block].reshape(-1, block, 2)
    energy = np.sqrt(np.mean(full**2, axis=(1, 2)))
    threshold = max(.0007, energy.max() * .012)
    voiced = np.flatnonzero(energy > threshold)
    actual = (int(voiced[-1]) + 1) * block
    return min(len(audio), max(last_word, actual) + round(.075 * RATE)), actual


def chapter_splices(cues, intervals, audio):
    splices = []
    for index, (cue_start, _, _) in enumerate(cues):
        if not index or cue_start not in CHAPTERS:
            continue
        previous_end = intervals[index - 1][1]
        next_start = intervals[index][0]
        gap = (next_start - previous_end) / RATE
        if not .11 <= gap < .9:
            continue
        margin = round(.045 * RATE)
        radius = round(.007 * RATE)
        windows = range(previous_end + margin, next_start - margin, radius)
        position = min(windows, key=lambda spot: np.max(np.abs(audio[spot-radius:spot+radius])))
        if np.max(np.abs(audio[position-radius:position+radius])) > .006:
            continue
        capacity = math.floor(min(.60, .95 - gap) * RATE / SAMPLES_PER_FRAME)
        splices.append((position, capacity))
    return splices


def distribute(splices, frames):
    if frames <= 0 or frames > sum(capacity for _, capacity in splices):
        return []
    remaining = frames
    assigned = [0] * len(splices)
    while remaining:
        for index, (_, capacity) in enumerate(splices):
            if remaining and assigned[index] < capacity:
                assigned[index] += 1
                remaining -= 1
    return [(position, frames * SAMPLES_PER_FRAME)
            for (position, _), frames in zip(splices, assigned) if frames]


def removable_pauses(cues, intervals, audio):
    block = RATE // 200
    frames = audio[:len(audio) // block * block].reshape(-1, block, 2)
    silence = (np.max(np.abs(frames), axis=(1, 2)) <= .006
               ) & (np.sqrt(np.mean(frames**2, axis=(1, 2))) <= .0025)
    removals = []
    for index, (previous, following) in enumerate(zip(intervals, intervals[1:]), start=1):
        gap = (following[0] - previous[1]) / RATE
        is_chapter = cues[index][0] in CHAPTERS
        sentence = cues[index - 1][1][-1].rstrip("\"”’')").endswith((".", "!", "?"))
        retained = .32 if is_chapter else .155 if sentence else .12
        fraction = .24 if is_chapter else .45
        if gap < retained + .06:
            continue
        lower = math.ceil((previous[1] + .02 * RATE) / block)
        upper = math.floor((following[0] - .025 * RATE) / block)
        changes = np.diff(np.pad(silence[lower:upper], 1).astype(np.int8))
        spans = [(int(start + lower) * block, int(end + lower) * block)
                 for start, end in zip(np.flatnonzero(changes == 1), np.flatnonzero(changes == -1))]
        if not spans:
            continue
        start, end = max(spans, key=lambda span: span[1] - span[0])
        capacity = math.floor(min(gap - retained, gap * fraction, .23,
                                  (end - start) / RATE - .036) * FPS)
        if capacity > 0:
            removals.append(((start + end) // 2, capacity))
    return removals


def plan_pauses(cues, intervals, audio, missing_frames):
    if missing_frames >= 0:
        capacity = chapter_splices(cues, intervals, audio)
        return distribute(capacity, missing_frames), sum(frames for _, frames in capacity) / FPS
    capacity = removable_pauses(cues, intervals, audio)
    removals = distribute(capacity, -missing_frames)
    return ([(position - amount // 2, -amount) for position, amount in removals],
            sum(frames for _, frames in capacity) / FPS)


def normalized_master(audio, intervals, total_frames, splices):
    master = np.zeros((total_frames * SAMPLES_PER_FRAME, 2), dtype=np.float32)
    cursor = 0
    delay = 0
    for position, added in [*splices, (len(audio), 0)]:
        chunk = audio[cursor:position].copy()
        # Splices selected from quiet source windows retain consonants and breaths.
        fade = min(round(.006 * RATE), len(chunk) // 2)
        if cursor:
            chunk[:fade] *= np.linspace(0, 1, fade)[:, None]
        chunk[-fade:] *= np.linspace(1, 0, fade)[:, None]
        master[cursor + delay:position + delay] = chunk
        cursor = position + max(0, -added)
        delay += added
    measured, peak = loudness(master)
    gain = min(-16 - measured, -1.3 - peak)
    master *= 10**(gain / 20)
    corrected = [(start + sum(size for pos, size in splices if pos <= start),
                  end + sum(size for pos, size in splices if pos <= end))
                 for start, end in intervals]
    return master, corrected


def write_cues(path, cues, intervals, final_end):
    entries = []
    short_count, fast_count = 0, 0
    previous_end = 0
    for index, ((_, lines, _), (spoken_start, spoken_end)) in enumerate(zip(cues, intervals)):
        start = max(previous_end, spoken_start - round(.035 * RATE))
        following = (intervals[index + 1][0] - round(.037 * RATE)
                     if index + 1 < len(cues) else final_end)
        end = min(following, max(spoken_end + round(.17 * RATE), start + round(.92 * RATE)))
        if index + 1 == len(cues):
            end = final_end
        assert start < end, (index + 1, start, end)
        duration = (end - start) / RATE
        short_count += duration < .8
        fast_count += len(" ".join(lines)) / duration > 20
        entries.append("\n".join([str(index + 1), f"{timestamp(start)} --> {timestamp(end)}", *lines]))
        previous_end = end
    path.write_text("\n\n".join(entries) + "\n", encoding="utf-8", newline="\n")
    return short_count, fast_count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inspect", action="store_true", help="Report natural duration and proposed edit.")
    parser.add_argument("--natural", action="store_true", help="Keep chapter pauses at their original lengths.")
    args = parser.parse_args()
    source_directory = Path(__file__).resolve().parent
    app_directory = source_directory.parent
    cues = read_cues(app_directory / "subtitles.srt")
    source = source_directory / "brodie-source.flac"
    audio = ffmpeg(["-v", "error", "-i", str(source), "-ar", str(RATE),
                    "-ac", "2", "-f", "f32le", "pipe:1"]).stdout
    audio = np.frombuffer(audio, dtype="<f4").reshape(-1, 2)
    intervals = match_alignment(json.loads((source_directory / "brodie-alignment.json").read_text(encoding="utf-8")),
                                cues, len(audio))
    source_end, audible_end = final_spoken_end(audio, intervals[-1][1])
    caption_end = max(source_end, intervals[-1][1] + round(.17 * RATE))
    end_card_at = math.ceil(caption_end / SAMPLES_PER_FRAME)
    natural_frames = end_card_at + END_CARD * FPS
    splices, capacity = plan_pauses(cues, intervals, audio, TARGET * FPS - natural_frames)
    if args.natural:
        splices = []
    duration_frames = natural_frames + sum(samples // SAMPLES_PER_FRAME for _, samples in splices)
    report = {
        "source_seconds": len(audio) / RATE,
        "aligned_last_character_seconds": intervals[-1][1] / RATE,
        "audible_tail_seconds": audible_end / RATE,
        "natural_edit_seconds": natural_frames / FPS,
        "measured_pause_adjustment_capacity_seconds": capacity,
        "pause_adjustments": [{"source_seconds": pos / RATE, "seconds": size / RATE}
                              for pos, size in splices],
        "final_edit_seconds": duration_frames / FPS,
        "end_card_seconds": END_CARD,
    }
    if args.inspect:
        print(json.dumps(report, indent=2))
        return
    master, corrected = normalized_master(audio[:source_end], intervals, duration_frames, splices)
    loudness_i, peak = loudness(master)
    assert len(master) % SAMPLES_PER_FRAME == 0 and peak <= -1.0, peak
    report.update(lufs_i=loudness_i, dbtp=peak)
    caption_end = (duration_frames - END_CARD * FPS) * SAMPLES_PER_FRAME
    build = app_directory / "build"
    build.mkdir(exist_ok=True)
    short, fast = write_cues(build / "subtitles-brodie.srt", cues, corrected, caption_end)
    report.update(cues=len(cues), cues_under_point8_seconds=short, cues_above_20_chars_per_second=fast)
    with wave.open(str(build / "narration-brodie.wav"), "wb") as file:
        file.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        file.writeframes(np.rint(master * 32767).astype("<i2").tobytes())
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
