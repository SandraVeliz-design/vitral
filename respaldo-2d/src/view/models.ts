import * as T from 'three';
import { ANIM, POSES, P, Rig, at, join, lathe, limb, mix, run, sample, type Pose } from './rig';
import type { Actor } from '../sim/actor';
import type { Boss } from '../sim/boss';
import type { Game, Player } from '../sim/game';

const rnd = (a = 1, b = 0) => b + Math.random() * (a - b);
/** Textura de grietas luminosas dibujada por código. */
export function cracks(n: number, w: number, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const go = (x: number, y: number, a: number, l: number, k: number) => {
    for (let i = 0; i < l; i++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9;
      g.lineWidth = k * (1 - i / l) + 0.6; g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 5;
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (r() - 0.5) * 1.3;
      if (r() < 0.16 && k > 1) go(x, y, a + (r() < 0.5 ? 1 : -1), l * 0.5, k * 0.6);
    }
  };
  for (let i = 0; i < n; i++) go(r() * 256, r() * 256, r() * 6.3, 16, w);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
export const TEAL = new T.Color(0x35f2d0), GOLD = new T.Color(0xffc04a), LAVA = new T.Color(0xff5a14);
const std = (color: number, rough = 0.8, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color, roughness: rough, ...o });
export const glassMat = () => new T.MeshPhysicalMaterial({ color: 0x8ff5e4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.62, emissive: 0x0d6a5c, emissiveIntensity: 0.7, clearcoat: 1, side: T.DoubleSide });

export interface View { root: T.Object3D; update(a: Actor, g: Game, d: number): void; dispose(): void }

function tint(root: T.Object3D) {
  const ms: { m: T.MeshStandardMaterial; e: T.Color; i: number }[] = [];
  root.traverse(o => { const m = (o as T.Mesh).material as T.MeshStandardMaterial; if (m && m.emissive && !ms.some(k => k.m === m)) ms.push({ m, e: m.emissive.clone(), i: m.emissiveIntensity }); });
  const W = new T.Color(0xffffff), F = new T.Color(0x18b89c);
  return (flash: number, burn: number, pulse = 1) => { for (const k of ms) { if (flash > 0) { k.m.emissive.copy(W); k.m.emissiveIntensity = k.m.emissiveMap ? 2.2 : 0.35; } else if (burn > 0 && !k.m.emissiveMap) { k.m.emissive.copy(F); k.m.emissiveIntensity = 0.5; } else { k.m.emissive.copy(k.e); k.m.emissiveIntensity = k.i * pulse; } } };
}
function glassify(root: T.Object3D) { const g = glassMat(); root.traverse(o => { const m = o as T.Mesh; if (m.isMesh) m.material = g; }); }

