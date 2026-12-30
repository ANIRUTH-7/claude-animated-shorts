import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { drawCharacter } from './art.js';

// Original 3D toon scenes for the upgraded short. All geometry and textures are
// generated locally; no reference footage or copied character assets are used.
const W = 720, H = 1280;
const INK = 0x15121d;
const TAU = Math.PI * 2;
const AMBIENT = 0x8899cc;
let seed = 123456;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function range(a, b) { return a + (b - a) * rnd(); }

function texture(size, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function noise(g, s, n, alpha = .08) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(range(20, 240));
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    g.fillRect(range(0, s), range(0, s), range(1, 4), range(1, 4));
  }
}
const stoneTex = texture(256, (g, s) => {
  g.fillStyle = '#a79e96'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 32) {
    const off = (y / 32) % 2 ? 24 : 0;
    for (let x = -off; x < s; x += 64) {
      g.fillStyle = ['#c7b9a8', '#b9aa99', '#d2c4b2', '#aa9d91'][Math.floor(range(0, 4))];
      g.fillRect(x + 2, y + 2, 60, 28);
      g.fillStyle = 'rgba(255,245,225,.18)'; g.fillRect(x + 4, y + 3, 56, 3);
    }
  }
  noise(g, s, 700, .09);
}, [3, 3]);
const woodTex = texture(256, (g, s) => {
  g.fillStyle = '#9a6038'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 32) {
    g.fillStyle = ['#b87943', '#a96b3b', '#c1834a'][Math.floor(range(0, 3))]; g.fillRect(0, y + 2, s, 28);
    g.fillStyle = '#5b3525'; g.fillRect(0, y, s, 2);
    for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(70,35,20,.18)'; g.beginPath(); g.moveTo(0, y + range(5, 27)); g.bezierCurveTo(70, y + range(4, 28), 170, y + range(4, 28), s, y + range(5, 27)); g.stroke(); }
  }
  noise(g, s, 400, .06);
}, [2, 2]);
const grassTex = texture(256, (g, s) => {
  g.fillStyle = '#5c9e45'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${Math.floor(range(60, 150))},${Math.floor(range(120, 210))},${Math.floor(range(40, 100))},.25)`; g.beginPath(); g.arc(range(0, s), range(0, s), range(3, 18), 0, TAU); g.fill(); }
  for (let i = 0; i < 500; i++) { g.strokeStyle = 'rgba(35,100,45,.35)'; g.beginPath(); const x = range(0, s), y = range(0, s); g.moveTo(x, y); g.lineTo(x + range(-3, 3), y - range(3, 10)); g.stroke(); }
}, [5, 5]);
const clothTex = texture(128, (g, s) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); noise(g, s, 900, .12);
  for (let i = 0; i < s; i += 4) { g.fillStyle = 'rgba(0,0,0,.035)'; g.fillRect(i, 0, 1, s); g.fillRect(0, i, s, 1); }
}, [2, 2]);
const skinTex = texture(128, (g, s) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s); noise(g, s, 300, .045); });
const leafTex = texture(128, (g, s) => {
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 7; i++) {
    const x = range(15, s - 15), y = range(15, s - 15), r = range(10, 24);
    g.fillStyle = ['#3d8b4c', '#55a94f', '#2f7148', '#79b957'][i % 4];
    g.beginPath(); g.ellipse(x, y, r * .55, r, range(-1, 1), 0, TAU); g.fill();
    g.strokeStyle = 'rgba(20,70,40,.65)'; g.lineWidth = 2; g.stroke();
  }
}, [1, 1]);
const waterNormal = texture(128, (g, s) => {
  const im = g.createImageData(s, s);
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = Math.cos(x * .19 + y * .07) * .35 + Math.cos(y * .31) * .15;
    const dy = Math.sin(y * .17 + x * .04) * .35 + Math.sin(x * .23) * .15;
    const i = (y * s + x) * 4;
    im.data[i] = 128 + dx * 80; im.data[i + 1] = 128 + dy * 80; im.data[i + 2] = 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}, [4, 8], false);
const fogTex = texture(256, (g, s) => {
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 35; i++) {
    const x = range(0, s), y = range(0, s), r = range(20, 90);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}, [1, 1]);
const cloudTex = texture(256, (g, s) => {
  g.clearRect(0, 0, s, s);
  for (let i = 0; i < 12; i++) { const x = range(30, s - 30), y = range(70, s - 50), r = range(25, 65); const gr = g.createRadialGradient(x, y - r * .2, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.65, 'rgba(225,235,250,.65)'); gr.addColorStop(1, 'rgba(190,205,235,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
});
const shadowTex = texture(128, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(.55, 'rgba(0,0,0,.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });

function standard(color, map = null, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, map, roughness: .72, metalness: .04, emissive: color, emissiveIntensity: .08, ...extra });
}
function sss(mat, strength = .16) {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float sssBack = pow(max(dot(normalize(normal), normalize(vViewPosition)), 0.0), 2.0);
      reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, .34, .18) * sssBack * ${strength.toFixed(3)};`);
  };
  mat.customProgramCacheKey = () => `sss${strength}`;
  return mat;
}
function displaced(mat, amount = .035) {
  const uniforms = { uTime: { value: 0 } };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        float disp = sin(position.x * 5.0 + uTime) * cos(position.y * 4.0 - uTime) * ${amount.toFixed(4)};
        objectNormal = normalize(objectNormal + vec3(disp * .25, disp * .25, disp * .1));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * disp;`);
  };
  mat.customProgramCacheKey = () => `disp${amount}`;
  mat.userData.displacement = uniforms;
  return mat;
}
function outline(mesh, scale = 1.022) {
  if (!mesh.isMesh || mesh.material.transparent || mesh.material.alphaTest > 0) return mesh;
  const o = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
  o.scale.setScalar(scale); o.castShadow = false; o.receiveShadow = false; o.renderOrder = -1;
  mesh.add(o); return mesh;
}
function outlineGroup(group) {
  const meshes = []; group.traverse(o => { if (o.isMesh && !o.userData.isOutline) meshes.push(o); });
  meshes.forEach(m => { m.userData.isOutline = true; outline(m); }); return group;
}
function mesh(geo, mat, parent, p = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
function box(parent, mat, size, p) { return mesh(new THREE.BoxGeometry(...size), mat, parent, p); }
function sphere(parent, mat, r, p, scale = [1, 1, 1]) { const m = mesh(new THREE.SphereGeometry(r, 20, 14), mat, parent, p); m.scale.set(...scale); return m; }
function cylinder(parent, mat, rt, rb, h, p, segments = 12) { return mesh(new THREE.CylinderGeometry(rt, rb, h, segments), mat, parent, p); }
function limb(parent, mat, length, radius, p) {
  const g = new THREE.Group(); g.position.set(...p); parent.add(g);
  const m = mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), mat, g, [0, -length / 2, 0]);
  return { group: g, mesh: m };
}

const skin = sss(standard(0xf2c4a5, skinTex, { roughness: .62 }), .20);
const hairBlond = standard(0xf0c66e, clothTex, { roughness: .8 });
const hairSilver = standard(0xe4e3ea, clothTex, { roughness: .78 });
const hairBlue = standard(0x6592b8, clothTex, { roughness: .8 });
const hairDark = standard(0x353148, clothTex, { roughness: .82 });
const navy = standard(0x35516b, clothTex);
const purple = standard(0x494063, clothTex);
const orange = standard(0xf08a4e, clothTex);
const red = standard(0xd64b52, clothTex);
const blue = standard(0x416b91, clothTex);
const gray = standard(0x8c7f78, clothTex);
const metal = standard(0xb9c7ce, null, { metalness: .75, roughness: .24 });
const gold = standard(0xf2bd68, null, { metalness: .45, roughness: .3 });
const eyeWhite = standard(0xfff7e8, null, { roughness: .35 });
const eyeDark = standard(0x15121d, null, { roughness: .4 });
const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x75cbd2, emissive: 0x38cfe0, emissiveIntensity: 1.8, roughness: .18, metalness: .1 });
const redGlow = new THREE.MeshStandardMaterial({ color: 0xc43e46, emissive: 0xff263f, emissiveIntensity: 1.8, roughness: .2 });
const goldGlow = new THREE.MeshStandardMaterial({ color: 0xf2bd68, emissive: 0xffa52e, emissiveIntensity: 1.4, roughness: .25 });

function makePrimitiveCharacter(kind = 'boruto', pose = 'idle') {
  const g = new THREE.Group(); g.userData.kind = kind; g.userData.parts = {};
  const hair = kind === 'kawaki' ? hairSilver : kind === 'sarada' || kind === 'hinata' ? hairBlue : kind === 'shinobi' || kind === 'child' ? hairDark : hairBlond;
  const cloth = kind === 'kawaki' ? purple : kind === 'sarada' || kind === 'hinata' ? blue : kind === 'naruto' ? orange : kind === 'shinobi' || kind === 'child' ? gray : navy;
  const accent = kind === 'kawaki' ? cyanGlow : kind === 'sarada' ? red : kind === 'naruto' ? gold : orange;
  const body = mesh(new THREE.CapsuleGeometry(.27, .62, 5, 10), cloth, g, [0, 1.0, 0]); g.userData.parts.body = body;
  const head = sphere(g, skin, .43, [0, 1.72, 0], [1, 1.08, .92]); g.userData.parts.head = head;
  const hairCap = sphere(g, hair, .43, [0, 1.94, -.02], [1.02, .58, 1.0]);
  // Hair spikes are actual geometry, not a flat card.
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU; const spike = mesh(new THREE.ConeGeometry(.10, .30, 5), hair, g, [Math.cos(a) * .25, 2.18 + range(-.03, .06), Math.sin(a) * .20]);
    spike.rotation.z = Math.cos(a) * .45; spike.rotation.x = Math.sin(a) * .45;
  }
  const band = mesh(new THREE.TorusGeometry(.38, .025, 8, 28), eyeDark, g, [0, 1.82, 0]); band.rotation.x = Math.PI / 2;
  box(g, metal, [.18, .08, .035], [0, 1.82, .405]);
  // Eyes face +Z, toward the camera in the default framing.
  for (const side of [-1, 1]) {
    sphere(g, eyeWhite, .075, [side * .135, 1.72, .39], [1, .72, .35]);
    const irisMat = kind === 'sarada' ? redGlow : kind === 'kawaki' ? cyanGlow : standard(kind === 'naruto' ? 0xf2bd68 : 0x31567b);
    sphere(g, irisMat, .036, [side * .135, 1.72, .425], [1, 1, .35]);
    sphere(g, eyeDark, .016, [side * .135, 1.72, .445], [1, 1, .3]);
    box(g, eyeDark, [.11, .020, .025], [side * .135, 1.82, .41]);
  }
  box(g, eyeDark, [.09, .016, .018], [0, 1.53, .40]);
  if (kind === 'boruto') { const scar = box(g, red, [.025, .28, .018], [.19, 1.72, .415]); scar.rotation.z = -.25; }
  if (kind === 'sarada') for (const side of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(.052, .007, 6, 20), redGlow, g, [side * .135, 1.72, .45]); }
  const scarf = mesh(new THREE.TorusGeometry(.30, .065, 8, 24), accent, g, [0, 1.35, 0]); scarf.rotation.x = Math.PI / 2;
  const tail = box(g, accent, [.18, .55, .06], [.28, 1.12, -.18]); tail.rotation.z = -.35;
  const armL = limb(g, cloth, .52, .085, [-.31, 1.25, 0]);
  const armR = limb(g, cloth, .52, .085, [.31, 1.25, 0]);
  sphere(armL.group, skin, .10, [0, -.57, 0]); sphere(armR.group, skin, .10, [0, -.57, 0]);
  const legL = limb(g, cloth, .48, .10, [-.15, .65, 0]);
  const legR = limb(g, cloth, .48, .10, [.15, .65, 0]);
  box(legL.group, eyeDark, [.20, .12, .30], [0, -.53, .07]); box(legR.group, eyeDark, [.20, .12, .30], [0, -.53, .07]);
  let sword = null;
  if (kind === 'boruto' || kind === 'shinobi') {
    sword = new THREE.Group(); sword.position.set(.36, 1.15, .05); sword.rotation.z = -.65; g.add(sword);
    box(sword, metal, [.065, 1.15, .045], [0, .45, 0]); box(sword, gold, [.24, .06, .08], [0, -.12, 0]); box(sword, eyeDark, [.08, .28, .08], [0, -.28, 0]);
  }
  g.userData.parts = { ...g.userData.parts, armL, armR, legL, legR, sword, scarf, tail };
  setPose(g, pose, 0);
  outlineGroup(g);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .55, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .015; g.add(shadow); g.userData.shadow = shadow;
  return g;
}
function makeCharacter(kind = 'boruto') {
  const g = new THREE.Group();
  g.userData.kind = kind;
  const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 1500;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .45, side: THREE.DoubleSide, color: 0xffffff });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: .45, side: THREE.DoubleSide });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1.296, 2.16), mat);
  card.position.y = .972; card.castShadow = true; card.receiveShadow = false; card.customDepthMaterial = depth;
  g.add(card); g.scale.setScalar(1.08);
  g.userData.sprite = { canvas, tex, card, depth };
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .48, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .015; g.add(shadow); g.userData.shadow = shadow;
  drawCharacter(canvas, kind, 'idle', 0);
  tex.needsUpdate = true;
  return g;
}
function setPose(g, pose, t) {
  if (g.userData.sprite) {
    const { canvas, tex, card } = g.userData.sprite;
    drawCharacter(canvas, g.userData.kind, pose, t);
    tex.needsUpdate = true;
    card.material.color.setHex(g.userData.light === 'dark' ? 0x9da7cf : g.userData.light === 'golden' ? 0xffe0bd : 0xffffff);
    return;
  }
  const p = g.userData.parts; if (!p) return;
  const wave = Math.sin(t * 5) * .12;
  p.armL.group.rotation.set(0, 0, pose === 'cast' ? -2.2 : pose === 'run' ? .8 + wave : .15);
  p.armR.group.rotation.set(0, 0, pose === 'cast' ? 2.2 : pose === 'sword' ? -2.0 : pose === 'run' ? -.8 - wave : -.15);
  p.legL.group.rotation.x = pose === 'run' ? .65 + wave : 0;
  p.legR.group.rotation.x = pose === 'run' ? -.65 - wave : 0;
  if (p.sword) p.sword.visible = pose === 'sword' || g.userData.kind === 'shinobi';
  p.body.position.y = 1.0 + (pose === 'run' ? Math.abs(Math.sin(t * 5)) * .06 : 0);
}

function makeMage() {
  const g = new THREE.Group();
  cylinder(g, purple, .28, .55, 1.5, [0, .8, 0], 16);
  sphere(g, purple, .42, [0, 1.75, 0], [1, 1.1, 1]);
  sphere(g, skin, .25, [0, 1.72, .25], [1, 1, .5]);
  cylinder(g, woodTex ? standard(0x8b765e) : purple, .045, .045, 2.2, [.65, 1.1, 0], 10);
  sphere(g, cyanGlow, .28, [.65, 2.25, 0]);
  for (let i = 0; i < 3; i++) { const r = mesh(new THREE.TorusGeometry(.42 + i * .16, .018, 6, 40), i % 2 ? purple : cyanGlow, g, [.65, 2.25, 0]); r.rotation.x = i * .5; }
  outlineGroup(g); return g;
}
function makeCreature() {
  const g = new THREE.Group();
  const flesh = displaced(standard(0x211b31, clothTex, { roughness: .85 }), .055);
  sphere(g, flesh, 1.15, [0, 1.65, 0], [1.1, 1.35, .9]);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU; const spike = mesh(new THREE.ConeGeometry(.22, 1.25, 6), flesh, g, [Math.cos(a) * 1.0, 1.65 + Math.sin(a) * 1.1, 0]);
    spike.rotation.z = -a + Math.PI / 2;
    const tendril = cylinder(g, flesh, .07, .13, range(1.0, 2.0), [Math.cos(a) * 1.4, .65 + Math.sin(a) * .5, Math.sin(a) * .5], 8); tendril.rotation.z = Math.cos(a) * .8;
  }
  for (const [x, y, z, r] of [[-.45, 2.0, .9, .22], [.42, 1.8, .95, .17], [0, 1.25, 1.0, .25], [.65, 2.35, .7, .12]]) sphere(g, redGlow, r, [x, y, z], [1, .7, .35]);
  const light = new THREE.PointLight(0xff263f, 18, 12); light.position.set(0, 2, 2); g.add(light);
  outlineGroup(g); return g;
}
function makeHouse(x, z, s = 1, color = 0x9a8c7f) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
  const wall = standard(color, stoneTex); const roof = standard(0xb66a58, woodTex);
  box(g, wall, [3.2, 2.5, 2.8], [0, 1.25, 0]);
  const r = mesh(new THREE.ConeGeometry(2.35, 1.5, 4), roof, g, [0, 3.15, 0]); r.rotation.y = Math.PI / 4;
  box(g, eyeDark, [.65, 1.35, .08], [0, .7, 1.43]);
  for (const xx of [-.9, .9]) { box(g, goldGlow, [.55, .65, .06], [xx, 1.55, 1.44]); box(g, eyeDark, [.65, .75, .04], [xx, 1.55, 1.47]); }
  outlineGroup(g); return g;
}

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9db9e8, .012);
const camera = new THREE.PerspectiveCamera(42, W / H, .1, 160);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.35;
document.body.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xb9d8ff, 0x5b4c6a, 2.0); scene.add(hemi);
const ambient = new THREE.AmbientLight(AMBIENT, .60); scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffe0b0, 4.0); sun.position.set(6, 12, 7); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 18; sun.shadow.camera.bottom = -18; sun.shadow.camera.near = .5; sun.shadow.camera.far = 50; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 4; scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight(0x8ba5ff, 1.0); fill.position.set(-6, 5, -4); scene.add(fill);

// Sky dome with a saturated horizon-to-zenith gradient.
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { topColor: { value: new THREE.Color(0x247bd4) }, bottomColor: { value: new THREE.Color(0xb9d8f0) } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*.85+.18,0.0,1.0); gl_FragColor=vec4(mix(bottomColor,topColor,pow(h,.65)),1.0); }' });
scene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
for (let i = 0; i < 8; i++) { const c = new THREE.Mesh(new THREE.PlaneGeometry(range(12, 24), range(5, 10)), new THREE.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: .35, depthWrite: false, side: THREE.DoubleSide })); c.position.set(range(-35, 35), range(12, 24), range(-45, -20)); scene.add(c); }

// Displaced, procedurally textured ground.
const groundMat = displaced(standard(0x78b56a, grassTex, { roughness: .9 }), .045);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80, 64, 64), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.y = -.06; ground.receiveShadow = true; scene.add(ground);
const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 35), standard(0xd8c9b5, stoneTex, { roughness: .88 })); path.rotation.x = -Math.PI / 2; path.position.set(0, .005, -8); path.receiveShadow = true; scene.add(path);

// Real planar reflection plus an animated procedural normal layer.
const water = new Reflector(new THREE.PlaneGeometry(18, 55), { clipBias: .003, textureWidth: 512, textureHeight: 512, color: 0x557799 });
water.rotation.x = -Math.PI / 2; water.position.set(13, -.025, -10); scene.add(water);
const waterOverlay = new THREE.Mesh(new THREE.PlaneGeometry(18, 55), new THREE.MeshStandardMaterial({ color: 0x4b9fd0, transparent: true, opacity: .20, roughness: .18, metalness: .15, normalMap: waterNormal, normalScale: new THREE.Vector2(.55, .55), depthWrite: false }));
waterOverlay.rotation.x = -Math.PI / 2; waterOverlay.position.set(13, -.005, -10); scene.add(waterOverlay);

// Houses and instanced alpha-cut foliage.
for (const [x, z, s, c] of [[-4.5, -8, 1.0, 0xb7a894], [4.5, -10, 1.1, 0xc08a70], [-5, -20, 1.0, 0xa99a8e], [5, -22, 1.1, 0xb09a7e], [7, 5, .85, 0x9a8c7f]]) scene.add(makeHouse(x, z, s, c));
const trunkMat = standard(0x674634, woodTex);
const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, color: 0xb5e88a });
const leafGeo = new THREE.PlaneGeometry(1.0, 1.0);
const leafCount = 700;
const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount); leaves.castShadow = true; leaves.receiveShadow = true;
const dummy = new THREE.Object3D(); let li = 0;
const treeSpots = [[-4, -12], [4, -14], [-7, -5], [7, -8], [-10, -18], [10, -20], [-3, 5], [8, 4]];
for (let t = 0; t < treeSpots.length; t++) {
  const [x, z] = treeSpots[t], h = range(3.0, 4.5);
  cylinder(scene, trunkMat, .18, .28, h, [x, h / 2, z], 9);
  sphere(scene, standard(0x5b9e52, clothTex, { roughness: .9 }), range(1.1, 1.6), [x, h, z], [1.25, .85, 1.25]);
  for (let j = 0; j < 45 && li < leafCount; j++) { dummy.position.set(x + range(-1.8, 1.8), h + range(-1.0, 1.4), z + range(-1.8, 1.8)); dummy.rotation.set(range(-1, 1), range(0, TAU), range(-1, 1)); dummy.scale.setScalar(range(1.0, 2.2)); dummy.updateMatrix(); leaves.setMatrixAt(li++, dummy.matrix); }
}
leaves.count = li; leaves.instanceMatrix.needsUpdate = true; scene.add(leaves);
// Instanced stones provide a second instancing path and break up the ground plane.
const rockMat = displaced(standard(0x8d8990, stoneTex), .025);
const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.35, 0), rockMat, 70); rocks.castShadow = true; rocks.receiveShadow = true;
for (let i = 0; i < 70; i++) { dummy.position.set(range(-18, 18), .12, range(-28, 10)); dummy.rotation.set(range(0, TAU), range(0, TAU), range(0, TAU)); dummy.scale.set(range(.4, 1.4), range(.3, .8), range(.5, 1.5)); dummy.updateMatrix(); rocks.setMatrixAt(i, dummy.matrix); } scene.add(rocks);

// Volumetric-looking animated fog cards, supplemented by distance fog and the post pass.
const fogCards = [];
for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(range(12, 25), range(5, 12)), new THREE.MeshBasicMaterial({ map: fogTex, color: 0xb8c9e8, transparent: true, opacity: .055, depthWrite: false, side: THREE.DoubleSide })); m.position.set(range(-15, 15), range(1, 6), range(-22, 2)); m.visible = false; scene.add(m); fogCards.push(m); }

const actors = {};
for (const k of ['boruto', 'kawaki', 'sarada', 'naruto', 'hinata', 'child', 'shinobi', 'mage', 'creature']) actors[k] = makeCharacter(k);
for (const k of ['shinobi2', 'shinobi3']) actors[k] = makeCharacter('shinobi');
Object.values(actors).forEach(a => { a.visible = false; scene.add(a); });
const mage = makeMage(); mage.visible = false; scene.add(mage);
const creature = makeCreature(); creature.visible = false; scene.add(creature);
const energy = new THREE.Group(); sphere(energy, cyanGlow, .48, [0, 0, 0]); for (let i = 0; i < 4; i++) { const r = mesh(new THREE.TorusGeometry(.65 + i * .15, .025, 8, 48), i % 2 ? cyanGlow : goldGlow, energy); r.rotation.set(i * .4, i * .6, i * .3); } const energyLight = new THREE.PointLight(0x66eaff, 25, 15); energy.add(energyLight); energy.visible = false; scene.add(energy); outlineGroup(energy);
const seals = new THREE.Group(); for (let i = 0; i < 3; i++) { const r = mesh(new THREE.TorusGeometry(1.0 + i * .22, .025, 8, 64), i % 2 ? cyanGlow : goldGlow, seals); r.rotation.x = Math.PI / 2 + i * .25; } seals.visible = false; scene.add(seals);

// Post processing: emissive bloom, atmospheric grade, glitch, crack and flash.
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), .38, .48, 1.15); composer.addPass(bloom);
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGlitch: { value: 0 }, uFlash: { value: 0 }, uCrack: { value: 0 }, uFog: { value: .02 }, uFogColor: { value: new THREE.Color(0x9db9e8) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uGlitch,uFlash,uCrack,uFog; uniform vec3 uFogColor; varying vec2 vUv;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec2 uv=vUv; float band=floor(uv.y*38.0); float r=hash(vec2(band,floor(uTime*12.0)));
      if(uGlitch>.001 && r>.72) uv.x+=(r-.5)*.12*uGlitch;
      vec3 col=texture2D(tDiffuse,uv).rgb;
      if(uGlitch>.001){col.r=texture2D(tDiffuse,uv+vec2(.009*uGlitch,0)).r;col.b=texture2D(tDiffuse,uv-vec2(.009*uGlitch,0)).b;}
      float n=noise(uv*5.0+vec2(uTime*.07,-uTime*.04)); float fogMask=uFog*(.25+.75*n)*smoothstep(.05,.95,1.0-uv.y);
      col=mix(col,uFogColor,clamp(fogMask,0.0,.32));
      if(uCrack>.001){float crack=abs(uv.x-(.5+.07*sin(uv.y*19.0)+.025*sin(uv.y*47.0)));float line=1.0-smoothstep(.002,.009,crack);col=mix(col,vec3(.95,.91,.82),line*uCrack);col=mix(col,vec3(.08,.05,.12),line*.65*uCrack);}
      float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,1.16);col=(col-.5)*1.07+.5;
      float vig=smoothstep(.82,.25,length(vUv-.5));col*=mix(.72,1.0,vig);col=mix(col,vec3(1.0),uFlash);
      gl_FragColor=vec4(clamp(col,0.0,1.0),1.0); }`
};
const grade = new ShaderPass(GradeShader); composer.addPass(grade);

