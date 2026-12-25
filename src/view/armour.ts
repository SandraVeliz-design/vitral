// Forma y color de cada brazo. Las piezas se añaden al subir de nivel.
import * as T from 'three';
import { ARMS, type ArmId } from '../sim/arms';
import type { Body } from './body';
import { at, boulder, join, TEAL } from './geo';

const RX = -0.07, RY = 1.44; // el brazo derecho, en la pose base, se extiende hacia -x
const spike = (x: number, h: number, w: number, rx: number, rz: number, y = RY, z = RX) => { const g = new T.ConeGeometry(w, h, 5); g.translate(0, h * 0.42, 0); return at(g, x, y, z, rx, 0, rz); };

export class ArmRig {
  private sets = new Map<ArmId, { g: T.Object3D; lv: number }[]>(); private on = ''; private lit: T.MeshStandardMaterial[] = [];
  constructor(b: Body, private glow: T.MeshStandardMaterial, private sword: T.MeshStandardMaterial) {
    const std = (c: number, r: number, m: number, e = 0, k = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e, emissiveIntensity: k, flatShading: true });
    const put = (id: ArmId, lv: number, bone: string, g: T.BufferGeometry, m: T.Material) => { const o = new T.Mesh(g, m); o.castShadow = true; o.frustumCulled = false; o.visible = false; const w = new T.Group(); w.add(o); b.attach(bone, w); const l = this.sets.get(id) ?? []; l.push({ g: o, lv }); this.sets.set(id, l); };
    const own = (id: ArmId, base: number, r: number, m: number, k: number) => { const q = std(base, r, m, ARMS.find(a => a.id === id)!.col, k); this.lit.push(q); return q; };
    // Horno: más vidrio en el antebrazo y el codo
    const hm = own('horno', 0x0b1013, 0.1, 0.5, 0.35); put('horno', 2, 'lowerarm_r', join(...[0, 1, 2, 3].map(i => spike(-0.5 - i * 0.05, 0.13 + i * 0.02, 0.022, (i % 2 ? 0.8 : -0.8), 0.7))), hm); put('horno', 3, 'upperarm_r', join(...[0, 1, 2, 3, 4].map(i => spike(-0.22 - i * 0.045, 0.24 - i * 0.02, 0.035, -0.5 + i * 0.3, 0.45))), hm);
    // Eco: anillos de hueso y garras largas
    const bone = std(0xd6c9a8, 0.45, 0), ep = own('eco', 0x2a1240, 0.2, 0.3, 1.3); put('eco', 1, 'lowerarm_r', join(...[0, 1, 2, 3].map(i => at(new T.TorusGeometry(0.052 - i * 0.003, 0.011, 7, 16), -0.5 - i * 0.065, RY, RX, 0, Math.PI / 2, 0))), bone);
    put('eco', 1, 'hand_r', join(...[0, 1, 2, 3].map(i => { const g = new T.ConeGeometry(0.011, 0.3, 6, 4); const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) - (p.getY(k) + 0.15) ** 2 * 0.5); return at(g, -0.98, RY + 0.01, RX - 0.045 + i * 0.03, 0, 0, Math.PI / 2 + (i - 1.5) * 0.06); })), bone);
    put('eco', 2, 'lowerarm_r', join(...[0, 1, 2, 3, 4].map(i => at(new T.SphereGeometry(0.011, 8, 6), -0.5 - i * 0.045, RY + 0.048, RX))), ep); put('eco', 3, 'upperarm_r', join(...[0, 1, 2, 3].map(i => spike(-0.2 - i * 0.05, 0.27 - i * 0.03, 0.022, -0.3 + i * 0.2, 0.75))), bone);
    // Filo: hoja que sale del antebrazo y placas
    const steel = std(0xb9c2c9, 0.16, 0.95), fr = own('filo', 0x2a0505, 0.2, 0.5, 1.6), s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0.95, 0.03); s.quadraticCurveTo(0.6, 0.12, 0, 0.1); s.lineTo(0, 0); const bl = new T.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 1 }); bl.rotateY(Math.PI); bl.translate(-0.42, RY + 0.035, RX + 0.006);
    put('filo', 1, 'lowerarm_r', bl, steel); put('filo', 1, 'lowerarm_r', at(new T.BoxGeometry(0.62, 0.012, 0.02), -0.74, RY + 0.044, RX, 0, 0, -0.03), fr); put('filo', 2, 'lowerarm_r', join(...[0, 1, 2].map(i => at(new T.CylinderGeometry(0.062 - i * 0.004, 0.056 - i * 0.004, 0.06, 8, 1, true), -0.47 - i * 0.075, RY, RX, 0, 0, Math.PI / 2))), steel); put('filo', 3, 'upperarm_r', join(at(new T.ConeGeometry(0.1, 0.34, 4).scale(1, 1, 0.22), -0.24, RY + 0.17, RX, 0, 0, 0.5), at(new T.ConeGeometry(0.075, 0.26, 4).scale(1, 1, 0.22), -0.31, RY + 0.13, RX, 0, 0, 0.8)), steel);
    // Coloso: puño y hombro de roca
    const rock = std(0x7d8791, 0.85, 0.05), cr = own('coloso', 0x101a26, 0.3, 0.1, 1.4), chunk = (x: number, r: number, o: number, y = 0, z = 0) => at(boulder(o, 2).scale(r, r, r), x, RY + y, RX + z);
    put('coloso', 1, 'hand_r', join(chunk(-0.86, 0.115, 3), chunk(-0.93, 0.07, 7, 0.05, 0.05), chunk(-0.93, 0.07, 9, 0.04, -0.06)), rock); put('coloso', 1, 'lowerarm_r', join(chunk(-0.55, 0.085, 5), chunk(-0.66, 0.09, 6)), rock); put('coloso', 2, 'upperarm_r', join(chunk(-0.22, 0.14, 11, 0.04), chunk(-0.35, 0.09, 12)), rock);
    put('coloso', 1, 'hand_r', join(...[0, 1, 2].map(i => at(new T.OctahedronGeometry(0.03), -0.97, RY + 0.03 - i * 0.035, RX + (i - 1) * 0.05))), cr); put('coloso', 3, 'upperarm_r', join(...[0, 1, 2, 3].map(i => spike(-0.17 - i * 0.05, 0.26 - (i % 2) * 0.08, 0.045, -0.5 + i * 0.35, 0.35))), cr);
    // Alba: cristales de oro encendidos
    const gold = std(0xd9a441, 0.18, 0.9), al = own('alba', 0x4a2a05, 0.1, 0.4, 1.5); put('alba', 1, 'lowerarm_r', join(...[0, 1, 2, 3, 4, 5].map(i => spike(-0.47 - (i % 3) * 0.075, 0.15, 0.02, (i < 3 ? 1 : -1) * 0.9, 0.95))), al); put('alba', 1, 'lowerarm_r', join(at(new T.TorusGeometry(0.053, 0.012, 8, 20), -0.49, RY, RX, 0, Math.PI / 2, 0), at(new T.TorusGeometry(0.046, 0.012, 8, 20), -0.72, RY, RX, 0, Math.PI / 2, 0)), gold);
    put('alba', 2, 'upperarm_r', join(...[0, 1, 2, 3, 4].map(i => { const a = -1 + i * 0.5; return spike(-0.21, 0.3 - Math.abs(i - 2) * 0.04, 0.024, a, 0.3, RY + 0.04); })), gold); put('alba', 3, 'spine_03', join(...[0, 1, 2, 3, 4, 5, 6].map(i => { const a = -1.2 + i * 0.4, g = new T.ConeGeometry(0.018, 0.34, 4); g.translate(0, 0.42, 0); g.rotateZ(a); g.translate(0, 1.36, -0.2); return g; })), al);
  }
  /** Cambia de brazo o de nivel; el color tiñe también el fuego y los efectos de Dren. */
  set(id: ArmId, lv: number) {
    const key = id + lv; if (key === this.on) return; this.on = key; for (const [k, l] of this.sets) for (const o of l) o.g.visible = k === id && lv >= o.lv;
    const a = ARMS.find(q => q.id === id)!; TEAL.set(a.col); this.glow.emissive.set(a.col); this.sword.emissive.set(a.col); this.sword.color.set(a.col).lerp(new T.Color(1, 1, 1), 0.7);
  }
}
