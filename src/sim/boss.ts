import { Actor, wrap } from './actor';
import { ARENA } from './world';
import type { Game } from './game';

/** Madre Escoria: se entierra, golpea, barre y hace llover escoria. */
export class Boss extends Actor {
  hands = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
  sink = 7.5; phase = 1; hand = 0; tx = 0; tz = 0; fired = false; last = '';
  fissures: { x: number; z: number; t: number }[] = [];
  constructor() { super('madre', ARENA.x, ARENA.y, 4.2, 6.6, 760); this.z = ARENA.z - 8; this.guard = this.guardMax = 130; this.weight = 99; this.state = 'dormant'; }
  get up() { return this.sink < 2 && this.state !== 'dormant'; }
  reset() { this.hp = this.max; this.guard = this.guardMax; this.x = ARENA.x; this.z = ARENA.z - 8; this.sink = 7.5; this.phase = 1; this.fissures = []; this.glassy = 0; this.yaw = 0; this.set('dormant'); }
  /** Zonas golpeables: cuerpo y, tras el golpe, la mano atascada. */
  zones() {
    if (!this.up || this.dead) return [];
    const r = [{ x: this.x, z: this.z, r: 2.1, y0: this.y, y1: this.y + (this.state === 'stagger' || this.state === 'dazed' ? 4.4 : 6.4) - this.sink }];
    if (this.state === 'slam' && this.fired) { const h = this.hands[this.hand]; r.push({ x: h.x, z: h.z, r: 1.3, y0: h.y - 1, y1: h.y + 1.6 }); }
    return r;
  }
  update(g: Game, d: number) {
    const p = g.p; this.t += d; this.flash = Math.max(0, this.flash - d);
    const want = Math.atan2(p.x - this.x, p.z - this.z), dist = this.dist(p);
    if (!['stagger', 'dazed', 'finished', 'sweep', 'dormant'].includes(this.state)) this.turn(want, 2.4 * d);
    const side = (s: number, out: number, y: number, f = 0.8) => ({ x: this.x - this.fz * s * out + this.fx * f, y: this.y + y - this.sink, z: this.z + this.fx * s * out + this.fz * f });
    const to = (i: number, q: { x: number; y: number; z: number }, k: number) => { const h = this.hands[i], a = 1 - Math.exp(-k * d); h.x += (q.x - h.x) * a; h.y += (q.y - h.y) * a; h.z += (q.z - h.z) * a; };
    const rest = (skip = -1) => { for (const i of [0, 1]) if (i !== skip) to(i, side(i ? 1 : -1, 3.4, 2.2 + Math.sin(g.time * 1.7 + i * 2) * 0.35), 6); };
    const down = () => { to(0, side(-1, 2.8, 0.7, 1.6), 8); to(1, side(1, 2.8, 0.7, 1.6), 8); this.sink = 0; };
    const kb = (k: number) => { const l = dist || 1; return [(p.x - this.x) / l * k, (p.z - this.z) / l * k] as const; };
    const ph = this.hp < this.max * 0.33 ? 3 : this.hp < this.max * 0.66 ? 2 : 1;
    if (ph > this.phase && this.state === 'idle') { this.phase = ph; this.set('roar'); g.emit('roar', this.x, this.y + 5, this.z); g.emit('phase', 0, 0, 0, { n: ph }); p.hp = Math.min(100, p.hp + 45); }
    for (const f of this.fissures) { f.t += d; if (f.t > 1.2 && f.t < 4 && Math.hypot(p.x - f.x, p.z - f.z) < 1.7 && p.y < this.y + 2.4) { const [a, b] = kb(5); g.hurt(9, a, 8, b, null); } }
    this.fissures = this.fissures.filter(f => f.t < 4.3);

    switch (this.state) {
      case 'dormant': rest(); return;
      case 'intro': this.sink = Math.max(0, 7.5 - this.t * 4); rest(); if (this.t > 2.4) this.set('idle'); break;
      case 'roar': rest(); if (this.t > 1.2) this.set('idle'); break;
      case 'idle':
        rest();
        if (dist > 5) { this.x += this.fx * 2.6 * d; this.z += this.fz * 2.6 * d; }
        if (this.t > 1.3 - this.phase * 0.25 && !p.dead) {
          const o = ['slam', 'slam', 'sweep', 'rain']; if (this.phase > 1) o.push('burrow', 'burrow'); if (this.phase > 2) o.push('fissure', 'fissure');
          const pool = o.filter(k => k !== this.last), n = pool[Math.floor(Math.random() * pool.length)];
          this.last = n; this.fired = false; this.hand = wrap(want - this.yaw) > 0 ? 0 : 1; this.tx = p.x; this.tz = p.z; this.set(n); g.emit('growl', this.x, this.y + 4, this.z);
        }
        break;
      case 'slam': {
        rest(this.hand); const wind = 0.85 - this.phase * 0.08, h = this.hands[this.hand];
        if (this.t < wind) { if (this.t < wind - 0.25) { const l = Math.min(1, 11 / (dist || 1)); this.tx = this.x + (p.x - this.x) * l; this.tz = this.z + (p.z - this.z) * l; } to(this.hand, { x: this.tx, y: this.y + 7, z: this.tz }, 9); }
        else if (!this.fired) {
          h.x = this.tx; h.z = this.tz; h.y -= 60 * d;
          if (h.y <= this.y + 0.9) {
            h.y = this.y + 0.9; this.fired = true; g.emit('quake', h.x, this.y, h.z, { k: 1 });
            if (Math.hypot(p.x - h.x, p.z - h.z) < 2.3 && p.y < this.y + 2.2) { const [a, b] = kb(9); if (g.hurt(16, a, 7, b, this) === 'parry') this.breakGuard(g, 45); }
            g.shots.push({ kind: 'ring', x: h.x, y: this.y, z: h.z, vx: 0, vy: 0, vz: 0, t: 0, life: 1.3, dmg: 9, mine: false, r: 1.5 });
          }
        } else if (this.t > wind + 1.15) this.set('idle');
        break;
      }
      case 'sweep': {
        rest(this.hand); const s = this.hand ? 1 : -1, k = Math.max(0, Math.min(1, (this.t - 0.75) / 0.6)), a = this.yaw + s * -1 * (1.7 - k * 3.4), R = Math.min(8, Math.max(4.5, dist)), q = { x: this.x + Math.sin(a) * R, y: this.y + 1, z: this.z + Math.cos(a) * R };
        if (this.t < 0.75) { this.turn(want, 2.4 * d); to(this.hand, q, 8); }
        else if (this.t < 1.35) { Object.assign(this.hands[this.hand], q); if (Math.hypot(p.x - q.x, p.z - q.z) < 1.9 && p.y < this.y + 1.8) { const [x, z] = kb(10); g.hurt(14, x, 6, z, this); } }
        else if (this.t > 1.75) this.set('idle');
        break;
      }
      case 'rain':
        to(0, side(-1, 3, 8), 6); to(1, side(1, 3, 8), 6);
        if (this.t > 0.8 && !this.fired) {
          this.fired = true;
          for (let i = 0; i < 6 + this.phase * 3; i++) { const a = Math.random() * 6.28, r = i < 3 ? i * 2.5 : Math.random() * 14; g.shots.push({ kind: 'slag', x: p.x + Math.cos(a) * r, y: this.y + 18 + i * 2.2, z: p.z + Math.sin(a) * r, vx: 0, vy: -13, vz: 0, t: 0, life: 6, dmg: 10, mine: false, r: 0 }); }
        }
        if (this.t > 2) this.set('idle');
        break;
      case 'burrow':
        rest();
        if (this.t < 0.7) this.sink = this.t / 0.7 * 7.5;
        else if (this.t < 2.2) { this.sink = 7.5; const l = Math.min(dist, 12 * d); this.x += Math.sin(want) * l; this.z += Math.cos(want) * l; if (Math.random() < d * 40) g.emit('dust', this.x + (Math.random() - 0.5) * 4, this.y, this.z + (Math.random() - 0.5) * 4); }
        else if (this.t < 2.8) { if (Math.random() < d * 110) g.emit('ember', this.x + (Math.random() - 0.5) * 6, this.y, this.z + (Math.random() - 0.5) * 6); }
        else { this.set('emerge'); this.fired = false; }
        break;
      case 'emerge':
        this.sink = Math.max(0, 7.5 - this.t * 40); rest();
        if (!this.fired) { this.fired = true; g.emit('quake', this.x, this.y, this.z, { k: 1.4 }); if (dist < 3.6 && p.y < this.y + 5) { const [a, b] = kb(9); g.hurt(19, a, 12, b, this); } }
        if (this.t > 1.1) this.set('idle');
        break;
      case 'fissure':
        to(0, side(-1, 2.6, 0.8, 1.5), 8); to(1, side(1, 2.6, 0.8, 1.5), 8);
        if (this.t > 0.5 && !this.fired) { this.fired = true; this.fissures.push({ x: p.x, z: p.z, t: 0 }); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + Math.random(), r = 4 + Math.random() * 8; this.fissures.push({ x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, t: 0 }); } }
        if (this.t > 1.8) this.set('idle');
        break;
      case 'stagger': down(); if (this.t > 4.2) { this.guard = this.guardMax; this.set('roar'); g.emit('roar', this.x, this.y + 5, this.z); } break;
      case 'dazed': down(); break;
    }
    const dx = this.x - ARENA.x, dz = this.z - ARENA.z, l = Math.hypot(dx, dz), R = ARENA.r - 5; if (l > R) { this.x = ARENA.x + dx / l * R; this.z = ARENA.z + dz / l * R; }
    if (this.up && !['zip', 'super', 'finish'].includes(p.state) && dist < 2.4 && p.y < this.y + 5) { const k = 2.4 / (dist || 0.1); p.x = this.x + (p.x - this.x) * k; p.z = this.z + (p.z - this.z) * k; }
  }
  breakGuard(g: Game, n: number) {
    if (this.guard <= 0 || this.state === 'dazed' || this.state === 'finished') return;
    this.guard -= n; if (this.guard <= 0) { this.guard = 0; this.set('stagger'); g.emit('break', this.x, this.y + 4, this.z); }
  }
}
