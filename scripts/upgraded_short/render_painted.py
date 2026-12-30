#!/usr/bin/env python3
"""Render the painted, motion-manga upgrade directly to a downloadable MP4.

The source plates are original generated artwork. Camera moves, crops, ink
transitions, glitch/crack treatments, fog, and bloom are rendered locally; no
preview server is required. Run with .venv/bin/python.
"""
from __future__ import annotations

import argparse
import math
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "out" / "boruto"
W, H = 720, 1280
BW, BH = 1080, 1920
FPS = 30
DURATION = 30
SHOT_FRAMES = 60
INK = (36, 23, 38)

PLATE_PATHS = {
    key: ROOT / "assets" / "upgraded" / "plates" / f"{key}.jpg"
    for key in ("01", "02", "03", "04", "05", "06", "07", "08", "09", "action", "close")
}

# Fifteen distinct two-second beats. Alternate full-frame and inset compositions
# so consecutive shots never have the same framing/size.
SHOTS = [
    dict(src="01", zoom=(1.00, 1.18), focus=(.50, .46), style="full", action=True),
    dict(src="02", zoom=(1.18, 1.38), focus=(.50, .34), style="inset"),
    dict(src="03", zoom=(1.00, 1.28), focus=(.48, .48), style="full", action=True),
    dict(src="04", zoom=(1.22, 1.48), focus=(.50, .34), style="full"),
    dict(src="05", zoom=(1.00, 1.22), focus=(.50, .43), style="inset", energy="cyan", dark=True),
    dict(src="06", zoom=(1.08, 1.28), focus=(.50, .43), style="full"),
    dict(src="07", zoom=(1.00, 1.30), focus=(.50, .48), style="full", action=True),
    dict(src="08", zoom=(1.20, 1.46), focus=(.50, .34), style="inset", energy="red"),
    dict(src="09", zoom=(1.00, 1.24), focus=(.50, .46), style="full", glitch=.65, dark=True, fog=True),
    dict(src="09", zoom=(1.38, 1.62), focus=(.56, .48), style="inset", glitch=.75, dark=True, fog=True, hue=True),
    dict(src="action", zoom=(1.00, 1.26), focus=(.50, .45), style="full", energy="rasengan", action=True),
    dict(src="06", zoom=(1.28, 1.54), focus=(.50, .34), style="full", crack=True),
    dict(src="05", zoom=(1.00, 1.20), focus=(.50, .44), style="inset", seals=True, dark=True, fog=True),
    dict(src="close", zoom=(1.18, 1.40), focus=(.50, .30), style="full", golden=True, flash=True),
    dict(src="split", style="split", glitch=.35, action=True),
]


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def ease(t):
    t = clamp(t, 0, 1)
    return t * t * (3 - 2 * t)


def load_plates():
    plates = {}
    for key, path in PLATE_PATHS.items():
        if not path.exists():
            raise FileNotFoundError(path)
        im = Image.open(path).convert("RGB")
        plates[key] = ImageOps.fit(im, (BW, BH), Image.Resampling.LANCZOS)
    return plates


PLATES = load_plates()


def crop_frame(base, spec, local_t, zoom_mul=1.0):
    z0, z1 = spec.get("zoom", (1.0, 1.0))
    z = (z0 + (z1 - z0) * ease(local_t / 2)) * zoom_mul
    fx, fy = spec.get("focus", (.5, .5))
    # A small lateral drift keeps the opening frame mid-action rather than a
    # static centered portrait.
    direction = -1 if int(spec.get("_index", 0)) % 2 else 1
    fx += direction * .025 * (local_t / 2 - .5)
    fy += .018 * (local_t / 2 - .5)
    cw, ch = BW / z, BH / z
    cx, cy = fx * BW, fy * BH
    x0 = clamp(cx - cw / 2, 0, BW - cw)
    y0 = clamp(cy - ch / 2, 0, BH - ch)
    crop = base.crop((int(x0), int(y0), int(x0 + cw), int(y0 + ch)))
    return crop.resize((W, H), Image.Resampling.LANCZOS)