// ───────────── Dren Askar ─────────────
export class DrenView implements View {
  rig: Rig; root: T.Group; phase = 0; private flash: ReturnType<typeof tint>; private tails: T.Group[] = []; private apron: T.Group; private hair: T.Group;
  glow: T.MeshStandardMaterial;
  constructor() {
    const leather = std(0x4a2c1a, 0.62), dark = std(0x23262c, 0.85), skin = std(0xb98463, 0.6), shirt = std(0x6d675c, 0.95), boot = std(0x1c1512, 0.5);
    this.glow = new T.MeshStandardMaterial({ color: 0x07090b, roughness: 0.12, metalness: 0.35, emissive: TEAL, emissiveIntensity: 2.4, emissiveMap: cracks(9, 5, 77) });
    this.rig = new Rig({ body: shirt, legs: dark, armF: this.glow, armB: skin, head: skin, foot: boot, bulk: 1.08 });
    const r = this.rig; this.root = r.root;
    const add = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, m); o.castShadow = true; p.add(o); return o; };
    // Hombrera de esquirlas
    const sh: T.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) sh.push(at(new T.ConeGeometry(0.035, 0.17 + (i % 3) * 0.05, 4), -0.06 + i * 0.022, 0.07, 0.02 + (i % 2) * 0.03, 0.5, i, 0.9 - i * 0.3));
    add(join(...sh), this.glow, r.arm[0].s);
    // Peto y delantal
    const bib = lathe([[0.15, 0.02], [0.142, 0.16], [0.178, 0.34], [0.17, 0.42]], 16); bib.scale(0.86, 1, 1.16);
    leather.side = T.DoubleSide; add(bib, leather, r.torso);
    add(at(new T.TorusGeometry(0.15, 0.022, 6, 20), 0, 0.0, 0, Math.PI / 2), boot, r.torso).scale.set(0.86, 1.2, 1.2);
    add(join(at(new T.BoxGeometry(0.02, 0.44, 0.035), 0.0, 0.3, 0.1, 0.25), at(new T.BoxGeometry(0.3, 0.03, 0.035), 0, 0.47, 0.13, 0, 0, 0.1)), boot, r.torso);
    // Frascos de vidrio en el cinturón
    for (let i = 0; i < 3; i++) add(at(lathe([[0.001, -0.06], [0.026, -0.05], [0.026, 0], [0.01, 0.02], [0.012, 0.04]], 8), 0.06 - i * 0.07, -0.05, 0.19), new T.MeshStandardMaterial({ color: 0x113, emissive: i === 1 ? GOLD : TEAL, emissiveIntensity: 1.6, roughness: 0.1 }), r.torso);
    this.apron = new T.Group(); this.apron.position.set(0.07, -0.03, 0); r.hips.add(this.apron);
    const ap = new T.CylinderGeometry(0.15, 0.2, 0.52, 12, 4, true, 0.35, Math.PI - 0.7); ap.translate(-0.06, -0.26, 0); add(ap, leather, this.apron);
    for (const z of [-0.07, 0.07]) { const g = new T.Group(); g.position.set(-0.13, 0, z); const s = new T.BoxGeometry(0.012, 0.6, 0.075, 1, 6, 1); s.translate(0, -0.3, 0); add(s, std(0x7a1f18, 0.9), g); r.hips.add(g); this.tails.push(g); }
    // Cabello gris corto y barba
    this.hair = new T.Group(); r.headG.add(this.hair);
    const hm = std(0x9aa0a6, 0.7), hs: T.BufferGeometry[] = [];
    const cap = new T.SphereGeometry(0.122, 16, 10, 0, 6.3, 0, 1.5); cap.scale(0.98, 1.12, 0.9); cap.rotateZ(0.42); cap.translate(-0.004, 0.135, 0); hs.push(cap);
    for (let i = 0; i < 22; i++) { const a = i / 22 * 6.28, k = i % 3; hs.push(at(new T.ConeGeometry(0.028, 0.1 + k * 0.025, 5), -0.05 - k * 0.022 + Math.cos(a) * 0.04, 0.21 - k * 0.045, Math.sin(a) * 0.075, 0, 0, 1.0 + k * 0.35)); }
    hs.push(at(new T.SphereGeometry(0.07, 10, 8), 0.055, 0.032, 0)); add(join(...hs), hm, this.hair);
    add(join(at(new T.SphereGeometry(0.012, 6, 6), 0.108, 0.135, 0.036), at(new T.SphereGeometry(0.012, 6, 6), 0.108, 0.135, -0.036)), new T.MeshStandardMaterial({ color: 0, emissive: TEAL, emissiveIntensity: 3 }), r.headG);
    this.flash = tint(this.root);
  }
  show(d: number, time: number) { this.rig.apply(P({ lean: 3 + Math.sin(time * 1.6) * 1.5, sF: 48 + Math.sin(time) * 4, eF: 88, sB: -6, eB: 24, lF: 12, kF: -8, lB: -12, kB: -4 }), 1, d, 8); this.cloth(d, time, 0, 0); this.glow.emissiveIntensity = 2.6 + Math.sin(time * 3) * 0.6; }
  private cloth(d: number, time: number, vx: number, vy: number) {
    const s = Math.min(1, Math.abs(vx) / 9), k = 1 - Math.exp(-10 * d);
    this.tails.forEach((g, i) => { const a = -0.08 - s * 1.0 + Math.sin(time * 9 + i * 2) * 0.12 * (0.3 + s) + Math.max(-1.4, Math.min(0.2, vy * 0.06)); g.rotation.z += (a - g.rotation.z) * k; });
    const f = Math.max(0, this.rig.pose.lF, this.rig.pose.lB) * Math.PI / 180 * 0.75; this.apron.rotation.z += (f - this.apron.rotation.z) * k * 1.6;
  }
  update(a: Actor, g: Game, d: number) {
    const p = a as Player, r = this.rig;
    let pose: Pose, rate = 24, air = !p.ground;
    const live = g.flames.length > 0;
    switch (p.state) {
      case 'move': pose = sample(ANIM[p.moveId] ?? ANIM.l1, Math.min(1, p.t / p.move_!.dur)); rate = 60; break;
      case 'dodge': pose = POSES.dodge; rate = 40; break;
      case 'guard': pose = POSES.guard; rate = 45; break;
      case 'zip': pose = POSES.zip; rate = 40; break;
      case 'dive': pose = POSES.dive; rate = 40; break;
      case 'land': pose = POSES.crouch; rate = 40; break;
      case 'hurt': pose = POSES.hurt; rate = 40; break;
      case 'dead': pose = p.t < 0.3 ? POSES.hurt : POSES.down; rate = 9; break;
      case 'super': pose = p.superN % 2 ? ANIM.a1[1][1] : ANIM.ah[1][1]; rate = 60; break;
      case 'finish': pose = p.t < 1.2 ? POSES.finish : POSES.raise; rate = 18; break;
      default:
        if (air) pose = p.vy > 1 ? POSES.jump : POSES.fall;
        else if (g.input.held.has('down') && Math.abs(p.vx) < 2) pose = POSES.crouch;
        else { const s = Math.min(1, Math.abs(p.vx) / 8); this.phase += d * (3 + s * 10.5); pose = run(this.phase, s); if (s < 0.1) pose = P({ lean: 7 + Math.sin(g.time * 2.4) * 1.5, sF: 28 + Math.sin(g.time * 2.4) * 3 }); }
        if (live) { const an = Math.atan2(g.input.aim.y - p.y - 1.3, (g.input.aim.x - p.x) * p.face) * 180 / Math.PI; pose = { ...pose, sF: Math.max(-60, Math.min(190, an + 90 + pose.lean)), eF: 6 }; }
    }
    // Un giro completo termina en la misma pose: se normaliza sin deshacerlo.
    for (const k of ['spin', 'twist'] as const) if (r.pose[k] > 200 && pose[k] < 60) r.pose[k] -= 360;
    r.apply(pose, p.face, d, rate, !air);
    this.root.position.set(p.x, p.y, 0);
    this.cloth(d, g.time, p.vx, p.vy);
    this.flash(p.flash, 0, 0.8 + p.energy / 100 + (live ? 1.3 : 0) + Math.sin(g.time * 5) * 0.15);
    this.root.visible = !(p.inv > 0 && p.state === 'idle' && p.flash <= 0 && Math.floor(g.time * 24) % 3 === 0);
  }
  dispose() {}
}

