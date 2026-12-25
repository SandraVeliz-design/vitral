import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Pose en grados: 0 = extremidad colgando, + = hacia delante. */
export interface Pose { lean: number; head: number; sF: number; eF: number; sB: number; eB: number; lF: number; kF: number; lB: number; kB: number; twist: number; spin: number }
const IDLE: Pose = { lean: 7, head: 0, sF: 28, eF: 75, sB: -8, eB: 70, lF: 20, kF: -24, lB: -16, kB: -14, twist: 0, spin: 0 };
export const P = (o: Partial<Pose> = {}): Pose => ({ ...IDLE, ...o });
export const POSES = {
  idle: IDLE,
  jump: P({ lean: 5, sF: 60, eF: 50, sB: -50, eB: 40, lF: 65, kF: -85, lB: -10, kB: -35 }),
  fall: P({ lean: 12, sF: 110, eF: 30, sB: 95, eB: 20, lF: 35, kF: -45, lB: -20, kB: -30 }),
  guard: P({ lean: 12, sF: 80, eF: 95, sB: 65, eB: 105, lF: 32, kF: -45, lB: -28, kB: -25 }),
  crouch: P({ lean: 26, sF: 45, eF: 70, lF: 78, kF: -110, lB: -5, kB: -85 }),
  dodge: P({ lean: 42, sF: -40, eF: 30, sB: -60, eB: 20, lF: 60, kF: -60, lB: -45, kB: -20 }),
  zip: P({ lean: 55, sF: 150, eF: 5, sB: -40, eB: 30, lF: 25, kF: -60, lB: -40, kB: -30 }),
  dive: P({ lean: 40, sF: 35, eF: 0, sB: -120, eB: 40, lF: 60, kF: -100, lB: -25, kB: -10 }),
  hurt: P({ lean: -26, head: -25, sF: 50, eF: 25, sB: 40, eB: 20, lF: 30, kF: -20, lB: -5, kB: -40 }),
  tumble: P({ lean: -20, head: -30, sF: 120, eF: 20, sB: 140, eB: 30, lF: 40, kF: -40, lB: 10, kB: -60 }),
  down: P({ lean: 0, sF: 60, eF: 10, sB: 100, eB: 10, lF: 10, kF: -15, lB: -6, kB: -10, spin: 86 }),
  dazed: P({ lean: 24, head: 30, sF: 12, eF: 10, sB: 4, eB: 8, lF: 16, kF: -34, lB: -8, kB: -30 }),
  fire: P({ lean: 4, sF: 95, eF: 12, sB: -20, eB: 80 }),
  finish: P({ lean: 14, sF: 92, eF: 6, sB: -30, eB: 90, lF: 34, kF: -34, lB: -34, kB: -10 }),
  raise: P({ lean: -8, head: -14, sF: 170, eF: 10, sB: -25, eB: 40, lF: 10, kF: -5, lB: -14, kB: -6 }),
};
type Key = [number, Pose];
const wind = (o: Partial<Pose>) => P(o);
/** Animaciones de golpe: pares [fracción de la duración, pose]. */
export const ANIM: Record<string, Key[]> = {
  l1: [[0, wind({ sF: -50, eF: 100, twist: -35 })], [0.3, P({ lean: 16, sF: 95, eF: 5, sB: -40, eB: 95, lF: 38, kF: -35, lB: -34, twist: 35 })], [1, IDLE]],
  l2: [[0, P({ sF: 80, eF: 60, twist: 35 })], [0.32, P({ lean: 18, sF: -30, eF: 60, sB: 98, eB: 4, lF: 40, kF: -38, lB: -36, twist: -40 })], [1, IDLE]],
  h1: [[0, IDLE], [0.32, P({ lean: -14, sF: 190, eF: 40, sB: 150, eB: 60, lF: 10, lB: -20, twist: -20 })], [0.45, P({ lean: 38, sF: 48, eF: 5, sB: 30, eB: 30, lF: 52, kF: -52, lB: -40, twist: 25 })], [1, IDLE]],
  h3: [[0, P({ lean: 10, sF: -70, eF: 60, twist: -60 })], [0.28, P({ lean: 0, sF: -60, eF: 50, twist: -80 })], [0.42, P({ lean: 26, sF: 100, eF: 0, sB: -70, eB: 20, lF: 50, kF: -46, lB: -46, twist: 60 })], [1, IDLE]],
  launch: [[0, P({ lean: 32, sF: -20, eF: 80, lF: 70, kF: -100, lB: 0, kB: -80 })], [0.2, P({ lean: -10, head: -20, sF: 172, eF: 6, sB: -20, eB: 60, lF: 60, kF: -90, lB: -12, kB: -12, twist: 90 })], [0.75, P({ lean: -8, head: -20, sF: 176, eF: 0, sB: -30, eB: 30, lF: 40, kF: -70, lB: -14, kB: -10, twist: 360 })], [1, P({ ...POSES.fall, twist: 360 })]],
  a1: [[0, P({ ...POSES.jump, sF: -40, eF: 80, twist: -30 })], [0.35, P({ ...POSES.jump, lean: 20, sF: 98, eF: 0, twist: 40 })], [1, POSES.fall]],
  a2: [[0, P({ ...POSES.fall, lF: 20 })], [0.35, P({ lean: -18, sF: -20, sB: -50, lF: 98, kF: -4, lB: -10, kB: -70, twist: -20 })], [1, POSES.fall]],
  a3: [[0, P({ ...POSES.jump, spin: 0 })], [0.35, P({ lean: 20, sF: 150, eF: 0, lF: 80, kF: -90, lB: 30, kB: -90, spin: 180 })], [0.8, P({ ...POSES.fall, spin: 360 })], [1, P({ ...POSES.fall, spin: 360 })]],
  ah: [[0, P({ ...POSES.jump, sF: -80, eF: 40, twist: -70 })], [0.35, P({ ...POSES.jump, lean: 24, sF: 88, eF: 0, sB: -80, lF: 40, lB: -40, twist: 50 })], [1, POSES.fall]],
  trail: [[0, P({ lean: 10, sF: -60, eF: 30 })], [0.4, P({ lean: 40, sF: 40, eF: 0, sB: -60, lF: 66, kF: -72, lB: -44, twist: 25 })], [1, IDLE]],
  claw: [[0, P({ lean: 20, sF: 60, eF: 80 })], [0.2, P({ lean: 26, sF: 92, eF: 0, sB: 86, eB: 0, lF: 46, kF: -44, lB: -40 })], [0.5, P({ lean: -26, sF: 210, eF: 10, sB: 200, eB: 10, lF: 10, lB: -26, twist: 40 })], [1, IDLE]],
  vein: [[0, P({ lean: 20 })], [0.4, P({ lean: 46, sF: 20, eF: 0, sB: -50, eB: 40, lF: 80, kF: -112, lB: -10, kB: -84 })], [1, POSES.crouch]],
};
ANIM.launchX = ANIM.launch;

