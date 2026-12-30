import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.cwd());
const deps = path.resolve(process.env.DEPS_DIR || '.cache/browser-deps');
const modulePath = (p) => pathToFileURL(path.join(deps, 'node_modules', p)).href;
const esbuild = (await import(modulePath('esbuild/lib/main.js'))).default;
const chromium = (await import(modulePath('@sparticuz/chromium/build/index.js'))).default;
const { inflate } = await import(modulePath('@sparticuz/chromium/build/lambdafs.js'));
const puppeteer = (await import(modulePath('puppeteer-core/lib/puppeteer/puppeteer-core.js'))).default;

const bundle = path.join(root, '.cache', 'boruto_recreated_bundle.js');
await esbuild.build({
  entryPoints: [path.join(root, 'templates/boruto/main.ts')],
  outfile: bundle, bundle: true, platform: 'browser', format: 'iife', target: 'es2020',
  nodePaths: [path.join(deps, 'node_modules')], logLevel: 'warning',
});
if (!existsSync('/tmp/al2023/lib/libnspr4.so')) await inflate(path.join(deps, 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'));
process.env.LD_LIBRARY_PATH = `/tmp/al2023/lib${process.env.LD_LIBRARY_PATH ? `:${process.env.LD_LIBRARY_PATH}` : ''}`;
const executablePath = await chromium.executablePath();
const browser = await puppeteer.launch({
  executablePath, headless: true,
  args: [...chromium.args, '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader'],
});
const args = process.argv.slice(2);
const arg = (name, fallback) => { const a = args.find((x) => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : fallback; };
const W = Number(arg('w', process.env.RENDER_W || 720));
const H = Number(arg('h', process.env.RENDER_H || 1280));
const variant = Number(arg('variant', 20));
const outDir = path.resolve(arg('out', 'out/boruto/recreated'));
const stills = args.includes('--stills');
const frames = args.includes('--frames');
const start = Number(arg('start', 0));
const end = Number(arg('end', 899));
const shotArg = arg('shots', '0,1,2,3,4,5,6,7,8,9,10,11,12,13,14');
const shots = shotArg.split(',').map(Number);
await mkdir(outDir, { recursive: true });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('PAGE ERROR:', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
await page.setContent('<!doctype html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#111}canvas{display:block;width:100vw;height:100vh}</style></head><body></body></html>');
await page.addScriptTag({ content: `window.__BORUTO_W=${W};window.__BORUTO_H=${H};` });
await page.addScriptTag({ path: bundle });
await page.waitForFunction('window.ready === true', { timeout: 180000 });
try {
  if (arg('sample', '')) {
    const dir = path.join(outDir, 'samples'); await mkdir(dir, { recursive: true });
    for (const f of arg('sample', '').split(',').map(Number)) {
      const data = await page.evaluate(({ f }) => window.renderFrame(f, 'image/jpeg'), { f });
      const file = path.join(dir, `sample_${String(f).padStart(4, '0')}.jpg`);
      await writeFile(file, Buffer.from(data.split(',')[1], 'base64'));
      console.log(`sampled ${file}`);
    }
  } else if (stills) {
    const dir = path.join(outDir, 'stills'); await mkdir(dir, { recursive: true });
    for (const i of shots) {
      const data = await page.evaluate(({ f }) => window.renderFrame(f, 'image/png'), { f: i * 60 + variant });
      if (args.includes('--inspect')) {
        const info = await page.evaluate(() => {
          const w = window.world;
          const a = w.actors.get('boruto') || w.actors.get('kawaki') || w.actors.get('shinju');
          return { camera: w.camera.position.toArray(), fov: w.camera.fov, aspect: w.camera.aspect,
            actor: a ? { kind: a.group.userData.kind, position: a.group.position.toArray(), scale: a.group.scale.toArray() } : null,
            geometry: a ? a.card.geometry.parameters : null };
        });
        const debug = await page.evaluate(() => ({
          passes: window.borutoDebug.composer.passes.map((p) => ({ name: p.name, effects: p.effects?.map((e) => e.name) })),
          fx: Object.fromEntries([...window.borutoDebug.storyFx.uniforms].map(([k, v]) => [k, v.value?.toArray?.() ?? v.value])),
        }));
        console.log('inspect', i + 1, JSON.stringify(info), JSON.stringify(debug));
      }
      const file = path.join(dir, `shot_${String(i + 1).padStart(2, '0')}.png`);
      await writeFile(file, Buffer.from(data.split(',')[1], 'base64'));
      console.log(`rendered ${file}`);
    }
  } else if (frames) {
    const dir = path.join(outDir, 'frames'); await mkdir(dir, { recursive: true });
    for (let f = start; f <= end; f++) {
      const data = await page.evaluate(({ f }) => window.renderFrame(f, 'image/jpeg'), { f });
      const file = path.join(dir, `frame_${String(f).padStart(4, '0')}.jpg`);
      await writeFile(file, Buffer.from(data.split(',')[1], 'base64'));
      if (f % 10 === 0 || f === end) console.log(`frame ${f}/${end}`);
    }
  } else {
    console.log('Use --stills or --frames');
  }
} finally {
  await browser.close();
}
