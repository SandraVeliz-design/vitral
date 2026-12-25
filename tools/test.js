// Pruebas con entradas simuladas. Uso en la consola del modo de desarrollo: await import('/tools/test.js')
const v = window.vitral, g = v.game, inp = v.input; window.__hold = true;
const st = v.stage, frame = st.frame.bind(st);
/** Simula sin dibujar; solo pinta el último cuadro si se pide con show(). */
export const run = s => { const n = Math.round(s * 60); st.frame = () => {}; for (let i = 0; i < n; i++) v.advance(1 / 60); st.frame = frame; };
export const show = (s = 0.5) => { for (let i = 0; i < Math.round(s * 60); i++) v.advance(1 / 60); };
export const key = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c }));
const M = { L: 'KeyJ', F: 'KeyK' };
export const tap = (c, h = 0.05) => { key(M[c] ?? c, 1); run(h); key(M[c] ?? c, 0); };
export const reset = (training = true) => { v.act('train'); v.act('go'); if (!training) { v.act('new'); v.act('go'); } g.save.lesson = 99; run(0.1); for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'ShiftLeft', 'KeyJ', 'KeyK']) key(k, 0); };
/** Coloca a Dren frente a un enemigo limpio. */
export const face = (i = 0, d = 2.2) => { const f = g.foes[i], p = g.p; for (const o of g.foes) if (o !== f) { o.x += 60; o.homeX += 60; } p.x = f.x; p.z = f.z + d; p.y = g.world.ground(p.x, p.z); p.vx = p.vz = 0; p.yaw = Math.PI; inp.yaw = Math.PI; inp.pitch = -0.15; p.inv = 0; run(0.4); return f; };
export const names = []; const emit = g.emit.bind(g); g.emit = (t, x, y, z, o) => { if (t === 'swing') names.push(o.id); else if (t === 'hit' && !o.light) names.push('·' + o.id); else if (['launch', 'arrive', 'finish', 'fatal', 'break', 'parry', 'erupt', 'glass', 'hook', 'hurt', 'boss', 'win', 'death', 'dazed'].includes(t)) names.push('[' + t + ']'); emit(t, x, y, z, o); };
export const flush = () => names.splice(0).join(' ');
export function combos() {
  const out = {};
  for (const s of ['LLLL', 'LF', 'LLF', 'LLLF', 'FFF']) { reset(); face(); flush(); for (const c of s) { tap(c); run(0.26); } run(0.8); out[s] = flush() + ' n=' + g.combo.best; }
  reset(); face(); flush(); key('KeyK', 1); run(0.5); key('KeyK', 0); run(0.12); out.alto = [g.p.y - g.world.ground(g.p.x, g.p.z), g.foes[0].y - g.world.ground(g.foes[0].x, g.foes[0].z)].map(x => +x.toFixed(2)); tap('KeyF'); run(0.3); for (const c of 'LLL') { tap(c); run(0.24); } tap('KeyF'); run(0.35); for (const c of 'LF') { tap(c); run(0.24); } run(1.2); out.aereo = flush() + ' n=' + Math.max(g.combo.n, g.combo.best);
  return out;
}
export function jumpCurve() { reset(); const p = g.p; for (const f of g.foes) f.x += 80; const o = {}; const meas = h => { run(0.6); const y0 = p.y; let t = 0, top = 0; key('Space', 1); for (let i = 0; i < 200; i++) { run(1 / 60); t += 1 / 60; if (t > h) key('Space', 0); top = Math.max(top, p.y - y0); if (t > 0.2 && p.ground) break; } key('Space', 0); return { alto: +top.toFixed(2), aire: +t.toFixed(2) }; }; o.corto = meas(0.05); o.largo = meas(0.6); key('KeyW', 1); const v = []; for (let i = 0; i < 8; i++) { run(0.1); v.push(+p.speed.toFixed(1)); } o.acelera = v; key('KeyW', 0); let t = 0; while (p.speed > 0.2 && t < 2) { run(1 / 60); t += 1 / 60; } o.frena = +t.toFixed(2); return o; }
/** Recorre el camino principal de la costa al Horno Menor y anota atascos. */
export function walk(max = 200) { reset(false); const p = g.p; g.foes.length = 0; g.save.echoes = []; key('KeyW', 1); key('ShiftLeft', 1); const P = window.__path, out = []; let T = 0, lz = p.z, st = 0; while (p.z > -236 && T < max) { const z = p.z - 6; inp.yaw = Math.atan2(P(z) - p.x, z - p.z); g.step(1 / 60); g.ev.length = 0; T += 1 / 60; st += 1 / 60; if (st > 3) { if (lz - p.z < 3) { out.push([+p.x.toFixed(1), +p.z.toFixed(1)]); if (out.length > 6) break; tap2('Space'); } lz = p.z; st = 0; } } key('KeyW', 0); key('ShiftLeft', 0); return { T: +T.toFixed(0), z: +p.z.toFixed(0), atascos: out, ecos: g.save.echoes.length, faroles: g.save.cp }; }
const tap2 = c => { key(c, 1); g.step(1 / 60); key(c, 0); };
export function go(x, z, yaw = Math.PI, pitch = -0.1) { const p = g.p; p.x = x; p.z = z; p.y = g.world.ground(x, z); p.vx = p.vy = p.vz = 0; p.yaw = yaw; p.hp = 100; inp.yaw = yaw; inp.pitch = pitch; p.inv = 0; run(2.5); }
/** Jugador automático contra la jefa. */
export function boss(master = false, max = 240, inmortal = false) { reset(false); g.save.master = master; g.save.level = 3; g.foes.length = 0; const b = g.boss, p = g.p; p.x = 0; p.z = -246; p.y = g.world.ground(0, -246); inp.yaw = Math.PI; let T = 0, hurt = 0, stag = 0, i = 0, dead = 0; const ph = new Set(), e0 = g.emit; const s = n => { for (let k = 0; k < n; k++) { g.step(1 / 60); for (const e of g.ev) { if (e.t === 'hurt') hurt += e.dmg; if (e.t === 'death') dead++; } if (inmortal) p.hp = 100; g.ev.length = 0; T += 1 / 60; if (b.state === 'stagger') stag += 1 / 60; ph.add(b.phase); } }; s(10); const seqs = ['LLLL', 'LLF', 'FFF', 'LLLF'];
  while (T < max && !dead && b.state !== 'dead' && !g.save.won) { inp.yaw = Math.atan2(b.x - p.x, b.z - p.z); if (b.state === 'dazed') { key('KeyW', p.dist(b) > 4 ? 1 : 0); if (p.dist(b) <= 5) { key('KeyK', 1); s(3); key('KeyK', 0); } s(6); continue; } const danger = ['slam', 'sweep', 'emerge'].includes(b.state) && !b.fired && b.t > 0.55 || g.shots.some(q => q.kind === 'ring' && Math.abs(p.dist(q) - q.r) < 2); if (danger && Math.random() < 0.6) { key('ShiftLeft', 1); s(2); key('ShiftLeft', 0); s(14); continue; } if (p.dist(b) > 4) { key('KeyW', 1); s(6); } else { key('KeyW', 0); for (const c of seqs[i++ % 4]) { key(M[c], 1); s(3); key(M[c], 0); s(16); if (p.state === 'hurt') break; } s(8); } }
  key('KeyW', 0); return { T: +T.toFixed(0), jefa: Math.round(b.hp), estado: b.state, vida: Math.round(p.hp), sufrido: Math.round(hurt), aturdida: +(stag / T).toFixed(2), fases: [...ph].join(), muerto: dead, ganado: g.save.won }; }
