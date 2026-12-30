"""Package an existing movie and optional movie-relative captions for offline review."""
import base64
import html
import json
import math
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

import captions

PLAYER = Path(__file__).resolve().parents[1] / "assets" / "player"
MOVIE = ["-protocol_whitelist", "file", "-f", "mov", "-i"]


def _probe(source):
    if not source.is_file() or source.suffix.lower() != ".mp4":
        raise ValueError("Provide a local H.264 MP4 file")
    entries = ("format=duration:stream=codec_name,codec_type,width,height:"
               "stream_tags=language:chapter=start_time:chapter_tags=title")
    info = json.loads(subprocess.check_output(
        ["ffprobe", "-v", "error", "-of", "json", "-show_entries", entries, *MOVIE, source]))
    video = next((s for s in info["streams"] if s["codec_type"] == "video"), {})
    duration = float(info["format"]["duration"])
    if video.get("codec_name") != "h264" or not math.isfinite(duration) or duration <= 0:
        raise ValueError("Expected a playable H.264 video")
    subs = [s for s in info["streams"] if s["codec_type"] == "subtitle"]
    if len(subs) > 1:
        raise ValueError("Export one subtitle track so the player and downloads match")
    return video, duration, info.get("chapters", []), subs


def _clock(t):
    return f"{int(t)//60}:{int(t)%60:02}"


def _options(chapters, duration):
    points = [(float(c["start_time"]), c.get("tags", {}).get("title") or f"Chapter {i}")
              for i, c in enumerate(chapters, 1)]
    if not points or points[0][0] > 0:
        points.insert(0, (0, "Start"))
    options = []
    previous = -1
    for t, name in points:
        if not (0 <= t < duration and t > previous):
            raise ValueError(f"Invalid chapter time {t}")
        options.append(f'<option value="{t}">{_clock(t)}　{html.escape(name)}</option>')
        previous = t
    return "\n".join(options)


def _js(value):
    return json.dumps(value).replace("<", r"\u003c")


def _asset(name):
    return base64.b64encode((PLAYER / name).read_bytes()).decode("ascii")


def package(source, dest, title, script=None, voice=None, poster=None, srt=None):
    """Build the player and Umpire.zip in an existing empty staging directory."""
    source, dest = Path(source).resolve(), Path(dest).resolve()
    title = " ".join(title.split())
    if not title or any(dest.iterdir()):
        raise ValueError("Provide a title and an empty destination directory")
    video, duration, chapters, subs = _probe(source)
    options = _options(chapters, duration)
    ffmpeg = ["ffmpeg", "-nostdin", "-v", "error", "-n"]
    cues = captions.load(srt, duration) if srt else []
    output = dest / "Umpire.srt"
    if subs:
        subprocess.run([*ffmpeg, *MOVIE, source, "-map", "0:s:0", "-f", "srt", output], check=True)
        embedded = captions.load(output, duration)
        if cues and embedded != cues:
            raise ValueError("Supplied subtitles differ from the movie. Check the timeline and text.")
        cues = embedded
    links = []
    files = ["Umpire.mp4", "poster.jpg", "index.html", "archivo-OFL.txt", "archivo-black-OFL.txt"]
    for name in files[-2:]:
        shutil.copyfile(PLAYER / name, dest / name)

    def link(name, label, download=True):
        files.append(name)
        attr = " download" if download else ""
        links.append(f'<a href="{name}"{attr}>{label}</a>')

    if script or cues:
        text = (Path(script).read_text(encoding="utf-8-sig") if script else
                " ".join(t.replace("\n", " ") for _, _, t in cues) + "\n")
        if not text.strip():
            raise ValueError("Empty transcript")
        (dest / "Umpire-script.txt").write_text(text, encoding="utf-8")
        link("Umpire-script.txt", "Transcript", False)
    if voice:
        with Path(voice).open("rb") as stream:
            if stream.read(12)[8:] != b"WAVE":
                raise ValueError("Expected WAV narration")
        shutil.copyfile(voice, dest / "Umpire-voiceover.wav")
        link("Umpire-voiceover.wav", "Voice-over")
    vtt = None
    if cues:
        output.write_text(captions.dump(cues), encoding="utf-8")
        vtt = captions.dump(cues, vtt=True)
        (dest / "Umpire.vtt").write_text(vtt, encoding="utf-8")
        link("Umpire.srt", "SRT")
        link("Umpire.vtt", "VTT")
    image = dest / "poster.jpg"
    if poster:
        shutil.copyfile(poster, image)
    else:
        subprocess.run([*ffmpeg, "-ss", str(min(2.8, duration/2)), *MOVIE, source,
                        "-map", "0:v:0", "-frames:v", "1", "-q:v", "2", "-update", "1", image],
                       check=True)
    with image.open("rb") as stream:
        if stream.read(3) != b"\xff\xd8\xff":
            raise ValueError("Expected a JPEG poster")
    code = subs[0].get("tags", {}).get("language", "eng") if subs else "eng"
    lang, label = {"eng": ("en", "English"), "fra": ("fr", "French"),
                   "lit": ("lt", "Lithuanian")}.get(code, (code, code.upper()))
    fields = dict(title=html.escape(title), duration=_clock(duration), chapters=options,
                  language=html.escape(label) if cues else "Video", links="".join(links),
                  aspect=f"{int(video['width'])} / {int(video['height'])}",
                  archivo=_asset("archivo.woff2"), heavy=_asset("archivo-black.woff2"),
                  icon=_asset("umpire.webp"), captions=_js(vtt), trackName=_js(label), lang=_js(lang))
    template = (PLAYER / "index.html.in").read_text(encoding="utf-8")
    page = re.sub(r"{{(\w+)}}", lambda m: fields[m[1]], template)
    (dest / "index.html").write_text(page, encoding="utf-8")
    shutil.copyfile(source, dest / "Umpire.mp4")
    with zipfile.ZipFile(dest / "Umpire.zip", "x") as archive:
        for name in files:
            archive.write(dest / name, name)
    return dest / "index.html"
