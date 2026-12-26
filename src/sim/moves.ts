// Golpes. Tiempos en segundos, distancias en metros, arco = medio ángulo en grados.
export interface Move { name: string; dur: number; on: [number, number]; reach: number; arc: number; y0: number; y1: number; dmg: number; kf: number; ky: number; stun: number; cancel: number; step: number; lift?: number; fire?: boolean; heavy?: boolean; vac?: number; multi?: number }
const m = (name: string, dur: number, on: [number, number], reach: number, arc: number, dmg: number, kf: number, ky: number, stun: number, cancel: number, step: number, x: Partial<Move> = {}): Move => ({ name, dur, on, reach, arc, y0: -0.8, y1: 2.6, dmg, kf, ky, stun, cancel, step, ...x });

export const MOVES = {
  l1: m('Corte', 0.46, [0.12, 0.2], 2.5, 75, 6, 2, 0, 0.6, 0.23, 3.4),
  l2: m('Revés', 0.46, [0.12, 0.2], 2.5, 80, 7, 2, 0, 0.6, 0.23, 3),
  l3: m('Gancho', 0.46, [0.12, 0.2], 2.4, 70, 8, 2, 0, 0.65, 0.23, 3),
  l4: m('Cuatro Cortes', 0.72, [0.2, 0.36], 3.3, 180, 17, 4, 0, 1.1, 0.42, 3, { heavy: true, fire: true }),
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
  d1: m('Danza Arismandi', 0.42, [0.1, 0.22], 2.8, 110, 10, 2, 0, 0.8, 0.2, 5, { fire: true }),
  d2: m('Danza: segunda garra', 0.42, [0.1, 0.22], 2.8, 120, 12, 2, 0, 0.9, 0.2, 5, { fire: true }),
  d3: m('Danza: zarpa ascendente', 0.6, [0.12, 0.28], 3, 120, 16, 1, 0, 1.4, 0.45, 5, { fire: true, heavy: true }),
  mill: m('Molino de Vidrio', 0.64, [0.12, 0.34], 3.1, 180, 13, 2, 0, 1, 0.36, 3.4, { heavy: true }),
  streak: m('Estela', 0.5, [0.08, 0.26], 2.8, 80, 12, 3, 0, 1, 0.27, 8, { fire: true }),
  anvil: m('Yunque del Horno', 0.85, [0.3, 0.42], 4.2, 180, 27, 7, 9, 1.2, 0.55, 3, { heavy: true, fire: true }),
  cross: m('Colmillo Cruzado', 0.6, [0.16, 0.28], 3.2, 120, 14, -3, 0, 1.2, 0.34, 4, { heavy: true }),
  e1: m('Ascua', 0.4, [0.09, 0.18], 2.9, 100, 7, 1, 0, 1, 0.2, 4, { fire: true }),
  e2: m('Doble Ascua', 0.42, [0.09, 0.18], 2.9, 100, 8, 1, 0, 1.3, 0.2, 4, { fire: true }),
  gsweep: m('Barrido desde el suelo', 0.5, [0.1, 0.32], 2.9, 180, 11, 2, 6.5, 0.9, 0.3, 0, { heavy: true, y1: 1.2 }),
  gburst: m('Soplo rasante', 0.7, [0.18, 0.32], 4.2, 180, 18, 11, 6, 1, 0.5, 0, { heavy: true, fire: true }),
  gclaw: m('Zarpazo ascendente', 0.6, [0.1, 0.3], 3, 110, 15, 0.8, 12.5, 1.6, 0.28, 3, { lift: 9.4, heavy: true, fire: true, y1: 3.4 }),
  gslide: m('Deslizamiento', 0.85, [0, 0.85], 1.5, 75, 9, 3, 6, 0.9, 0.3, 0, { y1: 1.2 }),
  relevo: m('Relevo', 0.5, [0.1, 0.28], 3.6, 180, 12, 5, 0, 1, 0.28, 4, { heavy: true }),
  hfan: m('Vidriera', 0.72, [0.2, 0.32], 3, 90, 20, 11, 4.5, 0.9, 0.42, 4, { heavy: true, fire: true }),
  hcrown: m('Corona del Horno', 1, [0.36, 0.46], 4, 180, 28, 7, 8, 1, 0.66, 3, { heavy: true, fire: true }),
  z1: m('Zarpa', 0.4, [0.09, 0.18], 2.5, 80, 6, 1, 0, 0.7, 0.19, 4),
  z2: m('Zarpa cruzada', 0.44, [0.1, 0.24], 2.6, 100, 5, 1, 0, 0.8, 0.22, 4, { multi: 0.08 }),
  z3: m('Dentellada', 0.44, [0.09, 0.26], 2.7, 90, 5, 1, 0, 0.9, 0.24, 6, { multi: 0.08 }),
  z4: m('Remolino de garras', 0.72, [0.12, 0.46], 3.1, 180, 5, 1.5, 0, 1, 0.44, 5, { multi: 0.08 }),
  znote: m('Nota grave', 0.62, [0.2, 0.22], 0, 0, 12, 9, 0, 0.9, 0.36, 1, { heavy: true }),
  zblink: m('Paso de eco', 0.56, [0.12, 0.28], 2.9, 120, 14, 2, 0, 1, 0.3, 2, { heavy: true }),
  zecho: m('Eco doble', 0.66, [0.14, 0.26], 2.9, 120, 13, 1, 0, 1.1, 0.4, 5, { heavy: true }),
  zrequiem: m('Réquiem', 1.05, [0.26, 0.36], 2.8, 180, 24, 0, 0, 1.4, 0.7, 2, { heavy: true }),
  f1: m('Tajo largo', 0.46, [0.12, 0.2], 2.9, 95, 7, 2, 0, 0.65, 0.24, 3.4),
  f2: m('Tajo de vuelta', 0.46, [0.12, 0.2], 2.9, 95, 7, 2, 0, 0.65, 0.24, 3.4),
  f3: m('Estocada', 0.48, [0.13, 0.22], 4.1, 28, 12, 5, 0, 0.9, 0.27, 6),
  f4: m('Siega', 0.66, [0.16, 0.34], 3.5, 180, 15, 4, 5, 0.9, 0.38, 2.6, { heavy: true }),
  fdraw: m('Desenvaine', 0.62, [0.22, 0.3], 3.6, 55, 16, 4, 0, 0.9, 0.36, 4, { heavy: true }),
  fstep: m('Paso callado', 0.6, [0.14, 0.16], 0, 0, 17, 1, 0, 1.1, 0.34, 0, { heavy: true }),
  ffan: m('Abanico de hojas', 0.7, [0.18, 0.26], 0, 0, 24, 3, 0, 0.9, 0.42, 1, { heavy: true }),
  fhundred: m('Cien hojas', 1.15, [0.24, 0.28], 0, 0, 34, 0, 0, 1, 0.92, 0, { heavy: true }),
  c1: m('Directo de piedra', 0.5, [0.16, 0.25], 2.6, 60, 8, 5, 0, 0.7, 0.28, 3.4),
  c2: m('Gancho de cantera', 0.54, [0.16, 0.26], 2.6, 80, 10, 2, 5.5, 0.9, 0.3, 3),
  cclap: m('Palmada', 0.6, [0.2, 0.22], 0, 0, 13, 9, 0, 1.2, 0.36, 1, { heavy: true }),
  c4: m('Mazazo', 0.86, [0.32, 0.42], 3.6, 130, 22, 4, -14, 1.2, 0.56, 3, { heavy: true }),
  cram: m('Ariete', 0.66, [0.2, 0.34], 2.9, 70, 15, 11, 0, 0.9, 0.4, 7, { heavy: true }),
  cstomp: m('Pisotón', 0.7, [0.24, 0.26], 0, 0, 15, 2, 6.5, 1, 0.42, 0, { heavy: true }),
  crift: m('Grieta', 0.86, [0.3, 0.32], 0, 0, 22, 0, 9, 1.2, 0.56, 0, { heavy: true }),
  cmeteor: m('Caída de coloso', 1.15, [0.5, 0.52], 0, 0, 38, 5, 10, 1.3, 0.8, 5, { heavy: true }),
  s1: m('Chispa', 0.4, [0.09, 0.18], 2.7, 80, 7, 1, 0, 0.7, 0.2, 4, { fire: true }),
  sbolt: m('Llamarada', 0.44, [0.1, 0.2], 2.6, 70, 6, 2, 0, 0.8, 0.22, 2, { fire: true }),
  s3: m('Rueda de fuego', 0.56, [0.12, 0.34], 3, 180, 6, 1, 0, 0.9, 0.32, 4, { fire: true, multi: 0.1 }),
  s4: m('Sol naciente', 0.72, [0.2, 0.34], 3.4, 180, 17, 2, 9.5, 1.3, 0.42, 3, { heavy: true, fire: true, y1: 3.6 }),
  slance: m('Lanza de luz', 0.64, [0.2, 0.22], 0, 0, 14, 5, 0, 0.9, 0.38, 0, { heavy: true, fire: true }),
  sburst: m('Estallido', 0.66, [0.2, 0.32], 3.6, 180, 16, 8, 4.5, 0.9, 0.38, 1, { heavy: true, fire: true }),
  srain: m('Lluvia de ascuas', 0.72, [0.2, 0.22], 0, 0, 20, 1, 4, 0.9, 0.42, 0, { heavy: true, fire: true }),
  snoon: m('Mediodía', 0.95, [0.36, 0.38], 0, 0, 34, 0, 0, 1, 0.6, 0, { heavy: true, fire: true }),
  storm: m('Treinta Brasas', 0.6, [9, 9], 0, 0, 0, 0, 0, 0, 0.5, 0, { fire: true }),
  wall: m('Ramas de Vidrio', 0.5, [9, 9], 0, 0, 0, 0, 0, 0, 0.28, 0),
  frost: m('Aliento de Escarcha', 0.6, [9, 9], 0, 0, 0, 0, 0, 0, 0.35, 0),
  vortex: m('Torbellino del Horno', 0.55, [9, 9], 0, 0, 0, 0, 0, 0, 0.3, 0, { fire: true }),
} as const satisfies Record<string, Move>;
/** Poderes de las teclas 1 a 5: nombre corto y espera en segundos. */
export const POWERS = [{ name: 'Ramas', cd: 7 }, { name: 'Escarcha', cd: 6 }, { name: 'Danza', cd: 3.5 }, { name: 'Torbellino', cd: 11 }, { name: 'Cuchilla', cd: 9 }] as const;
export type MoveId = keyof typeof MOVES;

