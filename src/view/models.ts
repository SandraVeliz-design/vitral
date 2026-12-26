import { armLevel, armOf } from '../sim/arms';
import { ArmRig } from './armour';
import * as T from 'three';
import { Body, type Anim, type Mix } from './body';
import { GOLD, LAVA, TEAL, at, boulder, cracks, glassMat, join, lathe, limb, weave } from './geo';
import { wrap, type Actor } from '../sim/actor';
import type { Boss } from '../sim/boss';
import { ARM, type Game, type Player } from '../sim/game';

const std = (color: number, rough = 0.8, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color, roughness: rough, ...o });
const add = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k: number) => k * k * (3 - 2 * k);
import { PiperRig } from './piper';
import { foePose, heroPose, type Pose } from './finale';
/** Orientación de la cámara, para que las barras siempre miren al jugador. */
export const billboard = new T.Quaternion();
export interface View { root: T.Object3D; update(a: Actor, g: Game, d: number): void; dispose(): void }

function tint(root: T.Object3D) {
  const ms: { m: T.MeshStandardMaterial; e: T.Color; i: number }[] = [], W = new T.Color(0xffffff), F = new T.Color(0x18b89c);
  root.traverse(o => { for (const m of [(o as T.Mesh).material].flat() as T.MeshStandardMaterial[]) if (m?.emissive && !ms.some(k => k.m === m)) ms.push({ m, e: m.emissive.clone(), i: m.emissiveIntensity }); });
  return (flash: number, burn: number, pulse = 1) => { for (const k of ms) { const c = !!k.m.emissiveMap; if (flash > 0) { k.m.emissive.copy(W); k.m.emissiveIntensity = c ? 2.2 : 0.35; } else if (burn > 0 && !c) { k.m.emissive.copy(F); k.m.emissiveIntensity = 0.5; } else { k.m.emissive.copy(k.e); k.m.emissiveIntensity = k.i * pulse; } } };
}
export function glassify(root: T.Object3D) { const g = glassMat(); root.traverse(o => { const m = o as T.Mesh; if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(() => g) : g; }); }

/** Congela o descongela el aspecto sin perder los materiales. */
let iceMat: T.Material | null = null;
function ice(root: T.Object3D, on: boolean) { iceMat ??= new T.MeshStandardMaterial({ color: 0x9fe4ff, roughness: 0.12, metalness: 0.15, emissive: 0x1c6f9a, emissiveIntensity: 0.55 }); root.traverse(o => { const m = o as T.Mesh; if (!m.isMesh) return; if (on) { m.userData.m0 = m.material; m.material = Array.isArray(m.material) ? m.material.map(() => iceMat!) : iceMat!; } else if (m.userData.m0) { m.material = m.userData.m0; delete m.userData.m0; } }); }

/** Golpe: animación, tramo útil [inicio, impacto, fin], giros del cuerpo y momento del impacto en la regla. */
interface Hit { n: string; a: number; s: number; b: number; spin?: number; flip?: number; hop?: number }
const HITS: Record<string, Hit> = {
  gclaw: { n: 'Jump_Start', a: 0, s: 0.2, b: 0.5, spin: 1 },
  l1: { n: 'Sword_Regular_A', a: 0.08, s: 0.25, b: 0.43 }, l2: { n: 'Sword_Regular_B', a: 0.06, s: 0.27, b: 0.53 }, l3: { n: 'Melee_Hook', a: 0.05, s: 0.27, b: 0.47 }, l4: { n: 'Sword_Regular_C', a: 0.15, s: 0.66, b: 1.35, spin: 1 },
  h1: { n: 'Sword_Attack', a: 0.12, s: 0.44, b: 0.9 }, h2: { n: 'OverhandThrow', a: 0.1, s: 0.44, b: 0.95 }, h4: { n: 'Sword_Attack', a: 0.08, s: 0.46, b: 0.9, flip: 1, hop: 0.9 }, sweep: { n: 'Sword_Regular_B', a: 0.05, s: 0.28, b: 0.53, spin: 1 },
  h3: { n: 'Sword_Regular_C', a: 0.12, s: 0.66, b: 1.2 }, burst: { n: 'OverhandThrow', a: 0.08, s: 0.45, b: 1, hop: 0.6 }, rush: { n: 'Melee_Hook', a: 0.1, s: 0.27, b: 0.47 }, launch: { n: 'Jump_Start', a: 0, s: 0.2, b: 0.5, spin: 1 }, launchX: { n: 'Jump_Start', a: 0, s: 0.2, b: 0.5, spin: 2 },
  mill: { n: 'Sword_Regular_C', a: 0.12, s: 0.6, b: 1.2, spin: 2 }, streak: { n: 'Melee_Hook', a: 0.08, s: 0.27, b: 0.47 }, anvil: { n: 'Sword_Attack', a: 0.05, s: 0.46, b: 0.95, hop: 1.1, flip: 1 }, cross: { n: 'OverhandThrow', a: 0.1, s: 0.44, b: 0.95 }, e1: { n: 'Sword_Regular_B', a: 0.08, s: 0.27, b: 0.53 }, e2: { n: 'Sword_Regular_A', a: 0.1, s: 0.26, b: 0.43, spin: 1 },
  a1: { n: 'Sword_Regular_A', a: 0.1, s: 0.26, b: 0.43 }, a2: { n: 'Sword_Regular_B', a: 0.08, s: 0.27, b: 0.53 }, a3: { n: 'Sword_Regular_C', a: 0.2, s: 0.5, b: 0.9, flip: 1 }, ah: { n: 'Sword_Attack', a: 0.15, s: 0.43, b: 0.8 },
  relevo: { n: 'Sword_Regular_C', a: 0.3, s: 0.62, b: 1.2, spin: 1 }, hfan: { n: 'Sword_Regular_C', a: 0.12, s: 0.66, b: 1.2 }, hcrown: { n: 'Sword_Attack', a: 0.08, s: 0.46, b: 0.9, flip: 1, hop: 1.2 },
  z1: { n: 'Punch_Cross', a: 0.06, s: 0.24, b: 0.62 }, z2: { n: 'Zombie_Scratch', a: 0.4, s: 0.66, b: 1.05 }, z3: { n: 'Melee_Hook', a: 0.05, s: 0.27, b: 0.47 }, z4: { n: 'Sword_Regular_B', a: 0.1, s: 0.27, b: 0.53, spin: 3 }, znote: { n: 'Shield_OneShot', a: 0, s: 0.24, b: 0.75 }, zblink: { n: 'Zombie_Scratch', a: 0.45, s: 0.72, b: 1.1 }, zecho: { n: 'Sword_Regular_A', a: 0.06, s: 0.25, b: 0.43, spin: 1 }, zrequiem: { n: 'Spell_Simple_Enter', a: 0, s: 0.35, b: 0.53, spin: 2, hop: 0.4 },
  f1: { n: 'Sword_Regular_A', a: 0.06, s: 0.25, b: 0.43 }, f2: { n: 'Sword_Regular_B', a: 0.06, s: 0.27, b: 0.53 }, f3: { n: 'Punch_Cross', a: 0, s: 0.3, b: 0.8 }, f4: { n: 'Sword_Regular_C', a: 0.15, s: 0.64, b: 1.3, spin: 1 }, fdraw: { n: 'Sword_Attack', a: 0.12, s: 0.45, b: 0.9 }, fstep: { n: 'Sword_Dash_RM', a: 0.1, s: 0.34, b: 1.2 }, ffan: { n: 'Sword_Regular_C', a: 0.1, s: 0.62, b: 1.3 }, fhundred: { n: 'Sword_Regular_B', a: 0.05, s: 0.3, b: 0.4, spin: 1 },
  c1: { n: 'Punch_Cross', a: 0.02, s: 0.28, b: 0.85 }, c2: { n: 'Melee_Hook', a: 0.03, s: 0.27, b: 0.47 }, cclap: { n: 'Shield_OneShot', a: 0, s: 0.24, b: 0.8 }, c4: { n: 'OverhandThrow', a: 0.08, s: 0.46, b: 1, hop: 0.5 }, cram: { n: 'Shield_Dash_RM', a: 0.1, s: 0.4, b: 0.95 }, cstomp: { n: 'Jump_Land', a: 0.02, s: 0.2, b: 0.8, hop: 0.7 }, crift: { n: 'Zombie_Scratch', a: 0.35, s: 0.86, b: 1.5 }, cmeteor: { n: 'Sword_Attack', a: 0.05, s: 0.47, b: 0.95, flip: 1, hop: 3 },
  s1: { n: 'Punch_Cross', a: 0.05, s: 0.25, b: 0.7 }, sbolt: { n: 'Punch_Jab', a: 0.03, s: 0.22, b: 0.6 }, s3: { n: 'Sword_Regular_B', a: 0.08, s: 0.28, b: 0.53, spin: 2 }, s4: { n: 'Melee_Hook', a: 0.03, s: 0.27, b: 0.47, spin: 1, hop: 0.9 }, slance: { n: 'Punch_Cross', a: 0, s: 0.34, b: 0.9 }, sburst: { n: 'OverhandThrow', a: 0.08, s: 0.45, b: 1, hop: 0.5 }, srain: { n: 'Spell_Simple_Enter', a: 0, s: 0.3, b: 0.53 }, snoon: { n: 'Idle_Lantern_Loop', a: 0.1, s: 0.5, b: 1.4 },
  trail: { n: 'OverhandThrow', a: 0.12, s: 0.42, b: 1 }, claw: { n: 'Melee_Hook', a: 0.03, s: 0.27, b: 0.47 }, vein: { n: 'Fixing_Kneeling', a: 0.2, s: 0.4, b: 0.9 },
  d1: { n: 'Melee_Hook', a: 0.08, s: 0.27, b: 0.47 }, d2: { n: 'Sword_Regular_B', a: 0.08, s: 0.27, b: 0.53, spin: 1 }, d3: { n: 'OverhandThrow', a: 0.12, s: 0.44, b: 0.95 }, wall: { n: 'Fixing_Kneeling', a: 0.2, s: 0.45, b: 0.9 }, frost: { n: 'OverhandThrow', a: 0.2, s: 0.46, b: 1 }, vortex: { n: 'Sword_Regular_C', a: 0.3, s: 0.66, b: 1.2, spin: 1 },
};

