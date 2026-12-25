// Obra Final: un remate propio para cada enemigo. p.superN marca el paso; 3 es la muerte.
import { dropGift } from './shield';
import { wrap, type Actor, type Kind } from './actor';
import { ARM, GRIP, type Game } from './game';

export const FINALE: Record<Kind, string> = { dren: '', hueco: 'Corazón Abierto', polilla: 'Alas de Ceniza', coloso: 'Cae la Montaña', lancero: 'Su Propia Lanza', brasero: 'Horno Ajeno', espadachin: 'El Último Filo', silbido: 'Trágate el Silbido', madre: 'Vidrio Eterno' };
/** Duración total de cada remate, en segundos del juego. */
const LONG: Record<Kind, number> = { dren: 1, hueco: 1.9, polilla: 2, coloso: 2.3, lancero: 2.35, brasero: 2.9, espadachin: 2.6, silbido: 2.75, madre: 1.9 };
const cl = (v: number) => Math.max(0, Math.min(1, v));

export function finishStart(g: Game, f: Actor) {
  const p = g.p, boss = f === g.boss, r = boss ? GRIP + 1 : f.kind === 'coloso' ? 2.1 : f.kind === 'polilla' ? 0.95 : 1.35;
  p.target = f; p.set('finish'); p.inv = 5; p.vx = p.vy = p.vz = 0; p.superN = 0; p.armE = 0; f.set('finished'); f.vx = f.vy = f.vz = 0; f.guard = 0; f.launched = false; p.yaw = Math.atan2(f.x - p.x, f.z - p.z);
  p.x = f.x - p.fx * r; p.z = f.z - p.fz * r; p.y = g.world.floor(p.x, p.z, f.y + 0.6); if (!boss) f.yaw = wrap(p.yaw + Math.PI); g.emit('finish', f.x, f.cy, f.z, { boss, name: FINALE[f.kind] });
}
function end(g: Game, f: Actor, cut: Actor['cut']) {
  const p = g.p, boss = f === g.boss; p.superN = 3; f.cut = cut; g.emit('fatal'); g.kill(f, 14); p.hp = Math.min(100, p.hp + 18); p.energy = Math.min(100, p.energy + 20);
  if (boss) { if (!g.save.won) dropGift(g, 'alba', f); g.save.won = true; g.world.seal = false; g.emit('win'); g.store(); }
}
export function doFinish(g: Game, d: number) {
  const p = g.p, f = p.target as Actor, T = p.t, n = p.superN, w = g.world, boss = f === g.boss, chest = boss ? f.y + 2.7 : f.y + f.h * 0.68, floor = () => w.floor(p.x, p.z, p.y + 0.8), arm = (k: number) => { p.arm += (k - p.arm) * (1 - Math.exp(-26 * d)); };
  const lift = (h: number, k = 7) => { f.y += (w.ground(f.x, f.z) + h - f.y) * (1 - Math.exp(-k * d)); }, to = (r: number, k: number) => { const l = p.dist(f) || 1, q = (l - r) * (1 - Math.exp(-k * d)); p.x += p.fx * q; p.z += p.fz * q; w.push(p); p.y = floor(); };
  p.vx = p.vy = p.vz = 0; p.inv = Math.max(p.inv, 0.5); p.armE = Math.atan2(chest - p.y - 1.45, Math.max(0.5, p.dist(f)));
  switch (f.kind) {
    case 'lancero': { // le arranca la lanza, retrocede girándola y lo ensarta en alto
      arm(0); if (n < 1) { if (T > 0.3) { p.superN = 1; f.lost.push(...['armR'].filter(s => !f.lost.includes(s))); g.stop = 0.12; g.slow(0.25, 0.4); g.emit('finTake', f.x, chest, f.z); } break; }
      if (n < 2) { if (T > 0.36) to(2.9, 9); if (T > 1) { p.superN = 2; p.x = f.x - p.fx * 1.95; p.z = f.z - p.fz * 1.95; p.y = floor(); g.stop = 0.17; g.slow(0.5, 0.3); g.emit('pierce', f.x, chest, f.z, { yaw: p.yaw }); } break; }
      if (n < 3) { lift(1.05, 5); f.burn = 0.5; if (T > 1.35 && Math.floor(T * 30) !== Math.floor((T - d) * 30)) g.emit('finFeed', p.x + p.fx * (0.6 + (T - 1.35) * 2.4), p.y + 1.6 + (T - 1.35) * 1.6, p.z + p.fz * (0.6 + (T - 1.35) * 2.4), { s: 0.5 }); if (T > 1.85) { g.stop = 0.14; g.slow(0.5, 0.25); g.emit('finBlast', f.x, chest, f.z, { k: 1 }); end(g, f, ''); } } break;
    }
    case 'coloso': { // le siega la pierna, salta por encima y lo parte de arriba abajo
      arm(0); if (n < 1) { if (T > 0.3) { p.superN = 1; const leg = f.lost.some(s => s[0] === 'l') ? [] : ['legR']; f.lost.push(...leg); g.stop = 0.14; g.slow(0.3, 0.35); g.emit('finSlash', f.x, f.y + 0.7, f.z, { yaw: p.yaw }); } break; }
      const gy = w.floor(p.x, p.z, f.y + 0.8); if (n < 2) { const up = cl((T - 0.72) / 0.45), dn = cl((T - 1.28) / 0.13); p.ground = T < 0.72; p.y = gy + 4.3 * (1 - (1 - up) ** 2) * (1 - dn * dn); if (T > 0.72 && T - d <= 0.72) g.emit('finLeap', p.x, gy, p.z); if (dn >= 1) { p.superN = 2; p.y = gy; p.ground = true; g.stop = 0.16; g.slow(0.35, 0.25); g.emit('finSplit', f.x, f.y, f.z, { yaw: p.yaw, h: f.h }); } break; }
      if (n < 3 && T > 1.75) { g.stop = 0.18; g.slow(0.6, 0.25); g.emit('rip', f.x, f.cy, f.z, { yaw: p.yaw }); end(g, f, 'half'); } break;
    }
    case 'brasero': { // lo alza del cuello, le mete su propio fuego y se aleja mientras revienta
      arm(n < 2 ? 0.1 : 0); if (n < 1) { if (T > 0.32) { p.superN = 1; g.stop = 0.1; g.emit('grab', f.x, chest, f.z); } break; }
      if (n < 2) { lift(0.7); f.burn = 0.6; if (Math.floor(T * 30) !== Math.floor((T - d) * 30)) g.emit('finFeed', f.x, chest + 0.15, f.z, { s: 1 }); if (T > 1.1) { p.superN = 2; g.stop = 0.06; g.emit('squeeze', f.x, chest, f.z, { n: 3 }); } break; }
      const away = Math.atan2(p.x - f.x, p.z - f.z); if (n < 3) { lift(0, 9); f.burn = 0.6; if (T > 2.2) { g.stop = 0.12; g.slow(0.8, 0.3); g.emit('finBlast', f.x, chest, f.z, { k: 1.8 }); g.emit('quake', f.x, f.y, f.z, { k: 0.8 }); end(g, f, ''); } }
      p.turn(away, 9 * d); if (T > 1.3) { p.vx = p.fx * 1.5; p.vz = p.fz * 1.5; p.move(d, w, 27); } break;
    }
    case 'espadachin': { // duelo: ambos se cruzan de un tajo; tras el silencio, cae él
      arm(0); const run = (q: Actor, v: number) => { const x = q.x + p.fx * v * d, z = q.z + p.fz * v * d; if (Math.abs(w.ground(x, z) - q.y) < 1.2) { q.x = x; q.z = z; w.push(q); } q.y = w.floor(q.x, q.z, q.y + 0.8); };
      if (n < 1) { if (T < 0.5) to(3.7, 8); if (T > 1) { p.superN = 1; g.emit('finDash', p.x, p.y + 1.1, p.z, { yaw: p.yaw }); } break; }
      if (n < 2) { run(p, 50); run(f, -9); if (T > 1.13) { p.superN = 2; g.stop = 0.12; g.emit('finHush', (p.x + f.x) / 2, p.y + 1.1, (p.z + f.z) / 2, { yaw: p.yaw }); } break; }
      if (n < 2.5) { if (T > 1.7) { p.superN = 2.5; g.emit('finCrack', f.x, f.y + 1.1, f.z); } break; }
      if (n < 3 && T > 2) { g.stop = 0.2; g.slow(0.7, 0.25); g.emit('slice', f.x, f.cy, f.z, { yaw: p.yaw }); g.emit('shatter', f.x, f.cy, f.z, { n: 36 }); end(g, f, 'three'); } break;
    }
    case 'silbido': { // le hunde la flauta en la garganta; el silbido estalla por dentro
      arm(n < 2 ? 0.1 : 0); if (n < 1) { if (T > 0.32) { p.superN = 1; g.stop = 0.1; g.emit('grab', f.x, chest, f.z); } break; }
      if (n < 2) { lift(0.45); if (T > 0.95) { p.superN = 2; g.stop = 0.16; g.slow(0.3, 0.4); g.emit('finFlute', f.x, f.y + 1.6, f.z); } break; }
      if (n < 3) { lift(0, 9); if (T > 1) to(3.1, 7); if (n < 2.5) { if (T > 1.85) { p.superN = 2.5; g.stop = 0.15; g.slow(0.4, 0.3); g.emit('finEcho', f.x, f.y, f.z, { yaw: p.yaw }); } } else if (T > 2) { g.stop = 0.1; g.slow(0.5, 0.3); g.emit('rip', f.x, f.cy, f.z, { yaw: p.yaw }); end(g, f, 'half'); } } break;
    }
    case 'polilla': { // la atrapa, le arranca un ala, luego la otra, y cierra el puño
      arm(0.1); if (n < 3) { const q = 1 - Math.exp(-(n ? 12 : 4) * d); f.y += (p.y + 1.2 - f.y) * q; }
      if (n < 1) { if (T > 0.28) { p.superN = 1; g.stop = 0.06; g.emit('grab', f.x, f.cy, f.z); } } else if (n < 2) { if (T > 0.7) { p.superN = 2; f.lost.push('wingL'); g.stop = 0.1; g.emit('finWing', f.x, f.cy, f.z, { side: 1 }); } }
      else if (n < 2.5) { if (T > 1.05) { p.superN = 2.5; f.lost.push('wingR'); g.stop = 0.1; g.emit('finWing', f.x, f.cy, f.z, { side: -1 }); } } else if (n < 3 && T > 1.5) { g.stop = 0.12; g.slow(0.4, 0.3); g.emit('finBlast', f.x, f.cy, f.z, { k: 0.6 }); end(g, f, ''); } break;
    }
    default: { // hueco: brazo a través del pecho y en dos. Madre Escoria: se vuelve vidrio y estalla
      arm(T < 0.3 ? 0.02 : T < 1.5 ? (boss ? 1 : 0.1) : 0); if (n >= 3) break;
      if (n < 1) { if (T > 0.34) { p.superN = 1; g.stop = 0.16; g.slow(0.5, 0.35); if (!boss) g.sever(f, 'h1'); g.emit('pierce', f.x, chest, f.z, { yaw: p.yaw, boss }); } break; }
      if (boss) f.glassy = cl((T - 0.5) / 0.7); else lift(0.75);
      if (n === 1 && T > 0.85) { p.superN = 2; g.stop = 0.08; if (!boss) g.sever(f, 'h1'); g.emit('squeeze', f.x, chest, f.z, { n: 3 }); }
      if (T > 1.3) { g.stop = 0.2; g.slow(0.6, 0.25); if (boss) g.emit('shatter', f.x, f.cy, f.z, { n: 260, big: true }); else g.emit('rip', f.x, chest, f.z, { yaw: p.yaw }); end(g, f, 'half'); }
    }
  }
  if (T > LONG[f.kind] && p.superN >= 3) { p.arm = Math.min(p.arm, ARM); p.set('idle'); }
}