export function misc() {
  const o = {}, p = g.p;
  for (const m of [false, true]) { reset(); g.save.master = m; const f = face(0, 1.6); f.hp = 3; flush(); tap('L'); run(0.4); o['aturdido' + m] = f.state; if (m) { key('KeyS', 1); run(0.05); key('KeyS', 0); key('KeyW', 1); run(0.05); key('KeyW', 0); } tap('F'); run(2.6); o['remate' + m] = flush(); } g.save.master = false;
  reset(); face(0, 3); p.energy = 100; flush(); tap('KeyR'); run(2.5); o.super = flush(); 
  for (const [n, s] of [['rastro', ['KeyS', 'KeyW', 'KeyJ']], ['garra', ['KeyS', 'KeyS', 'KeyK']], ['ex', ['KeyW', 'KeyS', 'KeyW', 'KeyK']]]) { reset(); face(0, 2); flush(); for (const k of s) { key(k, 1); run(0.05); key(k, 0); run(0.02); } run(1); o[n] = flush(); }
  reset(); face(0, 5); flush(); key('KeyS', 1); key('KeyE', 1); run(0.6); key('KeyE', 0); key('KeyS', 0); run(0.6); o.vena = flush();
  // Guardia, parry, daño, muerte y regreso
  reset(false); { const f = face(g.foes.findIndex(k => k.kind === 'hueco' && !k.dummy), 1.6); f.active = true; g.world.near; flush(); let pr = 0; for (let i = 0; i < 900 && !pr; i++) { run(1 / 60); if (f.state === 'wind' && f.t > 0.48 && p.state !== 'guard') key('KeyQ', 1); if (p.state === 'guard' && p.guardT > 0.4) key('KeyQ', 0); if (names.includes('[parry]')) pr = 1; } key('KeyQ', 0); o.parry = pr; p.hp = 100; p.inv = 0; for (let i = 0; i < 900 && p.hp > 99; i++) run(1 / 60); o.vida = +p.hp.toFixed(1); g.save.cp = 1; p.hp = 1; for (let i = 0; i < 1500 && !names.includes('[death]'); i++) run(1 / 60); run(3); o.vuelve = [p.state, Math.round(p.z), p.hp]; }
  return o;
}
export function retos() { v.act('new'); v.act('go'); const p = g.p, o = []; const f = () => { const q = g.foes[0]; for (const e of g.foes.slice(1)) { e.x = 200; e.homeX = 200; } if (q.dead) run(2); q.hp = q.max; q.set('idle'); q.x = q.homeX; q.z = q.homeZ; q.y = g.world.ground(q.x, q.z); q.vx = q.vy = q.vz = 0; q.launched = false; p.x = q.x; p.z = q.z + 2; p.y = g.world.ground(p.x, p.z); p.vx = p.vy = p.vz = 0; p.ground = true; p.set('idle'); inp.yaw = Math.PI; run(0.7); }; const c = s => { for (const k of s) { tap(k); run(0.26); } run(0.7); }; const L = () => o.push(g.save.lesson);
  f(); L(); tap('Space'); run(0.25); tap('Space'); run(1.2); L(); f(); c('LLLL'); L(); f(); c('LLF'); L(); f(); c('LLLF'); L(); const up = () => { f(); key('KeyK', 1); run(0.45); key('KeyK', 0); run(0.15); }; up(); run(1.2); L(); up(); tap('KeyF'); run(0.8); L(); up(); c('LLL'); L(); up(); c('LF'); run(0.5); L(); f(); key('KeyE', 1); run(2); key('KeyE', 0); run(0.4); L(); f(); p.heat = 100; key('KeyS', 1); key('KeyE', 1); run(0.5); key('KeyE', 0); key('KeyS', 0); run(0.6); L(); return o.join(' '); }
