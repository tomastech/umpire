"""Read narration-relative captions. Durations are seconds, cue times are milliseconds."""
import json
import re
from pathlib import Path

STAMP = r"(\d{2,}):([0-5]\d):([0-5]\d)[,.](\d{3})"


def _display(text):
    return re.sub(r"\b(I’m|I'm|I am|My name is|my name is)(\s+)Thomas\b", r"\1\2Tomas", text)


def _wrap(text):
    text = _display(" ".join(text.split()))
    if len(text) <= 42:
        return text
    splits = [i for i, c in enumerate(text) if c == " " and max(i, len(text)-1-i) <= 42]
    if splits:
        def score(i):
            previous, following = text[:i].split()[-1], text[i+1:].split()[0]
            orphan = previous.lower() in {"a", "an", "the", "i", "we", "you", "to", "my", "our"}
            boundary = following.lower() in {"with", "and", "to", "before", "after", "when"}
            return abs(2*i - len(text)) + 18*orphan - 12*(text[i-1] in ",.!?:;") - 9*boundary
        at = min(splits, key=score)
        return text[:at] + "\n" + text[at+1:]


def _clock(fields):
    h, m, s, ms = map(int, fields)
    return ((h * 60 + m) * 60 + s) * 1000 + ms


def _srt(raw):
    for n, block in enumerate(re.split(r"\n[ \t]*\n+", raw.strip()), 1):
        lines = block.splitlines()
        if lines and lines[0].strip().isdigit():
            lines.pop(0)
        match = re.fullmatch(STAMP + r"\s*-->\s*" + STAMP, lines[0].strip()) if lines else None
        if not match or len(lines) < 2:
            raise ValueError(f"Invalid SRT cue {n}")
        text = _display("\n".join(line.strip() for line in lines[1:]))
        if len(lines) > 3 or max(map(len, text.splitlines()), default=0) > 42:
            text = _wrap(text)
        yield _clock(match.groups()[:4]), _clock(match.groups()[4:]), text


def _check(items, limit):
    previous = 0
    for i, (start, end, text) in enumerate(items, 1):
        if not previous <= start < end <= limit:
            raise ValueError(f"Invalid or overlapping timing at item {i} ({start}–{end} ms)")
        if not text or not text.strip() or "-->" in text:
            raise ValueError(f"Invalid text at item {i}. Split long cues to fit two 42-character lines.")
        previous = end
    if not items:
        raise ValueError("No captions found")
    return items


def _group(words, limit):
    # Choose phrase breaks across the entire reading so the last word rarely stands alone.
    best = {len(words): (0, None)}
    for i in reversed(range(len(words))):
        start = words[i][0]
        phrase = ""
        for j in range(i, len(words)):
            _, end, word = words[j]
            phrase += ("" if not phrase or word[0] in ".,!?:;" else " ") + word
            text = _wrap(phrase)
            if not text or (j > i and end - start > 5500):
                break
            gap = words[j+1][0] - end if j+1 < len(words) else limit - end
            tail = min(gap, 240)
            cost = 1 + max(0, 1000 - end - tail + start)/250 + best[j+1][0]
            cost += max(0, len(text)*50 - end - tail + start)/350
            cost -= min(gap, 350)/400 + 0.4*(phrase[-1] in ",;:")
            if i not in best or cost < best[i][0]:
                best[i] = (cost, (start, end + tail, text, j+1))
            if gap >= 350 or phrase[-1] in ".!?":
                break
        if i not in best:
            raise ValueError(f"Word {i+1} exceeds 42 characters. Supply timed SRT instead.")
    i = 0
    while i < len(words):
        start, end, text, i = best[i][1]
        yield start, end, text


def load(path, duration):
    raw = Path(path).read_text(encoding="utf-8-sig")
    limit = round(duration * 1000)
    if raw.lstrip().startswith("{"):
        data = json.loads(raw)
        try:
            rows = data.get("words") or data["original_words"]
            words = [(round(float(w["start_time"])*1000), round(float(w["end_time"])*1000),
                      w["text"].strip()) for w in rows]
        except (KeyError, AttributeError, TypeError, OverflowError) as exc:
            raise ValueError("Expected HeyGen words with text, start_time and end_time") from exc
        return _check(list(_group(_check(words, limit), limit)), limit)
    return _check(list(_srt(raw)), limit)


def dump(cues, vtt=False):
    def stamp(ms):
        seconds, fraction = divmod(ms, 1000)
        return f"{seconds//3600:02}:{seconds//60%60:02}:{seconds%60:02}{'.' if vtt else ','}{fraction:03}"
    blocks = ["WEBVTT"] if vtt else []
    for i, (start, end, text) in enumerate(_check(list(cues), float("inf")), 1):
        prefix = "" if vtt else f"{i}\n"
        blocks.append(f"{prefix}{stamp(start)} --> {stamp(end)}\n{text}")
    return "\n\n".join(blocks) + "\n"


if __name__ == "__main__":
    demo = list(_group([(0, 200, "I’m"), (240, 680, "Thomas."), (900, 1400, "Thomas")], 1600))
    assert [t for _, _, t in demo] == ["I’m Tomas.", "Thomas"]
    assert list(_srt(dump(demo))) == demo and dump(demo, True).startswith("WEBVTT\n\n00:00:00.000")
