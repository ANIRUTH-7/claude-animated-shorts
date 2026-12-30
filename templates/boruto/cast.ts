// Original procedural 2D character cards for the Boruto short.
// Everything is drawn on a 600 x 1000 canvas: no anime plates, no image inputs.
import * as THREE from "three";
import { cardShade, CARD_K } from "./cardshade";
import { NOINK } from "./ink";
import { ActorSpec, D0 } from "./story";

const INK = "#241726";
const SU = 0.00216;
const BODY = new THREE.PlaneGeometry(600 * SU, 1000 * SU);
BODY.translate(0, (975 - 500) * SU, 0);
const CARD = new THREE.PlaneGeometry(1, 1);

type Pt = [number, number];
type Look = {
  hair: string; hairDark: string; skin: string; jacket: string; pants: string; boots: string;
  accent: string; eye: string; long?: boolean; spiky?: boolean; mask?: boolean; kid?: boolean;
};
const LOOK: Record<string, Look> = {
  boruto: { hair: "#f2c45c", hairDark: "#c98b3e", skin: "#ffe2c2", jacket: "#263f60", pants: "#26364f", boots: "#171927", accent: "#e66b3f", eye: "#28364b", spiky: true },
  naruto: { hair: "#f4c55e", hairDark: "#cf8b3d", skin: "#ffe2c2", jacket: "#ed8a3e", pants: "#344d70", boots: "#1b1b29", accent: "#f4c55e", eye: "#28364b", spiky: true },
  kawaki: { hair: "#dedde8", hairDark: "#aeb4c9", skin: "#f4d3bd", jacket: "#4b4263", pants: "#302d46", boots: "#171826", accent: "#67d9e8", eye: "#67d9e8", long: true },
  sarada: { hair: "#6b9fc4", hairDark: "#41678e", skin: "#ffe2c2", jacket: "#416b91", pants: "#2d4265", boots: "#1b1b29", accent: "#e34b62", eye: "#e34b62", long: true },
  hinata: { hair: "#6b9fc4", hairDark: "#41678e", skin: "#ffe2c2", jacket: "#7c6aa5", pants: "#454165", boots: "#1b1b29", accent: "#d4b76a", eye: "#e34b62", long: true },
  child: { hair: "#343044", hairDark: "#211e31", skin: "#f4d3bd", jacket: "#596273", pants: "#3c4355", boots: "#191a27", accent: "#8c819e", eye: "#28364b", kid: true },
  shinobi: { hair: "#302c3e", hairDark: "#1d1b29", skin: "#e9c3aa", jacket: "#454b59", pants: "#303542", boots: "#151622", accent: "#77808e", eye: "#28364b", mask: true },
  shinobi2: { hair: "#302c3e", hairDark: "#1d1b29", skin: "#e9c3aa", jacket: "#454b59", pants: "#303542", boots: "#151622", accent: "#77808e", eye: "#28364b", mask: true },
  shinobi3: { hair: "#302c3e", hairDark: "#1d1b29", skin: "#e9c3aa", jacket: "#454b59", pants: "#303542", boots: "#151622", accent: "#77808e", eye: "#28364b", mask: true },
  shinju: { hair: "#211b31", hairDark: "#15121f", skin: "#211b31", jacket: "#211b31", pants: "#15121f", boots: "#15121f", accent: "#ff334f", eye: "#ff334f" },
};

