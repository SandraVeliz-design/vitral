import { Actor } from './actor';
import { ARENA } from './world';
import type { Game } from './game';

/** Madre Escoria: se entierra, golpea, barre y hace llover escoria. */
export class Boss extends Actor {
  hands = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  sink = 7.5; phase = 1; hand = 0; tx = 0; fired = false; last = '';
  fissures: { x: number; t: number }[] = [];
  constructor() {
    super('madre', 852, ARENA.y, 4.4, 6.6, 820);
    this.guard = this.guardMax = 130; this.weight = 99; this.state = 'dormant'; this.face = -1;
  }
  get up() { return this.sink < 2 && this.state !== 'dormant'; }
  boxes() {
    if (!this.up || this.dead) return [];
    const b = [{ x0: this.x - 2, y0: this.y, x1: this.x + 2, y1: this.y + (this.state === 'stagger' || this.state === 'dazed' ? 4.4 : 6.4) - this.sink }];
    if (this.state === 'slam' && this.fired) { const h = this.hands[this.hand]; b.push({ x0: h.x - 1.2, y0: h.y - 1, x1: h.x + 1.2, y1: h.y + 1.6 }); }
    return b;
  }
  reset() {
    this.hp = this.max; this.guard = this.guardMax; this.x = 852; this.sink = 7.5; this.phase = 1; this.fissures = []; this.glassy = 0; this.set('dormant');
  }
  update(g: Game, d: number) {
    const p = g.p;
    this.t += d; this.flash = Math.max(0, this.flash - d);
    this.face = p.x < this.x ? -1 : 1;
    const rest = (i: number) => ({ x: this.x + (i ? 3.4 : -3.4), y: this.y + 2.2 + Math.sin(g.time * 1.7 + i * 2) * 0.35 - this.sink });
    const to = (i: number, x: number, y: number, k: number) => { const h = this.hands[i], a = 1 - Math.exp(-k * d); h.x += (x - h.x) * a; h.y += (y - h.y) * a; };
    const relax = (skip = -1) => { for (let i = 0; i < 2; i++) if (i !== skip) { const r = rest(i); to(i, r.x, r.y, 6); } };
    const ph = this.hp < this.max * 0.33 ? 3 : this.hp < this.max * 0.66 ? 2 : 1;
    if (ph > this.phase && this.state === 'idle') { this.phase = ph; this.set('roar'); g.ev.push({ t: 'roar', x: this.x, y: this.y + 5 }); g.ev.push({ t: 'phase', n: ph }); }

    for (const f of this.fissures) {
      f.t += d;
      if (f.t > 1.2 && f.t < 4 && Math.abs(p.x - f.x) < 1.5 && p.y < this.y + 2.4) g.hurt(9, Math.sign(p.x - f.x) * 6, 9, null);
    }
    this.fissures = this.fissures.filter(f => f.t < 4.3);

    switch (this.state) {
      case 'dormant': relax(); return;
      case 'intro':
        this.sink = Math.max(0, 7.5 - this.t * 4); relax();
        if (this.t > 2.4) this.set('idle');
        break;
      case 'roar': relax(); if (this.t > 1.3) this.set('idle'); break;
      case 'idle': {
        relax();
        const dx = p.x - this.x;
        if (Math.abs(dx) > 4) this.x += Math.sign(dx) * 2.2 * d;
        if (this.t > 1.35 - this.phase * 0.25 && !p.dead) {
          const o = ['slam', 'slam', 'sweep', 'rain'];
          if (this.phase > 1) o.push('burrow', 'burrow');
          if (this.phase > 2) o.push('fissure', 'fissure');
          const pool = o.filter(k => k !== this.last);
          const n = pool[Math.floor(Math.random() * pool.length)];
          this.last = n; this.fired = false; this.hand = dx > 0 ? 1 : 0; this.tx = p.x;
          this.set(n);
          g.ev.push({ t: 'growl', x: this.x, y: this.y + 4 });
        }
        break;
      }
      case 'slam': {
        relax(this.hand);
        const wind = 0.8 - this.phase * 0.08;
        if (this.t < wind) { if (this.t < wind - 0.22) this.tx = p.x; to(this.hand, this.tx, this.y + 7, 9); }
        else if (!this.fired) {
          const h = this.hands[this.hand];
          h.x = this.tx; h.y -= 60 * d;
          if (h.y <= this.y + 0.9) {
            h.y = this.y + 0.9; this.fired = true;
            g.ev.push({ t: 'quake', x: h.x, y: this.y, k: 1 });
            if (Math.abs(p.x - h.x) < 2 && p.y < this.y + 2.2 && g.hurt(20, Math.sign(p.x - h.x) * 10, 8, this) === 'parry') this.breakGuard(g, 45);
            for (const s of [-1, 1]) g.shots.push({ kind: 'wave', x: h.x + s * 1.5, y: this.y, vx: s * 11, vy: 0, t: 0, life: 1.3, dmg: 11, mine: false });
          }
        } else if (this.t > wind + 1.15) this.set('idle');
        break;
      }
      case 'sweep': {
        relax(this.hand);
        const s = this.hand ? 1 : -1;
        if (this.t < 0.7) to(this.hand, this.x + s * 10.5, this.y + 1.2, 7);
        else if (this.t < 1.35) {
          const k = (this.t - 0.7) / 0.65, h = this.hands[this.hand];
          h.x = this.x + s * (10.5 - k * 16); h.y = this.y + 1;
          if (Math.abs(p.x - h.x) < 1.6 && p.y < this.y + 1.8) g.hurt(17, -s * 12, 7, this);
        } else if (this.t > 1.7) this.set('idle');
        break;
      }
      case 'rain':
        to(0, this.x - 3, this.y + 8, 6); to(1, this.x + 3, this.y + 8, 6);
        if (this.t > 0.8 && !this.fired) {
          this.fired = true;
          const n = 5 + this.phase * 2;
          for (let i = 0; i < n; i++) {
            const x = i < 2 ? p.x + (i ? 2.5 : 0) : ARENA.a + 3 + Math.random() * (ARENA.b - ARENA.a - 6);
            g.shots.push({ kind: 'slag', x, y: this.y + 18 + i * 2.6, vx: 0, vy: -13, t: 0, life: 6, dmg: 13, mine: false });
          }
        }
        if (this.t > 2) this.set('idle');
        break;
      case 'burrow':
        relax();
        if (this.t < 0.7) this.sink = this.t / 0.7 * 7.5;
        else if (this.t < 2.2) {
          this.sink = 7.5; this.x += Math.max(-13 * d, Math.min(13 * d, p.x - this.x));
          if (Math.random() < d * 40) g.ev.push({ t: 'dust', x: this.x + (Math.random() - 0.5) * 4, y: this.y });
        } else if (this.t < 2.75) { if (Math.random() < d * 90) g.ev.push({ t: 'ember', x: this.x + (Math.random() - 0.5) * 5, y: this.y }); }
        else { this.set('emerge'); this.fired = false; }
        break;
      case 'emerge':
        this.sink = Math.max(0, 7.5 - this.t * 40); relax();
        if (!this.fired) {
          this.fired = true;
          g.ev.push({ t: 'quake', x: this.x, y: this.y, k: 1.4 });
          if (Math.abs(p.x - this.x) < 3.2 && p.y < this.y + 5) g.hurt(24, Math.sign(p.x - this.x || 1) * 11, 14, this);
        }
        if (this.t > 1.1) this.set('idle');
        break;
      case 'fissure':
        to(0, this.x - 3, this.y + 0.8, 8); to(1, this.x + 3, this.y + 0.8, 8);
        if (this.t > 0.5 && !this.fired) {
          this.fired = true;
          for (const o of [0, -8, 8, 16, -16]) { const x = p.x + o; if (x > ARENA.a + 1 && x < ARENA.b - 1) this.fissures.push({ x, t: 0 }); }
        }
        if (this.t > 1.8) this.set('idle');
        break;
      case 'stagger':
        to(0, this.x - 3, this.y + 0.7, 8); to(1, this.x + 3, this.y + 0.7, 8); this.sink = 0;
        if (this.t > 4.2) { this.guard = this.guardMax; this.set('roar'); g.ev.push({ t: 'roar', x: this.x, y: this.y + 5 }); }
        break;
      case 'dazed': to(0, this.x - 3, this.y + 0.7, 8); to(1, this.x + 3, this.y + 0.7, 8); this.sink = 0; break;
      case 'finished': break;
    }
    this.x = Math.max(ARENA.a + 5, Math.min(ARENA.b - 5, this.x));
    // El cuerpo empuja: no se puede atravesar a la jefa.
    if (this.up && p.state !== 'dodge' && p.state !== 'zip' && p.state !== 'super' && p.state !== 'finish') {
      const dx = p.x - this.x;
      if (Math.abs(dx) < 1.7 && p.y < this.y + 5) p.vx += Math.sign(dx || 1) * 60 * d;
    }
  }
  breakGuard(g: Game, n: number) {
    if (this.guard <= 0 || this.state === 'dazed' || this.state === 'finished') return;
    this.guard -= n;
    if (this.guard <= 0) { this.guard = 0; this.set('stagger'); g.ev.push({ t: 'break', x: this.x, y: this.y + 4 }); }
  }
}
