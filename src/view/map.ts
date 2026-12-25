// Mapa del mundo: relieve pintado una sola vez, y encima el camino, los faroles, los jefes, los recuerdos y Dren.
import type { Game } from '../sim/game';
import { ARENA, LANTERNS, NX, NZ, X0, Z0, ZONES, path } from '../sim/world';

const W = 520, H = 680, S = 2, INK = '#e9e2d4'; // metros y píxeles por metro
const ZC: [number, number, number][] = [[176, 164, 132], [92, 88, 76], [150, 128, 104], [120, 62, 50], [66, 38, 40]];
/** Color del suelo: las zonas se funden unos metros antes de su frontera. */
function tone(x: number, z: number): number[] {
  const n = Math.sin(x * 0.07) * 7 + Math.sin(x * 0.19 + z * 0.1) * 4, E: [number, number, number][] = [[222, 1, 0], [88, 2, 1], [-48, 3, 2]], Z = z + n; let c: number[] = Z > 222 ? ZC[0] : Z > 88 ? ZC[1] : Z > -48 ? ZC[2] : ZC[3];
  for (const [e, a, b] of E) if (Math.abs(Z - e) < 14) { const k = (Z - e + 14) / 28; c = ZC[a].map((v, i) => v + (ZC[b][i] - v) * k); }
  const r = Math.hypot(x - ARENA.x, z - ARENA.z) + n, k = Math.max(0, Math.min(1, (74 - r) / 26)); return c.map((v, i) => v + (ZC[4][i] - v) * k);
}
export const GOALS = (g: Game): { text: string; x: number; z: number; kind: string }[] => [
  ...(!g.save.whistle ? [{ text: 'Encuentra a quien silba en el Bosque de Ceniza', x: path(144), z: 144, kind: 'silbido' }] : []),
  ...(!g.save.duel ? [{ text: 'Cruza las Ruinas de Oriel: alguien guarda el paso en silencio', x: path(86), z: 86, kind: 'espadachin' }] : []),
  ...(!g.save.won ? [{ text: 'Llega al Horno Menor y enfréntate a la Madre Escoria', x: ARENA.x, z: ARENA.z, kind: 'madre' }] : []),
];
/** Siguiente objetivo: el jefe pendiente más cercano siguiendo el camino. */
export const goal = (g: Game) => GOALS(g)[0] ?? { text: 'Reúne los recuerdos que te falten', x: ARENA.x, z: ARENA.z, kind: '' };