const path = (g: CanvasRenderingContext2D, pts: Pt[], close = true) => {
  g.beginPath();
  pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  if (close) g.closePath();
};
const shape = (g: CanvasRenderingContext2D, pts: Pt[], fill: string, width = 7, stroke = INK) => {
  path(g, pts); g.fillStyle = fill; g.fill();
  if (width) { g.strokeStyle = stroke; g.lineWidth = width; g.lineJoin = "round"; g.stroke(); }
};
const ellipse = (g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, width = 0, stroke = INK, rot = 0) => {
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
  if (width) { g.strokeStyle = stroke; g.lineWidth = width; g.stroke(); }
};
const line = (g: CanvasRenderingContext2D, pts: Pt[], color: string, width: number, ink = 0) => {
  g.lineCap = "round"; g.lineJoin = "round";
  if (ink) { path(g, pts, false); g.strokeStyle = INK; g.lineWidth = width + ink * 2; g.stroke(); }
  path(g, pts, false); g.strokeStyle = color; g.lineWidth = width; g.stroke();
};
const limb = (g: CanvasRenderingContext2D, pts: Pt[], color: string, width = 18) => line(g, pts, color, width, 5);
const curveLine = (g: CanvasRenderingContext2D, pts: Pt[], color: string, width: number, ink = 0) => {
  g.lineCap = "round"; g.lineJoin = "round";
  const trace = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], n = pts[i + 1]; g.quadraticCurveTo(p[0], p[1], (p[0] + n[0]) / 2, (p[1] + n[1]) / 2); } const q = pts[pts.length - 1]; g.lineTo(q[0], q[1]); };
  if (ink) { trace(); g.strokeStyle = INK; g.lineWidth = width + ink * 2; g.stroke(); }
  trace(); g.strokeStyle = color; g.lineWidth = width; g.stroke();
};
const fillGradient = (g: CanvasRenderingContext2D, pts: Pt[], a: string, b: string) => {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const gr = g.createLinearGradient(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
  gr.addColorStop(0, a); gr.addColorStop(1, b); path(g, pts); g.fillStyle = gr; g.fill();
};

function headPath(g: CanvasRenderingContext2D, cx = 300, cy = 265, rx = 118, ry = 112) {
  g.beginPath(); g.moveTo(cx, cy - ry);
  g.bezierCurveTo(cx + rx * .72, cy - ry, cx + rx, cy - ry * .38, cx + rx, cy + ry * .08);
  g.bezierCurveTo(cx + rx, cy + ry * .62, cx + rx * .58, cy + ry, cx, cy + ry);
  g.bezierCurveTo(cx - rx * .58, cy + ry, cx - rx, cy + ry * .62, cx - rx, cy + ry * .08);
  g.bezierCurveTo(cx - rx, cy - ry * .38, cx - rx * .72, cy - ry, cx, cy - ry);
  g.closePath();
}
function head(g: CanvasRenderingContext2D, look: Look) {
  ellipse(g, 184, 275, 20, 32, look.skin, 6);
  ellipse(g, 416, 275, 20, 32, look.skin, 6);
  headPath(g); const gr = g.createLinearGradient(190, 160, 410, 380);
  gr.addColorStop(0, look.skin); gr.addColorStop(.68, look.skin); gr.addColorStop(1, "#e7b6a5");
  g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke();
}
function hairBack(g: CanvasRenderingContext2D, kind: string, l: Look, t: number) {
  if (l.long) {
    const sway = Math.sin(t * 2.1) * 7;
    shape(g, [[190, 205], [155, 330], [165 + sway, 540], [215, 610], [250, 475], [235, 260]], l.hairDark, 8);
    shape(g, [[410, 205], [445, 330], [435 - sway, 540], [385, 610], [350, 475], [365, 260]], l.hair, 8);
    return;
  }
  if (!l.spiky) return;
  // Asymmetric, swept spikes rather than a symmetrical crown.
  shape(g, [[176, 275], [165, 205], [205, 218], [200, 157], [246, 182], [265, 116], [302, 163], [348, 122], [360, 174], [415, 145], [397, 202], [435, 198], [415, 275], [370, 235], [300, 220], [230, 238]], l.hairDark, 8);
}
function hairFront(g: CanvasRenderingContext2D, kind: string, l: Look, t: number) {
  if (l.spiky) {
    shape(g, [[183, 254], [179, 207], [213, 220], [208, 169], [251, 190], [272, 137], [303, 177], [348, 145], [360, 188], [407, 169], [395, 216], [425, 213], [407, 258], [374, 230], [348, 263], [315, 225], [282, 264], [248, 228], [215, 262]], l.hair, 7);
    line(g, [[238, 188], [263, 164], [282, 169]], l.hairDark, 5);
    line(g, [[340, 177], [365, 190], [382, 211]], l.hairDark, 5);
  } else if (l.long) {
    shape(g, [[183, 258], [184, 198], [235, 151], [300, 139], [365, 153], [414, 202], [417, 258], [382, 229], [350, 267], [315, 224], [280, 266], [244, 228], [214, 263]], l.hair, 7);
    shape(g, [[190, 225], [163, 350], [184, 485], [222, 425], [215, 275]], l.hair, 6);
    shape(g, [[410, 225], [437, 350], [416, 485], [378, 425], [385, 275]], l.hairDark, 6);
  } else {
    shape(g, [[184, 252], [190, 193], [238, 151], [300, 139], [362, 151], [410, 193], [416, 252], [380, 228], [350, 258], [315, 224], [280, 260], [245, 228], [214, 258]], l.hair, 7);
  }
}

function headband(g: CanvasRenderingContext2D, kind: string) {
  if (kind === "shinju" || kind.startsWith("shinobi") || kind === "child") return;
  shape(g, [[187, 239], [413, 239], [413, 274], [187, 274]], "#292735", 5);
  shape(g, [[272, 234], [328, 234], [328, 278], [272, 278]], "#b8c3ca", 4);
  ellipse(g, 300, 255, 7, 7, "#35404c");
  line(g, [[300, 247], [300, 263]], "#e5edef", 2);
  line(g, [[300, 263], [300, 248], [307, 242]], "#35404c", 2);
  line(g, [[300, 253], [292, 247], [288, 251], [295, 258], [300, 253]], "#35404c", 2);
}

function eye(g: CanvasRenderingContext2D, x: number, y: number, side: number, expr: string, color: string, sharingan = false) {
  const happy = expr === "grin" || expr === "laugh" || expr === "relief";
  const shock = expr === "shock";
  if (happy) {
    g.beginPath(); g.arc(x, y + 5, 20, Math.PI * 1.12, Math.PI * 1.88); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); return;
  }
  const rx = shock ? 25 : 21, ry = shock ? 23 : 14;
  ellipse(g, x, y, rx, ry, "#fffdf4", 4);
  ellipse(g, x + side * 2, y + 1, shock ? 9 : 8, shock ? 12 : 11, color, 0);
  ellipse(g, x + side * 2, y + 2, 4, shock ? 7 : 6, INK);
  ellipse(g, x - 5, y - 5, 3, 4, "#ffffff");
  if (sharingan) { ellipse(g, x, y, 13, 13, "transparent", 3, color); ellipse(g, x, y, 5, 5, color); }
  line(g, [[x - 22, y - 15], [x + 20, y - 18]], INK, 5);
}
function face(g: CanvasRenderingContext2D, kind: string, l: Look, expr: string) {
  const stern = expr === "stern";
  for (const side of [-1, 1]) {
    const x = 300 + side * 46;
    eye(g, x, 313, side, expr, l.eye, kind === "sarada");
    line(g, [[x - side * 19, 278 + (stern ? 5 : 0)], [x + side * 18, 273 - (stern ? 3 : 0)]], INK, 6);
  }
  line(g, [[300, 337], [291, 350], [301, 352]], "#b77f72", 3);
  if (expr === "shock") ellipse(g, 300, 374, 12, 16, "#5a1e28", 3);
  else if (expr === "grin" || expr === "laugh") {
    g.beginPath(); g.moveTo(267, 365); g.quadraticCurveTo(300, 405, 333, 365); g.closePath(); g.fillStyle = "#5a1e28"; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
    line(g, [[273, 369], [327, 369]], "#fff8e8", 7);
  } else if (expr === "nervous") line(g, [[275, 374], [288, 369], [301, 375], [314, 369], [327, 374]], INK, 4);
  else if (stern) { g.beginPath(); g.arc(300, 381, 22, Math.PI * 1.15, Math.PI * 1.85); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); }
  else line(g, [[280, 372], [320, 370]], INK, 4);
  if (kind === "boruto") {
    line(g, [[365, 329], [351, 385]], "#d94b52", 6);
    line(g, [[372, 337], [360, 378]], "#f58a85", 2.5);
  }
  if (kind === "naruto") for (const side of [-1, 1]) for (let i = 0; i < 3; i++)
    line(g, [[300 + side * 30, 349 + i * 11], [300 + side * 76, 340 + i * 14]], INK, 2.5);
  if (kind === "sarada" || kind === "hinata" || kind === "kawaki") {
    const col = kind === "kawaki" ? "#67d9e8" : "#e34b62";
    for (const x of [254, 346]) { ellipse(g, x, 313, 27, 20, "transparent", 3, col); ellipse(g, x, 313, 7, 7, col); }
  }
  if (l.mask) shape(g, [[194, 350], [406, 350], [376, 438], [224, 438]], "#303542", 7);
}

