#!/usr/bin/env python3
"""Render an original 30-second vertical motion-manga short.

The artwork in this file is newly drawn vector-like geometry.  It is an
original interpretation of the supplied script, not a reconstruction of any
anime or manga footage.  Frames are piped straight to ffmpeg so the large
frame sequence does not have to be stored in the repository.
"""
from __future__ import annotations

import argparse
import math
import random
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "boruto"
DW, DH = 540, 960                 # design coordinates
W, H = 720, 1280                  # render coordinates (9:16)
S = W / DW
FPS = 30
DURATION = 30
SHOT_SECONDS = 2
SHOT_COUNT = DURATION // SHOT_SECONDS

INK = "#15121d"
DEEP = "#11101b"
PAPER = "#eee2cc"
WHITE = "#fff7e8"
RED = "#c43e46"
DARK_RED = "#67283a"
ORANGE = "#ed7b45"
GOLD = "#f2bd68"
BLUE = "#31567b"
CYAN = "#75cbd2"
PURPLE = "#514161"
SKIN = "#e7ad8c"
BLOND = "#e7b85e"
SILVER = "#d9d8df"


def clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, x))


def ease_out(x: float) -> float:
    x = clamp(x)
    return 1 - (1 - x) ** 3


def gradient(c1: str, c2: str, seed: int = 0) -> Image.Image:
    """A subtle painted background with a deterministic paper grain."""
    a = np.array([int(c1[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
    b = np.array([int(c2[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
    t = np.linspace(0, 1, H, dtype=np.float32)[:, None, None]
    arr = a[None, None, :] * (1 - t) + b[None, None, :] * t
    arr = np.repeat(arr, W, axis=1)
    rng = np.random.default_rng(seed)
    noise = rng.integers(-5, 6, size=(H, W, 1), dtype=np.int16)
    arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


class Art:
    """Drawing helpers using 540x960 design coordinates."""

    def __init__(self, image: Image.Image):
        self.image = image
        self.d = ImageDraw.Draw(image)
        self.s = image.width / DW

    def p(self, x: float, y: float) -> tuple[int, int]:
        return (round(x * self.s), round(y * self.s))

    def points(self, points):
        return [self.p(x, y) for x, y in points]

    def box(self, box):
        # Accept both (x0, y0, x1, y1) and ((x0, y0), (x1, y1)).
        if len(box) == 2 and isinstance(box[0], (tuple, list)):
            return [self.p(*box[0]), self.p(*box[1])]
        x0, y0, x1, y1 = box
        return [self.p(x0, y0), self.p(x1, y1)]

    def polygon(self, points, fill, outline=None, width=2):
        self.d.polygon(self.points(points), fill=fill)
        if outline:
            self.d.line(self.points(points + [points[0]]), fill=outline,
                        width=max(1, round(width * self.s)), joint="curve")

    def rectangle(self, box, fill=None, outline=None, width=2):
        self.d.rectangle(self.box(box), fill=fill, outline=outline,
                         width=max(1, round(width * self.s)))

    def ellipse(self, box, fill=None, outline=None, width=2):
        self.d.ellipse(self.box(box), fill=fill, outline=outline,
                       width=max(1, round(width * self.s)))

    def line(self, points, fill, width=2):
        self.d.line(self.points(points), fill=fill,
                    width=max(1, round(width * self.s)), joint="curve")

    def arc(self, box, start, end, fill, width=2):
        self.d.arc(self.box(box), start=start, end=end, fill=fill,
                   width=max(1, round(width * self.s)))


def speed_lines(a: Art, seed: int, color: str, count: int = 65,
                center=(270, 420), width=1.4) -> None:
    """Ink speed lines behind the subjects."""
    rng = random.Random(seed)
    cx, cy = center
    for _ in range(count):
        angle = rng.random() * math.tau
        radius = rng.uniform(220, 620)
        x = cx + math.cos(angle) * radius
        y = cy + math.sin(angle) * radius * 1.25
        length = rng.uniform(35, 180)
        x2 = cx + math.cos(angle) * (radius - length)
        y2 = cy + math.sin(angle) * (radius - length) * 1.25
        a.line([(x, y), (x2, y2)], color, width * rng.uniform(0.5, 1.5))


def halftone(a: Art, seed: int, rect, color: str, spacing=18, radius=2.2) -> None:
    x0, y0, x1, y1 = rect
    rng = random.Random(seed)
    for y in range(int(y0), int(y1), spacing):
        for x in range(int(x0), int(x1), spacing):
            if rng.random() < 0.72:
                r = radius * rng.uniform(0.45, 1.1)
                a.ellipse((x - r, y - r, x + r, y + r), fill=color)


def house(a: Art, x: float, y: float, s: float = 1.0, color: str = BLUE) -> None:
    a.polygon([(x - 52 * s, y), (x + 52 * s, y), (x + 52 * s, y - 85 * s),
               (x, y - 135 * s), (x - 52 * s, y - 85 * s)], color, INK, 3)
    a.rectangle((x - 38 * s, y - 72 * s, x + 38 * s, y - 12 * s), "#d7c29f", INK, 2)
    a.rectangle((x - 10 * s, y - 48 * s, x + 10 * s, y - 12 * s), INK)
    a.rectangle((x - 31 * s, y - 62 * s, x - 17 * s, y - 43 * s), GOLD, INK, 1)
    a.rectangle((x + 17 * s, y - 62 * s, x + 31 * s, y - 43 * s), GOLD, INK, 1)


def limb(a: Art, points, color: str, width: float) -> None:
    a.line(points, INK, width + 5)
    a.line(points, color, width)


def sword(a: Art, x1: float, y1: float, x2: float, y2: float, s: float = 1.0) -> None:
    a.line([(x1, y1), (x2, y2)], INK, 10 * s)
    a.line([(x1, y1), (x2, y2)], "#c7d0d5", 5 * s)
    a.line([(x1 - 10 * s, y1 + 8 * s), (x1 + 12 * s, y1 - 8 * s)], GOLD, 5 * s)


def ninja(a: Art, x: float, y: float, s: float = 1.0, kind: str = "boruto",
          pose: str = "idle", eye_open: float = 1.0, sword_on: bool = False) -> None:
    """Original, simple ink-outline ninja character in a local design space."""
    def pt(px, py):
        return (x + px * s, y + py * s)

    def poly(points, fill, outline=INK, width=2.5):
        a.polygon([pt(px, py) for px, py in points], fill, outline, width * s)

    def ell(box, fill, outline=INK, width=2.5):
        x0, y0, x1, y1 = box
        a.ellipse([pt(x0, y0), pt(x1, y1)], fill, outline, width * s)

    def ln(points, color, width):
        a.line([pt(px, py) for px, py in points], color, width * s)

    hair = {"boruto": BLOND, "kawaki": SILVER, "sarada": "#527da5",
            "naruto": "#e6a34f", "hinata": "#3e4e78", "child": "#b9a58e"}.get(kind, BLOND)
    cloth = {"boruto": "#253a50", "kawaki": "#302b43", "sarada": "#263d59",
             "naruto": "#d66b35", "hinata": "#354c70", "child": "#766b68"}.get(kind, "#253a50")
    accent = {"boruto": ORANGE, "kawaki": CYAN, "sarada": RED,
              "naruto": GOLD, "hinata": "#a5c8dd", "child": PAPER}.get(kind, ORANGE)

    # Back limbs and boots.
    limb(a, [pt(-15, 45), pt(-25, 125), pt(-42, 174)], INK, 18 * s)
    limb(a, [pt(-15, 45), pt(-25, 125), pt(-42, 174)], cloth, 12 * s)
    limb(a, [pt(15, 45), pt(28, 125), pt(48, 174)], INK, 18 * s)
    limb(a, [pt(15, 45), pt(28, 125), pt(48, 174)], cloth, 12 * s)
    ell((-58, 164, -28, 184), INK)
    ell((34, 164, 64, 184), INK)

    # Torso and belt.
    poly([(-34, -55), (34, -55), (43, 62), (0, 82), (-43, 62)], cloth)
    poly([(-38, 40), (38, 40), (38, 58), (-38, 58)], INK)
    poly([(-9, 40), (9, 40), (9, 58), (-9, 58)], GOLD, INK, 1.5)

    # Arms: each pose starts in the middle of an action.
    if pose == "sword":
        limb(a, [pt(-28, -35), pt(-70, 5), pt(-98, -28)], INK, 17 * s)
        limb(a, [pt(-28, -35), pt(-70, 5), pt(-98, -28)], cloth, 11 * s)
        limb(a, [pt(28, -35), pt(70, -5), pt(103, -65)], INK, 17 * s)
        limb(a, [pt(28, -35), pt(70, -5), pt(103, -65)], cloth, 11 * s)
        ell((94, -75, 112, -57), SKIN)
        sword(a, *pt(102, -66), *pt(178, -160), s)
    elif pose == "run":
        limb(a, [pt(-28, -35), pt(-75, -5), pt(-105, -45)], INK, 17 * s)
        limb(a, [pt(-28, -35), pt(-75, -5), pt(-105, -45)], cloth, 11 * s)
        limb(a, [pt(28, -35), pt(70, 15), pt(100, 55)], INK, 17 * s)
        limb(a, [pt(28, -35), pt(70, 15), pt(100, 55)], cloth, 11 * s)
    elif pose == "cast":
        limb(a, [pt(-28, -35), pt(-70, -75), pt(-45, -120)], INK, 17 * s)
        limb(a, [pt(-28, -35), pt(-70, -75), pt(-45, -120)], cloth, 11 * s)
        limb(a, [pt(28, -35), pt(70, -75), pt(45, -120)], INK, 17 * s)
        limb(a, [pt(28, -35), pt(70, -75), pt(45, -120)], cloth, 11 * s)
    else:
        limb(a, [pt(-28, -35), pt(-52, 25), pt(-42, 70)], INK, 17 * s)
        limb(a, [pt(-28, -35), pt(-52, 25), pt(-42, 70)], cloth, 11 * s)
        limb(a, [pt(28, -35), pt(52, 25), pt(42, 70)], INK, 17 * s)
        limb(a, [pt(28, -35), pt(52, 25), pt(42, 70)], cloth, 11 * s)

    # Hair spikes behind the face.
    if kind in ("boruto", "naruto"):
        poly([(-42, -125), (-58, -158), (-25, -148), (-30, -180), (0, -153),
              (18, -184), (28, -150), (58, -164), (43, -125)], hair)
    elif kind == "kawaki":
        poly([(-43, -130), (-55, -170), (-20, -153), (0, -185), (22, -153),
              (55, -170), (43, -125), (52, -45), (25, -70), (0, -52), (-28, -72), (-52, -45)], hair)
    else:
        poly([(-43, -125), (-52, -158), (-20, -148), (0, -178), (22, -148),
              (52, -160), (43, -125), (48, -65), (25, -82), (0, -65), (-25, -82), (-48, -65)], hair)

    # Face and fringe.
    ell((-40, -145, 40, -65), SKIN)
    poly([(-42, -137), (-25, -157), (-8, -139), (8, -160), (25, -139),
          (43, -151), (38, -119), (20, -130), (0, -116), (-20, -132), (-40, -120)], hair, INK, 2)
    # Headband, deliberately generic rather than a copied symbol.
    poly([(-41, -126), (41, -126), (40, -108), (-40, -108)], INK, INK, 1)
    poly([(-17, -124), (17, -124), (17, -110), (-17, -110)], "#aab0b2", INK, 1)

    # Eyes, with a close-up-friendly face.
    eye_y = -91
    if eye_open < 0.25:
        ln([(-25, eye_y), (-10, eye_y + 2)], INK, 3)
        ln([(10, eye_y + 2), (25, eye_y)], INK, 3)
    else:
        ell((-28, eye_y - 8, -9, eye_y + 8), WHITE, INK, 1.5)
        ell((9, eye_y - 8, 28, eye_y + 8), WHITE, INK, 1.5)
        iris = accent if kind != "kawaki" else CYAN
        ell((-21, eye_y - 6, -14, eye_y + 6), iris, INK, 1)
        ell((14, eye_y - 6, 21, eye_y + 6), iris, INK, 1)
        ell((-19, eye_y - 2, -16, eye_y + 2), INK)
        ell((16, eye_y - 2, 19, eye_y + 2), INK)
    ln([(-28, -105), (-10, -108)], INK, 2)
    ln([(10, -108), (28, -105)], INK, 2)
    ln([(-8, -78), (0, -75), (8, -78)], INK, 1.5)
    if kind == "boruto":
        ln([(23, -119), (10, -72)], DARK_RED, 2.2)
        ln([(27, -116), (14, -73)], PAPER, 0.8)
    if kind == "sarada":
        # Concentric iris rings read clearly in the close-up.
        ell((-24, eye_y - 9, -10, eye_y + 9), None, RED, 1.5)
        ell((10, eye_y - 9, 24, eye_y + 9), None, RED, 1.5)

    # Scarf / robe details.
    if kind == "boruto":
        poly([(-35, -55), (35, -55), (28, -35), (-28, -35)], accent, INK, 2)
        poly([(20, -42), (65, -20), (98, -38), (74, 2), (30, -12)], accent, INK, 2)
    elif kind == "kawaki":
        poly([(-38, -48), (38, -48), (48, 65), (0, 82), (-48, 65)], "#242238", INK, 2)
        ln([(-30, -20), (30, 35)], CYAN, 2)
    elif kind == "sarada":
        poly([(-35, -54), (35, -54), (28, -36), (-28, -36)], accent, INK, 2)


def mage(a: Art, x: float, y: float, s: float = 1.0, phase: float = 0.0) -> None:
    def pt(px, py):
        return (x + px * s, y + py * s)
    a.polygon([pt(-45, 160), pt(-30, -45), pt(0, -85), pt(30, -45), pt(45, 160)],
              "#272238", INK, 4 * s)
    a.ellipse([pt(-38, -115), pt(38, -45)], "#272238", INK, 4 * s)
    a.ellipse([pt(-22, -94), pt(22, -57)], "#b58d7c", INK, 2 * s)
    a.line([pt(-18, -78), pt(-5, -76)], INK, 2 * s)
    a.line([pt(5, -76), pt(18, -78)], INK, 2 * s)
    a.line([pt(58, 150), pt(58, -130)], INK, 9 * s)
    a.line([pt(58, 150), pt(58, -130)], "#8b765e", 4 * s)
    r = 38 + 5 * math.sin(phase * math.tau)
    for k in range(4):
        rr = r + k * 15
        a.ellipse([pt(58 - rr, -145 - rr), pt(58 + rr, -145 + rr)],
                  None, CYAN if k % 2 == 0 else PURPLE, (3 - k * 0.4) * s)
    a.ellipse([pt(58 - 20, -165), pt(58 + 20, -125)], CYAN, WHITE, 2 * s)


def creature(a: Art, x: float, y: float, s: float = 1.0, close=False) -> None:
    def pt(px, py):
        return (x + px * s, y + py * s)
    # Tendrils behind the body.
    for i in range(9):
        ang = i * math.tau / 9
        x1 = 45 * math.cos(ang)
        y1 = 45 * math.sin(ang)
        x2 = 125 * math.cos(ang + 0.25)
        y2 = 125 * math.sin(ang + 0.25)
        a.line([pt(x1, y1), pt(x2, y2)], INK, 15 * s)
        a.line([pt(x1, y1), pt(x2, y2)], "#3c2949", 8 * s)
    a.ellipse([pt(-85, -100), pt(85, 100)], "#211b31", INK, 5 * s)
    a.polygon([pt(-70, -65), pt(-110, -120), pt(-35, -92), pt(0, -140),
               pt(35, -92), pt(110, -120), pt(70, -55)], "#352442", INK, 4 * s)
    # Many watching eyes, with one dominant red eye.
    for ex, ey, er in [(-38, -35, 15), (35, -42, 12), (-5, 25, 18), (48, 35, 10), (-48, 48, 9)]:
        a.ellipse([pt(ex - er, ey - er * .65), pt(ex + er, ey + er * .65)], RED, INK, 2 * s)
        a.ellipse([pt(ex - 3, ey - er * .55), pt(ex + 3, ey + er * .55)], INK)
    if close:
        a.ellipse([pt(-45, -75), pt(45, -15)], "#8e2940", INK, 4 * s)
        a.ellipse([pt(-15, -70), pt(15, -20)], INK)
        a.ellipse([pt(-8, -65), pt(2, -55)], WHITE)


def seal_ring(a: Art, x: float, y: float, r: float, color: str, phase: float = 0) -> None:
    for k in range(3):
        rr = r + k * 12
        a.arc((x - rr, y - rr * .45, x + rr, y + rr * .45),
              phase * 90 + k * 45, phase * 90 + k * 45 + 250, color, 3)
    for i in range(8):
        ang = i * math.tau / 8 + phase * math.tau
        xx, yy = x + math.cos(ang) * r, y + math.sin(ang) * r * .45
        a.ellipse((xx - 4, yy - 4, xx + 4, yy + 4), color, INK, 1)


def make_scene(idx: int, variant: int = 0) -> Image.Image:
    """Build one static scene; camera and panel motion are added later."""
    palettes = [
        ("#321c2a", "#101322"), ("#182a40", "#11111d"), ("#3b1d2b", "#121322"),
        ("#273047", "#11131e"), ("#2c1e3d", "#11111e"), ("#17283c", "#11121e"),
        ("#152b3d", "#11131e"), ("#1c2539", "#11121d"), ("#211a31", "#100f19"),
        ("#351725", "#100f19"), ("#142c40", "#11131e"), ("#2b1c38", "#11121e"),
        ("#182b46", "#11121e"), ("#352538", "#11121e"), ("#1a2439", "#11121e"),
    ]
    c1, c2 = palettes[idx]
    img = gradient(c1, c2, 100 + idx)
    a = Art(img)
    speed_lines(a, 200 + idx, "#293044" if idx not in (8, 9) else "#55304d", 75,
                center=(270, 400), width=1.2)
    halftone(a, 300 + idx, (0, 650, 540, 960), "#ffffff" if idx in (8, 9) else "#101322", 20, 1.8)

    if idx == 0:  # hook: Boruto reveal, already moving
        house(a, 65, 780, .8, "#253b50")
        house(a, 480, 800, 1.0, "#253b50")
        ninja(a, 270, 530, 1.55, "boruto", "sword", sword_on=True)
        for r in (95, 125, 155):
            a.arc((270 - r, 260 - r, 270 + r, 260 + r), 195, 345, ORANGE, 3)
    elif idx == 1:  # traitor / village split
        ninja(a, 145, 510, 1.3, "boruto", "sword", sword_on=True)
        house(a, 400, 740, 1.1, "#31516b")
        house(a, 485, 790, .75, "#31516b")
        a.line([(340, 180), (340, 850)], PAPER, 3)
    elif idx == 2:  # scarred eye and sword
        ninja(a, 270, 520, 2.35, "boruto", "sword", sword_on=True)
        a.line([(40, 850), (500, 100)], INK, 18)
        a.line([(40, 850), (500, 100)], "#b9c7ce", 7)
    elif idx == 3:  # full action figure + village
        ninja(a, 170, 535, 1.15, "boruto", "run", sword_on=False)
        house(a, 420, 730, 1.0, "#35546c")
        sword(a, 300, 700, 485, 410, 1.0)
    elif idx == 4:  # omnipotence-like original spell
        mage(a, 270, 535, 1.35, variant / 8)
        for r in (90, 130, 180, 230):
            a.arc((270 - r, 300 - r, 270 + r, 300 + r), 0, 270, CYAN if r % 2 else PURPLE, 3)
    elif idx == 5:  # Kawaki and the family
        ninja(a, 135, 510, 1.25, "kawaki", "cast")
        ninja(a, 390, 555, .78, "naruto", "idle")
        ninja(a, 465, 565, .72, "hinata", "idle")
        ninja(a, 335, 590, .52, "child", "idle")
        a.ellipse((65, 215, 205, 355), None, CYAN, 4)
        a.ellipse((90, 240, 180, 330), None, PURPLE, 3)
    elif idx == 6:  # hunting party in mid-action
        ninja(a, 125, 535, 1.05, "boruto", "run")
        for x, y, sc in [(365, 510, 1.0), (455, 550, .9), (300, 575, .8)]:
            ninja(a, x, y, sc, "child", "run")
            sword(a, x + 30 * sc, y - 20 * sc, x + 110 * sc, y - 110 * sc, sc * .7)
        for yy in (250, 330, 710):
            a.line([(20, yy), (510, yy - 80)], CYAN, 2)
    elif idx == 7:  # Sarada close-up
        ninja(a, 270, 530, 2.45, "sarada", "idle")
        ninja(a, 270, 865, .58, "sarada", "idle")
        for r in (55, 75, 95):
            a.arc((270 - r, 285 - r, 270 + r, 285 + r), 0, 300, RED, 2)
    elif idx == 8:  # Shinju / Hidari-inspired original creature panels
        creature(a, 270, 480, 1.35)
        for i in range(7):
            x = 35 + i * 75
            a.polygon([(x, 120), (x + 22, 120), (x - 25, 850), (x - 47, 850)],
                      "#4b2c55" if i % 2 else "#1c6970")
    elif idx == 9:  # creature close-up
        creature(a, 270, 475, 2.05, close=True)
        for i in range(5):
            y = 170 + i * 135
            a.rectangle((0, y, 540, y + 18), "#b43b58" if i % 2 else "#287d87")
    elif idx == 10:  # Rasengan-like original energy sphere
        ninja(a, 190, 555, 1.12, "boruto", "cast")
        for r in range(35, 155, 18):
            a.arc((355 - r, 285 - r, 355 + r, 285 + r), variant * 20 + r,
                  variant * 20 + r + 260, CYAN if r % 2 else BLUE, 4)
        a.ellipse((315, 245, 395, 325), CYAN, WHITE, 3)
        a.ellipse((337, 267, 373, 303), WHITE)
    elif idx == 11:  # Kawaki with a crack through the panel
        ninja(a, 270, 520, 1.95, "kawaki", "idle")
        a.line([(270, 80), (245, 260), (285, 390), (230, 540), (260, 900)], PAPER, 5)
        a.line([(270, 80), (245, 260), (285, 390), (230, 540), (260, 900)], INK, 2)
    elif idx == 12:  # sealing scene, original silhouettes and seal rings
        ninja(a, 175, 540, .95, "naruto", "idle")
        ninja(a, 365, 540, .95, "hinata", "idle")
        seal_ring(a, 175, 560, 105, GOLD, variant / 8)
        seal_ring(a, 365, 560, 105, CYAN, -variant / 8)
        mage(a, 270, 260, .55, variant / 8)
    elif idx == 13:  # older anime-style eye flash, newly drawn
        ninja(a, 270, 520, 2.5, "naruto", "idle", eye_open=1.0 if variant else 0.0)
        if variant:
            for r in (100, 145, 190):
                a.arc((270 - r, 280 - r, 270 + r, 280 + r), 0, 360, GOLD, 3)
    else:  # final three-way confrontation
        ninja(a, 105, 535, .82, "boruto", "sword", sword_on=True)
        ninja(a, 270, 535, .82, "kawaki", "cast")
        ninja(a, 435, 535, .82, "naruto", "idle")
        seal_ring(a, 270, 560, 150, GOLD, variant / 8)
    return img


# Panel layouts deliberately alternate full, split, inset, band, and diagonal
# compositions.  No two consecutive shots use the same layout family.
def panel_specs(idx: int, u: float):
    z = 1 + .15 * ease_out(u)
    z2 = 1.12 - .10 * ease_out(u)
    # rects are design coordinates; focus is normalized source-crop center.
    if idx == 0:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .43), zoom=z,
                     poly=[(0, 0), (540, 0), (540, 850), (0, 960)])]
    if idx == 1:
        return [dict(rect=(0, 0, 330, 960), focus=(.25, .46), zoom=z),
                dict(rect=(342, 0, 540, 960), focus=(.78, .60), zoom=z2)]
    if idx == 2:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .35), zoom=z2)]
    if idx == 3:
        return [dict(rect=(0, 0, 540, 420), focus=(.35, .48), zoom=z),
                dict(rect=(0, 438, 250, 960), focus=(.25, .60), zoom=z2),
                dict(rect=(270, 438, 540, 960), focus=(.78, .65), zoom=z)]
    if idx == 4:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .38), zoom=z2)]
    if idx == 5:
        return [dict(rect=(0, 0, 300, 960), focus=(.20, .43), zoom=z),
                dict(rect=(312, 0, 540, 960), focus=(.76, .57), zoom=z2)]
    if idx == 6:
        return [dict(rect=(0, 0, 540, 285), focus=(.52, .35), zoom=z2),
                dict(rect=(0, 305, 540, 625), focus=(.35, .52), zoom=z),
                dict(rect=(0, 645, 540, 960), focus=(.72, .65), zoom=z2)]
    if idx == 7:
        return [dict(rect=(65, 85, 475, 495), focus=(.5, .30), zoom=z, shape="ellipse"),
                dict(rect=(0, 535, 540, 960), focus=(.5, .72), zoom=z2)]
    if idx == 8:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .43), zoom=z,
                     poly=[(0, 0), (330, 0), (250, 960), (0, 960)]),
                dict(rect=(350, 0, 540, 430), focus=(.75, .30), zoom=z2,
                     poly=[(350, 0), (540, 0), (540, 430), (300, 350)]),
                dict(rect=(330, 450, 540, 960), focus=(.72, .70), zoom=z,
                     poly=[(330, 450), (540, 390), (540, 960), (280, 960)])]
    if idx == 9:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .40), zoom=z2)]
    if idx == 10:
        return [dict(rect=(45, 65, 495, 515), focus=(.65, .30), zoom=z, shape="ellipse"),
                dict(rect=(0, 550, 540, 960), focus=(.30, .62), zoom=z2)]
    if idx == 11:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .36), zoom=z,
                     poly=[(0, 0), (310, 0), (220, 960), (0, 960)]),
                dict(rect=(330, 0, 540, 960), focus=(.65, .42), zoom=z2,
                     poly=[(330, 0), (540, 0), (540, 960), (220, 960)])]
    if idx == 12:
        return [dict(rect=(0, 90, 540, 700), focus=(.5, .52), zoom=z),
                dict(rect=(0, 725, 540, 960), focus=(.5, .70), zoom=z2)]
    if idx == 13:
        return [dict(rect=(0, 0, 540, 960), focus=(.5, .34), zoom=z2),
                dict(rect=(345, 70, 510, 235), focus=(.5, .30), zoom=1.25, shape="ellipse")]
    return [dict(rect=(0, 0, 170, 960), focus=(.18, .52), zoom=z),
            dict(rect=(180, 0, 350, 960), focus=(.50, .52), zoom=z2),
            dict(rect=(360, 0, 540, 960), focus=(.82, .52), zoom=z)]


