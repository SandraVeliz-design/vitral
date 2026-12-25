// Escudo que crece: cada jefe vencido deja un vidrio con una habilidad propia.
import type { Actor } from './actor';
import type { Game } from './game';

export type Gift = 'eco' | 'filo' | 'alba';
export const GIFTS: { id: Gift; name: string; who: string; text: string }[] = [
  { id: 'eco', name: 'Vidrio de Eco', who: 'El Silbido del Diablo', text: 'Lo que cubres rebota: los proyectiles vuelven contra el rival y quien te golpea de cerca sale empujado.' },
  { id: 'filo', name: 'Vidrio de Filo', who: 'Ireno Vass', text: 'Al cubrir un golpe cuerpo a cuerpo, el escudo responde con un tajo. Además, tienes más margen para la cobertura perfecta.' },
  { id: 'alba', name: 'Vidrio del Alba', who: 'la Madre Escoria', text: 'Cuando el escudo se va a romper, estalla en luz, golpea a todos los de alrededor y se rehace. Tarda 18 segundos en volver a cargarse.' },
];
const ECO_CD = 0.35, FILO_CD = 0.8, ALBA_CD = 18, ALBA_R = 6.5;
/** Vidrio que suelta un jefe al caer: sube, busca a Dren y se une a su escudo. */
export interface Drop { id: Gift; x: number; y: number; z: number; t: number; k: number }

export const hasGift = (g: Game, id: Gift) => g.training || !!(id === 'eco' ? g.save.whistle : id === 'filo' ? g.save.duel : g.save.won);
export const shieldLevel = (g: Game) => 1 + GIFTS.filter(q => hasGift(g, q.id)).length;
/** Aguante que quita un golpe cubierto. */
export const toll = (g: Game, dmg: number) => dmg * 1.9 / (1 + 0.28 * (shieldLevel(g) - 1));
export const mend = (g: Game) => 24 * (1 + 0.2 * (shieldLevel(g) - 1));
export const window0 = (g: Game) => hasGift(g, 'filo') ? 0.3 : 0.22;
export const dropGift = (g: Game, id: Gift, f: Actor) => { g.gift = { id, x: f.x, y: Math.min(f.cy, g.p.y + 3), z: f.z, t: 0, k: 0 }; };

/** Respuesta del escudo a un golpe cubierto. Se aplaza para no tocar al atacante a mitad de su turno. */
export function answer(g: Game, by: Actor) {
  const p = g.p, foe = g.foes.includes(by), near = foe && p.dist(by) < 5; if (!near) return;
  if (hasGift(g, 'eco') && p.ecoT <= 0) { p.ecoT = ECO_CD; g.later.push(() => { g.emit('wardEco', p.x + p.fx * 0.8, p.y + 1.1, p.z + p.fz * 0.8, { yaw: p.yaw }); for (const f of g.targets()) if (f !== g.boss && p.dist(f) < 4.2 && ((f.x - p.x) * p.fx + (f.z - p.z) * p.fz) / (p.dist(f) || 1) > 0.2) g.hit(f, { dmg: 5, kf: 7, ky: 0, stun: 0.35, id: 'ward' }); }); }
  if (hasGift(g, 'filo') && p.filoT <= 0) { p.filoT = FILO_CD; g.later.push(() => { if (by.dead) return; g.emit('wardFilo', p.x + p.fx * 0.9, p.y + 1.15, p.z + p.fz * 0.9, { yaw: p.yaw }); g.hit(by, { dmg: 22, kf: 4, ky: 0, stun: 0.6, id: 'ward', heavy: true }); g.stop = Math.max(g.stop, 0.06); }); }
}
/** Al romperse con el Vidrio del Alba: estalla y se rehace. Devuelve si lo ha salvado. */
export function burst(g: Game) {
  const p = g.p; if (!hasGift(g, 'alba') || p.albaT > 0) return false; p.albaT = ALBA_CD; p.gs = 55; p.inv = 0.8;
  g.later.push(() => { g.emit('wardAlba', p.x, p.y + 1.1, p.z, { r: ALBA_R }); for (const f of g.targets()) if (p.dist(f) < ALBA_R + f.w / 2 && Math.abs(f.y - p.y) < 4) g.hit(f, { dmg: 48, kf: 10, ky: 7, stun: 1.2, id: 'ward', heavy: true }); g.stop = 0.12; g.slow(0.5, 0.3); }); return true;
}
export function shieldStep(g: Game, d: number) {
  const p = g.p, q = g.gift; p.ecoT -= d; p.filoT -= d; p.albaT -= d; if (g.later.length) { const l = g.later; g.later = []; for (const f of l) f(); }
  if (!q || p.dead) return; q.t += d; const gy = g.world.ground(q.x, q.z);
  if (q.t < 1.1 || p.state === 'finish') { q.t = Math.min(q.t, 1.1); q.y += (gy + 2.1 - q.y) * (1 - Math.exp(-3 * d)); return; }
  q.k += d; const X = p.x - q.x, Y = p.y + 1.1 - q.y, Z = p.z - q.z, l = Math.hypot(X, Y, Z) || 1, v = Math.min(l / d, 3 + q.k * q.k * 30); q.x += X / l * v * d; q.y += Y / l * v * d; q.z += Z / l * v * d;
  if (l < 0.6 || q.k > 4) { g.gift = null; p.gs = 100; p.tired = false; g.emit('shieldUp', p.x, p.y + 1.1, p.z, { id: q.id, n: shieldLevel(g) }); }
}
