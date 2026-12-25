import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ANCHORS, ARENA, BOTTOM, FRAGMENTS, LANTERNS, World } from '../sim/world';
import type { Game } from '../sim/game';
import { DrenView, GOLD, LAVA, TEAL, cracks, glassMat, makeView, type View } from './models';
import { at, join, limb } from './rig';
import { Fx } from './fx';

let seed = 7; const rs = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a: number, b: number) => a + rs() * (b - a);
const ZTEX: [string, string][] = [['cliff_side', 'coast_sand_rocks_02'], ['mossy_rock', 'burned_ground_01'], ['castle_brick_07', 'mossy_cobblestone'], ['dark_rock', 'rock_ground_02'], ['volcanic_rock_tiles', 'rock_boulder_cracked'], ['castle_brick_07', 'mossy_cobblestone']];
const TINT = [0xb8a99a, 0x9aa396, 0xa59c98, 0xbfc4d4, 0xd0b8a8, 0xa59c98];
interface Mood { sky: string; tint: number; fog: number; near: number; far: number; sun: number; sunI: number; hemi: number; hemiI: number; v: number }
const MOODS: Mood[] = [
  { sky: 'belfast_sunset_puresky', tint: 0xd8c4cc, fog: 0x8d7f92, near: 30, far: 150, sun: 0xffc08a, sunI: 2.6, hemi: 0x9a92c0, hemiI: 1.0, v: 0.05 },
  { sky: 'misty_pines', tint: 0x7f8c8c, fog: 0x68757a, near: 22, far: 85, sun: 0xd8e4e0, sunI: 1.6, hemi: 0x8fa3a6, hemiI: 1.0, v: 0.1 },
  { sky: 'qwantani_moonrise_puresky', tint: 0x9fb0d8, fog: 0x2a3f5e, near: 30, far: 140, sun: 0xb8d0ff, sunI: 2.0, hemi: 0x5570a0, hemiI: 1.0, v: 0.05 },
  { sky: 'qwantani_moonrise_puresky', tint: 0x05080c, fog: 0x0b1a20, near: 20, far: 60, sun: 0x88b8c8, sunI: 1.5, hemi: 0x6fa3b0, hemiI: 2.6, v: 0.2 },
  { sky: 'industrial_sunset_puresky', tint: 0x2a0f08, fog: 0x1c0a06, near: 22, far: 75, sun: 0xffa070, sunI: 1.7, hemi: 0xb0604a, hemiI: 2.0, v: 0.2 },
  { sky: 'industrial_sunset_puresky', tint: 0x9aa0b0, fog: 0x56606c, near: 30, far: 130, sun: 0xffe0c0, sunI: 2.2, hemi: 0x8090a8, hemiI: 1.0, v: 0.05 },
];
const DEPTH = 9;
const tileY = (g: T.BufferGeometry, n: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * n); return g; };
const tileX = (g: T.BufferGeometry, n: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * n); return g; };

export class Stage {
  r: T.WebGLRenderer; scene = new T.Scene(); cam = new T.PerspectiveCamera(36, 1, 0.5, 400); fx = new Fx();
  private comp: EffectComposer; private bloom: UnrealBloomPass;
  private sun = new T.DirectionalLight(0xffffff, 2); private hemi = new T.HemisphereLight(0xffffff, 0x1a1512, 1);
  private pts: T.PointLight[] = []; private sky: T.Mesh[] = []; private skyTex = new Map<string, T.Texture>(); private zone = -1; private front = 0;
  private views = new Map<number, View>(); private glass: T.Mesh[] = []; private thread: T.Mesh; private frags: T.Mesh[] = []; private lamps: { m: T.MeshStandardMaterial; x: number; y: number }[] = [];
  private rings: T.Mesh[] = []; private slag: T.Mesh[] = []; private seal: T.Group; private lava: T.MeshStandardMaterial;
  private focus = new T.Vector3(4, 3, 0); private dist = 21; private shake = 0; private mood = { fog: new T.Color(), near: 30, far: 120 }; private ray = new T.Raycaster(); private plane = new T.Plane(new T.Vector3(0, 0, 1), 0);
  menu: 'title' | 'select' | '' = 'title'; dren!: DrenView; private load = new T.TextureLoader(); private texs = new Map<string, T.Texture>(); private orb = 0; private sea!: T.Mesh;