export async function fps(s = 3) { window.__hold = false; let n = 0; const t0 = performance.now(); await new Promise(r => { const f = () => { n++; performance.now() - t0 > s * 1000 ? r() : requestAnimationFrame(f); }; f(); }); window.__hold = true; return Math.round(n / s); }
/** Medidas del tacto: tirones a 144 Hz, frenada, media vuelta, giro solo de la cámara y vuelo. Conserva la partida guardada. */
export function feel() {
  const K = 'vitral.save.v2', keep = localStorage.getItem(K), o = {}, p = g.p, up = c => key(c, 0), clear = () => { reset(); for (const f of g.foes) f.x += 90; inp.yaw = Math.PI; run(0.5); }, r2 = x => +x.toFixed(2);
  st.frame = () => {}; const adv = v.advance;
  clear(); key('KeyW', 1); run(1.2); o.trote = r2(p.speed); { st.frame = () => {}; const m = []; for (let i = 0; i < 144; i++) { const x = p.x, z = p.z; adv(1 / 144); m.push(Math.hypot(p.x - x, p.z - z) * 144); } o.cuadros144 = { min: r2(Math.min(...m)), max: r2(Math.max(...m)) }; st.frame = frame; }
  const stop = () => { const x = p.x, z = p.z; let t = 0; while (p.speed > 0.2 && t < 2) { run(1 / 60); t += 1 / 60; } return { s: r2(t), m: r2(Math.hypot(p.x - x, p.z - z)) }; };
  up('KeyW'); o.frenaTrote = stop();
  clear(); key('KeyW', 1); key('ShiftLeft', 1); run(2.2); o.carrera = r2(p.speed); up('KeyW'); up('ShiftLeft'); o.frenaCarrera = stop();
  clear(); key('KeyW', 1); run(1.2); up('KeyW'); key('KeyS', 1); { let t = 0; const s = []; while (t < 1.5 && !(p.vz > 4)) { run(1 / 60); t += 1 / 60; s.push(p.speed); } o.mediaVuelta = { s: r2(t), min: r2(Math.min(...s)) }; } up('KeyS');
  clear(); key('KeyD', 1); show(3); o.camaraSola = r2((inp.yaw - Math.PI) * 57.3); up('KeyD');
  clear(); key('KeyW', 1); run(1); key('Space', 1); run(0.3); up('KeyW'); key('KeyS', 1); const a = p.vz; run(0.25); o.controlAire = r2((p.vz - a) / 0.25); up('Space'); up('KeyS');
  keep === null ? localStorage.removeItem(K) : localStorage.setItem(K, keep); return o;
}