// ───────────── Miembros arrancados ─────────────
const LIMB: Record<string, string> = { armR: 'upperarm_r', armL: 'upperarm_l', legR: 'thigh_r', legL: 'thigh_l', head: 'Head' };
export const pieces = {
  group: new T.Group(), list: [] as { g: T.Group; own: T.BufferGeometry[]; v: T.Vector3; w: T.Vector3; t: number }[],
  add(g: T.Group, own: T.BufferGeometry[], v: T.Vector3, spin = 16) { const r = () => (Math.random() - 0.5) * spin; this.group.add(g); this.list.push({ g, own, v, w: new T.Vector3(r(), r(), r()), t: 0 }); if (this.list.length > 48) this.kill(0); },
  kill(i: number) { const p = this.list.splice(i, 1)[0]; p.g.removeFromParent(); p.own.forEach(o => o.dispose()); },
  clear() { while (this.list.length) this.kill(0); },
  update(d: number, floor: (x: number, y: number, z: number) => number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i], q = p.g.position; p.t += d; if (p.t > 8) { this.kill(i); continue; } p.v.y -= 24 * d; q.addScaledVector(p.v, d); p.g.rotation.x += p.w.x * d; p.g.rotation.y += p.w.y * d; p.g.rotation.z += p.w.z * d;
      const f = floor(q.x, q.y + 0.6, q.z) + 0.1; if (q.y < f) { q.y = f; p.v.y = p.v.y < -2 ? p.v.y * -0.32 : 0; p.v.x *= 0.7; p.v.z *= 0.7; p.w.multiplyScalar(0.55); } if (p.t > 7) p.g.scale.setScalar(Math.max(0.01, 8 - p.t));
    }
  },
};
/** Congela en la pose actual la parte pedida del cuerpo y la suelta como pieza física. */
function detach(b: Body, part: string, mats: { clay: T.Material; rag: T.Material }, v: T.Vector3) {
  b.root.updateMatrixWorld(true); const under = new Set<T.Object3D>(), limbs = Object.values(LIMB).map(n => b.bone(n)); if (part === 'torso') { b.root.traverse(o => under.add(o)); for (const l of limbs) l.traverse(o => under.delete(o)); } else b.bone(LIMB[part]).traverse(o => under.add(o));
  const g = new T.Group(), own: T.BufferGeometry[] = [], P = new T.Vector3(), sum = new T.Vector3(); let n = 0;
  for (const s of b.meshes) {
    const G = s.geometry, ix = G.index!, J = G.attributes.skinIndex, W = G.attributes.skinWeight, uv = G.attributes.uv, map = new Map<number, number>(), pos: number[] = [], uvs: number[] = [], idx: number[] = [], ok = s.skeleton.bones.map(o => under.has(o));
    const inside = (i: number) => { let q = 0, w = -1; for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > w) { w = W.getComponent(i, k); q = J.getComponent(i, k); } return ok[q]; };
    const put = (i: number) => { let k = map.get(i); if (k === undefined) { k = pos.length / 3; map.set(i, k); s.getVertexPosition(i, P).applyMatrix4(s.matrixWorld); pos.push(P.x, P.y, P.z); if (uv) uvs.push(uv.getX(i), uv.getY(i)); sum.add(P); n++; } return k; };
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (inside(a)) idx.push(put(a), put(ix.getX(i + 1)), put(ix.getX(i + 2))); }
    if (!idx.length) continue; const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (uv) q.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); q.setIndex(idx); q.computeVertexNormals(); own.push(q); add(q, part.startsWith('leg') ? mats.rag : mats.clay, g);
  }
  if (!n) return; sum.divideScalar(n); for (const q of own) q.translate(-sum.x, -sum.y, -sum.z);
  const back = new T.Matrix4().makeTranslation(-sum.x, -sum.y, -sum.z); for (const o of under) { const m = o as T.Mesh; if (m.isMesh && !(m as any).isSkinnedMesh && !m.userData.stump) { const c = new T.Mesh(m.geometry, m.material); c.castShadow = true; c.matrixAutoUpdate = false; c.matrix.multiplyMatrices(back, m.matrixWorld); g.add(c); } }
  g.position.copy(sum); pieces.add(g, own, v);
}

const guts = new T.MeshBasicMaterial({ color: new T.Color(0.95, 0.2, 0.03), side: T.BackSide });
/** Parte el cuerpo entero, en su pose actual, con planos paralelos: cada tramo cae por su lado y el interior brilla. */
function slice(root: T.Object3D, mat: (m: T.Material) => T.Material, n: T.Vector3, cuts: number[], vel: (i: number) => T.Vector3) {
  root.updateMatrixWorld(true); type P = [number, number, number, number, number]; const N = cuts.length + 1, out = Array.from({ length: N }, () => new Map<T.Material, { pos: number[]; uv: number[]; idx: number[]; map: Map<string, number> }>()), V = new T.Vector3();
  const side = (p: P, c: number) => p[0] * n.x + p[1] * n.y + p[2] * n.z - c, clip = (poly: P[], c: number, s: number) => { const r: P[] = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], da = side(a, c) * s, db = side(b, c) * s; if (da >= 0) r.push(a); if (da * db < 0) { const k = da / (da - db); r.push(a.map((v, j) => v + (b[j] - v) * k) as P); } }); return r; };
  root.traverse(o => {
    const m = o as T.Mesh; if (!m.isMesh || !m.visible || m.userData.fx) return; const G = m.geometry, ix = G.index, A = G.attributes.position, uv = G.attributes.uv, skin = (m as any).isSkinnedMesh, cache = new Map<number, P>(), count = ix ? ix.count : A.count;
    const at = (i: number) => { let q = cache.get(i); if (!q) { if (skin) m.getVertexPosition(i, V); else V.fromBufferAttribute(A, i); V.applyMatrix4(m.matrixWorld); q = [V.x, V.y, V.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0]; cache.set(i, q); } return q; };
    const groups = Array.isArray(m.material) && G.groups.length ? G.groups : [{ start: 0, count, materialIndex: 0 }];
    for (const g of groups) {
      const M = mat(Array.isArray(m.material) ? m.material[g.materialIndex ?? 0] : m.material);
      for (let i = g.start; i < Math.min(count, g.start + g.count); i += 3) {
        const id = [0, 1, 2].map(k => ix ? ix.getX(i + k) : i + k), tri = id.map(at), reg = tri.map(p => cuts.filter(c => side(p, c) > 0).length), lo = Math.min(...reg), hi = Math.max(...reg);
        for (let r = lo; r <= hi; r++) {
          let poly: P[] = tri; if (lo !== hi) { if (r > 0) poly = clip(poly, cuts[r - 1], 1); if (r < N - 1) poly = clip(poly, cuts[r], -1); if (poly.length < 3) continue; }
          let b = out[r].get(M); if (!b) out[r].set(M, b = { pos: [], uv: [], idx: [], map: new Map() }); const B = b;
          const put = (p: P, key: string) => { let k = B.map.get(key); if (k === undefined) { k = B.pos.length / 3; B.map.set(key, k); B.pos.push(p[0], p[1], p[2]); B.uv.push(p[3], p[4]); } return k; }, q = poly.map((p, j) => put(p, lo === hi ? m.id + ':' + id[j] : m.id + ':' + p[0].toFixed(4) + ',' + p[1].toFixed(4) + ',' + p[2].toFixed(4)));
          for (let j = 1; j + 1 < q.length; j++) B.idx.push(q[0], q[j], q[j + 1]);
        }
      }
    }
  });
  out.forEach((parts, r) => {
    const g = new T.Group(), own: T.BufferGeometry[] = [], c = new T.Vector3(); let k = 0; for (const b of parts.values()) for (let i = 0; i < b.pos.length; i += 3) { c.x += b.pos[i]; c.y += b.pos[i + 1]; c.z += b.pos[i + 2]; k++; } if (!k) return; c.divideScalar(k);
    for (const [M, b] of parts) { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2)); q.setIndex(b.idx); q.computeVertexNormals(); q.translate(-c.x, -c.y, -c.z); own.push(q); add(q, M, g); const inner = new T.Mesh(q, guts); inner.scale.setScalar(0.995); g.add(inner); }
    g.position.copy(c); pieces.add(g, own, vel(r), 3);
  });
}
/** Corte según el remate: tres tramos en diagonal o dos mitades de arriba abajo. */
function sliceFoe(root: T.Object3D, a: Actor, mat: (m: T.Material) => T.Material = m => m) {
  const sx = Math.cos(a.yaw), sz = -Math.sin(a.yaw);
  if (a.cut === 'half') { const n = new T.Vector3(sx, 0.12, sz).normalize(), c = n.dot(new T.Vector3(a.x, a.y + a.h * 0.6, a.z)); slice(root, mat, n, [c], i => new T.Vector3(sx, 0, sz).multiplyScalar(i ? 4.5 : -4.5).setY(3.2)); return; }
  if (a.cut === 'waist') { const n = new T.Vector3(sx * 0.14, 1, sz * 0.14).normalize(), c = n.dot(new T.Vector3(a.x, a.y + a.h * 0.57, a.z)); slice(root, mat, n, [c], i => i ? new T.Vector3(sx * 2.6 - Math.sin(a.yaw) * 2, 4.6, sz * 2.6 - Math.cos(a.yaw) * 2) : new T.Vector3(-sx * 0.4, 0.3, -sz * 0.4)); return; }
  const n = new T.Vector3(sx * 0.42, 1, sz * 0.42).normalize(), at = (k: number) => n.dot(new T.Vector3(a.x, a.y + a.h * k, a.z)); slice(root, mat, n, [at(0.45), at(0.7)], i => new T.Vector3(sx, 0, sz).multiplyScalar([-0.7, 2.2, -2.8][i]).setY([0.4, 2.6, 5][i]));
}

