// Golpes. Tiempos en segundos, distancias en metros, arco = medio ángulo en grados.
export interface Move { name: string; dur: number; on: [number, number]; reach: number; arc: number; y0: number; y1: number; dmg: number; kf: number; ky: number; stun: number; cancel: number; step: number; lift?: number; fire?: boolean; heavy?: boolean; vac?: number }
const m = (name: string, dur: number, on: [number, number], reach: number, arc: number, dmg: number, kf: number, ky: number, stun: number, cancel: number, step: number, x: Partial<Move> = {}): Move => ({ name, dur, on, reach, arc, y0: -0.8, y1: 2.6, dmg, kf, ky, stun, cancel, step, ...x });

export const MOVES = {
  l1: m('Corte', 0.46, [0.12, 0.2], 2.5, 75, 6, 2, 0, 0.6, 0.23, 3.4),
  l2: m('Revés', 0.46, [0.12, 0.2], 2.5, 80, 7, 2, 0, 0.6, 0.23, 3),
  l3: m('Gancho', 0.46, [0.12, 0.2], 2.4, 70, 8, 2, 0, 0.65, 0.23, 3),
  l4: m('Cuatro Cortes', 0.72, [0.2, 0.36], 3.3, 180, 17, 10, 5, 0.8, 0.45, 3, { heavy: true, fire: true }),
  h1: m('Martillo', 0.66, [0.24, 0.32], 2.7, 60, 14, 5, 0, 0.75, 0.38, 3.4, { heavy: true }),
  h2: m('Doble Martillo', 0.62, [0.2, 0.3], 2.7, 80, 16, 5, 0, 0.8, 0.36, 3.2, { heavy: true }),
  h4: m('Martillo del Horno', 0.95, [0.36, 0.46], 4, 180, 28, 9, 9, 1, 0.62, 3, { heavy: true, fire: true }),
  sweep: m('Media Luna', 0.62, [0.17, 0.32], 3.2, 150, 13, 4, 7.5, 0.9, 0.36, 2.6, { heavy: true, y1: 1.6 }),
  h3: m('Tres Cortes', 0.7, [0.2, 0.32], 3, 90, 20, 13, 4.5, 0.9, 0.4, 4, { heavy: true, fire: true }),
  burst: m('Soplo del Horno', 0.85, [0.28, 0.42], 5, 180, 26, 11, 8, 1.1, 0.55, 1, { heavy: true, fire: true }),
  rush: m('Embestida', 0.56, [0.12, 0.3], 2.8, 70, 14, 7, 0, 0.8, 0.32, 7, { heavy: true }),
  launch: m('Colmillo Solar', 0.6, [0.12, 0.3], 2.6, 90, 12, 0.6, 13.5, 1.8, 0.28, 3, { lift: 10.5, heavy: true, fire: true, y1: 3.6 }),
  launchX: m('Colmillo Solar EX', 0.62, [0.08, 0.34], 3.2, 130, 21, 0.6, 15.5, 2, 0.28, 4, { lift: 12, heavy: true, fire: true, y1: 4.4 }),
  a1: m('Esquirla', 0.36, [0.08, 0.17], 2.7, 100, 7, 1.2, 4.2, 1, 0.18, 3, { y0: -1.6 }),
  a2: m('Esquirla doble', 0.36, [0.08, 0.17], 2.7, 100, 7, 1.2, 4.2, 1, 0.18, 3, { y0: -1.6 }),
  a3: m('Lluvia de Esquirlas', 0.52, [0.12, 0.28], 3, 180, 13, 1.5, 9, 1.3, 0.3, 3, { fire: true, heavy: true, y0: -1.8 }),
  ah: m('Tajo Aéreo', 0.5, [0.14, 0.26], 3, 90, 14, 9, 3.5, 1, 0.32, 3, { heavy: true, y0: -1.6 }),
  dive: m('Caída del Horno', 9, [0.02, 9], 2.2, 130, 15, 1, -28, 1.4, 9, 0, { heavy: true, fire: true, y0: -2.2, y1: 2 }),
  trail: m('Rastro Ardiente', 0.6, [9, 9], 0, 0, 12, 2, 7, 0.9, 0.3, 0, { fire: true }),
  claw: m('Garra del Horno', 0.85, [0.16, 0.3], 2.8, 70, 26, -7, 9.5, 1.2, 0.6, 6, { heavy: true, fire: true }),
  vein: m('Vena Subterránea', 0.42, [9, 9], 0, 0, 20, 0, 13, 1.5, 0.2, 0, { fire: true }),
} as const satisfies Record<string, Move>;
export type MoveId = keyof typeof MOVES;

