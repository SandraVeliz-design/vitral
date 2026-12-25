// Combate bajo: deslizarse, caer, golpear desde el suelo y levantarse.
import { armMove } from './arms';
import type { Game } from './game';
import { MOVES } from './moves';

const G = 27, BURST_HEAT = 30;
export const LOW = ['slide', 'fall', 'down', 'rise'];
export const isLow = (s: string) => LOW.includes(s);

/** Un golpe fuerte lo derriba: vuela, cae y queda en el suelo. No lo pueden rematar mientras no ataque. */
export function knock(g: Game, vy: number) { const p = g.p; p.set('fall'); p.firm = 5; p.knocked = p.auto = true; p.low = ''; p.lowN = 0; p.vy = Math.max(vy, 5.2); p.ground = false; }
/** Falla un ataque con todo el cuerpo y acaba sentado en el suelo. */
export function trip(g: Game) { const p = g.p; p.set('down'); p.knocked = false; p.auto = true; p.low = ''; p.lowN = 0; p.seq = ''; p.vx = p.fx * 3.5; p.vz = p.fz * 3.5; g.emit('knock', p.x, p.y, p.z, { soft: true }); }
/** Tecla Z: corriendo se desliza; parado se agacha hasta el suelo. */
export function goLow(g: Game) {
  const p = g.p; p.hitIds.clear(); p.low = ''; p.lowN = 0; p.knocked = p.auto = false; p.seq = '';
  if (p.speed > 4.6) { p.slideV = Math.max(p.speed + 1.5, 9.5); p.sprint = false; p.set('slide'); g.emit('slide', p.x, p.y, p.z); } else { p.vx *= 0.3; p.vz *= 0.3; p.set('down'); g.emit('dust', p.x, p.y, p.z); }
}
function lowHit(g: Game, id: 'gsweep' | 'gburst') { const p = g.p; p.low = id; p.lowT = 0; p.lowN++; p.knocked = false; p.hitIds.clear(); p.moveN++; if (id === 'gburst') { p.heat -= BURST_HEAT; p.heatWait = 1; } g.emit('swing', p.x, p.y + 0.4, p.z, { id, name: MOVES[id].name, fire: id === 'gburst', heavy: id === 'gburst', yaw: p.yaw, seq: '' }); }
/** Acciones comunes desde el suelo. Devuelve si ha hecho algo. */
function act(g: Game, wish: { x: number; z: number } | null) {
  const p = g.p, i = g.input;
  if (i.has('H')) { i.drop('H'); p.low = ''; p.knocked = false; g.begin('gclaw', ''); return true; }
  if (i.has('L') && p.lowN < 4) { i.drop('L'); if (p.state === 'slide') p.set('down'); p.auto = true; lowHit(g, 'gsweep'); return true; }
  if (i.has('fire')) { i.drop('fire'); if (p.heat < BURST_HEAT || p.heatLock) g.emit('nomana'); else { if (p.state === 'slide') p.set('down'); p.auto = true; lowHit(g, 'gburst'); return true; } }
  if (i.has('jump')) { i.drop('jump'); const run = p.state === 'slide'; p.vy = run ? 9.6 : 8; p.ground = false; p.jumps = 1; p.low = ''; p.set('idle'); g.emit('jump', p.x, p.y, p.z); return true; }
  if (i.has('dodge') && p.state !== 'slide') { i.drop('dodge'); p.dx = wish ? wish.x : -p.fx; p.dz = wish ? wish.z : -p.fz; p.low = ''; p.set('dodge'); p.inv = 0.36; g.emit('dodge', p.x, p.y + 0.5, p.z); return true; }
  return false;
}
export function lowStep(g: Game, d: number, wish: { x: number; z: number } | null) {
  const p = g.p, i = g.input, w = g.world, brake = (k: number) => { const q = 1 - Math.min(1, k * d); p.vx *= q; p.vz *= q; }; p.lean *= 1 - Math.min(1, 8 * d);
  if (p.state === 'fall') {
    brake(0.9); p.inv = Math.max(p.inv, 0.1);
    if (p.t > 0.28 && !p.ground && (i.has('jump') || i.has('dodge'))) { i.drop('jump', 'dodge'); p.knocked = false; p.vy = Math.max(p.vy, 4.5); p.vx *= 0.4; p.vz *= 0.4; p.jumps = 1; p.airDash = true; p.set('idle'); g.emit('recover', p.x, p.y + 0.8, p.z); return; } // se recupera en el aire
    if (p.move(d, w, G * 0.85)) { p.jumps = 2; p.airDash = true; p.vx *= 0.55; p.vz *= 0.55; p.set('down'); g.stop = Math.max(g.stop, 0.05); g.emit('knock', p.x, p.y, p.z, { soft: false }); } else if (p.t > 3) p.set('idle'); return;
  }
  if (p.state === 'slide') {
    p.slideV -= (p.t < 0.3 ? 3 : 10) * d; if (wish) p.turn(Math.atan2(wish.x, wish.z), 2.4 * d); p.vx = p.fx * p.slideV; p.vz = p.fz * p.slideV; p.move(d, w, G); if (p.t > 0.06) g.strike(armMove(g, 'gslide'), 'gslide'); if (Math.random() < d * 40) g.emit('dust', p.x, p.y, p.z);
    if (p.t > 0.12 && act(g, wish)) return; if (!p.ground) { if (p.t > 0.2) { p.set('idle'); p.jumps = 1; } return; }
    if (p.t > 0.85 || p.slideV < 3.5) { if (i.held.has('low')) { p.set('down'); p.auto = false; } else { p.set('idle'); p.sprint = !!wish; } } return;
  }
  if (p.state === 'rise') { brake(8); p.move(d, w, G); if (p.knocked) p.inv = Math.max(p.inv, 0.1); if (p.t > 0.44 || (p.t > 0.24 && (i.has('L') || i.has('H') || i.has('dodge') || i.has('jump')))) { p.knocked = false; p.set('idle'); } return; }
  // En el suelo
  brake(4.5); p.move(d, w, G); if (p.knocked) p.inv = Math.max(p.inv, 0.1);
  if (p.low) {
    const m = armMove(g, p.low), was = p.lowT; p.lowT += d; if (p.low === 'gburst' && was < m.on[0] && p.lowT >= m.on[0]) g.emit('gburst', p.x, p.y, p.z, { r: m.reach });
    if (p.lowT >= m.on[0] && p.lowT <= m.on[1]) g.strike(m, p.low); if (p.lowT < m.cancel) return; if (p.lowT > m.dur) { p.low = ''; p.t = 0.3; }
  }
  if (p.t < 0.14 || act(g, wish)) return;
  if (!p.low && ((wish && p.t > 0.3) || (p.auto && p.t > 0.8) || i.has('low') || i.has('guard'))) { i.drop('low', 'guard'); p.set('rise'); }
}
