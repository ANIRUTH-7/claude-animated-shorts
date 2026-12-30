#!/usr/bin/env python3
"""Build the narration and original sound bed for the 30-second short."""
from __future__ import annotations

import json
import math
import subprocess
import wave
from pathlib import Path

import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "boruto"
AUDIO = OUT / "audio"
SR = 48000
DURATION = 30
N = SR * DURATION
FPS = 30

# The supplied shot map, with a newly drawn visual for each two-second beat.
SHOTS = [
    (0, 4, "Boruto is back. Nothing in the Hidden Leaf is safe!", "diagonal reveal"),
    (4, 8, "He is stronger, colder, and still branded a traitor.", "split figure / village"),
    (8, 12, "It gets worse. Everyone thinks Kawaki is Naruto's son.", "spell / family panels"),
    (12, 16, "Boruto is the villain. Everyone except Sarada.", "hunt / eye inset"),
    (16, 20, "Something far scarier is coming for her. The Shinju.", "jagged creature panels"),
    (20, 24, "Only Boruto seems ready to face them. The biggest lie in ninja history is next.", "energy sphere / cracked face"),
    (24, 28, "Naruto is still alive!", "sealing scene / eye flash"),
    (28, 30, "Who will Naruto believe?", "three-way split"),
]


def read_wav(path: Path):
    with wave.open(str(path), "rb") as w:
        rate = w.getframerate()
        channels = w.getnchannels()
        width = w.getsampwidth()
        data = w.readframes(w.getnframes())
    if width != 2:
        raise ValueError(f"Expected 16-bit PCM: {path}")
    a = np.frombuffer(data, dtype=np.int16).astype(np.float32) / 32768.0
    if channels > 1:
        a = a.reshape(-1, channels).mean(axis=1)
    return a, rate


def write_wav(path: Path, a: np.ndarray, rate: int = SR) -> None:
    a = np.asarray(a)
    if a.ndim == 1:
        a = a[:, None]
    a = np.clip(a, -0.98, 0.98)
    pcm = (a * 32767).astype(np.int16)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(a.shape[1])
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm.tobytes())


def trim_voice(a: np.ndarray, rate: int) -> np.ndarray:
    # Remove only the TTS padding, retaining a small natural breath at each end.
    envelope = np.sqrt(np.convolve(a * a, np.ones(max(1, int(rate * .02))) / max(1, int(rate * .02)), mode="same"))
    ids = np.where(envelope > .008)[0]
    if not len(ids):
        return a
    pad = int(rate * .055)
    start = max(0, int(ids[0]) - pad)
    end = min(len(a), int(ids[-1]) + pad)
    return a[start:end]