def crop_panel(scene: Image.Image, rect, focus=(.5, .5), zoom=1.0) -> Image.Image:
    x0, y0, x1, y1 = [round(v * S) for v in rect]
    rw, rh = max(1, x1 - x0), max(1, y1 - y0)
    target_aspect = rw / rh
    source_aspect = W / H
    if target_aspect >= source_aspect:
        cw, ch = W, W / target_aspect
    else:
        cw, ch = H * target_aspect, H
    cw, ch = cw / zoom, ch / zoom
    cx, cy = focus[0] * W, focus[1] * H
    left = clamp(cx - cw / 2, 0, W - cw)
    top = clamp(cy - ch / 2, 0, H - ch)
    crop = scene.crop((round(left), round(top), round(left + cw), round(top + ch)))
    return crop.resize((rw, rh), Image.Resampling.LANCZOS)


def paste_panel(base: Image.Image, scene: Image.Image, spec) -> None:
    rect = spec["rect"]
    x0, y0, x1, y1 = [round(v * S) for v in rect]
    panel = crop_panel(scene, rect, spec.get("focus", (.5, .5)), spec.get("zoom", 1))
    shape = spec.get("shape")
    poly = spec.get("poly")
    if shape == "ellipse":
        mask = Image.new("L", panel.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, panel.width - 1, panel.height - 1), fill=255)
        base.paste(panel, (x0, y0), mask)
        d = ImageDraw.Draw(base)
        d.ellipse((x0, y0, x1, y1), outline=INK, width=round(6 * S))
        d.ellipse((x0 + 5, y0 + 5, x1 - 5, y1 - 5), outline=PAPER, width=round(2 * S))
    elif poly:
        mask = Image.new("L", panel.size, 0)
        local = [(round(px * S) - x0, round(py * S) - y0) for px, py in poly]
        ImageDraw.Draw(mask).polygon(local, fill=255)
        base.paste(panel, (x0, y0), mask)
        d = ImageDraw.Draw(base)
        d.line(local + [local[0]], fill=INK, width=round(7 * S), joint="curve")
        d.line(local + [local[0]], fill=PAPER, width=round(2 * S), joint="curve")
    else:
        base.paste(panel, (x0, y0))
        d = ImageDraw.Draw(base)
        d.rectangle((x0, y0, x1, y1), outline=INK, width=round(7 * S))
        d.rectangle((x0 + 5, y0 + 5, x1 - 5, y1 - 5), outline=PAPER, width=round(2 * S))