function scarf(g: CanvasRenderingContext2D, l: Look, kind: string, t: number) {
  if (kind !== "boruto" && kind !== "naruto") return;
  const sway = Math.sin(t * 3.2) * 13;
  shape(g, [[220, 397], [174, 414], [117 + sway, 474], [70 + sway, 520], [178, 482], [246, 438]], l.accent, 7);
  shape(g, [[230, 397], [277, 405], [300, 438], [264, 459], [218, 430]], l.accent, 6);
}
function torso(g: CanvasRenderingContext2D, l: Look, kind: string) {
  const pts: Pt[] = [[226, 397], [374, 397], [405, 590], [374, 665], [226, 665], [195, 590]];
  fillGradient(g, pts, l.jacket, "#18263b"); path(g, pts); g.strokeStyle = INK; g.lineWidth = 8; g.stroke();
  // collar and central seam
  shape(g, [[226, 397], [300, 445], [374, 397], [350, 386], [300, 415], [250, 386]], l.jacket, 5);
  line(g, [[300, 445], [300, 635]], "#17243a", 3);
  for (let i = 0; i < 4; i++) ellipse(g, 300, 475 + i * 43, 5, 5, l.accent === "#e66b3f" ? "#b8c0c8" : l.accent, 2);
  if (kind === "sarada" || kind === "hinata") {
    shape(g, [[213, 585], [387, 585], [405, 690], [195, 690]], l.jacket, 6);
    line(g, [[220, 610], [380, 610]], l.accent, 5);
  } else {
    shape(g, [[213, 616], [387, 616], [387, 650], [213, 650]], "#202536", 4);
    shape(g, [[282, 613], [318, 613], [318, 652], [282, 652]], "#b8c0c8", 3);
  }
}

