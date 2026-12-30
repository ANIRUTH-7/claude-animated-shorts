# Recreated Boruto short

This is the standalone Three.js/postprocessing recreation of the approved
30-second procedural short. It is separate from the earlier painted-plate
renderer. The scene contains 15 two-second shots at 30 fps (900 frames), and
uses the exact narration clips already supplied in `assets/upgraded/audio/`.

## Dependencies

Install the browser dependencies into `.cache/browser-deps` (or set `DEPS_DIR`
to an existing installation):

```bash
npm install --prefix .cache/browser-deps \
  three@0.167.1 postprocessing@6.36.6 esbuild@0.28.2 \
  puppeteer-core@26.3.0 @sparticuz/chromium@158.0.1
```

The renderer uses `three@0.167.1` and `postprocessing@6.36.6`. The Python
encoder/QA tools use the repository's existing `.venv` with `imageio-ffmpeg`,
Pillow, and NumPy. No Windows Chrome installation or Remotion host is required.

## Rebuild

From the repository root, with the browser dependencies installed:

```bash
.venv/bin/python scripts/build_upgraded_audio.py
node scripts/boruto_recreated/render.mjs \
  --frames --start=0 --end=899 --w=1080 --h=1920 \
  --out=.cache/boruto_recreated_native
.venv/bin/python scripts/boruto_recreated/encode.py \
  --frames .cache/boruto_recreated_native/frames \
  --audio out/boruto/audio/upgraded_mix.wav \
  --output boruto_ricksclips_recreated_30s.mp4
.venv/bin/python scripts/boruto_recreated/qa.py \
  boruto_ricksclips_recreated_30s.mp4
```

The encoder requires exactly `frame_0000.jpg` through `frame_0899.jpg`. The QA
script checks 1080×1920 dimensions, 900 decoded frames, 30-second duration,
48 kHz stereo audio, clean video/audio decodes, and writes a 15-beat contact
sheet and JSON report under `out/boruto/recreated_qa/`.

For a quick visual check, render selected stills instead:

```bash
node scripts/boruto_recreated/render.mjs \
  --stills --shots=0,2,5,8,14 --variant=20 --w=360 --h=640 \
  --out=out/boruto/storyboard_check
```

`.cache/` and `out/` are intentionally ignored; the final MP4 is the tracked
deliverable.