/** Combate sin guion contra una manada real: mide daño recibido, esquivas, miembros y bajas. */
export function pack(master = false, max = 60, skill = 0.5, z = 203) {
  const K = 'vitral.save.v2', keep = localStorage.getItem(K); reset(false); g.save.master = master; g.save.lesson = 11; g.foes = g.foes.filter(f => !f.dummy); const p = g.p; p.x = window.__path(z); p.z = z + 9; p.y = g.world.ground(p.x, p.z); g.foes = g.foes.filter(f => f.dist(p) < 20); const o = { enemigos: g.foes.length, esquivas: 0, embestidas: 0, amputados: 0, bajas: 0, golpesRecibidos: 0, maxAtacando: 0 }; let T = 0, dead = 0, i = 0; const prev = new Map();
  const s = n => { for (let k = 0; k < n; k++) { g.step(1 / 60); T += 1 / 60; let at = 0; for (const f of g.foes) { if (f.state !== prev.get(f.id)) { if (f.state === 'evade') o.esquivas++; if (f.state === 'wind' && f.atk === 'lunge') o.embestidas++; prev.set(f.id, f.state); } if (f.state === 'wind' || f.state === 'hit') at++; } o.maxAtacando = Math.max(o.maxAtacando, at); for (const e of g.ev) { if (e.t === 'sever') o.amputados++; if (e.t === 'kill') o.bajas++; if (e.t === 'hurt') o.golpesRecibidos++; if (e.t === 'death') dead++; } g.ev.length = 0; } };
  while (T < max && !dead && g.targets().length) { const f = g.targets().sort((a, b) => a.dist(p) - b.dist(p))[0]; inp.yaw = Math.atan2(f.x - p.x, f.z - p.z); if (g.foes.some(q => q.state === 'wind' && q.dist(p) < 4 && q.t > 0.25) && Math.random() < skill * 0.2) { key('ShiftLeft', 1); s(2); key('ShiftLeft', 0); s(16); continue; } if (p.dist(f) > 3) { key('KeyW', 1); s(4); } else { key('KeyW', 0); const c = ['LLLL', 'LLF', 'FFF', 'LF'][i++ % 4]; for (const q of f.state === 'dazed' ? 'F' : c) { key(M[q], 1); s(3); key(M[q], 0); s(15); if (p.state === 'hurt') break; } s(4); } }
  key('KeyW', 0); keep === null ? localStorage.removeItem(K) : localStorage.setItem(K, keep); return { ...o, T: +T.toFixed(0), vida: Math.round(p.hp), muerto: dead };
}

