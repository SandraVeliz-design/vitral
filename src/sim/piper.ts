// El Silbido del Diablo: minijefa que toca una flauta de hueso. Cada silbido es una espada gigante que parte la tierra.
import { Actor, wrap } from './actor';
import type { Game, Shot } from './game';

/** Grieta que deja el silbido: nace en x,z y crece len metros en la dirección dx,dz. */
export interface Rift { x: number; z: number; dx: number; dz: number; len: number; t: number; life: number; mine: boolean }
const G = 27, REACH = 27;
type Atk = Actor['atk'];
/** Combos cuerpo a cuerpo: garras, barrido de flauta, mazazo y mordisco. */
const COMBOS: Atk[][] = [['claw', 'claw', 'sweep'], ['claw', 'claw', 'claw', 'slam'], ['sweep', 'claw', 'slam'], ['claw', 'sweep', 'bite']], FURY: Atk[][] = [['claw', 'claw', 'sweep', 'claw', 'slam'], ['sweep', 'claw', 'claw', 'sweep', 'bite'], ['claw', 'slam', 'claw', 'claw', 'slam']];
const MELEE: Partial<Record<Atk, { wind: number; end: number; dmg: number; reach: number; cone: number; step: number }>> = {
  claw: { wind: 0.24, end: 0.2, dmg: 8, reach: 2.9, cone: 1.1, step: 7 }, sweep: { wind: 0.36, end: 0.34, dmg: 11, reach: 3.4, cone: 9, step: 4 }, slam: { wind: 0.5, end: 0.55, dmg: 16, reach: 3.3, cone: 0.7, step: 6 }, bite: { wind: 0.5, end: 0.62, dmg: 18, reach: 1.9, cone: 0.8, step: 15 },
};
/** Lo que está encadenando y lo último que hizo, para no repetirse. */
const mind = new WeakMap<Actor, { seq: Atk[]; last: string; wait: number }>();

