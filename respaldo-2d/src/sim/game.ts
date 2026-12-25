import { Actor, type Kind } from './actor';
import { Boss } from './boss';
import type { Input } from './input';
import { MOVES, type Move, type MoveId } from './moves';
import { ANCHORS, ARENA, FRAGMENTS, LANTERNS, World } from './world';
import { ECHOES, LOST, TIPS } from './story';

export type Ev = { t: string; [k: string]: any };
export interface Shot { kind: 'orb' | 'wave' | 'slag' | 'trail'; x: number; y: number; vx: number; vy: number; t: number; life: number; dmg: number; mine: boolean; hit?: Set<number> }
export interface Flame { x: number; y: number; vx: number; vy: number; path: { x: number; y: number }[]; off: number }
export interface Save { x: number; xp: number; level: number; frags: number[]; echoes: number[]; tips: number[]; won: boolean; master: boolean }
const G = 32, RUN = 8.6, JUMP = 13.4;
export const XP_LEVEL = [0, 110, 320, 1e9];
export const FIRE_TIME = [0, 3, 5, 8];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const FRESH: Save = { x: 4, xp: 0, level: 1, frags: [], echoes: [], tips: [], won: false, master: false };

export class Player extends Actor {
  move_: Move | null = null; moveId: MoveId | '' = ''; hitIds = new Set<number>(); connected = false; chain = 0; chainT = 0; charge = false;
  jumps = 2; airDash = true; coyote = 0; inv = 0; guardT = 9; heat = 100; energy = 0; heatLock = false; lastAirHit = 9;
  target: Actor | { x: number; y: number } | null = null; superN = 0;
  constructor() { super('dren', 4, 1, 0.7, 1.85, 100); }
}

export class Game {
  world = new World();
  p = new Player();
  boss = new Boss();
  foes: Actor[] = [];
  shots: Shot[] = [];
  flames: Flame[] = []; fireT = 0; fireTick = new Map<number, number>();
  vein: { x: number; y: number; t: number; max: number } | null = null;
  ev: Ev[] = [];
  save: Save = { ...FRESH };
  time = 0; stop = 0; slowT = 0; slowS = 1; training = false; over = false;
  combo = { n: 0, dmg: 0, t: 0, hooks: 0, used: new Map<string, number>(), best: 0 };
  private hold = 0;

  constructor(public input: Input) {}
  get master() { return this.save.master; }

  start(o: { cont?: Save | null; training?: boolean; master: boolean }) {
    this.training = !!o.training;
    this.save = { ...FRESH, ...(o.cont ?? {}), master: o.master };
    for (const k of ['frags', 'echoes', 'tips'] as const) this.save[k] = [...this.save[k]];
    if (this.training) { this.save.x = -100; this.save.level = 3; }
    this.over = false; this.world.glass = []; this.time = 0;
    this.respawn();
  }
  respawn() {
    const p = this.p, x = this.save.x;
    Object.assign(p, new Player(), { id: p.id });
    const l = LANTERNS.find(k => Math.abs(k[0] - x) < 1);
    p.x = x; p.y = l && l[1] < 0 ? this.world.ground(x, l[1] + 4) : this.world.surf(x);
    p.ground = true; p.inv = 1;
    if (this.training) p.energy = 100;
    this.shots = []; this.flames = []; this.vein = null; this.world.seal = false; this.boss.reset();
    if (this.save.won) this.boss.set('dead');
    this.combo = { n: 0, dmg: 0, t: 0, hooks: 0, used: new Map(), best: this.combo.best };
    this.stop = 0; this.slowT = 0;
    this.spawn();
    this.ev.push({ t: 'respawn' });
  }
  private mk(kind: Kind, x: number, y?: number) {
    const s = { hueco: [0.8, 1.85, 72], polilla: [1, 1, 40], coloso: [1.7, 3.1, 190] }[kind as 'hueco']!;
    const gy = y !== undefined && y < 0 ? this.world.ground(x, y + 4) : this.world.surf(x);
    const a = new Actor(kind, x, kind === 'polilla' ? gy + 4 : gy, s[0], s[1], s[2]);
    a.homeY = a.y;
    if (kind === 'coloso') { a.guard = a.guardMax = 45; a.weight = 1.35; }
    a.ground = kind !== 'polilla'; a.face = -1; a.attackCd = 0.6 + Math.random();
    this.foes.push(a);
    return a;
  }
  private spawn() {
    this.foes = [];
    if (this.training) {
      for (const [k, x] of [['hueco', -92], ['polilla', -84], ['coloso', -74]] as [Kind, number][]) { const a = this.mk(k, x); a.dummy = true; a.active = true; a.hp = a.max = a.max * 2.5; }
      return;
    }
    const s: [Kind, number, number?][] = [['hueco', 26], ['hueco', 48], ['hueco', 53], ['polilla', 86], ['hueco', 90], ['hueco', 112], ['hueco', 116], ['polilla', 124], ['coloso', 148], ['hueco', 162],
      ['hueco', 200], ['hueco', 206], ['polilla', 222], ['polilla', 230], ['hueco', 248], ['coloso', 262], ['hueco', 284], ['hueco', 290], ['hueco', 294], ['polilla', 334], ['polilla', 346], ['hueco', 352], ['coloso', 368], ['hueco', 374], ['hueco', 392],
      ['hueco', 428], ['hueco', 446], ['hueco', 452], ['polilla', 460], ['coloso', 470], ['polilla', 496], ['hueco', 500], ['hueco', 512], ['coloso', 522], ['hueco', 546], ['polilla', 552], ['hueco', 562], ['hueco', 566],
      ['hueco', 344, -18], ['polilla', 390, -15], ['hueco', 410, -15], ['coloso', 446, -19], ['hueco', 478, -18], ['hueco', 516, -17], ['polilla', 540, -18], ['hueco', 562, -20],
      ['hueco', 612, -22], ['hueco', 618, -22], ['polilla', 634, -20], ['coloso', 660, -19], ['hueco', 666, -19], ['polilla', 686, -22], ['hueco', 704, -24], ['hueco', 710, -24], ['coloso', 728, -22], ['polilla', 736, -21], ['hueco', 752, -22]];
    for (const [k, x, y] of s) this.mk(k, x, y);
  }