/** Poderes, objetivo fijado y doble toque. */
export function powers() {
  const o = {}, p = g.p, ev = []; const e0 = g.emit; g.emit = function (t, ...a) { ev.push(t); return e0.call(this, t, ...a); }; const got = () => ev.splice(0).filter(t => !['swing', 'land', 'jump', 'dust', 'foeSwing', 'save', 'alert'].includes(t)).reduce((a, t) => (a[t] = (a[t] ?? 0) + 1, a), {});
  const near = (d = 3, m = false) => { reset(false); g.save.master = m; g.foes = g.foes.filter(f => f.kind === 'hueco' && !f.dummy).slice(0, 3); g.foes.forEach((f, i) => { f.x = f.homeX = (i - 1) * 1.6; f.z = f.homeZ = 250; f.y = g.world.ground(f.x, 250); f.active = true; f.attackCd = 0; }); p.x = 0; p.z = 250 + d; p.y = g.world.ground(0, p.z); p.yaw = inp.yaw = Math.PI; inp.pitch = -0.1; ev.length = 0; };
  near(5); tap('Digit2', 0.05); run(0.3); o.congela = { n: g.foes.filter(f => f.frozen > 0).length, ev: got() }; { const f = g.foes[1], h = f.hp; p.z = f.z + 2; p.x = f.x; run(0.5); tap('F'); run(0.5); o.quiebra = { dano: Math.round(h - f.hp), perdidos: f.lost.length, ev: got() }; } run(4); o.descongela = g.foes.every(f => f.frozen === 0);
  near(6); p.hp = 100; tap('Digit1', 0.05); { let cruza = 0, T = 0; for (; T < 9; T += 1 / 30) { run(1 / 30); if (g.world.walls.length && g.foes.some(f => f.z > p.z - 1.6 && Math.abs(f.x - p.x) < 2)) cruza++; if (!g.world.walls.length && T > 0.3) break; } o.muro = { dura: +T.toFixed(1), cruza, vida: Math.round(p.hp), ev: got() }; }
  near(5); tap('Digit1', 0.05); run(0.9); tap('F'); run(0.6); o.muroRoto = { quedan: g.world.walls.length, helados: g.foes.filter(f => f.frozen > 0).length };
  near(3); for (let i = 0; i < 3; i++) { tap('Digit3', 0.05); run(0.25); } run(2.2); o.danza = { ev: got(), hp: g.foes.map(f => Math.round(f.hp)), estado: p.state };
  near(7); tap('Digit4', 0.05); run(1.6); o.torbellino = { alzados: g.foes.filter(f => f.y - g.world.ground(f.x, f.z) > 1).length }; run(2.5); o.torbellino.fin = !g.vortex; o.torbellino.hp = g.foes.map(f => Math.round(f.hp)); got();
  near(8); tap('KeyT', 0.05); { const a = g.fixed; run(0.5); o.fijo = { si: !!a, mismo: g.lock === a, error: +Math.abs(Math.atan2(a.x - p.x, a.z - p.z) - inp.yaw).toFixed(2) }; a.hp = 0; a.set('dead'); run(0.1); o.fijo.siguiente = !!g.fixed && g.fixed !== a; tap('KeyT', 0.05); o.fijo.suelta = !g.fixed; }
  near(20); g.foes.length = 0; key('KeyW', 1); run(0.06); key('KeyW', 0); run(0.06); key('KeyW', 1); run(1.5); o.dobleToque = +p.speed.toFixed(1); key('KeyW', 0); run(1); key('KeyW', 1); run(1.5); o.unToque = +p.speed.toFixed(1); key('KeyW', 0); g.emit = e0; return o;
}