// ───────────── Huecos y Coloso ─────────────
class FoeView implements View {
  rig: Rig; root: T.Group; phase = Math.random() * 6; private flash: ReturnType<typeof tint>; private glassed = false; private bar: T.Mesh; private gbar: T.Mesh;
  constructor(kind: string) {
    const big = kind === 'coloso';
    const clay = new T.MeshStandardMaterial({ color: big ? 0xb9b4ac : 0x3b3330, roughness: big ? 0.45 : 0.9, emissive: big ? 0x5fd0ff : GOLD, emissiveIntensity: big ? 0.9 : 1.8, emissiveMap: cracks(big ? 5 : 8, big ? 3 : 4, big ? 9 : 31), flatShading: big });
    this.rig = new Rig({ body: clay, legs: clay, armF: clay, armB: clay, head: clay, foot: clay, bulk: big ? 1.55 : 0.86, scale: big ? 1.68 : 1 });
    const add = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, m); o.castShadow = true; p.add(o); };
    if (big) {
      for (const i of [0, 1]) { const k: T.BufferGeometry[] = []; for (let n = 0; n < 7; n++) k.push(at(new T.OctahedronGeometry(rnd(0.15, 0.08)), rnd(0.1, -0.1), rnd(0.14, -0.04), rnd(0.08, -0.08), rnd(3), rnd(3), 0).scale(1, 1.4, 1)); add(join(...k), clay, this.rig.arm[i].s); add(at(new T.DodecahedronGeometry(0.17), 0, -0.34, 0), clay, this.rig.arm[i].e); }
      const b: T.BufferGeometry[] = []; for (let n = 0; n < 9; n++) b.push(at(new T.ConeGeometry(0.06, rnd(0.45, 0.2), 5), -0.12, 0.2 + n * 0.035, rnd(0.18, -0.18), 0, 0, 1.1)); add(join(...b), clay, this.rig.torso);
    } else {
      // Máscara partida y brazo de cuchilla
      const mk = new T.SphereGeometry(0.128, 14, 10, -0.9, 1.8, 0.6, 1.7); mk.rotateY(Math.PI); mk.translate(0.015, 0.11, 0);
      add(mk, std(0xcfc4ae, 0.5, { side: T.DoubleSide }), this.rig.headG);
      add(join(at(new T.ConeGeometry(0.05, 0.62, 4).scale(1, 1, 0.3), 0.02, -0.6, 0, Math.PI)), std(0x2a2422, 0.3, { metalness: 0.5 }), this.rig.arm[0].e);
      add(at(new T.CylinderGeometry(0.13, 0.24, 0.46, 9, 1, true), 0, -0.18, 0), std(0x2c211b, 1, { side: T.DoubleSide }), this.rig.hips);
    }
    this.root = this.rig.root; this.flash = tint(this.root);
    [this.bar, this.gbar] = bars();
  }
  update(a: Actor, g: Game, d: number) {
    let pose: Pose, rate = 16;
    const big = a.kind === 'coloso';
    switch (a.state) {
      case 'wind': pose = big ? P({ lean: -16, sF: 185, eF: 20, sB: 180, eB: 20 }) : P({ lean: -8, sF: 170, eF: 50, twist: -40, lF: 30, lB: -24 }); rate = 9; break;
      case 'hit': pose = big ? P({ lean: 46, sF: 50, eF: 0, sB: 50, eB: 0, lF: 56, kF: -60, lB: -34 }) : P({ lean: 28, sF: 50, eF: 0, sB: -50, lF: 48, kF: -44, lB: -40, twist: 40 }); rate = 40; break;
      case 'hurt': pose = a.launched ? P({ ...POSES.tumble, spin: Math.max(-60, Math.min(70, 40 - a.vy * 3)) }) : POSES.hurt; rate = 30; break;
      case 'down': pose = POSES.down; rate = 20; break;
      case 'dazed': case 'finished': pose = P({ ...POSES.dazed, lean: 24 + Math.sin(g.time * 5) * 5 }); break;
      default: { const s = Math.min(1, Math.abs(a.vx) / (big ? 3 : 4.6)); this.phase += d * (2 + s * (big ? 4 : 8)); pose = mix(run(this.phase, s * 0.8), P({ lean: 18, sF: 40 + Math.sin(this.phase) * 8, eF: 30, sB: 20, eB: 20 }), 0.45); }
    }
    this.rig.apply(pose, a.face, a.state === 'finished' && a.glassy > 0.3 ? 0 : d, rate, a.ground);
    this.root.position.set(a.x, a.y, 0);
    this.root.visible = !a.dead;
    if (a.glassy > 0.3 && !this.glassed) { this.glassed = true; glassify(this.root); }
    if (!this.glassed) this.flash(a.flash, a.burn, a.state === 'wind' ? 3 + Math.sin(g.time * 40) : 1);
    placeBars(this.bar, this.gbar, a, this.root);
  }
  dispose() { this.bar.removeFromParent(); this.gbar.removeFromParent(); }
}
function bars(): [T.Mesh, T.Mesh] {
  const mk = (c: number) => { const g = new T.PlaneGeometry(1, 0.055); g.translate(0.5, 0, 0); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false })); m.renderOrder = 20; return m; };
  return [mk(0xff6a3c), mk(0x8fdcff)];
}
function placeBars(b: T.Mesh, g: T.Mesh, a: Actor, root: T.Object3D) {
  if (!b.parent && root.parent) root.parent.add(b, g);
  const w = 0.5 + a.w * 0.6, on = !a.dead && a.active && a.state !== 'finished' && (a.hp < a.max || a.guard < a.guardMax);
  b.visible = on; g.visible = on && a.guard > 0;
  b.position.set(a.x - w / 2, a.y + a.h + 0.35, 0.6); b.scale.x = Math.max(0.001, w * a.hp / a.max);
  g.position.set(a.x - w / 2, a.y + a.h + 0.44, 0.6); g.scale.x = Math.max(0.001, w * a.guard / (a.guardMax || 1));
}