const A = (p, pose = 'idle', ry = 0) => ({ p, pose, ry });
const shots = [
  { p: [2.5, 2.5, 5.5], t: [0, 1.35, -.5], ep: [1.5, 2.3, 4.2], et: [0, 1.4, -.5], fov: 46, light: 'day', actors: { boruto: A([0, 0, 0], 'sword') } },
  { p: [-3, 2.8, 6], t: [0, 1.2, -2], ep: [-2, 2.5, 4.5], et: [0, 1.3, -2], fov: 44, light: 'day', actors: { boruto: A([-1.5, 0, 0], 'sword') } },
  { p: [0, 1.9, 2.0], t: [0, 1.65, 0], ep: [0, 1.85, 1.5], et: [0, 1.65, 0], fov: 35, light: 'golden', actors: { boruto: A([0, 0, 0], 'sword') } },
  { p: [3, 2.6, 5], t: [0, 1.1, -2], ep: [2, 2.3, 3.8], et: [0, 1.2, -2], fov: 45, light: 'day', actors: { boruto: A([-1.5, 0, 0], 'run') } },
  { p: [-3, 2.4, 2], t: [-3, 1.6, -4], ep: [-3, 2.2, 1], et: [-3, 1.8, -4], fov: 42, light: 'dark', actors: { mage: A([-3, 0, -4], 'cast') }, energyAt: [-2.35, 2.25, -4] },
  { p: [3, 2.5, 3], t: [2, 1.2, -5], ep: [2.5, 2.3, 2], et: [2, 1.3, -5], fov: 45, light: 'day', actors: { kawaki: A([3, 0, -3], 'cast'), naruto: A([0, 0, -7]), hinata: A([1.5, 0, -7]), child: A([-1, 0, -7]) } },
  { p: [-3, 2.4, 5], t: [0, 1.1, -2], ep: [-2, 2.2, 3.8], et: [0, 1.2, -2], fov: 45, light: 'day', actors: { boruto: A([-2, 0, 0], 'run'), shinobi: A([2, 0, -1], 'sword'), shinobi2: A([3, 0, -3], 'sword'), shinobi3: A([1, 0, -4], 'run') } },
  { p: [-3, 1.9, 1], t: [-3, 1.65, -2], ep: [-3, 1.85, .5], et: [-3, 1.65, -2], fov: 35, light: 'dark', actors: { sarada: A([-3, 0, -2]) } },
  { p: [0, 3, 2], t: [0, 2, -10], ep: [0, 2.7, .5], et: [0, 2, -10], fov: 48, light: 'dark', actors: { creature: A([0, 0, -10]) }, glitch: .8, fog: .055 },
  { p: [0, 2.5, -5], t: [0, 2, -10], ep: [0, 2.3, -6], et: [0, 2, -10], fov: 38, light: 'dark', actors: { creature: A([0, 0, -10]) }, glitch: 1, fog: .06 },
  { p: [2, 2.5, 5], t: [0, 1.5, 0], ep: [1.5, 2.3, 3.8], et: [0, 1.6, 0], fov: 42, light: 'day', actors: { boruto: A([-1, 0, 0], 'cast') }, energyAt: [1, 2.0, 0], bloom: 1.0 },
  { p: [3, 1.9, 0], t: [3, 1.65, -3], ep: [3, 1.85, -.5], et: [3, 1.65, -3], fov: 35, light: 'dark', actors: { kawaki: A([3, 0, -3]) }, crack: .9 },
  { p: [0, 2.8, 2], t: [0, 1.2, -6], ep: [0, 2.5, 1], et: [0, 1.3, -6], fov: 45, light: 'dark', actors: { naruto: A([-1, 0, -6]), hinata: A([1, 0, -6]), mage: A([0, 0, -10], 'cast') }, sealsAt: [0, .1, -6], flash: .35 },
  { p: [0, 1.9, -2.5], t: [0, 1.65, -6], ep: [0, 1.85, -3], et: [0, 1.65, -6], fov: 35, light: 'golden', actors: { naruto: A([0, 0, -6]) }, flash: .75 },
  { p: [0, 2.8, 5], t: [0, 1.2, -2], ep: [0, 2.5, 3.8], et: [0, 1.3, -2], fov: 45, light: 'golden', actors: { boruto: A([-2, 0, -2], 'sword'), kawaki: A([0, 0, -3], 'cast'), naruto: A([2, 0, -2]) }, sealsAt: [0, .1, -2] },
];

