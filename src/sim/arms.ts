// Brazos de Dren: cada uno cambia el color, la cadencia, los combos y la técnica del remate. Suben de nivel usándolos.
import type { Kind } from './actor';
import type { Game } from './game';
import { MOVES, TREE, type Move, type MoveId } from './moves';
import { blade } from './piper';

export type ArmId = 'horno' | 'eco' | 'filo' | 'coloso' | 'alba';
export type MatId = 'flauta' | 'acero' | 'placa' | 'corazon';
export const MATS: Record<MatId, { name: string; from: string }> = { flauta: { name: 'Hueso de flauta', from: 'El Silbido del Diablo' }, acero: { name: 'Acero callado', from: 'Ireno Vass' }, placa: { name: 'Placa de coloso', from: 'los Colosos' }, corazon: { name: 'Corazón de escoria', from: 'la Madre Escoria' } };
/** swap cambia cada golpe común por el del brazo; techs son las técnicas que se abren con los niveles 2 y 3. */
export interface Arm { id: ArmId; name: string; col: number; text: string; art: string; artText: string; mat?: MatId; need: number; dmg: number; pace: number; reach: number; swap: Partial<Record<MoveId, MoveId>>; techs: [MoveId, string][] }
/** Orden que ejecuta la técnica de cada nivel: la misma en todos los brazos. */
export const TECH_SEQ = ['LLF', 'FFF'];
export const ARMS: Arm[] = [
  { id: 'horno', name: 'Brazo del Horno', col: 0x35f2d0, need: 0, dmg: 1, pace: 1, reach: 0, swap: {}, text: 'Vidrio negro. Equilibrado en todo.', art: 'Esquirlas vivas', artText: 'El tercer golpe ligero lanza esquirlas en abanico.',
    techs: [['hfan', 'Tres cortes que además disparan cinco vidrios en abanico'], ['hcrown', 'Martillo con tres anillos de fuego, cada uno más ancho']] },
  { id: 'eco', name: 'Brazo de Eco', col: 0xa45cff, mat: 'flauta', need: 1, dmg: 0.92, pace: 0.84, reach: 0.1, swap: { l1: 'z1', l2: 'z2', l3: 'z3', l4: 'z4', h1: 'znote', h2: 'zblink', h4: 'z4', sweep: 'z4', h3: 'zblink', burst: 'znote', mill: 'z4', anvil: 'zblink', streak: 'zblink', cross: 'z3', e1: 'z1', e2: 'z2' }, text: 'Garras de hueso. Muchos golpes rápidos y aparece a la espalda del rival.', art: 'Silbido propio', artText: 'El tercer golpe ligero lanza por el suelo la espada del silbido.',
    techs: [['zecho', 'Un golpe que se repite solo dos veces'], ['zrequiem', 'Seis fantasmas rodean al rival y estallan en tres silbidos']] },
  { id: 'filo', name: 'Brazo de Filo', col: 0xff3a2a, mat: 'acero', need: 1, dmg: 1.04, pace: 0.94, reach: 0.5, swap: { l1: 'f1', l2: 'f2', l3: 'f3', l4: 'f4', h1: 'fdraw', h2: 'fstep', h4: 'f4', sweep: 'f4', h3: 'fstep', burst: 'f4', mill: 'f4', anvil: 'fdraw', streak: 'fstep', cross: 'fdraw', e1: 'f1', e2: 'f2' }, text: 'Una hoja que sale del antebrazo. Llega lejos y atraviesa a los rivales.', art: 'Tajo callado', artText: 'El tercer golpe ligero suelta un corte recto que atraviesa a todos los que haya delante.',
    techs: [['ffan', 'Tres cortes que se abren en abanico, a casi siete metros'], ['fhundred', 'Cortes invisibles alrededor; un silencio, y caen todos a la vez']] },
  { id: 'coloso', name: 'Brazo de Coloso', col: 0x5fb4ff, mat: 'placa', need: 1, dmg: 1.3, pace: 1.14, reach: 0.2, swap: { l1: 'c1', l2: 'c2', l3: 'cclap', l4: 'c4', h1: 'cram', h2: 'cstomp', h4: 'c4', sweep: 'cstomp', h3: 'cram', burst: 'cstomp', mill: 'cclap', anvil: 'c4', streak: 'cram', cross: 'cclap', e1: 'c1', e2: 'c2' }, text: 'Puño de piedra. Lento, pero cada golpe pesa y rompe guardias.', art: 'Pisada de coloso', artText: 'El tercer golpe ligero hunde el suelo y levanta a los que te rodean.',
    techs: [['crift', 'El suelo se abre en línea recta y lanza al aire a la fila entera'], ['cmeteor', 'Salta y cae como una roca: tres ondas de choque']] },
  { id: 'alba', name: 'Brazo del Alba', col: 0xffb030, mat: 'corazon', need: 1, dmg: 1.12, pace: 0.96, reach: 0.2, swap: { l1: 's1', l2: 'sbolt', l3: 's3', l4: 's4', h1: 'slance', h2: 'sburst', h4: 'sburst', sweep: 's3', h3: 'slance', burst: 'sburst', mill: 's3', anvil: 's4', streak: 'slance', cross: 's3', e1: 's1', e2: 'sbolt' }, text: 'Fuego limpio del Gran Horno. Pelea de cerca y de lejos; todo quema.', art: 'Amanecer', artText: 'El tercer golpe ligero estalla en luz y te devuelve algo de vida por cada rival alcanzado.',
    techs: [['srain', 'Seis ascuas caen del cielo sobre los rivales cercanos'], ['snoon', 'Un sol pequeño los atrae, los quema y estalla; te cura']] },
];
/** Golpes acertados que pide cada nivel del brazo. */
export const ARM_XP = [0, 50, 150];
const DROPS: Partial<Record<Kind, MatId>> = { silbido: 'flauta', espadachin: 'acero', coloso: 'placa', madre: 'corazon' };

