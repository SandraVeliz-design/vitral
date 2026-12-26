// Lo que hace cada golpe propio de un brazo en el instante del impacto: avances, ondas, grietas y remates por tiempos.
import type { Actor } from './actor';
import type { Game } from './game';
import type { MoveId } from './moves';
import { blade } from './piper';

type Hit = Omit<Parameters<Game['hit']>[1], 'id'>;
/** Daña lo que haya en un círculo del suelo. Devuelve a los alcanzados. */
function area(g: Game, x: number, z: number, r: number, o: Hit, id: string): Actor[] {
  const l = g.targets().filter(f => Math.hypot(f.x - x, f.z - z) < r + f.w / 2 + (f === g.boss ? 1.2 : 0) && Math.abs(f.y - g.p.y) < 3.5); for (const f of l) g.hit(f, { ...o, id }); return l;
}
/** Daña lo que haya sobre una línea recta desde (x, z). */
function line(g: Game, x: number, z: number, yaw: number, L: number, w: number, o: Hit, id: string) {
  const s = Math.sin(yaw), c = Math.cos(yaw), l = g.targets().filter(f => { const dx = f.x - x, dz = f.z - z, a = dx * s + dz * c; return a > -0.6 && a < L + f.w / 2 && Math.abs(dx * c - dz * s) < w + f.w / 2 + (f === g.boss ? 1 : 0) && Math.abs(f.y - g.p.y) < 3; }); for (const f of l) g.hit(f, { ...o, id }); return l;
}
/** Avanza en línea recta hasta L metros sin atravesar muros ni desniveles. */
function rush(g: Game, L: number) {
  const p = g.p, w = g.world, x0 = p.x, z0 = p.z; for (let s = 0; s < L; s += 0.3) { const x = p.x + p.fx * 0.3, z = p.z + p.fz * 0.3; if (Math.abs(w.ground(x, z) - p.y) > 1 || w.wallAt(x, p.y + 0.8, z, 0.3)) break; p.x = x; p.z = z; p.y = w.floor(x, z, p.y + 0.8); w.push(p); }
  return { x0, z0, L: Math.hypot(p.x - x0, p.z - z0) };
}
/** Fuerza del brazo aplicada al golpe en curso: ya incluye tipo y nivel. */
export function tech(g: Game, id: MoveId) {
  const p = g.p, w = g.world, D = p.mv!.dmg, k = p.mv!.kf, yaw = p.yaw, X = p.x, Z = p.z, y = p.y + 1.1, fx = p.fx, fz = p.fz, later = (t: number, f: () => void) => g.timers.push({ t, f }), say = (n: string, x = X, yy = y, z = Z, o: Record<string, any> = {}) => g.emit('tech', x, yy, z, { id: n, yaw, ...o });
  switch (id) {
    // ── Horno
    case 'hfan': for (let i = -2; i <= 2; i++) { const q = yaw + i * 0.2; g.shots.push({ kind: 'orb', x: X + fx, y, z: Z + fz, vx: Math.sin(q) * 20, vy: 0.4, vz: Math.cos(q) * 20, t: 0, life: 0.6, dmg: 8, mine: true, art: true, r: 0 }); } break;
    case 'hcrown': g.emit('quake', X, p.y, Z, { k: 1 }); for (let n = 0; n < 3; n++) later(0.02 + n * 0.17, () => { const r = 2.6 + n * 1.9; say('crown', X, p.y, Z, { r }); area(g, X, Z, r, { dmg: D * 0.3, kf: 5, ky: 7, stun: 1, heavy: n === 2, fire: true }, 'hcrown2'); }); break;
    // ── Eco
    case 'znote': for (let n = 0; n < 3; n++) later(0.01 + n * 0.07, () => say('note', X + fx * (1.4 + n * 1.5), y, Z + fz * (1.4 + n * 1.5), { r: 0.7 + n * 0.45 })); line(g, X, Z, yaw, 5.6, 1.1, { dmg: D, kf: k, ky: 0, stun: 0.9 }, id); break;
    case 'zblink': { const f = g.lock; if (!f || f === g.boss || p.dist(f) > 6) break; const r = f.w / 2 + 1.1, x = f.x + fx * r, z = f.z + fz * r; if (Math.abs(w.ground(x, z) - p.y) > 1.5 || w.wallAt(x, p.y + 0.8, z, 0.3)) break; g.emit('blink', x, y, z, { x0: X, y0: y, z0: Z, yaw }); p.x = x; p.z = z; w.push(p); p.y = w.floor(p.x, p.z, p.y + 0.8); p.yaw = Math.atan2(f.x - p.x, f.z - p.z); p.stepV = 0; break; }
    case 'zecho': for (const t of [0.26, 0.5]) later(t, () => { say('echo', X, y, Z, { n: t > 0.3 ? 2 : 1 }); area(g, X + fx * 1.5, Z + fz * 1.5, 2.3, { dmg: D * 0.7, kf: 1.5, ky: 3, stun: 1, heavy: t > 0.3 }, 'zecho2'); }); break;
    case 'zrequiem': { const c = g.lock && p.dist(g.lock) < 7 ? g.lock : null, x = c ? c.x : X + fx * 2.5, z = c ? c.z : Z + fz * 2.5; for (let n = 0; n < 6; n++) later(0.06 + n * 0.09, () => { say('phantom', x, y, z, { n, yaw: n * 2.4 }); area(g, x, z, 3, { dmg: D * 0.28, kf: 0, ky: 0, stun: 0.9 }, 'zreq' + (n % 3)); }); later(0.72, () => { for (const q of [-0.5, 0, 0.5]) blade(g, null, x, z, Math.sin(yaw + q), Math.cos(yaw + q), 25, true, D * 0.6).life = 0.4; say('requiem', x, y, z); area(g, x, z, 3.2, { dmg: D * 0.7, kf: 6, ky: 7, stun: 1.2, heavy: true }, 'zreqEnd'); }); break; }
    // ── Filo
    case 'fstep': { const r = rush(g, 5.5); p.stepV = 0; line(g, r.x0, r.z0, yaw, r.L + 0.8, 1.2, { dmg: D, kf: 1, ky: 0, stun: 1.1, heavy: true }, id); g.emit('artFilo', r.x0 + fx * r.L / 2, y, r.z0 + fz * r.L / 2, { yaw, L: r.L + 1 }); p.inv = Math.max(p.inv, 0.25); break; }
    case 'ffan': for (const [n, q] of [-0.42, 0.42, 0].entries()) later(0.01 + n * 0.1, () => { g.emit('artFilo', X + Math.sin(yaw + q) * 3.4, y, Z + Math.cos(yaw + q) * 3.4, { yaw: yaw + q, L: 6.8 }); line(g, X, Z, yaw + q, 6.8, 0.9, { dmg: D * 0.55, kf: 3, ky: 0, stun: 0.9, heavy: n === 2 }, 'ffan' + n); }); break;
    case 'fhundred': { const x = X + fx * 2.4, z = Z + fz * 2.4; for (let n = 0; n < 9; n++) later(0.05 + n * 0.055, () => { say('cut', x, y, z, { n, r: 4.2 }); if (n % 2 === 0) area(g, x, z, 4.2, { dmg: D * 0.16, kf: 0, ky: 0, stun: 1 }, 'fhun' + (n % 3)); }); later(0.86, () => { say('hundred', x, y, z, { r: 4.6 }); const l = area(g, x, z, 4.6, { dmg: D * 1.1, kf: 7, ky: 5, stun: 1.3, heavy: true }, 'fhunEnd'); if (l.length) { g.stop = 0.1; g.slow(0.4, 0.35); } }); break; }
    // ── Coloso
    case 'cclap': say('clap', X + fx * 1.3, y, Z + fz * 1.3); line(g, X, Z, yaw, 4.6, 1.5, { dmg: D, kf: k, ky: 0, stun: 1.2, heavy: true }, id); break;
    case 'cstomp': g.emit('quake', X, p.y, Z, { k: 0.9 }); area(g, X, Z, 3.6, { dmg: D, kf: 2, ky: 6.5, stun: 1, heavy: true }, id); break;
    case 'crift': for (let n = 0; n < 6; n++) later(0.02 + n * 0.085, () => { const x = X + fx * (1.6 + n * 1.45), z = Z + fz * (1.6 + n * 1.45); g.emit('quake', x, w.ground(x, z), z, { k: 0.5 + n * 0.08 }); say('rock', x, w.ground(x, z), z); area(g, x, z, 1.35, { dmg: D * 0.75, kf: 0, ky: 9.5, stun: 1.2, heavy: true }, 'crift'); }); break;
    case 'cmeteor': { const x = X + fx * 1.3, z = Z + fz * 1.3; g.slow(0.25, 0.35); for (let n = 0; n < 3; n++) later(0.01 + n * 0.2, () => { const r = 3.4 + n * 1.7; g.emit('quake', x, p.y, z, { k: 1.5 - n * 0.2 }); area(g, x, z, r, { dmg: D * (n ? 0.3 : 0.75), kf: 5, ky: n ? 5 : 10, stun: 1.3, heavy: true }, 'cmet' + n); }); break; }
    // ── Alba
    case 'sbolt': g.shots.push({ kind: 'orb', x: X + fx, y: y + 0.2, z: Z + fz, vx: fx * 24, vy: 0.3, vz: fz * 24, t: 0, life: 0.55, dmg: 7, mine: true, art: true, r: 0 }); break;
    case 'slance': say('lance', X, y, Z, { L: 8 }); for (const f of line(g, X, Z, yaw, 8, 0.8, { dmg: D, kf: 5, ky: 0, stun: 0.9, heavy: true, fire: true }, id)) f.burn = 1.5; break;
    case 'srain': { const l = g.targets().filter(f => p.dist(f) < 11).sort((a, b) => p.dist(a) - p.dist(b)); for (let n = 0; n < 6; n++) later(0.12 + n * 0.13, () => { const f = l.length ? l[n % l.length] : null, x = f ? f.x : X + fx * 4 + Math.sin(n * 2.4) * 2, z = f ? f.z : Z + fz * 4 + Math.cos(n * 2.4) * 2; say('ember', x, w.ground(x, z), z); for (const q of area(g, x, z, 1.5, { dmg: D * 0.5, kf: 1, ky: 4.5, stun: 0.9, heavy: n > 3, fire: true }, 'srain' + (n % 3))) q.burn = 1.2; }); break; }
    case 'snoon': { const c = g.lock && p.dist(g.lock) < 8 ? g.lock : null, x = c ? c.x : X + fx * 3.5, z = c ? c.z : Z + fz * 3.5, gy = w.ground(x, z); for (let n = 0; n < 30; n++) later(0.01 + n * 0.05, () => say('sun', x, gy + 2.6, z, { k: n / 30 })); for (let n = 0; n < 7; n++) later(0.1 + n * 0.19, () => { for (const f of area(g, x, z, 5.5, { dmg: D * 0.12, kf: 0, ky: 0, stun: 0.7, fire: true, light: true }, 'fire')) { const l = Math.hypot(x - f.x, z - f.z) || 1; if (f !== g.boss && l > 0.6) { f.vx = (x - f.x) / l * 6; f.vz = (z - f.z) / l * 6; } } }); later(1.5, () => { say('noon', x, gy + 1.4, z, { r: 5.5 }); const l = area(g, x, z, 5.5, { dmg: D * 1.1, kf: 7, ky: 8, stun: 1.3, heavy: true, fire: true }, 'snoonEnd'); p.hp = Math.min(100, p.hp + Math.min(12, l.length * 4)); if (l.length) { g.stop = 0.1; g.slow(0.45, 0.3); } }); break; }
  }
}