def process_narration() -> np.ndarray:
    narration = np.zeros((N, 2), dtype=np.float32)
    manifest = []
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    for i, (start, end, text, _layout) in enumerate(SHOTS, 1):
        source = AUDIO / f"{i:02d}_{['hook', 'traitor', 'kawaki', 'sarada', 'shinju', 'lie', 'alive', 'believe'][i - 1]}.wav"
        if not source.exists():
            # Accommodate the descriptive filenames used by the speech calls.
            candidates = sorted(AUDIO.glob(f"{i:02d}_*.wav"))
            if not candidates:
                raise FileNotFoundError(source)
            source = candidates[0]
        a, rate = read_wav(source)
        a = trim_voice(a, rate)
        trimmed = AUDIO / f"{i:02d}_trimmed.wav"
        write_wav(trimmed, a, rate)
        # Fit each line inside its supplied four-second (or final two-second)
        # slot. atempo changes speed without changing pitch.
        slot = end - start
        target = slot - (.25 if slot > 2 else .15)
        ratio = (len(a) / rate) / target
        ratio = float(np.clip(ratio, .75, 1.75))
        processed = AUDIO / f"{i:02d}_processed.wav"
        cmd = [ffmpeg, "-y", "-i", str(trimmed), "-af",
               f"atempo={ratio:.6f},aresample={SR}", "-ac", "1", "-ar", str(SR),
               "-c:a", "pcm_s16le", str(processed)]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        voice, _ = read_wav(processed)
        # Keep the voice at unity gain. Place it at the shot boundary, with a
        # tiny 50 ms offset to avoid a hard digital click.
        offset = int((start + .05) * SR)
        length = min(len(voice), N - offset)
        narration[offset:offset + length, 0] += voice[:length]
        narration[offset:offset + length, 1] += voice[:length]
        manifest.append({"shot": i, "start": start, "end": end, "text": text,
                         "source_seconds": round(len(a) / rate, 3),
                         "tempo_factor": round(ratio, 3),
                         "placed_seconds": round(length / SR, 3)})
    write_wav(AUDIO / "narration.wav", narration)
    (OUT / "narration_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return narration


def add_tone(track: np.ndarray, start: float, dur: float, freq: float, amp: float,
             decay: float = 5.0, pan: float = 0.0, kind: str = "sine") -> None:
    i0 = max(0, int(start * SR))
    i1 = min(N, int((start + dur) * SR))
    if i1 <= i0:
        return
    t = np.arange(i1 - i0, dtype=np.float32) / SR
    if kind == "kick":
        phase = 2 * np.pi * (freq * t + 35 * (1 - np.exp(-t * 18)) / 18)
        sig = np.sin(phase) * np.exp(-t * decay)
    elif kind == "pluck":
        sig = (np.sin(2 * np.pi * freq * t) + .28 * np.sin(2 * np.pi * freq * 2 * t)) * np.exp(-t * decay)
    elif kind == "noise":
        rng = np.random.default_rng(int(start * 1000) + int(freq))
        sig = rng.normal(0, 1, len(t)).astype(np.float32)
        sig = np.concatenate(([0], np.diff(sig))) * np.exp(-t * decay)
    else:
        sig = np.sin(2 * np.pi * freq * t) * np.exp(-t * decay)
    sig = sig * amp
    left = math.sqrt((1 - pan) / 2)
    right = math.sqrt((1 + pan) / 2)
    track[i0:i1, 0] += sig * left
    track[i0:i1, 1] += sig * right


def make_music_and_sfx():
    music = np.zeros((N, 2), dtype=np.float32)
    sfx = np.zeros((N, 2), dtype=np.float32)
    t = np.arange(N, dtype=np.float32) / SR
    # Original minor drone; no sampled or copyrighted music.
    drone = (.032 * np.sin(2 * np.pi * 55 * t) +
             .018 * np.sin(2 * np.pi * 82.5 * t) +
             .010 * np.sin(2 * np.pi * 110 * t))
    drone *= .72 + .28 * np.sin(2 * np.pi * .125 * t)
    music[:, 0] += drone
    music[:, 1] += drone * .94
    # A restrained pulse and original plucked motif.
    for k in range(60):
        start = k * .5
        add_tone(music, start, .32, 62, .055, decay=10, pan=(-.15 if k % 2 else .15), kind="kick")
        if k % 2 == 0:
            note = [146.83, 174.61, 220.0, 196.0][(k // 2) % 4]
            add_tone(music, start + .04, .42, note, .022, decay=7, pan=.2, kind="pluck")
    for k in range(120):
        add_tone(sfx, k * .25, .07, 900 + (k % 3) * 170, .018, decay=35,
                 pan=(-.35 if k % 2 else .35), kind="noise")
    # Shot changes land on the picture cuts, with a low impact and a short whoosh.
    for k in range(15):
        start = k * 2.0
        add_tone(sfx, start, .42, 48, .15, decay=11, pan=0, kind="kick")
        add_tone(sfx, start, .20, 1400, .055, decay=22, pan=(-.4 if k % 2 else .4), kind="noise")
    # Extra glitch bursts under the Shinju and cracked-face beats.
    for start in (16.0, 17.0, 18.0, 19.0, 22.0, 23.0):
        add_tone(sfx, start, .12, 2100, .045, decay=28, pan=.3, kind="noise")
        add_tone(sfx, start + .04, .10, 75, .06, decay=18, pan=-.2, kind="kick")
    # A rising final suspense tone, kept below the narration.
    add_tone(music, 27.8, 2.0, 293.66, .025, decay=1.5, pan=0, kind="pluck")
    # Gentle fades prevent clicks; the final word is not faded out.
    fade = int(.12 * SR)
    music[:fade] *= np.linspace(0, 1, fade)[:, None]
    sfx[:fade] *= np.linspace(0, 1, fade)[:, None]
    music[-fade:] *= np.linspace(1, 0, fade)[:, None]
    sfx[-fade:] *= np.linspace(1, 0, fade)[:, None]
    # Music is the bed, SFX are -6 dB relative to their generated level.
    music *= 10 ** (3 / 20)
    sfx *= 10 ** (-6 / 20)
    write_wav(AUDIO / "music.wav", music)
    write_wav(AUDIO / "sfx.wav", sfx)
    return music, sfx


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    narration = process_narration()
    music, sfx = make_music_and_sfx()
    mix = narration + music + sfx
    # A safety ceiling only; the voice itself is not compressed or normalized.
    peak = float(np.max(np.abs(mix)))
    if peak > .96:
        mix *= .96 / peak
    write_wav(AUDIO / "mix.wav", mix)
    print(f"Wrote {AUDIO / 'mix.wav'}; peak={np.max(np.abs(mix)):.3f}")


if __name__ == "__main__":
    main()
