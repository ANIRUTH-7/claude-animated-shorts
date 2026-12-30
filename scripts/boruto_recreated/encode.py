#!/usr/bin/env python3
"""Encode the deterministic browser frames and mux the verbatim narration mix."""
from __future__ import annotations

import argparse
import subprocess
from pathlib import Path

import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[2]
FRAME_COUNT = 900


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--frames", type=Path, default=ROOT / "out/boruto/recreated/frames")
    p.add_argument("--audio", type=Path, default=ROOT / "out/boruto/audio/upgraded_mix.wav")
    p.add_argument("--output", type=Path, default=ROOT / "boruto_ricksclips_recreated_30s.mp4")
    p.add_argument("--width", type=int, default=1080)
    p.add_argument("--height", type=int, default=1920)
    args = p.parse_args()
    frames = args.frames.resolve()
    expected = [frames / f"frame_{i:04d}.jpg" for i in range(FRAME_COUNT)]
    missing = [str(path) for path in expected if not path.is_file()]
    extras = sorted(path.name for path in frames.glob("frame_*.jpg") if path not in expected)
    if missing or extras:
        raise SystemExit(f"Frame sequence must contain exactly frame_0000.jpg through frame_0899.jpg; missing={len(missing)}, extras={extras[:5]}")
    if not args.audio.is_file():
        raise SystemExit(f"Missing audio mix: {args.audio}")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg, "-y", "-framerate", "30", "-start_number", "0",
        "-i", str(frames / "frame_%04d.jpg"), "-i", str(args.audio),
        "-map", "0:v:0", "-map", "1:a:0",
        "-vf", f"scale={args.width}:{args.height}:flags=lanczos",
        "-frames:v", str(FRAME_COUNT), "-r", "30",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
        "-t", "30", "-movflags", "+faststart", str(args.output),
    ]
    subprocess.run(cmd, check=True)
    print(args.output)


if __name__ == "__main__":
    main()