  constructor(canvas: HTMLCanvasElement, private game: Game, mgr: T.LoadingManager) {
    this.load = new T.TextureLoader(mgr);
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.scene.fog = new T.Fog(0x888888, 30, 120);
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 90 }); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.04;
    this.scene.add(s, s.target, this.hemi, this.fx.group);
    for (let i = 0; i < 5; i++) { const p = new T.PointLight(0xffffff, 0, 16, 1.7); this.pts.push(p); this.scene.add(p); }
    for (let i = 0; i < 2; i++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ fog: false, depthWrite: false, transparent: true, opacity: i ? 1 : 0 })); m.renderOrder = -10 + i; this.sky.push(m); this.scene.add(m); }
    this.lava = new T.MeshStandardMaterial({ color: 0x120402, emissive: LAVA, emissiveIntensity: 2.2, roughness: 0.6, emissiveMap: (() => { const c = cracks(26, 13, 5); c.wrapS = c.wrapT = T.MirroredRepeatWrapping; return c; })() });
    const w = game.world; this.fx.floor = (x, y) => w.floor(x, y);
    for (let z = 0; z < 6; z++) this.terrain(w, z);
    this.platforms(w); this.props(w);
    this.seal = new T.Group(); for (const x of [ARENA.a, ARENA.b]) { const m = new T.Mesh(new T.BoxGeometry(0.7, 26, DEPTH), new T.MeshStandardMaterial({ color: 0x220a04, emissive: LAVA, emissiveIntensity: 1.6, transparent: true, opacity: 0.75 })); m.position.set(x, ARENA.y + 12, -DEPTH / 2 + 1); this.seal.add(m); } this.scene.add(this.seal);
    this.thread = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 1, 6).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(1.2, 3, 2.6), fog: false })); this.scene.add(this.thread);
    const gm = glassMat(); for (let i = 0; i < 90; i++) { const m = new T.Mesh(new T.BoxGeometry(1, 0.14, 1.7), gm); m.visible = false; this.scene.add(m); this.glass.push(m); }
    for (let i = 0; i < 20; i++) { const m = new T.Mesh(new T.IcosahedronGeometry(0.55, 1), this.lava); m.visible = false; this.scene.add(m); this.slag.push(m); }
    this.comp = new EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
    this.comp.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), 0.55, 0.6, 0.9); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    addEventListener('resize', () => this.size()); this.size();
  }
  size() { const w = innerWidth || 1280, h = innerHeight || 720; this.r.setSize(w, h, false); this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fx.mat.uniforms.h.value = h * this.r.getPixelRatio() * 1.5; }
  private tex(n: string, srgb = false) {
    const k = this.texs.get(n); if (k) return k;
    const t = this.load.load(n); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; this.texs.set(n, t); return t;
  }
  private pbr(n: string, color = 0xffffff, o: T.MeshStandardMaterialParameters = {}) { return new T.MeshStandardMaterial({ map: this.tex(`tex/${n}_d.jpg`, true), normalMap: this.tex(`tex/${n}_n.jpg`), roughnessMap: this.tex(`tex/${n}_r.jpg`), color, ...o }); }

  // Malla del terreno: cara frontal, repisa con profundidad, techo y fondo de cueva.
  private terrain(w: World, z: number) {
    const R: [number, number][] = [[-20, 180], [180, 400], [400, 640], [300, 768], [768, 892], [-160, -20]];
    const [a, b] = R[z], st = 0.5, cave = z === 3 || z === 4;
    const fr: number[] = [], fu: number[] = [], tp: number[] = [], tu: number[] = [], bk: number[] = [], bu: number[] = [];
    const quad = (P: number[], U: number[], v: number[][], u: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); U.push(...u[i]); } };
    const S = 0.2, lo = -DEPTH, hi = 1.6;
    const wob = (x: number, y: number) => Math.sin(x * 0.9 + y * 1.3) * 0.12 + Math.sin(x * 2.3 - y * 0.7) * 0.07;
    for (let x = a; x < b; x += st) {
      const x1 = x + st, m = x + st / 2;
      const A = w.air(x + 0.001), B = w.air(x1 - 0.001);
      const n = Math.min(A.length, B.length);
      // Suelo sólido bajo cada tramo de aire
      for (let i = 0; i < n; i++) {
        const upper = i === n - 1 && A[i][1] > 900;
        if (upper === cave && !(cave && A[i][0] < -8)) continue;
        const y0 = A[i][0], y1 = B[i][0], base0 = i > 0 ? A[i - 1][1] : BOTTOM, base1 = i > 0 ? B[i - 1][1] : BOTTOM;
        const rows = Math.max(1, Math.ceil(Math.min(60, Math.max(y0 - base0, 1)) / 6));
        for (let k = 0; k < rows; k++) { const p0 = base0 + (y0 - base0) * k / rows, p1 = base0 + (y0 - base0) * (k + 1) / rows, q0 = base1 + (y1 - base1) * k / rows, q1 = base1 + (y1 - base1) * (k + 1) / rows; quad(fr, fu, [[x, p0, hi + wob(x, p0)], [x1, q0, hi + wob(x1, q0)], [x1, q1, hi + wob(x1, q1)], [x, p1, hi + wob(x, p1)]], [[x * S, p0 * S], [x1 * S, q0 * S], [x1 * S, q1 * S], [x * S, p1 * S]]); }
        const back = (q: number) => Math.sin(q * 0.4) * 0.3 + 0.35;
        quad(tp, tu, [[x, y0, hi + wob(x, y0)], [x1, y1, hi + wob(x1, y1)], [x1, y1, -2.2], [x, y0, -2.2]], [[x * S, 0], [x1 * S, 0], [x1 * S, 0.75], [x * S, 0.75]]);
        quad(tp, tu, [[x, y0, -2.2], [x1, y1, -2.2], [x1, y1 + back(x1), lo], [x, y0 + back(x), lo]], [[x * S, 0.75], [x1 * S, 0.75], [x1 * S, 2.1], [x * S, 2.1]]);
        if (cave) {
          const c0 = Math.min(A[i][1], 60), c1 = Math.min(B[i][1], 60);
          quad(tp, tu, [[x1, c1, hi], [x, c0, hi], [x, c0 - 0.4, lo], [x1, c1 - 0.4, lo]], [[x1 * S, 0], [x * S, 0], [x * S, 2], [x1 * S, 2]]);
          const H = Math.max(1, Math.ceil((c0 - y0) / 5));
          for (let k = 0; k < H; k++) { const u0 = y0 + (c0 - y0) * k / H, u1 = y0 + (c0 - y0) * (k + 1) / H, v0 = y1 + (c1 - y1) * k / H, v1 = y1 + (c1 - y1) * (k + 1) / H, zz = (q: number, e: number) => lo + Math.sin(q * 0.7) * 0.5 + Math.sin(e * 0.9 + q * 0.3) * 0.5; quad(bk, bu, [[x, u0, zz(x, u0)], [x1, v0, zz(x1, v0)], [x1, v1, zz(x1, v1)], [x, u1, zz(x, u1)]], [[x * S * 0.8, u0 * S * 0.8], [x1 * S * 0.8, v0 * S * 0.8], [x1 * S * 0.8, v1 * S * 0.8], [x * S * 0.8, u1 * S * 0.8]]); }
        }
      }
      if (A.length !== B.length || Math.abs(A[A.length - 1][0] - B[B.length - 1][0]) > 3) { /* borde de pozo: lo cubren las paredes laterales */ }
      // Pared lateral cuando un tramo de aire acaba (pozos y bocas de cueva)
      const N = w.air(m + st); const sideAt = m + st / 2;
      const gaps = (P: [number, number][], Q: [number, number][]) => { for (const [f, c] of P) { let y = f; const e = Math.min(c, 60); for (const [g, h] of Q) { if (h < y || g > e) continue; if (g > y + 1.5) side(y, g); y = Math.max(y, h); } if (e > y + 1.5) side(y, e); } };
      const side = (y0: number, y1: number) => { const k = Math.ceil((y1 - y0) / 5); for (let i = 0; i < k; i++) { const p = y0 + (y1 - y0) * i / k, q = y0 + (y1 - y0) * (i + 1) / k; const v = [[sideAt, p, hi], [sideAt, p, lo], [sideAt, q, lo], [sideAt, q, hi]], u = [[0, p * S], [2, p * S], [2, q * S], [0, q * S]]; quad(fr, fu, v, u); quad(fr, fu, [...v].reverse(), [...u].reverse()); } };
      const here = w.air(m); if (here.length !== N.length || here.some((q, i) => Math.abs(Math.min(q[1], 99) - Math.min(N[i][1], 99)) > 3)) { gaps(here, N); gaps(N, here); }
    }
    const mk = (P: number[], U: number[], mt: T.Material) => { if (!P.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); const o = new T.Mesh(g, mt); o.receiveShadow = true; o.frustumCulled = false; this.scene.add(o); };
    mk(fr, fu, this.pbr(ZTEX[z][0], TINT[z])); mk(tp, tu, this.pbr(ZTEX[z][1], TINT[z], { side: T.DoubleSide })); mk(bk, bu, this.pbr(ZTEX[z][0], z === 3 ? 0x8a94a4 : 0x9a7468, { side: T.DoubleSide }));
  }
  private put(gs: T.BufferGeometry[], m: T.Material, cast = true) { if (!gs.length) return; const o = new T.Mesh(join(...gs), m); o.castShadow = cast; o.receiveShadow = true; this.scene.add(o); return o; }
  private boulder(r: number, sx = 1, sy = 1, sz = 1) { let g: T.BufferGeometry = new T.IcosahedronGeometry(r, r > 2 ? 16 : 5); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); const p = g.attributes.position, o = rs() * 50; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, n = 1 + 0.16 * Math.sin(x * 3 + o) * Math.cos(y * 3 + o) + 0.1 * Math.sin(z * 5 + x * 4 + o) + 0.05 * Math.sin(x * 9 + y * 7 + o) + 0.03 * Math.sin(z * 15 - y * 11) + (r > 2 ? 0.05 * Math.abs(Math.sin(x * 17 + o) * Math.sin(y * 21 + z * 9)) + 0.012 * Math.sin(y * 34) : 0); p.setXYZ(i, x * n * r * sx, y * n * r * sy, z * n * r * sz); } g.computeVertexNormals(); return g; }
  private platforms(w: World) {
    const rock: T.BufferGeometry[] = [], deep: T.BufferGeometry[] = [], brick: T.BufferGeometry[] = [], wood: T.BufferGeometry[] = [];
    const box = (x: number, y: number, wd: number, h: number, dp: number, z = 0) => { const g = new T.BoxGeometry(wd, h, dp); const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal; g.translate(x, y, z); for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); if (Math.abs(n.getY(i)) > 0.5) u.setXY(i, X * 0.3, Z * 0.3); else if (Math.abs(n.getX(i)) > 0.5) u.setXY(i, Z * 0.3, Y * 0.3); else u.setXY(i, X * 0.3, Y * 0.3); } return g; };
    for (const p of w.plats) {
      const x = (p.x0 + p.x1) / 2, wd = p.x1 - p.x0, y = p.y0;
      if (p.kind === 'rock') { const under = y < w.surf(x) - 2, l = under ? deep : rock; const g = this.boulder(wd / 2, 1.04, 0.3, 0.42), q = g.attributes.position; g.translate(x, y - wd * 0.12, -0.3); for (let i = 0; i < q.count; i++) if (q.getY(i) > y) q.setY(i, y); g.computeVertexNormals(); l.push(g); if (!under) l.push(this.boulder(1, 1.1, Math.max(1, (y - w.surf(x)) * 0.55), 0.9).translate(x, (y + w.surf(x)) / 2 - 0.8, -3)); }
      else if (p.kind === 'brick') { brick.push(box(x, y - 0.3, wd, 0.6, 3, -0.4), box(x, y - 0.75, wd - 0.8, 0.35, 2.4, -0.5)); const g = w.floor(x, y - 1); for (const s of [-1, 1]) if (y - g < 9) brick.push(box(x + s * (wd / 2 - 0.7), (y + g) / 2 - 0.6, 0.8, y - g, 0.9, -1.8)); }
      else { const t = limb(wd * 0.92, 0.42, 0.22); t.rotateZ(Math.PI / 2 + 0.02); t.translate(p.x0 + 0.2, y - 0.36, -0.2); wood.push(t); wood.push(at(limb(2.2, 0.16, 0.05), x + 1, y - 0.3, -0.4, 0, 0, 2.6)); }
    }
    this.put(rock, this.pbr('cliff_side', TINT[0])); this.put(deep, this.pbr('dark_rock', 0xd0d4e0)); this.put(brick, this.pbr('castle_brick_07', TINT[2])); this.put(wood, this.pbr('bark_brown_02', 0x9a958c));
    // Arcos, torres y muros rotos de las ruinas
    const far: T.BufferGeometry[] = [];
    for (let x = 404; x < 596; x += rr(9, 15)) { const g = w.surf(x), h = rr(6, 17), z = rr(-7.5, -4.5), wd = rr(3, 6); for (let k = 0; k < 5; k++) far.push(box(x + (k - 2) * wd / 5, g + h * (0.55 + 0.45 * rs()) / 2 - 1, wd / 5, h * (0.55 + 0.45 * rs()), 1.1, z)); }
    for (let x = 415; x < 590; x += 26) { const g = w.surf(x), a = new T.TorusGeometry(4, 0.7, 6, 20, Math.PI); a.translate(x, g + 6, -7); far.push(a, box(x - 4, g + 2.5, 1.4, 8, 1.4, -7), box(x + 4, g + 2.5, 1.4, 8, 1.4, -7)); }
    for (let x = -138; x < -62; x += 12) far.push(box(x, 3.4, 1.4, 7.4, 1.4, -6.5), box(x + 6, 7.4, 12, 1, 1.6, -6.5));
    this.put(far, this.pbr('castle_brick_07', 0x8f8a90));
  }
  private props(w: World) {
    // Rocas de costa
    const cr: T.BufferGeometry[] = [], fr: T.BufferGeometry[] = [], dr: T.BufferGeometry[] = [], tr: T.BufferGeometry[] = [], ft: T.BufferGeometry[] = [];
    for (let x = -18; x < 182; x += rr(1.6, 4.5)) { const r = rr(0.25, 1.5), z = rr(-8, -2.4); cr.push(this.boulder(r, rr(1, 1.6), rr(0.6, 1.1), 1).translate(x, w.surf(x) + r * 0.15, z)); }
    for (let x = -30; x < 200; x += rr(14, 26)) cr.push(this.boulder(rr(5, 9), 1.5, rr(0.8, 1.7), 1).translate(x, rr(-2, 3), rr(-55, -28)));
    for (let x = 182; x < 402; x += rr(2, 5)) { const r = rr(0.2, 0.9); fr.push(this.boulder(r, 1.3, 0.8, 1).translate(x, w.surf(x) + r * 0.1, rr(-8, -2.4))); }
    // Árboles quemados
    const tree = (x: number, y: number, z: number, h: number, l: T.BufferGeometry[]) => { const g = limb(h, 0.16, 0.42 + h * 0.012, 1), p = g.attributes.position, u = g.attributes.uv; const o = rs() * 9; for (let i = 0; i < p.count; i++) { const k = -p.getY(i) / h; p.setX(i, p.getX(i) + Math.sin(k * 3 + o) * 0.35); u.setXY(i, u.getX(i) * 2, k * h / 3); } g.computeVertexNormals(); g.translate(x, y + h - 0.6, z); l.push(g); for (let k = 0; k < 6; k++) { const by = y + h * rr(0.35, 0.95); l.push(at(limb(rr(1.2, 3.4), 0.1, 0.02), x, by, z, rr(-0.6, 0.6), 0, (rs() < 0.5 ? 1 : -1) * rr(1.7, 2.5))); } };
    for (let x = 176; x < 404; x += rr(2.6, 6)) tree(x, w.surf(x), rr(-8.4, -3.4), rr(11, 19), tr);
    for (let x = 160; x < 420; x += rr(2.2, 5)) tree(x, rr(2, 7), rr(-42, -14), rr(18, 32), ft);
    const dead: T.BufferGeometry[] = []; for (let x = 184; x < 396; x += rr(18, 30)) tree(x, w.surf(x) - 3, 5.2, 24, dead);
    // Estalactitas y rocas de caverna
    for (let x = 303; x < 800; x += rr(1.3, 3.4)) { const a = w.air(x)[0]; if (a[1] > 900) continue; const h = rr(0.6, 3.2), z = rr(-7.5, -1.8); dr.push(at(new T.ConeGeometry(rr(0.2, 0.55), h, 7), x, a[1] - h / 2 + 0.3, z, Math.PI)); if (rs() < 0.7) { const r = rr(0.3, 1.1); dr.push(this.boulder(r, 1.2, 0.9, 1).translate(x, a[0] + r * 0.15, rr(-7.5, -2.6))); } }
    const bark = this.pbr('bark_brown_02', 0x85807a);
    this.put(cr, this.pbr('cliff_side', 0x9a8f8a)); this.put(fr, this.pbr('mossy_rock', 0x8a938a)); this.put(tr, bark); this.put(ft, this.pbr('bark_brown_02', 0x5a5c5c), false); this.put(dead, new T.MeshBasicMaterial({ color: 0x07090a }), false); this.put(dr, this.pbr('dark_rock', 0xc4cad6));
    // Mar
    const sea = new T.Mesh(new T.PlaneGeometry(420, 160).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0x27394a, roughness: 0.16, metalness: 0.55, normalMap: this.tex('tex/coast_sand_rocks_02_n.jpg'), normalScale: new T.Vector2(0.25, 0.25) })); sea.position.set(-40, -3.2, -89); this.scene.add(sea); this.sea = sea;
    // Estatuas de vidrio: la gente de Oriel
    const st: T.BufferGeometry[] = [];
    for (const x of [22, 70, 118, 121, 166, 191, 238, 291, 326, 398, 407, 418, 436, 465, 490, 519, 545, 570, 573]) { const y = w.surf(x), z = rr(-3.4, -1.9), f = rs() < 0.5 ? 1 : -1, up = rr(0.3, 2.7); const g = join(limb(0.95, 0.3, 0.34, 1).translate(0, 0.98, 0), limb(0.55, 0.2, 0.17).translate(0, 1.5, 0), new T.SphereGeometry(0.13, 12, 10).scale(1, 1.2, 1).translate(0.03, 1.74, 0), at(limb(0.55, 0.065, 0.035), 0, 1.42, 0.2, 0, 0, up * f), at(limb(0.55, 0.065, 0.035), 0, 1.42, -0.2, 0, 0, 0.35 * f)); st.push(g.translate(x, y, z)); }
    this.put(st, glassMat());
    // Venas de vidrio en las cavernas
    const cy: T.BufferGeometry[] = []; for (let x = 304; x < 766; x += rr(4, 9)) { const a = w.air(x)[0]; for (let k = 0; k < 5; k++) { const h = rr(0.4, 1.7); cy.push(at(new T.ConeGeometry(0.13, h, 5), x + rr(-0.6, 0.6), a[0] + h * 0.35, rr(-6.5, -2.6), rr(-0.4, 0.4), 0, rr(-0.5, 0.5))); } }
    this.put(cy, new T.MeshStandardMaterial({ color: 0x0c3a36, emissive: TEAL, emissiveIntensity: 0.85, roughness: 0.1 }));
    // Lava y calderos del Horno Menor
    const lv: T.BufferGeometry[] = [], pil: T.BufferGeometry[] = []; for (let x = 772; x < 888; x += 11) { lv.push(tileY(new T.BoxGeometry(1.5, 34, 0.3), 12).translate(x + 5, -8, -DEPTH + 0.9)); pil.push(new T.CylinderGeometry(1.1, 1.5, 34, 9).translate(x, -8, -DEPTH + 1.6)); }
    lv.push(tileX(new T.BoxGeometry(122, 0.25, 0.8), 60).translate(829, -21.75, -7)); this.put(lv, this.lava, false); this.put(pil, this.pbr('volcanic_rock_tiles', 0xc0a090));
    // Faroles, anillos y fragmentos
    for (const [x, y] of LANTERNS) {
      const gy = y < 0 ? w.ground(x, y + 4) : w.surf(x), m = new T.MeshStandardMaterial({ color: 0x0a1a18, emissive: TEAL, emissiveIntensity: 0.4, roughness: 0.2 });
      const iron = new T.MeshStandardMaterial({ color: 0x15110f, roughness: 0.5, metalness: 0.7 });
      const a = new T.Mesh(join(new T.CylinderGeometry(0.06, 0.12, 3, 8).translate(x, gy + 1.5, -1.6), at(new T.TorusGeometry(0.42, 0.04, 6, 16, Math.PI), x + 0.42, gy + 3, -1.6), new T.ConeGeometry(0.3, 0.25, 6).translate(x + 0.84, gy + 2.98, -1.6), new T.CylinderGeometry(0.5, 0.65, 0.3, 8).translate(x, gy + 0.1, -1.6)), iron); a.castShadow = true;
      const b = new T.Mesh(new T.OctahedronGeometry(0.27).scale(1, 1.4, 1).translate(x + 0.84, gy + 2.6, -1.6), m); this.scene.add(a, b); this.lamps.push({ m, x: x + 0.84, y: gy + 2.6 });
    }
    for (const [x, y] of ANCHORS) { const m = new T.Mesh(new T.TorusGeometry(0.55, 0.08, 8, 28), new T.MeshStandardMaterial({ color: 0x3a2808, emissive: GOLD, emissiveIntensity: 1.8 })); m.position.set(x, y, 0); this.scene.add(m); this.rings.push(m); }
    for (const [x, y] of FRAGMENTS) { const m = new T.Mesh(new T.OctahedronGeometry(0.34).scale(0.7, 1.3, 0.3), new T.MeshStandardMaterial({ color: 0x402a08, emissive: GOLD, emissiveIntensity: 2.4 })); m.position.set(x, y, 0); this.scene.add(m); this.frags.push(m); }
  }

  addShake(k: number) { this.shake = Math.min(1.6, this.shake + k); }
  private setSky(i: number) {
    const m = MOODS[i], s = this.sky[this.front = 1 - this.front].material as T.MeshBasicMaterial;
    let t = this.skyTex.get(m.sky); if (!t) { t = this.load.load(`sky/${m.sky}.jpg`); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; this.skyTex.set(m.sky, t); }
    s.map = t; s.color.set(m.tint); s.needsUpdate = true; s.userData.v = m.v; this.sky[this.front].renderOrder = -9; this.sky[1 - this.front].renderOrder = -10; s.opacity = this.zone < 0 ? 1 : 0;
    if (this.zone < 0) { (this.scene.fog as T.Fog).color.set(m.fog); }
    this.zone = i;
  }
  preload() { MOODS.forEach(m => { if (!this.skyTex.has(m.sky)) { const t = this.load.load(`sky/${m.sky}.jpg`); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; this.skyTex.set(m.sky, t); } }); }
  aim() {
    const i = this.game.input; this.ray.setFromCamera(new T.Vector2(i.mouse.x * 2 - 1, 1 - i.mouse.y * 2), this.cam);
    const v = new T.Vector3(); if (this.ray.ray.intersectPlane(this.plane, v)) { i.aim.x = v.x; i.aim.y = v.y; }
  }
  clearViews() { for (const v of this.views.values()) { v.root.removeFromParent(); v.dispose(); } this.views.clear(); }

  frame(real: number, sim: number) {
    const g = this.game, p = g.p, w = g.world, fx = this.fx, t = g.time;
    // Actores
    for (const a of [p, ...g.foes, g.boss]) {
      const far = Math.abs(a.x - p.x) > 45;
      let v = this.views.get(a.id);
      if (!v) { if (far) continue; v = makeView(a.kind); this.views.set(a.id, v); this.scene.add(v.root); if (a === p) this.dren = v as DrenView; }
      if (far) { v.root.visible = false; continue; }
      if (a === p && this.menu) { this.dren.show(real, performance.now() / 1000); v.root.position.set(p.x, p.y, 0); v.root.visible = true; }
      else v.update(a, g, sim);
      if (a.burn > 0 && !a.dead && Math.random() < sim * 30) fx.flame(a.x + (Math.random() - 0.5) * a.w, a.y + Math.random() * a.h, 0.6);
    }
    const hand = new T.Vector3(); if (this.dren) this.dren.rig.hand.getWorldPosition(hand);
    // Fuego
    const n = (r: number) => { const k = r * sim; return Math.floor(k) + (Math.random() < k % 1 ? 1 : 0); };
    if (true) for (let i = n(this.menu ? 90 : 45) || (this.menu && Math.random() < real * 90 ? 1 : 0); i > 0; i--) fx.flame(hand.x, hand.y, this.menu ? 0.42 : 0.28);
    for (const f of g.flames) {
      for (let i = n(210); i > 0; i--) fx.flame(f.x, f.y, 1.25, f.vx, f.vy);
      for (let i = n(620); i > 0; i--) { const q = f.path[Math.floor(Math.random() * f.path.length)]; if (q) fx.flame(q.x, q.y, 0.95); }
      if (!f.off) for (let i = n(60); i > 0; i--) { const k = Math.random(), q = f.path[0] ?? f; fx.flame(hand.x + (q.x - hand.x) * k, hand.y + (q.y - hand.y) * k, 0.35); }
    }
    if (g.vein) { const v = g.vein; for (let i = n(170); i > 0; i--) fx.p(v.x + (Math.random() - 0.5) * 1.6, v.y + 0.05, { vy: 1 + Math.random() * 4, life: 0.35, size: 0.4, col: TEAL, end: GOLD, z: Math.random() * 1.5 - 0.3 }); }
    for (const s of g.shots) {
      if (s.kind === 'trail') for (let i = n(260); i > 0; i--) fx.flame(s.x - Math.sign(s.vx) * Math.random() * 1.1, s.y + Math.random() * 0.9, 0.9, s.vx);
      else if (s.kind === 'wave') for (let i = n(170); i > 0; i--) fx.p(s.x, s.y + 0.1, { vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 6, life: 0.3, size: 0.45, col: GOLD, end: LAVA, grav: 14 });
      else for (let i = n(110); i > 0; i--) fx.p(s.x + (Math.random() - 0.5) * 0.3, s.y, { vy: s.kind === 'slag' ? 3 : 0.5, life: 0.35, size: s.kind === 'slag' ? 0.8 : 0.5, col: s.mine ? TEAL : GOLD, end: LAVA });
    }
    let si = 0; for (const s of g.shots) if (s.kind === 'slag' && si < this.slag.length) { const m = this.slag[si++]; m.visible = true; m.position.set(s.x, s.y, 0); m.rotation.set(t * 5, t * 4, 0); if (Math.random() < sim * 60) fx.p(s.x + (Math.random() - 0.5) * 2, w.floor(s.x, s.y) + 0.1, { vy: 1, life: 0.3, size: 0.35, col: LAVA }); } for (; si < this.slag.length; si++) this.slag[si].visible = false;
    for (const f of g.boss.fissures) for (let i = n(f.t < 1.2 ? 40 : 260); i > 0; i--) fx.p(f.x + (Math.random() - 0.5) * 2.6, ARENA.y + 0.1, { vy: f.t < 1.2 ? 1 : 5 + Math.random() * 6, life: f.t < 1.2 ? 0.4 : 0.45, size: f.t < 1.2 ? 0.25 : 1, col: GOLD, end: LAVA });
    // Ambiente
    const zn = w.zone(p.x, p.y + 1);
    if (Math.random() < real * 26) { const x = this.focus.x + (Math.random() - 0.5) * 34, y = this.focus.y + (Math.random() - 0.5) * 18; const c = zn === 4 ? LAVA : zn === 3 ? TEAL : zn === 1 ? ASH : MOTE; fx.p(x, y, { vx: -0.7, vy: zn === 4 ? 1.6 : zn === 1 ? -0.8 : 0.2, life: 4, size: zn === 1 ? 0.12 : 0.08, col: c, end: c, drag: 0, z: Math.random() * 6 - 4 }); }
    // Vidrio, hilo, fragmentos
    this.glass.forEach((m, i) => { const s = w.glass[i]; m.visible = !!s; if (!s) return; const l = Math.hypot(s.x1 - s.x0, s.y1 - s.y0); m.position.set((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2 - 0.07, 0); m.scale.set(l * 1.08 + 0.02, 1, 1); m.rotation.z = Math.atan2(s.y1 - s.y0, s.x1 - s.x0); });
    const z = p.state === 'zip' && p.target; this.thread.visible = !!z;
    if (z) { const T_ = p.target as any, tx = T_.x, ty = T_.cy ?? T_.y, dx = tx - hand.x, dy = ty - hand.y; this.thread.position.set((tx + hand.x) / 2, (ty + hand.y) / 2, 0); this.thread.scale.x = Math.hypot(dx, dy); this.thread.rotation.z = Math.atan2(dy, dx); }
    const now = performance.now() / 1000;
    this.frags.forEach((m, i) => { m.visible = !g.save.frags.includes(i); m.rotation.y = now * 1.5; m.position.y = FRAGMENTS[i][1] + Math.sin(now * 2 + i) * 0.15; });
    this.rings.forEach((m, i) => { m.rotation.y = now + i; });
    this.lava.emissiveIntensity = 2 + Math.sin(now * 1.7) * 0.4; this.seal.visible = w.seal;
    // Luces: brazo, fuego 1, fuego 2, destello, farol o jefa
    const [l0, l1, l2, l3, l4] = this.pts, head = g.flames[0] ?? (g.vein ? { x: g.vein.x, y: g.vein.y + 0.5 } : g.shots.find(s => s.kind === 'trail'));
    l0.position.set(hand.x + p.face * 0.3, hand.y, 1.0); l0.color.copy(TEAL); l0.intensity = (this.menu ? 2.6 : 3) + Math.sin(now * 13) * 0.4;
    l1.color.copy(TEAL); l1.intensity = head ? 34 + Math.sin(now * 31) * 6 : 0; if (head) l1.position.set(head.x, head.y, 1.4);
    const f2 = g.flames[1] ?? g.shots.find(s => !s.mine); l2.color.copy(g.flames[1] ? TEAL : GOLD); l2.intensity = f2 ? 15 : 0; if (f2) l2.position.set(f2.x, f2.y + 0.4, 1.3);
    l3.position.copy(fx.flashPos); l3.color.copy(fx.flashCol); l3.intensity = fx.flash * 24;
    if (g.boss.up) { l4.color.copy(LAVA); l4.position.set(g.boss.x, g.boss.y + 3, 3.4); l4.intensity = 90; l4.distance = 24; }
    else { const q = this.lamps.reduce((a, b) => Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a); l4.color.copy(TEAL); l4.position.set(q.x, q.y, -0.6); l4.intensity = 26; l4.distance = 13; }
    this.lamps.forEach(l => l.m.emissiveIntensity = Math.abs(l.x - 0.84 - g.save.x) < 1 ? 3.4 : 0.6);
    if (p.state === 'dodge' || p.state === 'zip') for (let i = n(150); i > 0; i--) fx.p(p.x + (Math.random() - 0.5) * 0.4, p.y + Math.random() * 1.8, { life: 0.28, size: 0.3, col: TEAL, end: DARK });
    fx.update(sim || real * (this.menu ? 1 : 0.05));

    // Cámara
    const tgt = p.target as any, chase = p.state === 'zip' || (!p.ground && g.combo.n > 0 && g.combo.t > 0.7);
    let gx = p.x + p.face * 1.8, gy = p.y + 3.1, gd = 16.5, k = 5;
    const air = g.foes.filter(f => f.launched && !f.dead && Math.abs(f.x - p.x) < 9).sort((a, b) => b.y - a.y)[0];
    if (chase || (air && g.slowT > 0)) { const o = p.state === 'zip' && tgt ? tgt : air ?? p; gx = (p.x + o.x) / 2; gy = (p.y + o.y) / 2 + 1.1; gd = 12.5 + Math.min(6, Math.hypot(p.x - o.x, p.y - o.y) * 0.6); k = 8; }
    if (g.boss.state !== 'dormant' && !g.boss.dead) { gx = (p.x * 1.3 + g.boss.x) / 2.3; gy = Math.max(p.y + 2, ARENA.y + 4.6); gd = 23 + Math.min(6, Math.abs(p.x - g.boss.x) * 0.25); }
    if (p.state === 'finish') { const f = p.target as any; gx = (p.x + f.x) / 2; gy = p.y + (f === g.boss ? 3 : 1.2); gd = f === g.boss ? 15 : 7; k = 7; }
    if (p.state === 'super') { gd = 14; k = 9; }
    if (this.menu) { gx = p.x + (this.menu === 'select' ? 0.75 : 3.4); gy = p.y + (this.menu === 'select' ? 1.12 : 1.9); gd = this.menu === 'select' ? 4.6 : 10; k = 3.5; }
    const e = 1 - Math.exp(-k * real);
    if (Math.abs(this.focus.x - gx) > 40) this.focus.set(gx, gy, 0);
    this.focus.x += (gx - this.focus.x) * e; this.focus.y += (gy - this.focus.y) * e; this.dist += (gd - this.dist) * e * 0.8;
    this.shake = Math.max(0, this.shake - real * 3.2); const sh = this.shake * this.shake * 0.35;
    this.orb += ((this.menu ? Math.sin(now * 0.25) * 0.12 : 0) - this.orb) * e;
    const under = p.y < w.surf(p.x) - 4, lift = this.menu ? 0.02 : under ? 0.09 : 0.12;
    this.cam.position.set(this.focus.x + Math.sin(this.orb) * this.dist + (Math.random() - 0.5) * sh, this.focus.y + this.dist * lift + (Math.random() - 0.5) * sh, Math.cos(this.orb) * this.dist);
    this.cam.lookAt(this.focus.x, this.focus.y, 0); this.cam.rotation.z += (Math.random() - 0.5) * sh * 0.03; this.cam.updateMatrixWorld();
    this.aim();

    // Atmósfera
    this.sea.visible = this.focus.x < 172;
    if (zn !== this.zone) this.setSky(zn);
    const m = MOODS[zn], q = 1 - Math.exp(-1.8 * real), fog = this.scene.fog as T.Fog, C = new T.Color();
    fog.color.lerp(C.set(m.fog), q); fog.near += (m.near - fog.near) * q; fog.far += (m.far - fog.far) * q; this.scene.background = fog.color;
    this.sun.color.lerp(C.set(m.sun), q); this.sun.intensity += (m.sunI - this.sun.intensity) * q; this.hemi.color.lerp(C.set(m.hemi), q); this.hemi.intensity += (m.hemiI - this.hemi.intensity) * q;
    this.sun.position.set(this.focus.x + 14, this.focus.y + 22, 24); this.sun.target.position.set(this.focus.x, this.focus.y, 0);
    const D = 300, H = 2 * Math.tan(this.cam.fov * Math.PI / 360) * D * 1.25, W = H * this.cam.aspect;
    this.sky.forEach((s, i) => {
      s.position.set(0, 0, -D).applyMatrix4(this.cam.matrixWorld); s.quaternion.copy(this.cam.quaternion); s.scale.set(W, H, 1);
      const mt = s.material as T.MeshBasicMaterial; if (i === this.front) mt.opacity = Math.min(1, mt.opacity + real * 0.8);
      if (mt.map) { const rx = 0.2; mt.map.repeat.set(rx, rx * (4096 / 1280) / this.cam.aspect); mt.map.offset.set(0.5 + this.focus.x * 0.0004, (mt.userData.v ?? 0.15) + Math.max(-0.05, Math.min(0.12, this.focus.y * 0.002))); }
    });
    this.comp.render(real);
  }
}
const ASH = new T.Color(0.5, 0.5, 0.5), MOTE = new T.Color(0.6, 0.5, 0.35), DARK = new T.Color(0, 0.1, 0.12);
