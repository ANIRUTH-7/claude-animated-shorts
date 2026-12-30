# Upgraded Boruto short

These are original speech clips and historical painted plates created for this
short; no existing anime footage or music is included. The approved final
delivery is the procedural browser recreation: a 30-second, 1080×1920, 30 fps
MP4 with 15 two-second beats, exact supplied narration, and original synthesized
music/SFX. The painted plates are retained only as historical source assets and
are not used by the approved render path.

## Rebuild

The approved delivery is the standalone procedural recreation documented in
`scripts/boruto_recreated/README.md`. From the repository root, with the
existing `.venv` and browser dependencies:

```bash
.venv/bin/python scripts/build_upgraded_audio.py
node scripts/boruto_recreated/render.mjs \
  --frames --start=0 --end=899 --w=1080 --h=1920 \
  --out=.cache/boruto_recreated_native
.venv/bin/python scripts/boruto_recreated/encode.py \
  --frames .cache/boruto_recreated_native/frames \
  --audio out/boruto/audio/upgraded_mix.wav \
  --output boruto_ricksclips_recreated_30s.mp4
.venv/bin/python scripts/boruto_recreated/qa.py boruto_ricksclips_recreated_30s.mp4
```

The delivered edit uses the procedural browser scene with local camera moves,
varied framing, glitch/crack treatments, atmospheric fog, and emissive bloom.
The earlier painted-plate renderer remains in `scripts/upgraded_short/` as
historical source, but is not the approved delivery path.

The narration is preserved verbatim in `narration.txt`; the timing manifest is
written to `out/boruto/exact_narration_manifest.json` during the audio build.