  step(real: number) {
    this.input.now += real;
    if (this.stop > 0) { this.stop -= real; return; }
    if (this.slowT > 0) this.slowT -= real;
    const d = real * (this.slowT > 0 ? this.slowS : 1);
    this.time += d;
    const c = this.combo;
    if (c.n) { c.t -= d; if (c.t <= 0) this.endCombo(); }
    this.player(d);
    this.fire(d);
    for (const f of this.foes) this.foe(f, d);
    if (this.training) for (const f of this.foes) if (f.dead && f.t > 1.4) { const x = f.home; Object.assign(f, { x, y: f.homeY, hp: f.max, guard: f.guardMax, dazedOnce: false, vx: 0, vy: 0, stun: 0, launched: false, glassy: 0 }); f.set('idle'); }
    if (this.boss.state !== 'dead') this.boss.update(this, d);
    this.shoot(d);
    this.exploration();
    for (const g of this.world.glass) {
      g.life! -= d;
      if (g.life! <= 0 && g.boom && this.save.level >= 3) this.shatter(g.x0, g.y0, 14);
    }
    this.world.glass = this.world.glass.filter(g => g.life! > 0);
  }
  slow(t: number, s: number) { this.slowT = t * (this.master ? 0.4 : 1); this.slowS = s; }
  private endCombo() { const c = this.combo; if (c.n > 2) this.ev.push({ t: 'comboEnd', n: c.n, dmg: c.dmg }); c.best = Math.max(c.best, c.n); c.n = 0; c.dmg = 0; c.hooks = 0; c.used.clear(); }