/** Crecimiento del antebrazo para que el puño llegue a ARM metros. */
const ARM_K = ARM * 0.95;
// ───────────── Dren Askar ─────────────
/** Racimo de esquirlas de vidrio negro en coordenadas de la pose base. */
const shards = (l: [number, number, number, number, number, number][]) => join(...l.map(([x, y, z, h, rx, rz], i) => { const g = new T.ConeGeometry(h * 0.17, h, 4); g.translate(0, h * 0.4, 0); return at(g, x, y, z, rx, i * 0.8, rz); }));
export class DrenView implements View {
  private shell: T.Group[] = []; private eye = new T.MeshStandardMaterial({ color: 0, emissive: TEAL, emissiveIntensity: 2.4 });
  sword!: T.Group; private edge!: T.MeshStandardMaterial; private rig!: ArmRig; private spear!: T.Group; private len = 1; body: Body; root: T.Group; glow: T.MeshStandardMaterial; private flash: ReturnType<typeof tint>; private tails: T.Group[] = []; private apron = new T.Group(); private wasAir = false; private landT = 9; private landK = 0; private airT = 0; private flipT = 9; private jumps = 2; private h = new T.Vector3(); private cov = 0; private gs0 = 100; private jolt = 0; private v0 = 0; private push = 0; private y0 = 0; private off = 0;
  constructor(A: Anim) {
    const w = weave(1), l = weave(0.2), leather = std(0x5a3520, 0.6, { bumpMap: l, bumpScale: 1.2, side: T.DoubleSide }), dark = std(0x262a31, 0.92, { bumpMap: w, bumpScale: 1 }), skin = std(0xb98463, 0.55), shirt = std(0x7b7364, 0.96, { bumpMap: w, bumpScale: 1.4 }), boot = std(0x1f1713, 0.5, { bumpMap: l, bumpScale: 0.8 }), iron = std(0x8a8f94, 0.35, { metalness: 0.9 }), red = std(0x4e1a15, 0.96, { bumpMap: w, bumpScale: 1, side: T.DoubleSide });
    this.glow = new T.MeshStandardMaterial({ color: 0x07090b, roughness: 0.12, metalness: 0.35, emissive: TEAL, emissiveIntensity: 2.4, emissiveMap: cracks(9, 5, 77) });
    const b = this.body = new Body(A, { torso: shirt, legs: dark, armR: this.glow, armL: skin, head: skin, feet: boot }); this.root = b.root;
    const G = (n: string, ...ms: [T.BufferGeometry, T.Material][]) => { const g = new T.Group(); for (const [q, m] of ms) add(q, m, g); return b.attach(n, g); };
    // Cabeza: pelo gris, barba, cejas y ojos encendidos
    const hs: T.BufferGeometry[] = []; const cap = new T.SphereGeometry(0.112, 20, 12, 0, 6.3, 0, 1.45); cap.scale(0.86, 1.02, 1.1); cap.rotateX(-0.42); cap.translate(0, 1.735, -0.002); hs.push(cap);
    for (let i = 0; i < 34; i++) { const a = i * 2.4, k = (i % 5) / 5; hs.push(at(new T.ConeGeometry(0.022, 0.085 + k * 0.05, 5), Math.sin(a) * 0.075, 1.83 - k * 0.13, -0.05 - k * 0.055 + Math.cos(a) * 0.045, -1.0 - k * 0.7, Math.sin(a) * 0.5, 0)); }
    const beard = new T.SphereGeometry(0.075, 20, 14); beard.scale(1.13, 0.78, 0.98); beard.translate(0, 1.6, 0.052); hs.push(beard); for (let i = 0; i < 12; i++) hs.push(at(new T.ConeGeometry(0.02, 0.075, 5), (i % 6 - 2.5) * 0.024, 1.55, 0.085 - Math.abs(i % 6 - 2.5) * 0.012 - (i > 5 ? 0.03 : 0), Math.PI - 0.25)); hs.push(at(new T.BoxGeometry(0.07, 0.014, 0.02), 0, 1.652, 0.11)); for (const s of [-1, 1]) hs.push(at(new T.BoxGeometry(0.042, 0.012, 0.02), s * 0.034, 1.734, 0.106, 0, 0, -s * 0.18));
    G('Head', [join(...hs), std(0xa2a6aa, 0.75)], [join(at(new T.SphereGeometry(0.009, 8, 8), 0.032, 1.708, 0.1), at(new T.SphereGeometry(0.009, 8, 8), -0.032, 1.708, 0.1)), this.eye], [at(new T.SphereGeometry(0.02, 12, 10).scale(0.75, 1.5, 0.9), 0, 1.692, 0.117, -0.2), skin]);
    // Bufanda, peto, hombrera de cristal y correas
    const scarf = new T.TorusGeometry(0.092, 0.034, 8, 20); scarf.rotateX(1.45); scarf.translate(0, 1.5, 0.0); const sh: T.BufferGeometry[] = []; for (let i = 0; i < 8; i++) sh.push(at(new T.ConeGeometry(0.034, 0.15 + (i % 3) * 0.05, 4), -0.2 - (i % 4) * 0.028, 1.53, -0.09 + (i % 3) * 0.05, 0, i, 0.35 + (i % 4) * 0.2));
    const bib = new T.LatheGeometry([[0.172, 1.0], [0.165, 1.1], [0.176, 1.24], [0.182, 1.34], [0.168, 1.42]].map(([r, y]) => new T.Vector2(r, y)), 20, -1.25, 2.5); bib.scale(1.03, 1, 0.8); bib.translate(0, 0, 0.012);
    G('spine_03', [scarf, red], [at(new T.BoxGeometry(0.045, 0.02, 0.3), 0.09, 1.475, -0.01), boot], [at(new T.BoxGeometry(0.045, 0.02, 0.3), -0.09, 1.475, -0.01), boot]); G('upperarm_r', [join(...sh), this.glow]); G('spine_02', [bib, leather]);
    G('lowerarm_l', [at(new T.CylinderGeometry(0.047, 0.056, 0.17, 12), 0.58, 1.44, -0.07, 0, 0, Math.PI / 2), leather]);
    // Cinturón, frascos, delantal y faldones
    const belt = new T.TorusGeometry(0.158, 0.021, 6, 24); belt.rotateX(Math.PI / 2); belt.scale(1.04, 1.5, 0.82); belt.translate(0, 1.0, 0.0); G('pelvis', [belt, boot], [at(new T.BoxGeometry(0.06, 0.055, 0.02), 0, 1.0, 0.138), iron]);
    for (let i = 0; i < 3; i++) G('pelvis', [at(lathe([[0.001, -0.06], [0.026, -0.05], [0.026, 0], [0.01, 0.02], [0.012, 0.04]], 8), 0.15 + (i % 2) * 0.02, 0.97, 0.05 - i * 0.065), new T.MeshStandardMaterial({ color: 0x111133, emissive: i === 1 ? GOLD : TEAL, emissiveIntensity: 1.4, roughness: 0.1 })]);
    const ap = new T.CylinderGeometry(0.165, 0.22, 0.46, 18, 5, true, -1.05, 2.1); ap.translate(0, -0.23, -0.02); ap.scale(1, 1, 0.92); this.apron.position.set(0, 0.99, 0); add(ap, leather, this.apron); const pg = new T.Group(); pg.add(this.apron);
    for (const s of [-1, 0, 1]) { const g = new T.Group(); g.position.set(s * 0.1, 0.99, -0.12); const q = new T.BoxGeometry(0.115, 0.66, 0.008, 4, 10, 1); q.translate(0, -0.33, 0); { const v = q.attributes.position; for (let i = 0; i < v.count; i++) { const y = -v.getY(i) / 0.66, x = v.getX(i); v.setX(i, x * (1 + y * 0.35) + s * y * 0.05); v.setY(i, v.getY(i) + (y > 0.95 ? Math.abs(x) * 0.8 + s * 0.03 : 0)); v.setZ(i, v.getZ(i) + Math.sin(x * 45 + s) * 0.012 * y - Math.abs(x + s * 0.1) * 0.1); } q.computeVertexNormals(); } add(q, red, g); pg.add(g); this.tails.push(g); } b.attach('pelvis', pg);
    // Transformación: el vidrio del horno brota del hombro y le cubre medio cuerpo
    const crustM = new T.MeshStandardMaterial({ color: 0x0b1013, roughness: 0.1, metalness: 0.5, flatShading: true, emissive: 0x0f5a4e, emissiveIntensity: 0.45 });
    const crust: [number, number, number, number, number, number][] = []; for (let i = 0; i < 26; i++) { const a = -0.5 - (i * 0.618 % 1) * 2.6, y = 1.04 + (i * 0.37 % 1) * 0.42; crust.push([Math.sin(a) * 0.16, y, Math.cos(a) * 0.12, 0.09 + (i % 4) * 0.035, Math.cos(a) * 1.1, -Math.sin(a) * 1.1]); }
    const grow = (n: string, l: typeof crust, x: number, y: number, z: number) => { const g = shards(l); g.translate(-x, -y, -z); const q = new T.Group(); q.position.set(x, y, z); add(g, crustM, q); const o = new T.Group(); o.add(q); q.visible = false; b.attach(n, o); this.shell.push(q); };
    grow('spine_03', crust, -0.1, 1.3, 0);
    grow('spine_03', [[-0.17, 1.47, -0.08, 0.62, -0.75, 0.55], [-0.11, 1.46, -0.1, 0.78, -0.95, 0.25], [-0.21, 1.42, -0.06, 0.5, -0.55, 0.95], [-0.05, 1.44, -0.1, 0.5, -1.2, 0.05], [-0.14, 1.38, -0.11, 0.44, -1.4, 0.4]], -0.14, 1.44, -0.08); // abanico de la espalda
    grow('Head', [[-0.075, 1.8, 0.03, 0.26, 0.15, 0.5], [-0.09, 1.76, -0.02, 0.2, -0.3, 0.9], [-0.05, 1.83, 0.0, 0.17, -0.2, 0.2], [-0.09, 1.7, 0.04, 0.09, 0.5, 1.4], [-0.085, 1.66, 0.05, 0.07, 0.7, 1.7]], -0.07, 1.76, 0.02); // corona de un solo lado
    const sp: typeof crust = []; for (let i = 0; i < 9; i++) sp.push([-0.47 - i * 0.021, 1.47 - (i % 3) * 0.012, -0.07 + ((i % 3) - 1) * 0.035, 0.07 + (i % 3) * 0.022, ((i % 3) - 1) * 0.8, 0.45]); grow('lowerarm_r', sp, -0.55, 1.45, -0.07); // púas del antebrazo
    { const s = new T.Shape(); s.moveTo(0, -0.02); s.quadraticCurveTo(0.9, -0.05, 1.75, 0.16); s.quadraticCurveTo(0.9, 0.04, 0, 0.035); const q = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 14 }); q.translate(0.1, 0, -0.006); q.rotateY(-Math.PI / 2); const o = new T.Group(), W = new T.Group(); o.position.set(-0.8, 1.43, -0.07); W.add(o); add(q, this.edge = new T.MeshStandardMaterial({ color: 0xcffff6, roughness: 0.08, metalness: 0.6, emissive: TEAL, emissiveIntensity: 1.6 }), o); o.visible = false; b.attach('hand_r', W); this.sword = o; } // cuchilla del poder 5 y de la Luna de Vidrio
    { const W = new T.Group(), o = new T.Group(); o.position.set(-0.8, 1.43, -0.07); W.add(o); const sh = new T.CylinderGeometry(0.02, 0.024, 2.6, 8); sh.rotateX(Math.PI / 2); sh.translate(0, 0, 0.45); add(sh, std(0x2a1c16, 0.7), o); const tip = new T.ConeGeometry(0.075, 0.55, 4); tip.scale(1, 1, 0.35); tip.rotateX(Math.PI / 2); tip.translate(0, 0, 2); add(tip, new T.MeshStandardMaterial({ color: 0x3a1408, roughness: 0.4, metalness: 0.5, emissive: LAVA, emissiveIntensity: 1.5 }), o); o.visible = false; b.attach('hand_r', W); this.spear = o; } // lanza robada en la Obra Final
    this.flash = tint(this.root); this.rig = new ArmRig(b, this.glow, this.edge);
  }
  wear(g: Game) { this.rig.set(armOf(g).id, armLevel(g)); }
  hand() { return this.body.bone('hand_r').getWorldPosition(this.h); }
  show(d: number, time: number, yaw: number) { const b = this.body; b.mix([{ n: 'Idle_Loop' }], d, 8); b.root.rotation.y = yaw; b.tilt.rotation.set(0, 0, 0); b.tilt.position.y = 0.95; b.root.updateWorldMatrix(true, false); const f = new T.Vector3(Math.sin(yaw), 0.15 + Math.sin(time) * 0.04, Math.cos(yaw)).normalize(); b.point('upperarm_r', 'lowerarm_r', new T.Vector3(f.x * 0.5, -0.8, f.z * 0.5).normalize(), 0.6); b.point('lowerarm_r', 'hand_r', new T.Vector3(f.x, 0.5, f.z).normalize(), 0.85); this.cloth(d, time, 0, 0); this.glow.emissiveIntensity = 2.6 + Math.sin(time * 3) * 0.6; }
  /** Grito de furia: se encoge con los puños al pecho y luego abre los brazos y echa la cabeza atrás. */
  private shout(p: Player) {
    const b = this.body, F = new T.Vector3(p.fx, 0, p.fz), up = new T.Vector3(0, 1, 0), R = new T.Vector3().crossVectors(up, F), k = ease(clamp((p.t - 0.26) / 0.1)), end = 1 - ease(clamp((p.t - 0.95) / 0.2)), shake = p.t > 0.3 ? Math.sin(p.t * 74) * 0.05 * end : 0, V = (r: number, y: number, f: number) => R.clone().multiplyScalar(r).addScaledVector(up, y + shake).addScaledVector(F, f).normalize(), w = Math.min(1, p.t * 9) * end;
    for (const [s, q] of [['l', 1], ['r', -1]] as const) { b.point('upperarm_' + s, 'lowerarm_' + s, V(q * 0.35, -0.75, 0.45).lerp(V(q * 0.85, -0.42, -0.34), k).normalize(), w); b.point('lowerarm_' + s, 'hand_' + s, V(-q * 0.55, 0.65, 0.5).lerp(V(q * 0.62, 0.12, 0.62), k).normalize(), w); }
    b.twist('spine_03', R, (0.25 - 0.5 * k) * w); b.twist('Head', R, (0.35 - 0.75 * k + shake) * w);
  }
  private cloth(d: number, time: number, sp: number, vy: number) {
    const s = clamp(sp / 9), k = 1 - Math.exp(-9 * d); this.tails.forEach((g, i) => { const a = 0.06 + s * 1.05 + Math.sin(time * 8 + i * 1.7) * 0.1 * (0.3 + s) + clamp(-vy * 0.07, -0.2, 1.4); g.rotation.x += (a - g.rotation.x) * k; g.rotation.z = Math.sin(time * 5 + i) * 0.05 * s; });
    const a = -(s * 0.3 + Math.abs(Math.sin(this.body.phase * 6.28)) * s * 0.45); this.apron.rotation.x += (a - this.apron.rotation.x) * k * 1.5;
  }
  update(a: Actor, g: Game, d: number) {
    const p = a as Player, b = this.body, sp = p.speed, live = g.flames.length > 0; let list: Mix[], rate = 14, spin = 0, flip = 0, pitch = 0, dy = 0, aim: T.Vector3 | null = null, aimK = 1, fp: Pose | null = null;
    this.airT = p.ground ? 0 : this.airT + d; this.landT += d; this.flipT += d;
    if (p.ground && this.wasAir) { this.landT = 0; this.landK = clamp(p.landV / 20); } this.wasAir = !p.ground; if (p.jumps === 0 && this.jumps > 0) this.flipT = 0; this.jumps = p.jumps;
    
    switch (p.state) {
      case 'move': { const h = HITS[p.moveId] ?? HITS.l1, m = p.mv!, on = Math.min(m.on[0] + 0.05, m.dur * 0.5), t = p.t < on ? h.a + (h.s - h.a) * (p.t / on) ** 1.4 : h.s + (h.b - h.s) * clamp((p.t - on) / (m.dur - on)); list = [{ n: h.n, t }]; rate = 34; const k = ease(clamp(p.t / (m.dur * 0.62))); spin = (h.spin ?? 0) * k * 2 * Math.PI; flip = (h.flip ?? 0) * k * 2 * Math.PI; dy = (h.hop ?? 0) * Math.sin(clamp(p.t / (m.on[0] + 0.04)) * Math.PI); if (m.lift) { aim = new T.Vector3(0, 1, 0); aimK = 0.95; } if (['srain', 'snoon', 'zrequiem'].includes(p.moveId)) aim = new T.Vector3(p.fx * 0.25, 1, p.fz * 0.25).normalize(); else if (['slance', 'f3', 'cclap', 'znote'].includes(p.moveId) && p.t > m.on[0] * 0.7) { aim = new T.Vector3(p.fx, 0.04, p.fz).normalize(); aimK = 0.8; } if (['burst', 'sburst'].includes(p.moveId) && p.t > m.on[0]) aim = new T.Vector3(p.fx * 0.4, -1, p.fz * 0.4).normalize(); break; }
      case 'fall': list = [{ n: 'Hit_Knockback', t: 0.1 + Math.min(0.5, p.t * 0.7) }]; rate = 30; pitch = -Math.min(0.6, p.t * 1.6); break;
      case 'slide': list = [p.t < 0.22 ? { n: 'Slide_Start', t: 0.2 + p.t * 2.4 } : { n: 'Slide_Loop' }]; rate = 26; break;
      case 'rise': list = [p.knocked ? { n: 'LayToIdle', t: 0.3 + p.t * 2.7 } : { n: 'Slide_Exit', t: p.t * 1.15 }]; rate = 24; break;
      case 'down': if (p.low === 'gsweep') { const k = ease(clamp(p.lowT / 0.38)); list = [{ n: 'Slide_Loop' }]; rate = 40; spin = k * 2 * Math.PI * (p.lowN % 2 ? 1 : -1); } else if (p.low === 'gburst') { list = [{ n: 'Slide_Loop' }]; rate = 30; aim = new T.Vector3(p.fx * 0.35, p.lowT < 0.18 ? 1 : -0.8, p.fz * 0.35).normalize(); } else { list = [p.knocked ? { n: 'LayToIdle', t: 0.02 + Math.sin(Math.min(1, p.t * 5) * Math.PI) * 0.07 } : { n: 'Slide_Loop' }]; rate = 26; } break;
      case 'dodge': list = [{ n: 'Roll', t: 0.1 + p.t * 1.95 }]; rate = 30; break;
      case 'guard': list = [{ n: 'Idle_Loop' }]; rate = 14; break; // tronco erguido; brazos y pies se colocan después
      case 'rage': { const k = ease(clamp((p.t - 0.26) / 0.1)) * (1 - ease(clamp((p.t - 0.95) / 0.2))); list = [{ n: 'Sword_Idle' }]; rate = 18; pitch = p.t < 0.26 ? 0.42 : 0.42 - k * 0.72; dy = p.t < 0.26 ? -0.16 : -0.07; break; }
      case 'heal': list = [{ n: 'Fixing_Kneeling', t: 0.6 + Math.sin(p.t * 5) * 0.05 }]; rate = 12; break;
      case 'zip': list = [{ n: 'Jump_Loop' }]; rate = 22; pitch = 0.75; { const t = p.target!; aim = new T.Vector3(t.x - p.x, t.y - p.y, t.z - p.z).normalize(); } break;
      case 'dive': list = [{ n: 'NinjaJump_Idle_Loop' }]; rate = 24; pitch = 0.55; aim = new T.Vector3(p.fx * 0.35, -1, p.fz * 0.35).normalize(); break;
      case 'crouchJump': list = [{ n: 'Jump_Start', t: 0.02 + p.t }]; rate = 40; break;
      case 'land': list = [{ n: 'Jump_Land', t: 0.14 + p.t * 1.5 }]; rate = 40; break;
      case 'hurt': list = p.ground ? [{ n: 'Hit_Chest', t: p.t * 0.8 }] : [{ n: 'Hit_Knockback', t: 0.12 + p.t * 0.35 }]; rate = 34; break;
      case 'dead': list = [{ n: 'Death01', t: Math.min(2.3, p.t * 1.1) }]; break;
      case 'charge': list = [{ n: 'Spell_Simple_Idle_Loop' }]; rate = 14; pitch = -0.12; aim = new T.Vector3(-p.fx * 0.5 - p.fz * 0.45, 0.75, -p.fz * 0.5 + p.fx * 0.45).normalize(); break;
      case 'giant': { list = [p.t < 0.24 ? { n: 'Spell_Simple_Idle_Loop' } : { n: 'Sword_Attack', t: p.t > 0.8 ? 0.4 : 0.05 }]; rate = 26; pitch = p.t > 0.8 && p.t < 1.25 ? 0.35 : -0.05; const c = Math.cos(p.armE); aim = new T.Vector3(p.fx * c, Math.sin(p.armE), p.fz * c); break; }
      case 'blade': list = [{ n: 'Sword_Regular_B', t: p.superN ? 0.27 + Math.min(0.24, p.t * 0.5 - 0.12) : 0.05 }]; rate = p.superN ? 60 : 24; pitch = p.superN ? 0.22 : 0.32; dy = -0.12; break;
      case 'moon': list = [{ n: 'Sword_Regular_B', t: 0.05 }]; rate = 16; pitch = 0.2; dy = -0.16; spin = -0.9 * clamp(p.t / 0.25); this.len = 1 + Math.min(0.5, p.t * 0.5); break; // la hoja espera atrás
      case 'mooncut': { const M = g.moon; if (!M) { list = [{ n: 'Idle_Loop' }]; break; } list = [{ n: 'Sword_Regular_B', t: M.phase === 1 ? 0.3 : 0.4 }]; rate = 40; pitch = M.phase === 1 ? 0.12 : 0.26; dy = M.phase === 1 ? -0.14 : -0.24; spin = M.a - 0.9; const L = M.phase === 1 ? (M.r - 0.75) / 1.85 : 1; this.len += (L - this.len) * (1 - Math.exp(-(M.phase === 1 ? 30 : 9) * d)); break; }
      case 'storm': { const c = ['Sword_Regular_A', 'Melee_Hook', 'Sword_Regular_B', 'OverhandThrow'][p.superN % 4], b0 = c === 'OverhandThrow' ? 0.36 : 0.16; const last = p.superN >= g.stormMax - 1; list = p.superN === 0 || last ? [{ n: 'Spell_Simple_Idle_Loop' }] : [{ n: c, t: b0 + Math.min(0.24, p.t * 1.9) }]; rate = p.superN ? 80 : 18; if (last) { list = [{ n: 'Sword_Attack', t: p.armE > 0.5 ? 0.08 : 0.42 }]; rate = 24; pitch = p.armE > 0.5 ? -0.12 : 0.35; const q = Math.cos(p.armE); aim = new T.Vector3(p.fx * q, Math.sin(p.armE), p.fz * q); } break; }
      case 'dance': list = p.superN < 7 ? [{ n: p.superN % 2 ? 'Sword_Regular_A' : 'Sword_Regular_B', t: 0.12 + p.t * 2.6 }] : [{ n: 'OverhandThrow', t: 0.15 + p.t }]; rate = 45; break;
      case 'super': if (p.superN >= 100) { list = [{ n: 'Spell_Simple_Idle_Loop' }]; aim = new T.Vector3(p.fx * 0.3, 1, p.fz * 0.3).normalize(); rate = 16; break; } list = [{ n: p.superN % 2 ? 'Sword_Regular_A' : 'Sword_Regular_B', t: 0.27 + p.t }]; rate = 60; break;
      case 'finish': { list = [{ n: 'Melee_Hook', t: p.t < 0.3 ? 0.05 : p.superN < 3 ? 0.27 : 0.27 + Math.min(0.2, (p.t - 1.3) * 0.5) }]; rate = p.t < 0.3 ? 14 : 34; pitch = p.t < 0.3 ? -0.1 : 0.12; const q = Math.cos(p.armE); fp = heroPose(p); list = fp.walk ? b.gait(1.5, d) : fp.list; rate = fp.rate; pitch = fp.pitch; dy = fp.dy; if (!fp.reach && (fp.tool || p.superN >= 1)) break; if (p.t < 0.3) { aim = new T.Vector3(-p.fx * 0.8, 0.1, -p.fz * 0.8).normalize(); aimK = 0.6; } else if (p.superN < 3) aim = new T.Vector3(p.fx * q, Math.sin(p.armE), p.fz * q); break; }
      default:
        if (p.ground) { list = b.gait(sp, d, undefined, undefined, true); pitch = this.push * (1 - p.brake) - 0.2 * p.brake; spin = 0.45 * p.brake; if (p.brake > 0.02) { for (const m of list) m.w! *= 1 - p.brake; list.push({ n: 'Idle_Loop', w: p.brake }); rate = 20; } const k = this.landT < 0.34 ? (1 - this.landT / 0.34) * this.landK * (sp > 3 ? 0.35 : 0.95) : 0; if (k > 0.02) { for (const m of list) m.w! *= 1 - k; list.push({ n: 'Jump_Land', w: k, t: 0.16 + this.landT * 1.4 }); rate = 22; } dy = -0.1 * this.landK * Math.sin(clamp(this.landT / 0.22) * Math.PI); }
        else { const up = clamp((p.vy + 2) / 7); list = [{ n: 'Jump_Start', w: up, t: 0.16 + Math.min(0.4, this.airT * 0.9) }, { n: 'Jump_Loop', w: 1 - up }]; rate = 14; pitch = clamp(sp * 0.02, 0, 0.18); if (this.flipT < 0.46) { flip = ease(this.flipT / 0.46) * 2 * Math.PI; list = [{ n: 'NinjaJump_Idle_Loop' }]; rate = 24; } }
    }
    if (d > 0) { const fv = p.vx * p.fx + p.vz * p.fz; this.push += (clamp((fv - this.v0) / d * 0.011, -0.2, 0.17) - this.push) * (1 - Math.exp(-9 * d)); this.v0 = fv; const dy = p.y - this.y0; if (p.ground && Math.abs(dy) > 0.08 + sp * d * 1.2 && Math.abs(dy) < 0.7) this.off = clamp(this.off - dy, -0.6, 0.6); this.y0 = p.y; this.off = p.ground ? this.off * Math.exp(-13 * d) : 0; } // escalones sin salto brusco
    b.mix(list, d, rate); b.root.position.set(p.x, p.y + this.off, p.z); b.root.rotation.y = p.yaw;
    const q = 1 - Math.exp(-14 * d); b.tilt.rotation.order = 'YXZ'; b.tilt.rotation.y = spin; b.tilt.rotation.x = flip + (flip ? 0 : (b.tilt.rotation.x % 6.283) + (pitch - (b.tilt.rotation.x % 6.283)) * q); b.tilt.rotation.z += (p.lean * -1 - b.tilt.rotation.z) * q; { const z = b.tilt.rotation.z; b.tilt.position.set(-0.95 * Math.sin(z) * Math.cos(spin), 0.95 * Math.cos(z) + dy, 0); } // se inclina desde los pies, no desde la cadera
    b.root.updateWorldMatrix(true, false); { const fl = (x: number, z: number) => g.world.floor(x, z, p.y + 0.5), on = p.ground && ['idle', 'land'].includes(p.state); b.stride(on && p.brake < 0.3, p.yaw, d, fl); b.pace(p.ground && (p.state === 'guard' || p.state === 'moon'), p.vx, p.vz, p.yaw, d, fl); if (on) { b.skid(p.brake, p.yaw, fl); const k = p.look * Math.min(1, sp / 4), up = new T.Vector3(0, 1, 0); if (Math.abs(k) > 0.02) { b.twist('spine_03', up, k * 0.28); b.twist('Head', up, k * 0.4); } } } // la mirada y los hombros entran primero en la curva
    { const k = Math.max(p.form, Math.min(1, p.fury)), kf = p.form, e = kf * kf * (3 - 2 * kf) * (1 + Math.sin(g.time * 30) * 0.03 * kf); for (const s of this.shell) { s.visible = kf > 0.02; s.scale.setScalar(Math.max(0.01, e)); } this.eye.emissive.copy(TEAL).lerp(LAVA, k); this.eye.emissiveIntensity = 2.4 + k * 5; }
    { const k = p.arm, u = b.bone('upperarm_r'), l = b.bone('lowerarm_r'), h = b.bone('hand_r'), W = 1 + k * 2.5, L = 1 + k * ARM_K; u.scale.setScalar(1 + k * 1.7); l.scale.set(W, L, W); h.scale.set(1, W / L, 1); } // el brazo de vidrio crece desde el hombro
    if (!aim && live && ['idle', 'land', 'move'].includes(p.state)) { const A = g.input.aim; aim = new T.Vector3(A.x - p.x, A.y - p.y - 1.4, A.z - p.z).normalize(); aimK = p.state === 'move' ? 0 : 1; }
    if (aim && fp?.reach) { const f = p.target as Actor, s = b.bone('upperarm_r'); s.updateWorldMatrix(true, false); const o = s.getWorldPosition(new T.Vector3()); aim = new T.Vector3(f.x - o.x, (f === g.boss ? f.y + 2.7 : f.y + f.h * 0.7) - o.y, f.z - o.z).normalize(); aimK = 1; } const grown = p.state === 'giant' || (p.state === 'storm' && p.superN >= g.stormMax - 1); if (aim && grown) aimK = 1; if (fp) { this.spear.visible = fp.tool === 'spear'; this.spear.position.z = -0.07 - (1 - fp.len) * 1.2; if (fp.dir) { aim = null; const A = fp.tool === 'spear' && p.superN < 2 && p.t < 0.8 ? new T.Vector3(p.fx * 0.5, 0.8, p.fz * 0.5).normalize() : fp.dir; b.point('upperarm_r', 'lowerarm_r', A, 0.9); b.point('lowerarm_r', 'hand_r', A, 0.9); b.hold('hand_r', fp.dir, fp.back!); } } else this.spear.visible = false; const lunar = (p.state === 'moon' || p.state === 'mooncut') && !!g.moon; this.sword.visible = p.state === 'blade' || lunar || fp?.tool === 'sword'; this.sword.scale.set(1, lunar ? 1.5 + this.len * 0.35 : fp ? 0.6 + fp.len * 0.7 : 1, lunar ? this.len : fp ? fp.len : 1);
    if (lunar) { const a = g.moon!.th + g.moon!.a, tan = new T.Vector3(-Math.cos(a), 0, Math.sin(a)); aim = null; const D = new T.Vector3(Math.sin(a), p.state === 'moon' ? -0.12 : 0, Math.cos(a)).normalize(); b.point('upperarm_r', 'lowerarm_r', D, 1); b.point('lowerarm_r', 'hand_r', D, 1); b.hold('hand_r', D, tan); }
    if (aim && aimK) { b.point('upperarm_r', 'lowerarm_r', aim, aimK); b.point('lowerarm_r', 'hand_r', aim, aimK); if (grown) b.point('hand_r', 'middle_01_r', aim, 1); }
    if (d > 0) { const on = p.state === 'guard'; this.cov += ((on ? 1 : 0) - this.cov) * (1 - Math.exp(-(on ? 20 : p.state === 'idle' ? 12 : 45) * d)); if (on && p.gs < this.gs0 - 2) this.jolt = 1; this.gs0 = p.gs; this.jolt *= Math.exp(-11 * d); } b.cover(this.cov, p.yaw, this.jolt);
    if (p.state === 'rage') this.shout(p);
    this.cloth(d, g.time, sp, p.vy); this.flash(p.flash, 0, 0.8 + p.energy / 100 + (live ? 1.3 : 0) + Math.sin(g.time * 5) * 0.15); if (p.flash <= 0) { this.glow.emissive.copy(TEAL); this.edge.emissive.copy(TEAL); }
    this.root.visible = !(p.inv > 0 && p.state === 'idle' && p.flash <= 0 && Math.floor(g.time * 24) % 3 === 0);
  }
  dispose() {}
}