def split_frame(local_t):
    # Three original plates become a three-panel finale. The panels are made
    # locally rather than asking an image model for a collage.
    sources = ["action", "06", "04"]
    panel_h = 400
    gap = 40
    canvas = Image.new("RGB", (W, H), INK)
    for i, key in enumerate(sources):
        base = PLATES[key]
        # Wide crops emphasize each character's face/action in a horizontal panel.
        crop_h = BH * .54
        cy = BH * (.38 if i != 1 else .43)
        y0 = clamp(cy - crop_h / 2, 0, BH - crop_h)
        crop = base.crop((0, int(y0), BW, int(y0 + crop_h)))
        panel = ImageOps.fit(crop, (W, panel_h), Image.Resampling.LANCZOS)
        canvas.paste(panel, (0, i * (panel_h + gap)))
    d = ImageDraw.Draw(canvas)
    for y in (panel_h, panel_h * 2 + gap):
        d.rectangle((0, y, W, y + gap), fill=INK)
        d.line((0, y + gap // 2, W, y + gap // 2), fill=(103, 218, 232), width=3)
    return canvas


def make_vignette():
    yy, xx = np.mgrid[0:160, 0:90]
    x = (xx - 45) / 45
    y = (yy - 80) / 80
    r = np.sqrt(x * x + y * y) / 1.35
    alpha = np.clip((r - .35) * 105, 0, 82).astype(np.uint8)
    a = Image.fromarray(alpha, "L").resize((W, H), Image.Resampling.BICUBIC)
    overlay = Image.new("RGBA", (W, H), (10, 8, 20, 0))
    overlay.putalpha(a)
    return overlay


VIGNETTE = make_vignette()


def make_fog(seed):
    rng = np.random.default_rng(seed)
    small = Image.new("RGBA", (180, 320), (0, 0, 0, 0))
    d = ImageDraw.Draw(small)
    for _ in range(16):
        x = int(rng.integers(-30, 210)); y = int(rng.integers(80, 330))
        rx = int(rng.integers(25, 85)); ry = int(rng.integers(15, 55))
        d.ellipse((x - rx, y - ry, x + rx, y + ry), fill=(190, 207, 232, int(rng.integers(8, 24))))
    small = small.filter(ImageFilter.GaussianBlur(18))
    return small.resize((W, H), Image.Resampling.BICUBIC)


FOG = [make_fog(i + 4) for i in range(3)]


def make_speed_lines(seed):
    rng = np.random.default_rng(seed)
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = W // 2, H // 2
    for i in range(48):
        a = i / 48 * math.tau + rng.uniform(-.025, .025)
        r0 = rng.uniform(170, 330); r1 = rng.uniform(650, 1000)
        p0 = (cx + math.cos(a) * r0, cy + math.sin(a) * r0)
        p1 = (cx + math.cos(a) * r1, cy + math.sin(a) * r1)
        d.line((p0, p1), fill=(255, 248, 226, int(rng.integers(18, 48))), width=int(rng.integers(1, 4)))
    return im


SPEED = [make_speed_lines(i + 20) for i in range(3)]


def make_crack():
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(77)
    points = [(360, -20)]
    for y in range(60, H + 80, 70):
        points.append((360 + int(rng.integers(-85, 86)), y))
    d.line(points, fill=(255, 248, 224, 210), width=10, joint="curve")
    d.line(points, fill=(20, 12, 28, 235), width=4, joint="curve")
    for i in range(1, len(points) - 1, 2):
        x, y = points[i]
        branch = [(x, y), (x + int(rng.integers(-150, 151)), y + 75), (x + int(rng.integers(-190, 191)), y + 145)]
        d.line(branch, fill=(255, 248, 224, 170), width=6, joint="curve")
        d.line(branch, fill=(20, 12, 28, 220), width=3, joint="curve")
    return im


CRACK = make_crack()


def make_energy(kind):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = 360, 610
    color = (90, 225, 240) if kind in ("cyan", "rasengan") else (255, 70, 90)
    # Soft radial core.
    for r in range(150, 10, -10):
        alpha = int(2 + 30 * (1 - r / 150))
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, alpha))
    for i in range(4):
        r = 75 + i * 30
        d.ellipse((cx - r, cy - r * .55, cx + r, cy + r * .55), outline=(*color, 150 - i * 20), width=5)
    return im.filter(ImageFilter.GaussianBlur(3))


