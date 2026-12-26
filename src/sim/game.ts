import { Actor, wrap, type Kind } from './actor';
import { armMove, armTree, art, loot, swapStep, train, type ArmId, type MatId } from './arms';
import { tech } from './techs';
import { Boss } from './boss';
import { doFinish, finishStart } from './finish';
import { goLow, isLow, knock, lowStep, trip } from './ground';
import type { Input } from './input';
import { fly, piper, vanish, type Rift } from './piper';
import { answer, burst, dropGift, hasGift, mend, shieldStep, toll, window0, type Drop } from './shield';
import { AIR, FOES, LESSONS, MOVES, POWERS, STORM, STORM60, TREE, type Move, type MoveId } from './moves';
import { ARENA, LANTERNS, START, World, path } from './world';
import { ECHOES, LOST } from './story';

export type Ev = { t: string; x: number; y: number; z: number; [k: string]: any };
export interface Shot { kind: 'orb' | 'ring' | 'slag' | 'trail' | 'echo'; rift?: Rift; by?: Actor; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; dmg: number; mine: boolean; r: number; hit?: Set<number>; art?: boolean }
export interface Flame { x: number; y: number; z: number; vx: number; vy: number; vz: number; path: { x: number; y: number; z: number }[]; off: number }
export interface Save { cp: number; xp: number; level: number; frags: number[]; echoes: number[]; lesson: number; won: boolean; master: boolean; duel?: boolean; whistle?: boolean; arm?: ArmId; arms?: ArmId[]; mats?: Partial<Record<MatId, number>>; armXp?: Partial<Record<ArmId, number>> }
type Pt3 = { x: number; y: number; z: number };
/** Aliento del Horno: energía que gasta, vida que da y cuánto tarda. */
export const HEAL_COST = 40, HEAL = 24, HEAL_T = 2.2;
/** Luna de Vidrio: tiempos de carga de cada nivel, alcance y fuego que gasta. */
export const MOON_AT = [0.5, 1.35], MOON_R = [5.6, 8.2], MOON_COST = [30, 55];
/** Estado del corte circular para dibujarlo. fase: 0 carga, 1 giro, 2 silencio, 3 estallido. */
export interface Moon { x: number; y: number; z: number; th: number; r: number; k: number; a: number; t: number; phase: number }
export const ARM = 8, GRIP = 6.9, FIST_AT = 0.55, FIST_COST = 75;
const WALK = 2.75, RUN = 5.7, SPRINT = 9,
  /** Ataques que rompen la tierra: radio y fuerza contra los árboles. */
  BLAST: Record<string, (o: Record<string, any>) => [number, number]> = { quake: o => [3.4 * (o.k ?? 1), 0.7 * (o.k ?? 1)], crush: () => [8, 2.4], stormEnd: o => [Math.max(6, o.r ?? 6), 2.4], superEnd: () => [10, 2.4], danceEnd: () => [4.5, 1.3], vortexEnd: () => [6, 1.5], erupt: () => [3.6, 1.2], mineBoom: o => [o.r ?? 2, 0.6], blade: () => [1.7, 4], echoCut: () => [1.5, 4], moonEnd: o => [o.r, o.k > 1 ? 2.6 : 1.3] }, G = 27, JUMP = 10.4;
export const XP_LEVEL = [0, 130, 360, 1e9];
export const FIRE_TIME = [0, 3, 5, 8];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const FRESH: Save = { cp: -1, xp: 0, level: 1, frags: [], echoes: [], lesson: 0, won: false, master: false, duel: false, whistle: false };

/** Furia: salta sola con esta vida o menos y no vuelve hasta recuperarse por encima de FURY_REARM. */
const FURY_AT = 30, FURY_REARM = 60, FURY_T = 9, FURY_R = 6.5, FURY_DMG = 1.35;
export class Player extends Actor {
  mv: Move | null = null; moveId: MoveId | '' = ''; hitIds = new Set<number>(); connected = false; seq = ''; seqT = 0; charge = false; stepV = 0;
  jumps = 2; airDash = true; coyote = 0; inv = 0; guardT = 9; heat = 100; energy = 0; heatLock = false; lastAirHit = 9; sprint = false; landV = 0; lean = 0; holdL = false; fight = false; brake = 0; skidV = 0; look = 0;
  target: Actor | Pt3 | null = null; superN = 0; dx = 0; dz = 1; moveN = 0; cds = POWERS.map(() => 0); air = false; diveQ = false; arm = 0; armE = 0; form = 0; heatWait = 0; gs = 100; tired = false; ecoT = 0; filoT = 0; albaT = 0; low: '' | 'gsweep' | 'gburst' = ''; lowT = 0; lowN = 0; knocked = false; auto = false; slideV = 0; firm = 0; fury = 0; raging = false; raged = false; runT = 0; again = false; arted = false; // brazo gigante, espera del fuego y aguante del escudo
  constructor() { super('dren', START.x, 1, 0.7, 1.83, 100); }
}

export class Game {
  world = new World(); p = new Player(); boss = new Boss(); foes: Actor[] = []; shots: Shot[] = []; mines: { x: number; y: number; z: number; r: number; t: number; at: number; tick: number; v?: boolean; done?: boolean }[] = []; gift: Drop | null = null; later: (() => void)[] = []; timers: { t: number; f: () => void }[] = [];
  flames: Flame[] = []; fireT = 0; private fireTick = new Map<number, number>(); vein: { x: number; y: number; z: number; t: number; max: number } | null = null;
  ev: Ev[] = []; save: Save = { ...FRESH }; time = 0; stop = 0; slowT = 0; slowS = 1; training = false; lock: Actor | null = null; fixed: Actor | null = null; vortex: { x: number; y: number; z: number; t: number; tick: number } | null = null; private lessonN = 0; rose: { x: number; y: number; z: number; r: number; k: number; t: number; out: boolean } | null = null; private held: Actor[] = []; private lastR = { x: 0, y: 0, z: 0, r: 0, k: 0, t: 0, out: true }; private stormI = 0; private stormW = 0; private lift = 0; stormMax = 30;
  /** Presentación del espadachín en curso. */
  show: { f: Actor; t: number } | null = null; moon: Moon | null = null; met = false; heard = false; rifts: Rift[] = []; private crushed: Actor[] = [];
  combo = { n: 0, dmg: 0, t: 0, hooks: 0, used: new Map<string, number>(), best: 0 };
  /** Cambio de brazo pendiente y espera del golpe de relevo. */
  swap: { id: ArmId | 'next' | 'prev'; t: number } | null = null; swapCd = 0; private multiT = 0;
  constructor(public input: Input) {}
  get master() { return this.save.master; }
  emit(t: string, x = 0, y = 0, z = 0, o: Record<string, any> = {}) {
    this.ev.push({ ...o, t, x, y, z }); const B = BLAST[t]; if (!B) return; const [r, k] = B(o);
    for (const s of this.world.blast(o.x0 ?? x, o.z0 ?? z, x, z, r, k)) this.ev.push({ t: s.fell ? 'treeFall' : 'treeHit', x: s.o.x, y: s.o.y0 + 1, z: s.o.z, s: s.o.s });
    for (const s of this.world.smash(o.x0 ?? x, o.z0 ?? z, x, z, r, k)) this.ev.push({ t: 'smash', x: s.o.x, y: s.to, z: s.o.z, y1: s.from, hx: s.o.hx, hz: s.o.hz, ox: x, oz: z });
  }

  start(o: { cont?: Save | null; training?: boolean; master: boolean }) { this.world.regrow();
    this.training = !!o.training; this.save = { ...FRESH, ...(o.cont ?? {}), master: o.master }; this.save.frags = [...this.save.frags]; this.save.echoes = [...this.save.echoes];
    if (this.training) { this.save.level = 3; this.save.lesson = 0; }
    if (o.cont && !this.save.mats) { const s = this.save; s.mats = {}; if (s.whistle) s.mats.flauta = 1; if (s.duel) s.mats.acero = 1; if (s.won) s.mats.corazon = 1; } // partidas de antes de los brazos: conservan lo que dejaron sus jefes
    this.world.glass = []; this.time = 0; this.input.yaw = Math.PI; this.input.pitch = -0.12; this.respawn();
  }
  respawn() {
    const p = this.p, l = LANTERNS[this.save.cp]; Object.assign(p, new Player(), { id: p.id }); this.swap = null; this.swapCd = 0;
    p.x = l ? l[0] - 1.5 : START.x; p.z = l ? l[1] : START.z; p.y = this.world.ground(p.x, p.z); p.ground = true; p.yaw = Math.PI; p.inv = 1; if (this.training) p.energy = 100;
    this.show = null; this.later = []; this.timers = []; this.rifts = []; this.moon = null; this.crushed = []; this.shots = []; this.mines = []; this.flames = []; this.vein = null; this.vortex = null; this.fixed = null; this.world.walls = []; this.world.craters = []; this.rose = null; this.held = []; this.world.seal = false; this.boss.reset(); if (this.save.won) this.boss.set('dead');
    this.combo = { n: 0, dmg: 0, t: 0, hooks: 0, used: new Map(), best: this.combo.best }; this.stop = this.slowT = 0; this.p.fury = 0; this.p.raging = this.p.raged = false; this.spawn(); this.emit('respawn');
  }
  private mk(kind: Kind, x: number, z: number) {
    const s = FOES[kind as 'hueco'], g = this.world.ground(x, z), a = new Actor(kind, x, kind === 'polilla' ? g + 3.4 : g, s[0], s[1], s[2]);
    a.z = z; a.homeY = a.y; a.homeZ = z; if (kind === 'coloso') { a.guard = a.guardMax = 60; a.weight = 1.35; } if (kind === 'lancero') a.guard = a.guardMax = 22; if (kind === 'espadachin') { a.guard = a.guardMax = 70; a.weight = 1.25; a.yaw = 0; } if (kind === 'silbido') { a.guard = a.guardMax = 55; a.weight = 1.2; }
    a.ground = kind !== 'polilla'; a.attackCd = 0.3 + Math.random() * 0.6; a.yaw = Math.random() * 6 - 3; this.foes.push(a); return a;
  }
  private spawn() {
    this.foes = [];
    if (this.training || this.save.lesson < LESSONS.length) for (const [k, x, z] of [['hueco', 0, 262], ['hueco', -3.5, 259], ['coloso', 6, 256]] as [Kind, number, number][]) { if (k === 'coloso' && !this.training) continue; const a = this.mk(k, path(z) + x, z); a.dummy = a.active = true; a.yaw = 0; a.hp = a.max *= 2.5; }
    if (this.training) return;
    const s: [Kind, number, number][] = [['hueco', 3, 238], ['hueco', -4, 234], ['hueco', -34, 262], ['polilla', 40, 246], ['hueco', 44, 244], ['coloso', -22, 226],
      ['hueco', 4, 205], ['hueco', -3, 201], ['hueco', 2, 197], ['polilla', -8, 178], ['polilla', 6, 174], ['hueco', 28, 182], ['coloso', 4, 158], ['hueco', -4, 154], ['hueco', -40, 170], ['hueco', -44, 166], ['hueco', 5, 134], ['hueco', -5, 130], ['polilla', 0, 126], ['coloso', 34, 130], ['hueco', 3, 106], ['hueco', -3, 102],
      ['hueco', 3, 74], ['hueco', -3, 70], ['hueco', 0, 66], ['coloso', 3, 48], ['polilla', -6, 44], ['polilla', 6, 40], ['hueco', -30, 50], ['hueco', -34, 46], ['hueco', 4, 24], ['hueco', -4, 20], ['coloso', -4, -2], ['coloso', 5, -6], ['hueco', 26, 4], ['polilla', 24, -20], ['hueco', 3, -28], ['hueco', -3, -32],
      ['hueco', 4, -78], ['hueco', -4, -82], ['polilla', 0, -92], ['hueco', 3, -104], ['coloso', 0, -114], ['polilla', -5, -130], ['polilla', 5, -134], ['hueco', 4, -146], ['hueco', -4, -150], ['hueco', 0, -154], ['coloso', -4, -172], ['coloso', 4, -178], ['hueco', 3, -198], ['hueco', -3, -202], ['polilla', 0, -206]];
    s.push(['lancero', 0, 230], ['brasero', 7, 199], ['lancero', -5, 160], ['lancero', 6, 152], ['brasero', 0, 124], ['lancero', 0, 60], ['brasero', -7, 42], ['lancero', 6, 14], ['brasero', 0, -12], ['lancero', 0, -38], ['lancero', 5, -86], ['brasero', -6, -108], ['lancero', -4, -128], ['brasero', 0, -160], ['lancero', 5, -166], ['brasero', 6, -196], ['lancero', 0, -190]);
    if (!this.save.duel) s.push(['espadachin', 0, 86]); if (!this.save.whistle) s.push(['silbido', 0, 144]);
    for (const [k, x, z] of s) this.mk(k, path(z) + x, z);
  }

  step(real: number) {
    if (this.stop > 0) { this.stop -= real; this.input.now += real * 0.3; return; } this.input.now += real * (this.slowT > 0 ? Math.max(0.5, this.slowS) : 1); if (this.slowT > 0) this.slowT -= real;
    const d = real * (this.slowT > 0 ? this.slowS : 1), c = this.combo; this.time += d;
    if (c.n && (c.t -= d) <= 0) { if (c.n > 2) this.emit('comboEnd', 0, 0, 0, { n: c.n, dmg: c.dmg }); c.best = Math.max(c.best, c.n); c.n = c.dmg = c.hooks = 0; c.used.clear(); }
    if (this.rifts.length) { for (const r of this.rifts) r.t += d; this.rifts = this.rifts.filter(r => r.t < r.life); }
    if (this.show) { this.present(d); return; }
    if (this.moon) { const M = this.moon; M.t += d; if (M.phase === 3 ? M.t > 3 : !['moon', 'mooncut'].includes(this.p.state)) this.moon = null; }
    this.player(d); this.powersTick(d); this.fire(d); for (const f of this.foes) this.foe(f, d);
    for (const f of this.foes) if (f.dummy && f.dead && f.t > 1.4 && (this.training || this.save.lesson < LESSONS.length)) { Object.assign(f, { x: f.homeX, y: f.homeY, z: f.homeZ, hp: f.max, guard: f.guardMax, dazedOnce: false, vx: 0, vy: 0, vz: 0, stun: 0, launched: false, glassy: 0, ground: true, cut: '', lost: [] }); f.set('idle'); this.emit('revive', f.x, f.y, f.z, { id: f.id }); }
    if (this.boss.state !== 'dead') this.boss.update(this, d);
    this.shoot(d); shieldStep(this, d); if (this.timers.length) { const T = this.timers; for (const q of T) q.t -= d; this.timers = T.filter(q => q.t > 0); for (const q of T) if (q.t <= 0) q.f(); } this.explore();
    for (const g of this.world.glass) { g.life -= d; if (g.life <= 0 && g.boom && this.save.level >= 3) this.shatter(g.x, g.y, g.z, 14); }
    this.world.glass = this.world.glass.filter(g => g.life > 0);
  }
  /** El espadachín entra andando y desenvaina; todo lo demás espera. Se puede saltar. */
  private present(d: number) {
    const s = this.show!, f = s.f, p = this.p, i = this.input, w = this.world; s.t += d; f.t += d; f.turn(Math.atan2(p.x - f.x, p.z - f.z), 6 * d); const v = s.t < 1.7 ? 1.5 : 0; f.vx = f.fx * v; f.vz = f.fz * v; if (s.t >= 1.7 && f.state !== 'stance') { f.set('stance'); this.emit('stance', f.x, f.y + 1.2, f.z, { kind: f.kind }); } f.move(d, w, G);
    p.t += d; p.vx = p.vz = 0; p.brake = 0; p.turn(Math.atan2(f.x - p.x, f.z - p.z), 8 * d); p.move(d, w, G);
    if (s.t > 3.6 || (s.t > 0.5 && (i.has('jump') || i.has('L') || i.has('H') || i.has('dodge')))) { i.drop('jump', 'L', 'H', 'dodge'); f.set('idle'); f.attackCd = 0.9; p.inv = Math.max(p.inv, 0.8); this.show = null; this.emit('duelGo', f.x, f.y, f.z, { kind: f.kind }); }
  }
  slow(t: number, s: number) { this.slowT = t * (this.master ? 0.4 : 1); this.slowS = s; }
  /** Avanza los retos del inicio. */
  private lesson(id: string) {
    const l = LESSONS[this.save.lesson]; if (!l || l.ok !== id) return; if (++this.lessonN < (l.n ?? 1)) return;
    this.lessonN = 0; this.save.lesson++; this.emit('lesson', 0, 0, 0, { done: this.save.lesson >= LESSONS.length }); if (this.save.lesson >= LESSONS.length && !this.training) { for (const f of this.foes) if (f.dummy && !f.dead) { f.hp = Math.min(f.hp, 80); f.max = 80; f.dummy = false; } this.store(); }
  }
  skipLessons() { while (this.save.lesson < LESSONS.length) { this.lessonN = 99; this.lesson(LESSONS[this.save.lesson].ok); } }