  // ───────────── Jugador ─────────────
  private player(d: number) {
    const p = this.p, i = this.input, w = this.world;
    p.t += d; p.flash = Math.max(0, p.flash - d); p.inv = Math.max(0, p.inv - d); p.guardT += d; p.lastAirHit += d; p.chainT -= d;
    if (p.chainT <= 0) p.chain = 0;
    if (p.dead) { p.vx *= 1 - 5 * d; p.move(d, w, G); if (p.t > 2.4) this.respawn(); return; }
    const dir = (i.held.has('right') ? 1 : 0) - (i.held.has('left') ? 1 : 0);
    if (!this.flames.length && !this.vein) { p.heat = Math.min(100, p.heat + 26 * d); if (p.heat > 25) p.heatLock = false; }
    if (this.training) p.energy = Math.min(100, p.energy + 12 * d);

    switch (p.state) {
      case 'super': this.doSuper(d); return;
      case 'finish': this.doFinish(); return;
      case 'zip': {
        const t = p.target!;
        const tx = t.x, ty = t instanceof Actor ? t.y + t.h * 0.25 : t.y - 1;
        const dx = tx - Math.sign(tx - p.x || 1) * (t instanceof Actor ? 1.1 : 0) - p.x, dy = ty - p.y, l = Math.hypot(dx, dy), v = 42;
        p.face = Math.sign(tx - p.x) || p.face;
        if (l < v * d + 0.3 || p.t > 0.7) {
          p.jumps = 1; p.airDash = true; p.set('idle'); p.vx = 0; p.inv = 0.15;
          if (t instanceof Actor) { p.vy = 3.5; p.ground = false; if (!t.ground) { t.vy = 3.5; t.vx = 0; } this.slow(0.35, 0.35); this.ev.push({ t: 'arrive', x: p.x, y: p.y + 1 }); }
          else p.vy = 12;
        } else { p.x += dx / l * v * d; p.y += dy / l * v * d; p.vx = p.vy = 0; p.ground = false; }
        return;
      }
      case 'dodge':
        p.vx = p.face * 17; p.vy = 0; p.move(d, w, p.ground ? G : 0);
        if (p.t > 0.2) { p.vx = p.face * 6; p.set('idle'); }
        return;
      case 'dive': {
        p.vx = p.face * 3; p.vy = -30;
        this.strike(MOVES.ah, { box: [-0.8, -1.4, 1.4, 1.6], dmg: 14, kx: 1, ky: -30, stun: 1.2, id: 'slam' });
        if (p.move(d, w, 0)) {
          this.ev.push({ t: 'quake', x: p.x, y: p.y, k: 0.8 }); this.slow(0.15, 0.4);
          for (const f of this.targets()) if (Math.abs(f.x - p.x) < 3.4 && Math.abs(f.y - p.y) < 1.6 && !p.hitIds.has(f.id)) this.hit(f, { dmg: 9, kx: Math.sign(f.x - p.x) * 4, ky: 9, stun: 0.8, id: 'shock', heavy: true });
          p.set('land'); p.jumps = 2;
        }
        return;
      }
      case 'hurt':
        p.vx *= 1 - 2 * d; if (p.move(d, w, G)) p.jumps = 2;
        if (p.t > 0.38) p.set('idle');
        return;
    }

    // Remate
    const daz = this.targets().find(f => f.state === 'dazed' && Math.abs(f.x - p.x) < (f === this.boss ? 5 : 2.8) && Math.abs(f.y - p.y) < 2.5);
    if (daz && i.has('H') && (i.motion('dd', p.face, 0.7) || !this.master)) { i.drop('H', 'L'); this.finishStart(daz); return; }

    const canAct = p.state === 'idle' || p.state === 'guard' || (p.state === 'land' && p.t > 0.12);
    const canCancel = canAct || (p.state === 'move' && p.t > p.move_!.cancel && (p.connected || p.t > p.move_!.cancel + 0.1));
    if (p.state === 'land' && p.t > 0.26) p.set('idle');

    if (i.has('super') && p.energy >= 100 && canCancel) {
      i.drop('super');
      if (this.near(13).length) { p.energy = 0; p.set('super'); p.superN = 0; p.inv = 3; this.ev.push({ t: 'super', x: p.x, y: p.y + 1 }); this.stop = 0.35; return; }
    }
    if (i.has('dodge') && (canCancel || (p.state === 'move' && p.t > 0.08)) && (p.ground || p.airDash)) {
      i.drop('dodge'); if (!p.ground) p.airDash = false;
      if (dir) p.face = dir;
      p.set('dodge'); p.inv = 0.26; this.ev.push({ t: 'dodge', x: p.x, y: p.y + 1 }); return;
    }
    if (i.has('hook') && canCancel) { i.drop('hook'); if (this.hook()) return; }
    if (canCancel) this.attack(dir);
    if (i.has('up') && (canCancel || p.state === 'move' && p.connected)) this.jump();
    if (p.state !== 'move' && p.state !== 'land') {
      if (i.held.has('guard') && p.ground) { if (p.state !== 'guard') { p.set('guard'); p.guardT = 0; } }
      else if (p.state === 'guard') p.set('idle');
    }

    if (p.state === 'move') {
      const m = p.move_!;
      if (p.t >= m.on[0] && p.t <= m.on[1]) this.strike(m, { box: m.box as any, dmg: m.dmg, kx: m.kx, ky: m.ky, stun: m.stun, id: p.moveId });
      // Mantener el golpe fuerte lo convierte en Colmillo Solar.
      if (p.charge && p.moveId === 'h1') { if (!i.held.has('H')) p.charge = false; else if (p.t > 0.15) { this.begin('launch'); return; } }
      if (p.ground) p.vx *= 1 - Math.min(1, 7 * d);
      if (p.t > m.dur) p.set('idle');
    } else {
      const guard = p.state === 'guard', crouch = p.ground && i.held.has('down');
      const goal = guard || crouch || p.state === 'land' ? 0 : dir * RUN;
      p.vx += clamp(goal - p.vx, -(p.ground ? 75 : 42) * d, (p.ground ? 75 : 42) * d);
      if (dir && !guard) p.face = dir;
    }
    const slowFall = !p.ground && p.lastAirHit < 0.35 ? 0.35 : 1;
    const g = p.vy > 0 && !i.held.has('up') && p.state !== 'move' ? G * 1.5 : G;
    const was = p.ground, land = p.move(d, w, g * slowFall);
    if (land) { p.jumps = 2; p.airDash = true; if (p.state === 'move' && p.moveId !== 'launch' && p.moveId !== 'launchX') p.set('idle'); if (land > 9) this.ev.push({ t: 'land', x: p.x, y: p.y, v: land }); this.combo.hooks = 0; }
    if (was && !p.ground) p.coyote = 0.1; else p.coyote -= d;
    if (!p.ground && p.coyote <= 0 && p.jumps === 2) p.jumps = 1;
  }
  private jump() {
    const p = this.p, i = this.input;
    if (i.held.has('down') && p.ground && this.world.floor(p.x, p.y + 0.1) > this.world.ground(p.x, p.y + 0.1) + 0.05) { i.drop('up'); p.drop = 0.25; p.ground = false; p.y -= 0.1; p.jumps = 1; return; }
    if (p.jumps <= 0) return;
    i.drop('up');
    const dbl = !p.ground && p.coyote <= 0;
    p.jumps = dbl ? 0 : 1; p.vy = dbl ? JUMP * 0.93 : JUMP; p.ground = false; p.coyote = 0; p.set('idle');
    this.ev.push({ t: dbl ? 'jump2' : 'jump', x: p.x, y: p.y });
  }
  private begin(id: MoveId) {
    const p = this.p, m: Move = MOVES[id];
    p.set('move'); p.move_ = m; p.moveId = id; p.hitIds.clear(); p.connected = false; p.charge = id === 'h1';
    if (m.push) p.vx = p.face * m.push;
    if (m.lift) { p.vy = m.lift; p.ground = false; p.jumps = 1; }
    if (!p.ground && !m.lift && p.lastAirHit < 1) p.vy = Math.max(p.vy, 1.5);
    this.ev.push({ t: 'swing', id, fire: !!m.fire, heavy: !!m.heavy, name: m.name, x: p.x, y: p.y + 1, face: p.face });
  }
  private attack(dir: number) {
    const p = this.p, i = this.input;
    const L = i.has('L'), H = i.has('H'), E = i.has('fire');
    if (!L && !H && !E) return;
    if (dir) p.face = dir;
    if (E) {
      if (p.ground && i.held.has('down') && !this.vein && !this.flames.length && p.heat > 25) {
        i.drop('fire'); this.begin('vein'); this.vein = { x: p.x + p.face, y: p.y, t: 0, max: 1.4 + this.save.level * 0.6 }; return;
      }
      if (!this.flames.length && !this.vein && !p.heatLock && i.held.has('fire')) {
        i.drop('fire');
        this.fireT = 0; this.fireTick.clear();
        for (let k = 0; k < (this.save.level >= 3 ? 2 : 1); k++) this.flames.push({ x: p.x + p.face * 0.6, y: p.y + 1.3, vx: p.face * 6, vy: 2, path: [], off: k });
        this.ev.push({ t: 'ignite', x: p.x, y: p.y + 1.2 });
      }
      if (!L && !H) return;
    }
    if (H) {
      i.drop('H');
      if (i.motion('fdf', p.face, 0.7)) return this.begin('launchX');
      if (p.ground && i.motion('db', p.face)) return this.begin('claw');
      if (p.ground) return this.begin(i.held.has('down') ? 'launch' : p.chain === 2 ? 'h3' : 'h1');
      if (i.held.has('down') || p.lastAirHit < 0.6) { p.hitIds.clear(); p.set('dive'); this.ev.push({ t: 'swing', id: 'dive', name: 'Caída del Horno', fire: true, heavy: true, x: p.x, y: p.y + 1, face: p.face }); return; }
      return this.begin('ah');
    }
    if (L) {
      i.drop('L');
      if (p.ground && i.motion('df', p.face)) {
        this.begin('trail');
        this.shots.push({ kind: 'trail', x: p.x + p.face, y: p.y, vx: p.face * 14, vy: 0, t: 0, life: 1.1 + this.save.level * 0.25, dmg: 12, mine: true, hit: new Set() });
        return;
      }
      const n = p.chain; p.chain = n >= 2 ? 0 : n + 1; p.chainT = 0.65;
      if (p.ground) { if (n >= 2) { p.chain = 1; this.begin('l1'); } else this.begin(n ? 'l2' : 'l1'); }
      else this.begin((['a1', 'a2', 'a3'] as const)[Math.min(n, 2)]);
    }
  }
  targets(): Actor[] { const r = this.foes.filter(f => !f.dead && f.state !== 'finished'); if (this.boss.up && !this.boss.dead && this.boss.state !== 'finished') r.push(this.boss); return r; }
  near(r: number) { const p = this.p; return this.targets().filter(f => Math.hypot(f.x - p.x, f.y - p.y) < r); }
  private hook() {
    const p = this.p, a = this.input.aim, ox = p.x, oy = p.y + 1.2;
    const range = this.master ? 13 : 17, cone = this.master ? 0.5 : 1.35;
    const aim = Math.atan2(a.y - oy, a.x - ox);
    let best: Actor | { x: number; y: number } | null = null, bs = 1e9;
    const test = (t: Actor | { x: number; y: number }, y: number, bonus: number) => {
      const l = Math.hypot(t.x - ox, y - oy);
      if (l > range) return;
      let da = Math.abs(Math.atan2(y - oy, t.x - ox) - aim); if (da > Math.PI) da = 2 * Math.PI - da;
      const near = Math.hypot(t.x - a.x, y - a.y) < 2.5;
      if (da > cone && !near) return;
      const s = da * 5 + l * 0.3 + Math.hypot(t.x - a.x, y - a.y) * 0.4 - bonus;
      if (s < bs) { bs = s; best = t; }
    };
    if (this.combo.hooks < 3) for (const f of this.targets()) if (f !== this.boss) test(f, f.cy, f.launched ? 6 : 0);
    for (const [x, y] of ANCHORS) test({ x, y }, y, 0);
    if (!best) { this.ev.push({ t: 'nohook' }); return false; }
    const b = best as Actor | { x: number; y: number };
    if (b instanceof Actor) {
      this.combo.hooks++; b.stun = Math.max(b.stun, 0.9);
      if (this.combo.n) this.combo.t = 2;
      if (b.launched && b.vy > 0 && b.vy < 8) { p.energy = Math.min(100, p.energy + 8); this.ev.push({ t: 'perfect', x: b.x, y: b.cy }); }
    }
    p.target = b; p.set('zip'); p.inv = 0.5;
    this.ev.push({ t: 'hook', x: b.x, y: b instanceof Actor ? b.cy : b.y });
    return true;
  }
  private strike(m: Move, o: { box: number[]; dmg: number; kx: number; ky: number; stun: number; id: string }) {
    const p = this.p, [a, y0, b, y1] = o.box;
    const x0 = Math.min(p.x + a * p.face, p.x + b * p.face), x1 = Math.max(p.x + a * p.face, p.x + b * p.face);
    for (const f of this.targets()) {
      if (p.hitIds.has(f.id)) continue;
      const bx = f === this.boss ? this.boss.boxes() : [{ x0: f.x - f.w / 2, x1: f.x + f.w / 2, y0: f.y, y1: f.y + f.h }];
      if (!bx.some(k => k.x1 > x0 && k.x0 < x1 && k.y1 > p.y + y0 && k.y0 < p.y + y1)) continue;
      p.hitIds.add(f.id); p.connected = true;
      if (!p.ground) { p.lastAirHit = 0; if (p.state === 'move' && !m.lift) p.vy = Math.max(p.vy, o.ky > 8 ? 7 : 3.2); }
      this.hit(f, { ...o, kx: o.kx * p.face, heavy: !!m.heavy, fire: !!m.fire });
    }
    for (const g of this.world.glass) if (g.life! > 0.05 && g.x1 > x0 && g.x0 < x1 && g.y0 > p.y + y0 && g.y0 < p.y + y1 && this.save.level >= 2 && m.heavy && g.boom) { g.life = 0; g.boom = false; this.shatter(g.x0, g.y0, 16); }
  }
  private shatter(x: number, y: number, dmg: number) {
    this.ev.push({ t: 'shatter', x, y, n: 14 });
    for (const f of this.targets()) if (Math.hypot(f.x - x, f.cy - y) < 2.6) this.hit(f, { dmg, kx: Math.sign(f.x - x) * 4, ky: 8, stun: 0.6, id: 'glass' });
  }