const ease = (k: number) => k * k * (3 - 2 * k);
export function mix(a: Pose, b: Pose, k: number): Pose {
  const o = {} as Pose;
  for (const n in a) { const q = n as keyof Pose; o[q] = a[q] + (b[q] - a[q]) * k; }
  return o;
}
export function sample(keys: Key[], k: number): Pose {
  for (let i = 1; i < keys.length; i++) if (k <= keys[i][0]) { const [t0, a] = keys[i - 1], [t1, b] = keys[i]; return mix(a, b, ease((k - t0) / (t1 - t0))); }
  return keys[keys.length - 1][1];
}
export function run(ph: number, amt: number): Pose {
  const s = Math.sin(ph), c = Math.cos(ph);
  return mix(IDLE, P({ lean: 20, sF: -s * 62, eF: 78, sB: s * 62, eB: 78, lF: s * 56 + 8, kF: -32 - Math.max(0, c) * 75, lB: -s * 56 + 8, kB: -32 - Math.max(0, -c) * 75, twist: s * 14 }), amt);
}

export function lathe(pts: [number, number][], seg = 12) {
  const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  g.computeVertexNormals();
  return g;
}
/** Extremidad con volumen, extremo superior en el origen. */
export function limb(len: number, a: number, b: number, bulge = 1.12) {
  return lathe([[0.001, -len - b * 0.8], [b * 0.8, -len - b * 0.4], [b, -len], [(a + b) / 2 * bulge, -len * 0.4], [a * bulge, -len * 0.18], [a, 0], [a * 0.75, a * 0.6], [0.001, a * 0.95]]);
}
export const at = (g: T.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
export const join = (...g: T.BufferGeometry[]) => mergeGeometries(g.map(k => { const n = k.index ? k.toNonIndexed() : k; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a); return n; }))!;

export interface Skin { body: T.Material; legs: T.Material; armF: T.Material; armB: T.Material; head: T.Material; foot: T.Material; bulk?: number; scale?: number }

