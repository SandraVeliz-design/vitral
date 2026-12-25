// Rostro de El Silbido del Diablo, esculpido por código: la malla nace en el borde de los labios y envuelve la cabeza,
// así la boca puede desencajarse sin romper la piel. Cara demacrada de mujer con un lado caído y la sonrisa rajada.
import * as T from 'three';
import { at, join } from './geo';

const A = 0.079, B = 0.132, C = 0.1, CY = 1.7, CZ = 0.012, MY = -0.5; // medio ancho, alto y fondo; altura de la boca
const cl = (v: number) => Math.max(0, Math.min(1, v)), sm = (a: number, b: number, x: number) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const G = (x: number, y: number, a: number, b: number) => Math.exp(-(x * x) / (a * a) - (y * y) / (b * b));
const hash = (i: number) => { const q = Math.sin(i * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };
/** Ojos: el suyo derecho cuelga y está abierto de par en par. x, y en unidades de la cara. */
const EYES = [{ x: 0.41, y: 0.15, r: 0.0152, wide: 0 }, { x: -0.43, y: 0.05, r: 0.018, wide: 1 }];

/** Relieve hacia delante, en metros, de un punto frontal de la cara. */
function relief(x: number, y: number) {
  let z = 0; const s = Math.abs(x);
  z += 0.0075 * G(s - 0.36, y - 0.36 + (x < 0 ? 0.06 : 0), 0.3, 0.08); // arco de las cejas
  for (const e of EYES) z -= (e.wide ? 0.021 : 0.017) * G(x - e.x, y - e.y, 0.25, 0.135); // cuencas
  z += 0.02 * G(x, 0, 0.115, 9) * sm(0.36, -0.12, y) * sm(-0.3, -0.21, y) + 0.011 * G(x - 0.015, y + 0.17, 0.12, 0.07); // tabique y punta de la nariz
  z += 0.0085 * G(s - 0.145, y + 0.205, 0.075, 0.05); z -= 0.006 * G(s - 0.075, y + 0.265, 0.045, 0.025); // aletas y orificios
  z += 0.0105 * G(s - 0.62, y + 0.06, 0.24, 0.1); z -= 0.0135 * G(s - 0.64, y + 0.4, 0.2, 0.2); // pómulos y mejillas hundidas
  z += 0.011 * G(x, y + 0.9, 0.28, 0.1); z -= 0.005 * G(x, y + 0.75, 0.3, 0.05); z -= 0.007 * G(s - 0.84, y - 0.38, 0.2, 0.25); // mentón y sienes
  z += 0.0014 * Math.sin(y * 62 + x * x * 5) * G(x, y - 0.62, 0.6, 0.16); // arrugas de la frente
  return z;
}
interface Skin { p: number[]; uv: number[]; ix: number[] }
const NA = 168, NR = 104;
/** k = 0 boca entornada, k = 1 mandíbula desencajada. */
function shell(k: number): Skin {
  const p: number[] = [], uv: number[] = [], ix: number[] = [], m = new T.Vector3(0, MY, Math.sqrt(1 - MY * MY)), e2 = new T.Vector3(0, m.z, -MY), d = new T.Vector3();
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
    const a = j / NA * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), t0 = 1 / Math.sqrt((c / 0.56) ** 2 + (s / 0.13) ** 2), q = i / NR, th = i === NR ? Math.PI : t0 + (Math.PI - t0) * (0.52 * q + 0.48 * q * q * q);
    d.copy(m).multiplyScalar(Math.cos(th)); d.x += Math.sin(th) * c; d.addScaledVector(e2, Math.sin(th) * s);
    const X = d.x, Y = d.y, front = sm(-0.05, 0.5, d.z), low = sm(0.05, -0.95, Y); let x = X * A * (1 - 0.3 * low * sm(-0.6, 0.4, d.z)), y = Y * B * (Y < -0.5 ? 1.04 : 1), z = d.z * C * (d.z < 0 ? 1.12 : 1) * (d.z > 0 ? 1 - 0.1 * (1 - front) : 1);
    z += relief(X, Y) * front; const edge = th - t0, corner = Math.abs(c) ** 6;
    z += (0.0085 * G(edge - 0.075, 0, 0.055, 1) - 0.017 * G(edge, 0, 0.035, 1)) * (1 - 0.55 * corner); // labios que se doblan hacia dentro
    z += 0.0016 * Math.sin(a * 23 + Math.sin(a * 5) * 2) * G(edge - 0.16, 0, 0.12, 1); // piel fruncida alrededor
    x += 0.007 * Y * Y * (Y > 0 ? 1 : -1.7); if (X < 0) y -= 0.005 * front * sm(0.5, -0.1, Y); // asimetría
    const u0 = x, v0 = y; // la textura se pega a la pose cerrada
    if (k) {
      const down = sm(0.35, -0.75, s) * (1 - sm(1.15, 2.1, th)), side = G(Math.abs(c) - 1, 0, 0.35, 1) * G(edge, 0, 0.5, 1), up = sm(0, 1, s) * G(edge, 0, 0.35, 1);
      y -= 0.108 * down + 0.03 * side; z -= 0.02 * down; y += 0.016 * up; x *= 1 - 0.1 * side - 0.06 * down; z += 0.004 * up;
    }
    p.push(x, y + CY, z + CZ); uv.push(0.5 + u0 / 0.24, 0.5 + v0 / 0.3);
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * NA + j, b = i * NA + (j + 1) % NA; ix.push(a, a + NA, b, b, a + NA, b + NA); }
  return { p, uv, ix };
}
/** Piel pintada: poros, venas, ojeras, labios morados y la raja cosida de la sonrisa. */
function skinMaps() {
  const S = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, c = mk(), b = mk(), g = c.getContext('2d')!, h = b.getContext('2d')!, P = (x: number, y: number): [number, number] => [(0.5 + x * A / 0.24) * S, (0.5 - y * B / 0.3) * S];
  g.fillStyle = '#b9a898'; g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S);
  const blob = (x: number, y: number, r: number, col: string, o: number, sy = 1, q = g) => { const [X, Y] = P(x, y); q.save(); q.translate(X, Y); q.scale(1, sy); const w = q.createRadialGradient(0, 0, 0, 0, 0, r * S); w.addColorStop(0, col); w.addColorStop(1, col.slice(0, 7) + '00'); q.globalAlpha = o; q.fillStyle = w; q.beginPath(); q.arc(0, 0, r * S, 0, 7); q.fill(); q.restore(); };
  for (let i = 0; i < 260; i++) blob((hash(i) - 0.5) * 3, (hash(i + 500) - 0.5) * 2.6, 0.02 + hash(i + 90) * 0.07, ['#8f7a78', '#cdbfae', '#9a8a80', '#a07a78', '#7c7a80'][i % 5], 0.22);
  blob(0, 0.6, 0.16, '#cfc2b2', 0.5, 0.5); for (const s of [-1, 1]) { blob(s * 0.62, -0.02, 0.07, '#cbbba9', 0.6, 0.5); blob(s * 0.66, -0.42, 0.12, '#4a3640', 0.75, 1.2); blob(s * 0.9, 0.35, 0.12, '#5c4a50', 0.6); } blob(0, -0.18, 0.05, '#a5706a', 0.55);
  for (const e of EYES) { blob(e.x, e.y - 0.02, e.wide ? 0.13 : 0.11, '#2a141d', 0.95, 0.85); blob(e.x, e.y, 0.075, '#3a0d18', 0.9, 0.8); blob(e.x, e.y - 0.16, 0.06, '#5a2c3c', 0.7, 0.45); }
  for (const s of [-1, 1]) blob(s * 0.075, -0.275, 0.017, '#120508', 1, 0.7);
  // boca: labio morado, corte que sube hasta los pómulos y puntadas
  const line = (q: CanvasRenderingContext2D, pts: [number, number][], w: number, col: string, o = 1) => { q.globalAlpha = o; q.strokeStyle = col; q.lineWidth = w; q.lineCap = q.lineJoin = 'round'; q.beginPath(); pts.forEach(([x, y], i) => { const [X, Y] = P(x, y); if (i) q.lineTo(X, Y); else q.moveTo(X, Y); }); q.stroke(); q.globalAlpha = 1; };
  const [mx, my] = P(0, MY + 0.01); for (const [rx, ry, col, o] of [[0.255, 0.105, '#6b3c44', 0.55], [0.225, 0.08, '#5b1f2b', 0.8], [0.2, 0.055, '#3a0b14', 0.95]] as const) { g.globalAlpha = o; g.filter = 'blur(9px)'; g.fillStyle = col; g.beginPath(); g.ellipse(mx, my, rx * S, ry * S, 0, 0, 7); g.fill(); g.filter = 'none'; } g.globalAlpha = 1;
  for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, r0 = 0.9, r1 = 1.15 + hash(i) * 0.25, q = (r: number): [number, number] => [Math.cos(a) * 0.6 * r, MY + 0.01 + Math.sin(a) * 0.2 * r]; line(g, [q(r0), q(r1)], 1.5 + hash(i + 7) * 2, '#2a0a10', 0.45); line(h, [q(r0), q(r1)], 3, '#3c3c3c', 0.6); }
  for (const s of [-1, 1]) { const cut: [number, number][] = []; for (let i = 0; i <= 14; i++) { const t = i / 14; cut.push([s * (0.55 + t * 0.4), MY + 0.02 + t * t * 0.42 + Math.sin(i * 2.3) * 0.012]); } line(g, cut, 20, '#6d2f36', 0.5); line(g, cut, 9, '#3d0a12', 0.95); line(g, cut, 3, '#0d0204'); line(h, cut, 12, '#1c1c1c'); for (let i = 2; i < 14; i += 2) { const [x, y] = cut[i], v: [number, number][] = [[x - s * 0.03, y + 0.07], [x + s * 0.03, y - 0.07]]; line(g, v, 4, '#120a0c'); line(h, v, 6, '#e0e0e0'); } }
  // venas, grietas finas y poros
  for (let i = 0; i < 46; i++) { let x = (hash(i * 3) - 0.5) * 2, y = (hash(i * 3 + 1) - 0.5) * 2.1, a = hash(i * 3 + 2) * 6.28; const e = EYES[i % 2]; if (i < 26) { a = i / 26 * 6.28; x = e.x + Math.cos(a) * 0.24; y = e.y + Math.sin(a) * 0.15; } const v: [number, number][] = [[x, y]]; for (let k = 0; k < 14; k++) { a += (hash(i * 31 + k) - 0.5) * 1.1; x += Math.cos(a) * 0.026; y += Math.sin(a) * 0.018; v.push([x, y]); } line(g, v, 1.2 + hash(i) * 1.6, i % 3 ? '#4b4668' : '#6e2a3a', 0.5); if (i > 30) line(h, v, 2, '#4a4a4a', 0.7); }
  for (let i = 0; i < 9; i++) { const y = 0.42 + i * 0.05, v: [number, number][] = []; for (let k = 0; k <= 16; k++) v.push([-0.6 + k * 0.075, y + Math.sin(k * 0.9 + i) * 0.012 - Math.abs(k - 8) * 0.004]); line(h, v, 3, '#565656', 0.6); line(g, v, 1.5, '#7a655c', 0.4); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const v: [number, number][] = []; for (let k = 0; k <= 10; k++) v.push([s * (0.17 + k * 0.03 + i * 0.05), -0.2 - k * 0.026 - i * 0.02]); line(h, v, 3.5, '#4c4c4c', 0.7); line(g, v, 2.5, '#5f4642', 0.45); }
  for (const [q, n, o] of [[g, 9000, 0.1], [h, 26000, 0.26]] as const) for (let i = 0; i < n; i++) { q.globalAlpha = o; q.fillStyle = i % 2 ? '#fff' : '#000'; q.fillRect(Math.random() * S, Math.random() * S, 1.5, 1.5); } g.globalAlpha = h.globalAlpha = 1;
  const map = new T.CanvasTexture(c), bump = new T.CanvasTexture(b); map.colorSpace = T.SRGBColorSpace; map.anisotropy = bump.anisotropy = 8; return { map, bump };
}
function eyeMap(wide: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#cfc3b2'; g.fillRect(0, 0, 256, 256); const X = 128, Y = 128;
  for (let i = 0; i < 60; i++) { let a = i / 60 * 6.283, r = 120; g.strokeStyle = i % 3 ? '#a3222b' : '#7c1420'; g.globalAlpha = 0.65; g.lineWidth = 0.8 + hash(i) * 1.6; g.beginPath(); g.moveTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); while (r > 52 + hash(i + 9) * 40) { r -= 8; a += (hash(i * 9 + r) - 0.5) * 0.24; g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } g.stroke(); } g.globalAlpha = 1;
  const R = wide ? 30 : 38, w = g.createRadialGradient(X, Y, 4, X, Y, R); w.addColorStop(0, '#efe4ff'); w.addColorStop(0.45, '#b9a4d8'); w.addColorStop(0.85, '#5f4a86'); w.addColorStop(1, '#1b1026'); g.fillStyle = w; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); for (let i = 0; i < 70; i++) { const a = i / 70 * 6.283; g.strokeStyle = i % 2 ? '#ffffff55' : '#2a184055'; g.beginPath(); g.moveTo(X + Math.cos(a) * 9, Y + Math.sin(a) * 9); g.lineTo(X + Math.cos(a) * R * 0.93, Y + Math.sin(a) * R * 0.93); g.stroke(); }
  g.fillStyle = '#050208'; g.beginPath(); g.arc(X, Y, wide ? 6 : 12, 0, 7); g.fill(); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** Pelo negro y mojado: cintas finas con raya al medio que caen por delante y por detrás de los hombros. */