def glitch(img: Image.Image, frame: int, amount=1.0) -> Image.Image:
    """Deterministic horizontal slice displacement for the darker beats."""
    rng = random.Random(frame * 97 + 11)
    out = img.copy()
    for _ in range(12):
        y = rng.randrange(0, H - 30)
        h = rng.randrange(5, 35)
        dx = round(rng.uniform(-28, 28) * amount)
        if dx:
            strip = out.crop((0, y, W, min(H, y + h)))
            out.paste(strip, (dx, y))
    d = ImageDraw.Draw(out)
    for _ in range(5):
        y = rng.randrange(0, H)
        d.rectangle((0, y, W, y + rng.randrange(2, 8)),
                    fill=rng.choice(["#7b2948", "#287d87", "#d34b5c"]))
    return out


def dynamic_overlay(img: Image.Image, idx: int, u: float, frame: int) -> Image.Image:
    out = img
    if idx in (8, 9, 11):
        out = glitch(out, frame, 1.0 if idx != 11 else .45)
    # A short impact flash on the reveal and the alive beat; no static holds.
    if idx == 0 and u < .10:
        overlay = Image.new("RGB", out.size, WHITE)
        out = Image.blend(out, overlay, .65 * (1 - u / .10))
    if idx == 13 and .38 < u < .62:
        overlay = Image.new("RGB", out.size, WHITE)
        out = Image.blend(out, overlay, .55 * (1 - abs(u - .50) / .12))
    # Fine moving ink streaks at the edges keep every hold alive.
    overlay = Image.new("RGBA", out.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    rng = random.Random(frame * 31 + idx)
    for _ in range(14):
        side = rng.choice([0, 1])
        x = rng.randrange(0, W) if side else rng.randrange(0, 80)
        if side:
            x = rng.randrange(W - 80, W)
        y = rng.randrange(0, H)
        length = rng.randrange(20, 100)
        d.line((x, y, x + rng.randrange(-25, 26), y + length),
               fill=(238, 226, 204, rng.randrange(25, 80)), width=2)
    return Image.alpha_composite(out.convert("RGBA"), overlay).convert("RGB")


def render_frame(idx: int, u: float, frame: int, scenes, eye_scenes) -> Image.Image:
    gutter = gradient("#171522", "#0d0d15", 999)
    if idx == 13:
        scene = eye_scenes[1 if u >= .38 else 0]
    else:
        scene = scenes[idx]
    for spec in panel_specs(idx, u):
        paste_panel(gutter, scene, spec)
    return dynamic_overlay(gutter, idx, u, frame)


def make_contact_sheet(frames, path: Path) -> None:
    thumb_w, thumb_h = 180, 320
    sheet = Image.new("RGB", (thumb_w * 5, thumb_h * 3), "#0d0d15")
    for i, im in enumerate(frames):
        sheet.paste(im.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS),
                    ((i % 5) * thumb_w, (i // 5) * thumb_h))
    sheet.save(path)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--stills", action="store_true", help="render a preview contact sheet")
    parser.add_argument("--render", action="store_true", help="render the complete silent video")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "stills").mkdir(exist_ok=True)
    scenes = [make_scene(i) for i in range(SHOT_COUNT)]
    eye_scenes = [make_scene(13, 0), make_scene(13, 1)]
    if args.stills:
        previews = []
        for i in range(SHOT_COUNT):
            im = render_frame(i, .50, i * 60 + 30, scenes, eye_scenes)
            im.save(OUT / "stills" / f"shot_{i + 1:02d}.png")
            previews.append(im)
        make_contact_sheet(previews, OUT / "contact_sheet.png")
        previews[0].save(OUT / "poster.png")
        print(f"Wrote {SHOT_COUNT} stills and {OUT / 'contact_sheet.png'}")
    if args.render:
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
        silent = OUT / "silent.mp4"
        cmd = [ffmpeg, "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
               "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
               "-vf", "scale=1440:2560:flags=lanczos", "-c:v", "libx264",
               "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
               "-movflags", "+faststart", str(silent)]
        proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
        total = DURATION * FPS
        try:
            for frame in range(total):
                idx = min(SHOT_COUNT - 1, frame // (FPS * SHOT_SECONDS))
                u = (frame % (FPS * SHOT_SECONDS)) / (FPS * SHOT_SECONDS)
                im = render_frame(idx, u, frame, scenes, eye_scenes)
                proc.stdin.write(im.tobytes())
                if frame % 90 == 0:
                    print(f"frame {frame}/{total}", flush=True)
        finally:
            if proc.stdin:
                proc.stdin.close()
        code = proc.wait()
        if code:
            raise SystemExit(f"ffmpeg failed with exit code {code}")
        print(f"Wrote {silent}")


if __name__ == "__main__":
    main()