/** Esqueleto en el plano XY. Los ángulos son lógica pura: al migrar a 3D se cambian solo las mallas. */
export class Rig {
  root = new T.Group(); body = new T.Group(); hips = new T.Group(); torso = new T.Group(); headG = new T.Group();
  arm: { s: T.Group; e: T.Group }[] = []; leg: { h: T.Group; k: T.Group; f: T.Group }[] = [];
  hand = new T.Object3D();
  pose: Pose = { ...IDLE }; yaw = -0.45;
  readonly thigh = 0.46; readonly shin = 0.46;
  constructor(skin: Skin) {
    const b = skin.bulk ?? 1, mesh = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    this.root.add(this.body); this.body.add(this.hips); this.hips.add(this.torso);
    const t = lathe([[0.001, -0.1], [0.13 * b, -0.08], [0.145 * b, 0.02], [0.125 * b, 0.16], [0.165 * b, 0.36], [0.17 * b, 0.46], [0.1 * b, 0.54], [0.055, 0.58], [0.05, 0.64]], 16);
    t.scale(0.8, 1, 1.18);
    mesh(t, skin.body, this.torso);
    this.headG.position.y = 0.6; this.torso.add(this.headG);
    const h = new T.SphereGeometry(0.115, 18, 14); h.scale(0.95, 1.18, 0.86); h.translate(0.015, 0.12, 0);
    const jaw = new T.SphereGeometry(0.075, 12, 10); jaw.scale(1.05, 0.8, 0.9); jaw.translate(0.045, 0.045, 0);
    const nose = new T.ConeGeometry(0.018, 0.05, 6); at(nose, 0.125, 0.105, 0, 0, 0, -0.5);
    mesh(join(h, jaw, nose), skin.head, this.headG);
    for (const i of [0, 1]) {
      const z = (i ? -1 : 1) * 0.215 * b, s = new T.Group(), e = new T.Group(), m = i ? skin.armB : skin.armF;
      s.position.set(0, 0.47, z); e.position.y = -0.29; s.add(e); this.torso.add(s);
      mesh(limb(0.27, 0.068 * b, 0.048 * b, 1.15), m, s);
      mesh(join(limb(0.25, 0.052 * b, 0.036 * b, 1.18), at(new T.SphereGeometry(0.052 * b, 10, 8), 0.005, -0.32, 0)), m, e);
      this.arm.push({ s, e });
      const hg = new T.Group(), k = new T.Group(), f = new T.Group();
      hg.position.set(0, 0, (i ? -1 : 1) * 0.095 * b); k.position.y = -this.thigh; f.position.y = -this.shin; hg.add(k); k.add(f); this.hips.add(hg);
      mesh(limb(this.thigh - 0.03, 0.095 * b, 0.062 * b), skin.legs, hg);
      mesh(limb(this.shin - 0.04, 0.066 * b, 0.045 * b, 1.18), skin.legs, k);
      const boot = new T.CapsuleGeometry(0.052 * b, 0.15, 4, 10); boot.rotateZ(Math.PI / 2); boot.scale(1, 0.85, 1); boot.translate(0.055, 0.005, 0);
      const cuff = lathe([[0.058 * b, 0.02], [0.07 * b, 0.2], [0.075 * b, 0.22], [0.06 * b, 0.23]]);
      mesh(join(boot, cuff), skin.foot, f);
      this.leg.push({ h: hg, k, f });
    }
    this.hand.position.set(0.02, -0.34, 0); this.arm[0].e.add(this.hand);
    this.root.scale.setScalar(skin.scale ?? 1);
  }
  apply(target: Pose, face: number, d: number, rate = 22, grounded = true) {
    this.pose = mix(this.pose, target, 1 - Math.exp(-rate * d));
    const p = this.pose, R = Math.PI / 180;
    const goal = face > 0 ? -0.45 : Math.PI + 0.45;
    this.yaw += (goal - this.yaw) * (1 - Math.exp(-20 * d));
    this.root.rotation.y = this.yaw;
    const foot = (h: number, k: number) => this.thigh * Math.cos(h * R) + this.shin * Math.cos((h + k) * R) + 0.045;
    const y = grounded ? Math.max(foot(p.lF, p.kF), foot(p.lB, p.kB)) : 0.92;
    this.body.position.y = y; this.body.rotation.z = p.spin * R;
    if (Math.abs(p.spin) > 60 && grounded) this.body.position.y = 0.2;
    this.hips.rotation.y = p.twist * R * 0.35;
    this.torso.rotation.set(0, p.twist * R * 0.65, -p.lean * R, 'ZYX');
    this.headG.rotation.z = (p.lean * 0.7 - p.head) * R; this.headG.rotation.y = -p.twist * R * 0.4 * (Math.abs(p.twist) > 90 ? 0 : 1);
    this.arm[0].s.rotation.z = p.sF * R; this.arm[0].e.rotation.z = p.eF * R;
    this.arm[1].s.rotation.z = p.sB * R; this.arm[1].e.rotation.z = p.eB * R;
    this.arm[0].s.rotation.x = -0.12; this.arm[1].s.rotation.x = 0.12;
    this.leg[0].h.rotation.z = p.lF * R; this.leg[0].k.rotation.z = p.kF * R; this.leg[0].f.rotation.z = -(p.lF + p.kF) * R * (grounded ? 1 : 0.4);
    this.leg[1].h.rotation.z = p.lB * R; this.leg[1].k.rotation.z = p.kB * R; this.leg[1].f.rotation.z = -(p.lB + p.kB) * R * (grounded ? 0.85 : 0.3);
  }
}
