"""Assemble a voice-timed edit or wrap a finished H.264 movie in the Umpire player."""
import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import bundle
import captions
import picture

ASSETS = Path(__file__).resolve().parents[1] / "assets"
SIZES = {"draft": (960, 540), "hd": (1920, 1080), "uhd": (3840, 2160), "vertical": (1080, 1920)}


def ff(*args, cwd=None):
    subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-nostdin", "-n", *args], check=True, cwd=cwd)


def probe(path):
    return json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file",
        "-format_whitelist", "mov,wav,matroska,webm,ogg,avi,mpeg,mpegts,flv",
        "-show_streams", "-show_format", "-show_chapters", "-of", "json", path.resolve(strict=True)
    ]))


def assemble(plan, work, dest):
    cfg = json.loads(plan.read_text())
    root = plan.resolve().parent
    voice, titles, script, poster = [root / cfg[k] if cfg.get(k) else None for k in ("voice", "titles", "script", "poster")]
    duration = float(probe(voice)["format"]["duration"] if voice else cfg["duration"])
    frames = round(duration * 30)
    width, height = SIZES[cfg.get("size", "hd")]
    shots = cfg["shots"]
    cuts = [round(30 * x["at"]) for x in shots] + [frames]
    if not shots or cuts[0] != 0 or any(b <= a for a, b in zip(cuts, cuts[1:])):
        raise ValueError("Start at zero and increase shot times inside the narration")
    if voice and not cfg.get("captions"):
        raise ValueError("Include timed captions for the voiceover")
    cues = captions.load(root / cfg["captions"], duration) if cfg.get("captions") else []
    body = frames / 30
    lead, tail = (3.6, 3) if titles else (0, 0)
    total = lead + body + tail
    chapters = [(0, "Umpire")] if titles else []
    video_files, audio_inputs, filters = [], [], []

    def audio(path, length):
        n = len(filters)
        if path:
            audio_inputs.extend(["-i", path.resolve(strict=True)])
        else:
            audio_inputs.extend(["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"])
        samples = round(length * 48000)
        filters.append(f"[{n+1}:a]aresample=48000,aformat=channel_layouts=stereo,"
                       f"apad=whole_len={samples},atrim=end_sample={samples},asetpts=PTS-STARTPTS[a{n}]")

    def bookend(name, length):
        file = titles / f"{name}.mp4"
        stream = probe(file)["streams"][0]
        if (stream["width"], stream["height"], stream["avg_frame_rate"], float(stream["duration"])) != (width, height, "30/1", length):
            raise ValueError("Render titles at this plan's landscape size")
        shutil.copyfile(file, work / file.name)
        video_files.append(file.name)
        audio(file, length)

    if titles:
        bookend("intro", lead)
    audio(voice, body)
    for i, shot in enumerate(shots):
        name = f"clip{i}.mp4"
        if shot.get("chapter") or i == 0:
            chapters.append((lead + cuts[i]/30, shot.get("chapter") or "Start"))
        clip = {k: cfg[k] for k in ("source", "window", "masks") if k in cfg}
        clip.update(shot)
        clip.update(source=root / clip["source"], frames=cuts[i+1]-cuts[i])
        print(f"Shot {i+1}/{len(shots)} · {clip['frames']} frames", flush=True)
        picture.render(clip, work / name, width, height, ASSETS / "motion/printworks.png")
        video_files.append(name)
    if titles:
        bookend("outro", tail)
        chapters.append((lead + body, "Closing mark"))
    metadata = ";FFMETADATA1\n"
    for (a, label), (b, _) in zip(chapters, chapters[1:]+[(total, "")]):
        safe = re.sub(r"([\\;#=])", r"\\\1", " ".join(label.splitlines()))
        metadata += f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(1000*a)}\nEND={round(1000*b)}\ntitle={safe}\n"
    (work / "chapters.txt").write_text(metadata)
    (work / "clips.txt").write_text("".join(f"file {f}\n" for f in video_files))
    n = len(filters)
    filters.append("".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[mix]")
    subs, mapping = [], []
    if cues:
        offset = round(1000*lead)
        timed = [(a+offset, min(b, round(1000*body))+offset, text) for a,b,text in cues]
        (work / "movie.srt").write_text(captions.dump(timed))
        subs = ["-i", "movie.srt"]
        mapping = ["-map", f"{n+2}:s", "-c:s", "mov_text", "-metadata:s:s:0", "language=eng"]
    output = work / "final.mp4"
    ff("-f", "concat", "-safe", "1", "-i", "clips.txt", *audio_inputs,
       "-f", "ffmetadata", "-i", "chapters.txt", *subs, "-filter_complex", ";".join(filters),
       "-map", "0:v", "-map", "[mix]", *mapping, "-map_chapters", str(n+1), "-avoid_negative_ts", "disabled",
       "-c:v", "copy", "-bsf:v", "setts=pts=N*1000:dts=N*1000:duration=1000",
       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output, cwd=work)
    info = probe(output)
    video = info["streams"][0]
    if (abs(float(video["duration"])-total) > .034 or int(video["nb_frames"]) != round(total*30)
            or any(abs(float(t["start_time"])) > .001 for t in info["streams"][:2])
            or [c["tags"]["title"] for c in info["chapters"]] != [" ".join(label.splitlines()) for _, label in chapters]):
        raise ValueError("Check movie frame count, timing and chapters")
    ff("-i", output, "-f", "null", "-")
    bundle.package(output, dest, cfg["title"], script, voice, poster, work / "movie.srt" if cues else None)


def stitch(plan, dest):
    """Cut pickups and their captions at the same boundaries, with optional breath gaps."""
    parts = json.loads(plan.read_text())
    inputs, filters, cues = [], [], []
    cursor = 0
    for i, part in enumerate(parts):
        source = (plan.parent / part["source"]).resolve(strict=True)
        duration = float(probe(source)["format"]["duration"])
        start, end = round(part.get("in", 0)*1000), round(part.get("out", duration)*1000)
        gap = round(part.get("gap", 0)*1000)
        if not (0 <= start < end <= round(duration*1000) and gap >= 0):
            raise ValueError(f"Bad voice range at part {i+1}")
        timed = captions.load(plan.parent / part["captions"], duration)
        for a,b,text in timed:
            if b <= start or a >= end:
                continue
            if a < start or b > end:
                raise ValueError(f"Cut splits a caption at part {i+1}. Adjust the boundary or the cue.")
            cues.append((cursor+a-start, cursor+b-start, text))
        inputs.extend(["-i", source])
        length = end - start
        filters.append(f"[{i}:a:0]aresample=48000,aformat=channel_layouts=mono,"
                       f"atrim=start_sample={start*48}:end_sample={end*48},asetpts=PTS-STARTPTS,"
                       f"afade=t=in:d=0.005,afade=t=out:st={max(0,length-6)/1000}:d=0.005,"
                       f"apad=whole_len={(length+gap)*48}[a{i}]")
        cursor += length + gap
    (dest / "voice.srt").write_text(captions.dump(cues))
    n = len(parts)
    filters.append("".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[out]")
    ff(*inputs, "-filter_complex", ";".join(filters), "-map", "[out]", "-map_metadata", "-1",
       "-c:a", "pcm_s24le", dest / "voice.wav")
    if abs(float(probe(dest / "voice.wav")["format"]["duration"]) - cursor/1000) > .001:
        raise ValueError("Check pickup timing")


def excerpt(plan, work, dest):
    cfg = json.loads(plan.read_text())
    source = (plan.parent / cfg["source"]).resolve(strict=True)
    _, duration, _, subs = bundle._probe(source)
    start, end = round(cfg["in"]*1000), round(cfg["out"]*1000)
    if not 0 <= start < end <= round(duration*1000):
        raise ValueError("Invalid excerpt range")
    srt = source.with_suffix(".srt")
    if subs:
        srt = work / "original.srt"
        ff("-i", source, "-map", "0:s:0", srt)
    extra = []
    if srt.exists():
        cues = []
        for a,b,text in captions.load(srt, duration):
            if a < start < b or a < end < b:
                raise ValueError(f"Cut splits a caption at {a/1000}–{b/1000}s")
            if start <= a and b <= end:
                cues.append((a-start,b-start,text))
        if cues:
            (work / "excerpt.srt").write_text(captions.dump(cues))
            extra = ["-i", work / "excerpt.srt", "-map", "1:s", "-c:s", "mov_text", "-metadata:s:s:0", "language=eng"]
    output = work / "excerpt.mp4"
    ff("-ss", str(start/1000), "-t", str((end-start)/1000), "-i", source, *extra[:2],
       "-map", "0:v:0", "-map", "0:a:0?", *extra[2:], "-map_metadata", "-1", "-map_chapters", "-1",
       "-c:v", "libx264", "-threads", "6", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output)
    bundle.package(output, dest, cfg["title"])


def scan(source, dest, step):
    if not 0 < step < float("inf"):
        raise ValueError("Choose a positive sampling interval")
    data = probe(source)
    duration = float(data["format"]["duration"])
    times = [n * step for n in range(int(duration / step)+1) if n * step < duration]
    for i, t in enumerate(times):
        name = f"{i:04d}-{int(t//60):02}m{t%60:05.2f}s.jpg"
        ff("-ss", str(t), "-i", source.resolve(), "-frames:v", "1", "-vf", "scale=480:-2",
           "-q:v", "4", "-update", "1", dest / name)
        if not (dest / name).is_file():
            raise ValueError(f"No frame at {t}s")
    print(f"{duration:.2f} seconds · {len(times)} samples")


def web(source, dest):
    bundle._probe(source)
    movie = dest / "umpire-in-chatgpt.mp4"
    ff("-i", source.resolve(), "-map", "0:v:0", "-map", "0:a:0?", "-map_metadata", "-1",
       "-map_chapters", "-1", "-vf", "scale=min(1920\\,iw):-2:flags=lanczos,setsar=1",
       "-c:v", "libx264", "-threads", "7", "-preset", "fast", "-crf", "21", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "144k", "-movflags", "+faststart", movie)
    for name, target in (("Umpire.vtt", "en.vtt"), ("poster.jpg", "poster.jpg"), ("Umpire-script.txt", "transcript.txt")):
        shutil.copyfile(source.parent / name, dest / target)
    print(f"Web copy {movie.stat().st_size/1e6:.1f} MB")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="action", required=True)
    for name in ("package", "build", "scan", "web", "stitch", "excerpt"):
        cmd = commands.add_parser(name)
        cmd.add_argument("input", type=Path)
        cmd.add_argument("output", type=Path)
        if name == "package":
            cmd.add_argument("--title", required=True)
            for arg in ("script", "voice", "poster", "srt"):
                cmd.add_argument("--"+arg, type=Path)
        if name == "scan":
            cmd.add_argument("--step", type=float, default=30)
    args = parser.parse_args()
    target = args.output.resolve()
    if args.output.is_symlink() or target.exists():
        parser.error("Choose a fresh output directory")
    os.umask(0o077)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        work = Path(tmp)
        dest = work / "bundle"
        dest.mkdir()
        if args.action == "build":
            assemble(args.input, work, dest)
        elif args.action == "stitch":
            stitch(args.input, dest)
        elif args.action == "excerpt":
            excerpt(args.input, work, dest)
        elif args.action == "scan":
            scan(args.input, dest, args.step)
        elif args.action == "web":
            web(args.input.resolve(), dest)
        else:
            bundle.package(args.input, dest, args.title, args.script, args.voice, args.poster, args.srt)
        dest.rename(target)
    print(((target / "index.html") if (target / "index.html").exists() else target).as_uri())


if __name__ == "__main__":
    main()
