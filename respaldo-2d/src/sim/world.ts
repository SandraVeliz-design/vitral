// Mapa continuo. Sin dependencias gráficas: solo formas y colisiones.
export interface Plat { x0: number; y0: number; x1: number; y1: number; kind: 'rock' | 'brick' | 'glass' | 'wood'; life?: number; boom?: boolean }
type Pt = [number, number];

const SURF: Pt[] = [[-160, 30], [-141, 30], [-140, 0], [-60, 0], [-59, 30], [-21, 30], [-20, 0.5], [20, 0], [45, 2], [70, 1], [95, 5],
  [120, 4], [150, 8], [180, 7], [210, 10], [240, 8], [265, 14], [300, 12], [340, 15], [370, 11], [400, 14], [430, 14], [440, 18],
  [475, 18], [485, 13], [530, 13], [540, 19], [572, 19], [580, 16], [597, 16], [600, 40], [620, 48], [960, 48]];
interface Cave { a: number; b: number; floor: Pt[]; ceil: Pt[] }
const CAVES: Cave[] = [
  { a: 300, b: 768,
    floor: [[300, -16], [340, -18], [400, -15], [450, -19], [520, -17], [560, -20], [600, -22], [650, -19], [700, -24], [740, -21], [768, -22]],
    ceil: [[300, -9], [340, -6], [400, -5], [450, -9], [520, -4], [560, -8], [600, -10], [650, -5], [700, -9], [740, -10], [768, -12]] },
  { a: 768, b: 890, floor: [[768, -22], [890, -22]], ceil: [[768, -12], [790, 2], [840, 6], [890, -2]] },
];
export const SHAFTS = [{ a: 316, b: 324, y: -12 }, { a: 586, b: 594, y: -14 }];
export const BOTTOM = -44;
export const ARENA = { a: 806, b: 884, y: -22 };
export const LANTERNS: Pt[] = [[8, 0], [172, 0], [306, 0], [412, 0], [578, 0], [640, -20], [790, -22]];
export const FRAGMENTS: Pt[] = [[62, 9.5], [140, 15.5], [258, 24], [350, 24.5], [310, -14.5], [505, 26], [556, 30], [470, -16.5]];
export const ANCHORS: Pt[] = [[108, 12], [225, 19], [322, 23], [458, 27], [508, 22], [620, -10], [668, -9], [718, -13]];
export const ZONES = ['Costa de Sal', 'Bosque de Ceniza', 'Ruinas de Oriel', 'Venas Profundas', 'Horno Menor', 'Sala de Combate'];

function curve(p: Pt[], x: number): number {
  if (x <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (x <= p[i][0]) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i];
    const k = (x - x0) / (x1 - x0);
    return y0 + (y1 - y0) * (0.5 - Math.cos(k * Math.PI) / 2);
  }
  return p[p.length - 1][1];
}
const bump = (x: number) => Math.sin(x * 0.55) * 0.18 + Math.sin(x * 0.23 + 2) * 0.22 + Math.sin(x * 1.3) * 0.05;

export class World {
  plats: Plat[] = [];
  glass: Plat[] = [];
  seal = false; // arena cerrada
  constructor() {
    const add = (x: number, y: number, w: number, kind: Plat['kind']) => this.plats.push({ x0: x - w / 2, y0: y, x1: x + w / 2, y1: y, kind });
    for (const [x, y, w] of [[36, 4, 5], [44, 7, 4], [54, 7, 6], [62, 8.6, 4], [82, 5.5, 5], [102, 8.5, 5], [128, 8, 5], [134, 11.4, 5], [141, 14.4, 5]]) add(x, y, w, 'rock');
    for (const [x, y, w] of [[205, 13.4, 5], [214, 16.5, 5], [226, 14, 6], [244, 13, 5], [251, 16.5, 5], [258, 20, 5], [258, 23, 3.5], [274, 18, 5], [335, 18.4, 5], [343, 21, 5], [350, 23.4, 4], [362, 17, 6], [384, 16, 6]]) add(x, y, w, 'wood');
    for (const [x, y, w] of [[432, 18.5, 6], [446, 21.8, 7], [458, 23.5, 7], [470, 21.5, 6], [484, 18.2, 6], [495, 17.2, 7], [505, 20.8, 7], [505, 24.6, 6], [516, 17.2, 7], [528, 17.5, 5], [548, 22.6, 7], [556, 26, 7], [556, 29, 4], [565, 22.6, 6]]) add(x, y, w, 'brick');
    for (const [x, y, w] of [[372, -12.5, 6], [382, -10, 5], [424, -13, 6], [470, -17.6 + 3, 6], [500, -13.5, 6], [536, -14.4, 6], [630, -17, 6], [640, -14, 6], [676, -17.5, 6], [690, -16, 5], [712, -19.5, 6], [724, -17, 6]]) add(x, y, w, 'rock');
    for (const [x, y, w] of [[816, -18.2, 7], [874, -18.2, 7], [-118, 3.6, 6], [-108, 6.8, 6], [-80, 4, 7]]) add(x, y, w, 'brick');
    add(320, this.surf(315), 8.6, 'wood'); // puente: S + salto para bajar
    for (const s of SHAFTS) {
      const top = this.surf(s.a - 1);
      let i = 0;
      for (let y = s.y - 1.5; y < top - 0.5; y += 3.1, i++) add(i % 2 ? s.a + 1.5 : s.b - 1.5, y, 3, 'rock');
    }
  }
  surf(x: number) {
    const f = Math.max(0, Math.min(1, (x + 10) / 20)) * Math.max(0, Math.min(1, (596 - x) / 20));
    return curve(SURF, x) + bump(x) * f;
  }
  /** Tramos de aire [suelo, techo] de una columna, de abajo hacia arriba. */
  air(x: number): Pt[] {
    const r: Pt[] = [];
    const s = this.surf(x);
    for (const c of CAVES) if (x >= c.a && x < c.b) {
      const n = c.a === 300 ? 1 : 0;
      r.push([curve(c.floor, x) + bump(x) * n, curve(c.ceil, x) + bump(x * 1.7) * 1.5]);
    }
    for (const h of SHAFTS) if (x >= h.a && x < h.b) { const c = r[r.length - 1]; if (c) c[1] = 1000; }
    if (!r.length || r[r.length - 1][1] < 999) r.push([s, 1000]);
    return r;
  }
  solid(x: number, y: number) {
    if (this.seal && y < 0 && (x < ARENA.a || x > ARENA.b)) return true;
    for (const [a, b] of this.air(x)) if (y >= a && y <= b) return false;
    return true;
  }
  ground(x: number, yMax: number) {
    let g = -1000;
    for (const [a] of this.air(x)) if (a <= yMax) g = Math.max(g, a);
    return g;
  }
  /** Suelo o plataforma más alta por debajo de yMax. */
  floor(x: number, yMax: number, plats = true) {
    let g = this.ground(x, yMax);
    if (plats) for (const l of [this.plats, this.glass]) for (const p of l) if (x >= p.x0 && x <= p.x1) {
      const y = p.x1 === p.x0 ? p.y0 : p.y0 + (p.y1 - p.y0) * (x - p.x0) / (p.x1 - p.x0);
      if (y <= yMax && y > g) g = y;
    }
    return g;
  }
  zone(x: number, y: number) {
    if (x < -20) return 5;
    if (y < this.surf(x) - 4) return x >= 766 ? 4 : 3;
    return x < 180 ? 0 : x < 400 ? 1 : 2;
  }
}
