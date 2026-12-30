# Upgraded Boruto short

These are original painted plates and speech clips created for this short; no
existing anime footage or music is included. The final delivery is a 30-second,
1080×1920, 30 fps MP4 with 15 two-second beats, exact supplied narration, and
original synthesized music/SFX.

## Rebuild

From the repository root, with the existing `.venv` dependencies:

```bash
.venv/bin/python scripts/build_upgraded_audio.py
.venv/bin/python scripts/upgraded_short/render_painted.py --render
```

The output is `out/boruto/boruto_ricksclips_upgrade_30s.mp4`. Add `--stills`
to render a QA contact sheet without encoding the video.

The delivered edit uses the painted plates for visual consistency, with local
camera moves, varied full/inset framing, glitch/crack treatments, atmospheric
fog, speed lines, and emissive bloom. `scripts/upgraded_short/scene.js` and
`art.js` also contain the optional procedural Three.js upgrade study:
displacement, procedural textures, alpha-cut instanced foliage, soft shadows,
subsurface shading, planar reflection, animated water normals, fog, and
emissive+bloom post-processing.

The narration is preserved verbatim in `narration.txt`; the timing manifest is
written to `out/boruto/exact_narration_manifest.json` during the audio build.