function legs(g: CanvasRenderingContext2D, l: Look, pose: string, phase: number, t: number) {
  const run = pose === "run", attack = pose === "attack";
  const s = Math.sin(phase * Math.PI * 2);
  const hipL: Pt = [262, 642], hipR: Pt = [338, 642];
  let footL: Pt = [250, 958], footR: Pt = [350, 958];
  if (run) { footL = [220 + s * 65, 950 - Math.max(0, s) * 65]; footR = [380 - s * 65, 950 - Math.max(0, -s) * 65]; }
  if (attack) { footL = [178, 950]; footR = [410, 932]; }
  const knee = (hip: Pt, foot: Pt, side: number): Pt => [(hip[0] + foot[0]) / 2 + side * (run ? 28 * s : 8), (hip[1] + foot[1]) / 2];
  for (const [hip, foot, side] of [[hipL, footL, -1], [hipR, footR, 1]] as [Pt, Pt, number][]) {
    const k = knee(hip, foot, side);
    limb(g, [hip, k, foot], l.pants, 19);
    line(g, [[foot[0] - 7, foot[1] - 18], [foot[0] + side * 19, foot[1]]], l.boots, 22, 5);
  }
}

function arms(g: CanvasRenderingContext2D, l: Look, pose: string, phase: number, front: boolean) {
  const s = Math.sin(phase * Math.PI * 2);
  let back: Pt[] = [[222, 425], [184, 520], [190, 625]];
  let fore: Pt[] = [[378, 425], [416, 520], [410, 625]];
  if (pose === "cast") { back = [[222, 425], [170, 510], [155, 590]]; fore = [[378, 425], [448, 352], [475, 260]]; }
  if (pose === "attack") { back = [[222, 425], [160, 490], [130, 570]]; fore = [[378, 425], [458, 365], [505, 290]]; }
  if (pose === "sword") { back = [[222, 425], [180, 520], [185, 620]]; fore = [[378, 425], [430, 530], [455, 595]]; }
  if (pose === "run") { back = [[222, 425], [170 - s * 35, 510], [155 + s * 55, 585]]; fore = [[378, 425], [425 + s * 35, 510], [445 - s * 55, 585]]; }
  const pts = front ? fore : back;
  curveLine(g, pts, l.jacket, 18, 5);
  ellipse(g, pts[2][0], pts[2][1], 12, 12, l.skin, 4);
}

