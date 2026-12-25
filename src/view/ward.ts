// Vidrios del escudo: giran alrededor de Dren y, al cubrirse, forman anillos delante de él. También el vidrio que suelta un jefe.
import * as T from 'three';
import type { Game } from '../sim/game';
import { GIFTS, hasGift, type Gift } from '../sim/shield';
import type { Fx } from './fx';

export const WARD: Record<Gift, T.Color> = { eco: new T.Color(0.75, 0.25, 1.7), filo: new T.Color(1.5, 0.12, 0.07), alba: new T.Color(1.5, 0.85, 0.2) };
const gem = () => { const g = new T.OctahedronGeometry(1, 0); g.scale(0.045, 0.15, 0.03); return g; };
const mat = (c: T.Color) => new T.MeshPhysicalMaterial({ color: c.clone().multiplyScalar(0.5), emissive: c, emissiveIntensity: 1.1, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85, flatShading: true });

export class WardFx {
  private set: { id: Gift; gem: T.Mesh; ring: T.Mesh; mr: T.MeshBasicMaterial }[] = []; private drop: T.Mesh; private dm: Record<Gift, T.Material>; private a = 0;
  constructor(scene: T.Scene) {
    GIFTS.forEach(({ id }, i) => {
      const c = WARD[id], g = new T.Mesh(gem(), mat(c)), sides = [6, 3, 12][i], mr = new T.MeshBasicMaterial({ color: c.clone().multiplyScalar(0.8), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), r = new T.Mesh(new T.TorusGeometry(0.74 + i * 0.13, 0.013, 4, sides), mr);
      g.visible = r.visible = false; g.frustumCulled = r.frustumCulled = false; r.renderOrder = 9; scene.add(g, r); this.set.push({ id, gem: g, ring: r, mr });
    });
    this.dm = Object.fromEntries(GIFTS.map(q => [q.id, mat(WARD[q.id])])) as unknown as Record<Gift, T.Material>; this.drop = new T.Mesh(gem().scale(2.6, 2.6, 2.6), this.dm.eco); this.drop.visible = false; scene.add(this.drop);
  }
  /** k: cuánto está levantado el escudo. */
  update(g: Game, fx: Fx, d: number, real: number, k: number, now: number, menu: boolean) {
    const p = g.p, on = this.set.filter(s => hasGift(g, s.id)), show = !menu && !p.dead && p.state !== 'finish'; this.a += real * (1.1 + k * 5);
    for (const s of this.set) { s.gem.visible = s.ring.visible = false; }
    if (show) on.forEach((s, i) => {
      const a = this.a + i / on.length * 6.2832, ox = p.x + Math.sin(a) * 0.72, oz = p.z + Math.cos(a) * 0.72, oy = p.y + 1.15 + Math.sin(now * 1.7 + i * 2) * 0.16, b = now * 0.8 * (i % 2 ? -1 : 1) + i / on.length * 6.2832, r = 0.8, sx = Math.cos(b) * r, sy = Math.sin(b) * r, cx = p.x + p.fx * 0.85, cz = p.z + p.fz * 0.85, cy = p.y + 1.1, late = s.id === 'alba' && p.albaT > 0;
      s.gem.visible = true; s.gem.position.set(ox + (cx - p.fz * -sx - ox) * k, oy + (cy + sy - oy) * k, oz + (cz - p.fx * sx - oz) * k); s.gem.rotation.set(0.2, -a, k * b + 0.15); s.gem.scale.setScalar(late ? 0.45 : 0.8 + k * 0.5);
      if (k > 0.03) { s.ring.visible = true; s.ring.position.set(cx, cy, cz); s.ring.rotation.set(0, p.yaw, 0); s.ring.rotateZ(b); s.ring.scale.setScalar(0.7 + k * 0.3); s.mr.opacity = k * (late ? 0.12 : 0.5 + 0.2 * Math.sin(now * 9 + i)); }
      if (d > 0 && Math.random() < d * 7) { const c = WARD[s.id]; fx.p(s.gem.position.x, s.gem.position.y, s.gem.position.z, { vy: -0.25, col: c, end: c, size: 0.07, life: 0.55 }); }
    });
    const q = g.gift; this.drop.visible = !!q && !menu; if (q && !menu) { const c = WARD[q.id], z = Math.min(1, q.t / 0.5); this.drop.material = this.dm[q.id]; this.drop.position.set(q.x, q.y, q.z); this.drop.rotation.y = now * 4; this.drop.scale.setScalar(z * (1 + Math.sin(now * 8) * 0.08)); for (let i = 0; i < 3 && d > 0; i++) { const a = Math.random() * 6.28, r = 0.6 + Math.random() * 0.8; fx.p(q.x + Math.cos(a) * r, q.y + (Math.random() - 0.5) * 1.4, q.z + Math.sin(a) * r, { vx: -Math.cos(a) * r * 2.4, vy: 0, vz: -Math.sin(a) * r * 2.4, col: c, end: c, size: 0.12, life: 0.38 }); } }
  }
}