// ───────────── Huecos y Coloso ─────────────
class FoeView implements View {
  private kind = ''; private off: T.Group | null = null; private src: T.Material[]; body: Body; root: T.Group; private flash: ReturnType<typeof tint>; private glassed = false; private bar = new Bars(); private big: boolean; private keep: { clay: T.Material; rag: T.Material }; private gone = new Set<string>(); private broken = false; private cold = false;
  constructor(kind: string, A: Anim) {
    const big = this.big = kind === 'coloso', ink = { lancero: [0x3b4650, 0x1d2a33], brasero: [0x57483f, 0x5a1f12], espadachin: [0x23262e, 0x16181f], silbido: [0xa99e90, 0x0d0a10] }[kind], clay = new T.MeshStandardMaterial({ color: ink ? ink[0] : big ? 0x9d978e : 0x4a3f3a, roughness: big ? 0.6 : 0.92, emissive: kind === 'silbido' ? 0x6a1cff : big || kind === 'lancero' ? 0x5fd0ff : kind === 'espadachin' ? 0xff2a1a : GOLD, emissiveIntensity: big ? 0.9 : kind === 'espadachin' ? 0.7 : 1.5, emissiveMap: cracks(big ? 5 : 8, big ? 3 : 4, big ? 9 : 31), bumpMap: weave(0), bumpScale: 2 });
    const rag = std(ink ? ink[1] : 0x2c211b, 1, { side: T.DoubleSide, bumpMap: weave(1), bumpScale: 2 }); const b = this.body = new Body(A, { torso: clay, legs: big ? clay : rag, armR: clay, armL: clay, head: kind === 'silbido' ? new T.MeshBasicMaterial({ visible: false }) : clay, feet: clay }, big ? 1.69 : kind === 'espadachin' ? 1.07 : kind === 'silbido' ? 1.14 : kind === 'lancero' ? 1.04 : 1); this.root = b.root; this.kind = kind;
    const G = (n: string, q: T.BufferGeometry, m: T.Material) => { const g = new T.Group(); add(q, m, g); b.attach(n, g); if (kind === 'lancero' && n === 'hand_r') lances.push(g); }, lances: T.Object3D[] = [];
    if (big) {
      const rock = std(0x7d7770, 0.8, { bumpMap: weave(0), bumpScale: 3 });
      for (const [s, n] of [[-1, 'r'], [1, 'l']] as const) { G('upperarm_' + n, join(boulder(3 + s, 3).scale(0.15, 0.14, 0.15).translate(s * 0.24, 1.48, -0.06), boulder(5 + s, 2).scale(0.08, 0.1, 0.08).translate(s * 0.2, 1.6, -0.09)), rock); G('lowerarm_' + n, boulder(8 + s, 3).scale(0.15, 0.095, 0.1).translate(s * 0.6, 1.44, -0.07), rock); G('hand_' + n, boulder(1 + s, 3).scale(0.13, 0.11, 0.12).translate(s * 0.82, 1.44, -0.07), rock); G('thigh_' + n, boulder(6 + s, 3).scale(0.11, 0.2, 0.12).translate(s * 0.1, 0.76, 0.01), rock); }
      const k: T.BufferGeometry[] = [boulder(2, 3).scale(0.23, 0.2, 0.17).translate(0, 1.28, 0)]; for (let n = 0; n < 9; n++) k.push(at(new T.ConeGeometry(0.045, 0.22 + (n % 3) * 0.1, 5), ((n % 3) - 1) * 0.1, 1.2 + n * 0.035, -0.16, -1.1)); G('spine_03', join(...k), rock); G('Head', boulder(12, 3).scale(0.11, 0.12, 0.12).translate(0, 1.75, 0.0), rock);
    } else if (kind === 'silbido') this.rig = new PiperRig(b);
    else if (kind === 'espadachin') { // sombrero ancho, abrigo largo, hombrera y dos vainas
      const cloth = std(0x15171d, 0.95, { side: T.DoubleSide, bumpMap: weave(1), bumpScale: 2 }), redc = std(0x7a1410, 0.9, { side: T.DoubleSide, bumpMap: weave(1), bumpScale: 1.5 }), steel = new T.MeshStandardMaterial({ color: 0xd9dde4, roughness: 0.12, metalness: 0.95, emissive: 0xff2a1a, emissiveIntensity: 0.25 });
      G('Head', lathe([[0.36, 1.755], [0.2, 1.84], [0.05, 1.93], [0.001, 1.94]], 28), std(0x3a2c1c, 0.95, { side: T.DoubleSide, bumpMap: weave(1), bumpScale: 3 })); G('Head', join(at(new T.SphereGeometry(0.011, 8, 8), 0.034, 1.708, 0.1), at(new T.SphereGeometry(0.011, 8, 8), -0.034, 1.708, 0.1)), new T.MeshStandardMaterial({ color: 0, emissive: 0xff2a1a, emissiveIntensity: 5 })); G('neck_01', at(new T.TorusGeometry(0.095, 0.045, 8, 20), 0, 1.53, 0, 1.45), redc);
      const coat = new T.CylinderGeometry(0.165, 0.34, 0.78, 32, 10, true, 0.5, 5.28); coat.translate(0, 0.63, -0.01); { const g = new T.Group(); add(coat, cloth, g); b.attach('pelvis', g); g.traverse(o => { if ((o as T.Mesh).isMesh) (o as T.Mesh).frustumCulled = false; }); this.coat = { g, geo: coat, base: new Float32Array(coat.attributes.position.array), out: new Float32Array(coat.attributes.position.count) }; } const vest = new T.CylinderGeometry(0.2, 0.165, 0.5, 18, 3, true); vest.scale(1.05, 1, 0.8); vest.translate(0, 1.22, 0); G('spine_02', vest, cloth); const sash = new T.CylinderGeometry(0.175, 0.178, 0.1, 18, 1, true); sash.translate(0, 1.0, 0); G('pelvis', sash, redc);
      G('upperarm_l', at(new T.SphereGeometry(0.12, 14, 8, 0, 6.3, 0, 1.6), 0.21, 1.47, -0.05, 0, 0, -0.5), std(0x2a2d35, 0.4, { metalness: 0.7 })); for (const k of [0, 1]) G('pelvis', at(new T.BoxGeometry(0.03, 0.02, 0.85), 0.19, 0.98 - k * 0.05, -0.22 - k * 0.05, 0.25), std(0x5a0f0c, 0.35));
      const s = new T.Shape(); s.moveTo(0, -0.018); s.quadraticCurveTo(0.7, -0.04, 1.35, 0.12); s.quadraticCurveTo(0.7, 0.035, 0, 0.03); const kq = () => { const q = new T.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 12 }); q.translate(0.08, 0, -0.005); q.rotateY(-Math.PI / 2); return q; }; G('hand_r', kq().translate(-0.82, 1.43, -0.07), steel); const off = new T.Group(); add(kq().scale(1, 1, 0.75).translate(0.82, 1.43, -0.07), steel, off); off.visible = false; b.attach('hand_l', off); this.off = off;
    } else {
      if (kind === 'lancero') { // lanza de hierro y vidrio, casco de cresta
        G('hand_r', at(new T.CylinderGeometry(0.018, 0.022, 2.9, 8), -0.82, 1.43, 0.75, Math.PI / 2), std(0x3a2f28, 0.8)); G('hand_r', at(new T.ConeGeometry(0.075, 0.55, 4).scale(1, 1, 0.35), -0.82, 1.43, 2.4, Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9fe4ff, roughness: 0.1, emissive: 0x3fb0ff, emissiveIntensity: 1.3 }));
        const cr: T.BufferGeometry[] = []; for (let i = 0; i < 7; i++) cr.push(at(new T.ConeGeometry(0.028, 0.2 - Math.abs(i - 2) * 0.02, 4), 0, 1.85 - i * i * 0.006, 0.07 - i * 0.04, 0.35 - i * 0.33)); G('Head', join(...cr), new T.MeshStandardMaterial({ color: 0x6fc6ea, roughness: 0.15, emissive: 0x2a86b8, emissiveIntensity: 0.8 })); G('upperarm_l', at(new T.SphereGeometry(0.13, 12, 8, 0, 6.3, 0, 1.6), 0.21, 1.47, -0.05, 0, 0, -0.5), std(0x55626e, 0.4, { metalness: 0.7 }));
      }
      if (kind === 'brasero') { // capucha, túnica larga y brasero encendido en la mano
        const robe = std(0x3d1a12, 0.98, { side: T.DoubleSide, bumpMap: weave(1), bumpScale: 2 }), hood = new T.SphereGeometry(0.16, 18, 12, Math.PI / 2 + 0.75, 4.8, 0, 2.1); hood.scale(0.95, 1.2, 1.1); hood.translate(0, 1.71, -0.015); G('Head', hood, robe); const tn = new T.CylinderGeometry(0.17, 0.36, 0.86, 18, 4, true); tn.translate(0, 0.6, 0); G('pelvis', tn, robe); const ch = new T.CylinderGeometry(0.21, 0.17, 0.5, 18, 2, true); ch.scale(1.05, 1, 0.82); ch.translate(0, 1.22, 0); G('spine_02', ch, robe);
        G('hand_l', lathe([[0.02, -0.1], [0.12, -0.06], [0.16, 0.05], [0.13, 0.06], [0.1, -0.02]], 14).translate(0.86, 1.5, -0.07), std(0x2a2422, 0.4, { metalness: 0.7, side: T.DoubleSide })); G('hand_l', new T.SphereGeometry(0.1, 12, 8).translate(0.86, 1.53, -0.07), new T.MeshStandardMaterial({ color: 0, emissive: 0xff7a1a, emissiveIntensity: 5 }));
      }
      const mk = new T.SphereGeometry(0.118, 18, 12, Math.PI / 2 - 1, 2, 0.75, 1.75); mk.scale(0.88, 1.1, 1); mk.rotateY(Math.PI / 2 * 0); mk.rotateY(-Math.PI / 2 - 0); mk.rotateY(Math.PI / 2); mk.translate(0, 1.7, 0.01); G('Head', mk, std(0xcfc4ae, 0.5, { side: T.DoubleSide }));
      if (kind === 'hueco') G('lowerarm_r', at(new T.ConeGeometry(0.045, 0.62, 4).scale(1, 1, 0.3), -0.88, 1.44, -0.07, 0, 0, Math.PI / 2), std(0x2a2422, 0.3, { metalness: 0.6 }));
      const sk = new T.CylinderGeometry(0.155, 0.25, 0.4, 14, 3, true); sk.scale(1, 1, 0.85); sk.translate(0, 0.82, -0.01); G('pelvis', sk, rag);
    }
    this.lance = lances; this.src = [clay, rag]; this.keep = { clay: clay.clone(), rag: (big ? clay : rag).clone() }; this.flash = tint(this.root);
  }
  private rig: PiperRig | null = null; private lance: T.Object3D[] = [];
  private coat: { g: T.Group; geo: T.BufferGeometry; base: Float32Array; out: Float32Array } | null = null;
  /** El abrigo cede ante las piernas: ninguna rodilla lo atraviesa. */
  private drape(d: number) {
    const C = this.coat; if (!C) return; const b = this.body, P: T.Vector3[] = []; C.g.updateWorldMatrix(true, false); const inv = C.g.matrixWorld.clone().invert();
    for (const s of ['l', 'r']) { const J = ['thigh_', 'calf_', 'foot_', 'ball_'].map(n => b.bone(n + s).getWorldPosition(new T.Vector3()).applyMatrix4(inv)); for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) P.push(J[i].clone().lerp(J[i + 1], k / 5)); P.push(J[3]); }
    const p = C.geo.attributes.position as T.BufferAttribute, e = 1 - Math.exp(-22 * d);
    for (let i = 0; i < C.out.length; i++) {
      const x = C.base[i * 3], y = C.base[i * 3 + 1], z = C.base[i * 3 + 2] + 0.01, r = Math.hypot(x, z) || 1, ux = x / r, uz = z / r; let need = r;
      for (const q of P) { const over = q.y + 0.1 - y; if (over < 0) continue; const along = q.x * ux + q.z * uz, side = Math.abs(q.x * uz - q.z * ux); if (along < 0.05 || side > 0.24) continue; need = Math.max(need, (along + 0.115) * (1 - Math.max(0, side - 0.12) * 3) - over * 0.22); }
      C.out[i] += (need - r - C.out[i]) * e; const R = r + C.out[i]; p.setXYZ(i, ux * R, y + C.out[i] * 0.18, uz * R - 0.01);
    }
    p.needsUpdate = true; C.geo.computeVertexNormals();
  }
  private rel = 0; private back = false; private bank = 0; private ov = [0, 0]; private stepN = 0;
  /** Lancero y espadachín: las piernas siguen la marcha; el torso y el arma siguen al rival. */
  private march(a: Actor, g: Game, d: number, on: boolean) {
    const b = this.body, yaw = a.yaw, up = new T.Vector3(0, 1, 0), F = new T.Vector3(a.fx, 0, a.fz), R = new T.Vector3().crossVectors(up, F), legs = yaw + this.rel, has = (s: string) => a.lost.includes(s); this.root.updateWorldMatrix(true, false);
    b.stride(on, legs, d, (x, z) => g.world.floor(x, z, a.y + 0.5), this.back ? 0.1 : 0.85); const { run, all } = b.going;
    if (g.show?.f === a && a.state === 'stance') b.twist('Head', R, 0.4 * Math.min(1, a.t * 3)); // alza el rostro bajo el sombrero
    if (Math.abs(this.rel) > 0.01) { b.twist('spine_01', up, -this.rel * 0.34); b.twist('spine_03', up, -this.rel * 0.34); b.twist('Head', up, -this.rel * 0.26); }
    if (all > 0.02 && !has('armR')) {
      if (this.kind === 'lancero') { const k = 0.9 * all; b.point('upperarm_r', 'lowerarm_r', up.clone().multiplyScalar(-0.85).addScaledVector(F, -0.45).addScaledVector(R, -0.35).normalize(), k); b.point('lowerarm_r', 'hand_r', F.clone().addScaledVector(up, -0.12).addScaledVector(R, -0.05).normalize(), k); b.aimHeld('hand_r', F.clone().addScaledVector(up, 0.1), k); }
      else { const k = 0.9 * run, w = Math.sin(b.phase * 12.566) * 0.05; b.point('upperarm_r', 'lowerarm_r', up.clone().multiplyScalar(-0.75 + w).addScaledVector(F, -0.55).addScaledVector(R, -0.4).normalize(), k); b.point('lowerarm_r', 'hand_r', up.clone().multiplyScalar(-0.7 + w).addScaledVector(F, -0.6).addScaledVector(R, -0.3).normalize(), k); b.aimHeld('hand_r', F.clone().multiplyScalar(-0.9).addScaledVector(up, -0.22 + w).addScaledVector(R, -0.35), k); } // la hoja va baja y detrás
    }
    if (b.stepN !== this.stepN) { this.stepN = b.stepN; if (a.speed > 3 && a.dist(g.p) < 25) g.emit('foeStep', a.x, a.y, a.z, { vx: a.vx, vz: a.vz }); }
  }
  private cut(part: string, a: Actor, k = 1) {
    if (this.gone.has(part)) return; const r = () => (Math.random() - 0.5) * 6 * k; detach(this.body, part, this.keep, new T.Vector3(a.vx * 0.5 + r(), 4 + Math.random() * 4 * k, a.vz * 0.5 + r())); if (part === 'torso') return;
    this.gone.add(part); const n = LIMB[part], o = this.body.bone(n), s = new T.Mesh(new T.SphereGeometry(part[0] === 'l' ? 0.082 : 0.058, 12, 8), new T.MeshStandardMaterial({ color: 0x140805, emissive: LAVA, emissiveIntensity: 2.2 })); s.userData.stump = true; s.position.setFromMatrixPosition(this.body.A.bind.get(n)!); this.body.attach(o.parent!.name, s); o.scale.setScalar(0.0001);
  }
  update(a: Actor, g: Game, d: number) {
    const cold = a.frozen > 0; if (cold !== this.cold && !this.glassed) { this.cold = cold; ice(this.root, cold); }
    if (this.kind === 'lancero' && a.state === 'finished' && g.p.superN >= 1) for (const o of this.lance) { o.traverse(q => { q.visible = false; }); o.clear(); } // Dren ya la tiene
    for (const s of a.lost) this.cut(s, a);
    if (a.dead && !this.broken) { this.broken = true; if (a.cut) sliceFoe(this.root, a, m => m === this.src[0] ? this.keep.clay : m === this.src[1] ? this.keep.rag : m); else if (!this.glassed && a.glassy < 0.3) { for (const s in LIMB) this.cut(s, a, 1.5); this.cut('torso', a, 0.6); } }
    const duel = this.kind === 'espadachin', armed = duel || this.kind === 'lancero', mage = this.kind === 'brasero'; let jab = 0; if (this.off) this.off.visible = a.rage;
    const b = this.body, big = this.big, s = a.speed; let l: Mix[], rate = 14, hot = 0, nimble = armed && !a.lost.some(q => q[0] === 'l'), on = nimble && a.ground && !cold && a.state === 'idle', acc = 0, pitch = a.lost.some(q => q[0] === 'l') ? 0.3 + Math.sin(g.time * 7) * 0.1 : 0;
    if (nimble && d > 0) {
      const raw = wrap(Math.atan2(a.vx, a.vz) - a.yaw), ax = (a.vx - this.ov[0]) / d, az = (a.vz - this.ov[1]) / d, lx = a.yaw + this.rel; this.ov = [a.vx, a.vz]; if (on && s > 0.5) this.back = Math.abs(raw) > (this.back ? 1.5 : 1.95);
      const goal = on && s > 0.5 ? clamp(this.back ? wrap(raw - Math.PI) : raw, -1.2, 1.2) : 0; this.rel += (goal - this.rel) * (1 - Math.exp(-(on ? 9 : 18) * d)); acc = (ax * Math.sin(lx) + az * Math.cos(lx)) * 0.006;
      const side = on ? clamp(-(ax * Math.cos(lx) - az * Math.sin(lx)) * 0.012, -0.2, 0.2) : 0; this.bank += (side - this.bank) * (1 - Math.exp(-7 * d));
    }
    switch (a.state) {
      case 'dive': l = [{ n: 'Jump_Loop' }]; break;
      case 'stance': l = [{ n: 'Sword_Block', t: Math.min(0.3, a.t * 2) }]; rate = 20; pitch = 0.1; break;
      case 'wind': { const k = Math.min(1, a.t / a.windT); if (mage) { l = [{ n: a.atk === 'fan' ? 'OverhandThrow' : 'Spell_Simple_Idle_Loop', ...(a.atk === 'fan' ? { t: 0.05 + k * 0.3 } : {}) }]; rate = 12; pitch = -0.12; break; } if (a.atk === 'thrust') { l = [{ n: 'Sword_Regular_C', t: 0.1 + k * 0.4 }]; jab = -0.35 * k; rate = 24; break; } if (armed && a.atk !== 'leap' && a.atk !== 'throw' && a.atk !== 'grab') { l = [{ n: a.atk === 'iai' ? 'Sword_Regular_B' : a.atk === 'drop' ? 'NinjaJump_Idle_Loop' : a.chain % 2 ? 'Sword_Regular_B' : 'Sword_Regular_A', ...(a.atk === 'drop' ? {} : { t: 0.03 + k * 0.1 }) }]; pitch = a.atk === 'iai' ? 0.42 : 0.12; rate = 22; break; } }
        if (a.atk === 'leap') { l = [{ n: 'Crouch_Idle_Loop' }]; pitch = 0.25; rate = 12; break; } if (a.atk === 'throw' && !big) { l = [{ n: 'OverhandThrow', t: 0.05 + Math.min(1, a.t / a.windT) * 0.3 }]; rate = 12; break; } if (a.atk === 'grab') { l = [{ n: 'Melee_Hook', t: 0.02 + Math.min(1, a.t / a.windT) * 0.14 }]; pitch = -0.15; rate = 12; break; }
        l = [big ? { n: 'OverhandThrow', t: 0.02 + Math.min(1, a.t / a.windT) * 0.3 } : { n: 'Zombie_Scratch', t: 0.05 + Math.min(1, a.t / a.windT) * 0.42 }]; if (a.atk === 'lunge') pitch = 0.4; rate = 12; break;
      case 'hit': if (mage) { l = [{ n: 'OverhandThrow', t: 0.4 + a.t }]; rate = 30; break; } if (a.atk === 'thrust') { l = [{ n: 'Sword_Regular_C', t: 0.62 + a.t * 0.6 }]; jab = 0.5 * Math.max(0, 1 - a.t * 3); pitch = 0.18; rate = 44; break; } if (a.atk === 'charge') { l = b.gait(9.5, d); pitch = 0.5; rate = 20; break; }
        if (armed && a.atk !== 'leap' && a.atk !== 'throw' && a.atk !== 'grab') { l = a.atk === 'drop' && !a.landed ? [{ n: 'NinjaJump_Idle_Loop' }] : a.atk === 'drop' ? [{ n: 'Sword_Attack', t: 0.42 + (a.t - 0.3) * 0.6 }] : [{ n: a.atk === 'iai' || a.chain % 2 ? 'Sword_Regular_B' : 'Sword_Regular_A', t: 0.18 + Math.min(0.28, a.t * 1.5) }]; pitch = a.atk === 'iai' ? 0.35 : 0.12; rate = 46; break; }
        if (a.atk === 'leap') { l = a.landed ? [{ n: 'Sword_Attack', t: 0.44 + (a.t - 0.2) * 0.8 }] : [{ n: 'Jump_Loop' }]; pitch = a.landed ? 0.3 : 0.1; rate = 30; break; } if (a.atk === 'throw' && !big) { l = [{ n: 'OverhandThrow', t: 0.4 + a.t }]; rate = 36; break; } if (a.atk === 'grab') { l = [{ n: 'Melee_Hook', t: 0.2 + a.t * 0.9 }]; pitch = 0.3; rate = 36; break; }
        l = [big ? { n: 'OverhandThrow', t: 0.36 + a.t * 0.9 } : { n: 'Zombie_Scratch', t: 0.5 + a.t * 1.5 }]; rate = 36; break;
      case 'hurt': if (a.launched) { l = [{ n: 'Hit_Knockback', t: clamp(0.2 - a.vy * 0.008, 0.12, 0.28) }]; pitch = -0.25; } else l = [{ n: a.hitN % 2 ? 'Hit_Chest' : 'Hit_Head', t: Math.min(0.3, a.t * 0.75) }]; rate = 32; break;
      case 'down': l = a.t < 0.62 ? [{ n: 'Hit_Knockback', t: 0.32 + a.t * 0.8 }] : [{ n: 'LayToIdle', t: (a.t - 0.62) * 2.3 }]; rate = 20; break;
      case 'evade': l = [{ n: 'NinjaJump_Idle_Loop' }]; pitch = -0.2; rate = 24; break;
      case 'finished': { const q = foePose(a, g.p); l = q.list; rate = q.rate; pitch = q.pitch; hot = q.heat; break; }
      case 'dazed': l = [{ n: 'Zombie_Idle_Loop', speed: 1.8 }]; pitch = 0.18 + Math.sin(g.time * 4) * 0.06; break;
      default: if (nimble) { const f = this.back ? -1 : 1; l = b.gait(s * f, d, undefined, undefined, true); pitch = f * 0.15 * clamp((s - 2.5) / 3, 0, 1) + clamp(acc, -0.14, 0.14); } else l = big || armed || mage ? b.gait(s, d) : b.gait(s, d, 'Zombie_Idle_Loop', 'Zombie_Walk_Fwd_Loop'); if (!a.ground) l = [{ n: 'Jump_Loop' }];
    }
    if (this.rig && ['wind', 'hit', 'stance', 'idle'].includes(a.state)) { const q = this.rig.clip(a, s, d); l = q.l; pitch = q.pitch; rate = 12; }
    if (!cold) b.mix(l, a.state === 'finished' && a.glassy > 0.3 ? 0 : d, rate); this.root.position.set(a.x + a.fx * jab, a.y, a.z + a.fz * jab); this.root.rotation.y = a.yaw + this.rel; b.tilt.rotation.z = this.bank; b.tilt.position.x = -0.95 * Math.sin(this.bank); b.tilt.rotation.y = a.atk === 'spin' && a.state === 'hit' ? Math.min(1, a.t / 0.42) * 12.566 : a.atk === 'sweep' && a.state === 'hit' ? Math.min(1, a.t / 0.26) * 6.2832 : 0; b.tilt.rotation.x += (pitch - b.tilt.rotation.x) * (1 - Math.exp(-12 * d)); this.root.visible = !a.dead; if (nimble && !cold && !this.glassed && !a.dead) this.march(a, g, d, on); if (duel && !a.dead && a.dist(g.p) < 40) this.drape(d); if (this.rig && !a.dead && !cold) this.rig.update(a, g, d);
    if (a.glassy > 0.3 && !this.glassed) { this.glassed = true; glassify(this.root); }
    if (!this.glassed) this.flash(a.flash, a.burn, a.state === 'wind' ? (a.atk === 'grab' ? 7 : 3) + Math.sin(g.time * 40) : hot > 1 ? hot : a.state === 'stance' ? 5 : a.rage ? 2.2 : 1); this.bar.set(a, this.root); if (duel || this.rig) this.bar.g.visible = false;
  }
  dispose() { this.bar.g.removeFromParent(); }
}
class Bars {
  g = new T.Group(); private a: T.Mesh; private b: T.Mesh; private bg: T.Mesh;
  constructor() { const mk = (c: number, h: number, o = 1, z = 21) => { const q = new T.PlaneGeometry(1, h); q.translate(0.5, 0, 0); const m = new T.Mesh(q, new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, opacity: o, fog: false })); m.renderOrder = z; this.g.add(m); return m; }; this.bg = mk(0, 0.075, 0.55, 20); this.a = mk(0xff6a3c, 0.05); this.b = mk(0x8fdcff, 0.035); }
  set(a: Actor, root: T.Object3D) {
    if (!this.g.parent && root.parent) root.parent.add(this.g); const w = 0.45 + a.w * 0.5; this.g.visible = !a.dead && a.active && a.state !== 'finished' && (a.hp < a.max || a.guard < a.guardMax);
    this.g.position.set(a.x, a.y + a.h + 0.25, a.z); this.g.quaternion.copy(billboard); this.bg.position.x = this.a.position.x = this.b.position.x = -w / 2; this.bg.scale.x = w; this.a.scale.x = Math.max(0.001, w * a.hp / a.max); this.b.visible = a.guard > 0; this.b.position.y = 0.065; this.b.scale.x = Math.max(0.001, w * a.guard / (a.guardMax || 1));
  }
}