// ───────────── Polilla de Hollín ─────────────
class MothView implements View {
  root = new T.Group(); private wings: T.Group[] = []; private flash: ReturnType<typeof tint>; private bar: T.Mesh; private gbar: T.Mesh; private glassed = false;
  constructor() {
    const m = new T.MeshStandardMaterial({ color: 0x2a2530, roughness: 1, emissive: 0xff7a2a, emissiveIntensity: 1.6, emissiveMap: cracks(6, 4, 55) });
    const add = (g: T.BufferGeometry, mt: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, mt); o.castShadow = true; p.add(o); };
    add(join(at(limb(0.5, 0.17, 0.06), 0, 0.15, 0, 0, 0, -0.7), at(new T.SphereGeometry(0.15, 12, 10), 0.16, 0.3, 0), at(new T.ConeGeometry(0.012, 0.4, 4), 0.3, 0.52, 0.07, 0.2, 0, -0.6), at(new T.ConeGeometry(0.012, 0.4, 4), 0.3, 0.52, -0.07, -0.2, 0, -0.6)), m, this.root);
    add(join(at(new T.SphereGeometry(0.045, 8, 8), 0.27, 0.33, 0.07), at(new T.SphereGeometry(0.045, 8, 8), 0.27, 0.33, -0.07)), new T.MeshStandardMaterial({ color: 0, emissive: 0xffa040, emissiveIntensity: 3 }), this.root);
    const s = new T.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.3, 0.9, 1.1, 1.2, 1.25, 0.8); s.bezierCurveTo(1.2, 0.3, 0.8, 0.1, 0.9, -0.25); s.bezierCurveTo(0.7, -0.6, 0.2, -0.4, 0, 0);
    const wg = new T.ShapeGeometry(s, 10); wg.rotateY(-Math.PI / 2);
    const wm = new T.MeshStandardMaterial({ color: 0x4a3f4a, roughness: 0.9, side: T.DoubleSide, transparent: true, opacity: 0.92, emissive: 0xff6a20, emissiveIntensity: 1.2, emissiveMap: cracks(7, 3, 12) });
    for (const k of [1, -1]) { const g = new T.Group(); g.position.set(-0.02, 0.22, k * 0.08); const o = new T.Mesh(wg, wm); o.scale.z = k; o.castShadow = true; g.add(o); this.root.add(g); this.wings.push(g); }
    this.flash = tint(this.root); [this.bar, this.gbar] = bars();
  }
  update(a: Actor, g: Game, d: number) {
    const f = a.state === 'hurt' || a.state === 'down' ? 26 : 13;
    this.wings.forEach((w, i) => w.rotation.x = (i ? -1 : 1) * (0.5 + Math.sin(g.time * f + a.id) * 0.75));
    this.root.position.set(a.x, a.y + 0.2, 0); this.root.visible = !a.dead;
    const goal = a.face > 0 ? -0.7 : Math.PI + 0.7; this.root.rotation.y += (goal - this.root.rotation.y) * Math.min(1, 9 * d);
    this.root.rotation.z = a.state === 'hurt' ? this.root.rotation.z + d * 9 : a.state === 'down' ? 1.4 : a.vx * 0.03;
    if (a.glassy > 0.3 && !this.glassed) { this.glassed = true; glassify(this.root); }
    if (!this.glassed) this.flash(a.flash, a.burn, a.state === 'wind' ? 4 : 1);
    placeBars(this.bar, this.gbar, a, this.root);
  }
  dispose() { this.bar.removeFromParent(); this.gbar.removeFromParent(); }
}