export const armOf = (g: Game) => ARMS.find(a => a.id === g.save.arm) ?? ARMS[0];
export const hasArm = (g: Game, id: ArmId) => id === 'horno' || g.training || !!g.save.arms?.includes(id);
export const armXp = (g: Game, id: ArmId) => g.save.armXp?.[id] ?? 0;
export const armLevel = (g: Game, id = armOf(g).id) => g.training ? 3 : ARM_XP.filter(x => armXp(g, id) >= x).length;
export const mats = (g: Game, m: MatId) => g.save.mats?.[m] ?? 0;
const trees = new Map<string, Record<string, MoveId>>();
/** Árbol de combos de un brazo a cierto nivel. */
export function treeOf(a: Arm, lv: number) { const key = a.id + lv; let r = trees.get(key); if (!r) { r = {}; for (const [s, m] of Object.entries(TREE)) r[s] = a.swap[m] ?? m; TECH_SEQ.forEach((s, i) => { if (lv >= i + 2) r![s] = a.techs[i][0]; }); trees.set(key, r); } return r; }
export const armTree = (g: Game) => treeOf(armOf(g), armLevel(g));
const cache = new Map<string, Move>();
/** El mismo golpe con la cadencia, el alcance y la fuerza del brazo puesto. */
export function armMove(g: Game, id: MoveId): Move {
  const m: Move = MOVES[id], a = armOf(g), lv = armLevel(g); if (!m.dmg || m.on[0] > 5 || (a.id === 'horno' && lv === 1)) return m; const key = a.id + lv + id; let r = cache.get(key);
  if (!r) { const q = m.on[1] < 5 ? a.pace : 1; cache.set(key, r = { ...m, dmg: m.dmg * a.dmg * (1 + (lv - 1) * 0.1), reach: m.reach && m.reach + a.reach, dur: m.dur * q, on: [m.on[0] * q, m.on[1] * q], cancel: m.cancel * q, stun: a.id === 'coloso' ? m.stun * 1.2 : m.stun, fire: m.fire || a.id === 'alba', heavy: m.heavy || (a.id === 'coloso' && m.dmg > 7) }); }
  return r;
}
/** Cambio pedido desde el teclado o la rueda; entra en cuanto el cuerpo lo permite, también a mitad de un combo. */
export function swapStep(g: Game, d: number) {
  const p = g.p, q = g.swap; g.swapCd = Math.max(0, g.swapCd - d); if (!q) return; if ((q.t -= d) <= 0) { g.swap = null; return; } if (!['idle', 'land', 'guard', 'move', 'dodge', 'hurt'].includes(p.state) || p.dead) return; g.swap = null;
  const l = ARMS.filter(a => hasArm(g, a.id)), i = l.findIndex(a => a.id === armOf(g).id), id = q.id === 'next' ? l[(i + 1) % l.length].id : q.id === 'prev' ? l[(i + l.length - 1) % l.length].id : q.id;
  if (l.length < 2 && (q.id === 'next' || q.id === 'prev')) { g.emit('armNone'); return; }
  if (!hasArm(g, id)) { if (!forge(g, id)) g.emit('armLack', 0, 0, 0, { id }); return; } if (!equip(g, id)) return;
  if (g.swapCd <= 0 && p.ground && g.combo.n > 0 && ['idle', 'land', 'move'].includes(p.state) && g.near(5).length) { g.swapCd = 3; g.begin('relevo', ''); p.inv = Math.max(p.inv, 0.2); }
}
export function equip(g: Game, id: ArmId) { if (!hasArm(g, id) || armOf(g).id === id) return false; g.save.arm = id; g.p.seq = ''; g.store(); g.emit('arm', g.p.x, g.p.y + 1.2, g.p.z, { id }); return true; }
export function forge(g: Game, id: ArmId) { const a = ARMS.find(q => q.id === id)!; if (hasArm(g, id) || !a.mat || mats(g, a.mat) < a.need) return false; g.save.mats = { ...g.save.mats, [a.mat]: mats(g, a.mat) - a.need }; g.save.arms = [...(g.save.arms ?? []), id]; g.store(); equip(g, id); return true; }
/** Material que suelta un enemigo; con la Obra Final, los colosos dejan el doble. */
export function loot(g: Game, kind: Kind, x: number, y: number, z: number) { const m = DROPS[kind]; if (!m || g.training) return; const n = kind === 'coloso' && g.p.state === 'finish' ? 2 : 1; g.save.mats = { ...g.save.mats, [m]: mats(g, m) + n }; g.store(); g.emit('loot', x, y, z, { m, n }); }
/** Experiencia del brazo: solo cuentan los golpes que aciertan. */
export function train(g: Game, n: number) { if (g.training) return; const id = armOf(g).id, a = armLevel(g); g.save.armXp = { ...g.save.armXp, [id]: armXp(g, id) + n }; if (armLevel(g) > a) { g.store(); g.emit('armUp', g.p.x, g.p.y + 1.2, g.p.z, { id, n: a + 1 }); } }