// ───────────── Polilla de Hollín ─────────────
class MothView implements View {
  root = new T.Group(); private in = new T.Group(); private wings: T.Group[] = []; private flash: ReturnType<typeof tint>; private bar = new Bars(); private glassed = false; private cold = false; private split = false;
  constructor() {
    this.root.add(this.in); this.in.rotation.y = -Math.PI / 2; const m = new T.MeshStandardMaterial({ color: 0x2a2530, roughness: 1, emissive: 0xff7a2a, emissiveIntensity: 1.4, emissiveMap: cracks(6, 4, 55) });
    add(join(at(limb(0.5, 0.17, 0.06), 0, 0.15, 0, 0, 0, -0.7), at(new T.SphereGeometry(0.15, 12, 10), 0.16, 0.3, 0), at(new T.ConeGeometry(0.012, 0.4, 4), 0.3, 0.52, 0.07, 0.2, 0, -0.6), at(new T.ConeGeometry(0.012, 0.4, 4), 0.3, 0.52, -0.07, -0.2, 0, -0.6)), m, this.in);
    add(join(at(new T.SphereGeometry(0.045, 8, 8), 0.27, 0.33, 0.07), at(new T.SphereGeometry(0.045, 8, 8), 0.27, 0.33, -0.07)), new T.MeshStandardMaterial({ color: 0, emissive: 0xffa040, emissiveIntensity: 3 }), this.in);
    const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.3, 0.9, 1.1, 1.2, 1.25, 0.8); s.bezierCurveTo(1.2, 0.3, 0.8, 0.1, 0.9, -0.25); s.bezierCurveTo(0.7, -0.6, 0.2, -0.4, 0, 0); const wg = new T.ShapeGeometry(s, 10); wg.rotateY(-Math.PI / 2);
    const wm = new T.MeshStandardMaterial({ color: 0x4a3f4a, roughness: 0.9, side: T.DoubleSide, emissive: 0xff6a20, emissiveIntensity: 1, emissiveMap: cracks(7, 3, 12) });
    for (const k of [1, -1]) { const g = new T.Group(); g.position.set(-0.02, 0.22, k * 0.08); const o = add(wg, wm, g); o.scale.z = k; this.in.add(g); this.wings.push(g); } this.flash = tint(this.root);
  }
  update(a: Actor, g: Game, d: number) {
    const f = a.state === 'hurt' || a.state === 'down' ? 26 : 13, cold = a.frozen > 0; if (a.dead && a.cut && !this.split) { this.split = true; sliceFoe(this.root, a); } if (cold !== this.cold && !this.glassed) { this.cold = cold; ice(this.root, cold); } if (!cold) this.wings.forEach((w, i) => w.rotation.x = (i ? -1 : 1) * (0.5 + Math.sin(g.time * f + a.id) * 0.75)); this.root.position.set(a.x, a.y + 0.2, a.z); this.root.visible = !a.dead; this.root.rotation.y = a.yaw; this.in.rotation.z = a.state === 'hurt' ? this.in.rotation.z + d * 9 : a.state === 'down' || a.state === 'dazed' ? 1.4 : a.state === 'dive' ? -0.9 : a.state === 'finished' ? 0.25 + Math.sin(g.time * 45) * 0.12 : 0;
    ['wingL', 'wingR'].forEach((s, i) => { const w = this.wings[i]; if (!a.lost.includes(s) || !w.visible) return; w.updateWorldMatrix(true, false); const c = w.clone(), q = new T.Group(); w.matrixWorld.decompose(q.position, q.quaternion, q.scale); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.setScalar(1); q.add(c); w.visible = false; pieces.add(q, [], new T.Vector3((i ? -1 : 1) * a.fz * 2.4, 3.4, (i ? 1 : -1) * a.fx * 2.4), 7); });
    if (a.glassy > 0.3 && !this.glassed) { this.glassed = true; glassify(this.root); } if (!this.glassed) this.flash(a.flash, a.burn, a.state === 'wind' ? 4 : 1); this.bar.set(a, this.root);
  }
  dispose() { this.bar.g.removeFromParent(); }
}