function setLighting(name) {
  const presets = {
    day: { top: 0x247bd4, bottom: 0xb9d8f0, fog: 0x9db9e8, density: .012, sun: 0xffe0b0, sunI: 4.0, hemi: 2.0, exposure: 1.35, bloom: .65 },
    golden: { top: 0x5b3b86, bottom: 0xffc17c, fog: 0xe5a18e, density: .018, sun: 0xff9c5a, sunI: 4.5, hemi: 1.25, exposure: 1.35, bloom: .85 },
    dark: { top: 0x11152e, bottom: 0x3c355d, fog: 0x292442, density: .025, sun: 0x7c8cff, sunI: 1.8, hemi: .9, exposure: 1.20, bloom: .9 },
  };
  const p = presets[name] || presets.day;
  skyMat.uniforms.topColor.value.setHex(p.top); skyMat.uniforms.bottomColor.value.setHex(p.bottom);
  scene.fog.color.setHex(p.fog); scene.fog.density = p.density;
  sun.color.setHex(p.sun); sun.intensity = p.sunI; hemi.intensity = p.hemi; renderer.toneMappingExposure = p.exposure; bloom.strength = p.bloom;
  grade.uniforms.uFog.value = p.density * 1.8; grade.uniforms.uFogColor.value.setHex(p.fog);
  sun.position.set(name === 'golden' ? -8 : 6, name === 'dark' ? 7 : 12, name === 'golden' ? -5 : 7);
}
function setupShot(i, variant = 0) {
  const s = shots[i]; setLighting(s.light);
  Object.values(actors).forEach(a => { a.visible = false; }); mage.visible = false; creature.visible = false; energy.visible = false; seals.visible = false;
  for (const [key, spec] of Object.entries(s.actors || {})) {
    const a = actors[key] || (key === 'creature' ? creature : key === 'mage' ? mage : null); if (!a) continue;
    a.visible = true; a.position.set(...spec.p); a.rotation.y = spec.ry || 0; a.userData.light = s.light; setPose(a, spec.pose || 'idle', i + variant);
  }
  if (s.energyAt) { energy.visible = true; energy.position.set(...s.energyAt); energy.rotation.set(i * .2, i * .3, i * .1); }
  if (s.sealsAt) { seals.visible = true; seals.position.set(...s.sealsAt); seals.rotation.y = i * .2; }
  const u = variant ? .5 : 0;
  camera.position.set(...s.p); camera.position.lerp(new THREE.Vector3(...s.ep), u * .35);
  const target = new THREE.Vector3(...s.t); camera.lookAt(target); camera.fov = s.fov; camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  for (const a of Object.values(actors)) if (a.visible && a.userData.sprite) a.userData.sprite.card.lookAt(camera.position);
  sun.target.position.copy(target); sun.target.updateMatrixWorld();
  waterNormal.offset.set(i * .037 + variant * .1, i * .061);
  groundMat.userData.displacement.uTime.value = i * .37 + variant;
  rockMat.userData.displacement.uTime.value = i * .21;
  fogCards.forEach((m, j) => { m.lookAt(camera.position); m.position.x += Math.sin(i + j) * .3; m.material.opacity = .07 + (s.fog || .02) * 1.5; });
  grade.uniforms.uTime.value = i * .37 + variant; grade.uniforms.uGlitch.value = s.glitch || 0; grade.uniforms.uFlash.value = s.flash || 0; grade.uniforms.uCrack.value = s.crack || 0;
  bloom.strength = s.bloom || (s.light === 'dark' ? .52 : .34);
}
window.renderShot = (i, variant = 0) => { setupShot(i, variant); composer.render(); return renderer.domElement.toDataURL('image/png'); };
window.ready = true;