/** Coloca enemigos de un tipo delante de Dren. */
export function stage3(kind = 'hueco', n = 3, d = 5, m = false) {
  reset(false); g.save.master = m; const p = g.p, all = g.foes.filter(f => f.kind === kind && !f.dummy).slice(0, n); g.foes = all;
  all.forEach((f, i) => { f.x = f.homeX = (i - (n - 1) / 2) * 1.8; f.z = f.homeZ = 250; f.y = g.world.ground(f.x, 250) + (kind === 'polilla' ? 2.5 : 0); f.active = true; f.attackCd = 9; });
  p.x = 0; p.z = 250 + d; p.y = g.world.ground(0, p.z); p.yaw = inp.yaw = Math.PI; inp.pitch = -0.12; p.hp = 100; p.heat = 100; p.inv = 0; return all;
}
/** Brazo gigante, escudo y ataques enemigos. */
export function arm() {
  const o = {}, p = g.p, ev = []; const e0 = g.emit; g.emit = function (t, ...a) { ev.push(t); return e0.call(this, t, ...a); }; const got = () => ev.splice(0).reduce((a, t) => (a[t] = (a[t] ?? 0) + 1, a), {});
  const fist = (d, kind, n = 3) => { const fs = stage3(kind, n, d); ev.length = 0; key('KeyK', 1); run(1); const st = p.state; key('KeyK', 0); let top = 0, T = 0; for (; T < 5; T += 1 / 60) { run(1 / 60); top = Math.max(top, ...fs.map(f => f.y - g.world.ground(f.x, f.z))); if (T > 0.3 && p.state === 'idle') break; } const e = got(); return { st, T: +T.toFixed(2), alto: +top.toFixed(1), fuego: Math.round(p.heat), hp: fs.map(f => Math.round(f.hp)), ev: Object.fromEntries(['giant', 'grab', 'squeeze', 'crush', 'sever', 'kill'].map(k => [k, e[k] ?? 0])) }; };
  for (const d of [3, 6, 11]) o['hueco' + d] = fist(d, 'hueco'); o.coloso = fist(5, 'coloso', 1); o.polilla = fist(6, 'polilla', 1);
  stage3('hueco', 1, 3); ev.length = 0; key('KeyK', 1); run(0.32); key('KeyK', 0); run(0.5); { const e = got(); o.corto = { eleva: g.foes[0].launched || !!e.launch || !g.foes[0].ground, gigante: e.giant ?? 0, fuego: Math.round(p.heat) }; }
  stage3('hueco', 1, 3); p.heat = 20; ev.length = 0; key('KeyK', 1); run(1); key('KeyK', 0); run(0.5); { const e = got(); o.sinFuego = { aviso: e.nomana ?? 0, gigante: e.giant ?? 0 }; }
  const shield = (kx, kz, pierce) => { stage3('hueco', 1, 2); key('KeyQ', 1); run(0.8); const h = p.hp, s = p.gs, r = g.hurt(10, kx, 0, kz, g.foes[0], pierce); const q = { r, vida: Math.round(p.hp - h), aguante: Math.round(p.gs - s), st: p.state }; key('KeyQ', 0); run(1); return q; };
  o.frente = shield(0, 5, false); o.espalda = shield(0, -5, false); o.agarre = shield(0, 5, true); stage3('hueco', 1, 2); key('KeyQ', 1); run(0.8); let k = 0; while (!p.tired && k++ < 20) { p.inv = 0; g.hurt(10, 0, 0, 5, g.foes[0]); } o.roto = { golpes: k, st: p.state, vida: Math.round(p.hp) }; key('KeyQ', 0); run(1);
  for (const [kind, ks] of [['hueco', ['swipe', 'lunge', 'leap', 'spin', 'throw', 'grab']], ['coloso', ['swipe', 'lunge', 'leap', 'spin', 'throw', 'grab']], ['polilla', ['swipe', 'fan', 'dive']]]) for (const a of ks) { const d = { leap: 5.5, throw: 8, lunge: 4, fan: 7, dive: 7 }[a] ?? (kind === 'polilla' ? 7 : 2), [f] = stage3(kind, 1, d); run(0.1); f.yaw = 0; f.atk = a; f.windT = 0.6; f.set('wind'); f.chain = 0; let T = 0, h = p.hp; for (; T < 3; T += 1 / 60) { f.attackCd = 9; run(1 / 60); } o[kind[0] + ':' + a] = { dano: Math.round(h - p.hp), st: f.state }; }
  const vistos = {}; for (const kind of ['hueco', 'coloso', 'polilla']) { const c = vistos[kind] = {}, fs = stage3(kind, kind === 'coloso' ? 1 : 3, 7), was = new Map(); fs.forEach(f => f.attackCd = 0); for (let T = 0; T < 45; T += 1 / 30) { p.hp = 100; if (T % 6 > 3) { p.x = Math.sin(T) * 6; } run(1 / 30); for (const f of fs) { if (f.state === 'wind' && was.get(f) !== 'wind') c[f.atk] = (c[f.atk] ?? 0) + 1; was.set(f, f.state); } } } o.vistos = vistos; g.emit = e0; return o;
}

