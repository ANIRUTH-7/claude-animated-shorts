// Boruto recreation timeline: 30 seconds, fifteen 60-frame beats at 30 fps.
// The drawing and world modules are adapted from templates/bridge; this file is
// the story/camera contract, not the rejected painted-plate renderer.
export const FPS = 30;
export const BEAT = 60;
export const TOTAL = 900;
export const D0 = 0;
export type V3 = [number, number, number];
export type LightName = "day" | "golden" | "dark";
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type ActorSpec = {
  kind: "boruto" | "kawaki" | "sarada" | "naruto" | "hinata" | "child" | "shinobi" | "shinobi2" | "shinobi3" | "shinju";
  x: number; y?: number; z: number; scale?: number; pose?: string; expr?: string;
  phase?: number; mirror?: boolean; roll?: number;
};
export type FxSpec = {
  orb?: { p: V3; color: "cyan" | "gold" | "red"; size?: number };
  rings?: { p: V3; color: "cyan" | "gold" | "red"; size?: number };
  fog?: number; glitch?: number; crack?: number; flash?: number; bloom?: number;
};
export type Shot = {
  id: number; a: number; b: number; light: LightName; title: string;
  camera: (f: number) => Cam;
  actors: (f: number) => ActorSpec[];
  fx?: (f: number) => FxSpec;
};

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * u * (u * (u * 6 - 15) + 10); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const vec = (a: V3, b: V3, u: number): V3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
/** A slow, continuous push within each beat. Cuts happen only at beat boundaries. */
const camera = (p0: V3, l0: V3, p1: V3, l1: V3, fov0 = 42, fov1 = fov0, roll0 = 0, roll1 = roll0) => (f: number): Cam => {
  const u = smooth(f / (BEAT - 1));
  return { pos: vec(p0, p1, u), look: vec(l0, l1, u), fov: mix(fov0, fov1, u), roll: mix(roll0, roll1, u) };
};
const A = (kind: ActorSpec["kind"], x: number, z: number, pose = "idle", expr = "neutral", scale = 1, extra: Partial<ActorSpec> = {}): ActorSpec =>
  ({ kind, x, z, y: D0, pose, expr, scale, ...extra });
const still = (items: ActorSpec[]) => () => items;
const pulse = (f: number, speed = 1) => 0.5 + 0.5 * Math.sin(f * 0.11 * speed);

