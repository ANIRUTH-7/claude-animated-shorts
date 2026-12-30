// Standalone browser host for the repository's three.js/postprocessing pipeline.
// The same scene can be wrapped in a Remotion composition; this host also makes
// deterministic still/frame renders possible without a Windows-only Remotion setup.
import * as THREE from "three";
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, BlendFunction,
} from "postprocessing";
import { BorutoWorld } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, gradeFor } from "./grade";
import { BorutoFxEffect } from "./fx";
import { actorsAt } from "./story";

const query = new URLSearchParams(location.search);
const W = Math.max(360, Number(query.get("w")) || Number((window as any).__BORUTO_W) || 720);
const H = Math.max(640, Number(query.get("h")) || Number((window as any).__BORUTO_H) || 1280);
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 1);
document.body.appendChild(renderer.domElement);

const world = new BorutoWorld();
world.camera.aspect = W / H; world.camera.updateProjectionMatrix();
const composer = new EffectComposer(renderer, { multisampling: 2, frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(world.scene, world.camera));
const ink = new InkPass(world.scene, world.camera, { widthNear: 3.8, widthFar: 2.6, strength: .9 });
composer.addPass(ink);
const lens = new LensBlur({ maxCoC: 20, nearScale: 1.2 });
const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: .55, luminanceThreshold: 1.0, luminanceSmoothing: .2, mipmapBlur: true, levels: 6, radius: .6 });
const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
const grade = new GradeEffect(GRADES.day, .65);
const storyFx = new BorutoFxEffect();
// Convolution effects must be separate passes in postprocessing 6.x.
const lensPrePass = new EffectPass(world.camera, lens.pre);
const lensMainPass = new EffectPass(world.camera, lens.main);
composer.addPass(lensPrePass);
composer.addPass(lensMainPass);
composer.addPass(new EffectPass(world.camera, bloom, tone, grade, storyFx));

const closeups = new Set([2, 4, 8, 12, 14]);
function renderFrame(frame: number, format = "image/jpeg") {
  frame = Math.max(0, Math.min(899, Math.floor(frame)));
  const result = world.update(frame);
  noInkFallback(world.root);
  const cam = result.cam;
  const primary = actorsAt(frame)[0];
  const focus = primary ? [primary.x, (primary.y ?? 0) + 1.45 * (primary.scale ?? 1), primary.z] : cam.look;
  const dist = Math.max(.3, Math.hypot(focus[0] - cam.pos[0], focus[1] - cam.pos[1], focus[2] - cam.pos[2]));
  lens.focus = dist;
  const id = Math.floor(frame / 60) + 1;
  const useLens = closeups.has(id);
  lensPrePass.enabled = useLens; lensMainPass.enabled = useLens;
  lens.cInf = useLens ? 2.5 : 0;
  gradeFor(grade, result.light === "dark" ? "day" : result.light);
  grade.amount = result.light === "dark" ? .25 : .55;
  (bloom as unknown as { intensity: number }).intensity = Math.min(.9, (result.fx.bloom ?? .35) * .7);
  storyFx.updateStory(frame, result.fx, result.light);
  composer.render(1 / 30);
  return renderer.domElement.toDataURL(format === "image/png" ? "image/png" : "image/jpeg", .94);
}

// Compile once before announcing readiness so Puppeteer does not capture a blank first frame.
renderFrame(0, "image/png");
(window as unknown as { renderFrame: typeof renderFrame; renderShot: (i: number, variant?: number) => string; ready: boolean; world: BorutoWorld }).renderFrame = renderFrame;
(window as unknown as { renderShot: (i: number, variant?: number) => string }).renderShot = (i: number, variant = 0) => renderFrame(i * 60 + variant, "image/png");
(window as unknown as { world: BorutoWorld }).world = world;
(window as any).borutoDebug = { composer, storyFx };
(window as unknown as { ready: boolean }).ready = true;
