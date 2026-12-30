import json
import math
import subprocess
from pathlib import Path


def _timing(anchors, span, duration):
    points = [(0, 0), *(tuple(map(float, pair)) for pair in anchors), (span, duration)]
    expression = str(duration)
    for (a, b), (c, d) in reversed(list(zip(points, points[1:]))):
        if not (a < c and b < d):
            raise ValueError("Timing anchors must increase strictly inside the shot")
        expression = f"if(lt(T,{c}),{b}+(T-{a})*{(d-b)/(c-a)},{expression})"
    return f"settb=1/30000,setpts='({expression})/TB',fps=30"


def _camera(zoom, w, h, duration):
    if not zoom:
        return f"scale={w}:{h}", 0.5, 0.5
    a, b, c, d, z, x, y = map(float, zoom)
    if not (0 <= a < b <= c < d <= duration and 1 <= z <= 3 and 0 <= x <= 1 and 0 <= y <= 1):
        raise ValueError("Invalid zoom times, factor or focal point")
    u = f"clip(min((t-{a})/{b-a},({d}-t)/{d-c}),0,1)"
    ease = f"st(0,{u});1+{z-1}*ld(0)^3*(10+ld(0)*(-15+6*ld(0)))"
    return f"scale=w='2*round({w/2}*({ease}))':h=-2:eval=frame", x, y


def _wipe(width, height, frames):
    unit = max(1, round(width / 480))
    stripe = f"color=0x101010:s={36*unit}x{2*math.ceil(height*0.55)}:d=0.03"
    for x, w, color in [(1, 6, "2060A7"), (8, 7, "FC87AD"), (16, 19, "FFC824")]:
        stripe += f",drawbox=x={x*unit}:w={w*unit}:c=0x{color}:t=fill"
    u = f"(n/{min(16, frames)})"
    return (
        f";{stripe},format=yuva420p,rotate=0.235:ow=rotw(0.235):oh=roth(0.235):c=black@0[ink];"
        f"[stage][ink]overlay=x='-w+(W+w)*{u}^2*(3-2*{u})':y=(H-h)/2:enable='lt(n,{min(16,frames)})'"
    )


def render(shot, target, width, height, background):
    source = Path(shot["source"]).resolve(strict=True)
    background = background.resolve(strict=True)
    target = target.absolute()
    frames = shot["frames"]
    if any(type(n) is not int or n <= 0 for n in (width, height, frames)) or width % 2 or height % 2:
        raise ValueError("Expected positive frames and even canvas dimensions")
    start, end = float(shot["in"]), float(shot["out"])
    if not (0 <= start < end < math.inf and source.is_file() and background.is_file()):
        raise ValueError("Expected a valid time range and local media")
    video = ["-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm,avi,mpeg,mpegts,flv,ogg"]
    probe = ["ffprobe", "-v", "error", *video, "-select_streams", "v:0",
             "-show_entries", "stream=width,height,duration,nb_frames", "-of", "json"]
    streams = json.loads(subprocess.check_output([*probe, source]))["streams"]
    if not streams:
        raise ValueError("Recording contains no video stream")
    info = streams[0]
    sw, sh = info["width"], info["height"]
    if end > float(info.get("duration", math.inf)) + 1/30:
        raise ValueError("Shot extends beyond the source")

    def rectangle(rect):
        x, y, w, h = rect
        if not (all(type(v) is int for v in rect) and 0 <= x < x+w <= sw and 0 <= y < y+h <= sh):
            raise ValueError("Pixel rectangle outside the recording")
        return x, y, w, h

    left, top, cw, ch = rectangle(shot.get("window", [0, 0, sw, sh]))
    fit = 0.93 * min(width / cw, height / ch)
    w, h = 2*round(cw*fit/2), 2*round(ch*fit/2)
    camera, x, y = _camera(shot.get("zoom"), w, h, frames/30)
    timing = _timing(shot.get("anchors", []), end-start, frames/30)
    filters = ["setpts=PTS-STARTPTS", timing, f"tpad=stop_mode=clone:stop={frames}"]
    for rect in shot.get("masks", []):
        mx, my, mw, mh = rectangle(rect)
        filters.append(f"drawbox=x={mx}:y={my}:w={mw}:h={mh}:c=0x181818:t=fill")
    filters.append(f"crop={cw}:{ch}:{left}:{top}:exact=1,format=yuva420p")
    radius = max(2, round(min(cw, ch)/65))
    corner = f"hypot(max(abs(X+0.5-W/2)-W/2+{radius},0),max(abs(Y+0.5-H/2)-H/2+{radius},0))"
    graph = (
        f"[0:v:0]{','.join(filters)}[clip];"
        f"nullsrc=s={cw}x{ch}:d=0.03,format=gray,geq=lum='255*clip({radius}+0.5-{corner},0,1)'[mask];"
        f"[clip][mask]alphamerge,{camera}[window];"
        f"[1:v:0]scale={width}:{height}:force_original_aspect_ratio=increase:out_color_matrix=bt709,"
        f"crop={width}:{height},format=yuv420p,eq=saturation=0.78:contrast=0.76:brightness=-0.12,"
        f"loop=loop=-1:size=1[bg];"
        f"[bg][window]overlay=x=({width}-{w})/2+({w}-w)*{x}:y=({height}-{h})/2+({h}-h)*{y}:shortest=1[stage]"
    )
    graph += _wipe(width, height, frames) + "," if shot.get("wipe") else ";[stage]"
    graph += "setsar=1,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709[out]"
    subprocess.run([
        "ffmpeg", "-v", "error", "-nostdin", "-n", "-filter_complex_threads", "3",
        *video, "-ss", str(start), "-t", str(end-start), "-noautorotate", "-i", source,
        "-protocol_whitelist", "file", "-f", "png_pipe", "-framerate", "30", "-i", background,
        "-filter_complex", graph, "-map", "[out]", "-map_metadata", "-1", "-map_chapters", "-1",
        "-an", "-frames:v", str(frames), "-c:v", "libx264", "-threads", "4", "-preset", "veryfast",
        "-crf", "14", "-g", "60", "-bf", "0", "-pix_fmt", "yuv420p", "-colorspace", "bt709",
        "-color_trc", "bt709", "-color_primaries", "bt709", "-video_track_timescale", "30000", "-f", "mp4", target,
    ], check=True)
    result = json.loads(subprocess.check_output([*probe, target]))["streams"]
    if not result or int(result[0]["nb_frames"]) != frames:
        raise ValueError("Incomplete rendered shot")