ENERGY = {k: make_energy(k) for k in ("cyan", "red", "rasengan")}


def add_bloom(im, amount=.18):
    small = im.resize((W // 2, H // 2), Image.Resampling.BILINEAR)
    a = np.asarray(small).astype(np.float32)
    bright = np.clip(a - 175, 0, None) * 1.25
    b = Image.fromarray(np.clip(bright, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(12))
    b = b.resize((W, H), Image.Resampling.BILINEAR)
    added = ImageChops.add(im, b)
    return Image.blend(im, added, amount)


def glitch(im, frame, amount):
    if amount <= 0:
        return im
    a = np.array(im)
    rng = np.random.default_rng(frame * 97 + 11)
    for _ in range(12):
        y = int(rng.integers(0, H - 20)); h = int(rng.integers(3, 30))
        shift = int(rng.integers(-35, 36) * amount)
        a[y:y + h] = np.roll(a[y:y + h], shift, axis=1)
    shift = max(1, int(9 * amount))
    a[..., 0] = np.roll(a[..., 0], shift, axis=1)
    a[..., 2] = np.roll(a[..., 2], -shift, axis=1)
    out = Image.fromarray(a)
    d = ImageDraw.Draw(out, "RGBA")
    for _ in range(5):
        y = int(rng.integers(0, H)); d.line((0, y, W, y), fill=(80, 230, 240, 80), width=2)
    return out


def apply_effects(im, spec, frame, local_t, index):
    # Painted colour grade and atmospheric lighting.
    im = ImageEnhance.Color(im).enhance(1.08)
    im = ImageEnhance.Contrast(im).enhance(1.04)
    if spec.get("dark"):
        im = ImageEnhance.Brightness(im).enhance(.80)
        im = ImageEnhance.Color(im).enhance(.85)
    if spec.get("golden"):
        warm = Image.new("RGB", (W, H), (255, 177, 105))
        im = Image.blend(im, warm, .12)
    if spec.get("hue"):
        # A cooler, more monstrous alternate crop for the second entity beat.
        a = np.asarray(im).astype(np.float32)
        a[..., 0] *= .85; a[..., 1] *= .90; a[..., 2] *= 1.12
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    rgba = im.convert("RGBA")
    if spec.get("fog") or spec.get("dark"):
        fog = FOG[(index + frame // 15) % len(FOG)].copy()
        fog.putalpha(fog.getchannel("A").point(lambda x: int(x * .65)))
        rgba = Image.alpha_composite(rgba, fog)
    if spec.get("energy"):
        energy = ENERGY[spec["energy"]].copy()
        energy = energy.rotate(local_t * 24, resample=Image.Resampling.BICUBIC)
        rgba = Image.alpha_composite(rgba, energy)
    if spec.get("seals"):
        seals = ENERGY["cyan"].copy().resize((W, H))
        rgba = Image.alpha_composite(rgba, seals)
    if spec.get("action"):
        lines = SPEED[(index + frame // 12) % len(SPEED)].copy()
        rgba = Image.alpha_composite(rgba, lines)
    im = rgba.convert("RGB")
    im = add_bloom(im, .24 if spec.get("energy") else .10)
    if spec.get("glitch"):
        im = glitch(im, frame, spec["glitch"])
    if spec.get("crack") and local_t > .25:
        crack = CRACK.copy()
        crack.putalpha(crack.getchannel("A").point(lambda x: int(x * clamp((local_t - .25) * 2, 0, 1))))
        im = Image.alpha_composite(im.convert("RGBA"), crack).convert("RGB")
    im = Image.alpha_composite(im.convert("RGBA"), VIGNETTE).convert("RGB")
    # Short impact flash at selected cuts; never a fade to black.
    if spec.get("flash") and local_t < .22:
        im = Image.blend(im, Image.new("RGB", (W, H), (255, 239, 196)), .55 * (1 - local_t / .22))
    return im


def render_frame(frame):
    index = min(frame // SHOT_FRAMES, len(SHOTS) - 1)
    spec = dict(SHOTS[index]); spec["_index"] = index
    local_t = (frame % SHOT_FRAMES) / FPS
    if spec["src"] == "split":
        im = split_frame(local_t)
    else:
        base = PLATES[spec["src"]]
        if spec.get("style") == "inset":
            background = crop_frame(base, spec, local_t, .90).filter(ImageFilter.GaussianBlur(10))
            background = ImageEnhance.Brightness(background).enhance(.55)
            foreground = crop_frame(base, spec, local_t).resize((540, 960), Image.Resampling.LANCZOS)
            background.paste(foreground, (90, 100))
            d = ImageDraw.Draw(background)
            d.rectangle((84, 94, 636, 1066), outline=INK, width=10)
            d.line((90, 1070, 630, 1070), fill=(103, 218, 232), width=4)
            im = background
        else:
            im = crop_frame(base, spec, local_t)
    return apply_effects(im, spec, frame, local_t, index)


def stills():
    folder = OUT / "upgraded_stills"; folder.mkdir(parents=True, exist_ok=True)
    sheet = Image.new("RGB", (5 * 180, 3 * 340), (24, 21, 34))
    d = ImageDraw.Draw(sheet)
    for i in range(len(SHOTS)):
        im = render_frame(i * SHOT_FRAMES + 30)
        path = folder / f"shot_{i + 1:02d}.jpg"
        im.save(path, quality=93)
        thumb = im.resize((180, 320), Image.Resampling.LANCZOS)
        x, y = (i % 5) * 180, (i // 5) * 340
        sheet.paste(thumb, (x, y)); d.text((x + 8, y + 323), f"{i + 1:02d}", fill="white")
    sheet.save(OUT / "upgraded_contact_sheet.jpg", quality=92)
    print(f"Wrote {len(SHOTS)} stills and {OUT / 'upgraded_contact_sheet.jpg'}")


def render(output: Path, audio: Path, limit: int | None = None):
    output.parent.mkdir(parents=True, exist_ok=True)
    frames = limit or DURATION * FPS
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg, "-y", "-loglevel", "error",
        "-f", "rawvideo", "-vcodec", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        "-i", str(audio), "-map", "0:v", "-map", "1:a",
        "-vf", "scale=1080:1920:flags=lanczos",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart", "-t", str(DURATION), str(output),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    try:
        for i in range(frames):
            proc.stdin.write(render_frame(i).tobytes())
            if i % 60 == 0:
                print(f"frame {i}/{frames}", flush=True)
        proc.stdin.close()
        error = proc.stderr.read().decode("utf-8", "replace")
        code = proc.wait()
    except Exception:
        proc.kill()
        raise
    if code:
        raise RuntimeError(error or f"ffmpeg exited {code}")
    print(f"Wrote {output} ({output.stat().st_size} bytes)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--stills", action="store_true")
    parser.add_argument("--render", action="store_true")
    parser.add_argument("--output", type=Path, default=OUT / "boruto_ricksclips_upgrade_30s.mp4")
    parser.add_argument("--audio", type=Path, default=OUT / "audio" / "upgraded_mix.wav")
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    if args.stills:
        stills()
    if args.render:
        render(args.output, args.audio, args.limit)
    if not args.stills and not args.render:
        stills()


if __name__ == "__main__":
    main()