/** Colapso del suelo: hondura, cierre y que nadie quede bajo tierra. */
export function pit() {
  const p = g.p, w = g.world, fs = stage3('hueco', 3, 5), G = () => w.ground(cx, cz); key('KeyK', 1); run(0.9); const form = +p.form.toFixed(2), brazo = +p.arm.toFixed(2); key('KeyK', 0); let k = 0; while (!w.craters.length && k++ < 400) run(1 / 60); const c = w.craters[0], cx = c.x, cz = c.z; c.t = 0; const y0 = G(); run(1.8); const hondo = +(y0 - G()).toFixed(2); let bajo = 0; p.x = cx; p.z = cz; p.y = G(); for (let i = 0; i < 420; i++) { run(1 / 30); for (const a of [p, ...g.foes]) if (!a.dead && a.y < w.ground(a.x, a.z) - 0.25) bajo++; } return { form, brazo, hondo, final: +(y0 - G()).toFixed(3), quedan: w.craters.length, bajo, pie: +(p.y - w.ground(p.x, p.z)).toFixed(2), formaFin: p.form };
}

/** Cadenas nuevas y remate de 30 golpes contra enemigos vivos. */
export function chains(m = false, full = false) {
  const o = {}, p = g.p, e0 = g.emit; let sw = [], hits = 0, end = 0; g.emit = function (t, ...a) { if (t === 'swing') sw.push(a[3].id); if (t === 'stormHit') hits++; if (t === 'stormEnd') end++; return e0.call(this, t, ...a); };
  const play = (s, kind, n) => { const fs = stage3(kind, n, 2.4, m); p.energy = 0; sw = []; hits = end = 0; const best0 = g.combo.n; for (const c of s) { if (full) p.energy = 100; tap(c); let k = 0; while (k++ < 60 && !(p.state === 'move' && p.t > p.mv.cancel + 0.02) && p.state !== 'storm') run(1 / 60); } let T = 0, top = 0; while (T < 9 && (p.state === 'storm' || T < 1)) { run(1 / 60); T += 1 / 60; top = Math.max(top, g.combo.n); } return { s: sw.join(' '), rafaga: hits + end, n: top, T: +T.toFixed(1), hp: fs.map(f => Math.round(f.hp)), st: p.state, en: Math.round(p.energy), crater: g.world.craters.length }; };
  for (const [k, n] of [['hueco', 1], ['hueco', 3], ['coloso', 1]]) o['30:' + k + n] = play('LLLLFLLF', k, n);
  for (const s of ['LFLF', 'LFLLF', 'LLFLF', 'LLLFLF', 'FLLF', 'FFLLF', 'FFFLF']) o[s] = play(s, 'coloso', 1).s; g.emit = e0; return o;
}