/** Árbol de combos en tierra. L = clic izquierdo, F = clic derecho. */
export const TREE: Record<string, MoveId> = { L: 'l1', LL: 'l2', LLL: 'l3', LLLL: 'l4', LF: 'sweep', LLF: 'h3', LLLF: 'burst', F: 'h1', FF: 'h2', FFF: 'h4', FL: 'l2', FLF: 'sweep', FFL: 'l3', FFLF: 'burst',
  LFL: 'mill', LFLF: 'anvil', LFLL: 'streak', LFLLF: 'h3', LLFL: 'streak', LLFLF: 'anvil', LLLFL: 'streak', LLLFLF: 'h4', FLL: 'mill', FLLF: 'anvil', FFLL: 'mill', FFLLF: 'h4', FFFL: 'streak', FFFLF: 'anvil',
  LLLLF: 'cross', LLLLFL: 'e1', LLLLFLL: 'e2', LLLLFLLF: 'storm' };
/** Cadena larga: al completarla, el remate sale solo. Golpes por tanda; con el estallido suman 30. */
export const CHAIN = 'LLLLFLLF', STORM: readonly number[] = [3, 5, 8, 13], STORM60: readonly number[] = [3, 5, 8, 13, 13, 17]; // 59 y el estallido
export const AIR: Record<string, MoveId> = { L: 'a1', LL: 'a2', LLL: 'a3', F: 'ah', LF: 'dive', LLF: 'dive', LLLF: 'dive', FF: 'dive' };