function sword(g: CanvasRenderingContext2D, pose: string, kind: string) {
  if (kind !== "boruto" && !kind.startsWith("shinobi")) return;
  if (pose !== "sword" && pose !== "attack") {
    line(g, [[205, 625], [145, 350]], "#c9d5df", 10, 5);
    line(g, [[205, 625], [190, 555]], "#6b432e", 18, 4);
    return;
  }
  const hand: Pt = pose === "attack" ? [505, 290] : [455, 595];
  const tip: Pt = pose === "attack" ? [565, 105] : [535, 285];
  line(g, [hand, tip], "#d7e1e5", 13, 5);
  line(g, [[hand[0] + 3, hand[1] - 5], [tip[0] - 2, tip[1] + 8]], "#ffffff", 3);
  line(g, [[hand[0] - 20, hand[1] + 58], hand], "#6b432e", 18, 4);
  line(g, [[hand[0] - 25, hand[1] + 3], [hand[0] + 25, hand[1] - 3]], "#d5b76a", 9, 3);
}

function creature(g: CanvasRenderingContext2D, t: number) {
  const q = Math.sin(t * 3) * 10;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const base: Pt = [300 + Math.cos(a) * 85, 450 + Math.sin(a) * 125];
    const joint: Pt = [300 + Math.cos(a) * 175, 450 + Math.sin(a) * 190 + q * .4];
    const tip: Pt = [300 + Math.cos(a) * 265, 450 + Math.sin(a) * 275 + q];
    curveLine(g, [base, joint, tip], "#211b31", 19, 5);
    line(g, [tip, [tip[0] + Math.cos(a + .35) * 28, tip[1] + Math.sin(a + .35) * 28]], "#211b31", 8, 3);
  }
  const body: Pt[] = [[300, 180], [390, 170], [455, 250], [470, 390], [440, 520], [380, 650], [300, 710], [220, 650], [160, 520], [140, 380], [165, 250], [225, 180]];
  fillGradient(g, body, "#51405f", "#211b31"); path(g, body); g.strokeStyle = INK; g.lineWidth = 10; g.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2, x = 300 + Math.cos(a) * 175, y = 440 + Math.sin(a) * 205;
    shape(g, [[x - 20, y + 15], [x + Math.cos(a) * 75, y + Math.sin(a) * 75], [x + 22, y - 12]], "#211b31", 6);
  }
  for (const [x, y, r] of [[235, 370, 30], [365, 370, 30], [300, 500, 24]]) {
    ellipse(g, x, y, r, r * .65, "#ff334f", 5); ellipse(g, x, y, r * .35, r * .55, "#fff0d0");
  }
  line(g, [[245, 580], [300, 550], [355, 580]], "#ff334f", 8);
}