// ───────────── Madre Escoria ─────────────
class BossView implements View {
  root = new T.Group(); private body = new T.Group(); private head = new T.Group(); private hands: T.Group[] = []; private arms: T.Mesh[][] = []; private flash: ReturnType<typeof tint>; private glassed = false; private bow = 0; private core: T.Mesh;
  constructor() {
    const rock = new T.MeshStandardMaterial({ color: 0x3a2f2b, roughness: 0.8, emissive: LAVA, emissiveIntensity: 1.15, emissiveMap: cracks(9, 5, 101), bumpMap: weave(0), bumpScale: 4 }), slag = std(0x221b1b, 0.4, { metalness: 0.5, bumpMap: weave(0), bumpScale: 4 }); this.root.add(this.body);
    add(boulder(1, 14).scale(2.3, 1.8, 1.8).translate(0, 0.6, 0), rock, this.body); add(boulder(4, 14).scale(1.95, 1.85, 1.45).translate(0, 2.8, 0), rock, this.body); for (const s of [-1, 1]) add(boulder(7 + s, 8).scale(0.95, 0.85, 0.95).translate(s * 1.9, 3.7, 0), slag, this.body);
    const ribs: T.BufferGeometry[] = []; for (let i = 0; i < 4; i++) { const t = new T.TorusGeometry(1.35 - i * 0.12, 0.1, 8, 20, Math.PI); t.rotateX(Math.PI / 2); t.translate(0, 1.9 + i * 0.5, 0.6); ribs.push(t); } add(join(...ribs), slag, this.body);
    this.core = add(new T.SphereGeometry(0.72, 24, 18).translate(0, 2.7, 1.0), new T.MeshStandardMaterial({ color: 0, emissive: 0xff8a2a, emissiveIntensity: 3 }), this.body);
    this.head.position.set(0, 4.4, 0.2); this.body.add(this.head); add(boulder(9, 10).scale(0.62, 0.88, 0.66).translate(0, 0.62, 0), rock, this.head); add(lathe([[0.42, 0], [0.5, 0.3], [0.62, 0.62], [0.7, 0.66], [0.55, 0.6], [0.4, 0.2]], 18).translate(0, 1.0, 0), slag, this.head);
    const sp: T.BufferGeometry[] = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; sp.push(at(new T.ConeGeometry(0.1, 0.7 + (i % 3) * 0.35, 6), Math.cos(a) * 0.62, 1.9 + (i % 3) * 0.15, Math.sin(a) * 0.62, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35)); } add(join(...sp), slag, this.head);
    add(join(at(new T.SphereGeometry(0.1, 10, 8).scale(1.7, 0.6, 1), -0.24, 0.72, 0.6, 0, 0, -0.35), at(new T.SphereGeometry(0.1, 10, 8).scale(1.7, 0.6, 1), 0.24, 0.72, 0.6, 0, 0, 0.35), at(new T.SphereGeometry(0.16, 10, 8).scale(1.5, 0.45, 1), 0, 0.3, 0.56)), new T.MeshStandardMaterial({ color: 0, emissive: 0xffd27a, emissiveIntensity: 4 }), this.head);
    for (let i = 0; i < 2; i++) { const h = new T.Group(); add(boulder(3 + i, 8).scale(1.05, 0.85, 0.95), rock, h); for (let f = 0; f < 4; f++) add(limb(0.75, 0.24, 0.13).rotateX(-0.9).translate((f - 1.5) * 0.45, -0.25, 0.6), slag, h); this.root.add(h); this.hands.push(h); const seg: T.Mesh[] = []; for (let n = 0; n < 7; n++) seg.push(add(boulder(n + i * 9, 5).scale(0.56 - n * 0.02, 0.5, 0.52), n % 2 ? slag : rock, this.root)); this.arms.push(seg); }
    this.flash = tint(this.root);
  }
  update(a: Actor, g: Game, d: number) {
    const b = a as Boss; this.root.visible = b.state !== 'dormant' && !b.dead; const weak = ['stagger', 'dazed', 'finished'].includes(b.state), live = b.glassy > 0.3 ? 0 : 1; this.bow += ((weak ? 1 : 0) - this.bow) * Math.min(1, 6 * d);
    this.body.position.set(b.x, b.y - b.sink, b.z); this.body.rotation.order = 'YXZ'; this.body.rotation.set(this.bow * 0.32, b.yaw, Math.sin(g.time * 1.3) * 0.03 * live); this.body.scale.y = 1 - this.bow * 0.16; this.head.rotation.x = this.bow * 0.5 + (b.state === 'roar' || b.state === 'intro' ? -0.5 : 0); this.head.rotation.y = Math.sin(g.time * 0.9) * 0.15 * live; this.core.scale.setScalar(1 + Math.sin(g.time * 6) * 0.04);
    this.hands.forEach((h, i) => { const p = b.hands[i], k = (i ? 1 : -1) * 1.9; h.position.set(p.x, p.y, p.z); h.rotation.y = b.yaw; h.visible = b.sink < 6.5; const sx = b.x - b.fz * k, sy = b.y + 3.7 * this.body.scale.y - b.sink, sz = b.z + b.fx * k; this.arms[i].forEach((m, n) => { const q = (n + 0.5) / 7; m.position.set(sx + (p.x - sx) * q, sy + (p.y - sy) * q + Math.sin(q * Math.PI) * 1.4, sz + (p.z - sz) * q); m.visible = h.visible; }); });
    if (b.glassy > 0.3 && !this.glassed) { this.glassed = true; glassify(this.root); } if (!this.glassed) this.flash(b.flash, 0, (0.8 + b.phase * 0.35) * (weak ? 0.35 : 1) * (['slam', 'sweep', 'roar'].includes(b.state) ? 1.8 : 1));
  }
  dispose() {}
}
export const makeView = (k: string, A: Anim): View => k === 'dren' ? new DrenView(A) : k === 'polilla' ? new MothView() : k === 'madre' ? new BossView() : new FoeView(k, A);