/** Coloca al espadachín frente a Dren. */
export function duel(d = 6, m = false) { reset(false); g.save.master = m; g.save.duel = false; const p = g.p, f = g.foes.find(q => q.kind === 'espadachin'); g.foes = [f]; f.x = f.homeX = 0; f.z = f.homeZ = 250; f.y = g.world.ground(0, 250); f.active = true; f.attackCd = 0.5; p.x = 0; p.z = 250 + d; p.y = g.world.ground(0, p.z); p.yaw = inp.yaw = Math.PI; inp.pitch = -0.12; p.hp = 100; p.heat = 100; p.inv = 0; return f; }
/** Observa qué ataques usa un tipo durante un rato y cuánto daño hace a un jugador que pasea. */
export function watch(kind, n = 1, secs = 60, m = false) { const fs = kind === 'espadachin' ? [duel(6, m)] : stage3(kind, n, 7, m), p = g.p, c = {}, was = new Map(); let hurt = 0; fs.forEach(f => f.attackCd = 0); const e0 = g.emit; g.emit = function (k, ...a) { if (k === 'hurt') hurt += a[3].dmg; if (['mineBoom', 'ash', 'ward', 'stance', 'duelRage'].includes(k)) c[k] = (c[k] ?? 0) + 1; return e0.call(this, k, ...a); }; for (let T = 0; T < secs; T += 1 / 60) { p.hp = 100; if (T > secs / 2) for (const f of fs) if (f.kind === 'espadachin' && !f.rage) f.hp = f.max * 0.45; if (T % 6 > 3) { p.x = Math.sin(T) * 6; } run(1 / 60); g.ev.length = 0; for (const f of fs) { if (f.state === 'wind' && was.get(f) !== 'wind') c[f.atk] = (c[f.atk] ?? 0) + 1; was.set(f, f.state); } } g.emit = e0; return { ...c, dano: Math.round(hurt), malos: fs.filter(f => !isFinite(f.x + f.y) || f.y < g.world.ground(f.x, f.z) - 0.4).length }; }
/** Pelea completa contra el espadachín con un jugador torpe. */
export function duelFight(m = false, max = 180) { const f = duel(5, m), p = g.p; let T = 0, i = 0, wait = 0, hurt = 0; const e0 = g.emit; g.emit = function (k, ...a) { if (k === 'hurt') hurt += a[3].dmg; return e0.call(this, k, ...a); }; const seq = 'LLLFLLF'; while (T < max && !f.dead) { if (p.hp < 25) p.hp = 100; if (f.state === 'dazed' && p.dist(f) < 3) { tap('F'); T += 0.05; } else if (f.state === 'stance') { } else if ((wait -= 1 / 60) <= 0) { if (p.dist(f) > 3) { inp.yaw = Math.atan2(f.x - p.x, f.z - p.z); key('KeyW', 1); } else { key('KeyW', 0); tap(seq[i++ % seq.length]); wait = 0.2; } } run(1 / 60); g.ev.length = 0; T += 1 / 60; } key('KeyW', 0); g.emit = e0; return { muerto: f.dead, T: Math.round(T), dano: Math.round(hurt), hp: Math.round(f.hp) }; }

/** Frenadas y media vuelta: distancia, tiempo e inclinación. */
export function turns() { const p = g.p, o = {}, up = () => { for (const k of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft']) key(k, 0); }, go = s => { up(); stage3('hueco', 1, 20); g.foes = []; inp.yaw = Math.PI; run(0.3); key('KeyW', 1); if (s) key('ShiftLeft', 1); run(1.6); };
  const stop = () => { up(); const x = p.x, z = p.z, v = p.speed; let T = 0, b = 0; while (p.speed > 0.2 && T < 3) { run(1 / 60); T += 1 / 60; b = Math.max(b, p.brake); } run(0.6); return { v: +v.toFixed(1), T: +T.toFixed(2), m: +Math.hypot(p.x - x, p.z - z).toFixed(2), pose: +b.toFixed(2), fin: +p.brake.toFixed(2) }; };
  go(false); o.trote = stop(); go(true); o.sprint = stop(); go(true); { const z = p.z; up(); key('KeyS', 1); let T = 0, b = 0; while (p.vz < 4 && T < 3) { run(1 / 60); T += 1 / 60; b = Math.max(b, p.brake); } o.vuelta = { T: +T.toFixed(2), sigue: +(z - p.z).toFixed(2), pose: +b.toFixed(2) }; }
  go(true); { key('KeyD', 1); key('KeyW', 0); let m = 0; for (let i = 0; i < 40; i++) { run(1 / 60); m = Math.max(m, Math.abs(p.lean)); } o.curva = { lean: +m.toFixed(2), v: +p.speed.toFixed(1) }; } up(); run(0.5); return o; }
