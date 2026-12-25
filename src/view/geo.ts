import * as T from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export function lathe(pts: [number, number][], seg = 12) { const g = new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg); g.computeVertexNormals(); return g; }
/** Extremidad con volumen, extremo superior en el origen. */
export const limb = (len: number, a: number, b: number, bulge = 1.12) => lathe([[0.001, -len - b * 0.8], [b * 0.8, -len - b * 0.4], [b, -len], [(a + b) / 2 * bulge, -len * 0.4], [a * bulge, -len * 0.18], [a, 0], [a * 0.75, a * 0.6], [0.001, a * 0.95]]);
export const at = <G extends T.BufferGeometry>(g: G, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); return g; };
export const join = (...g: T.BufferGeometry[]) => mergeGeometries(g.map(k => { const n = k.index ? k.toNonIndexed() : k; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(a)) n.deleteAttribute(a); return n; }))!;
/** Caja con textura a escala del mundo. */
export function box(x: number, y: number, z: number, w: number, h: number, d: number, s = 0.3) {
  const g = new T.BoxGeometry(w, h, d), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; g.translate(x, y, z);
  for (let i = 0; i < p.count; i++) { const X = p.getX(i) * s, Y = p.getY(i) * s, Z = p.getZ(i) * s; if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, X, Z); else if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, Z, Y); else u.setXY(i, X, Y); }
  return g;
}
export function boulder(o: number, detail = 5, top = 9) {
  let g: T.BufferGeometry = new T.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.15 * Math.sin(x * 3 + o) * Math.cos(y * 3 + o) + 0.09 * Math.sin(z * 5 + x * 4 + o) + 0.05 * Math.sin(x * 9 + y * 7 + o) + 0.03 * Math.sin(z * 15 - y * 11); p.setXYZ(i, x * n, Math.min(top, y * n), z * n); }
  g.computeVertexNormals(); return g;
}
/** Textura de grietas luminosas dibujada por código. */
export function cracks(n: number, w: number, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const go = (x: number, y: number, a: number, l: number, k: number) => { for (let i = 0; i < l; i++) { const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; g.lineWidth = k * (1 - i / l) + 0.6; g.strokeStyle = g.shadowColor = '#fff'; g.shadowBlur = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; a += (r() - 0.5) * 1.3; if (r() < 0.16 && k > 1) go(x, y, a + (r() < 0.5 ? 1 : -1), l * 0.5, k * 0.6); } };
  for (let i = 0; i < n; i++) go(r() * 256, r() * 256, r() * 6.3, 16, w);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
/** Grano de tela o cuero para que la ropa no parezca plástico. */
export function weave(k: number) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, d = g.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const x = i % 128, y = i >> 7, v = 128 + ((x >> 1) + (y >> 1) & 1 ? 34 : -34) * k + (Math.random() - 0.5) * 90; d.data.set([v, v, v, 255], i * 4); } g.putImageData(d, 0, 0);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(14, 14); return t;
}
export const TEAL = new T.Color(0x35f2d0), GOLD = new T.Color(0xffc04a), LAVA = new T.Color(0xff5a14);
export const glassMat = () => new T.MeshPhysicalMaterial({ color: 0x8ff5e4, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.62, emissive: 0x0d6a5c, emissiveIntensity: 0.7, clearcoat: 1, side: T.DoubleSide });