/** [nombre, comando, efecto, grupo] */
export const MOVE_LIST: [string, string, string, string][] = [
  ['Cuatro Cortes', 'L L L L', 'Cadena rápida con giro final', 'Tierra'], ['Media Luna', 'L F', 'Barrido que levanta y puede arrancar una pierna', 'Tierra'], ['Tres Cortes', 'L L F', 'Estocada que los manda lejos', 'Tierra'], ['Soplo del Horno', 'L L L F', 'Explosión de fuego en círculo', 'Tierra'], ['Martillo del Horno', 'F F F', 'Tres golpes pesados; arrancan brazos a un rival herido', 'Tierra'], ['Treinta Brasas', 'L L L L F L L F', 'La cadena maestra: al completarla, treinta golpes salen solos', 'Tierra'],
  ['Sesenta Brasas', 'L L L L F L L F', 'La misma cadena con la energía llena: sesenta golpes, los últimos en el aire, y el suelo colapsa', 'Tierra'],
  ['Molino de Vidrio', 'L F L', 'Giro completo que golpea a todos', 'Tierra'], ['Yunque del Horno', 'L F L F, o L L F L F', 'Mazazo que levanta a todo el grupo', 'Tierra'], ['Estela', 'L L F L', 'Alcanza de un salto al que acabas de lanzar', 'Tierra'], ['Persecución Solar', 'L L L F L F', 'Soplo, Estela y Martillo del Horno', 'Tierra'], ['Molino pesado', 'F F L L F', 'Dos martillos, molino y remate de fuego', 'Tierra'], ['Embestida', 'Correr + L', 'Entrada rápida desde lejos', 'Tierra'],
  ['Luna de Vidrio', 'Mantener L y soltar', 'Corte de espada de 360 grados que parte por la cintura a los que te rodean. Más carga: dos vueltas y más alcance', 'Tierra'], ['Puño del Horno', 'Cargar F y soltar', 'El brazo crece 5 metros, atrapa al rival y lo aplasta; si ya está herido, lo revienta. A colosos, duelista y jefa los golpea fuerte sin matarlos de golpe. Gasta casi todo el fuego', 'Tierra'],
  ['Colmillo Solar', 'Mantener F un instante y soltar', 'Eleva al rival y subes con él', 'Aire'], ['Hilo de Vidrio', 'Tecla F', 'Te lanza hacia el rival apuntado; 3 por combo', 'Aire'], ['Lluvia de Esquirlas', 'En el aire: L L L', 'Combo aéreo que vuelve a elevar', 'Aire'], ['Caída del Horno', 'En el aire: L F', 'Lo estrella contra el suelo', 'Aire'],
  ['Ramas de Vidrio', '1', 'Muro que frena enemigos y disparos; un golpe fuerte lo estalla y congela', 'Poderes'], ['Aliento de Escarcha', '2', 'Congela a los que tienes delante; un golpe fuerte los quiebra', 'Poderes'], ['Danza Arismandi', '3 3 3', 'Tres garras en avance; si la última conecta, atrapa al rival y lo hace estallar', 'Poderes'], ['Torbellino del Horno', '4', 'Remolino que sigue la mira, atrae y levanta a todos', 'Poderes'], ['Filo de Tres Cortes', '5', 'Una cuchilla de vidrio atraviesa la fila de enemigos; un instante después caen partidos en tres. También en el aire', 'Poderes'],
  ['Deslizarse', 'Corriendo: Z', 'Pasa por debajo de los disparos y derriba a quien toques. Encadena con L, F o Espacio', 'Suelo'], ['Tirarse al suelo', 'Quieto: Z', 'Te agachas hasta el suelo para atacar desde ahí; al moverte, te levantas', 'Suelo'], ['Barrido desde el suelo', 'En el suelo: L', 'Giro bajo que tumba a los que te rodean; hasta cuatro seguidos', 'Suelo'], ['Zarpazo ascendente', 'En el suelo: F', 'Te levantas con un zarpazo que eleva al rival', 'Suelo'], ['Soplo rasante', 'En el suelo: E', 'Fuego en círculo que los aparta; gasta 30 de fuego', 'Suelo'], ['Levantarse', 'En el suelo: Espacio o Shift', 'De un salto o rodando. En plena caída, Espacio te endereza antes de tocar el suelo', 'Suelo'],
  ['Cambiar de brazo', 'G', 'Pasa al siguiente brazo sin parar de pelear; también con la rueda del ratón. Mantén G para elegir: el tiempo se ralentiza', 'Movimiento'], ['Relevo', 'Cambiar de brazo en pleno combo', 'El brazo nuevo entra con un golpe en círculo; espera de 3 segundos', 'Movimiento'], ['Mapa', 'M', 'Abre el mapa del mundo', 'Movimiento'],
  ['Cubrirse', 'Mantener Q', 'Escudo que frena golpes de frente; justo a tiempo, devuelve el ataque, también la espada de El Silbido del Diablo. El agarre rojo lo atraviesa', 'Movimiento'], ['Fijar objetivo', 'Tecla X o rueda', 'La cámara y los ataques siguen a ese rival', 'Movimiento'], ['Aliento del Horno', 'Tecla T', 'Gasta 40 de energía y te cura mientras no te golpeen', 'Movimiento'], ['Correr', 'W W', 'Doble toque en cualquier dirección, sin soltar el segundo', 'Movimiento'],
  ['Fuego Vivo', 'Mantener E', 'El fuego va a donde apunta la mira', 'Fuego'], ['Vena Subterránea', 'S + E, soltar', 'Fuego bajo tierra que estalla', 'Fuego'], ['Súper combo final', 'R', 'Con la energía llena: doce cortes, los reúne en el aire y los despedaza', 'Fuego'],
  ['Rastro Ardiente', 'S, W + L', 'Ola de fuego que sigue la mira', 'Maestro'], ['Garra del Horno', 'S, S + F', 'Agarre que rompe la guardia', 'Maestro'], ['Colmillo Solar EX', 'W, S, W + F', 'Más daño y más altura', 'Maestro'], ['Obra Final', 'F junto al aturdido (Maestro: S, W + F)', 'Remate distinto para cada enemigo: hueco, polilla, coloso, lancero, brasero, duelista, El Silbido y Madre Escoria', 'Maestro'],
];
/** Retos del inicio. `ok` se compara con los eventos del juego. */
/** Vida, ancho y alto de cada enemigo. */
export const FOES = { hueco: [0.8, 1.83, 100], polilla: [1, 1, 50], coloso: [1.7, 3.1, 240], lancero: [0.8, 1.9, 120], brasero: [0.8, 1.83, 85], espadachin: [0.8, 1.95, 540], silbido: [0.8, 2.1, 460] } as const;
export const LESSONS: { text: string; keys: string; ok: string; n?: number }[] = [
  { text: 'Corre hacia los Huecos de práctica', keys: 'W A S D', ok: 'near' },
  { text: 'Doble salto', keys: 'Espacio, Espacio', ok: 'jump2' },
  { text: 'Cuatro Cortes', keys: 'L L L L', ok: 'hit:l4' },
  { text: 'Tres Cortes', keys: 'L L F', ok: 'hit:h3' },
  { text: 'Soplo del Horno', keys: 'L L L F', ok: 'hit:burst' },
  { text: 'Eleva con Colmillo Solar', keys: 'Mantén F un instante y suelta', ok: 'hit:launch' },
  { text: 'Eleva y persigue con el Hilo', keys: 'Mantén F, suelta, tecla F', ok: 'arrive' },
  { text: 'Combo aéreo completo', keys: 'En el aire: L L L', ok: 'hit:a3' },
  { text: 'Estréllalo contra el suelo', keys: 'En el aire: L F', ok: 'hit:dive' },
  { text: 'Dirige el fuego con la mira', keys: 'Mantén E', ok: 'hit:fire', n: 5 },
  { text: 'Fuego bajo tierra', keys: 'S + E, suelta E', ok: 'hit:vein' },
];