/** Técnica del brazo: sale con el tercer golpe ligero seguido. */
export function art(g: Game) {
  const p = g.p, a = armOf(g), k = armLevel(g), X = p.x + p.fx * 1.2, Z = p.z + p.fz * 1.2, y = p.y + 1.1, near = (x: number, z: number, r: number) => g.targets().filter(f => Math.hypot(f.x - x, f.z - z) < r + f.w / 2 && Math.abs(f.y - p.y) < 3.5); g.emit('art', X, y, Z, { id: a.id, k, yaw: p.yaw, name: a.art });
  if (a.id === 'horno') { const n = 1 + k * 2; for (let i = 0; i < n; i++) { const q = p.yaw + (i - (n - 1) / 2) * 0.17; g.shots.push({ kind: 'orb', x: X, y, z: Z, vx: Math.sin(q) * 21, vy: 0.4, vz: Math.cos(q) * 21, t: 0, life: 0.55, dmg: 7, mine: true, art: true, r: 0 }); } }
  else if (a.id === 'eco') { for (let i = 0; i < k; i++) { const q = p.yaw + (i - (k - 1) / 2) * 0.3; blade(g, null, X, Z, Math.sin(q), Math.cos(q), 27, true, 15).life = 0.55; } }
  else if (a.id === 'filo') { const L = 5 + k * 1.3, x0 = p.x, z0 = p.z, fx = p.fx, fz = p.fz, cut = () => { for (const f of g.targets()) { const dx = f.x - x0, dz = f.z - z0, al = dx * fx + dz * fz; if (al > -0.5 && al < L + f.w / 2 && Math.abs(dx * fz - dz * fx) < 1 + f.w / 2 && Math.abs(f.y - p.y) < 3) g.hit(f, { dmg: 12 + k * 3, kf: 3, ky: 0, stun: 0.7, id: 'artFilo', heavy: true }); } g.emit('artFilo', x0 + fx * L / 2, y, z0 + fz * L / 2, { yaw: p.yaw, L }); }; cut(); if (k > 2) g.timers.push({ t: 0.2, f: cut }); }
  else if (a.id === 'coloso') { const r = 3 + k * 0.7; g.emit('quake', X, p.y, Z, { k: 0.5 + k * 0.2 }); for (const f of near(X, Z, r)) g.hit(f, { dmg: 9 + k * 4, kf: 2, ky: 8, stun: 1.1, id: 'artColoso', heavy: true }); }
  else { const x = p.x + p.fx * 2, z = p.z + p.fz * 2, r = 2.3 + k * 0.5, l = near(x, z, r); g.emit('artAlba', x, y, z, { r }); for (const f of l) { f.burn = 1.5; g.hit(f, { dmg: 11 + k * 4, kf: 5, ky: 4.5, stun: 1, id: 'artAlba', heavy: true, fire: true }); } p.hp = Math.min(100, p.hp + l.length * k); }
}