// ───────────── Madre Escoria ─────────────
class BossView implements View {
  root = new T.Group(); private body = new T.Group(); private head = new T.Group(); private hands: T.Group[] = []; private arms: T.Mesh[][] = []; private flash: ReturnType<typeof tint>; private glassed = false; private bow = 0; private core: T.Mesh; private rock: T.MeshStandardMaterial;
  constructor() {
    this.rock = new T.MeshStandardMaterial({ color: 0x2b2422, roughness: 0.75, emissive: LAVA, emissiveIntensity: 2.2, emissiveMap: cracks(11, 6, 101), flatShading: true });
    const slag = std(0x191415, 0.35, { metalness: 0.5, flatShading: true });
    const add = (g: T.BufferGeometry, m: T.Material, p: T.Object3D) => { const o = new T.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };
    const lump = (r: number, k = 0.22) => { const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (Math.sin(x * 4 / r + r) * Math.cos(y * 3.4 / r) + Math.sin(z * 5 / r) * 0.5); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g; };
    this.root.add(this.body);
    add(lump(2.2).scale(1.05, 0.8, 0.8).translate(0, 0.6, 0), this.rock, this.body);
    add(lump(1.7).scale(1.15, 1.1, 0.85).translate(0, 2.8, 0), this.rock, this.body);
    for (const s of [-1, 1]) add(lump(0.95, 0.3).translate(s * 1.9, 3.7, 0), slag, this.body);
    // Costillas de hierro alrededor del crisol
    const ribs: T.BufferGeometry[] = []; for (let i = 0; i < 4; i++) { const t = new T.TorusGeometry(1.35 - i * 0.12, 0.1, 6, 14, Math.PI); t.rotateX(Math.PI / 2); t.translate(0, 1.9 + i * 0.5, 0.55); ribs.push(t); } add(join(...ribs), slag, this.body);
    this.core = add(new T.SphereGeometry(0.72, 20, 16).translate(0, 2.7, 0.95), new T.MeshStandardMaterial({ color: 0, emissive: 0xff8a2a, emissiveIntensity: 3.4 }), this.body);
    this.head.position.set(0, 4.4, 0.2); this.body.add(this.head);
    add(lump(0.72, 0.15).scale(0.85, 1.2, 0.9).translate(0, 0.62, 0), this.rock, this.head);
    add(lathe([[0.42, 0], [0.5, 0.3], [0.62, 0.62], [0.7, 0.66], [0.55, 0.6], [0.4, 0.2]], 9).translate(0, 1.0, 0), slag, this.head);
    const sp: T.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; sp.push(at(new T.ConeGeometry(0.11, 0.7 + (i % 3) * 0.35, 4), Math.cos(a) * 0.62, 1.9 + (i % 3) * 0.15, Math.sin(a) * 0.62, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35)); } add(join(...sp), slag, this.head);
    add(join(at(new T.SphereGeometry(0.1, 8, 8).scale(1.7, 0.6, 1), -0.24, 0.72, 0.62, 0, 0, -0.35), at(new T.SphereGeometry(0.1, 8, 8).scale(1.7, 0.6, 1), 0.24, 0.72, 0.62, 0, 0, 0.35), at(new T.SphereGeometry(0.16, 8, 8).scale(1.5, 0.45, 1), 0, 0.3, 0.56)), new T.MeshStandardMaterial({ color: 0, emissive: 0xffd27a, emissiveIntensity: 5 }), this.head);
    for (let i = 0; i < 2; i++) {
      const h = new T.Group(); add(lump(0.95, 0.18).scale(1.1, 0.9, 1), this.rock, h);
      for (let f = 0; f < 4; f++) add(limb(0.75, 0.24, 0.13).rotateX(-0.35).translate((f - 1.5) * 0.45, -0.35, 0.45), slag, h);
      this.root.add(h); this.hands.push(h);
      const seg: T.Mesh[] = []; for (let n = 0; n < 6; n++) seg.push(add(lump(0.5 - n * 0.02, 0.25), n % 2 ? slag : this.rock, this.root)); this.arms.push(seg);
    }
    this.flash = tint(this.root);
  }
  update(a: Actor, g: Game, d: number) {
    const b = a as Boss;
    this.root.visible = b.state !== 'dormant' && !b.dead;
    this.body.position.set(b.x, b.y - b.sink, -0.6);
    const weak = b.state === 'stagger' || b.state === 'dazed' || b.state === 'finished';
    this.bow += ((weak ? 1 : 0) - this.bow) * Math.min(1, 6 * d);
    const live = b.glassy > 0.3 ? 0 : 1;
    this.body.rotation.z = -b.face * (this.bow * 0.22) + Math.sin(g.time * 1.3) * 0.03 * live; this.body.rotation.y = b.face * 0.45;
    this.body.scale.y = 1 - this.bow * 0.16; this.head.rotation.x = this.bow * 0.6 + (b.state === 'roar' || b.state === 'intro' ? -0.5 : 0); this.head.rotation.y = Math.sin(g.time * 0.9) * 0.15 * live;
    this.core.scale.setScalar(1 + Math.sin(g.time * 6) * 0.05);
    this.hands.forEach((h, i) => {
      const p = b.hands[i]; h.position.set(p.x, p.y, 0); h.visible = b.sink < 6.5;
      const s = new T.Vector3(b.x + (i ? 1.9 : -1.9), b.y + 3.7 * this.body.scale.y - b.sink, -0.4);
      this.arms[i].forEach((m, n) => { const k = (n + 0.5) / 6; m.position.set(s.x + (p.x - s.x) * k, s.y + (p.y - s.y) * k + Math.sin(k * Math.PI) * 1.5, -0.4 + 0.4 * k); m.visible = h.visible; });
    });
    if (b.glassy > 0.3 && !this.glassed) { this.glassed = true; glassify(this.root); }
    if (!this.glassed) this.flash(b.flash, 0, (0.8 + b.phase * 0.35) * (weak ? 0.35 : 1) * (b.state === 'slam' || b.state === 'sweep' || b.state === 'roar' ? 1.8 : 1));
  }
  dispose() {}
}
export const makeView = (k: string): View => k === 'dren' ? new DrenView() : k === 'polilla' ? new MothView() : k === 'madre' ? new BossView() : new FoeView(k);