const SHOTS: Shot[] = [
  {
    id: 1, a: 0, b: 60, light: "day", title: "Boruto time-skip reveal",
    camera: camera([3.4, 2.35, 5.8], [0, 1.25, -1], [2.7, 2.10, 4.7], [0, 1.25, -1], 42, 40, -0.025, 0.02),
    actors: still([A("boruto", 0, 0, "sword", "stern", 1.12)]),
    fx: (f) => ({ bloom: 0.28 + pulse(f) * 0.05 }),
  },
  {
    id: 2, a: 60, b: 120, light: "golden", title: "Time-skip eye close-up",
    camera: camera([0.42, 1.68, 2.25], [0, 1.60, 0], [0.20, 1.64, 2.0], [0, 1.60, 0], 34, 33, 0.02, -0.025),
    actors: still([A("boruto", 0, 0, "idle", "stern", 1.12)]),
    fx: () => ({ bloom: 0.35 }),
  },
  {
    id: 3, a: 120, b: 180, light: "day", title: "Older Boruto sword action",
    camera: camera([0, 2.4, 6.2], [0, 1.15, -.8], [0, 2.2, 5.4], [0, 1.15, -.8], 44, 42, -0.04, 0.035),
    actors: (f) => [A("boruto", 0, 0, f < 28 ? "attack" : "sword", "stern", 1.18), A("shinobi", -1.35, -1.8, "run", "nervous", 0.92, { phase: f / 18 })],
    fx: (f) => ({ glitch: f > 25 && f < 34 ? 0.22 : 0, bloom: 0.35 }),
  },
  {
    id: 4, a: 180, b: 240, light: "golden", title: "Scarred-eye traitor close-up",
    camera: camera([-0.35, 1.68, 2.25], [0, 1.60, 0], [-0.15, 1.64, 2.0], [0, 1.60, 0], 34, 33, -0.02, 0.025),
    actors: still([A("boruto", 0, 0, "idle", "stern", 1.15)]),
    fx: (f) => ({ crack: f > 18 ? 0.32 : 0.08, glitch: f > 30 ? 0.18 : 0, bloom: 0.42 }),
  },
  {
    id: 5, a: 240, b: 300, light: "dark", title: "Kawaki energy spell",
    camera: camera([3.0, 2.3, 5.0], [0, 1.25, -1], [2.3, 2.1, 4.0], [0, 1.25, -1], 42, 40, 0.035, -0.02),
    actors: still([A("kawaki", 0, -1, "cast", "stern", 1.12)]),
    fx: (f) => ({ orb: { p: [0.72, 1.65, -0.72], color: "cyan", size: 0.34 + pulse(f) * 0.08 }, rings: { p: [0.72, 1.65, -0.72], color: "cyan", size: 0.75 }, fog: 0.18, glitch: 0.12, bloom: 0.9 }),
  },
  {
    id: 6, a: 300, b: 360, light: "day", title: "Kawaki and the family accusation",
    camera: camera([0, 2.6, 7.8], [0, 1.3, -1], [0, 2.4, 7.0], [0, 1.3, -1], 44, 42, -0.02, 0.02),
    actors: still([
      A("kawaki", 0, -2.0, "idle", "stern", 1.05),
      A("naruto", -1.20, -.5, "idle", "nervous", 1.0),
      A("hinata", 1.20, -.5, "idle", "nervous", 1.0),
      A("child", 0, 1.0, "idle", "shock", 0.65),
    ]),
    fx: () => ({ fog: 0.08, bloom: 0.3 }),
  },
  {
    id: 7, a: 360, b: 420, light: "day", title: "Shinobi hunt",
    camera: camera([0, 2.5, 7.0], [0, 1.2, -1], [0, 2.3, 6.2], [0, 1.2, -1], 46, 44, -0.04, 0.04),
    actors: (f) => [
      A("boruto", 0, 0, "attack", "stern", 1.16),
      A("shinobi", -1.45, -1.8, "run", "nervous", 0.95, { phase: f / 17 }),
      A("shinobi2", 1.45, -2.8, "run", "nervous", 0.9, { phase: f / 19 }),
    ],
    fx: (f) => ({ glitch: f > 38 ? 0.22 : 0, bloom: 0.42 }),
  },
  {
    id: 8, a: 420, b: 480, light: "golden", title: "Sarada Sharingan",
    camera: camera([0.35, 1.68, 2.25], [0, 1.60, 0], [0.15, 1.64, 2.0], [0, 1.60, 0], 34, 33, 0.02, -0.02),
    actors: still([A("sarada", 0, 0, "idle", "stern", 1.12)]),
    fx: (f) => ({ orb: { p: [0, 1.43, 0.35], color: "red", size: 0.10 + pulse(f) * 0.025 }, rings: { p: [0, 1.43, 0.30], color: "red", size: 0.42 }, bloom: 0.75 }),
  },
  {
    id: 9, a: 480, b: 540, light: "dark", title: "The Shinju reveal",
    camera: camera([0, 2.6, 6.0], [0, 1.8, -3], [0, 2.4, 5.0], [0, 1.8, -3], 43, 41, -0.02, 0.025),
    actors: still([A("shinju", 0, -3, "idle", "stern", 1.55)]),
    fx: (f) => ({ fog: 0.38, glitch: 0.55 + pulse(f) * 0.25, crack: 0.12, bloom: 0.7 }),
  },
  {
    id: 10, a: 540, b: 600, light: "dark", title: "Shinju approaches",
    camera: camera([0, 2.4, 4.2], [0, 1.7, -2.5], [0, 2.2, 3.4], [0, 1.7, -2.5], 40, 38, 0.025, -0.025),
    actors: still([A("shinju", 0, -2.5, "idle", "stern", 1.65)]),
    fx: (f) => ({ fog: 0.52, glitch: 0.85, crack: 0.28 + pulse(f) * 0.12, bloom: 0.9 }),
  },
  {
    id: 11, a: 600, b: 660, light: "golden", title: "Boruto is ready",
    camera: camera([-2.7, 2.3, 4.8], [0, 1.25, 0], [-1.9, 2.1, 3.9], [0, 1.25, 0], 41, 39, -0.035, 0.025),
    actors: still([A("boruto", 0, 0, "cast", "stern", 1.18)]),
    fx: (f) => ({ orb: { p: [0.72, 1.62, 0.25], color: "cyan", size: 0.40 + pulse(f, 1.4) * 0.12 }, rings: { p: [0.72, 1.62, 0.20], color: "cyan", size: 0.95 }, fog: 0.12, glitch: 0.10, bloom: 1.05 }),
  },
  {
    id: 12, a: 660, b: 720, light: "dark", title: "The biggest lie cracks open",
    camera: camera([0.35, 1.68, 2.25], [0, 1.60, 0], [0.15, 1.64, 2.0], [0, 1.60, 0], 34, 33, -0.02, 0.03),
    actors: still([A("boruto", 0, 0, "idle", "stern", 1.15)]),
    fx: (f) => ({ crack: 0.55 + pulse(f) * 0.25, glitch: 0.32, fog: 0.22, bloom: 0.65 }),
  },
  {
    id: 13, a: 720, b: 780, light: "golden", title: "Sealing scene — Naruto is alive",
    camera: camera([0, 2.25, 4.6], [0, 1.3, -1.5], [0, 2.1, 4.0], [0, 1.3, -1.5], 42, 40, 0.02, -0.02),
    actors: still([A("naruto", 0, -2, "cast", "grin", 1.14)]),
    fx: (f) => ({ rings: { p: [0, 0.15, -2], color: "gold", size: 1.25 }, orb: { p: [0, 1.55, -1.7], color: "gold", size: 0.25 + pulse(f) * 0.06 }, flash: f < 5 ? 0.65 - f * 0.1 : 0, bloom: 1.1 }),
  },
  {
    id: 14, a: 780, b: 840, light: "golden", title: "Naruto still alive",
    camera: camera([0.35, 1.68, 2.25], [0, 1.60, 0], [0.15, 1.64, 2.0], [0, 1.60, 0], 34, 33, -0.02, 0.02),
    actors: still([A("naruto", 0, 0, "idle", "grin", 1.14)]),
    fx: (f) => ({ orb: { p: [0, 1.43, 0.32], color: "gold", size: 0.12 + pulse(f) * 0.025 }, rings: { p: [0, 1.43, 0.28], color: "gold", size: 0.45 }, flash: f < 3 ? 0.25 : 0, bloom: 0.85 }),
  },
  {
    id: 15, a: 840, b: 900, light: "golden", title: "Who will Naruto believe?",
    camera: camera([0, 2.5, 7.2], [0, 1.25, -.5], [0, 2.7, 7.8], [0, 1.25, -.5], 48, 50, -0.02, 0.02),
    actors: still([
      A("boruto", -1.15, 0, "sword", "stern", .9),
      A("kawaki", -.38, -.8, "cast", "stern", .9),
      A("sarada", .38, -1.2, "idle", "stern", .8),
      A("naruto", 1.15, 0, "cast", "grin", .9),
    ]),
    fx: (f) => ({ rings: { p: [0, 0.15, -1], color: "cyan", size: 1.4 + pulse(f) * 0.12 }, orb: { p: [0, 1.55, -0.7], color: "cyan", size: 0.25 + pulse(f) * 0.06 }, fog: 0.12, glitch: f < 12 ? 0.18 : 0, bloom: 1.0 }),
  },
];

export const shotAt = (frame: number): Shot => SHOTS[Math.max(0, Math.min(SHOTS.length - 1, Math.floor(frame / BEAT)))];
export const cameraAt = (frame: number): Cam => shotAt(frame).camera(frame - shotAt(frame).a);
export const actorsAt = (frame: number): ActorSpec[] => shotAt(frame).actors(frame - shotAt(frame).a);
export const fxAt = (frame: number): FxSpec => shotAt(frame).fx?.(frame - shotAt(frame).a) ?? {};
export const lightAt = (frame: number): LightName => shotAt(frame).light;
export const shotList = SHOTS;