  // ───────────── Jugador ─────────────
  private player(d: number) {
    const p = this.p, i = this.input, w = this.world, wish = i.wish();
    if (!p.ground || !['idle', 'land'].includes(p.state)) { p.skidV = 0; p.brake *= Math.exp(-14 * d); p.look *= Math.exp(-10 * d); }
    p.t += d; p.flash = Math.max(0, p.flash - d); p.inv = Math.max(0, p.inv - d); p.firm -= d; if (p.fury > 0) { p.fury -= d; p.firm = Math.max(p.firm, 0.2); if (p.fury <= 0) this.emit('furyEnd'); } if (p.hp > FURY_REARM) p.raged = false; p.guardT += d; p.lastAirHit += d;
    if (p.state !== 'move' && (p.seqT -= d) <= 0) p.seq = '';
    if (p.dead) { p.vx *= 1 - 5 * d; p.vz *= 1 - 5 * d; p.move(d, w, G); if (p.t > 2) this.respawn(); return; }
    p.heatWait = Math.max(0, p.heatWait - d); if (!['charge', 'giant', 'storm', 'finish'].includes(p.state)) { p.arm = Math.max(0, p.arm - 5 * d); p.form = Math.max(0, p.form - 2.2 * d); }
    if (p.state !== 'guard') { p.gs = Math.min(100, p.gs + mend(this) * d); if (p.gs > 45) p.tired = false; }
    if (!this.flames.length && !this.vein && !p.heatWait) { p.heat = Math.min(100, p.heat + 26 * d); if (p.heat > 25) p.heatLock = false; }
    if (this.training) p.energy = Math.min(100, p.energy + 12 * d);
    this.lock = this.pick(wish); p.h = isLow(p.state) ? 0.85 : 1.83; swapStep(this, d);

    if (i.has('lock')) { i.drop('lock'); this.toggleLock(); }
    if (i.has('heal') && p.ground && ['idle', 'land', 'guard'].includes(p.state)) {
      i.drop('heal'); if (p.hp >= 100) this.emit('healNo', 0, 0, 0, { full: true }); else if (p.energy < HEAL_COST) this.emit('healNo', 0, 0, 0, { full: false }); else { p.energy -= HEAL_COST; p.set('heal'); p.seq = ''; this.emit('heal', p.x, p.y, p.z); }
    }
    if (p.raging && p.ground && (['idle', 'land', 'guard'].includes(p.state) || (p.state === 'hurt' && p.t > 0.22))) { p.raging = false; p.seq = ''; p.set('rage'); p.inv = 1.2; }
    if (isLow(p.state)) { lowStep(this, d, wish); return; }
    switch (p.state) {
      case 'rage': { // poca vida: grita, aparta a los que lo rodean y pega más fuerte un rato
        p.vx *= 1 - Math.min(1, 10 * d); p.vz *= 1 - Math.min(1, 10 * d); p.move(d, w, G); p.inv = Math.max(p.inv, 0.15);
        if (p.t >= 0.3 && p.t - d < 0.3) { p.fury = FURY_T; p.energy = Math.min(100, p.energy + 15); this.emit('rage', p.x, p.y + 1.5, p.z, { r: FURY_R }); for (const f of this.targets()) if (p.dist(f) < FURY_R + f.w / 2 && Math.abs(f.y - p.y) < 4) this.hit(f, { dmg: 8, kf: 12, ky: 5, stun: 1, id: 'rage' }); this.slow(0.45, 0.35); }
        if (p.t > 1.15) p.set('idle'); return;
      }
      case 'heal': { // quieto y expuesto: si lo golpean, pierde lo que faltaba
        p.vx *= 1 - Math.min(1, 10 * d); p.vz *= 1 - Math.min(1, 10 * d); p.move(d, w, G); if (p.t > 0.2) p.hp = Math.min(100, p.hp + HEAL / (HEAL_T - 0.2) * d);
        if (i.has('dodge')) { p.set('idle'); break; } if (p.t >= HEAL_T) { this.emit('healed', p.x, p.y, p.z); p.set('idle'); } return;
      }
      case 'dance': this.doDance(d); return;
      case 'giant': this.doGiant(d); return;
      case 'blade': this.doBlade(d); return;
      case 'storm': this.doStorm(d); return;
      case 'moon': { // carga de la espada: puede andar despacio
        const k = 1 - Math.exp(-9 * d), M = this.moon!; p.vx += ((wish?.x ?? 0) * 1.7 - p.vx) * k; p.vz += ((wish?.z ?? 0) * 1.7 - p.vz) * k; if (this.lock) p.turn(Math.atan2(this.lock.x - p.x, this.lock.z - p.z), 8 * d); else p.turn(i.yaw, 7 * d);
        if (p.ground) p.move(d, w, G); else { p.vy += (0.4 - p.vy) * (1 - Math.exp(-10 * d)); p.move(d, w, 0); }
        if (i.has('dodge')) { p.set('idle'); break; } const n = p.superN;
        if (n < 2 && p.t >= MOON_AT[n]) { if (p.heat >= MOON_COST[n]) { p.superN = n + 1; this.emit('moonReady', p.x, p.y + 1.1, p.z, { k: n + 1 }); } else if (n === 0) { this.emit('nomana'); p.set('idle'); return; } }
        M.x = p.x; M.y = p.y; M.z = p.z; M.th = p.yaw - 2; M.r += ((p.superN ? MOON_R[p.superN - 1] : 1.6) - M.r) * (1 - Math.exp(-7 * d));
        if (!i.held.has('L') || p.t > 3) { const l = p.superN; if (!l) { p.set('idle'); return; } p.heat -= MOON_COST[l - 1]; p.heatWait = 1.4; p.set('mooncut'); p.inv = 1.6; p.vx = p.vz = p.vy = 0; this.held = []; M.k = l; M.r = MOON_R[l - 1]; M.phase = 1; M.t = 0; this.slow(0.5, 0.6); this.emit('moonCut', p.x, p.y + 1.1, p.z, { k: l, r: M.r }); } return;
      }
      case 'mooncut': this.doMoon(d); return;
      case 'charge': { // soltar pronto eleva; soltar cargado lanza el puño gigante
        p.vx *= 1 - Math.min(1, 9 * d); p.vz *= 1 - Math.min(1, 9 * d); if (this.lock) p.turn(Math.atan2(this.lock.x - p.x, this.lock.z - p.z), 9 * d); else p.turn(i.yaw, 7 * d); if (p.ground) p.move(d, w, G); else { p.vy += (0.5 - p.vy) * (1 - Math.exp(-10 * d)); p.move(d, w, 0); }
        const quick = () => { p.set('idle'); if (p.ground) this.begin('launch', ''); else this.diveStart(''); };
        if (i.has('dodge')) { p.set('idle'); break; } const ready = p.t >= FIST_AT;
        if (ready && p.heat < FIST_COST && p.superN === 0) { this.emit('nomana'); quick(); return; }
        if (ready && p.superN === 0) { p.superN = 1; this.emit('armReady', p.x, p.y + 1.6, p.z); } p.arm = Math.min(0.14, p.t * 0.25); p.form = Math.max(p.form, Math.min(1, p.t / FIST_AT));
        if (!i.held.has('H') || p.t > 1.8) { if (ready) this.giantStart(); else quick(); } return;
      }
      case 'super': this.doSuper(); return;
      case 'finish': doFinish(this, d); return;
      case 'zip': {
        const t = p.target!, isA = t instanceof Actor, ty = isA ? t.y + t.h * 0.15 : t.y - 1.4, hd = Math.hypot(t.x - p.x, t.z - p.z) || 0.01, k = isA ? Math.max(0, hd - 1.25) / hd : 1, dx = (t.x - p.x) * k, dz = (t.z - p.z) * k, dy = ty - p.y, l = Math.hypot(dx, dy, dz), v = 34 + p.t * 30;
        p.yaw = Math.atan2(t.x - p.x, t.z - p.z);
        if (l < v * d + 0.25 || p.t > 0.75) {
          p.jumps = 1; p.airDash = true; p.set('idle'); p.inv = 0.15; p.ground = false; p.seq = '';
          if (isA) { p.vx = p.vz = 0; p.vy = 3; if (!t.ground) { t.vy = 3; t.vx = t.vz = 0; } this.slow(0.4, 0.35); this.emit('arrive', p.x, p.y + 1, p.z); this.lesson('arrive'); }
          else { p.vx = dx / l * 8; p.vz = dz / l * 8; p.vy = 11; }
        } else { p.x += dx / l * v * d; p.y += dy / l * v * d; p.z += dz / l * v * d; p.vx = dx / l * 10; p.vz = dz / l * 10; p.vy = 0; p.ground = false; }
        return;
      }
      case 'dodge': {
        const v = 12.4 - p.t * 12; p.vx = p.dx * v; p.vz = p.dz * v; p.turn(Math.atan2(p.dx, p.dz), 20 * d); if (!p.ground) p.vy = Math.max(p.vy, -2); p.move(d, w, G);
        if (p.t > 0.3 && (i.has('L') || i.has('H'))) { p.set('idle'); break; }
        if (p.t > 0.52) { p.set('idle'); p.sprint = i.held.has('dodge'); } return;
      }
      case 'dive':
        p.vx = p.fx * 4; p.vz = p.fz * 4; p.vy = -27; this.strike(armMove(this, 'dive'), 'dive');
        if (p.move(d, w, 0)) { this.emit('quake', p.x, p.y, p.z, { k: 0.9 }); this.slow(0.18, 0.35); let hits = p.hitIds.size; for (const f of this.targets()) if (p.dist(f) < 4 && Math.abs(f.y - p.y) < 2 && !p.hitIds.has(f.id)) { hits++; this.hit(f, { dmg: 10, kf: 4, ky: 8, stun: 0.9, id: 'shock', heavy: true }); } if (!hits && p.fight) { p.jumps = 2; trip(this); return; } p.landV = 24; p.set('land'); p.jumps = 2; p.vx = p.vz = 0; p.seq = ''; }
        return;
      case 'hurt': p.vx *= 1 - 3 * d; p.vz *= 1 - 3 * d; if (p.move(d, w, G)) p.jumps = 2; if (p.t > 0.42) p.set('idle'); return;
      case 'crouchJump': // impulso: las piernas cargan antes de despegar
        if (p.t > 0.075) { p.vy = JUMP; p.ground = false; p.jumps = 1; p.set('idle'); this.emit('jump', p.x, p.y, p.z); } break;
    }

    const daz = this.targets().find(f => f.state === 'dazed' && p.dist(f) < (f === this.boss ? 5.5 : 3) && Math.abs(f.y - p.y) < 2.5);
    if (daz && i.has('H') && !p.seq.startsWith('LLLL') && (!this.master || i.motion('du', 0.8))) { i.drop('H', 'L'); finishStart(this, daz); return; }
    const landLock = p.state === 'land' && p.landV > 20 && p.t < 0.3, soft = p.state === 'land' && !landLock;
    if (p.state === 'land' && p.t > (p.landV > 20 ? 0.42 : 0.24)) p.set('idle');
    const free = p.state === 'idle' || p.state === 'guard' || (p.state === 'land' && !landLock), hit = p.state === 'move' && p.connected, can = free || (p.state === 'move' && (p.t > p.mv!.cancel || (hit && !!p.mv!.lift)));

    if (i.has('super') && p.energy >= 100 && can && this.near(14).length) { i.drop('super', 'H'); p.energy = 0; p.set('super'); p.superN = 0; p.inv = 3; p.seq = ''; this.emit('super', p.x, p.y + 1, p.z); this.stop = 0.35; return; }
    if (i.has('dodge') && (can || (p.state === 'move' && p.t > 0.1)) && (p.ground || p.airDash)) {
      i.drop('dodge'); if (!p.ground) { p.airDash = false; p.vy = 1; } p.dx = wish ? wish.x : p.fx; p.dz = wish ? wish.z : p.fz; p.set('dodge'); p.inv = 0.36; this.emit('dodge', p.x, p.y + 1, p.z); return;
    }
    if (i.has('hook') && (can || hit)) { i.drop('hook'); if (this.hook()) return; }
    if (i.has('low') && p.ground && can) { i.drop('low'); goLow(this); return; }
    if (can || hit) this.power(can);
    if (can && p.state !== 'dance') this.attack(wish);
    if (i.has('jump') && (free || (p.state === 'move' && (p.connected || p.t > p.mv!.cancel)))) this.jump();
    if (p.state === 'idle' && i.held.has('guard') && p.ground && !p.tired) { p.set('guard'); p.guardT = 0; } else if (p.state === 'guard' && !i.held.has('guard')) p.set('idle');
    if (['dive', 'dance', 'storm'].includes(p.state as string)) return;

    // Movimiento con inercia: acelera, frena y gira como un cuerpo con peso.
    if (!wish) p.sprint = false; else if (p.ground && i.now - i.dash < 0.25) { if (!p.sprint) this.emit('sprint', p.x, p.y, p.z); p.sprint = true; i.dash = -9; } else if (i.held.has('dodge') && p.ground && p.t > 0.25) p.sprint = true;
    if (p.state === 'move') {
      const m = p.mv!;
      if (p.moveId === 'anvil' && p.t >= m.on[0] && p.t - d < m.on[0]) this.emit('quake', p.x + p.fx * 1.4, p.y, p.z + p.fz * 1.4, { k: 1 });
      if (p.t >= m.on[0] && p.t - d < m.on[0]) { this.multiT = 0; tech(this, p.moveId as MoveId); if (p.state !== 'move') return; }
      if (m.multi && p.t > m.on[0] && (this.multiT += d) >= m.multi) { this.multiT = 0; p.hitIds.clear(); } // golpes de varias dentelladas
      if (m.reach && p.t >= m.on[0] && p.t <= m.on[1]) this.strike(m, p.moveId); if (!p.arted && p.connected && p.ground && p.seq === 'LLL') { p.arted = true; art(this); }
      if (p.holdL) { if (!i.held.has('L')) p.holdL = false; else if (p.t > 0.25) { p.holdL = false; p.set('moon'); p.superN = 0; p.seq = ''; this.moon = { x: p.x, y: p.y, z: p.z, th: p.yaw - 2, r: 0.6, k: 1, a: 0, t: 0, phase: 0 }; this.emit('moon', p.x, p.y + 1.1, p.z); return; } } // mantener el clic izquierdo carga la espada
      if (p.charge) { if (!i.held.has('H')) { p.charge = false; if (p.diveQ) { this.diveStart(p.seq); return; } } else if (p.t > 0.19) { p.charge = false; p.set('charge'); p.superN = 0; this.emit('charge', p.x, p.y + 1.4, p.z); return; } }
      if (p.ground) { const k = p.t < m.on[1] ? 1 : Math.max(0, 1 - (p.t - m.on[1]) * 7); p.vx = p.fx * p.stepV * k; p.vz = p.fz * p.stepV * k; } else if (!m.lift) { p.vx *= 1 - 2.5 * d; p.vz *= 1 - 2.5 * d; }
      if (p.moveId === 'd3' && p.connected && p.t > 0.3) { const f = this.targets().filter(q => p.hitIds.has(q.id)).sort((a, b) => p.dist(a) - p.dist(b))[0]; if (f && p.dist(f) < 5) { this.danceStart(f); return; } }
      if (p.t > m.dur) { if (!p.connected && p.ground && p.fight && (p.moveId === 'rush' || p.moveId === 'h4' || p.moveId === 'anvil')) { trip(this); return; } p.set('idle'); p.seqT = 0.35; if (p.again && wish) p.sprint = true; }
    } else {
      { const R = p.fight ? 20 : 15; p.fight = this.world.seal || this.foes.some(f => !f.dead && f.dist(p) < R); } // con enemigos cerca trota; si no, camina
      p.runT = p.sprint && p.speed > 7.5 ? p.runT + d : 0; const still = p.state === 'guard' || landLock, top = still || !wish ? 0 : (p.sprint ? SPRINT + clamp(p.runT - 0.8, 0, 1) * 1.7 : p.fight ? RUN : WALK) * (soft ? 0.55 : 1), sp = p.speed;
      if (p.ground && p.state === 'guard') { // cubierto: se desplaza despacio sin dejar de mirar al rival
        const k = 1 - Math.exp(-8 * d), v = wish ? 2 : 0; p.vx += ((wish?.x ?? 0) * v - p.vx) * k; p.vz += ((wish?.z ?? 0) * v - p.vz) * k; p.turn(this.lock ? Math.atan2(this.lock.x - p.x, this.lock.z - p.z) : i.yaw, 12 * d); p.lean *= 1 - 6 * d;
      } else if (p.ground) {
        const a = wish ? Math.atan2(wish.x, wish.z) : p.yaw, off = wrap(a - p.yaw), fs = p.vx * p.fx + p.vz * p.fz, skid = !!wish && Math.abs(off) > 2 && fs > 2.2, y0 = p.yaw;
        // Frenar en seco o invertir la marcha: clava los pies y se desliza con el impulso que traía
        const stopping = !still && (!wish || skid) && p.state === 'idle'; if (!stopping || fs < 0.9) p.skidV = 0; else if (!p.skidV && fs > 4.2) { p.skidV = fs; this.emit('skid', p.x, p.y, p.z, { k: Math.min(1, fs / 9) }); }
        p.brake += ((p.skidV ? clamp(p.skidV / 8.5, 0.4, 1) * Math.min(1, fs / 2.2) : 0) - p.brake) * (1 - Math.exp(-(p.skidV ? 18 : 9) * d)); p.look += ((wish ? clamp(off, -1, 1) : 0) - p.look) * (1 - Math.exp(-9 * d));
        if (wish && !still) p.turn(a, Math.min(skid ? 1.5 : sp < 1.5 ? 14 : p.sprint ? 6.6 : 9, Math.abs(off) * 14 + 0.6) * d); // el giro se asienta, no se corta
        if (p.skidV && Math.random() < d * (14 + fs * 4)) this.emit('dust', p.x + p.fx * 0.5, p.y, p.z + p.fz * 0.5);
        const goal = top * (skid ? 0 : Math.abs(off) > 2 ? 0.15 : 1 - Math.min(0.45, Math.abs(off) * 0.3)); // al invertir la marcha, primero frena
        const slope = clamp((w.ground(p.x + p.fx * 0.7, p.z + p.fz * 0.7) - w.ground(p.x, p.z)) / 0.7, -0.6, 1), v = goal * (1 - Math.max(0, slope) * 0.38), acc = v > fs ? Math.min(17, (v - fs) * 6 + 2.5) : skid ? 24 : p.skidV > 6.3 ? 15.5 : 12 + sp * 1.1, ns = fs + clamp(v - fs, -acc * d, acc * d), slip = Math.exp((p.sprint ? -7 : -10) * d);
        p.vx = p.fx * ns + (p.vx - p.fx * fs) * slip; p.vz = p.fz * ns + (p.vz - p.fz * fs) * slip; // el resto lateral derrapa y se apaga
        p.lean += (clamp(wrap(p.yaw - y0) / d * sp * 0.013, -0.36, 0.36) - p.lean) * (1 - Math.exp(-8 * d)); // se inclina según la fuerza real del giro
      } else if (wish) { // en el aire conserva el impulso y apenas corrige
        const m = Math.max(RUN, sp), nx = p.vx + wish.x * 9 * d, nz = p.vz + wish.z * 9 * d, l = Math.hypot(nx, nz), k = l > m ? m / l : 1; p.vx = nx * k; p.vz = nz * k; p.turn(Math.atan2(wish.x, wish.z), 4 * d); p.lean *= 1 - 4 * d;
      }
    }
    // Arco de salto: sube con fuerza, flota apenas en la cima y cae más pesado.
    let g = p.vy > 0 ? (i.held.has('jump') || p.state === 'move' ? G : G * 1.9) : G * 1.55;
    if (Math.abs(p.vy) < 1.6) g = G * 0.75; if (!p.ground && p.lastAirHit < 0.4) g *= 0.3;
    const was = p.ground, land = p.move(d, w, g);
    if (land) {
      p.jumps = 2; p.airDash = true; p.landV = land; this.combo.hooks = 0;
      if (p.state === 'move' && p.mv!.lift === undefined) p.set('idle');
      if (land > 6) { const k = 1 - clamp((land - 6) / 40, 0, 0.3); p.vx *= k; p.vz *= k; } // las piernas absorben parte del impulso
      if (land > 5) { this.emit('land', p.x, p.y, p.z, { v: land }); if (land > 15 && p.state === 'idle') { if (land > 20) { p.vx *= 0.3; p.vz *= 0.3; } p.set('land'); } }
    }
    if (was && !p.ground) p.coyote = 0.12; else p.coyote -= d; if (!p.ground && p.coyote <= 0 && p.jumps === 2) p.jumps = 1;
  }
  private pick(wish: { x: number; z: number } | null): Actor | null {
    const p = this.p, i = this.input, fx = this.fixed;
    if (fx) { if (!fx.dead && fx.state !== 'finished' && p.dist(fx) < 36 && (fx !== this.boss || this.boss.state !== 'dormant')) return fx; this.fixed = fx.dead || fx.state === 'finished' ? this.near(16).sort((a, b) => p.dist(a) - p.dist(b))[0] ?? null : null; if (this.fixed) return this.fixed; } // al caer uno, pasa al siguiente
    let best: Actor | null = null, bs = 1e9; const dir = wish ?? { x: Math.sin(i.yaw), z: Math.cos(i.yaw) };
    for (const f of this.targets()) { const l = p.dist(f); if (l > (this.master ? 10 : 14) + (f === this.boss ? 3 : 0) || Math.abs(f.y - p.y) > 9) continue; const c = ((f.x - p.x) * dir.x + (f.z - p.z) * dir.z) / (l || 1), s = l * (1.7 - c) + (f.state === 'down' ? 3 : 0) - (f === this.lock ? 0.8 : 0) - (f.id === i.aimId ? 5 : 0) - (f.launched && !p.ground ? 4 : 0); if (s < bs) { bs = s; best = f; } }
    return best;
  }
  private jump() {
    const p = this.p; if (p.jumps <= 0) return; this.input.drop('jump');
    if (p.ground) { p.set('crouchJump'); return; }
    if (p.coyote > 0) { p.vy = JUMP; p.jumps = 1; p.coyote = 0; p.set('idle'); this.emit('jump', p.x, p.y, p.z); return; }
    const w = this.input.wish(); if (w) { const s = Math.max(p.speed, 4.6); p.vx += (w.x * s - p.vx) * 0.75; p.vz += (w.z * s - p.vz) * 0.75; }
    p.vy = JUMP * 0.92; p.jumps = 0; p.set('idle'); this.emit('jump2', p.x, p.y, p.z); this.lesson('jump2');
  }
  begin(id: MoveId, seq: string) {
    const p = this.p, m: Move = armMove(this, id), f = this.lock; p.set('move'); p.moveN++; p.mv = m; p.moveId = id; p.seq = seq; p.seqT = 0.55; p.hitIds.clear(); p.connected = false; p.diveQ = false; p.charge = seq === 'F' || id === 'ah'; p.holdL = seq.endsWith('L') && this.input.held.has('L'); p.again = p.sprint || (p.again && !!seq); p.arted = false; p.sprint = false;
    if (!m.lift) this.slowT = Math.min(this.slowT, 0.04); // al atacar, el tiempo vuelve a su ritmo
    let go = m.step * 0.5;
    if (f) { p.yaw = Math.atan2(f.x - p.x, f.z - p.z); const gap = p.dist(f) - f.w / 2 - 1.15; go = clamp(gap, 0, Math.max(m.step, this.master ? 3 : 4.4)); }
    p.stepV = Math.min(24, go / Math.max(0.12, m.on[1] < 5 ? m.on[1] : 0.2));
    if (m.lift) { p.vy = m.lift; p.ground = false; p.jumps = 1; p.vx = p.fx * go * 2; p.vz = p.fz * go * 2; }
    else if (!p.ground) { p.vx = p.fx * p.stepV; p.vz = p.fz * p.stepV; if (p.lastAirHit < 1) p.vy = Math.max(p.vy, 1.2); }
    this.emit('swing', p.x, p.y + 1.1, p.z, { id, name: m.name, fire: !!m.fire, heavy: !!m.heavy, yaw: p.yaw, seq });
  }
  private attack(wish: { x: number; z: number } | null) {
    const p = this.p, i = this.input, L = i.has('L'), H = i.has('H'), E = i.has('fire'); if (!L && !H && !E) return;
    if (E) {
      if (p.ground && i.held.has('back') && !this.vein && !this.flames.length && p.heat > 25) { i.drop('fire'); this.begin('vein', ''); this.vein = { x: p.x + p.fx, y: p.y, z: p.z + p.fz, t: 0, max: 1.6 + this.save.level * 0.6 }; return; }
      if (!this.flames.length && !this.vein && !p.heatLock && i.held.has('fire')) { i.drop('fire'); this.fireT = 0; this.fireTick.clear(); for (let k = 0; k < (this.save.level >= 3 ? 2 : 1); k++) this.flames.push({ x: p.x + p.fx * 0.7, y: p.y + 1.4, z: p.z + p.fz * 0.7, vx: i.dir.x * 9, vy: 2, vz: i.dir.z * 9, path: [], off: k }); this.emit('ignite', p.x, p.y + 1.3, p.z); }
      if (!L && !H) return;
    }
    if (wish && !this.lock) p.yaw = Math.atan2(wish.x, wish.z);
    const b = H ? 'F' : 'L'; i.drop(H ? 'H' : 'L');
    if (H) { if (i.motion('udu', 0.8)) return this.begin('launchX', ''); if (p.ground && i.motion('dd')) return this.begin('claw', ''); }
    else if (p.ground && i.motion('du')) { this.begin('trail', ''); this.shots.push({ kind: 'trail', x: p.x + p.fx, y: p.y, z: p.z + p.fz, vx: p.fx * 13, vy: 0, vz: p.fz * 13, t: 0, life: 1.2 + this.save.level * 0.25, dmg: 13, mine: true, r: 0, hit: new Set() }); return; }
    if (!p.ground) { let s = p.seq + b; if (!AIR[s]) s = b; const id = AIR[s]; if (id === 'dive' || (id === 'ah' && p.lastAirHit < 0.5)) { if (p.heat < FIST_COST) return this.diveStart(s); this.begin('ah', s); p.diveQ = true; return; } return this.begin(id, s); } // soltar pronto cae; mantener carga el puño
    if (!p.seq && b === 'L' && p.speed > 4.6 && this.lock && p.dist(this.lock) > 4) return this.begin('rush', 'L');
    const tr = armTree(this); let s = p.seq + b; if (!tr[s]) s = b; if (tr[s] === 'storm') { if (this.stormStart()) return; this.begin('anvil', s); return; } this.begin(tr[s], s);
  }
  private diveStart(seq: string) { const p = this.p; p.hitIds.clear(); p.diveQ = false; p.set('dive'); p.seq = ''; if (this.lock) p.yaw = Math.atan2(this.lock.x - p.x, this.lock.z - p.z); this.emit('swing', p.x, p.y + 1, p.z, { id: 'dive', name: 'Caída del Horno', fire: true, heavy: true, yaw: p.yaw, seq }); }
  targets(): Actor[] { const r = this.foes.filter(f => !f.dead && f.state !== 'finished'); if (this.boss.up && !this.boss.dead && this.boss.state !== 'finished') r.push(this.boss); return r; }
  near(r: number) { return this.targets().filter(f => this.p.dist(f) < r && Math.abs(f.y - this.p.y) < r); }
  private hook() {
    const p = this.p, i = this.input, range = this.master ? 18 : 28, cone = this.master ? 0.86 : 0.5; let best: Actor | Pt3 | null = null, bs = 1e9; const hy = p.y + 1.4;
    const test = (t: Actor | Pt3, y: number, bonus: number, far = range) => { const dx = t.x - p.x, dy = y - hy, dz = t.z - p.z, l = Math.hypot(dx, dy, dz); if (l > far || l < 0.5) return; const c = (dx * i.dir.x + dy * i.dir.y + dz * i.dir.z) / l; if (c < cone && !(bonus > 0 && l < 12) && t !== this.fixed) return; const s = (1 - c) * 30 + l * 0.3 - bonus; if (s < bs) { bs = s; best = t; } };
    if (this.combo.hooks < 3) for (const f of this.targets()) if (f !== this.boss) test(f, f.cy, f === this.fixed ? 25 : f.launched ? 14 : f === this.lock ? 3 : 0);
    for (const a of this.world.anchors) test(a, a.y, -2, 26);
    if (!best) { this.emit('nohook'); return false; }
    const b = best as Actor | Pt3;
    if (b instanceof Actor) { this.combo.hooks++; b.stun = Math.max(b.stun, 1); if (this.combo.n) this.combo.t = 2.4; if (b.launched && Math.abs(b.vy) < 3.5) { p.energy = Math.min(100, p.energy + 8); this.emit('perfect', b.x, b.cy, b.z); } }
    p.target = b; p.set('zip'); p.inv = 0.6; this.emit('hook', b.x, b instanceof Actor ? b.cy : b.y, b.z); return true;
  }
  /** Zonas golpeables de un objetivo. */
  zones(f: Actor) { return f === this.boss ? this.boss.zones() : [{ x: f.x, z: f.z, r: f.w / 2, y0: f.y, y1: f.y + f.h }]; }
  strike(m: Move, id: string) {
    const p = this.p, x = this.master ? 0.1 : 0.45, cos = Math.cos(Math.min(180, m.arc + x * 55) * Math.PI / 180);
    for (const f of this.targets()) {
      if (p.hitIds.has(f.id)) continue;
      const ok = this.zones(f).some(b => { const dx = b.x - p.x, dz = b.z - p.z, l = Math.hypot(dx, dz); return l - b.r < m.reach + x && b.y1 > p.y + m.y0 - x && b.y0 < p.y + m.y1 + x && (l < b.r + 0.6 || (dx * p.fx + dz * p.fz) / l > cos); });
      if (!ok) continue;
      p.hitIds.add(f.id); p.connected = true; if (!p.ground) { p.lastAirHit = 0; if (p.state === 'move' && !m.lift) p.vy = Math.max(p.vy, m.ky > 8 ? 6 : 2.6); }
      this.hit(f, { dmg: m.dmg, kf: m.kf, ky: m.ky, stun: m.stun, id, heavy: !!m.heavy, fire: !!m.fire });
    }
    if (m.heavy && m.reach && this.world.walls.some(o => o.t > 0.45 && p.dist(o) < m.reach + 0.5 && ((o.x - p.x) * p.fx + (o.z - p.z) * p.fz) > 0)) this.breakWall();
    if (m.heavy && this.save.level >= 2) for (const g of this.world.glass) if (g.boom && Math.hypot(g.x - p.x, g.z - p.z) < m.reach && Math.abs(g.y - p.y - 1) < 2) { g.life = 0; g.boom = false; this.shatter(g.x, g.y, g.z, 16); }
  }
  // ───────────── Objetivo fijado y poderes ─────────────
  private toggleLock() {
    const p = this.p, i = this.input; if (this.fixed) { this.fixed = null; this.emit('unlock'); return; }
    const t = this.targets().filter(f => p.dist(f) < 32), c = (f: Actor) => ((f.x - p.x) * Math.sin(i.yaw) + (f.z - p.z) * Math.cos(i.yaw)) / (p.dist(f) || 1); this.fixed = t.find(f => f.id === i.aimId) ?? t.filter(f => c(f) > 0.3).sort((a, b) => p.dist(a) * (1.6 - c(a)) - p.dist(b) * (1.6 - c(b)))[0] ?? this.lock;
    this.emit(this.fixed ? 'lockon' : 'nolock');
  }
  private power(can: boolean) {
    const p = this.p, i = this.input, k = (['p1', 'p2', 'p3', 'p4', 'p5'] as const).findIndex(a => i.has(a)); if (k < 0) return; const next = k === 2 && (p.seq === 'D' || p.seq === 'DD');
    if (!can && k !== 2) return; if (k === 0 || k === 2) if (!p.ground) return;
    i.drop('p1', 'p2', 'p3', 'p4', 'p5'); if (p.cds[k] > 0 && !next) { this.emit('wait', 0, 0, 0, { k }); return; } if (!next) p.cds[k] = POWERS[k].cd * (this.training ? 0.4 : 1);
    if (this.lock) p.yaw = Math.atan2(this.lock.x - p.x, this.lock.z - p.z); else p.yaw = i.yaw; const w = this.world, a = i.aim, f = this.lock;
    if (k === 4) { p.set('blade'); p.superN = 0; p.seq = ''; p.inv = 0.6; this.held = []; this.emit('bladeDraw', p.x, p.y + 1.2, p.z); return; }
    if (k === 0) {
      this.begin('wall', ''); const cx = p.x + p.fx * 2.6, cz = p.z + p.fz * 2.6; w.walls = [];
      for (let n = -3; n <= 3; n++) { const b = Math.abs(n) * 0.16, x = cx - p.fz * n * 1.05 - p.fx * b, z = cz + p.fx * n * 1.05 - p.fz * b, y = w.ground(x, z); w.walls.push({ x, y, z, r: 0.62, h: 2.7 - Math.abs(n) * 0.15, t: -Math.abs(n) * 0.04, life: 7, hp: 60, rot: n * 1.7 }); }
      for (const q of this.targets()) if (w.walls.some(o => q.dist(o) < q.w / 2 + 1)) this.hit(q, { dmg: 9, kf: 6, ky: 7, stun: 0.9, id: 'wall', heavy: true });
      this.emit('wall', cx, w.ground(cx, cz), cz);
    } else if (k === 1) {
      this.begin('frost', ''); this.emit('frost', p.x, p.y + 1.3, p.z, { yaw: p.yaw }); this.shots = this.shots.filter(s => s.mine || p.dist(s) > 9);
      for (const q of this.targets()) { const l = p.dist(q); if (l < 9.5 + q.w / 2 && Math.abs(q.y - p.y) < 5 && (l < 1.8 || ((q.x - p.x) * p.fx + (q.z - p.z) * p.fz) / l > 0.8)) { this.hit(q, { dmg: 5, kf: 0, ky: 0, stun: 0.3, id: 'frost' }); this.freeze(q, 3.2); } }
    } else if (k === 2) { const s = next ? p.seq + 'D' : 'D'; this.begin(s === 'D' ? 'd1' : s === 'DD' ? 'd2' : 'd3', s); this.emit('claws', p.x, p.y, p.z, { n: s.length }); }
    else { this.begin('vortex', ''); const t = f ?? a, l = Math.hypot(t.x - p.x, t.z - p.z) || 1, q = clamp(l, 4, 16) / l, x = p.x + (t.x - p.x) * q, z = p.z + (t.z - p.z) * q; this.vortex = { x, y: w.ground(x, z), z, t: 0, tick: 0 }; this.emit('vortex', x, this.vortex.y, z); }
  }
  private freeze(f: Actor, t: number) {
    if (f.dead) return; if (f === this.boss) { this.boss.breakGuard(this, 22); return; }
    f.frozen = Math.max(f.frozen, t * (this.master ? 0.75 : 1) * (f.kind === 'coloso' ? 0.6 : this.elite(f) ? 0.35 : 1)); f.vx = f.vz = 0; f.launched = false; this.emit('freeze', f.x, f.cy, f.z);
  }
  private breakWall() { const w = this.world; for (const o of w.walls) this.emit('shatter', o.x, o.y + 1.2, o.z, { n: 9 }); for (const f of this.targets()) if (w.walls.some(o => f.dist(o) < 3 + f.w / 2)) { this.hit(f, { dmg: 14, kf: 5, ky: 0, stun: 0.7, id: 'glass' }); this.freeze(f, 2.2); } w.walls = []; }
  private powersTick(d: number) {
    const p = this.p, w = this.world, v = this.vortex; p.cds = p.cds.map(c => Math.max(0, c - d));
    if (this.rose) { const R = this.rose; R.t += d; if (R.out && R.t > 0.7) this.rose = null; else if (!R.out && p.state !== 'storm') { R.out = true; R.t = 0; if (p.state !== 'blade') this.held = []; } }
    if (w.craters.length) {
      for (const c of w.craters) { c.t += d; if (c.fell || c.t < 0.04) continue; c.fell = true; this.emit('collapse', c.x, w.ground(c.x, c.z), c.z, { r: c.r }); for (const q of this.targets()) if (Math.hypot(q.x - c.x, q.z - c.z) < c.r && q.ground && q.frozen <= 0) this.hit(q, { dmg: 10, kf: 0, ky: 4, stun: 1, id: 'collapse' }); }
      w.craters = w.craters.filter(c => c.t < c.life);
    }
    if (w.walls.length) w.walls = w.walls.filter(o => { o.t += d; if (o.t > o.life) return false; if (o.hp <= 0) { this.emit('shatter', o.x, o.y + 1.2, o.z, { n: 9 }); return false; } return true; });
    if (!v) return; v.t += d; const a = this.lock && this.input.aimId < 0 ? this.lock : this.input.aim, ax = a.x - v.x, az = a.z - v.z, l = Math.hypot(ax, az) || 1, s = Math.min(l, 5 * d); if (Math.hypot(a.x - p.x, a.z - p.z) < 24 && Math.hypot(a.x - p.x, a.z - p.z) > 3) { v.x += ax / l * s; v.z += az / l * s; } v.y = w.ground(v.x, v.z);
    const end = v.t > 3.2, tick = (v.tick -= d) <= 0; if (tick) v.tick = 0.3;
    for (const f of this.targets()) {
      const dx = v.x - f.x, dz = v.z - f.z, q = Math.hypot(dx, dz) || 0.1; if (q > (f === this.boss ? 5 : 7) || Math.abs(f.y - v.y) > 7) continue;
      if (end) { this.hit(f, { dmg: 20, kf: 8, ky: 9, stun: 1.2, id: 'vortex', heavy: true, fire: true }); continue; }
      if (tick) this.hit(f, { dmg: 4, kf: 0, ky: 0, stun: 0.6, id: 'fire', light: true, fire: true });
      if (f === this.boss || f.guard > 0 || f.dead || f.frozen > 0 || f.state === 'dazed' || f.state === 'finished') continue;
      if (f.state !== 'hurt') f.set('hurt'); f.stun = 0.8; f.launched = true; f.ground = false; f.vx = dx / q * Math.min(9, q * 4) - dz / q * 6; f.vz = dz / q * Math.min(9, q * 4) + dx / q * 6; f.vy = (v.y + 2.6 + Math.sin(this.time * 4 + f.id) * 0.7 - f.y) * 4;
    }
    if (end) { this.emit('vortexEnd', v.x, v.y, v.z); this.vortex = null; }
  }
  private giantStart() {
    const p = this.p, i = this.input, t = this.near(13).filter(f => f === this.lock || ((f.x - p.x) * Math.sin(i.yaw) + (f.z - p.z) * Math.cos(i.yaw)) / (p.dist(f) || 1) > 0.2), f = this.lock && p.dist(this.lock) < 14 ? this.lock : t.sort((a, b) => p.dist(a) - p.dist(b))[0] ?? null;
    p.air = !p.ground; p.target = f; p.set('giant'); p.superN = 0; p.armE = 0.1; p.heat -= FIST_COST; p.heatWait = 2.5; p.inv = 2; if (f) p.yaw = Math.atan2(f.x - p.x, f.z - p.z); this.emit('giant', p.x, p.y + 1.5, p.z);
  }
  /** Puño del Horno: extiende el brazo, atrapa, levanta, aprieta y aplasta contra el suelo. */
  private doGiant(d: number) {
    const p = this.p, w = this.world, f = p.target as Actor | null, boss = f === this.boss, alive = !!f && !boss && !f.dead && f.state !== 'finished', big = alive && this.tough(f!), held = alive && !big, doom = held && f!.hp <= f!.max * 0.55, T = p.t, to = (e: number, k: number) => { p.armE += (e - p.armE) * (1 - Math.exp(-k * d)); }; p.vx = p.vy = p.vz = 0; p.inv = 0.4;
    p.form = T < 1.15 ? 1 : Math.max(0, p.form - 2.2 * d); if (T < 0.98) p.arm += ((T < 0.13 ? 1.18 : 1) - p.arm) * (1 - Math.exp(-(T < 0.13 ? 34 : 16) * d)); else p.arm = Math.max(0, p.arm - (T > 1.12 ? 3.4 : 0) * d);
    const slam = (x: number, z: number) => -Math.asin(clamp((p.y + 1.25 - w.ground(x, z)) / GRIP, -0.3, 0.92));
    if (p.air) { const gy = w.ground(p.x, p.z), top = gy + 4.2; p.y += (Math.max(gy + 1.6, Math.min(top, p.y)) - p.y) * (1 - Math.exp(-9 * d)); p.ground = false; } // suspendido a la altura del brazo
    if (T < 0.26) { // el autoapuntado lo acerca si está lejos
      if (f) { const l = p.dist(f) || 1, near = boss ? 8 : GRIP * Math.cos(p.armE), s = Math.max(0, l - near) * (1 - Math.exp(-16 * d)); p.yaw = Math.atan2(f.x - p.x, f.z - p.z); p.x += p.fx * s; p.z += p.fz * s; if (!p.air) p.y = w.floor(p.x, p.z, p.y + 1); to(Math.atan2(f.cy - p.y - 1.45, Math.max(1, p.dist(f))), 22); if (held) { f.vx = f.vz = 0; f.stun = 0.6; if (f.state !== 'dazed' && f.state !== 'hurt' && f.frozen <= 0) f.set('hurt'); } }
    } else {
      if (p.superN === 0) { p.superN = 1; if (held) { f!.frozen = 0; f!.set('hurt'); f!.guard = 0; this.emit('grab', f!.x, f!.cy, f!.z); } else if (big) { if (f!.frozen > 0) { f!.frozen = 0; this.emit('shatter', f!.x, f!.cy, f!.z, { n: 34 }); } f!.set('hurt'); f!.stun = 1; f!.vx = f!.vz = 0; } this.stop = 0.12; this.slow(1.4, 0.24); }
      if (T < 0.8) to(held ? 0.8 : 0.9, 9); else if (T < 0.98) to(slam(p.x + p.fx * 5, p.z + p.fz * 5), 30);
      if ((p.superN === 1 && T > 0.44) || (p.superN === 2 && T > 0.62)) { // dos apretones: brazos y luego pierna
        p.superN = p.superN === 1 ? 2 : 2.5; if (held) { if (doom) { this.sever(f!, 'h1'); if (p.superN === 2) this.sever(f!, 'h1'); } this.emit('squeeze', f!.x, f!.cy, f!.z, { n: p.superN }); this.stop = 0.1; }
      }
      if (T > 0.8 && T < 0.98) this.slowT = 0;
      const c = Math.cos(p.armE) * GRIP, hx = p.x + p.fx * c, hz = p.z + p.fz * c, hy = p.y + 1.4 + Math.sin(p.armE) * GRIP;
      if (held && T < 0.98) { const q = 1 - Math.exp(-26 * d); f!.stun = 1; f!.launched = false; f!.ground = false; f!.vx = f!.vy = f!.vz = 0; f!.x += (hx - f!.x) * q; f!.z += (hz - f!.z) * q; f!.y = Math.max(w.ground(f!.x, f!.z), f!.y + (hy - f!.h * 0.55 - f!.y) * q); }
      if (p.superN === 2.5 && T >= 0.98) {
        p.superN = 3; const gy = w.ground(hx, hz);
        // solo revienta al enemigo común ya herido; los grandes y la jefa reciben el impacto
        if (held) { const end = doom; this.hit(f!, { dmg: end ? 130 : Math.min(50, (f!.hp - 1) / 1.7), kf: 0, ky: 0, stun: 1.6, id: 'superFist', heavy: true, fire: true }); if (!f!.dead) { if (end) this.kill(f!); else if (f!.state !== 'dazed') f!.set('down'); } } else if (big) this.hit(f!, { dmg: 70, kf: 9, ky: 0, stun: 1.3, id: 'superFist', heavy: true, fire: true }); else if (boss) this.hit(f!, { dmg: 70, kf: 0, ky: 0, stun: 1, id: 'superFist', heavy: true, fire: true });
        for (const q of this.targets()) if (q !== f && Math.hypot(q.x - hx, q.z - hz) < 5.4 + q.w / 2 && Math.abs(q.y - gy) < 3) this.hit(q, { dmg: 28, kf: 10, ky: 11, stun: 1.3, id: 'superFist', heavy: true, fire: true });
        this.collapse(hx, hz);
        if (w.walls.some(o => Math.hypot(o.x - hx, o.z - hz) < 3)) this.breakWall(); this.stop = 0.3; this.slow(0.9, 0.2); this.emit('crush', hx, gy, hz);
      }
    }
    if (p.superN >= 3 && !p.air) p.y = w.floor(p.x, p.z, p.y + 0.6);
    if (T > (p.air ? 1.32 : 1.5)) { if (p.air) { p.air = false; p.ground = false; p.jumps = 1; p.vy = 1; } else p.arm = 0; p.set('idle'); }
  }
  /** Hunde el suelo. Junto a faroles o la jefa cede menos, para no descolocarlos. */
  private collapse(x: number, z: number) {
    const c = this.world.craters, soft = LANTERNS.some(l => Math.hypot(l[0] - x, l[1] - z) < 7) || (this.boss.up && Math.hypot(this.boss.x - x, this.boss.z - z) < 9);
    if (c.length > 2) c.shift(); c.push({ x, z, r: 5.6, depth: soft ? 0.35 : 1.5, t: 0, life: 11, fell: false, seed: Math.random() * 6.28 });
  }
  /** Treinta Brasas: un rosetón de vidrio encierra a los cercanos y los golpes salen solos en tandas. */
  private stormStart() {
    const p = this.p, near = this.near(9), f = this.lock && near.includes(this.lock) ? this.lock : near.sort((a, b) => p.dist(a) - p.dist(b))[0]; if (!f) return false;
    p.target = f; p.set('storm'); p.superN = 0; p.seq = ''; p.inv = 1; this.stormI = 0; this.stormW = 0.42; this.lift = 0; this.stormMax = p.energy >= 100 ? 60 : 30; const mega = this.stormMax === 60, r = mega ? 7.6 : 5.4; if (mega) { p.energy = 0; this.stormW = 0.6; } this.rose = { x: f.x, y: this.world.ground(f.x, f.z), z: f.z, r, k: 0, t: 0, out: false }; this.lastR = this.rose;
    this.held = this.targets().filter(q => q !== this.boss && q.dist(f) < r); for (const q of this.held) { q.frozen = 0; q.guard = 0; q.dazedOnce = true; q.hp = Math.max(1, q.hp); q.set('hurt'); }
    this.stop = mega ? 0.25 : 0.12; this.emit('storm', f.x, this.rose.y, f.z, { r, n: this.stormMax }); return true;
  }
  private doStorm(d: number) {
    const p = this.p, w = this.world, f = p.target as Actor, boss = f === this.boss, R = this.rose ?? this.lastR, mega = this.stormMax === 60, S = mega ? STORM60 : STORM; p.vx = p.vy = p.vz = 0; p.inv = 0.5; p.form = Math.min(1, p.form + 3 * d); this.combo.t = 2.3;
    if (p.superN === this.stormMax) { p.arm = p.t < 0.62 ? 1 : Math.max(0, p.arm - 5 * d); if (this.crushed.length && p.t > 0.34) this.stormBurst(f, mega); if (p.t > 0.95) { p.superN = 0; p.set('idle'); } return; } // el puño queda clavado y, tras un silencio, la tierra revienta
    if (f.dead || f.state === 'finished' || (boss && !this.boss.up)) { R.out = true; this.held = []; p.set('idle'); return; }
    this.held.forEach((q, n) => { // quedan sujetos dentro del rosetón, mirando al centro
      if (q.dead) return; if (q.state !== 'hurt') q.set('hurt'); q.stun = 1; q.streak = 0; q.vx = q.vz = 0; if (q !== f) { const l = Math.hypot(q.x - R.x, q.z - R.z) || 1, k = Math.max(0, l - 2.6 - n * 0.25) * (1 - Math.exp(-5 * d)); q.x -= (q.x - R.x) / l * k; q.z -= (q.z - R.z) / l * k; } if (q.t > 0.22) q.t = 0.1; });
    if (mega && this.stormI >= 4 && this.stormI < S.length) { // las dos últimas tandas ocurren en el aire
      const was = this.lift; this.lift += ((boss ? 1.6 : 2.6) - this.lift) * (1 - Math.exp(-7 * d)); p.y += this.lift - was; p.ground = false; for (const q of this.held) if (!q.dead) { q.y = w.ground(q.x, q.z) + this.lift * (q === f ? 1 : 0.8); q.vy = 0; q.ground = false; q.launched = true; }
    }
    const side = (a: number) => { const r = f.w / 2 + 1.05; p.x = f.x + Math.sin(a) * r; p.z = f.z + Math.cos(a) * r; w.push(p); p.y = w.floor(p.x, p.z, (boss ? p.y : f.y) + 0.8) + this.lift; p.yaw = Math.atan2(f.x - p.x, f.z - p.z); };
    if (p.superN === 0 && this.stormW > 0.3) { const l = p.dist(f) || 1, k = Math.max(0, l - f.w / 2 - 1.05) * (1 - Math.exp(-16 * d)); p.yaw = Math.atan2(f.x - p.x, f.z - p.z); p.x += p.fx * k; p.z += p.fz * k; p.y = w.floor(p.x, p.z, p.y + 0.8); }
    this.stormW -= d;
    if (this.stormI >= S.length) { // un solo golpe: el brazo crece en alto y cae con todo su peso
      const ease = (e: number, k: number) => { p.armE += (e - p.armE) * (1 - Math.exp(-k * d)); }, gy = w.ground(f.x, f.z); p.yaw = Math.atan2(f.x - p.x, f.z - p.z); this.lift = 0;
      if (this.stormW > 0.09) { p.arm += (1 - p.arm) * (1 - Math.exp(-9 * d)); ease(1.25, 12); } else ease(-Math.asin(clamp((p.y + 1.25 - gy) / GRIP, -0.3, 0.9)), 34);
      for (const q of this.held) if (!q.dead) { const l = Math.hypot(q.x - f.x, q.z - f.z), k = q === f ? 0 : Math.max(0, l - 1.1) / (l || 1) * (1 - Math.exp(-7 * d)); q.x += (f.x - q.x) * k; q.z += (f.z - q.z) * k; q.y += (w.ground(q.x, q.z) - q.y) * (1 - Math.exp(-14 * d)); q.vy = 0; }
    }
    if (this.stormW > 0) return;
    if (this.stormI < S.length) {
      const g = this.stormI, total = S.slice(0, g + 1).reduce((a, b) => a + b, 0); p.superN++; p.t = 0;
      this.hit(f, { dmg: boss ? 3 : Math.min(4, Math.max(0, f.hp - 1) * 0.2), kf: 0, ky: 0, stun: 1, id: 'superStorm', fire: true }); this.stop = 0;
      this.emit('stormHit', f.x, boss ? p.y + 1.3 : f.cy, f.z, { n: p.superN, yaw: p.yaw }); this.stormW = [0.14, 0.1, 0.07, 0.045, 0.045, 0.033][g];
      if (p.superN >= total) { // fin de tanda: cambia de lado y enciende otro anillo del rosetón
        this.stormI++; R.k = this.stormI * 4 / S.length; this.stop = 0.07; this.stormW = this.stormI < S.length ? 0.26 : 0.8; this.emit('stormRound', R.x, R.y, R.z, { n: total, k: this.stormI }); const o = { x0: p.x, y0: p.y + 1, z0: p.z };
        if (this.stormI < S.length) side(p.yaw + Math.PI + 2.1); else { const a = p.yaw + Math.PI, r = GRIP - 0.3 + (boss ? 1.3 : 0); p.x = f.x + Math.sin(a) * r; p.z = f.z + Math.cos(a) * r; w.push(p); p.y = w.ground(p.x, p.z); p.ground = true; p.armE = 0.6; R.out = true; R.t = 0.4; this.emit('stormRise', p.x, p.y + 1.4, p.z); } this.emit('blink', p.x, p.y + 1, p.z, { ...o, yaw: p.yaw }); if (this.stormI === S.length) this.slow(0.8, 0.45);
      } return;
    }
    // Último golpe: el puño los aplasta a todos
    const soft = (q: Actor) => !this.tough(q) && q !== this.boss, press = (q: Actor, dmg: number) => { this.hit(q, { dmg: soft(q) ? Math.min(dmg, Math.max(0, q.hp - 1)) : dmg, kf: 0, ky: 0, stun: 1.8, id: 'superStorm30', heavy: true, fire: true }); if (q !== this.boss && !q.dead && q.state !== 'finished' && q.state !== 'dazed') { q.launched = false; q.vx = q.vy = q.vz = 0; q.set('down'); } };
    press(f, (boss ? 40 : 70) * (mega ? 2.2 : 1)); this.crushed = [f]; for (const q of this.held) if (q !== f && !q.dead) { press(q, mega ? 110 : 45); this.crushed.push(q); }
    if (w.walls.some(o => Math.hypot(o.x - R.x, o.z - R.z) < R.r)) this.breakWall(); this.held = []; this.stop = mega ? 0.34 : 0.26; this.slow(mega ? 0.7 : 0.5, 0.22); this.collapse(f.x, f.z); this.emit('stormEnd', f.x, w.ground(f.x, f.z), f.z, { r: R.r, n: this.stormMax }); p.superN = this.stormMax; p.t = 0;
  }
  /** Segundo tiempo del remate: agujas de vidrio al rojo brotan del cráter y destrozan a los aplastados. */
  private stormBurst(f: Actor, mega: boolean) {
    const L = this.crushed; this.crushed = []; const R = this.lastR;
    for (const q of L) { if (q.dead || q === this.boss) continue; if (!this.tough(q)) { q.vy = 9; q.y += 0.3; this.sever(q, 'h1'); this.sever(q, 'dive'); this.kill(q); continue; } if (q.kind === 'coloso' && (mega || q.hp < q.max * 0.55)) { this.sever(q, 'h1'); this.kill(q); continue; } if (q.state !== 'dazed') { q.set('hurt'); q.stun = 1.4; q.launched = true; q.ground = false; q.vy = 10; } }
    this.stop = 0.09; this.slow(mega ? 0.6 : 0.4, 0.3); this.emit('stormBurst', f.x, this.world.ground(f.x, f.z), f.z, { r: R.r, mega });
  }
  private danceStart(f: Actor) { const p = this.p; p.target = f; p.superN = 0; p.set('dance'); p.seq = ''; p.inv = 2; this.emit('dance', f.x, f.cy, f.z); }
  /** Final de la danza: sujeta al rival, lo destroza a garras y lo hace estallar. */
  private doDance(d: number) {
    const p = this.p, f = p.target as Actor; p.vx = p.vy = p.vz = 0; p.inv = 0.4; p.yaw = Math.atan2(f.x - p.x, f.z - p.z); const boss = f === this.boss;
    if (f.dead || f.state === 'finished') { p.set('idle'); return; }
    if (!boss) { const q = 1 - Math.exp(-14 * d); if (f.state !== 'dazed' && f.state !== 'hurt') f.set('hurt'); f.stun = 0.6; f.launched = false; f.frozen = 0; f.vx = f.vy = f.vz = 0; const r = 1 + f.w / 2, k = p.dist(f) || 1; p.x += (f.x - (f.x - p.x) / k * r - p.x) * q; p.z += (f.z - (f.z - p.z) / k * r - p.z) * q; p.y = this.world.floor(p.x, p.z, Math.max(p.y, f.y) + 0.6); }
    if (p.superN < 7) { if (p.t < 0.1) return; p.t = 0; p.superN++; this.hit(f, { dmg: 6, kf: 0, ky: 0, stun: 0.6, id: 'superDance', fire: true }); this.emit('danceHit', f.x, boss ? p.y + 1.4 : f.cy, f.z, { yaw: p.yaw }); return; }
    if (p.t < 0.28) return; const x = f.x, z = f.z; this.hit(f, { dmg: 34, kf: 6, ky: 12, stun: 1.6, id: 'superDance', heavy: true, fire: true }); for (const q of this.targets()) if (q !== f && q.dist(f) < 3.6) this.hit(q, { dmg: 16, kf: 6, ky: 9, stun: 1.2, id: 'superDance', heavy: true, fire: true });
    this.emit('danceEnd', x, p.y, z); this.slow(0.5, 0.3); p.set('idle');
  }
  private shatter(x: number, y: number, z: number, dmg: number) { this.emit('shatter', x, y, z, { n: 14 }); for (const f of this.targets()) if (Math.hypot(f.x - x, f.cy - y, f.z - z) < 2.8) this.hit(f, { dmg, kf: 3, ky: 7, stun: 0.8, id: 'glass' }); }

