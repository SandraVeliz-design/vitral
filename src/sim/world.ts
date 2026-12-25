// Mundo abierto 3D: relieve, obstáculos y colisiones. Sin dependencias gráficas. Norte = -z.
export const CELL = 2, X0 = -260, Z0 = -340, NX = 261, NZ = 341;
export const ARENA = { x: 0, z: -268, r: 36, y: 2 };
export const ZONES = ['Costa de Sal', 'Bosque de Ceniza', 'Ruinas de Oriel', 'Venas Profundas', 'Horno Menor'];
export interface Obs { k: 'b' | 'c'; x: number; z: number; hx: number; hz: number; y0: number; y1: number; tag: 'tree' | 'rock' | 'wall' | 'slab' | 'pillar'; s: number; rot: number; hard?: boolean }
/** Obra dañada: aguante restante y medidas originales. */
export interface Broken { hp: number; max: number; y0: number; y1: number }
export interface Glass { x: number; y: number; z: number; life: number; boom: boolean }

/** Suelo hundido por el Puño del Horno: cede, aguanta y vuelve a cerrarse. */
export interface Crater { x: number; z: number; r: number; depth: number; t: number; life: number; fell: boolean; seed: number }
export const sunk = (c: Crater) => { const a = Math.max(0, Math.min(1, (c.t - 0.02) / 0.3)); return (1 - (1 - a) ** 3) * smooth(c.life, c.life - 2, c.t); };
/** Tramo del muro de ramas de vidrio. */
export interface Wall { x: number; y: number; z: number; r: number; h: number; t: number; life: number; hp: number; rot: number }
/** Árbol tocado por un ataque: tiembla, queda ladeado o cae hacia fuera del impacto. */
export interface Struck { o: Obs; a: number; t: number; hp: number; fell: boolean; landed: boolean; end: number }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const hash = (x: number, z: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x: number, z: number) {
  const a = Math.floor(x), b = Math.floor(z), u = x - a, v = z - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return lerp(lerp(hash(a, b), hash(a + 1, b), s), lerp(hash(a, b + 1), hash(a + 1, b + 1), s), t) * 2 - 1;
}
const fbm = (x: number, z: number) => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1) * 0.28 + noise(x * 4.3, z * 4.3 + 3) * 0.17;
type Pt = [number, number];
const curve = (p: Pt[], x: number) => { if (x <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (x <= p[i][0]) return lerp(p[i - 1][1], p[i][1], smooth(p[i - 1][0], p[i][0], x)); return p[p.length - 1][1]; };
/** Centro del camino principal para cada z. */
export const path = (z: number) => Math.sin(z * 0.018) * 34 * smooth(-225, -170, z) * (1 - 0.6 * smooth(200, 290, z));
const BASE: Pt[] = [[-340, 22], [-200, 22], [-60, 17], [80, 15], [110, 13], [200, 8], [255, 3], [292, 0.9], [306, -1.6], [340, -7]];
const AMP: Pt[] = [[-340, 8], [-70, 8], [-40, 2], [80, 2], [115, 9], [210, 7], [270, 2.4], [300, 0.7]];
const GORGE: Pt[] = [[-240, 2], [-95, 3], [-42, 16]];

function raw(x: number, z: number) {
  const dp = Math.abs(x - path(z)), near = smooth(5, 32, dp), d = fbm(x * 0.09, z * 0.09);
  let h = curve(BASE, z) + fbm(x * 0.013 + 3, z * 0.013) * curve(AMP, z) * 1.7 * lerp(0.35, 1, near) + d * lerp(0.35, 1.1, near);
  const e = Math.max(0, Math.abs(x) - 190 - fbm(z * 0.02, 5) * 16) / 38;
  h += e * e * 34 * smooth(312, 270, z) + Math.max(0, -z - 318) * 1.4;
  const r = Math.hypot(x - ARENA.x, z - ARENA.z);
  if (r < 95) { const c = r < 39 ? ARENA.y + d * 0.12 : lerp(ARENA.y, 34 + d * 5, smooth(39, 64, r)); h = lerp(c, h, smooth(62, 95, r)); }
  if (z < -40 && z > -240) {
    const w = 12 + noise(z * 0.05, 1) * 4, k = smooth(w, w + 11, dp + d * 3);
    h = lerp(Math.min(curve(GORGE, z) + d * 0.5, h), h + smooth(-42, -80, z) * 9 * k, k);
  }
  return h;
}
let seed = 11; const rs = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const rr = (a: number, b: number) => a + rs() * (b - a);
export const START = { x: path(284), z: 284 };
export const LANTERNS: Pt[] = [[path(280) + 4, 280], [path(196) + 5, 196], [path(92) - 5, 92], [path(10) + 5, 10], [path(-62) + 4, -62], [path(-150) - 5, -150], [5, -222]];
const NONE: Obs[] = [];
/** Ángulo de un árbol tocado respecto a la vertical: cede despacio y acelera como un péndulo invertido. */
export const lean = (s: Struck) => s.landed ? s.end - 0.07 * Math.exp(-5 * s.t) * Math.abs(Math.sin(s.t * 9)) : s.fell ? Math.min(s.end, 0.06 * Math.exp(2.4 * s.t)) : 0.05 * Math.min(1, s.t * 6) + 0.05 * Math.exp(-3 * s.t) * Math.sin(s.t * 22);

export class World {
  h = new Float32Array(NX * NZ);
  obs: Obs[] = []; glass: Glass[] = []; walls: Wall[] = []; craters: Crater[] = []; struck: Struck[] = []; broken = new Map<Obs, Broken>(); brokenV = 0; seal = false;
  anchors: { x: number; y: number; z: number }[] = []; frags: { x: number; y: number; z: number }[] = [];
  private grid = new Map<number, Obs[]>();
  constructor() {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) this.h[j * NX + i] = raw(X0 + i * CELL, Z0 + j * CELL);
    this.build();
    for (const o of this.obs) this.cells(o, k => { const a = this.grid.get(k); if (a) a.push(o); else this.grid.set(k, [o]); });
  }
  private cells(o: Obs, f: (k: number) => void) { for (let i = Math.floor((o.x - o.hx - 1) / 8); i <= Math.floor((o.x + o.hx + 1) / 8); i++) for (let j = Math.floor((o.z - o.hz - 1) / 8); j <= Math.floor((o.z + o.hz + 1) / 8); j++) f(i * 10007 + j); }
  /** Daña los árboles cercanos al tramo (x0,z0)-(x1,z1). Devuelve los que acaban de recibir el golpe. */
  blast(x0: number, z0: number, x1: number, z1: number, r: number, power: number) {
    const out: Struck[] = [], seen = new Set<Obs>(), dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    for (let i = Math.floor((Math.min(x0, x1) - r) / 8); i <= Math.floor((Math.max(x0, x1) + r) / 8); i++) for (let j = Math.floor((Math.min(z0, z1) - r) / 8); j <= Math.floor((Math.max(z0, z1) + r) / 8); j++) for (const o of this.grid.get(i * 10007 + j) ?? NONE) if (o.tag === 'tree') seen.add(o);
    for (const o of seen) {
      const k = l2 ? Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.z - z0) * dz) / l2)) : 0, ax = o.x - x0 - dx * k, az = o.z - z0 - dz * k, l = Math.max(0, Math.hypot(ax, az) - o.hx); if (l > r) continue;
      let s = this.struck.find(q => q.o === o); if (!s) this.struck.push(s = { o, a: 0, t: 0, hp: 0.6 + o.s * 0.4, fell: false, landed: false, end: 1.5 });
      s.a = Math.atan2(ax, az); s.t = 0; s.hp -= power * (1 - 0.5 * l / r); out.push(s);
      if (s.hp <= 0) { const L = 11 * o.s, y = this.ground(o.x, o.z); s.fell = true; s.end = Math.PI / 2 - Math.atan((this.ground(o.x + Math.sin(s.a) * L, o.z + Math.cos(s.a) * L) - y) / L); this.cells(o, c => { const g = this.grid.get(c); if (g) this.grid.set(c, g.filter(q => q !== o)); }); }
    }
    return out;
  }
  /** Avanza las caídas y devuelve los troncos que acaban de tocar el suelo. */
  topple(d: number) { const out: Struck[] = []; for (const s of this.struck) { s.t += d; if (s.fell && !s.landed && lean(s) >= s.end) { s.landed = true; s.t = 0; out.push(s); } } return out; }
  /** Rompe muros, columnas y losas cercanos al tramo: bajan de altura con el daño hasta quedar en escombros. */
  smash(x0: number, z0: number, x1: number, z1: number, r: number, power: number) {
    const out: { o: Obs; from: number; to: number }[] = [], seen = new Set<Obs>(), dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    for (let i = Math.floor((Math.min(x0, x1) - r) / 8); i <= Math.floor((Math.max(x0, x1) + r) / 8); i++) for (let j = Math.floor((Math.min(z0, z1) - r) / 8); j <= Math.floor((Math.max(z0, z1) + r) / 8); j++) for (const o of this.grid.get(i * 10007 + j) ?? NONE) if (o.tag !== 'tree' && o.tag !== 'rock' && !o.hard) seen.add(o);
    const drop = (o: Obs, pw: number) => {
      let b = this.broken.get(o); const max = o.tag === 'slab' ? 0.8 : 1.5; if (!b) this.broken.set(o, b = { hp: max, max, y0: o.y0, y1: o.y1 }); if (b.hp <= 0) return; b.hp -= pw; const g = this.ground(o.x, o.z), from = o.y1; this.brokenV++;
      if (o.tag === 'slab') { if (b.hp > 0) return; out.push({ o, from: o.y1, to: o.y1 - 0.4 }); o.y0 = o.y1 = g - 4; return; }
      o.y1 = Math.min(from, Math.max(g + 0.32, g + (b.y1 - g) * Math.max(0, b.hp / max))); out.push({ o, from, to: o.y1 });
    };
    for (const o of seen) { const k = l2 ? Math.max(0, Math.min(1, ((o.x - x0) * dx + (o.z - z0) * dz) / l2)) : 0, px = x0 + dx * k, pz = z0 + dz * k, l = o.k === 'c' ? Math.max(0, Math.hypot(px - o.x, pz - o.z) - o.hx) : Math.hypot(px - Math.max(o.x - o.hx, Math.min(o.x + o.hx, px)), pz - Math.max(o.z - o.hz, Math.min(o.z + o.hz, pz))); if (l < r) drop(o, power * (1 - 0.5 * l / r)); }
    for (const q of [...out]) if (q.o.tag === 'wall') for (const s of this.near(q.o.x, q.o.z)) if (s.tag === 'slab' && !s.hard && q.to < s.y0 && this.inside(s, q.o.x, q.o.z, 1.6)) drop(s, 9); // sin muro, el techo se viene abajo
    return out;
  }
  /** Vuelve a levantar el bosque y las ruinas al empezar una partida. */
  regrow() { for (const [o, b] of this.broken) { o.y0 = b.y0; o.y1 = b.y1; } if (this.broken.size) this.brokenV++; this.broken.clear(); for (const s of this.struck) if (s.fell) this.cells(s.o, c => { const g = this.grid.get(c); if (g) g.push(s.o); else this.grid.set(c, [s.o]); }); this.struck = []; }
  ground(x: number, z: number) {
    const u = Math.max(0, Math.min(NX - 1.001, (x - X0) / CELL)), v = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / CELL)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * NX + i, h = this.h;
    const y = a + b <= 1 ? h[k] + (h[k + 1] - h[k]) * a + (h[k + NX] - h[k]) * b : h[k + NX + 1] + (h[k + NX] - h[k + NX + 1]) * (1 - a) + (h[k + 1] - h[k + NX + 1]) * (1 - b);
    return this.craters.length ? y - this.dig(x, z) : y;
  }
  /** Metros que ha cedido el suelo en un punto. */
  dig(x: number, z: number) { let d = 0; for (const c of this.craters) { const l = Math.hypot(x - c.x, z - c.z); if (l < c.r) d = Math.max(d, c.depth * sunk(c) * (1 - smooth(c.r * 0.35, c.r, l))); } return d; }
  near(x: number, z: number) { return this.grid.get(Math.floor(x / 8) * 10007 + Math.floor(z / 8)) ?? NONE; }
  inside(o: Obs, x: number, z: number, pad = 0) { return o.k === 'c' ? Math.hypot(x - o.x, z - o.z) < o.hx + pad : Math.abs(x - o.x) < o.hx + pad && Math.abs(z - o.z) < o.hz + pad; }
  floor(x: number, z: number, yMax: number) {
    let g = this.ground(x, z);
    for (const o of this.near(x, z)) if (o.y1 <= yMax && o.y1 > g && this.inside(o, x, z, 0.12)) g = o.y1;
    for (const o of this.glass) if (o.y <= yMax && o.y > g && Math.hypot(x - o.x, z - o.z) < 0.95) g = o.y;
    for (const o of this.walls) if (o.y + o.h <= yMax && o.y + o.h > g && Math.hypot(x - o.x, z - o.z) < o.r) g = o.y + o.h;
    return g;
  }
  wallAt(x: number, y: number, z: number, pad = 0) { return this.walls.find(o => y < o.y + o.h && y > o.y - 1 && Math.hypot(x - o.x, z - o.z) < o.r + pad); }
  /** ¿Hay un tramo de muro entre dos puntos? */
  shielded(x0: number, z0: number, x1: number, z1: number) { const dx = x1 - x0, dz = z1 - z0, l = dx * dx + dz * dz || 1; return this.walls.some(o => { const k = ((o.x - x0) * dx + (o.z - z0) * dz) / l; return k > 0 && k < 1 && Math.hypot(x0 + dx * k - o.x, z0 + dz * k - o.z) < o.r; }); }
  ceil(x: number, z: number, y0: number, y1: number) { return this.near(x, z).some(o => o.y0 >= y0 - 0.05 && o.y0 < y1 && this.inside(o, x, z)); }
  solid(x: number, y: number, z: number) { return y < this.ground(x, z) || this.near(x, z).some(o => y > o.y0 && y < o.y1 && this.inside(o, x, z)); }
  /** Saca un cuerpo circular de los obstáculos cercanos. */
  push(a: { x: number; y: number; z: number; w: number; h: number }) {
    const r = a.w / 2;
    for (const o of this.near(a.x, a.z)) {
      if (a.y > o.y1 - 0.5 || a.y + a.h < o.y0) continue;
      if (o.k === 'c') { const dx = a.x - o.x, dz = a.z - o.z, l = Math.hypot(dx, dz) || 0.01, m = o.hx + r; if (l < m) { a.x = o.x + dx / l * m; a.z = o.z + dz / l * m; } continue; }
      const cx = Math.max(o.x - o.hx, Math.min(o.x + o.hx, a.x)), cz = Math.max(o.z - o.hz, Math.min(o.z + o.hz, a.z)), dx = a.x - cx, dz = a.z - cz, l = Math.hypot(dx, dz);
      if (l > r) continue;
      if (l > 0.001) { a.x = cx + dx / l * r; a.z = cz + dz / l * r; }
      else { const px = o.hx + r - Math.abs(a.x - o.x), pz = o.hz + r - Math.abs(a.z - o.z); if (px < pz) a.x += Math.sign(a.x - o.x) * px; else a.z += Math.sign(a.z - o.z) * pz; }
    }
    for (const o of this.walls) { if (a.y > o.y + o.h - 0.4) continue; const dx = a.x - o.x, dz = a.z - o.z, l = Math.hypot(dx, dz) || 0.01, m = o.r + r; if (l < m) { a.x = o.x + dx / l * m; a.z = o.z + dz / l * m; } }
    if (this.seal) { const dx = a.x - ARENA.x, dz = a.z - ARENA.z, l = Math.hypot(dx, dz); if (l > ARENA.r) { a.x = ARENA.x + dx / l * ARENA.r; a.z = ARENA.z + dz / l * ARENA.r; } }
    a.x = Math.max(X0 + 6, Math.min(-X0 - 6, a.x)); a.z = Math.max(Z0 + 6, Math.min(306, a.z));
  }
  zone(x: number, z: number) { return z > 222 ? 0 : z > 88 ? 1 : z > -48 ? 2 : z < -225 || Math.hypot(x - ARENA.x, z - ARENA.z) < 56 ? 4 : 3; }

  private build() {
    const g = (x: number, z: number) => this.ground(x, z);
    const free = (x: number, z: number, r: number) => Math.abs(x - path(z)) > r && !LANTERNS.some(l => Math.hypot(l[0] - x, l[1] - z) < 5);
    const cyl = (x: number, z: number, r: number, y0: number, y1: number, tag: Obs['tag'], s = 1) => this.obs.push({ k: 'c', x, z, hx: r, hz: r, y0, y1, tag, s, rot: rs() * 6.28 });
    const box = (x: number, z: number, hx: number, hz: number, y0: number, y1: number, tag: Obs['tag'] = 'wall') => { // los muros largos se levantan por paños para poder romperlos por partes
      const long = tag === 'wall' && Math.min(hx, hz) < 1, L = Math.max(hx, hz), n = long ? Math.max(1, Math.round(L * 2 / 2.4)) : 1, X = hx > hz; for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * 2 * L - L; this.obs.push({ k: 'b', x: n > 1 && X ? x + s : x, z: n > 1 && !X ? z + s : z, hx: X ? hx / n : hx, hz: X ? hz : hz / n, y0, y1, tag, s: 1, rot: 0 }); }
    };
    const frag = (x: number, z: number, y = g(x, z) + 1.4) => this.frags.push({ x, y, z });
    // Bosque
    for (let i = 0; i < 1500; i++) {
      const z = rr(94, 232), x = rr(-215, 215);
      if (!free(x, z, 6 + rs() * 5) || this.obs.some(o => Math.abs(o.x - x) < 3.4 && Math.abs(o.z - z) < 3.4)) continue;
      const s = rr(0.7, 1.35), y = g(x, z); cyl(x, z, 0.42 * s, y - 1, y + 17 * s, 'tree', s);
    }
    // Rocas
    for (let i = 0; i < 620; i++) {
      const z = rr(-222, 302), x = rr(-220, 220), zn = this.zone(x, z);
      if (zn === 4 || (zn === 2 && rs() < 0.75) || !free(x, z, 7) || (zn === 3 && Math.abs(x - path(z)) > 30)) continue;
      const s = rs() < 0.12 ? rr(2.6, 5.5) : rr(0.5, 1.9), y = g(x, z); cyl(x, z, s * 0.86, y - s, y + s * 0.62, 'rock', s);
    }
    // Escaleras de roca con un fragmento en lo alto
    const steps = (x: number, z: number, n: number, dy: number) => {
      let y = g(x, z), a = rs() * 6;
      for (let i = 0; i < n; i++) { y += dy; a += 0.95; const px = x + Math.cos(a) * 4, pz = z + Math.sin(a) * 4; cyl(px, pz, 1.7, Math.min(g(px, pz) - 1, y - 2), y, 'pillar'); if (i === n - 1) frag(px, pz, y + 1.3); }
    };
    steps(path(250) - 24, 250, 5, 1.7); steps(path(150) + 30, 150, 6, 1.7); steps(path(-120) - 9, -120, 5, 1.7); steps(path(-190) + 9, -190, 4, 1.7);
    // Ruinas: casas rotas alrededor de la avenida
    for (let gx = -5; gx <= 5; gx++) for (let gz = 0; gz < 6; gz++) {
      const x = gx * 21 + rr(-2, 2), z = 72 - gz * 21 + rr(-2, 2);
      if (Math.abs(x - path(z)) < 15 || z < -38) continue;
      const y = g(x, z), w = rr(5, 7.2), d = rr(5, 7), H = rr(4.5, 9.5), t = 0.45;
      box(x, z - d, w, t, y - 3, y + H * rr(0.6, 1)); box(x - w, z, t, d, y - 3, y + H * rr(0.4, 1));
      if (rs() < 0.6) box(x + w, z - d * 0.45, t, d * 0.5, y - 3, y + H * rr(0.3, 0.8));
      if (rs() < 0.7) { box(x - w * 0.45, z - d * 0.5, w * 0.55, d * 0.5, y + 2.9, y + 3.3, 'slab'); box(x + w * 0.35, z + d * 0.3, 1.2, 1.2, y - 2, y + 1.6, 'slab'); }
    }
    for (let z = 82; z > -40; z -= 13) for (const s of [-1, 1]) { const x = path(z) + s * 8.5, y = g(x, z), h = rs() < 0.35 ? rr(1.4, 3) : rr(5, 7.5); cyl(x, z, 0.62, y - 2, y + h, 'pillar'); }
    // Torre para escalar
    const tx = path(-8) + 32, tz = -8, ty = g(tx, tz); this.obs = this.obs.filter(o => Math.hypot(o.x - tx, o.z - tz) > 14);
    box(tx, tz, 3, 3, ty - 3, ty + 15);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 2, y1 = ty + 1.7 + i * 1.7; box(tx + Math.cos(a) * 4.4, tz + Math.sin(a) * 4.4, 1.5, 1.5, y1 - 0.45, y1, 'slab'); }
    for (const o of this.obs) if (Math.hypot(o.x - tx, o.z - tz) < 12 || (o.tag === 'pillar' && this.zone(o.x, o.z) !== 2)) o.hard = true; // lo que sirve para escalar no se rompe
    frag(tx, tz, ty + 16.3); this.anchors.push({ x: tx + 5, y: ty + 19, z: tz });
    frag(path(60) - 40, 60); frag(path(185) - 60, 185); frag(30, -268);
    for (const z of [262, 214, 170, 126, 70, 30, -28, -80, -110, -140, -175, -205]) { const x = path(z) + (z % 4 ? 5 : -5); this.anchors.push({ x, y: g(x, z) + 9, z }); }
  }
}