export function drawActor(canvas: HTMLCanvasElement, spec: ActorSpec, time: number) {
  const g = canvas.getContext("2d")!;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(canvas.width / 600, 0, 0, canvas.height / 1000, 0, 0);
  const kind = spec.kind, l = LOOK[kind] ?? LOOK.boruto;
  const pose = spec.pose ?? "idle", expr = spec.expr ?? "neutral", phase = spec.phase ?? ((time * 1.4) % 1);
  if (kind === "shinju") { g.save(); g.translate(-30, -160); g.scale(1.1, 1.55); creature(g, time); g.restore(); return; }
  const bob = pose === "idle" ? Math.sin(time * 2.4) * 3 : 0;
  g.save(); g.translate(0, bob);
  hairBack(g, kind, l, time);
  scarf(g, l, kind, time);
  sword(g, pose, kind);
  legs(g, l, pose, phase, time);
  arms(g, l, pose, phase, false);
  torso(g, l, kind);
  arms(g, l, pose, phase, true);
  head(g, l);
  hairFront(g, kind, l, time);
  headband(g, kind);
  face(g, kind, l, expr);
  g.restore();
}

function shadowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(20,16,30,.48)"); gr.addColorStop(.45, "rgba(20,16,30,.28)"); gr.addColorStop(1, "rgba(20,16,30,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Actor {
  group = new THREE.Group();
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  card: THREE.Mesh;
  shadow: THREE.Mesh;
  private key = "";
  constructor(kind: ActorSpec["kind"]) {
    this.canvas = document.createElement("canvas"); this.canvas.width = 900; this.canvas.height = 1500;
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 8;
    const mat = cardShade(new THREE.MeshLambertMaterial({ map: this.texture, alphaTest: .45, side: THREE.DoubleSide }));
    this.card = new THREE.Mesh(BODY, mat); this.card.layers.set(NOINK); this.card.renderOrder = 2;
    this.card.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.group.add(this.card);
    this.shadow = new THREE.Mesh(CARD, new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.position.y = .018; this.shadow.layers.set(NOINK); this.shadow.renderOrder = 0;
    this.group.add(this.shadow);
    this.group.userData.kind = kind;
  }
  update(spec: ActorSpec, camera: THREE.PerspectiveCamera, time: number) {
    this.group.visible = true;
    this.group.position.set(spec.x, spec.y ?? D0, spec.z);
    this.group.scale.setScalar(spec.scale ?? 1);
    this.group.rotation.y = Math.atan2(camera.position.x - spec.x, camera.position.z - spec.z);
    this.card.rotation.set(0, 0, spec.roll ?? 0);
    this.shadow.scale.set(.65 * (spec.scale ?? 1), .42 * (spec.scale ?? 1), 1);
    const phase = Math.round((spec.phase ?? ((time * 1.4) % 1)) * 24) / 24;
    const key = JSON.stringify([spec.kind, spec.pose, spec.expr, phase, spec.scale, spec.roll, Math.floor(time * 30) % 47]);
    if (key !== this.key) {
      drawActor(this.canvas, { ...spec, phase }, time);
      this.texture.needsUpdate = true; this.key = key;
    }
  }
  hide() { this.group.visible = false; }
}

export const makeActors = () => {
  const kinds: ActorSpec["kind"][] = ["boruto", "kawaki", "sarada", "naruto", "hinata", "child", "shinobi", "shinobi2", "shinobi3", "shinju"];
  const actors = new Map<ActorSpec["kind"], Actor>();
  for (const k of kinds) actors.set(k, new Actor(k));
  return actors;
};