const cut = (g: Game, f: Actor, x: number, z: number, dx: number, dz: number, sp: number, mine: boolean, dmg = 24) => blade(g, f, x, z, dx, dz, sp, mine, mine ? 78 : dmg);
/** Espada de silbido. Sin dueño (f = null) es la que lanza Dren con el Brazo de Eco. */
export function blade(g: Game, f: Actor | null, x: number, z: number, dx: number, dz: number, sp: number, mine: boolean, dmg: number): Shot {
  const rift: Rift = { x, z, dx, dz, len: 0, t: 0, life: 7, mine }; g.rifts.push(rift); if (g.rifts.length > 10) g.rifts.shift();
  const s: Shot = { kind: 'echo', x, y: g.world.ground(x, z), z, vx: dx * sp, vy: 0, vz: dz * sp, t: 0, life: REACH / sp, dmg, mine, r: 0, hit: new Set(), rift, by: f ?? undefined }; g.shots.push(s); return s;
}
/** Se deshace en humo y reaparece lejos del héroe. */
export function vanish(g: Game, f: Actor, far = 9) {
  const p = g.p, w = g.world, o = { x0: f.x, y0: f.y + 1, z0: f.z }, a0 = far < 5 ? p.yaw + Math.PI : Math.atan2(f.x - p.x, f.z - p.z);
  for (let i = 0; i < 9; i++) { const a = a0 + (i % 2 ? 1 : -1) * i * 0.35, r = far - i * 0.03 * far, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = w.ground(x, z); if (Math.abs(y - p.y) > 2.5 || w.solid(x, y + 1, z)) continue; f.x = x; f.z = z; f.y = y; break; }
  f.vx = f.vy = f.vz = 0; f.ground = true; f.launched = false; f.streak = 0; f.stun = 0; f.yaw = Math.atan2(p.x - f.x, p.z - f.z); f.evadeCd = g.master ? 3.5 : 6; f.set('idle'); f.attackCd = 0.25; g.emit('vanish', f.x, f.y + 1, f.z, o);
}
export function piper(g: Game, f: Actor, d: number) {
  const p = g.p, w = g.world, dx = p.x - f.x, dz = p.z - f.z, dist = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz), hard = g.master, brake = (k: number) => { const q = 1 - Math.min(1, k * d); f.vx *= q; f.vz *= q; };
  if (!g.heard && (!f.saw || f.saw < 0) && f.hp >= f.max) { // la primera vez, entra con presentación
    if (dist > 24 || !p.ground || !['idle', 'land'].includes(p.state)) { f.vx = f.vz = 0; f.turn(to, 4 * d); f.move(d, w, G); return; }
    g.heard = true; g.show = { f, t: 0 }; g.fixed = null; g.input.yaw = Math.atan2(f.x - p.x, f.z - p.z); g.input.clear();
  }
  if (!f.saw || f.saw < 0) { f.saw = 1; g.emit('duel', f.x, f.y + 1, f.z, { kind: f.kind }); g.emit('echo', 0, 0, 0, { who: 'El Silbido del Diablo', text: 'Shhh… si me escuchas cerca, es que ya estoy lejos.' }); f.attackCd = 1.3; }
  if (!f.rage && f.hp < f.max * 0.5) { f.rage = true; f.guard = f.guardMax; g.emit('duelRage', f.x, f.y + 1.2, f.z, { kind: f.kind }); vanish(g, f); f.attackCd = 0.4; f.move(d, w, G); return; }
  const wind = (k: Actor['atk'], t: number, chain = 0) => { f.dirY = 0; f.atk = k; f.windT = t * (hard ? 0.82 : 1); f.chain = chain; f.set('wind'); g.emit('pipe', f.x, f.y + 1.6, f.z, { k, d: f.windT }); };
  let M = mind.get(f); if (!M) mind.set(f, M = { seq: [], last: '', wait: 0 }); const m = M, melee = MELEE[f.atk];
  /** Siguiente golpe del combo; el primero avisa más. */
  const next = (first = false) => { const k = m.seq.shift()!; wind(k, first ? 0.62 : MELEE[k]!.wind * (f.rage ? 0.85 : 1), m.seq.length); m.wait = first ? 1.1 : 0; };
  const strike = () => { const q = MELEE[f.atk]!; if (dist < q.reach && Math.abs(p.y - f.y) < 1.9 && Math.abs(wrap(to - f.yaw)) < q.cone && !w.shielded(f.x, f.z, p.x, p.z)) g.hurt(q.dmg, dx / dist * 5, f.atk === 'slam' || f.atk === 'bite' ? 5 : 2, dz / dist * 5, f); };
  if (f.state === 'stance') { brake(8); if (f.t > 0.4) { f.set('idle'); f.attackCd = 0.3; } }
  else if (f.state === 'wind') {
    if (melee && m.wait > 0 && dist > 2.5) { m.wait -= d; f.t = Math.min(f.t, 0.16); f.turn(to, 9 * d); const q = 1 - Math.exp(-9 * d); f.vx += (dx / dist * 9 - f.vx) * q; f.vz += (dz / dist * 9 - f.vz) * q; f.move(d, w, G); return; } // se desliza hasta tenerlo a mano
    brake(9); const tt = melee ? 0 : dist / 22 * (hard ? 0.7 : 0.25); if (f.t < f.windT * 0.72) f.turn(Math.atan2(dx + p.vx * tt, dz + p.vz * tt), 7 * d); // al final fija la dirección: ahí se esquiva
    if (f.t > f.windT) {
      f.set('hit');
      if (melee) { const v = Math.min(melee.step, Math.max(1, (dist - 1.2) * 5)); f.vx = f.fx * v; f.vz = f.fz * v; f.landed = false; g.emit('claw', f.x, f.y + 1.3, f.z, { yaw: f.yaw, k: f.atk, n: f.chain }); }
      else if (f.atk === 'trio') { for (const a of f.rage ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.34, 0, 0.34]) { const s = Math.sin(f.yaw + a), c = Math.cos(f.yaw + a); cut(g, f, f.x + s * 1.3, f.z + c * 1.3, s, c, hard ? 21 : 15, false, 16); } g.emit('whistle', f.x, f.y + 1.7, f.z, { yaw: f.yaw }); }
      else if (f.atk === 'rain') { const n = f.rage ? 8 : 5; for (let k = 0; k < n; k++) { const l = 0.5 + k * 0.24, r = k % 2 ? 2.2 : 0.4, a = Math.random() * 6.28, x = p.x + p.vx * l * 0.8 + Math.cos(a) * r, z = p.z + p.vz * l * 0.8 + Math.sin(a) * r; g.mines.push({ x, z, y: w.ground(x, z), r: 1.6, t: 0, at: 0.95 + k * 0.24, tick: 0, v: true }); } g.emit('scream', f.x, f.y + 1.7, f.z, { up: true }); }
      else if (f.atk === 'whistle') { cut(g, f, f.x + f.fx * 1.3, f.z + f.fz * 1.3, f.fx, f.fz, hard ? 24 : 17, false); g.emit('whistle', f.x, f.y + 1.7, f.z, { yaw: f.yaw }); }
      else if (f.atk === 'scream') { for (const r of f.rage ? [0.6, -2.2] : [0.6]) g.shots.push({ kind: 'ring', x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, t: 0, life: r < 0 ? 0.95 : 0.7, dmg: 11, mine: false, r }); g.emit('scream', f.x, f.y + 1.7, f.z); }
      else { const y = f.y + 1.6, ey = p.y + 1 - y, l = Math.hypot(dx, ey, dz) || 1; for (const a of [-0.36, -0.18, 0, 0.18, 0.36]) { const c = Math.cos(a), s = Math.sin(a); g.shots.push({ kind: 'orb', x: f.x + f.fx * 0.5, y, z: f.z + f.fz * 0.5, vx: (dx * c - dz * s) / l * 12, vy: ey / l * 12, vz: (dz * c + dx * s) / l * 12, t: 0, life: 2.4, dmg: 8, mine: false, r: 0 }); } g.emit('spit', f.x, y, f.z); }
    }
  } else if (f.state === 'hit') {
    if (melee) {
      if (f.atk === 'bite' ? f.t > 0.3 : f.t > 0.12) brake(10); if (!f.landed && f.t < (f.atk === 'bite' ? 0.32 : 0.16)) { const h = p.hp, s = p.gs; strike(); if (p.hp !== h || p.gs !== s) { f.landed = true; if (f.atk === 'bite' && p.hp < h) { f.hp = Math.min(f.max, f.hp + 14); g.emit('bite', p.x, p.y + 1.2, p.z); } } }
      if (f.atk === 'slam' && !f.dummy && f.t > 0.12 && f.dirY !== 7) { f.dirY = 7; g.emit('quake', f.x + f.fx * 1.8, f.y, f.z + f.fz * 1.8, { k: 0.6 }); }
      if (f.state === 'hit' && f.t > melee.end * (hard ? 0.85 : 1)) { f.dirY = 0; if (m.seq.length && dist < 7) next(); else { m.seq = []; f.set('idle'); f.attackCd = (hard ? 0.7 : 1.1) + Math.random() * 0.4; if (dist < 4 && Math.random() < 0.4) { vanish(g, f); f.attackCd = 0.8; } } }
      f.move(d, w, G); return;
    }
    brake(9); if (f.t > (f.atk === 'whistle' ? (f.chain ? 0.3 : 0.9) : 0.8)) { if (f.chain > 0) wind('whistle', 0.62, f.chain - 1); else { f.set('idle'); f.attackCd = (hard ? 0.5 : 1) * (f.rage ? 0.75 : 1) + Math.random() * 0.6; } }
  } else {
    f.turn(to, 6 * d); if (dist < 3 && f.evadeCd <= 0 && p.state === 'move' && Math.random() < d * (hard ? 4 : 1)) { vanish(g, f); return; }
    const s = dist > 11 ? 1 : dist < 6 ? -0.8 : 0, v = dist > 14 ? 5 : 2.4, q = 1 - Math.exp(-4 * d); f.vx += ((dx / dist * s + dz / dist * f.side * 0.6) * v - f.vx) * q; f.vz += ((dz / dist * s - dx / dist * f.side * 0.6) * v - f.vz) * q; if (Math.random() < d * 0.35) f.side *= -1;
    if (f.attackCd <= 0 && dist < 22 && Math.abs(p.y - f.y) < 6) {
      const near = dist < 5, R = f.rage ? 1.5 : 1, bag: [string, number][] = [['combo', near ? 4 : dist < 10 ? 2 : 0], ['scream', dist < 4.4 ? 1.3 : 0], ['bite', dist > 2.5 && dist < 9 ? 1 : 0], ['whistle', near ? 0.7 : 2.4], ['trio', dist > 4 ? 1.5 * R : 0], ['rain', 1.3 * R], ['notes', near ? 0.2 : 0.9], ['ambush', 0.8 * R]], L = bag.filter(q => q[1] && q[0] !== m.last); let r = Math.random() * L.reduce((a, q) => a + q[1], 0), k = L[0][0]; for (const q of L) { k = q[0]; if ((r -= q[1]) <= 0) break; } m.last = k;
      if (k === 'combo' || k === 'ambush') { if (k === 'ambush') { vanish(g, f, 3.2); f.evadeCd = 1; } const S = f.rage ? FURY : COMBOS; m.seq = [...S[Math.floor(Math.random() * S.length)]]; next(true); if (k === 'ambush') m.wait = 0; }
      else if (k === 'bite') { m.seq = []; wind('bite', 0.75); m.wait = 0.8; }
      else if (k === 'scream') wind('scream', 0.8); else if (k === 'notes') wind('notes', 0.6); else if (k === 'trio') wind('trio', 1.15); else if (k === 'rain') wind('rain', 0.9); else wind('whistle', f.rage ? 1.05 : 1.3, f.rage ? 2 : 0);
    }
  }
  f.move(d, w, G);
}
/** Avance de una espada de silbido. Devuelve cuando se consume poniendo s.t = 99. */
export function fly(g: Game, s: Shot, d: number) {
  const p = g.p, w = g.world, f = s.by, R = s.rift!; let sp = Math.hypot(s.vx, s.vz) || 1;
  if (s.mine && f && !f.dead) { const l = Math.hypot(f.x - s.x, f.z - s.z); if (l > 1.5) { s.vx = (f.x - s.x) / l * sp; s.vz = (f.z - s.z) / l * sp; } }
  const ux = s.vx / sp, uz = s.vz / sp, yaw = Math.atan2(ux, uz); s.x += s.vx * d; s.z += s.vz * d; s.y = w.ground(s.x, s.z); R.len += sp * d; s.r += sp * d;
  const slash = () => { s.r = 0; g.emit('echoCut', s.x, s.y, s.z, { yaw, mine: s.mine }); }, stop = () => { s.t = 99; g.emit('echoEnd', s.x, s.y + 1.4, s.z, { mine: s.mine }); };
  if (s.r > 1.4) slash(); const wl = w.wallAt(s.x, s.y + 1, s.z, 0.3); if (wl && !s.mine) { wl.hp -= 60; stop(); return; }
  if (w.solid(s.x, s.y + 1.6, s.z)) { slash(); if (!s.mine && w.solid(s.x, s.y + 1.6, s.z)) { stop(); return; } } // corta árboles y muros; la roca viva lo detiene
  const on = (q: { x: number; y: number; z: number }, r: number) => { const a = q.x - s.x, b = q.z - s.z, al = a * ux + b * uz; return Math.abs(al) < 0.8 + sp * d && Math.abs(a * uz - b * ux) < r && Math.abs(q.y - s.y) < 5; };
  if (s.mine) {
    for (const q of g.targets()) if (!s.hit!.has(q.id) && on(q, 0.9 + q.w / 2)) { s.hit!.add(q.id); if (!f) { g.hit(q, { dmg: s.dmg, kf: 2.5, ky: 0, stun: 0.9, id: 'artEco', heavy: true }); continue; } if (q !== g.boss) q.guard = 0; g.hit(q, { dmg: s.dmg, kf: 7, ky: 0, stun: 2.1, id: 'superEcho', heavy: true }); g.emit('echoHit', q.x, q.cy, q.z, { yaw }); if (q === f) { g.stop = 0.14; g.slow(0.7, 0.3); s.t = Math.max(s.t, s.life - 0.12); } }
  } else if (!s.hit!.has(p.id) && on(p, 0.95)) {
    const r = g.hurt(s.dmg, ux * 8, 6, uz * 8, new Actor('polilla', s.x, s.y, 1, 1, 1)); if (r) s.hit!.add(p.id);
    if (r === 'parry' && f) { s.t = 99; const l = Math.hypot(f.x - p.x, f.z - p.z) || 1, X = (f.x - p.x) / l, Z = (f.z - p.z) / l, n = cut(g, f, p.x + X, p.z + Z, X, Z, 36, true); n.life = (l + 6) / 36; g.emit('echoBack', p.x, p.y + 1.3, p.z, { yaw: Math.atan2(X, Z) }); }
    else if (r === 'block') stop();
  }
}
