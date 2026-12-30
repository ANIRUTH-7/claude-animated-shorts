import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(process.cwd());
const deps = path.resolve(process.env.DEPS_DIR || '.cache/browser-deps');
const modulePath = (p) => pathToFileURL(path.join(deps, 'node_modules', p)).href;
const chromium = (await import(modulePath('@sparticuz/chromium/build/index.js'))).default;
const { inflate } = await import(modulePath('@sparticuz/chromium/build/lambdafs.js'));
const puppeteer = (await import(modulePath('puppeteer-core/lib/puppeteer/puppeteer-core.js'))).default;

// The serverless Chromium package bundles the NSS libraries separately on
// non-Amazon Linux hosts. Extract them when needed and expose them to Chrome.
if (!existsSync('/tmp/al2023/lib/libnspr4.so')) {
  await inflate(path.join(deps, 'node_modules/@sparticuz/chromium/bin/al2023.tar.br'));
}
process.env.LD_LIBRARY_PATH = `/tmp/al2023/lib${process.env.LD_LIBRARY_PATH ? `:${process.env.LD_LIBRARY_PATH}` : ''}`;
const executablePath = await chromium.executablePath();
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: [...chromium.args, '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
});
const args = process.argv.slice(2);
const shotArg = args.find(a => a.startsWith('--shots='));
const shots = shotArg ? shotArg.slice(8).split(',').map(Number) : Array.from({ length: 15 }, (_, i) => i);
const outDir = path.resolve(process.env.STILLS_DIR || 'out/boruto/3d');
await mkdir(outDir, { recursive: true });
const page = await browser.newPage();
await page.setViewport({ width: 720, height: 1280, deviceScaleFactor: 1 });
page.on('pageerror', e => console.error('PAGE ERROR:', e.message));
page.on('console', m => { if (m.type() === 'error') console.error('CONSOLE:', m.text()); });
await page.setContent('<!doctype html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#111}canvas{display:block;width:100vw;height:100vh}</style></head><body></body></html>');
await page.addScriptTag({ path: path.join(root, '.cache/upgraded_bundle.js') });
await page.waitForFunction('window.ready === true', { timeout: 120000 });
for (const i of shots) {
  const data = await page.evaluate(s => window.renderShot(s, 0), i);
  const file = path.join(outDir, `shot_${String(i + 1).padStart(2, '0')}.png`);
  await writeFile(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`rendered shot ${i + 1}: ${file}`);
}
await browser.close();
