// Painted 3D Hidden Leaf village and procedural Boruto cast.
// Scenery construction and materials are adapted from templates/bridge/build.ts + paint.ts.
import * as THREE from "three";
import { Batch, prop, V, lam, boxGeo, quad, tri } from "./build";
import { grassHD, cobbleHD, roofHD, rep, ctex, cloudHD, CLOUD_DAY, CLOUD_GOLD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, untone } from "./shade";
import { NOINK, noInkFallback } from "./ink";
import { Actor, makeActors } from "./cast";
import { ActorSpec, D0, FxSpec, LightName, cameraAt, actorsAt, fxAt, lightAt, FPS } from "./story";

const V3 = (a: [number, number, number]) => new THREE.Vector3(...a);
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };

function groundTexture() { return rep(grassHD(), 12, 12); }
function pathTexture() { return rep(cobbleHD(), 1, 6); }
function villagePathTexture() {
  return ctex("borutoVillagePath", 1024, 1024, (g, r) => {
    g.fillStyle = "#b8a37e"; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = r() > .5 ? "rgba(225,205,163,.20)" : "rgba(112,91,67,.13)";
      g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 35 + r() * 100, 18 + r() * 60, r() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 58; i++) {
      const x = r() * 1024, y = r() * 1024, rx = 18 + r() * 42, ry = 10 + r() * 24;
      g.fillStyle = ["#c9b894", "#ae9b7c", "#d2c19e", "#b5a182"][i % 4];
      g.strokeStyle = "rgba(77,64,52,.48)"; g.lineWidth = 3;
      g.beginPath(); g.ellipse(x, y, rx, ry, r() * 3, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = "rgba(255,244,211,.22)"; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x - 5, y - 4, rx * .65, ry * .45, r() * 3, 0, 7); g.stroke();
    }
    for (let i = 0; i < 1800; i++) { g.fillStyle = r() > .5 ? "rgba(85,70,52,.16)" : "rgba(255,239,199,.18)"; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 5, 2 + r() * 4); }
  });
}
function shojiTexture() {
  return ctex("borutoShoji", 512, 512, (g, r) => {
    g.fillStyle = "#eee2c4"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 180; i++) { g.strokeStyle = "rgba(133,105,72,.08)"; g.lineWidth = 1; const y = r() * 512; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + (r() - .5) * 8); g.stroke(); }
    g.strokeStyle = "#5b3b2b"; g.lineWidth = 18; g.strokeRect(9, 9, 494, 494);
    g.lineWidth = 10;
    for (const x of [128, 256, 384]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (const y of [128, 256, 384]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.strokeStyle = "rgba(255,248,218,.45)"; g.lineWidth = 3; g.strokeRect(22, 22, 468, 468);
  });
}
function villageRoofTexture() {
  return ctex("borutoVillageRoof", 512, 512, (g, r) => {
    g.fillStyle = "#263444"; g.fillRect(0, 0, 512, 512);
    for (let row = 0; row < 12; row++) for (let col = -1; col < 9; col++) {
      const x = col * 64 + (row % 2) * 32, y = row * 44;
      g.fillStyle = ["#405169", "#46586e", "#394a60", "#4c5d72"][Math.floor(r() * 4)];
      g.strokeStyle = "#1d2938"; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x + 3, y); g.lineTo(x + 61, y); g.lineTo(x + 61, y + 29); g.quadraticCurveTo(x + 32, y + 43, x + 3, y + 29); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = "rgba(157,183,197,.28)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 9, y + 5); g.lineTo(x + 54, y + 5); g.stroke();
    }
  });
}
function villageWoodTexture() {
  return ctex("borutoVillageWood", 256, 256, (g, r) => {
    g.fillStyle = "#704631"; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 28; i++) { g.strokeStyle = r() > .5 ? "rgba(220,157,99,.18)" : "rgba(42,24,22,.22)"; g.lineWidth = 2 + r() * 3; const y = r() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(70, y + 8, 170, y - 8, 256, y + 2); g.stroke(); }
  });
}
function haloTexture() {
  return ctex("borutoHalo", 256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.18, "rgba(255,255,255,.85)");
    gr.addColorStop(.48, "rgba(255,255,255,.22)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
}
function fogTexture() {
  return ctex("borutoFog", 256, 256, (g, r) => {
    g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 22; i++) {
      const x = r() * 256, y = r() * 256, rad = 25 + r() * 70;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,255,255,.16)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
}
function energyOrbTexture() {
  return ctex("borutoEnergyOrb", 256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 126);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.18, "rgba(255,255,255,.95)");
    gr.addColorStop(.42, "rgba(255,255,255,.42)"); gr.addColorStop(.72, "rgba(255,255,255,.12)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "rgba(255,255,255,.65)"; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(128, 128, 42 + i * 19, i * 1.7, i * 1.7 + 4.4); g.stroke(); }
  });
}
function energyRingTexture() {
  return ctex("borutoEnergyRing", 512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    for (const [rx, ry, rot, alpha, width] of [[190, 105, -.25, .16, 18], [190, 105, -.25, .72, 5], [145, 185, .55, .20, 13], [145, 185, .55, .58, 4]] as const) {
      g.save(); g.translate(256, 256); g.rotate(rot); g.strokeStyle = `rgba(255,255,255,${alpha})`; g.lineWidth = width;
      g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    g.fillStyle = "rgba(255,255,255,.8)";
    for (const [x, y, r] of [[75, 180, 5], [420, 335, 4], [340, 70, 3], [105, 390, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
}

const DARK: LightPreset = {
  az: 35, el: 28, lit: [0.72, 0.76, 1.18], shade: [0.12, 0.12, 0.24], lift: [0.025, 0.025, 0.07],
  lambert: 0.28, sideK: 0.72, term: 0.16, charTint: [0.78, 0.82, 1.0], charShade: 0.78, charGrad: 0.12,
  bodyGrad: 0.24, sideTint: [0.72, 0.75, 1.0], blob: [0.3, 0.3, 0.5], actorShadow: false,
  top: "#11152e", hor: "#3c355d", skyCurve: [0, .5, 1], fog: "#292442", fogNear: 12, fogFar: 105, sunDisc: "#000000",
  sunCol: "#7c8cff", sunI: 1.8, sky: "#6672a8", ground: "#302a46", hemiI: 0.75, bias: -0.0005, normalBias: 0.025,
};
const DARK_LOOK = {
  sky: { c: ["#3c355d", "#292744", "#181b35", "#11152e", "#0b1026"], e: [0, 4, 12, 24, 45] },
  water: { near: "#1e3a6e", mid: "#355f96", far: "#d4a48e", crest: "#d9a088", trough: "#16294f", glint: "#ffe2b0", shade: [.42, .46, .72] as [number, number, number] },
  cloud: { lit: "#8b83b0", mid: "#5c5682", shade: "#35334f" }, bounce: [0, 0, .02] as [number, number, number], sat: .9,
};

/** A small timber-framed Hidden Leaf house. The roof is actual geometry with a deep eave,
 *  not a flat European facade; shoji panels and veranda details are painted procedurally. */
function japaneseHouse(b: Batch, x: number, z: number, yaw: number, w: number, d: number, h: number, variant = 0) {
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, D0, z);
  const plaster = lam(`borutoPlaster${variant % 3}`, () => ({ color: ["#e7d7b5", "#e2cfa9", "#eadbc0"][variant % 3] }));
  const timber = lam("borutoTimber", () => ({ map: rep(villageWoodTexture(), 1, 2) }));
  const dark = lam("borutoDarkWood", () => ({ color: "#382b2a" }));
  const roof = lam("borutoRoof", () => ({ map: rep(villageRoofTexture(), 2, 2) }));
  const shoji = lam("borutoShoji", () => ({ map: shojiTexture() }));
  const hw = w / 2, hd = d / 2, rh = 1.55 + (variant % 3) * .22, o = .65;
  // Plaster walls, with the front facing local +z.
  b.add(quad(V(-hw, 0, hd), V(hw, 0, hd), V(hw, h, hd), V(-hw, h, hd)), plaster, m);
  b.add(quad(V(hw, 0, -hd), V(-hw, 0, -hd), V(-hw, h, -hd), V(hw, h, -hd)), plaster, m);
  b.add(quad(V(-hw, 0, -hd), V(-hw, 0, hd), V(-hw, h, hd), V(-hw, h, -hd)), plaster, m);
  b.add(quad(V(hw, 0, hd), V(hw, 0, -hd), V(hw, h, -hd), V(hw, h, hd)), plaster, m);
  // Shoji panels and a recessed central doorway.
  const n = 3, panelW = (w - .35) / n;
  for (let i = 0; i < n; i++) {
    const x0 = -hw + .18 + i * panelW, x1 = x0 + panelW - .12;
    b.add(quad(V(x0, .42, hd + .025), V(x1, .42, hd + .025), V(x1, h - .38, hd + .025), V(x0, h - .38, hd + .025)), shoji, m);
  }
  b.add(quad(V(-.58, .02, hd + .055), V(.58, .02, hd + .055), V(.58, 2.15, hd + .055), V(-.58, 2.15, hd + .055)), dark, m);
  for (const xx of [-hw + .08, -panelW + .12, panelW - .12, hw - .08]) {
    b.add(boxGeo(V(xx - .075, 0, hd + .07), V(xx + .075, h, hd + .15), 1), timber, m);
  }
  for (const yy of [.28, 2.25, h - .28]) b.add(boxGeo(V(-hw - .08, yy - .09, hd + .07), V(hw + .08, yy + .09, hd + .16), 1), timber, m);
  // Side beams make the houses read in three-quarter views.
  for (const side of [-1, 1]) for (const zz of [-hd + .1, 0, hd - .1]) {
    b.add(boxGeo(V(side * hw - .07, 0, zz - .07), V(side * hw + .07, h, zz + .07), 1), timber, m);
  }
  // Broad, slightly stepped tiled roof with a dark ridge and deep eaves.
  const ru = (w + 2 * o) / 3, rv = Math.hypot(hd + o, rh) / 3;
  b.add(quad(V(-hw - o, h - .28, hd + o), V(hw + o, h - .28, hd + o), V(hw + o, h + rh, 0), V(-hw - o, h + rh, 0), ru, rv), roof, m);
  b.add(quad(V(hw + o, h - .28, -hd - o), V(-hw - o, h - .28, -hd - o), V(-hw - o, h + rh, 0), V(hw + o, h + rh, 0), ru, rv), roof, m);
  b.add(tri(V(-hw, h, -hd), V(-hw, h, hd), V(-hw, h + rh, 0)), plaster, m);
  b.add(tri(V(hw, h, hd), V(hw, h, -hd), V(hw, h + rh, 0)), plaster, m);
  b.add(boxGeo(V(-hw - o, h - .38, hd + o - .12), V(hw + o, h - .18, hd + o + .18), 1), dark, m);
  b.add(boxGeo(V(-hw - o, h - .38, -hd - o - .18), V(hw + o, h - .18, -hd - o + .12), 1), dark, m);
  b.add(boxGeo(V(-hw - o - .1, h + rh - .08, -.20), V(hw + o + .1, h + rh + .20, .20), 1), dark, m);
  // Engawa veranda and a stone step.
  b.add(boxGeo(V(-hw - .15, .12, hd + .12), V(hw + .15, .34, hd + .85), 1), timber, m);
  b.add(boxGeo(V(-.85, 0, hd + .82), V(.85, .16, hd + 1.35), 1), lam("borutoStep", () => ({ color: "#a69a83" })), m);
  // Warm paper lanterns at the veranda edges.
  const lantern = lam("borutoLantern", () => ({ color: "#ffd18a", emissive: "#6b351d", emissiveIntensity: .35 }));
  for (const side of [-1, 1]) {
    const lm = m.clone().multiply(new THREE.Matrix4().makeTranslation(side * (hw - .35), 2.0, hd + .48));
    b.add(new THREE.CylinderGeometry(.17, .21, .52, 12).translate(0, .26, 0), lantern, lm);
    b.add(new THREE.CylinderGeometry(.23, .23, .07, 12).translate(0, .55, 0), dark, lm);
    b.add(new THREE.CylinderGeometry(.23, .23, .07, 12), dark, lm);
  }
}

function sakura(b: Batch, x: number, z: number, h: number, seed: number) {
  const trunk = lam("borutoSakuraBark", () => ({ color: "#76503d" }));
  const pink = lam("borutoSakura", () => ({ color: seed % 2 ? "#e8a2b8" : "#f0b4c3" }));
  const light = lam("borutoSakuraLight", () => ({ color: "#f6c5ce" }));
  b.add(new THREE.CylinderGeometry(.12 * h, .22 * h, .62 * h, 10).translate(0, .31 * h, 0), trunk, new THREE.Matrix4().makeTranslation(x, D0, z));
  const geo = new THREE.SphereGeometry(1, 16, 10);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2, r = .23 * h;
    const mm = new THREE.Matrix4().compose(V(x + Math.cos(a) * r, D0 + (.68 + (i % 3) * .07) * h, z + Math.sin(a) * r), new THREE.Quaternion(), V(.25 * h, .19 * h, .25 * h));
    b.add(geo, i % 3 ? pink : light, mm);
  }
}

export class BorutoWorld {
  root = new THREE.Group();
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 9 / 16, .1, 650);
  actors = makeActors();
  private hemi = new THREE.HemisphereLight("#dcecff", "#b49a78", .8);
  private sun = new THREE.DirectionalLight("#fff3e0", 2.8);
  private skyMat: THREE.ShaderMaterial;
  private sky: THREE.Mesh;
  private clouds: THREE.Mesh[] = [];
  private fogCards: THREE.Mesh[] = [];
  private orb = new THREE.Group();
  private orbCore: THREE.Sprite;
  private orbHalo: THREE.Sprite;
  private ringGroup = new THREE.Group();
  private ringMeshes: THREE.Sprite[] = [];
  private fx: FxSpec = {};
  private light: LightName = "day";
  private time = 0;

  constructor() {
    this.scene.add(this.root);
    this.root.add(this.hemi, this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: .5, far: 90 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .025;

    // Sky dome: the same elevation-gradient idea as the bridge world, with local day/golden/dark palettes.
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { topColor: { value: new THREE.Color("#3373cc") }, bottomColor: { value: new THREE.Color("#b8d0ec") } },
      vertexShader: "varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
      fragmentShader: "uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 vP; void main(){ float h=clamp(normalize(vP).y*.85+.18,0.0,1.0); gl_FragColor=vec4(mix(bottomColor,topColor,pow(h,.65)),1.0); }",
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), this.skyMat);
    this.sky.layers.set(NOINK); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.root.add(this.sky);

    this.buildVillage();
    this.buildClouds();
    this.buildEffects();
    for (const a of this.actors.values()) { a.hide(); this.root.add(a.group); }
    this.scene.fog = new THREE.Fog("#b8d0ec", 25, 180);
    this.camera.layers.enable(NOINK);
    this.applyLight("day");
  }

  private buildVillage() {
    const b = new Batch();
    const grass = lam("borutoGrass", () => ({ map: groundTexture() }));
    const pathMat = lam("borutoPath", () => ({ map: rep(villagePathTexture(), 1, 4) }));
    const plazaMat = lam("borutoPlaza", () => ({ map: rep(villagePathTexture(), 2, 2) }));
    const wood = lam("borutoGateWood", () => ({ map: rep(villageWoodTexture(), 1, 3) }));
    const stone = lam("borutoStone", () => ({ map: rep(cobbleHD(), 1, 1) }));
    // Ground and a broad village path/plaza. All geometry is local and procedural.
    const ground = new THREE.PlaneGeometry(180, 180); ground.rotateX(-Math.PI / 2);
    b.add(ground, grass, new THREE.Matrix4().makeTranslation(0, D0 - .025, -20));
    const path = new THREE.PlaneGeometry(5.2, 58); path.rotateX(-Math.PI / 2);
    b.add(path, pathMat, new THREE.Matrix4().makeTranslation(0, D0 + .006, -17));
    const plaza = new THREE.CircleGeometry(7.5, 64); plaza.rotateX(-Math.PI / 2);
    b.add(plaza, plazaMat, new THREE.Matrix4().makeTranslation(0, D0 + .008, 0));
    // A loose village skyline, with the central house set back to leave room for sky.
    const homes: [number, number, number, number, number, number][] = [
      [-12, -30, 0, 7, 6, 5.6], [0, -40, 0, 8, 6, 5.2], [12, -30, 0, 7, 6, 5.8],
      [-17, -8, Math.PI / 2, 7, 6, 5.5], [17, -8, -Math.PI / 2, 7, 6, 5.6],
      [-22, -44, 0, 8, 6, 6.2], [22, -44, 0, 8, 6, 6.0], [-25, -20, Math.PI / 2, 7, 6, 5.8],
      [25, -20, -Math.PI / 2, 7, 6, 5.8], [-8, -49, 0, 7, 6, 5.4], [8, -49, 0, 7, 6, 5.4],
    ];
    homes.forEach(([x, z, yaw, w, d, h], i) => japaneseHouse(b, x, z, yaw, w, d, h, i));
    // A red-brown village gate frames the plaza without crossing the actors' faces.
    for (const x of [-4.0, 4.0]) b.add(boxGeo(V(x - .18, D0, -16.8), V(x + .18, D0 + 4.8, -16.4), 1), wood);
    b.add(boxGeo(V(-5.0, D0 + 4.35, -16.9), V(5.0, D0 + 4.68, -16.3), 1), wood);
    b.add(boxGeo(V(-4.4, D0 + 3.82, -16.85), V(4.4, D0 + 4.02, -16.35), 1), wood);
    // Cartoon vegetation from the template's procedural MAT pass (no GLB dependency).
    const trees: [string, number, number, number][] = [
      ["tree_oak", -7.5, -5.5, 6.5], ["tree_fat", 7.8, -6.2, 7.2], ["tree_default", -16, -15, 8],
      ["tree_detailed", 16, -16, 7.5], ["tree-high-round", -22, -18, 9], ["tree", 22, -18, 8],
      ["tree_oak", -7, -27, 7], ["tree_fat", 7, -28, 8], ["tree_default", -28, -30, 9], ["tree", 28, -30, 9],
    ];
    trees.forEach(([name, x, z, h], i) => prop(b, {}, name, x, D0, z, h, i * .7));
    sakura(b, -10, -15, 6.8, 1); sakura(b, 11, -18, 7.2, 2); sakura(b, -20, -32, 7.5, 3);
    for (const [x, z] of [[-4.5, 3.5], [4.8, 3.8], [-5.5, -3.5], [5.5, -4.2]]) prop(b, {}, "plant_bushDetailed", x, D0, z, 1.1, x);
    for (let x = -5; x <= 5; x += 2.5) prop(b, {}, "hedge", x, D0, -11.5, 1.2);
    for (const [x, z, s] of [[-4, -8, .6], [4.5, -9, .45], [-8, 5, .7], [9, 5, .55]]) {
      const g = new THREE.DodecahedronGeometry(s, 0); g.scale(1.2, .65, 1);
      b.add(g, stone, new THREE.Matrix4().makeTranslation(x, D0 + s * .35, z));
    }
    b.build(this.root);
    // Distant rounded hills, still using the painted two-tone material system.
    const hillMat = lam("borutoHills", () => ({ color: "#78b257" }));
    const hillFar = lam("borutoHillsFar", () => ({ color: "#6c8f78" }));
    for (const [x, z, sx, sy, sz, mat] of [[-55, -90, 40, 17, 28, hillMat], [0, -115, 52, 23, 34, hillFar], [55, -90, 42, 18, 30, hillMat]] as const) {
      const g = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
      const m = new THREE.Mesh(g, mat); m.position.set(x, D0 - 1, z); m.scale.set(sx, sy, sz); m.receiveShadow = true; this.root.add(m);
    }
  }

  private buildClouds() {
    const maps = [0, 1, 2, 3].map((i) => cloudHD(i, CLOUD_DAY));
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(22 + (i % 3) * 7, 10 + (i % 2) * 4), new THREE.MeshBasicMaterial({ map: maps[i % 4], transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.position.set(-48 + i * 16, 20 + (i % 3) * 5, -78 - (i % 2) * 14); m.layers.set(NOINK); this.clouds.push(m); this.root.add(m);
    }
    const ft = fogTexture();
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(18 + i * 2, 7 + i), new THREE.MeshBasicMaterial({ map: ft, color: "#b8c9e8", transparent: true, opacity: .04, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(-12 + i * 4, 1.5 + (i % 3), -8 - i * 3); m.layers.set(NOINK); m.visible = false; this.fogCards.push(m); this.root.add(m);
    }
  }

  private buildEffects() {
    const orbMap = energyOrbTexture(), ringMap = energyRingTexture();
    this.orbCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: orbMap, color: new THREE.Color(.1, .9, 1.2), transparent: true, opacity: .68, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.orbCore.layers.set(NOINK); this.orb.add(this.orbCore);
    this.orbHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color(.1, .9, 1.2), transparent: true, opacity: .18, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.orbHalo.layers.set(NOINK); this.orb.add(this.orbHalo); this.orb.visible = false; this.root.add(this.orb);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.SpriteMaterial({ map: ringMap, color: new THREE.Color(.1, .9, 1.2), transparent: true, opacity: .28 - i * .05, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.Sprite(mat); m.layers.set(NOINK); this.ringMeshes.push(m); this.ringGroup.add(m);
    }
    this.ringGroup.visible = false; this.root.add(this.ringGroup);
  }

  private applyLight(name: LightName) {
    this.light = name;
    const L = name === "dark" ? DARK : LIGHTS[name];
    const K = name === "dark" ? DARK_LOOK : LOOK[name];
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    this.sun.position.set(name === "golden" ? -8 : 7, name === "dark" ? 8 : 13, name === "golden" ? -5 : 7);
    this.sun.target.position.set(0, 1, -3); this.sun.target.updateMatrixWorld();
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term;
    TONE.uBounce.value.set(...K.bounce); TONE.uSat.value = K.sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    this.skyMat.uniforms.topColor.value.copy(untone(K.sky.c[K.sky.c.length - 1]));
    this.skyMat.uniforms.bottomColor.value.copy(untone(K.sky.c[0]));
    const fog = name === "dark" ? DARK : LIGHTS[name];
    (this.scene.fog as THREE.Fog).color.copy(untone(fog.fog)); (this.scene.fog as THREE.Fog).near = fog.fogNear; (this.scene.fog as THREE.Fog).far = fog.fogFar;
    for (const c of this.clouds) { const m = c.material as THREE.MeshBasicMaterial; m.map = cloudHD(0, name === "golden" ? CLOUD_GOLD : name === "dark" ? DARK_LOOK.cloud : CLOUD_DAY); m.color.set(name === "dark" ? "#8b83b0" : "#ffffff"); }
  }

  private setEffectColor(color: "cyan" | "gold" | "red") {
    const c = color === "cyan" ? new THREE.Color(.1, .9, 1.2) : color === "gold" ? new THREE.Color(1.5, .8, .12) : new THREE.Color(1.6, .08, .14);
    (this.orbCore.material as THREE.SpriteMaterial).color.copy(c); (this.orbHalo.material as THREE.SpriteMaterial).color.copy(c);
    for (const m of this.ringMeshes) (m.material as THREE.SpriteMaterial).color.copy(c);
  }

  private updateEffects(f: number, spec: FxSpec) {
    this.fx = spec; this.time = f / FPS;
    if (spec.orb) {
      this.orb.visible = true; this.orb.position.set(...spec.orb.p); this.setEffectColor(spec.orb.color);
      const s = spec.orb.size ?? .35; this.orbCore.scale.setScalar(s * .9); this.orbHalo.scale.setScalar(s * 3.4);
      this.orbCore.material.rotation = this.time * .35; this.orbHalo.material.rotation = -this.time * .3;
    } else this.orb.visible = false;
    if (spec.rings) {
      this.ringGroup.visible = true; this.ringGroup.position.set(...spec.rings.p); this.setEffectColor(spec.rings.color);
      const s = spec.rings.size ?? 1;
      this.ringMeshes.forEach((m, i) => {
        m.scale.set(s * (1.35 + i * .22), s * (.95 + i * .16), 1);
        m.material.rotation = this.time * (.22 + i * .11) + i * .8;
        m.position.set((i - 1) * .08, (i - 1) * .06, i * .01);
      });
    } else this.ringGroup.visible = false;
    const fog = spec.fog ?? 0;
    this.fogCards.forEach((m, i) => { m.visible = fog > .01; if (m.visible) { m.lookAt(this.camera.position); (m.material as THREE.MeshBasicMaterial).opacity = .025 + fog * .12; m.position.x += Math.sin(this.time * .3 + i) * .002; } });
  }

  update(frame: number) {
    const cam = cameraAt(frame), c = this.camera;
    c.position.set(...cam.pos); c.up.set(0, 1, 0); c.lookAt(...cam.look); c.rotateZ(cam.roll); c.fov = cam.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.layers.enable(NOINK);
    this.sky.position.copy(c.position);
    const light = lightAt(frame);
    if (light !== this.light) this.applyLight(light);
    for (const a of this.actors.values()) a.hide();
    for (const spec of actorsAt(frame)) {
      const a = this.actors.get(spec.kind); if (!a) continue;
      a.update(spec, c, frame / FPS);
    }
    this.updateEffects(frame, fxAt(frame));
    for (const cloud of this.clouds) cloud.lookAt(c.position.x, cloud.position.y, c.position.z);
    noInkFallback(this.root);
    return { cam, fx: this.fx, light: this.light };
  }
}