  hit(f: Actor, o: { dmg: number; kx: number; ky: number; stun: number; id: string; heavy?: boolean; fire?: boolean; light?: boolean }) {
    if (f.dead || f.state === 'finished') return;
    const c = this.combo, p = this.p, rep = c.used.get(o.id) ?? 0;
    c.used.set(o.id, rep + 1);
    let dmg = o.dmg * Math.max(0.3, Math.pow(0.94, c.n)) * Math.max(0.4, 1 - rep * 0.12) * (this.master ? 1.25 : 1) * (1 + (this.save.level - 1) * 0.15);
    const boss = f === this.boss, guarded = f.guard > 0 && o.id !== 'claw' && o.id !== 'super';
    if (f.guard > 0) {
      const n = o.dmg * (o.heavy ? 1.1 : 0.6);
      if (boss) this.boss.breakGuard(this, n * (o.light ? 0.25 : o.id === 'super' || o.id === 'glass' ? 0.3 : 0.7));
      else { f.guard -= n * (o.id === 'claw' ? 2 : 1); f.guardWait = 5; if (f.guard <= 0) { f.guard = 0; f.set('hurt'); f.stun = 1.6; this.ev.push({ t: 'break', x: f.x, y: f.cy }); } }
      if (guarded) dmg *= 0.4;
    }
    if (f.state === 'dazed') dmg = 0;
    // Cada fase de la jefa se juega completa: su vida no baja del umbral hasta que cambia.
    if (boss && this.boss.phase < 3) { const lim = f.max * (this.boss.phase === 1 ? 0.66 : 0.33) - 1; if (f.hp - dmg < lim) { dmg = Math.max(0, f.hp - lim); if (f.state === 'stagger') { f.guard = f.guardMax; f.set('idle'); } } }
    f.hp -= dmg; f.flash = 0.12; f.active = true;
    c.n++; c.dmg += dmg; c.t = 2.1;
    p.energy = Math.min(100, p.energy + (o.light ? 0.8 : 2.6) * (this.master ? 1.3 : 1));
    if (!boss && !guarded && f.state !== 'dazed') {
      f.set('hurt'); f.stun = o.stun; f.face = Math.sign(p.x - f.x) || f.face;
      f.vx = o.kx / f.weight;
      if (o.ky > 0 && (o.ky > 6 || !f.ground)) { f.vy = o.ky / Math.sqrt(f.weight); f.ground = false; f.launched = true; }
      if (o.ky < 0) { f.vy = o.ky; f.ground = false; f.launched = true; f.slammed = true; }
    }
    const big = !!o.heavy;
    if (!o.light) this.stop = Math.max(this.stop, big ? 0.075 : 0.04);
    this.ev.push({ t: 'hit', x: f.x - Math.sign(f.x - p.x) * f.w * 0.3, y: boss ? clamp(p.y + 1.2, f.y, f.y + 5) : f.cy, dmg, heavy: big, fire: !!o.fire, light: !!o.light, guarded, n: c.n });
    if ((o.id === 'launch' || o.id === 'launchX') && f.launched) { this.slow(0.75, 0.3); this.ev.push({ t: 'launch', id: f.id }); }
    if (f.hp <= 0) this.lethal(f);
  }
  private lethal(f: Actor) {
    if (f === this.boss) { if (f.state !== 'dazed') { f.hp = 1; f.set('dazed'); this.shots = []; this.boss.fissures = []; this.slow(1, 0.25); this.ev.push({ t: 'break', x: f.x, y: f.y + 4 }); } return; }
    if (f.kind !== 'polilla' && !f.dazedOnce && !f.launched && f.ground) { f.dazedOnce = true; f.hp = 1; f.set('dazed'); f.vx = 0; this.ev.push({ t: 'dazed', x: f.x, y: f.y + f.h }); return; }
    this.kill(f);
  }
  private kill(f: Actor, bonus = 0) {
    f.hp = 0; f.set('dead');
    this.ev.push({ t: 'kill', x: f.x, y: f.cy, kind: f.kind });
    if (!this.training) this.gain({ hueco: 12, polilla: 10, coloso: 30, madre: 200, dren: 0 }[f.kind] + bonus + Math.min(12, this.combo.n));
  }
  private gain(n: number) {
    const s = this.save; s.xp += n;
    while (s.level < 3 && s.xp >= XP_LEVEL[s.level]) { s.level++; this.p.hp = 100; this.ev.push({ t: 'level', n: s.level, text: LOST[s.level - 1] }); }
  }
  private doSuper(d: number) {
    const p = this.p;
    p.vx = p.vy = 0; p.inv = 0.5;
    if (p.t < 0.11) return;
    p.t = 0; p.superN++;
    const t = this.near(16);
    if (p.superN > 12 || !t.length) {
      for (const f of t) this.hit(f, { dmg: 26, kx: Math.sign(f.x - p.x) * 8, ky: 13, stun: 1.2, id: 'superEnd', heavy: true, fire: true });
      this.ev.push({ t: 'superEnd', x: p.x, y: p.y + 1 }); this.slow(0.8, 0.25);
      p.set('idle'); p.vy = 5; p.ground = false; p.jumps = 1; return;
    }
    const f = t[p.superN % t.length], s = p.superN % 2 ? 1 : -1;
    const nx = f.x + s * (f.w / 2 + 1.1), ox = p.x, oy = p.y;
    if (!this.world.solid(nx, f.y + 1)) { p.x = nx; p.y = f === this.boss ? f.y + (p.superN % 4) : Math.max(f.y, this.world.ground(nx, f.y + 1.5)); }
    p.ground = false; p.face = Math.sign(f.x - p.x) || 1;
    this.ev.push({ t: 'blink', x0: ox, y0: oy + 1, x: p.x, y: p.y + 1, face: p.face });
    this.hit(f, { dmg: 9, kx: 0, ky: f.ground ? 0 : 3, stun: 0.6, id: 'super', fire: true });
  }
  private finishStart(f: Actor) {
    const p = this.p;
    p.target = f; p.set('finish'); p.inv = 4; p.vx = 0; p.superN = 0; f.set('finished'); f.vx = 0;
    if (f !== this.boss) { const nx = f.x - p.face * 1.15; if (!this.world.solid(nx, f.y + 1)) { p.x = nx; p.y = this.world.floor(nx, f.y + 0.5); } p.face = Math.sign(f.x - p.x) || 1; }
    this.ev.push({ t: 'finish', x: f.x, y: f.cy, boss: f === this.boss });
  }
  private doFinish() {
    const p = this.p, f = p.target as Actor;
    f.glassy = clamp((p.t - 0.35) / 0.6, 0, 1);
    if (p.superN === 0 && p.t > 0.4) { p.superN = 1; this.ev.push({ t: 'glassify', x: f.x, y: f.cy }); }
    if (p.superN === 1 && p.t > 1.25) {
      p.superN = 2; this.stop = 0.12;
      const boss = f === this.boss;
      this.ev.push({ t: 'shatter', x: f.x, y: f.cy, n: boss ? 260 : 90, big: true }); this.ev.push({ t: 'fatal' });
      this.kill(f, 14); p.hp = Math.min(100, p.hp + 18); p.energy = Math.min(100, p.energy + 20);
      if (boss) { this.save.won = true; this.world.seal = false; this.ev.push({ t: 'win' }); this.store(); }
    }
    if (p.t > 1.7) p.set('idle');
  }
  hurt(dmg: number, kx: number, ky: number, by: Actor | null): 'parry' | 'block' | 'hit' | '' {
    const p = this.p;
    if (p.inv > 0 || p.dead) return '';
    if (p.state === 'guard' && by) {
      if (p.guardT < 0.2) {
        p.inv = 0.4; p.energy = Math.min(100, p.energy + 18); this.stop = 0.1; this.slow(0.7, 0.3); this.ev.push({ t: 'parry', x: p.x + p.face * 0.6, y: p.y + 1.2 });
        if (by !== this.boss) { by.stun = 1.5; by.guard = Math.max(0, by.guard - 25); by.set('hurt'); }
        p.set('idle'); return 'parry';
      }
      p.hp -= dmg * 0.15; p.vx = kx * 0.6; p.inv = 0.15; this.ev.push({ t: 'block', x: p.x + p.face * 0.6, y: p.y + 1.2 });
      if (p.hp > 0) return 'block';
    } else p.hp -= dmg * (this.master ? 1.2 : 1);
    if (this.training) p.hp = Math.max(p.hp, 20);
    p.flash = 0.2; p.inv = 0.75; p.vx = kx; p.vy = ky; if (ky > 0) p.ground = false;
    this.stop = 0.06; this.ev.push({ t: 'hurt', x: p.x, y: p.y + 1, dmg });
    this.endFire(false); this.vein = null;
    if (p.hp <= 0) { p.hp = 0; p.set('dead'); this.slow(1.2, 0.3); this.ev.push({ t: 'death' }); } else p.set('hurt');
    return 'hit';
  }