export class Atlas {
  private base = document.createElement('canvas');
  constructor(private g: Game) {
    const c = this.base; c.width = W * S; c.height = H * S; const x = c.getContext('2d')!, im = x.createImageData(NX, NZ), w = g.world, h = w.h;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, y = h[k], sx = h[j * NX + Math.min(NX - 1, i + 1)] - h[j * NX + Math.max(0, i - 1)], sz = h[Math.min(NZ - 1, j + 1) * NX + i] - h[Math.max(0, j - 1) * NX + i], l = Math.max(0.35, Math.min(1.5, 0.9 - sx * 0.14 - sz * 0.14)) * (0.86 + Math.max(0, Math.min(0.5, y * 0.013))), q = y < -0.5 ? [38 + y * 2, 66 + y * 3, 78 + y * 3] : tone(X0 + i * 2, Z0 + j * 2);
      const ring = y > 0 && Math.floor(y / 5) !== Math.floor(h[j * NX + Math.max(0, i - 1)] / 5) ? 0.86 : 1; im.data.set([q[0] * l * ring, q[1] * l * ring, q[2] * l * ring, 255], k * 4);
    }
    const t = document.createElement('canvas'); t.width = NX; t.height = NZ; t.getContext('2d')!.putImageData(im, 0, 0); x.imageSmoothingQuality = 'high'; x.drawImage(t, 0, 0, W * S, H * S);
    for (const o of w.obs) { const [X, Z] = this.at(o.x, o.z); x.fillStyle = o.tag === 'tree' ? '#1d1a15b0' : o.tag === 'rock' ? '#2f2a26a0' : '#e8d9b8b0'; if (o.tag === 'tree') { x.beginPath(); x.arc(X, Z, 1.7, 0, 7); x.fill(); } else x.fillRect(X - o.hx * S, Z - o.hz * S, Math.max(2, o.hx * 2 * S), Math.max(2, o.hz * 2 * S)); }
    x.setLineDash([9, 7]); x.lineWidth = 3.4; x.strokeStyle = '#f7e7bf'; x.shadowColor = '#000'; x.shadowBlur = 4; x.beginPath(); for (let z = 286; z > -262; z -= 3) { const [X, Z] = this.at(path(z), z); if (z === 286) x.moveTo(X, Z); else x.lineTo(X, Z); } x.stroke(); x.setLineDash([]); x.shadowBlur = 0;
  }
  private at(x: number, z: number): [number, number] { return [(x - X0) * S, (z - Z0) * S]; }
  private marks(x: CanvasRenderingContext2D, k: number, full: boolean) {
    const g = this.g, dot = (wx: number, wz: number, f: () => void) => { const [X, Z] = this.at(wx, wz); x.save(); x.translate(X, Z); x.scale(k, k); f(); x.restore(); }, gem = (r: number, c: string) => { x.fillStyle = c; x.strokeStyle = '#0a0a0a'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.7, 0); x.lineTo(0, r); x.lineTo(-r * 0.7, 0); x.closePath(); x.fill(); x.stroke(); };
    LANTERNS.forEach(([a, b], i) => dot(a, b, () => { x.fillStyle = i <= g.save.cp ? '#ffd27a' : '#7d6f58'; x.strokeStyle = '#120c04'; x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 5, 0, 7); x.fill(); x.stroke(); }));
    g.world.frags.forEach((f, i) => { if (!g.save.frags.includes(i)) dot(f.x, f.z, () => gem(7, '#ffc04a')); });
    for (const q of GOALS(g)) dot(q.x, q.z, () => gem(11, { silbido: '#b56bff', espadachin: '#ff4030', madre: '#ff7a2a' }[q.kind]!));
    if (!full) for (const f of g.foes) if (f.active && !f.dead && !f.dummy && f.dist(g.p) < 40) dot(f.x, f.z, () => { x.fillStyle = '#ff5a3c'; x.beginPath(); x.arc(0, 0, 3.4, 0, 7); x.fill(); });
  }
  private hero(x: CanvasRenderingContext2D, k: number, yaw: number) { x.save(); x.rotate(Math.PI - yaw); x.scale(k, k); x.fillStyle = '#35f2d0'; x.strokeStyle = '#04211c'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, -11); x.lineTo(7.5, 8); x.lineTo(0, 4); x.lineTo(-7.5, 8); x.closePath(); x.fill(); x.stroke(); x.restore(); }
  /** Mapa completo, con el norte arriba. */
  full(c: HTMLCanvasElement) {
    c.width = W * S; c.height = H * S; const x = c.getContext('2d')!; x.drawImage(this.base, 0, 0); this.marks(x, 2, true); x.textAlign = 'center'; x.fillStyle = INK; x.shadowColor = '#000'; x.shadowBlur = 10; x.font = 'italic 34px "Palatino Linotype", Palatino, Georgia, serif';
    ZONES.forEach((n, i) => { const [, Z] = this.at(0, [258, 170, 30, -140, -306][i]); for (let q = 0; q < 2; q++) x.fillText(n, i === 4 ? W * S / 2 : [330, 760, 300, 780][i], Z); }); x.shadowBlur = 0; const [X, Z] = this.at(this.g.p.x, this.g.p.z); x.translate(X, Z); this.hero(x, 2.1, this.g.p.yaw); x.setTransform(1, 0, 0, 1, 0, 0);
  }
  /** Minimapa: gira con la cámara y marca el objetivo en el borde. */
  mini(c: HTMLCanvasElement, yaw: number) {
    const D = 168, g = this.g, p = g.p, z = 1.05; if (c.width !== D * 2) c.width = c.height = D * 2; const x = c.getContext('2d')!, [X, Z] = this.at(p.x, p.z); x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, D, D); x.save(); x.beginPath(); x.arc(D / 2, D / 2, D / 2 - 3, 0, 7); x.clip(); x.fillStyle = '#1a2a30'; x.fillRect(0, 0, D, D); x.translate(D / 2, D / 2); x.rotate(yaw - Math.PI); x.scale(z, z); x.translate(-X, -Z); x.globalAlpha = 0.92; x.drawImage(this.base, 0, 0); x.globalAlpha = 1; this.marks(x, 0.95, false); x.restore();
    x.save(); x.translate(D / 2, D / 2); this.hero(x, 0.85, p.yaw - yaw + Math.PI); const t = goal(g), l = Math.hypot(t.x - p.x, t.z - p.z), R = D / 2 - 11; if (t.kind && l * S * z > R) { x.rotate(yaw - Math.atan2(t.x - p.x, t.z - p.z)); x.fillStyle = '#ffc04a'; x.strokeStyle = '#1a1000'; x.beginPath(); x.moveTo(0, -R - 6); x.lineTo(6, -R + 5); x.lineTo(-6, -R + 5); x.closePath(); x.fill(); x.stroke(); } x.restore();
    x.save(); x.translate(D / 2, D / 2); const n = yaw - Math.PI; x.fillStyle = INK; x.font = '700 12px "Segoe UI",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#000'; x.shadowBlur = 5; x.fillText('N', Math.sin(n) * (D / 2 - 12), -Math.cos(n) * (D / 2 - 12)); x.restore();
  }
}
