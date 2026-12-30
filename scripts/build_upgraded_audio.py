#!/usr/bin/env python3
"""Build the 30-second mix using every word of the supplied narration."""
from __future__ import annotations

import json
import subprocess
import sys
import wave
from pathlib import Path

import imageio_ffmpeg
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_original_audio import (  # noqa: E402
    AUDIO, DURATION, N, SR, add_tone, make_music_and_sfx, read_wav, trim_voice, write_wav,
)

OUT = ROOT / "out" / "boruto"
SOURCE_AUDIO = ROOT / "assets" / "upgraded" / "audio"
EXACT = OUT / "exact_audio"
NAMES = ["hook", "traitor", "kawaki", "sarada", "shinju", "lie", "alive", "believe"]
TEXT = [
    "Boruto is back, and nothing in the Hidden Leaf is safe!",
    "He’s stronger, colder, and still branded a traitor.",
    "But wait, it gets worse. Everyone thinks Kawaki is Naruto’s son and Boruto is the villain.",
    "Everyone except Sarada.",
    "And now something far scarier is coming for her. The Shinju.",
    "Only Boruto seems ready to face them. But saving the village could expose the biggest lie in ninja history.",
    "Naruto is STILL ALIVE.",
    "And when Boruto finds a way to free him... who will Naruto believe?",
]


def main() -> None:
    EXACT.mkdir(parents=True, exist_ok=True)
    sources = []
    for i, name in enumerate(NAMES, 1):
        path = SOURCE_AUDIO / f"{i:02d}_{name}.wav"
        if not path.exists():
            raise FileNotFoundError(path)
        a, rate = read_wav(path)
        sources.append((trim_voice(a, rate), rate))

    # Keep all words, but remove the long TTS pause between clips. A single
    # pitch-preserving tempo factor makes the complete script fit the 30 s map.
    gap = .08
    start_pad = .10
    end_pad = .20
    available = DURATION - start_pad - end_pad - gap * (len(sources) - 1)
    total = sum(len(a) / rate for a, rate in sources)
    tempo = total / available
    # The source clips are 24 kHz; resample before measuring the processed length.
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    processed = []
    for i, (a, rate) in enumerate(sources, 1):
        raw = EXACT / f"{i:02d}_trimmed_exact.wav"
        write_wav(raw, a, rate)
        dst = EXACT / f"{i:02d}_exact_processed.wav"
        subprocess.run([
            ffmpeg, "-y", "-i", str(raw), "-af", f"atempo={tempo:.8f},aresample={SR}",
            "-ac", "1", "-ar", str(SR), "-c:a", "pcm_s16le", str(dst),
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        voice, _ = read_wav(dst)
        processed.append(voice)

    narration = np.zeros((N, 2), dtype=np.float32)
    manifest = []
    cursor = start_pad
    for i, (voice, text) in enumerate(zip(processed, TEXT), 1):
        offset = int(round(cursor * SR))
        length = min(len(voice), N - offset)
        narration[offset:offset + length, 0] += voice[:length]
        narration[offset:offset + length, 1] += voice[:length]
        manifest.append({
            "line": i, "text": text, "start": round(cursor, 3),
            "end": round(cursor + length / SR, 3),
            "tempo_factor": round(tempo, 4), "verbatim": True,
        })
        cursor += length / SR + gap
    if cursor > DURATION:
        raise RuntimeError(f"Narration exceeds timeline: {cursor:.3f}s")
    write_wav(AUDIO / "exact_narration.wav", narration)
    (OUT / "exact_narration_manifest.json").write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    # Reuse the original, locally synthesized music and action SFX bed.
    music, sfx = make_music_and_sfx()
    mix = narration + music + sfx
    peak = float(np.max(np.abs(mix)))
    if peak > .96:
        mix *= .96 / peak
    write_wav(AUDIO / "upgraded_mix.wav", mix)
    print(f"Exact script: {len(TEXT)} lines, tempo {tempo:.3f}, narration ends {cursor - gap:.3f}s")
    print(f"Wrote {AUDIO / 'upgraded_mix.wav'}; peak={np.max(np.abs(mix)):.3f}")


if __name__ == "__main__":
    main()