/** Árbol de combos en tierra. L = clic izquierdo, F = clic derecho. */
export const TREE: Record<string, MoveId> = { L: 'l1', LL: 'l2', LLL: 'l3', LLLL: 'l4', LF: 'sweep', LLF: 'h3', LLLF: 'burst', F: 'h1', FF: 'h2', FFF: 'h4', FL: 'l2', FLF: 'sweep', FFL: 'l3', FFLF: 'burst' };
export const AIR: Record<string, MoveId> = { L: 'a1', LL: 'a2', LLL: 'a3', F: 'ah', LF: 'dive', LLF: 'dive', LLLF: 'dive', FF: 'dive' };

/** [nombre, comando, efecto, grupo] */
export const MOVE_LIST: [string, string, string, string][] = [
  ['Cuatro Cortes', 'L L L L', 'Cadena rápida con giro final', 'Tierra'], ['Media Luna', 'L F', 'Barrido que levanta a los de alrededor', 'Tierra'], ['Tres Cortes', 'L L F', 'Estocada que los manda lejos', 'Tierra'], ['Soplo del Horno', 'L L L F', 'Explosión de fuego en círculo', 'Tierra'], ['Martillo del Horno', 'F F F', 'Tres golpes pesados; el último quiebra el suelo', 'Tierra'], ['Embestida', 'Correr + L', 'Entrada rápida desde lejos', 'Tierra'],
  ['Colmillo Solar', 'Mantener F', 'Eleva al rival y subes con él', 'Aire'], ['Hilo de Vidrio', 'Tecla F', 'Te lanza hacia el rival apuntado; 3 por combo', 'Aire'], ['Lluvia de Esquirlas', 'En el aire: L L L', 'Combo aéreo que vuelve a elevar', 'Aire'], ['Caída del Horno', 'En el aire: L F', 'Lo estrella contra el suelo', 'Aire'],
  ['Fuego Vivo', 'Mantener E', 'El fuego va a donde apunta la mira', 'Fuego'], ['Vena Subterránea', 'S + E, soltar', 'Fuego bajo tierra que estalla', 'Fuego'], ['Mil Vitrales', 'R', 'Súper con la energía llena', 'Fuego'],
  ['Rastro Ardiente', 'S, W + L', 'Ola de fuego que sigue la mira', 'Maestro'], ['Garra del Horno', 'S, S + F', 'Agarre que rompe la guardia', 'Maestro'], ['Colmillo Solar EX', 'W, S, W + F', 'Más daño y más altura', 'Maestro'], ['Obra Final', 'F junto al aturdido (Maestro: S, W + F)', 'Remate: lo vuelve vidrio y lo rompe', 'Maestro'],
];
/** Retos del inicio. `ok` se compara con los eventos del juego. */
export const LESSONS: { text: string; keys: string; ok: string; n?: number }[] = [
  { text: 'Corre hacia los Huecos de práctica', keys: 'W A S D', ok: 'near' },
  { text: 'Doble salto', keys: 'Espacio, Espacio', ok: 'jump2' },
  { text: 'Cuatro Cortes', keys: 'L L L L', ok: 'hit:l4' },
  { text: 'Tres Cortes', keys: 'L L F', ok: 'hit:h3' },
  { text: 'Soplo del Horno', keys: 'L L L F', ok: 'hit:burst' },
  { text: 'Eleva con Colmillo Solar', keys: 'Mantén F', ok: 'hit:launch' },
  { text: 'Eleva y persigue con el Hilo', keys: 'Mantén F, tecla F', ok: 'arrive' },
  { text: 'Combo aéreo completo', keys: 'En el aire: L L L', ok: 'hit:a3' },
  { text: 'Estréllalo contra el suelo', keys: 'En el aire: L F', ok: 'hit:dive' },
  { text: 'Dirige el fuego con la mira', keys: 'Mantén E', ok: 'hit:fire', n: 5 },
  { text: 'Fuego bajo tierra', keys: 'S + E, suelta E', ok: 'hit:vein' },
];