function hairGeo() {
  const p: number[] = [], n: number[] = [], uv: number[] = [], ix: number[] = [], N = 620, M = 13;
  for (let i = 0; i < N; i++) {
    const loose = i > N - 8, a0 = loose ? [-0.62, -0.55, -0.5, -0.3, 0.12, 0.2, 0.55][i - N + 7] : (0.62 + hash(i) * (Math.PI - 0.62)) * (i % 2 ? 1 : -1), y0 = loose ? 0.86 : 0.5 + hash(i + 11) * 0.48, L = (loose ? 0.16 : 0.62) + hash(i + 23) * 0.42, wv = hash(i + 41) * 6, puff = 1.05 + hash(i + 57) * 0.13, W = (loose ? 0.0016 : 0.0044) * (0.6 + hash(i + 71) * 0.8), base = p.length / 3; let far = 0;
    for (let k = 0; k <= M; k++) {
      const t = k / M, Y = y0 - (L / B) * (t < 0.12 ? t * 0.5 : t - 0.06), rad = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.max(0, Y)) ** 2)); far = Math.max(far, rad); let a = a0; const side = Math.abs(a0), fall = sm(-0.6, -2.4, Y);
      if (!loose && side > 0.9 && side < 1.9) a = Math.sign(a0) * (side < 1.4 ? side - 0.35 * fall : side + 0.5 * fall); const sw = Math.sin(t * 6 + wv) * (loose ? 0.02 : 0.006) * t, R = far * puff + (loose ? 0.12 : 0), front = Math.cos(a) > 0;
      const x = Math.sin(a) * (A * R + 0.012) + sw + Math.sin(a) * fall * 0.035, z = Math.cos(a) * ((front ? C : C * 1.12) * R + 0.006) + Math.cos(a) * fall * (front ? 0.075 : 0.1) + CZ + sw * 0.6, y = Y * B + CY, w = W * (1 - t * 0.75), tx = Math.cos(a), tz = -Math.sin(a);
      p.push(x - tx * w, y, z - tz * w, x + tx * w, y, z + tz * w); const nx = Math.sin(a), nz = Math.cos(a); n.push(nx - tx * 0.5, 0.25, nz - tz * 0.5, nx + tx * 0.5, 0.25, nz + tz * 0.5); uv.push(0, t, 1, t); if (k < M) { const q = base + k * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
}
/** Dientes largos y amarillentos sobre su encía. dir = 1 arriba, -1 abajo. */
function teeth(dir: number) {
  const t: T.BufferGeometry[] = [], gum: T.BufferGeometry[] = [], n = dir > 0 ? 14 : 13;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, s = Math.abs(u), h = hash(i + (dir > 0 ? 0 : 40)), L = (0.011 + 0.006 * (1 - s) + h * 0.006) * (s > 0.35 && s < 0.6 ? 1.5 : 1), w = 0.0038 + 0.0014 * (1 - s), x = u * 0.041, z = 0.094 - u * u * 0.03, fang = s > 0.35 && s < 0.6; if (i === (dir > 0 ? 9 : 3)) continue;
    const g = new T.CapsuleGeometry(1, 1.6, 4, 10); g.scale(w, L / 3.6, w * 0.75); const P = g.attributes.position; for (let k = 0; k < P.count; k++) { const y = P.getY(k) / (L / 2); if (y < 0) { const q = 1 + y * (fang ? 0.8 : 0.22); P.setX(k, P.getX(k) * q); P.setZ(k, P.getZ(k) * q); } } if (dir < 0) g.rotateZ(Math.PI); g.computeVertexNormals(); t.push(at(g, x, -dir * L * 0.42, z, (h - 0.5) * 0.3, u * 0.9, (h - 0.5) * 0.24)); gum.push(at(new T.SphereGeometry(1, 10, 8).scale(0.0052, 0.0062, 0.005), x, dir * 0.0015, z - 0.0012)); }
  return [join(...t), join(...gum)] as const;
}

