#!/usr/bin/env python3
"""Decode and inspect the recreated short, then make a 15-beat QA sheet."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]


def run(cmd: list[str], *, capture: bool = False) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, check=True, text=True, capture_output=capture)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("video", type=Path)
    p.add_argument("--sheet", type=Path, default=ROOT / "out/boruto/recreated_qa/contact_sheet.jpg")
    p.add_argument("--report", type=Path, default=ROOT / "out/boruto/recreated_qa/report.json")
    args = p.parse_args()
    video = args.video.resolve()
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    args.sheet.parent.mkdir(parents=True, exist_ok=True)
    args.report.parent.mkdir(parents=True, exist_ok=True)

    info = subprocess.run([ffmpeg, "-hide_banner", "-i", str(video)], capture_output=True, text=True)
    text = info.stdout + info.stderr
    duration = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", text)
    video_stream = re.search(r"Stream #.*Video:.*?(\d{2,5})x(\d{2,5})", text)
    audio_stream = re.search(r"Stream #.*Audio:.*?(\d+) Hz, (\w+)", text)
    decode = subprocess.run([ffmpeg, "-v", "error", "-i", str(video), "-map", "0:v:0", "-f", "null", "-"], capture_output=True, text=True)
    audio_decode = subprocess.run([ffmpeg, "-v", "error", "-i", str(video), "-map", "0:a:0", "-f", "null", "-"], capture_output=True, text=True)
    counted = subprocess.run([ffmpeg, "-hide_banner", "-i", str(video), "-map", "0:v:0", "-f", "null", "-"], capture_output=True, text=True)
    frames = re.findall(r"frame=\s*(\d+)", counted.stdout + counted.stderr)
    frame_count = int(frames[-1]) if frames else None
    seconds = None
    if duration:
        seconds = int(duration.group(1)) * 3600 + int(duration.group(2)) * 60 + float(duration.group(3))
    dimensions = [int(video_stream.group(1)), int(video_stream.group(2))] if video_stream else None
    audio = list(audio_stream.groups()) if audio_stream else None
    report = {
        "video": str(video),
        "bytes": video.stat().st_size,
        "sha256": hashlib.sha256(video.read_bytes()).hexdigest(),
        "duration_seconds": seconds,
        "dimensions": dimensions,
        "decoded_frames": frame_count,
        "audio": audio,
        "decode_returncode": decode.returncode,
        "decode_errors": decode.stderr.strip(),
        "audio_decode_returncode": audio_decode.returncode,
        "audio_decode_errors": audio_decode.stderr.strip(),
        "expected": {"duration_seconds": 30.0, "dimensions": [1080, 1920], "decoded_frames": 900, "audio_rate": "48000", "audio_channels": "stereo"},
    }
    report["passed"] = bool(
        decode.returncode == 0 and not decode.stderr.strip()
        and audio_decode.returncode == 0 and not audio_decode.stderr.strip()
        and frame_count == 900 and seconds is not None and abs(seconds - 30.0) < .05
        and dimensions == [1080, 1920]
        and audio is not None and audio[0] == "48000" and audio[1] == "stereo"
    )

    # One frame from the middle of each two-second beat.
    tile_dir = args.sheet.parent / "beats"
    tile_dir.mkdir(parents=True, exist_ok=True)
    tiles = []
    for beat in range(15):
        out = tile_dir / f"beat_{beat + 1:02d}.jpg"
        run([ffmpeg, "-y", "-v", "error", "-ss", str(beat * 2 + 1), "-i", str(video), "-frames:v", "1", str(out)])
        im = Image.open(out).convert("RGB")
        im.thumbnail((216, 384))
        tile = Image.new("RGB", (226, 414), "#171522")
        tile.paste(im, ((226 - im.width) // 2, 22))
        ImageDraw.Draw(tile).text((8, 5), f"{beat + 1:02d}", fill="white")
        tiles.append(tile)
    sheet = Image.new("RGB", (226 * 5, 414 * 3), "#171522")
    for i, tile in enumerate(tiles):
        sheet.paste(tile, ((i % 5) * 226, (i // 5) * 414))
    sheet.save(args.sheet, quality=92)
    report["contact_sheet"] = str(args.sheet)
    args.report.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    if not report["passed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
