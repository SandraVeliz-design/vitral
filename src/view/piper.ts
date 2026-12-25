// Cuerpo de El Silbido del Diablo: rostro deforme, boca enorme con dientes, pelo largo, vestido roto y flauta de hueso.
import * as T from 'three';
import type { Actor } from '../sim/actor';
import type { Game } from '../sim/game';
import type { Body, Mix } from './body';
import { Face } from './face';
import { at, join, weave } from './geo';

const std = (c: number, r = 0.9, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, side: T.DoubleSide, ...o });
const hash = (i: number) => { const q = Math.sin(i * 127.1) * 43758.5; return q - Math.floor(q); };

const MELEE: Actor['atk'][] = ['claw', 'sweep', 'slam', 'bite'], low0 = (up: T.Vector3, F: T.Vector3) => up.clone().multiplyScalar(-0.8).addScaledVector(F, 0.5).normalize();
export class PiperRig {
  private face: Face; private flute = new T.Group(); private dress: T.Group; private hit = 0; private fd = new T.Vector3(0, -1, 0); private open = 0.35; private blow = 0; private arms = 0;
  constructor(private b: Body) {
    const mesh = (g: T.BufferGeometry, m: T.Material) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
    const skin = std(0xb8ab9c, 0.62, { bumpMap: weave(0), bumpScale: 3, emissive: 0x2a0a1c, emissiveIntensity: 0.6 }), flesh = std(0x5c1420, 0.35), cloth = std(0x17121c, 1, { bumpMap: weave(1), bumpScale: 2 }), dark = std(0x0a080c, 0.55), eye = new T.MeshStandardMaterial({ color: 0, emissive: 0xc58bff, emissiveIntensity: 6 });
    this.face = new Face(skin); b.attach('Head', this.face.root); // rostro, boca, ojos y pelo
    // Vestido largo hecho jirones, corsé y mangas
    const D = this.dress = new T.Group(), sk = new T.CylinderGeometry(0.165, 0.47, 1, 48, 12, true), s = sk.attributes.position; for (let i = 0; i < s.count; i++) { const x = s.getX(i), y = s.getY(i), z = s.getZ(i), a = Math.atan2(x, z), k = (0.5 - y), f = 1 + Math.sin(a * 9 + 1) * 0.09 * k + Math.sin(a * 5) * 0.06 * k, tear = y < -0.3 ? hash(Math.round(a * 7.64) + 3) * 0.24 * ((-0.3 - y) / 0.2) : 0; s.setXYZ(i, x * f, y + tear, z * f); } sk.computeVertexNormals(); sk.translate(0, 0.52, 0); D.add(mesh(sk, cloth)); b.attach('pelvis', D);
    const wrap = new T.Group(); wrap.add(mesh(new T.CylinderGeometry(0.19, 0.15, 0.46, 22, 3, true).scale(1.05, 1, 0.82).translate(0, 1.23, 0), cloth)); const ties: T.BufferGeometry[] = []; for (let i = 0; i < 5; i++) ties.push(at(new T.TorusGeometry(0.172 + i * 0.006, 0.006, 6, 26).scale(1.05, 0.84, 1), 0, 1.04 + i * 0.075, 0, Math.PI / 2 + (i % 2 ? 0.12 : -0.1))); wrap.add(mesh(join(...ties), flesh)); b.attach('spine_02', wrap);
    for (const [k, n] of [[-1, 'r'], [1, 'l']] as const) { const g = new T.Group(), sl = new T.CylinderGeometry(0.15, 0.05, 0.42, 16, 4, true); sl.rotateZ(k * -Math.PI / 2); sl.translate(k * 0.62, 1.36, -0.07); g.add(mesh(sl, cloth)); b.attach('lowerarm_' + n, g); const nails = new T.Group(), c: T.BufferGeometry[] = []; for (let i = 0; i < 4; i++) c.push(at(new T.ConeGeometry(0.007, 0.13, 5), k * 0.96, 1.43, -0.11 + i * 0.026, 0, 0, k * -Math.PI / 2)); nails.add(mesh(join(...c), dark)); b.attach('hand_' + n, nails); }
    // Flauta de hueso: a lo largo de +z, boquilla en el origen
    const bone = std(0xcdbf9b, 0.5, { bumpMap: weave(0), bumpScale: 2 }), F = this.flute, tube = new T.CylinderGeometry(0.019, 0.024, 0.95, 14); tube.rotateX(Math.PI / 2); tube.translate(0, 0, 0.36); F.add(mesh(join(tube, at(new T.SphereGeometry(0.036, 12, 10), 0, 0, 0.84), at(new T.SphereGeometry(0.03, 12, 10), 0, 0, -0.12), at(new T.TorusGeometry(0.024, 0.006, 6, 14), 0, 0, 0.62), at(new T.TorusGeometry(0.023, 0.006, 6, 14), 0, 0, 0.08)), bone)); const holes: T.BufferGeometry[] = []; for (let i = 0; i < 6; i++) holes.push(at(new T.SphereGeometry(0.0085, 8, 6), 0, 0.02, 0.17 + i * 0.075)); F.add(mesh(join(...holes), eye)); const rag = new T.ConeGeometry(0.03, 0.4, 5, 3, true); rag.translate(0, -0.2, 0.8); F.add(mesh(rag, flesh)); b.root.add(F);
  }
  clip(a: Actor, s: number, d: number): { l: Mix[]; pitch: number } {
    if (MELEE.includes(a.atk) && (a.state === 'wind' || a.state === 'hit')) { const w = a.state === 'wind'; return { l: [{ n: a.atk === 'bite' ? 'Crouch_Idle_Loop' : 'Sword_Idle' }], pitch: a.atk === 'bite' ? (w ? -0.1 : 0.62) : a.atk === 'slam' ? (w ? -0.24 : 0.5) : a.atk === 'sweep' ? 0.12 : w ? 0.05 : 0.26 }; }
    if (a.state === 'wind' || a.state === 'hit' || a.state === 'stance') return { l: [{ n: 'Idle_Loop' }], pitch: a.atk === 'scream' || a.state === 'stance' ? (a.state === 'wind' ? -0.22 : 0.3) : a.state === 'hit' ? 0.24 : -0.1 };
    void d; return { l: [{ n: 'Idle_Loop' }], pitch: 0.08 + Math.min(0.16, s * 0.04) }; // se desliza sin dar pasos
  }
  private reach(n: 'l' | 'r', to: T.Vector3, bend: T.Vector3, k: number) {
    const b = this.b, V = () => new T.Vector3(), u = b.bone('upperarm_' + n); u.updateWorldMatrix(true, true); const S = u.getWorldPosition(V()), E = b.bone('lowerarm_' + n).getWorldPosition(V()), W = b.bone('hand_' + n).getWorldPosition(V()), A = S.distanceTo(E), B = E.distanceTo(W), D = to.clone().sub(S), l = Math.min(D.length(), (A + B) * 0.98); D.normalize();
    const c = Math.max(-1, Math.min(1, (A * A + l * l - B * B) / (2 * A * l))), side = bend.clone().addScaledVector(D, -bend.dot(D)).normalize(), U = D.clone().multiplyScalar(c).addScaledVector(side, Math.sqrt(1 - c * c)); b.point('upperarm_' + n, 'lowerarm_' + n, U, k); const e2 = b.bone('lowerarm_' + n).getWorldPosition(V()); b.point('lowerarm_' + n, 'hand_' + n, to.clone().sub(e2).normalize(), k);
  }
  update(a: Actor, g: Game, d: number) {
    const b = this.b, e = (k: number) => 1 - Math.exp(-k * d), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), fin = a.state === 'finished' && g.p.target === a ? g.p.superN : 0, act = a.state === 'wind' || a.state === 'hit', melee = act && MELEE.includes(a.atk), scream = (act && (a.atk === 'scream' || a.atk === 'bite')) || (a.state === 'stance' && a.t > 0.05), play = act && !scream && !melee; this.hit += ((melee && a.atk !== 'bite' ? 1 : 0) - this.hit) * e(melee ? 26 : 10);
    this.blow += ((play ? 1 : 0) - this.blow) * e(13); this.arms += ((scream ? 1 : 0) - this.arms) * e(12);
    const goal = fin >= 2 ? 1.75 : fin ? 1.2 : melee && a.atk !== 'bite' ? 0.95 : scream ? (a.state === 'wind' ? 0.8 : 2.1) : play ? (a.state === 'hit' ? 1.5 : 0.75) : a.state === 'hurt' || a.state === 'dazed' ? 1.1 : 0.55 + Math.sin(g.time * 1.7) * 0.08; this.open += (goal - this.open) * e(14); const sh = scream || (play && a.state === 'hit') ? Math.sin(g.time * 70) * 0.06 : 0; this.face.pose(Math.min(1.25, Math.max(0, (this.open - 0.35) * 0.66 + sh)), g.time);
    const s = Math.min(1, a.speed / 4); this.face.hair.rotation.z = Math.sin(g.time * 1.7) * 0.004; this.dress.rotation.x = 0.04 * Math.sin(g.time * 1.6); this.dress.scale.set(1 + s * 0.05, 1, 1 + s * 0.2 + Math.sin(g.time * 3) * 0.015);
    b.root.updateWorldMatrix(true, true); const yw = a.yaw + b.tilt.rotation.y, F = V(Math.sin(yw), 0, Math.cos(yw)), R = V(-F.z, 0, F.x), up = V(0, 1, 0), sc = b.root.scale.x;
    if (scream || this.arms > 0.02) { if (!fin) for (const [n, q] of [['r', 1], ['l', -1]] as const) { const S = b.bone('upperarm_' + n).getWorldPosition(V()); this.reach(n, S.addScaledVector(R, q * 0.42).addScaledVector(up, -0.12).addScaledVector(F, -0.22), up.clone().multiplyScalar(-0.6).addScaledVector(R, q), this.arms); } b.twist('Head', R, 0.35 * this.arms * (a.state === 'wind' ? 1 : 0.4)); }
    if (this.hit > 0.02 && !fin) { // golpes: garra que cruza, barrido de flauta y mazazo a dos manos
      const w = a.state === 'wind' ? Math.min(1, a.t / a.windT) : 0, h = a.state === 'hit' ? Math.min(1, a.t / 0.13) : 0, n = a.atk === 'claw' && a.chain % 2 ? 'l' : 'r', q = n === 'r' ? 1 : -1, S = b.bone('upperarm_' + n).getWorldPosition(V()), k = this.hit;
      if (a.atk === 'claw') { b.twist('spine_02', up, -q * (0.55 * (1 - h) - 0.65 * h) * k); const P = b.bone('upperarm_' + n).getWorldPosition(V()); P.addScaledVector(R, q * (0.42 - h * 0.78) * sc).addScaledVector(up, (0.42 * (1 - h) - 0.16 * h) * sc).addScaledVector(F, (-0.12 * (1 - h) + 0.55 * Math.sin(h * 2.2 + 0.4)) * sc); this.reach(n, P, up.clone().multiplyScalar(-0.5).addScaledVector(R, q), k); this.fd.lerp(low0(up, F), e(20)); }
      else if (a.atk === 'sweep') { b.twist('spine_02', up, -0.8 * w * k * (h ? 0 : 1)); S.addScaledVector(R, 0.52 * sc).addScaledVector(up, -0.12 * sc).addScaledVector(F, (0.3 * h - 0.2) * sc); this.reach('r', S, up.clone().multiplyScalar(-1), k); this.fd.lerp(R.clone().addScaledVector(F, 0.35).addScaledVector(up, -0.05).normalize(), e(24)); }
      else { const M = b.bone('Head').getWorldPosition(V()).addScaledVector(up, (0.36 * (1 - h) - 0.72 * h) * sc).addScaledVector(F, (-0.06 * (1 - h) + 0.52 * h) * sc); this.reach('r', M.clone().addScaledVector(R, 0.05), up.clone().multiplyScalar(-0.3).addScaledVector(R, 1), k); this.reach('l', M.clone().addScaledVector(R, -0.05).addScaledVector(up, -0.05), up.clone().multiplyScalar(-0.3).addScaledVector(R, -1), k); this.fd.lerp(h ? F.clone().addScaledVector(up, -0.45).normalize() : up.clone().addScaledVector(F, -0.75).normalize(), e(h ? 40 : 14)); }
    } else this.fd.lerp(low0(up, F), e(10));
    const L = this.face.lip.getWorldPosition(V()), D = R.clone().multiplyScalar(0.82).addScaledVector(F, 0.5).addScaledVector(up, -0.2).normalize(); if (play || this.blow > 0.02) { this.reach('l', L.clone().addScaledVector(D, 0.24 * sc), up.clone().multiplyScalar(-1).addScaledVector(R, -0.5), this.blow); this.reach('r', L.clone().addScaledVector(D, 0.52 * sc), up.clone().multiplyScalar(-1).addScaledVector(R, 0.8), this.blow); }
    b.root.updateWorldMatrix(true, true); const H = b.bone('hand_r').getWorldPosition(V()), low = this.fd.clone().normalize(), stuck = fin >= 2, dir = stuck ? up.clone().addScaledVector(F, 0.75).normalize() : low.lerp(D, this.blow).normalize(), pos = stuck ? L.clone().addScaledVector(dir, -0.45 * sc) : H.addScaledVector(low, -0.2 * sc * (1 - this.blow)).lerp(L, this.blow);
    const inv = b.root.getWorldQuaternion(new T.Quaternion()).invert(); this.flute.position.copy(b.root.worldToLocal(pos)); this.flute.quaternion.copy(inv).multiply(new T.Quaternion().setFromUnitVectors(V(0, 0, 1), dir));
  }
}