  /** El Filo Callado devuelve el golpe si lo atacas en guardia: aparece detrás y desenvaina. */
  private riposte(f: Actor) {
    const p = this.p, w = this.world, o = { x0: f.x, y0: f.y + 1, z0: f.z }, x = p.x - p.fx * 3.4, z = p.z - p.fz * 3.4; if (Math.abs(w.ground(x, z) - p.y) < 2.5) { f.x = x; f.z = z; w.push(f); f.y = w.ground(f.x, f.z); }
    f.yaw = Math.atan2(p.x - f.x, p.z - f.z); f.streak = 0; f.atk = 'iai'; f.windT = this.master ? 0.38 : 0.55; f.chain = 0; f.set('wind'); this.emit('blink', f.x, f.y + 1, f.z, { ...o, yaw: f.yaw }); this.emit('foeWarn', f.x, f.y + 1.4, f.z, { hard: true });
  }
  hit(f: Actor, o: { dmg: number; kf: number; ky: number; stun: number; id: string; heavy?: boolean; fire?: boolean; light?: boolean; vx?: number; vz?: number }) {
    if (f.dead || f.state === 'finished') return; if (f.kind === 'espadachin' && f.state === 'stance' && !o.light && !o.id.startsWith('super')) { this.emit('parry', f.x, f.y + 1.3, f.z); this.riposte(f); return; }
    const c = this.combo, p = this.p, key = o.light ? 'fire' : o.id, rep = c.used.get(key) ?? 0; if (!o.light || Math.random() < 0.2) c.used.set(key, rep + 1);
    let dmg = o.dmg * Math.max(0.35, Math.pow(0.955, c.n)) * Math.max(0.45, 1 - rep * 0.1) * (this.master ? 1.25 : 1) * (1 + (this.save.level - 1) * 0.15) * (p.fury > 0 ? FURY_DMG : 1);
    const boss = f === this.boss, guarded = f.guard > 0 && o.id !== 'claw' && !o.id.startsWith('super'), a = Math.atan2(f.x - p.x, f.z - p.z);
    if (f.guard > 0) {
      const n = o.dmg * (o.heavy ? 1.1 : 0.6);
      if (boss) this.boss.breakGuard(this, n * (o.light ? 0.25 : o.id === 'super' || o.id === 'glass' ? 0.3 : 0.75));
      else { f.guard -= n * (o.id === 'claw' ? 2 : 1); f.guardWait = 5; if (f.guard <= 0) { f.guard = 0; f.set('hurt'); f.stun = 1.8; this.emit('break', f.x, f.cy, f.z); } }
      if (guarded) dmg *= boss ? 0.65 : 0.4;
    }
    const ice = f.frozen > 0 && !o.light && o.id !== 'frost', crack = ice && !!o.heavy; if (ice) dmg *= crack ? 2.2 : 1.5; if (crack) { f.frozen = 0; this.emit('shatter', f.x, f.cy, f.z, { n: 34 }); }
    if (f.state === 'dazed') dmg = f.kind === 'polilla' ? 2 : 0; // la polilla aturdida cae con cualquier golpe
    if (boss && this.boss.phase < 3) { const lim = f.max * (this.boss.phase === 1 ? 0.66 : 0.33) - 1; if (f.hp - dmg < lim) { dmg = Math.max(0, f.hp - lim); if (f.state === 'stagger') { f.guard = f.guardMax; f.set('idle'); } } }
    if (p.state === 'move' && !o.light) p.connected = true; if (!o.light && o.id !== 'superStorm') train(this, 1); f.hp -= dmg; f.flash = 0.1; f.active = true; f.hitN++; c.n++; c.dmg += dmg; c.t = 2.3; p.energy = Math.min(100, p.energy + (o.light || o.id === 'superStorm' ? 0.8 : 2.8) * (this.master ? 1.3 : 1));
    if (!boss && !guarded && o.heavy && !o.light && (crack || f.state === 'dazed' || f.hp < f.max * 0.65)) { this.sever(f, o.id); if (crack) this.sever(f, o.id); }
    const armor = f.frozen > 0 || !f.dummy && f.state === 'wind' && !o.heavy && !o.light && f.t > f.windT * (this.master ? 0.2 : 0.5); // un golpe ligero ya no corta un ataque lanzado
    if (!boss && !o.light) f.streak++;
    if (!boss && !guarded && !armor && f.state !== 'dazed') {
      f.set('hurt'); f.stun = o.stun; f.yaw = wrap(a + Math.PI); const k = o.kf / f.weight; f.vx = o.vx ?? Math.sin(a) * k; f.vz = o.vz ?? Math.cos(a) * k;
      if (o.ky > 0 && (o.ky > 4 || !f.ground)) { f.vy = o.ky / Math.sqrt(f.weight); f.ground = false; f.launched = true; }
      if (o.ky < 0) { f.vy = o.ky; f.ground = false; f.launched = f.slammed = true; }
    }
    if (!o.light) this.stop = Math.max(this.stop, o.heavy ? 0.08 : 0.045);
    this.emit('hit', f.x - Math.sin(a) * f.w * 0.5, boss ? clamp(p.y + 1.3, f.y, f.y + 5) : f.cy, f.z - Math.cos(a) * f.w * 0.5, { dmg, heavy: !!o.heavy, fire: !!o.fire, light: !!o.light, guarded, n: c.n, id: o.id });
    this.lesson('hit:' + (o.light ? 'fire' : o.id === 'launchX' ? 'launch' : o.id)); if (p.state === 'move' && p.ground && TREE[p.seq]) this.lesson('hit:' + TREE[p.seq]); // con otro brazo vale el mismo comando
    if ((o.id === 'launch' || o.id === 'launchX') && f.launched) { this.slow(0.8, 0.28); this.emit('launch', f.x, f.y, f.z); }
    if (f.hp <= 0) this.lethal(f);
  }
  /** Un golpe fuerte arranca un miembro. En vida conserva siempre la cabeza y una pierna. */
  sever(f: Actor, id: string) {
    if (f.kind === 'polilla' || this.elite(f) || f === this.boss) return; const has = (s: string) => f.lost.includes(s), leg = has('legR') || has('legL') ? [] : ['legR'];
    const want = /sweep|dive|vein|claw|shock/.test(id) ? [...leg, 'armL', 'armR'] : /h1|h2|h4|ah|launch/.test(id) ? ['armR', 'armL', ...leg] : ['armL', ...leg, 'armR'], part = want.find(s => !has(s)); if (!part) return;
    f.lost.push(part); this.emit('sever', f.x, part === 'legR' ? f.y + f.h * 0.45 : f.y + f.h * 0.78, f.z, { part });
  }
  /** Minijefes: ni se amputan ni mueren de golpe. */
  private elite(f: Actor) { return f.kind === 'espadachin' || f.kind === 'silbido'; }
  private tough(f: Actor) { return f.kind === 'coloso' || this.elite(f); }
  private lethal(f: Actor) {
    if (f === this.boss) { if (f.state !== 'dazed') { f.hp = 1; f.set('dazed'); this.shots = []; this.boss.fissures = []; this.slow(1, 0.25); this.emit('break', f.x, f.y + 4, f.z); } return; }
    if (!f.dazedOnce && (f.kind === 'polilla' || (!f.launched && f.ground))) { f.launched = f.slammed = false; f.dazedOnce = true; f.hp = 1; f.set('dazed'); f.vx = f.vz = 0; this.emit('dazed', f.x, f.y + f.h, f.z); return; }
    this.kill(f);
  }
  kill(f: Actor, bonus = 0) { f.hp = 0; f.frozen = 0; f.set('dead'); this.emit('kill', f.x, f.cy, f.z, { kind: f.kind, cut: f.cut }); if (!f.dummy) loot(this, f.kind, f.x, f.cy, f.z); if (f.kind === 'espadachin') { if (!this.save.duel) dropGift(this, 'filo', f); this.save.duel = true; this.mines = []; this.store(); this.emit('duelEnd', f.x, f.cy, f.z, { kind: f.kind }); } if (f.kind === 'silbido') { if (!this.save.whistle) dropGift(this, 'eco', f); this.save.whistle = true; this.mines = []; this.shots = this.shots.filter(s => s.by !== f); this.store(); this.emit('duelEnd', f.x, f.cy, f.z, { kind: f.kind }); } if (!f.dummy) this.gain({ hueco: 12, polilla: 10, coloso: 30, lancero: 20, brasero: 20, espadachin: 120, silbido: 110, madre: 200, dren: 0 }[f.kind] + bonus + Math.min(12, this.combo.n)); }
  private gain(n: number) { const s = this.save; s.xp += n; while (s.level < 3 && s.xp >= XP_LEVEL[s.level]) { s.level++; this.p.hp = 100; this.emit('level', this.p.x, this.p.y + 1, this.p.z, { n: s.level, text: LOST[s.level - 1] }); } }
  private doSuper() {
    const p = this.p; p.vx = p.vy = p.vz = 0; p.inv = 0.5; const t = this.near(17);
    if (p.superN >= 100) { // final: los reúne en el aire y estalla
      const cx = p.x + p.fx * 2.6, cz = p.z + p.fz * 2.6, gy = this.world.ground(p.x, p.z), k = 1 / 60; p.y += (gy + 3.4 - p.y) * Math.min(1, k * 4);
      t.forEach((f, n) => { if (f === this.boss) return; const a = n * 2.4 + p.t * 5, r = Math.min(2.2, 0.5 + n * 0.35), q = Math.min(1, k * 5); if (f.state !== 'hurt') f.set('hurt'); f.stun = 1; f.launched = true; f.ground = false; f.guard = 0; f.vx = f.vy = f.vz = 0; f.x += (cx + Math.sin(a) * r - f.x) * q; f.z += (cz + Math.cos(a) * r - f.z) * q; f.y += (Math.max(gy + 2.6, this.world.ground(f.x, f.z)) - f.y) * q; });
      if (p.t < 0.85) return;
      for (const f of t) { this.hit(f, { dmg: 80, kf: 10, ky: 12, stun: 1.6, id: 'superEnd', heavy: true, fire: true }); if (f !== this.boss && !f.dead) { this.sever(f, 'dive'); this.sever(f, 'h1'); if (!this.elite(f) && f.hp < f.max * 0.5) this.kill(f); } }
      this.stop = 0.16; this.emit('superEnd', cx, p.y, cz); this.slow(1, 0.22); p.superN = 0; p.set('idle'); p.vy = 5; p.ground = false; p.jumps = 1; return;
    }
    if (p.t < 0.13 - p.superN * 0.005) return; p.t = 0; p.superN++;
    if (p.superN > 12 || !t.length) { p.superN = 100; this.emit('superCharge', p.x, p.y + 1, p.z); return; }
    const f = t[p.superN % t.length], a = p.superN * 2.4, r = f.w / 2 + 1.2, nx = f.x + Math.sin(a) * r, nz = f.z + Math.cos(a) * r, o = { x0: p.x, y0: p.y + 1, z0: p.z };
    p.x = nx; p.z = nz; p.y = Math.max(f.y + (f === this.boss ? p.superN % 4 : 0), this.world.ground(nx, nz)); p.ground = false; p.yaw = Math.atan2(f.x - nx, f.z - nz);
    this.emit('blink', p.x, p.y + 1, p.z, { ...o, yaw: p.yaw }); this.hit(f, { dmg: 9, kf: 0, ky: f.ground ? 0 : 3, stun: 0.7, id: 'super', fire: true });
  }
  /** Filo de Tres Cortes: atraviesa la fila de un tajo; el corte se abre un instante después. */
  private doBlade(d: number) {
    const p = this.p, w = this.world, f = this.lock, T = p.t; p.vx = p.vy = p.vz = 0; p.inv = 0.4;
    for (const q of this.held) if (!q.dead && q !== this.boss) { if (q.state !== 'hurt') q.set('hurt'); q.stun = 1; q.streak = 0; q.vx = q.vy = q.vz = 0; if (q.t > 0.2) q.t = 0.1; }
    if (p.superN === 0) {
      if (f && p.dist(f) < 15) p.yaw = Math.atan2(f.x - p.x, f.z - p.z); if (T < 0.3) return;
      p.superN = 1; const near = f && p.dist(f) < 15 ? f : null, boss = near === this.boss, l = near ? (boss ? Math.max(0, p.dist(near) - 4.6) : p.dist(near) + 2.8) : 7, x0 = p.x, y0 = p.y, z0 = p.z, dy = near && !boss ? near.y - p.y : 0, air = !p.ground || Math.abs(dy) > 1.2;
      for (let s = 0; s < l; s += 0.35) { const nx = p.x + p.fx * 0.35, nz = p.z + p.fz * 0.35; if (w.ground(nx, nz) > p.y + 1 || w.wallAt(nx, p.y + 0.8, nz, 0.3)) break; p.x = nx; p.z = nz; p.y = air ? Math.max(w.ground(nx, nz), p.y + dy * 0.35 / l) : w.floor(nx, nz, p.y + 0.8); w.push(p); }
      if (air) p.ground = p.y - w.ground(p.x, p.z) < 0.05; const ax = p.x - x0, az = p.z - z0, L = ax * ax + az * az || 1;
      this.held = this.targets().filter(q => { if (q === this.boss) return boss; const k = clamp(((q.x - x0) * ax + (q.z - z0) * az) / L, 0, 1); return Math.hypot(x0 + ax * k - q.x, z0 + az * k - q.z) < 1.9 + q.w / 2 && Math.abs(y0 + (p.y - y0) * k - q.y) < 2.6; });
      for (const q of this.held) { q.frozen = 0; if (q !== this.boss) q.guard = 0; } this.stop = 0.1; this.slow(0.45, 0.35); this.emit('blade', p.x, p.y + 1.1, p.z, { x0, y0: y0 + 1.1, z0, yaw: p.yaw, hits: this.held.map(q => ({ x: q.x, y: q === this.boss ? p.y + 1.6 : q.cy, z: q.z })) }); return;
    }
    if (p.superN === 1 && T > 0.82) {
      p.superN = 2; let n = 0;
      for (const q of this.held) {
        if (q.dead) continue; const boss = q === this.boss, tough = this.tough(q), split = !boss && (!tough || q.hp < q.max * (q.kind === 'coloso' ? 0.55 : 0.16)); if (split) { q.cut = 'three'; q.dazedOnce = true; }
        this.hit(q, { dmg: boss ? 75 : 95, kf: split ? 0 : 5, ky: 0, stun: 1.3, id: 'superBlade' }); if (split && !q.dead) this.kill(q); if (q.dead && !boss) q.cut = 'three'; n++; this.emit('slice', q.x, boss ? p.y + 1.6 : q.cy, q.z, { yaw: p.yaw, split: q.dead });
      }
      this.held = []; if (n) { this.stop = 0.14; this.slow(0.6, 0.3); }
    }
    if (T > 1.15) { p.jumps = Math.max(1, p.jumps); p.set('idle'); }
  }
  /** Luna de Vidrio: la hoja da la vuelta, marca a cada rival al pasar y, tras un silencio, caen todos a la vez. */
  private doMoon(d: number) {
    const p = this.p, M = this.moon; if (!M) { p.set('idle'); return; } p.vx = p.vy = p.vz = 0; p.inv = Math.max(p.inv, 0.3); const T = p.t, full = M.k * 6.283 + 0.9, D = M.k > 1 ? 0.52 : 0.34, u = clamp((T - 0.1) / D, 0, 1), was = M.a; M.a = full * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2);
    for (const q of this.held) if (!q.dead && q !== this.boss) { if (q.state !== 'hurt') q.set('hurt'); q.stun = 1; q.streak = 0; q.vx = q.vy = q.vz = 0; if (q.t > 0.2) q.t = 0.1; }
    if (M.phase === 1) {
      for (const q of this.targets()) { if (this.held.includes(q) || p.dist(q) > M.r + q.w / 2 || (q !== this.boss && (q.y > p.y + 3 || q.y + q.h < p.y - 1))) continue; let r = (Math.atan2(q.x - p.x, q.z - p.z) - M.th) % 6.2832; if (r < 0) r += 6.2832; if (M.a >= r && was <= r + 6.4) { this.held.push(q); if (q !== this.boss) { q.frozen = 0; q.launched = false; } q.flash = 0.12; this.stop = Math.max(this.stop, 0.022); this.emit('moonHit', q.x, q === this.boss ? p.y + 1.6 : q.cy, q.z, { yaw: M.th + r }); } }
      if (u >= 1) { M.phase = 2; M.t = 0; this.emit('moonHush', p.x, p.y + 1.1, p.z, { r: M.r, n: this.held.length }); }
    } else if (M.phase === 2 && M.t > 0.34) {
      M.phase = 3; M.t = 0; let n = 0; const big = M.k > 1; this.emit('moonEnd', p.x, p.y + 1.1, p.z, { r: M.r, k: M.k });
      for (const q of this.held) {
        if (q.dead) continue; const boss = q === this.boss, split = !boss && ((!this.tough(q) && (big || q.hp < q.max * 0.75)) || (q.kind === 'coloso' && q.hp < q.max * (big ? 0.25 : 0.15)) || (this.elite(q) && q.hp < q.max * (big ? 0.14 : 0.07))); if (split) { q.cut = 'waist'; q.dazedOnce = true; q.guard = 0; }
        this.hit(q, { dmg: boss ? (big ? 85 : 50) : big ? 110 : 65, kf: split ? 0 : 9, ky: split || this.tough(q) ? 0 : 7, stun: 1.3, id: 'superMoon', heavy: !split }); if (split && !q.dead) this.kill(q); n++;
      }
      this.held = []; if (n) { this.stop = big ? 0.12 : 0.08; this.slow(big ? 0.7 : 0.45, 0.3); }
    } else if (M.phase === 3 && M.t > 0.32) { p.jumps = Math.max(1, p.jumps); p.set('idle'); }
  }
  hurt(dmg: number, kx: number, ky: number, kz: number, by: Actor | null, pierce = false): 'parry' | 'block' | 'hit' | '' {
    const p = this.p; if (p.inv > 0 || p.dead) return ''; const low = isLow(p.state), hx = p.x + p.fx * 0.6, hz = p.z + p.fz * 0.6;
    const kl = Math.hypot(kx, kz), front = kl < 0.01 || -(kx * p.fx + kz * p.fz) / kl > 0.1;
    if (p.state === 'guard' && by && front && !pierce) {
      if (p.guardT < window0(this)) { p.inv = 0.4; p.energy = Math.min(100, p.energy + 18); this.stop = 0.1; this.slow(0.7, 0.3); this.emit('parry', hx, p.y + 1.3, hz); if (by !== this.boss) { by.stun = 1.6; by.guard = Math.max(0, by.guard - 25); by.set('hurt'); } p.set('idle'); return 'parry'; }
      p.gs -= toll(this, dmg); answer(this, by); p.vx = kx * 0.6; p.vz = kz * 0.6; p.inv = 0.15; this.emit('block', hx, p.y + 1.3, hz); if (p.gs > 0 || burst(this)) return 'block';
      p.gs = 0; p.tired = true; p.inv = 0.7; p.set('hurt'); this.emit('guardBreak', hx, p.y + 1.3, hz); return 'block'; // el escudo se rompe: queda expuesto un momento
    } else p.hp -= dmg * (this.master ? 1.15 : 0.7);
    if (this.training) p.hp = Math.max(p.hp, 20);
    p.flash = 0.2; p.inv = 0.8; p.vx = kx; p.vy = ky; p.vz = kz; if (ky > 0) p.ground = false; if (kx || kz) p.yaw = Math.atan2(-kx, -kz); p.seq = ''; this.stop = 0.06; this.emit('hurt', p.x, p.y + 1, p.z, { dmg }); this.endFire(false); this.vein = null;
    if (p.hp <= 0) { p.hp = 0; p.set('dead'); this.slow(1.2, 0.3); this.emit('death'); } else if (low || (p.firm <= 0 && (ky >= 5.5 || dmg >= 16))) knock(this, low ? 4 : ky); else p.set('hurt'); if (p.hp > 0 && p.hp <= FURY_AT && !p.raged) p.raged = p.raging = true; return 'hit';
  }

  // ───────────── Fuego dirigido ─────────────
  private fire(d: number) {
    const p = this.p, a = this.input.aim, lv = this.save.level;
    if (this.flames.length) {
      this.fireT += d; p.heat = Math.max(0, 100 * (1 - this.fireT / FIRE_TIME[lv]));
      this.flames.forEach((f, k) => {
        const g = this.time * 5 + k * Math.PI, r = this.flames.length > 1 ? 1.1 : 0, dx = a.x + Math.cos(g) * r - f.x, dy = a.y + Math.sin(g) * r - f.y, dz = a.z + Math.sin(g) * r - f.z, l = Math.hypot(dx, dy, dz) || 1, v = Math.min(24, l * 7), q = 1 - Math.exp(-8 * d);
        f.vx += (dx / l * v - f.vx) * q; f.vy += (dy / l * v - f.vy) * q; f.vz += (dz / l * v - f.vz) * q; const nx = f.x + f.vx * d, ny = f.y + f.vy * d, nz = f.z + f.vz * d;
        if (!this.world.solid(nx, ny, nz)) { f.x = nx; f.y = ny; f.z = nz; } else { f.y = Math.max(f.y, this.world.ground(f.x, f.z) + 0.3) + 3 * d; f.vx *= 0.7; f.vz *= 0.7; }
        const e = f.path[f.path.length - 1]; if (!e || Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z) > 0.3) { f.path.push({ x: f.x, y: f.y, z: f.z }); if (f.path.length > 16 + lv * 6) f.path.shift(); }
        for (const t of this.targets()) {
          if (this.time < (this.fireTick.get(t.id) ?? 0)) continue; const zs = this.zones(t);
          if (![...f.path, f].some(q => zs.some(b => Math.hypot(q.x - b.x, q.z - b.z) < b.r + (this.master ? 0.6 : 1) && q.y > b.y0 - 0.7 && q.y < b.y1 + 0.7))) continue;
          this.fireTick.set(t.id, this.time + 0.18); t.burn = 1.2; this.hit(t, { dmg: 3 + lv, kf: 0, vx: clamp(f.vx * 0.2, -3, 3), vz: clamp(f.vz * 0.2, -3, 3), ky: t.ground ? 0 : clamp(f.vy * 0.4 + 3, 2, 7), stun: 0.4, id: 'fire', light: true, fire: true });
        }
      });
      if (!this.input.held.has('fire') || p.heat <= 0) this.endFire(true);
    }
    const v = this.vein;
    if (v) {
      v.t += d; p.heat = Math.max(0, p.heat - 22 * d); const n = this.master ? undefined : this.targets().find(f => Math.hypot(f.x - a.x, f.z - a.z) < 6), g = n ?? a, dx = g.x - v.x, dz = g.z - v.z, l = Math.hypot(dx, dz) || 1, s = Math.min(l, 15 * d); v.x += dx / l * s; v.z += dz / l * s; v.y = this.world.ground(v.x, v.z);
      if (v.t > 0.2 && (!this.input.held.has('fire') || v.t > v.max || p.heat <= 0)) { this.emit('erupt', v.x, v.y, v.z, { k: lv }); for (const f of this.targets()) if (Math.hypot(f.x - v.x, f.z - v.z) < 2 + lv * 0.35 + f.w / 2 && f.y < v.y + 5 && f.y > v.y - 1.5) this.hit(f, { dmg: 19, kf: 0, ky: 13, stun: 1.6, id: 'vein', heavy: true, fire: true }); this.vein = null; }
    }
  }
  private endFire(glass: boolean) {
    if (!this.flames.length) return; const f0 = this.flames[0]; this.p.heatLock = this.p.heat < 25;
    if (glass && this.save.level >= 2) { for (const f of this.flames) f.path.forEach((q, k) => { if (k % 2 === 0) this.world.glass.push({ ...q, life: 7 + k * 0.03, boom: k % 10 === 4 }); }); this.emit('glass', f0.x, f0.y, f0.z); }
    this.emit('fireEnd', f0.x, f0.y, f0.z); this.flames = [];
  }

  // ───────────── Enemigos ─────────────
  private foe(f: Actor, d: number) {
    const p = this.p, w = this.world, dx = p.x - f.x, dz = p.z - f.z, dist = Math.hypot(dx, dz), dy = p.y - f.y, to = Math.atan2(dx, dz), fly = f.kind === 'polilla'; if (f.frozen > 0 && !f.dead) { f.frozen -= d; f.flash = Math.max(0, f.flash - d); f.vx = f.vz = 0; f.move(d, w, G); if (f.frozen <= 0) { f.frozen = 0; f.set('idle'); f.attackCd = 0.4; this.emit('thaw', f.x, f.cy, f.z); } return; } f.t += d; f.flash = Math.max(0, f.flash - d); f.burn = Math.max(0, f.burn - d);
    if (f.dead || f.state === 'finished') return;
    if (!f.active) { if (dist < 21 && Math.abs(dy) < 10) { f.active = true; for (const o of this.foes) if (!o.dead && o.dist(f) < 13) o.active = true; this.emit('alert', f.x, f.y + f.h, f.z, { kind: f.kind }); } else if (dist > 60) return; }
    else if (dist > 48 && !f.dummy) { Object.assign(f, { active: false, x: f.homeX, y: f.homeY, z: f.homeZ, hp: f.max, guard: f.guardMax, rage: false, saw: -1, lost: [] }); f.set('idle'); this.emit('reset', 0, 0, 0, { id: f.id }); return; }
    if (f.guardMax && f.guard < f.guardMax && (f.guardWait -= d) <= 0 && f.state !== 'dazed') f.guard = f.guardMax;
    const brake = (k: number) => { const q = 1 - Math.min(1, k * d); f.vx *= q; f.vz *= q; };
    if (f.state === 'hurt') {
      if (this.elite(f) && f.ground && !f.launched && f.streak >= (this.master ? 4 : 6) && p.seq.length < 5 && f.t > 0.14 && !['super', 'storm', 'giant', 'dance', 'blade'].includes(p.state)) { if (f.kind === 'silbido') vanish(this, f); else this.riposte(f); return; }
      if (!f.dummy && (f.kind === 'hueco' || f.kind === 'lancero') && f.ground && !f.launched && f.streak >= (this.master ? 4 : 5) && p.seq.length < 4 && f.t > 0.16 && p.state !== 'super' && !f.lost.some(s => s[0] === 'l')) { f.streak = 0; f.set('evade'); f.atk = 'lunge'; f.evadeCd = 2; f.vx = -Math.sin(to) * 9; f.vz = -Math.cos(to) * 9; f.attackCd = 0; this.emit('dust', f.x, f.y, f.z); return; } // rompe el combo en tierra; en el aire no puede
      f.stun -= d; if (p.state === 'zip' && p.target === f) { f.vx = f.vy = f.vz = 0; return; }
      if (f.ground) brake(5); const land = f.move(d, w, f.launched || !fly ? G * (0.5 + Math.min(0.6, this.combo.n * 0.016)) * f.weight : 0);
      if (land) { if (f.slammed) { f.slammed = false; f.vy = 6.5; f.ground = false; this.emit('quake', f.x, f.y, f.z, { k: 0.7 }); f.hp -= 6; if (f.hp <= 0) this.kill(f); return; } if (f.launched) { f.launched = false; f.set('down'); f.vx *= 0.35; f.vz *= 0.35; this.emit('dust', f.x, f.y, f.z); return; } }
      if (f.stun <= 0 && (f.ground || fly)) { f.launched = false; f.set('idle'); f.attackCd = Math.max(Math.min(f.attackCd, 0.5), this.master ? 0 : 0.12); f.streak = 0; } return;
    }
    if (f.state === 'down') { brake(6); f.move(d, w, G); if (f.t > 1.25) { f.set('idle'); if (fly) f.vy = 6; } return; }
    if (f.state === 'dazed') { f.vx = f.vz = 0; f.move(d, w, G); if (fly && f.t > 2.6) { this.kill(f); return; } if (f.t > 4) { f.hp = Math.max(f.hp, f.max * (this.elite(f) ? 0.12 : 0.2)); if (this.elite(f)) f.dazedOnce = false; f.set('idle'); } return; }
    if (f.dummy) { const hx = f.homeX - f.x, hz = f.homeZ - f.z, l = Math.hypot(hx, hz), v = l > 0.4 ? 1.6 : 0; f.vx = hx / (l || 1) * v; f.vz = hz / (l || 1) * v; f.turn(v ? Math.atan2(hx, hz) : to, 5 * d); f.move(d, w, G); return; }
    if (!f.active || p.dead) { f.vx = f.vz = 0; f.move(d, w, G, fly); return; }
    f.attackCd -= d; f.turn(to, (f.state === 'hit' ? 0 : f.state === 'wind' ? 3 : 7) * d);
    if (fly) {
      const a = this.time * 0.5 * f.side + f.id, tx = p.x + Math.cos(a) * 6.5, tz = p.z + Math.sin(a) * 6.5, ty = Math.max(p.y, w.ground(f.x, f.z)) + 3.2 + Math.sin(this.time * 2 + f.id) * 0.6, k = 1 - Math.exp(-3 * d); f.vx += (clamp(tx - f.x, -6, 6) - f.vx) * k; f.vz += (clamp(tz - f.z, -6, 6) - f.vz) * k; f.vy += (clamp((ty - f.y) * 2, -6, 6) - f.vy) * k;
      if (f.state === 'dive') { f.vx = f.dirX * 13; f.vy = f.dirY * 13; f.vz = f.dirZ * 13; if (Math.hypot(dx, dy + 0.8, dz) < 1.35) { this.hurt(9, f.dirX * 5, 3, f.dirZ * 5, f); f.t = 9; } if (f.t > 0.95 || f.y < w.ground(f.x, f.z) + 0.45) { f.set('idle'); f.attackCd = 1.2 + Math.random(); } f.move(d, w, 0, true); return; }
      if (f.state === 'wind' && f.atk === 'dive') { brake(6); if (f.t > 0.65) { const ey = dy + 0.8, l = Math.hypot(dx, ey, dz) || 1; f.dirX = dx / l; f.dirY = ey / l; f.dirZ = dz / l; f.set('dive'); this.emit('foeSwing', f.x, f.y, f.z); } f.move(d, w, 0, true); return; }
      if (f.state === 'wind' && f.atk === 'fan') { brake(6); if (f.t > 0.7) { const ey = dy + 0.7, l = Math.hypot(dx, ey, dz) || 1; for (const a of [-0.28, 0, 0.28]) { const c = Math.cos(a), s = Math.sin(a); this.shots.push({ kind: 'orb', x: f.x, y: f.y + 0.4, z: f.z, vx: (dx * c - dz * s) / l * 11, vy: ey / l * 11, vz: (dz * c + dx * s) / l * 11, t: 0, life: 3, dmg: 7, mine: false, r: 0 }); } this.emit('spit', f.x, f.y, f.z); f.set('idle'); f.attackCd = 1.8 + Math.random(); } f.move(d, w, 0, true); return; }
      if (f.state === 'wind') { brake(6); if (f.t > 0.5) { const tt = dist / 11 * (this.master ? 0.9 : 0.5), lx = dx + p.vx * tt, lz = dz + p.vz * tt, ey = dy + 0.7, l = Math.hypot(lx, ey, lz); this.shots.push({ kind: 'orb', x: f.x, y: f.y + 0.4, z: f.z, vx: lx / l * 12, vy: ey / l * 12, vz: lz / l * 12, t: 0, life: 3, dmg: 9, mine: false, r: 0 }); this.emit('spit', f.x, f.y, f.z); f.set('idle'); f.attackCd = (this.master ? 0.8 : 1.2) + Math.random() * 0.8; } } else if (f.attackCd <= 0 && dist < 15) { const r = Math.random(); f.atk = r < 0.3 && dist < 11 ? 'dive' : r < 0.6 ? 'fan' : 'swipe'; f.set('wind'); if (f.atk === 'dive') this.emit('foeWarn', f.x, f.y + 0.5, f.z, { hard: false }); } f.move(d, w, 0, true); return;
    }
    if (f.kind === 'espadachin') { this.duelist(f, d); return; } if (f.kind === 'silbido') { piper(this, f, d); return; } if (f.kind === 'brasero') { this.mage(f, d); return; }
    const big = f.kind === 'coloso', lance = f.kind === 'lancero', reach = big ? 3.3 : lance ? 3.7 : 2.1, hard = this.master, leg = f.lost.some(s => s[0] === 'l'), arms = f.lost.filter(s => s[0] === 'a').length; f.evadeCd -= d;
    if (f.state === 'evade') { brake(3); f.move(d, w, G); if (f.t > 0.34) { f.set('idle'); f.attackCd = Math.min(f.attackCd, 0.2); } return; }
    const strikeP = (r: number, dmg: number, all = false, pierce = false) => { if (dist < r && Math.abs(dy) < (big ? 2.6 : 1.6) && (all || Math.abs(wrap(to - f.yaw)) < 1) && !w.shielded(f.x, f.z, p.x, p.z)) { const l = dist || 1; return this.hurt(dmg * (1 - arms * 0.25), dx / l * (big ? 9 : 5), big ? 6 : 2.5, dz / l * (big ? 9 : 5), f, pierce); } return ''; };
    if (f.state === 'wind') {
      brake(8); if (f.feint && f.t > f.windT * 0.7) { f.feint = false; f.chain = 0; f.set('evade'); f.vx = f.fz * f.side * 7; f.vz = -f.fx * f.side * 7; f.attackCd = 0; f.side *= -1; f.move(d, w, G); return; } // amaga y entra por el otro lado
      if (f.t > f.windT) {
        f.set('hit'); f.landed = false; const k = f.atk, v = k === 'lunge' ? (big ? 10 : 12) : k === 'charge' ? 10.5 : k === 'thrust' ? 5 : k === 'grab' ? 8 : k === 'spin' ? 4 : k === 'throw' ? 0 : big ? 3 : 6.5; f.vx = f.fx * v; f.vz = f.fz * v;
        if (k === 'leap') { const up = big ? 11 : 9.5, h = clamp((dist - 0.8) / (2 * up / G), 0, 15); f.vy = up; f.ground = false; f.vx = f.fx * h; f.vz = f.fz * h; this.emit('dust', f.x, f.y, f.z); this.emit('foeSwing', f.x, f.y + 1, f.z); }
        else if (k === 'throw') { const y = f.y + f.h * 0.8, ey = p.y + (big ? 0.2 : 1.1) - y, sp = big ? 14 : 16, tt = dist / sp * (hard ? 0.8 : 0.4), lx = dx + p.vx * tt, lz = dz + p.vz * tt, l = Math.hypot(lx, ey, lz) || 1; for (const a of big && Math.random() < 0.6 ? [-0.24, 0, 0.24] : [0]) { const c = Math.cos(a), s = Math.sin(a); this.shots.push({ kind: big ? 'slag' : 'orb', x: f.x + f.fx * 0.6, y, z: f.z + f.fz * 0.6, vx: (lx * c - lz * s) / l * sp, vy: ey / l * sp, vz: (lz * c + lx * s) / l * sp, t: 0, life: 2.5, dmg: big ? 12 : 8, mine: false, r: 0 }); } this.emit('spit', f.x, y, f.z); }
        else if (big && k === 'swipe') { this.emit('quake', f.x + f.fx * 1.8, f.y, f.z + f.fz * 1.8, { k: 0.7 }); this.shots.push({ kind: 'ring', x: f.x + f.fx * 1.8, y: f.y, z: f.z + f.fz * 1.8, vx: 0, vy: 0, vz: 0, t: 0, life: 0.6, dmg: 9, mine: false, r: 1 }); }
        else this.emit('foeSwing', f.x, f.y + 1, f.z);
      }
    } else if (f.state === 'hit') {
      const k = f.atk, base = big ? 18 : 10; let end = big ? 0.95 : 0.55;
      if (k === 'leap') {
        end = 9; if (f.t > 0.12 && f.ground && !f.landed) { f.landed = true; f.t = 0.2; f.vx = f.vz = 0; this.emit('quake', f.x, f.y, f.z, { k: big ? 1.1 : 0.45 }); strikeP(big ? 3.4 : 1.9, big ? 20 : 11, true); if (big && f.state === 'hit') this.shots.push({ kind: 'ring', x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, t: 0, life: 0.8, dmg: 9, mine: false, r: 1 }); } if (f.landed) end = big ? 1.1 : 0.7;
      } else if (k === 'spin') { brake(4); end = 0.75; if (f.t > 0.08 && f.t < 0.42) strikeP(reach + 0.5, big ? 16 : 9, true); }
      else if (k === 'throw') end = 0.5;
      else if (k === 'thrust') { end = 0.34; if (f.t > 0.14) brake(9); if (f.t < 0.16 && Math.abs(wrap(to - f.yaw)) < 0.42) strikeP(reach + 0.9, 9); }
      else if (k === 'charge') { // carrera del Coloso: corrige poco, así que se esquiva de lado
        end = 1.3; if (f.t < 0.85) { f.turn(to, 0.9 * d); f.vx = f.fx * 10.5; f.vz = f.fz * 10.5; if (Math.random() < d * 25) this.emit('dust', f.x, f.y, f.z); if (dist < 2.1) { strikeP(2.4, 22, true); f.t = 0.85; } } else brake(5);
      }
      else if (k === 'grab') { if (f.t > 0.3) brake(6); end = 0.9; if (f.t < 0.3 && strikeP(reach, big ? 24 : 14, false, true) === 'hit') { p.vy = 7; f.t = 0.31; } }
      else { const lunge = k === 'lunge', act = lunge ? 0.42 : 0.18; if (!lunge || f.t > act) brake(5); if (f.t < act) strikeP(reach + (lunge ? 0 : 0.4), base); }
      if (f.state === 'hit' && f.t > end) { if (f.chain > 0 && dist < reach + 1.5) { f.chain--; const last = f.chain === 0, q = Math.random(); f.atk = lance ? (last && q < 0.6 ? 'spin' : 'thrust') : last && q < 0.35 ? 'spin' : last && q < 0.6 && arms < 2 ? 'grab' : last && q < 0.75 ? 'lunge' : 'swipe'; f.windT = f.atk === 'grab' ? 0.55 : lance ? 0.24 : 0.34; if (f.atk === 'grab') this.emit('foeWarn', f.x, f.y + f.h * 0.7, f.z, { hard: true }); f.set('wind'); } else { f.chain = 0; f.set('idle'); f.attackCd = (hard ? 0.1 : 0.3) + (big ? (hard ? 0.8 : 1) : 0) + Math.random() * (hard ? 0.4 : 0.6); } }
    } else {
      // Lee al jugador: esquiva golpes fuertes y castiga los fallos.
      const agile = !big && !leg && f.ground && f.evadeCd <= 0, threat = p.state === 'move' && !!p.mv!.heavy && p.t < 0.12 && dist < 4.5 && f.saw !== p.moveN; let dodge = false;
      if (threat) { f.saw = p.moveN; dodge = agile && Math.random() < (hard ? 0.5 : 0.25); } else if (agile && this.flames.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 2.6)) dodge = Math.random() < d * (hard ? 4 : 2);
      if (dodge) { f.set('evade'); f.evadeCd = hard ? 1.8 : 3; f.vx = f.fz * f.side * 8 - f.fx * 4; f.vz = -f.fx * f.side * 8 - f.fz * 4; this.emit('dust', f.x, f.y, f.z); f.move(d, w, G); return; }
      const open = (p.state === 'land' && p.landV > 20) || (p.state === 'move' && !!p.mv!.heavy && !p.connected && p.t > p.mv!.on[1]) || this.flames.length > 0; if (open) f.attackCd -= d * 2; if (p.state === 'move' && this.lock !== f) f.attackCd -= d * 1.5; // castiga que mires a otro
      const pack = this.foes.filter(o => o.active && !o.dead && !o.dummy && o.kind !== 'polilla' && o.dist(p) < 14), n = pack.indexOf(f), lead = pack[0] ?? f, busy = pack.filter(o => o !== f && (o.state === 'wind' || o.state === 'hit')).length, go = f.attackCd <= 0 && busy < (hard ? 4 : 3);
      const slot = Math.atan2(lead.x - p.x, lead.z - p.z) + Math.max(0, n) * 6.283 / Math.max(3, pack.length), r = reach + (big ? 2 : 1.5), gx = go || dist > 8 ? dx : p.x + Math.sin(slot) * r - f.x, gz = go || dist > 8 ? dz : p.z + Math.cos(slot) * r - f.z, l0 = Math.hypot(gx, gz) || 1; // rodean en vez de hacer fila
      const v = (big ? 3 : dist > 7 ? 5.3 : 4.1) * (hard ? 1.1 : 1) * (leg ? 0.35 : 1), k = 1 - Math.exp(-6 * d), s0 = go ? (dist > reach * 0.75 ? 1 : 0) : Math.min(1, l0 / 1.2); let mx = gx / l0 * s0, mz = gz / l0 * s0;
      if (!go && dist < 1.6) { mx -= dx / (dist || 1); mz -= dz / (dist || 1); }
      for (const o of this.foes) if (o !== f && !o.dead) { const l = f.dist(o); if (l < 1.7 && l > 0.01) { mx += (f.x - o.x) / l * 0.7; mz += (f.z - o.z) / l * 0.7; } }
      f.vx += (mx * v - f.vx) * k; f.vz += (mz * v - f.vz) * k; if (Math.random() < d * 0.25) f.side *= -1;
      const start = (k: Actor['atk'], wt: number, chain = 0) => { f.atk = k; f.windT = wt; f.chain = chain; f.feint = !big && k === 'swipe' && !leg && Math.random() < (hard ? 0.3 : 0.16); f.set('wind'); if (k === 'grab' || k === 'leap') this.emit('foeWarn', f.x, f.y + f.h * 0.7, f.z, { hard: k === 'grab' }); }, r1 = Math.random();
      if (lance && go && dist < reach + 0.4 && Math.abs(dy) < 2) { if (r1 < 0.62) start('thrust', 0.5, hard ? 3 : 2); else if (r1 < 0.88) start('spin', 0.62, r1 < 0.75 ? 1 : 0); else start('leap', 0.5); }
      else if (go && dist < reach && Math.abs(dy) < 2) { if (arms < 2 && r1 < (p.state === 'guard' ? 0.45 : 0.14)) start('grab', big ? 1 : 0.8); else if (r1 > 0.8) start('spin', big ? 0.9 : 0.6); else start('swipe', big ? 0.85 : 0.5, Math.random() < (hard ? 0.7 : 0.4) ? (big ? 1 : 2) : 0); }
      else if (go && !leg && f.ground && dist > 2.8 && dist < (big ? 10 : 8) && Math.abs(dy) < 2.5 && Math.random() < d * (dist > 4 ? 5 : 2.5)) { if (big && dist > 5 && r1 < 0.5) { start('charge', 0.95); this.emit('foeWarn', f.x, f.y + 2, f.z, { hard: true }); } else if (dist > 4 && r1 < 0.45) start('leap', big ? 0.9 : 0.6); else start('lunge', big ? 1 : 0.65); }
      else if (go && arms < 2 && dist > 6.5 && dist < 16 && Math.random() < d * 0.9 && !w.shielded(f.x, f.z, p.x, p.z)) start('throw', big ? 0.95 : 0.6);
      else if (!big && !leg && f.ground && dy > 1.4 && dist < 4 && Math.random() < d * 1.5) { f.vy = 10; f.ground = false; }
    }
    if (w.walls.length && f.active) { const o = w.wallAt(f.x, f.y + 0.5, f.z, f.w / 2 + 0.35); if (o && w.shielded(f.x, f.z, p.x, p.z)) o.hp -= d * (big ? 55 : 16); } // bloqueados, golpean el muro hasta romperlo
    f.move(d, w, G);
  }
  /** Brasero de Ceniza: guarda distancia, marca el suelo, protege a los suyos y desaparece si te acercas. */
  private mage(f: Actor, d: number) {
    const p = this.p, w = this.world, dx = p.x - f.x, dz = p.z - f.z, dist = Math.hypot(dx, dz) || 1, hard = this.master, q = 1 - Math.exp(-6 * d); f.evadeCd -= d;
    if (f.state === 'wind') {
      f.vx *= 1 - q; f.vz *= 1 - q;
      if (f.t > f.windT) {
        f.set('hit'); if (f.atk === 'mortar') { const n = hard ? 5 : 3; for (let k = 0; k < n; k++) { const x = p.x + p.vx * (0.35 + k * 0.3) + (k ? (Math.random() - 0.5) * 3 : 0), z = p.z + p.vz * (0.35 + k * 0.3) + (k ? (Math.random() - 0.5) * 3 : 0); this.mines.push({ x, z, y: w.ground(x, z), r: 2.1, t: 0, at: 0.95 + k * 0.28, tick: 0 }); } this.emit('cast', f.x, f.y + 1.6, f.z); }
        else if (f.atk === 'ward') { for (const o of this.foes) if (o !== f && o.active && !o.dead && !o.dummy && !this.elite(o) && o.dist(f) < 13) { o.guardMax = Math.max(o.guardMax, 24); o.guard = o.guardMax; this.emit('ward', o.x, o.cy, o.z); } this.emit('cast', f.x, f.y + 1.6, f.z); }
        else { const ey = p.y + 1 - f.y - 1.4, l = Math.hypot(dx, ey, dz) || 1; for (const a of hard ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.32, 0, 0.32]) { const c = Math.cos(a), s = Math.sin(a); this.shots.push({ kind: 'orb', x: f.x, y: f.y + 1.4, z: f.z, vx: (dx * c - dz * s) / l * 11, vy: ey / l * 11, vz: (dz * c + dx * s) / l * 11, t: 0, life: 3, dmg: 8, mine: false, r: 0 }); } this.emit('spit', f.x, f.y + 1.4, f.z); }
      }
    } else if (f.state === 'hit') { f.vx *= 1 - q; f.vz *= 1 - q; if (f.t > 0.55) { f.set('idle'); f.attackCd = (hard ? 0.8 : 1.4) + Math.random(); } }
    else {
      if (dist < 3.6 && f.evadeCd <= 0 && f.ground) { // se deshace en ceniza y reaparece lejos
        const o = { x0: f.x, y0: f.y + 1, z0: f.z }; f.evadeCd = hard ? 2.6 : 4;
        for (let k = 0; k < 8; k++) { const a = Math.atan2(-dx, -dz) + (Math.random() - 0.5) * 2.4, x = p.x + Math.sin(a) * 9, z = p.z + Math.cos(a) * 9; if (Math.abs(w.ground(x, z) - p.y) < 2.5 && !w.solid(x, w.ground(x, z) + 1, z)) { f.x = x; f.z = z; f.y = w.ground(x, z); w.push(f); this.emit('ash', f.x, f.y + 1, f.z, o); break; } }
        f.attackCd = Math.min(f.attackCd, 0.5); return;
      }
      const s = dist > 11 ? 1 : dist < 7.5 ? -1 : 0, mx = dx / dist * s + dz / dist * f.side * 0.6, mz = dz / dist * s - dx / dist * f.side * 0.6; f.vx += (mx * 3.6 - f.vx) * q; f.vz += (mz * 3.6 - f.vz) * q; if (Math.random() < d * 0.3) f.side *= -1;
      if (f.attackCd <= 0 && dist < 17) { const r = Math.random(), pals = this.foes.some(o => o !== f && o.active && !o.dead && !o.dummy && o.guard <= 0 && o.dist(f) < 13); f.atk = pals && r < 0.25 ? 'ward' : r < 0.65 ? 'mortar' : 'fan'; f.windT = f.atk === 'fan' ? 0.6 : 0.8; f.set('wind'); this.emit('foeWarn', f.x, f.y + 1.9, f.z, { hard: false }); }
    }
    f.move(d, w, G);
  }
  /** Ireno Vass, el Filo Callado: duelista con cadenas de ritmo cambiante, desenvaine, ondas, contraataque y caída. */
  private duelist(f: Actor, d: number) {
    const p = this.p, w = this.world, dx = p.x - f.x, dz = p.z - f.z, dist = Math.hypot(dx, dz) || 1, dy = p.y - f.y, to = Math.atan2(dx, dz), hard = this.master, sp = f.rage ? 0.8 : 1, brake = (k: number) => { const q = 1 - Math.min(1, k * d); f.vx *= q; f.vz *= q; };
    if (!this.met && (!f.saw || f.saw < 0) && f.hp >= f.max) { // la primera vez, entra con presentación
      if (dist > 26 || !p.ground || !['idle', 'land'].includes(p.state)) { f.vx = f.vz = 0; f.turn(to, 4 * d); f.move(d, w, G); return; }
      this.met = true; this.show = { f, t: 0 }; this.fixed = null; this.input.yaw = Math.atan2(f.x - p.x, f.z - p.z); this.input.clear();
    }
    if (!f.saw || f.saw < 0) { f.saw = 1; this.emit('duel', f.x, f.y + 1, f.z); this.emit('echo', 0, 0, 0, { who: 'Ireno Vass', text: 'Guarda tu fuego, fundidor. Aquí se cruza en silencio.' }); f.attackCd = 1.4; }
    if (!f.rage && f.hp < f.max * 0.5) { f.rage = true; f.guard = f.guardMax; f.set('evade'); f.vx = -Math.sin(to) * 11; f.vz = -Math.cos(to) * 11; f.attackCd = 0.5; this.emit('duelRage', f.x, f.y + 1.2, f.z); this.emit('echo', 0, 0, 0, { who: 'Ireno Vass', text: 'Bien. Entonces, con las dos manos.' }); f.move(d, w, G); return; }
    const strike = (r: number, dmg: number, cone: number) => { if (dist < r && Math.abs(dy) < 2 && Math.abs(wrap(to - f.yaw)) < cone && !w.shielded(f.x, f.z, p.x, p.z)) return this.hurt(dmg, dx / dist * 6, 3, dz / dist * 6, f); return ''; };
    const wind = (k: Actor['atk'], t: number, chain = 0) => { f.atk = k; f.windT = t * sp * (hard ? 0.85 : 1); f.chain = chain; f.set('wind'); if (k === 'iai' || k === 'drop') this.emit('foeWarn', f.x, f.y + 1.4, f.z, { hard: true }); };
    if (f.state === 'stance') { brake(8); f.turn(to, 8 * d); if (f.t > 1.15) { f.set('idle'); f.attackCd = 0.15; } }
    else if (f.state === 'wind') {
      brake(9); if (f.atk === 'iai' && f.t < f.windT * 0.75) f.turn(to, 9 * d);
      if (f.t > f.windT) {
        f.set('hit'); f.landed = false; const k = f.atk;
        if (k === 'swipe') { const v = Math.min(9, Math.max(3, dist * 2.6)); f.vx = f.fx * v; f.vz = f.fz * v; this.emit('foeSlash', f.x, f.y + 1.2, f.z, { yaw: f.yaw, n: f.chain }); }
        else if (k === 'iai') { f.dirX = f.fx; f.dirZ = f.fz; f.dirY = Math.min(12, dist + 3) / 32; this.emit('foeIai', f.x, f.y + 1.1, f.z, { yaw: f.yaw }); }
        else if (k === 'wave') { const y = f.y + 1.1, ey = p.y + 1 - y, l = Math.hypot(dx, ey, dz) || 1; for (const a of f.rage ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.22, 0, 0.22]) { const c = Math.cos(a), s = Math.sin(a); this.shots.push({ kind: 'orb', x: f.x + f.fx, y, z: f.z + f.fz, vx: (dx * c - dz * s) / l * 17, vy: ey / l * 17, vz: (dz * c + dx * s) / l * 17, t: 0, life: 1.6, dmg: 9, mine: false, r: 0 }); } this.emit('foeSlash', f.x, f.y + 1.2, f.z, { yaw: f.yaw, n: 9 }); }
        else { const o = { x0: f.x, y0: f.y + 1, z0: f.z }; if (!w.solid(p.x, p.y + 6, p.z)) { f.x = p.x; f.z = p.z; f.y = Math.max(p.y, w.ground(p.x, p.z)) + 6.5; } f.ground = false; f.vx = f.vz = 0; f.vy = 2; this.emit('blink', f.x, f.y + 1, f.z, { ...o, yaw: f.yaw }); }
      }
    } else if (f.state === 'hit') {
      const k = f.atk; let end = 0.3;
      if (k === 'swipe') { if (f.t > 0.13) brake(9); if (f.t < 0.15) strike(2.9, f.chain ? 9 : 13, 1.1); end = f.chain ? 0.2 : 0.55; }
      else if (k === 'iai') { end = 0.75; if (f.t < f.dirY) { f.vx = f.dirX * 32; f.vz = f.dirZ * 32; strike(1.7, 22, 9); } else brake(14); }
      else if (k === 'wave') end = 0.5;
      else { end = 9; if (!f.landed) { f.vy = f.t < 0.28 ? 0 : -30; if (f.ground) { f.landed = true; f.t = 0.3; this.emit('quake', f.x, f.y, f.z, { k: 0.9 }); if (dist < 2.3) strike(2.3, 19, 9); this.shots.push({ kind: 'ring', x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, t: 0, life: 0.8, dmg: 9, mine: false, r: 1 }); } } else end = 1; }
      if (f.state === 'hit' && f.t > end) {
        if (f.chain > 0) { const c = f.chain - 1; if (f.atk === 'iai') wind('iai', 0.42, c); else if (c === 0 && f.rage && Math.random() < 0.5) wind('iai', 0.5); else wind('swipe', c % 2 ? 0.2 : 0.42, c); } // alterna rápido y retrasado
        else { f.attackCd = (hard ? 0.35 : 0.8) * sp + Math.random() * 0.5; if (dist < 4 && Math.random() < 0.5) { f.set('evade'); f.vx = -f.fx * 13; f.vz = -f.fz * 13; this.emit('dust', f.x, f.y, f.z); } else f.set('idle'); } // a veces abre distancia para el desenvaine o las ondas
      }
    } else {
      const threat = p.state === 'move' && p.t < 0.1 && dist < 4 && f.saw !== p.moveN + 2; if (threat) { f.saw = p.moveN + 2; if (f.ground && f.evadeCd <= 0 && Math.random() < (hard ? 0.45 : 0.25)) { f.evadeCd = 2.2; f.set('evade'); f.vx = f.fz * f.side * 9 - f.fx * 3; f.vz = -f.fx * f.side * 9 - f.fz * 3; f.side *= -1; f.attackCd = Math.min(f.attackCd, 0.1); f.move(d, w, G); return; } }
      const go = f.attackCd <= 0, want = go ? 2.2 : 4.6, s = dist > want + 0.6 ? 1 : dist < want - 0.8 ? -0.7 : 0, v = go || dist > 8 ? 6.2 : 2.6, q = 1 - Math.exp(-7 * d); f.vx += ((dx / dist * s + dz / dist * f.side * (go ? 0 : 0.7)) * v - f.vx) * q; f.vz += ((dz / dist * s - dx / dist * f.side * (go ? 0 : 0.7)) * v - f.vz) * q; if (Math.random() < d * 0.4) f.side *= -1;
      if (go) { const r = Math.random(); if (dy > 2) wind(r < 0.5 ? 'wave' : 'drop', 0.55); else if (dist < 3) { if (r < 0.5) wind('swipe', 0.42, (f.rage ? 4 : 2) + (r < 0.3 ? 1 : 0)); else if (r < 0.72) { f.set('stance'); this.emit('stance', f.x, f.y + 1.2, f.z); } else wind('iai', 0.8); } else if (dist > 5 && dist < 13 && Math.random() < d * 8) wind(r < 0.4 ? 'iai' : r < 0.72 ? 'wave' : 'drop', r < 0.4 ? 0.8 : 0.6, r < 0.4 && f.rage ? 2 : 0); }
    }
    f.move(d, w, f.state === 'hit' && f.atk === 'drop' && !f.landed ? 0 : G);
  }
  private shoot(d: number) {
    const p = this.p, w = this.world, a = this.input.aim;
    for (const s of this.world.topple(d)) { const L = 6 * s.o.s, x = s.o.x + Math.sin(s.a) * L, z = s.o.z + Math.cos(s.a) * L; this.emit('treeLand', x, this.world.ground(x, z), z, { a: s.a, s: s.o.s }); }
    for (const m of this.mines) { m.t += d; if (m.done) continue; if ((m.tick -= d) <= 0) { m.tick = 0.24; this.emit('mine', m.x, m.y, m.z, { r: m.r, k: m.t / m.at, v: m.v }); } if (m.t >= m.at) { m.done = true; this.emit('mineBoom', m.x, m.y, m.z, { r: m.r, v: m.v }); if (p.dist(m) < m.r && p.y < m.y + 2.6) { if (m.v) this.hurt(14, 0, 6, 0, new Actor('polilla', m.x, m.y, 1, 1, 1)); else this.hurt(13, (p.x - m.x) * 2.5, 7, (p.z - m.z) * 2.5, null); } } }
    this.mines = this.mines.filter(m => m.t < m.at + (m.v ? 0.7 : 0));
    for (const s of this.shots) {
      s.t += d;
      if (s.kind === 'trail') { const l = Math.hypot(a.x - s.x, a.z - s.z) || 1, k = 1 - Math.exp(-5 * d); s.vx += ((a.x - s.x) / l * 13 - s.vx) * k; s.vz += ((a.z - s.z) / l * 13 - s.vz) * k; s.x += s.vx * d; s.z += s.vz * d; s.y = w.ground(s.x, s.z); for (const f of this.targets()) if (!s.hit!.has(f.id) && f.dist(s) < f.w / 2 + 1 && f.y < s.y + 1.8 && f.y + f.h > s.y) { s.hit!.add(f.id); this.hit(f, { dmg: s.dmg, kf: 2, ky: 7, stun: 1, id: 'trail', fire: true }); } continue; }
      if (s.kind === 'echo') { fly(this, s, d); continue; }
      if (s.kind === 'ring') { s.r += 11 * d; if (s.r < 0) continue; const l = p.dist(s); if (Math.abs(l - s.r) < 0.7 && p.y < s.y + 0.8 && p.y > s.y - 2 && !w.shielded(s.x, s.z, p.x, p.z)) { if (this.hurt(s.dmg, (p.x - s.x) / (l || 1) * 5, 5, (p.z - s.z) / (l || 1) * 5, this.boss)) s.t = 99; } continue; }
      s.x += s.vx * d; s.y += s.vy * d; s.z += s.vz * d;
      if (s.mine) { for (const f of this.targets()) if (Math.hypot(f.x - s.x, f.cy - s.y, f.z - s.z) < 1.3) { this.hit(f, s.art ? { dmg: s.dmg, kf: 1.5, ky: 0, stun: 0.8, id: 'artHorno' } : { dmg: s.dmg, kf: 6, ky: 4, stun: 1, id: 'reflect', heavy: true }); s.t = 99; break; } }
      else if (Math.hypot(s.x - p.x, s.z - p.z) < (s.kind === 'slag' ? 1.1 : 0.7) && s.y > p.y - 0.3 && s.y < p.y + p.h + 0.3) { const l = Math.hypot(s.vx, s.vz) || 1, r = this.hurt(s.dmg, s.vx / l * 5, 4, s.vz / l * 5, s.kind === 'orb' ? new Actor('polilla', s.x, s.y, 1, 1, 1) : this.boss); if (s.kind === 'orb' && (r === 'parry' || (r === 'block' && hasGift(this, 'eco')))) { s.mine = true; s.vx *= -2; s.vy *= -2; s.vz *= -2; s.dmg = r === 'parry' ? 28 : 14; s.t = 0; if (r === 'block') this.emit('wardEco', s.x, s.y, s.z, { yaw: Math.atan2(s.vx, s.vz) }); continue; } if (r) s.t = 99; }
      const wl = s.mine ? undefined : w.wallAt(s.x, s.y, s.z); if (wl) wl.hp -= s.dmg; if (s.t < 50 && (wl || w.solid(s.x, s.y, s.z))) { this.emit(s.kind === 'slag' ? 'splash' : 'puff', s.x, s.y + 0.3, s.z); if (s.kind === 'slag' && p.dist(s) < 1.9 && p.y < s.y + 1.4) this.hurt(s.dmg, (p.x - s.x) * 3, 5, (p.z - s.z) * 3, this.boss); s.t = 99; }
    }
    this.shots = this.shots.filter(s => s.t < s.life);
  }
  private explore() {
    const p = this.p, s = this.save; if (this.foes.some(f => f.dummy && !f.dead && f.dist(p) < 7)) this.lesson('near'); if (this.training) return;
    LANTERNS.forEach(([x, z], n) => { if (Math.hypot(p.x - x, p.z - z) < 4.6 && p.ground && s.cp !== n) { s.cp = n; p.hp = 100; this.store(); this.emit('lantern', x, p.y, z); } });
    this.world.frags.forEach((f, n) => { if (!s.frags.includes(n) && Math.hypot(p.x - f.x, p.y + 1 - f.y, p.z - f.z) < 1.9) { s.frags.push(n); this.gain(25); this.store(); this.emit('fragment', f.x, f.y, f.z, { n }); } });
    ECHOES.forEach((e, n) => { if (!s.echoes.includes(n) && p.z < e.z && p.z > e.z - 25) { s.echoes.push(n); this.emit('echo', 0, 0, 0, { who: e.who, text: e.text }); } });
    if (this.boss.state === 'dormant' && p.dist(ARENA) < ARENA.r - 7) { const b = this.boss; b.set('intro'); this.world.seal = true; this.foes = this.foes.filter(f => f.dist(ARENA) > 80); this.emit('boss'); this.emit('roar', b.x, b.y + 4, b.z); this.emit('quake', b.x, b.y, b.z, { k: 1.3 }); }
  }
  store() { if (!this.training) this.emit('save'); }
}