export class Face {
  root = new T.Group(); lip = new T.Object3D(); hair = new T.Group(); private skin: T.Mesh; private jaw = new T.Group(); private cords: T.Mesh[] = []; private pit: T.Mesh; private balls: T.Group[] = []; private gloss: T.MeshPhysicalMaterial[] = [];
  constructor(outside: T.MeshStandardMaterial) {
    const { map, bump } = skinMaps(), mat = new T.MeshPhysicalMaterial({ color: 0xd2c8c4, map, bumpMap: bump, bumpScale: 2.6, roughness: 0.56, clearcoat: 0.18, clearcoatRoughness: 0.45, sheen: 0.4, sheenColor: new T.Color(0x6a2a3a), sheenRoughness: 0.5 }), wet = (c: number, r = 0.22) => { const m = new T.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.8, clearcoatRoughness: 0.15 }); this.gloss.push(m); return m; };
    const mesh = (g: T.BufferGeometry, m: T.Material, to: T.Object3D = this.root) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to.add(o); return o; };
    const s = shell(0), o = shell(1), geo = (q: Skin) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(s.uv, 2)); g.setIndex(s.ix); g.computeVertexNormals(); return g; }, g = geo(s), g1 = geo(o); g.morphAttributes.position = [g1.attributes.position]; g.morphAttributes.normal = [g1.attributes.normal]; this.skin = mesh(g, mat); this.skin.morphTargetInfluences = [0];
    // cuello con tendones
    const nk = new T.CylinderGeometry(0.05, 0.066, 0.19, 28, 6, true), np = nk.attributes.position; for (let i = 0; i < np.count; i++) { const x = np.getX(i), z = np.getZ(i), a = Math.atan2(x, z), k = 1 + 0.07 * Math.cos(a * 5) * (z > 0 ? 1 : 0.2); np.setX(i, x * k); np.setZ(i, z * k); } nk.computeVertexNormals(); nk.translate(0, 1.525, -0.012); mesh(nk, outside);
    // interior de la boca, dientes, lengua y tiras de carne
    const meat = wet(0x5a121d), gum = wet(0x6e2230, 0.3), tooth = wet(0xc9b98c, 0.28); this.pit = mesh(new T.SphereGeometry(1, 28, 20), new T.MeshStandardMaterial({ color: 0x1a0308, roughness: 0.4, side: T.BackSide })); this.pit.castShadow = false;
    const [t0, g0] = teeth(1), [t1, gu1] = teeth(-1), yM = CY + MY * B; const top = new T.Group(); top.position.set(-0.002, yM + 0.011, CZ - 0.014); mesh(t0, tooth, top); mesh(g0, gum, top); this.root.add(top); this.jaw.position.set(-0.002, yM - 0.011, CZ - 0.016); mesh(t1, tooth, this.jaw); mesh(gu1, gum, this.jaw);
    const tg = new T.SphereGeometry(1, 20, 14).scale(0.021, 0.008, 0.042), tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const z = tp.getZ(i), x = tp.getX(i); tp.setY(i, tp.getY(i) - 0.003 * Math.exp(-((x / 0.005) ** 2)) - z * z * 3); } tg.computeVertexNormals(); tg.translate(0, -0.004, 0.056); mesh(tg, meat, this.jaw); this.root.add(this.jaw);
    for (let i = 0; i < 6; i++) this.cords.push(mesh(new T.CylinderGeometry(0.0011 + hash(i) * 0.001, 0.0017, 1, 6), meat));
    // ojos con párpados
    const lid = new T.MeshPhysicalMaterial({ color: 0x6d4a4c, roughness: 0.5, clearcoat: 0.3, bumpMap: bump, bumpScale: 1, side: T.DoubleSide }); this.gloss.push(lid);
    for (const e of EYES) { const E = new T.Group(), X = e.x * A, Y = e.y * B - (e.x < 0 ? 0.004 : 0); E.position.set(X, CY + Y, CZ + C * Math.sqrt(1 - e.x * e.x - e.y * e.y) - (e.wide ? 0.0225 : 0.0175)); E.rotation.y = e.x * 0.35; const ball = new T.Group(), bm = eyeMap(!!e.wide), m = new T.MeshPhysicalMaterial({ map: bm, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, emissive: 0xffffff, emissiveMap: bm, emissiveIntensity: 0.16 }), bg = new T.SphereGeometry(e.r, 32, 24), bp = bg.attributes.position, bu = bg.attributes.uv; for (let i = 0; i < bp.count; i++) bu.setXY(i, 0.5 + bp.getX(i) / e.r * 0.5, 0.5 + bp.getY(i) / e.r * 0.5); mesh(bg, m, ball); E.add(ball); this.balls.push(ball);
      const up = new T.SphereGeometry(e.r * 1.1, 32, 12, 0, 6.2832, 0, e.wide ? 0.95 : 1.28), dn = new T.SphereGeometry(e.r * 1.1, 32, 12, 0, 6.2832, 0, e.wide ? 0.85 : 1.08); mesh(at(up, 0, 0, 0, 0.12, 0, e.x > 0 ? -0.16 : 0.2), lid, E); mesh(at(dn, 0, 0, 0, Math.PI - 0.1, 0, e.x > 0 ? 0.05 : -0.12), lid, E); this.root.add(E); }
    // cuero cabelludo y pelo
    const hm = new T.MeshPhysicalMaterial({ color: 0x0c090c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, side: T.DoubleSide }), cap = new T.SphereGeometry(1, 40, 22, 0, 6.2832, 0, 1.5); cap.rotateX(-0.72); cap.scale(A * 1.05, B * 1.045, C * 1.13); cap.translate(0.002, CY, CZ - 0.003); mesh(cap, hm, this.hair); mesh(hairGeo(), hm, this.hair); this.root.add(this.hair);
    this.lip.position.set(0, yM, CZ + C * 0.95); this.root.add(this.lip); this.pose(0, 0);
  }
  /** open: 0 entornada, 1 gritando, más de 1 desencajada del todo. */
  pose(open: number, time: number) {
    const k = Math.max(0, open), yM = CY + MY * B, drop = 0.1 * k; this.skin.morphTargetInfluences![0] = k; this.jaw.position.y = yM - 0.011 - drop; this.jaw.position.z = CZ - 0.016 - 0.02 * k; this.jaw.rotation.x = 0.16 * k; this.pit.position.set(0, yM - drop * 0.48, CZ + 0.028 - 0.01 * k); this.pit.scale.set(0.05, 0.02 + drop * 0.6, 0.05);
    this.cords.forEach((c, i) => { const u = (i - 2.5) / 2.5, x = u * 0.043, y0 = yM + 0.012, y1 = yM - 0.012 - drop, l = y0 - y1; c.position.set(x + Math.sin(time * 9 + i) * 0.0006, (y0 + y1) / 2, CZ + 0.076 - u * u * 0.03 - 0.009 * k); c.scale.set(1 / (1 + k), l, 1 / (1 + k)); c.rotation.z = u * 0.12; });
    this.balls.forEach((b, i) => { const j = Math.floor(time * (i ? 2.3 : 1.1)); b.rotation.y = (hash(j + i * 50) - 0.5) * 0.35; b.rotation.x = (hash(j + 9 + i * 50) - 0.5) * 0.2 - 0.05; });
  }
}