  // ───────────── Fuego dirigido ─────────────
  private fire(d: number) {
    const p = this.p, a = this.input.aim, lv = this.save.level;
    if (this.flames.length) {
      this.fireT += d; p.heat = Math.max(0, 100 * (1 - this.fireT / FIRE_TIME[lv]));
      this.flames.forEach((f, k) => {
        const ang = this.time * 5 + k * Math.PI, r = this.flames.length > 1 ? 1.1 : 0;
        const tx = a.x + Math.cos(ang) * r, ty = a.y + Math.sin(ang) * r, dx = tx - f.x, dy = ty - f.y, l = Math.hypot(dx, dy) || 1;
        const v = Math.min(21, l * 7), q = 1 - Math.exp(-9 * d);
        f.vx += (dx / l * v - f.vx) * q; f.vy += (dy / l * v - f.vy) * q;
        const nx = f.x + f.vx * d, ny = f.y + f.vy * d;
        if (!this.world.solid(nx, f.y)) f.x = nx; else f.vx *= -0.3;
        if (!this.world.solid(f.x, ny)) f.y = ny; else f.vy *= -0.3;
        const e = f.path[f.path.length - 1];
        if (!e || Math.hypot(e.x - f.x, e.y - f.y) > 0.28) { f.path.push({ x: f.x, y: f.y }); if (f.path.length > 14 + lv * 6) f.path.shift(); }
        for (const t of this.targets()) {
          if (this.time < (this.fireTick.get(t.id) ?? 0)) continue;
          const bx = t === this.boss ? this.boss.boxes() : [{ x0: t.x - t.w / 2, x1: t.x + t.w / 2, y0: t.y, y1: t.y + t.h }];
          if (![...f.path, f].some(q => bx.some(b => q.x > b.x0 - 0.45 && q.x < b.x1 + 0.45 && q.y > b.y0 - 0.4 && q.y < b.y1 + 0.4))) continue;
          this.fireTick.set(t.id, this.time + 0.17); t.burn = 1.2;
          this.hit(t, { dmg: 3 + lv, kx: clamp(f.vx * 0.25, -4, 4), ky: t.ground ? 0 : clamp(f.vy * 0.4 + 3, 2, 8), stun: 0.3, id: 'fire' + Math.floor(this.fireT), light: true, fire: true });
        }
      });
      if (!this.input.held.has('fire') || p.heat <= 0) this.endFire(true);
    }
    const v = this.vein;
    if (v) {
      v.t += d; p.heat = Math.max(0, p.heat - 24 * d);
      const nx = v.x + clamp(a.x - v.x, -15 * d, 15 * d), gy = this.world.floor(nx, v.y + 0.7);
      if (Math.abs(gy - v.y) < 1.2) { v.x = nx; v.y = gy; }
      if (v.t > 0.18 && (!this.input.held.has('fire') || v.t > v.max || p.heat <= 0)) {
        this.ev.push({ t: 'erupt', x: v.x, y: v.y, k: lv });
        for (const f of this.targets()) if (Math.abs(f.x - v.x) < 1.6 + lv * 0.35 + f.w / 2 && f.y < v.y + 5 && f.y > v.y - 1) this.hit(f, { dmg: 18, kx: 0, ky: 17, stun: 1.2, id: 'vein', heavy: true, fire: true });
        this.vein = null;
      }
    }
  }
  private endFire(glass: boolean) {
    if (!this.flames.length) return;
    this.p.heatLock = this.p.heat < 25;
    if (glass && this.save.level >= 2) for (const f of this.flames) {
      const q = [...f.path, { x: f.x, y: f.y }];
      for (let k = 1; k < q.length; k++) {
        const [a, b] = q[k - 1].x < q[k].x ? [q[k - 1], q[k]] : [q[k], q[k - 1]];
        this.world.glass.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, kind: 'glass', life: 6 + k * 0.02, boom: k % 9 === 4 });
      }
      this.ev.push({ t: 'glass', x: f.x, y: f.y });
    }
    this.ev.push({ t: 'fireEnd', x: this.flames[0].x, y: this.flames[0].y });
    this.flames = [];
  }

  // ───────────── Enemigos ─────────────
  private foe(f: Actor, d: number) {
    const p = this.p, w = this.world, dx = p.x - f.x, dist = Math.abs(dx), dy = p.y - f.y;
    f.t += d; f.flash = Math.max(0, f.flash - d); f.burn = Math.max(0, f.burn - d);
    if (f.dead || f.state === 'finished') return;
    if (!f.active) { if (dist < 17 && Math.abs(dy) < 9) { f.active = true; this.ev.push({ t: 'alert', x: f.x, y: f.y + f.h, kind: f.kind }); } else if (dist > 45) return; }
    else if (dist > 50 && !f.dummy) { f.active = false; f.x = f.home; f.y = f.homeY; f.hp = f.max; f.guard = f.guardMax; f.set('idle'); return; }
    if (f.guardMax && f.guard < f.guardMax) { f.guardWait -= d; if (f.guardWait <= 0 && f.state !== 'dazed') f.guard = f.guardMax; }
    const fly = f.kind === 'polilla';

    if (f.state === 'hurt') {
      f.stun -= d;
      const g = f.launched || !fly ? G * (0.62 + this.combo.n * 0.018) * f.weight : 0;
      if (p.state === 'zip' && p.target === f) { f.vx = 0; f.vy = 0; return; }
      if (f.ground) f.vx *= 1 - Math.min(1, 6 * d);
      const land = f.move(d, w, g);
      if (land) {
        if (f.slammed) { f.slammed = false; f.vy = 8; f.ground = false; this.ev.push({ t: 'quake', x: f.x, y: f.y, k: 0.6 }); f.hp -= 6; if (f.hp <= 0) this.kill(f); return; }
        if (f.launched) { f.launched = false; f.set('down'); f.vx *= 0.3; this.ev.push({ t: 'dust', x: f.x, y: f.y }); return; }
      }
      if (f.stun <= 0 && (f.ground || fly)) { f.launched = false; f.set('idle'); f.attackCd = Math.max(f.attackCd, 0.35); }
      return;
    }
    if (f.state === 'down') { f.vx *= 1 - Math.min(1, 8 * d); f.move(d, w, G); if (f.t > 0.7) { f.set('idle'); if (fly) f.vy = 6; } return; }
    if (f.state === 'dazed') { f.vx = 0; f.move(d, w, G); if (f.t > 3.5) { f.hp = Math.max(f.hp, f.max * 0.2); f.set('idle'); } return; }
    if (f.dummy) { f.face = Math.sign(dx) || 1; f.vx = clamp((f.home - f.x) * 2, -2, 2); if (Math.abs(f.vx) < 0.2) f.vx = 0; if (fly) f.vy = clamp((f.homeY - f.y) * 3, -4, 4); f.move(d, w, G, fly); return; }
    if (!f.active || p.dead) { f.vx = 0; f.move(d, w, G, fly); return; }

    f.attackCd -= d;
    if (fly) {
      f.face = Math.sign(dx) || 1;
      const tx = p.x - f.face * 6, ty = p.y + 4 + Math.sin(this.time * 2 + f.id);
      f.vx += clamp((tx - f.x) * 1.5 - f.vx, -12 * d, 12 * d); f.vy += clamp((ty - f.y) * 2 - f.vy, -14 * d, 14 * d);
      if (f.state === 'wind') { f.vx *= 0.9; if (f.t > 0.55) { const l = Math.hypot(dx, dy + 0.4); this.shots.push({ kind: 'orb', x: f.x, y: f.y + 0.4, vx: dx / l * 9, vy: (dy + 0.6) / l * 9, t: 0, life: 3, dmg: 9, mine: false }); this.ev.push({ t: 'spit', x: f.x, y: f.y }); f.set('idle'); f.attackCd = 2 + Math.random(); } }
      else if (f.attackCd <= 0 && dist < 11) f.set('wind');
      f.move(d, w, 0, true);
      return;
    }
    const big = f.kind === 'coloso', reach = big ? 3 : 1.9, wind = big ? 0.85 : 0.5;
    switch (f.state) {
      case 'wind':
        f.vx = 0;
        if (f.t > wind) {
          f.set('hit'); f.vx = f.face * (big ? 2 : 6);
          if (big) { this.ev.push({ t: 'quake', x: f.x + f.face * 1.6, y: f.y, k: 0.7 }); this.shots.push({ kind: 'wave', x: f.x + f.face * 2, y: f.y, vx: f.face * 9, vy: 0, t: 0, life: 0.8, dmg: 10, mine: false }); }
          else this.ev.push({ t: 'foeSwing', x: f.x, y: f.y + 1 });
        }
        break;
      case 'hit':
        f.vx *= 1 - Math.min(1, 5 * d);
        if (f.t < 0.16 && dx * f.face > -0.4 && dist < reach + 0.3 && Math.abs(dy) < (big ? 2.6 : 1.7)) this.hurt(big ? 18 : 10, f.face * (big ? 10 : 6), big ? 7 : 3, f);
        if (f.state === 'hit' && f.t > (big ? 0.9 : 0.5)) { f.set('idle'); f.attackCd = 0.8 + Math.random() * 1.2; }
        break;
      default: {
        f.face = Math.sign(dx) || 1;
        const busy = this.foes.filter(o => o !== f && !o.dead && (o.state === 'wind' || o.state === 'hit') && Math.abs(o.x - p.x) < 8).length;
        const want = f.attackCd <= 0 && busy < 2 ? reach * 0.8 : reach + 1.6;
        const v = big ? 2.6 : 4.6;
        f.vx = dist > want ? f.face * v : dist < want - 1 ? -f.face * v * 0.5 : 0;
        if (f.attackCd <= 0 && dist < reach && Math.abs(dy) < 2.2 && busy < 2) f.set('wind');
        else if (!big && f.ground && dy > 2 && dist < 5 && Math.random() < d * 0.8) { f.vy = 13; f.ground = false; }
        // Evita caer por los pozos.
        if (f.ground && w.floor(f.x + f.vx * 0.25, f.y + 0.6) < f.y - 5) f.vx = 0;
      }
    }
    f.move(d, w, G);
  }

  private shoot(d: number) {
    const p = this.p;
    for (const s of this.shots) {
      s.t += d;
      if (s.kind === 'trail' || s.kind === 'wave') {
        if (s.kind === 'trail') { const want = this.input.aim.x > s.x ? 14 : -14; s.vx += clamp(want - s.vx, -40 * d, 40 * d); }
        const nx = s.x + s.vx * d;
        if (this.world.solid(nx, s.y + 0.9)) { s.t = 99; continue; }
        s.x = nx; s.y = this.world.floor(nx, s.y + 0.8);
      } else { s.x += s.vx * d; s.y += s.vy * d; }
      if (s.mine) {
        for (const f of this.targets()) if (!s.hit!.has(f.id) && Math.abs(f.x - s.x) < f.w / 2 + 0.8 && f.y < s.y + 1.8 && f.y + f.h > s.y) { s.hit!.add(f.id); this.hit(f, { dmg: s.dmg, kx: Math.sign(s.vx) * 2, ky: 9, stun: 0.8, id: 'trail', fire: true }); }
        continue;
      }
      const r = s.kind === 'slag' ? 1.1 : 0.7, low = s.kind === 'wave' ? 1 : p.h;
      if (Math.abs(s.x - p.x) < r && s.y + (s.kind === 'wave' ? 1 : 0.4) > p.y && s.y - (s.kind === 'wave' ? 0 : 0.4) < p.y + low) {
        const src = this.foes[0] ?? this.boss, res = this.hurt(s.dmg, Math.sign(s.vx || p.x - s.x) * 6, 5, s.kind === 'orb' ? new Actor('polilla', s.x, s.y, 1, 1, 1) : src === this.boss ? src : this.boss);
        if (res === 'parry' && s.kind === 'orb') { s.mine = true; s.hit = new Set(); s.vx *= -2; s.vy *= -2; s.dmg = 25; s.t = 0; continue; }
        if (res) s.t = 99;
      }
      if (s.kind !== 'wave' && this.world.solid(s.x, s.y)) { this.ev.push({ t: s.kind === 'slag' ? 'splash' : 'puff', x: s.x, y: s.y + 0.3 }); if (s.kind === 'slag' && Math.abs(p.x - s.x) < 1.8 && p.y < s.y + 1.4) this.hurt(s.dmg, Math.sign(p.x - s.x) * 6, 6, this.boss); s.t = 99; }
    }
    this.shots = this.shots.filter(s => s.t < s.life);
  }

  // ───────────── Exploración ─────────────
  private exploration() {
    if (this.training) return;
    const p = this.p, s = this.save, under = p.y < this.world.surf(p.x) - 4;
    LANTERNS.forEach(([x, y]) => {
      if (Math.abs(p.x - x) < 1.6 && under === y < 0 && p.ground && s.x !== x) { s.x = x; p.hp = 100; this.store(); this.ev.push({ t: 'lantern', x, y: p.y }); }
    });
    FRAGMENTS.forEach(([x, y], n) => { if (!s.frags.includes(n) && Math.hypot(p.x - x, p.y + 1 - y) < 1.7) { s.frags.push(n); this.gain(25); this.store(); this.ev.push({ t: 'fragment', n, x, y }); } });
    ECHOES.forEach((e, n) => { if (!s.echoes.includes(n) && !!e.under === under && p.x > e.x && p.x < e.x + 25) { s.echoes.push(n); this.ev.push({ t: 'echo', who: e.who, text: e.text }); } });
    TIPS.forEach((e, n) => { if (!s.tips.includes(n) && !under && p.x > e.x && p.x < e.x + 18) { s.tips.push(n); this.ev.push({ t: 'tip', text: e.text }); } });
    if (this.boss.state === 'dormant' && under && p.x > ARENA.a + 9 && p.x < ARENA.b) { this.boss.set('intro'); this.world.seal = true; this.ev.push({ t: 'boss' }, { t: 'roar', x: this.boss.x, y: this.boss.y + 4 }, { t: 'quake', x: this.boss.x, y: this.boss.y, k: 1.3 }); }
  }
  store() { if (!this.training) this.ev.push({ t: 'save' }); }
}
