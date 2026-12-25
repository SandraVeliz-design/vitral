import * as T from 'three';
import { GOLD, LAVA, TEAL, glassMat } from './models';

const N = 7000, SH = 420;
const rnd = (a: number, b = -a) => b + Math.random() * (a - b);
interface Opt { vx?: number; vy?: number; vz?: number; life?: number; size?: number; col?: T.Color; end?: T.Color; grav?: number; drag?: number; z?: number }

export class Fx {
  group = new T.Group();
  private pos = new Float32Array(N * 3); private col = new Float32Array(N * 3); private siz = new Float32Array(N);
  private v = new Float32Array(N * 3); private st = new Float32Array(N * 5); // vida, total, tamaño, gravedad, freno
  private c0 = new Float32Array(N * 3); private c1 = new Float32Array(N * 3); private n = 0;
  private geo = new T.BufferGeometry(); mat: T.ShaderMaterial;
  private shards: T.InstancedMesh; private sh: { p: T.Vector3; v: T.Vector3; r: T.Euler; w: T.Vector3; t: number; s: number }[] = []; private shN = 0;
  private arcs: { m: T.Mesh; t: number; d: number }[] = []; private arcN = 0;
  private rings: { m: T.Mesh; t: number; d: number; r: number }[] = []; private ringN = 0;
  flash = 0; flashPos = new T.Vector3(); flashCol = new T.Color();
  floor: (x: number, y: number) => number = () => -999;

  constructor() {
    const g = this.geo;
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3)); g.setAttribute('color', new T.BufferAttribute(this.col, 3)); g.setAttribute('size', new T.BufferAttribute(this.siz, 1));
    this.mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 900 } },
      vertexShader: 'attribute float size; attribute vec3 color; varying vec3 c; varying float r; uniform float h; void main(){ c=color; r=fract(position.z*37.7); vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=size*h/-m.z; }',
      fragmentShader: 'varying vec3 c; varying float r; float n(vec2 p){ return sin(p.x*3.1+r*40.)*sin(p.y*2.7+r*23.)+.5*sin(p.x*6.3-p.y*5.1+r*61.); } void main(){ vec2 p=(gl_PointCoord-.5)*2.; float y=-p.y; p.x+=n(p*1.6)*.16*(1.+y); p.x*=1.25+max(0.,y)*1.5; float a=max(0.,1.-length(p)); a*=.9+.2*n(p*1.7+3.); a=clamp(a,0.,1.); a*=a*1.5; gl_FragColor=vec4(c*a,a); }',
    });
    const pts = new T.Points(g, this.mat); pts.frustumCulled = false; pts.renderOrder = 10; this.group.add(pts);
    const sg = new T.TetrahedronGeometry(0.14); sg.scale(1, 1.6, 0.35);
    this.shards = new T.InstancedMesh(sg, glassMat(), SH); this.shards.frustumCulled = false; this.shards.castShadow = true; this.group.add(this.shards);
    const z = new T.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < SH; i++) { this.sh.push({ p: new T.Vector3(), v: new T.Vector3(), r: new T.Euler(), w: new T.Vector3(), t: 0, s: 1 }); this.shards.setMatrixAt(i, z); }
    // Estelas de golpe
    const ag = new T.RingGeometry(0.62, 1, 40, 1, 0, 2.5), uv = ag.attributes.uv, ap = ag.attributes.position;
    for (let i = 0; i < ap.count; i++) { let a = Math.atan2(ap.getY(i), ap.getX(i)); if (a < -0.01) a += Math.PI * 2; uv.setXY(i, a / 2.5, (Math.hypot(ap.getX(i), ap.getY(i)) - 0.62) / 0.38); }
    for (let i = 0; i < 14; i++) {
      const m = new T.Mesh(ag, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, c: { value: new T.Color() } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float k; uniform vec3 c; void main(){ float e=smoothstep(0.,.9,u.y)*(1.-smoothstep(.93,1.,u.y)*.4); float t=smoothstep(k*1.6-1.,k*1.6-.1,1.-u.x)*smoothstep(0.,.25,k*3.-(1.-u.x)*1.2); float a=e*t*(1.-k); gl_FragColor=vec4(mix(c,vec3(1.),pow(u.y,5.)*.8)*a*1.25,a);}' }));
      m.visible = false; m.renderOrder = 11; this.group.add(m); this.arcs.push({ m, t: 0, d: 0.2 });
    }
    for (let i = 0; i < 12; i++) { const m = new T.Mesh(new T.RingGeometry(0.95, 1, 64), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 11; this.group.add(m); this.rings.push({ m, t: 0, d: 0.4, r: 2 }); }
  }
  p(x: number, y: number, o: Opt = {}) {
    const i = this.n = (this.n + 1) % N, a = o.col ?? TEAL, b = o.end ?? a;
    this.pos.set([x, y, o.z ?? rnd(0.35)], i * 3); this.v.set([o.vx ?? 0, o.vy ?? 0, o.vz ?? 0], i * 3);
    const l = o.life ?? 0.5; this.st.set([l, l, o.size ?? 0.3, o.grav ?? 0, o.drag ?? 1.5], i * 5);
    this.c0.set([a.r, a.g, a.b], i * 3); this.c1.set([b.r, b.g, b.b], i * 3);
  }
  burst(x: number, y: number, n: number, sp: number, o: Opt = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = sp * (0.25 + Math.random()); this.p(x, y, { ...o, vx: Math.cos(a) * s + (o.vx ?? 0), vy: Math.sin(a) * s + (o.vy ?? 0), life: (o.life ?? 0.5) * (0.5 + Math.random()), size: (o.size ?? 0.2) * (0.5 + Math.random()) }); } }
  flame(x: number, y: number, s = 1, vx = 0, vy = 0) {
    this.p(x + rnd(0.2) * s, y + rnd(0.2) * s, { vx: vx * 0.22 + rnd(0.9), vy: vy * 0.22 + rnd(4, 1.4), life: rnd(0.46, 0.2), size: rnd(1.25, 0.6) * s, col: Math.random() < 0.12 ? CORE : HOT, end: DEEP, drag: 2 });
    if (Math.random() < 0.22) this.p(x, y, { vx: vx * 0.3 + rnd(3), vy: rnd(5, 0), life: rnd(1, 0.4), size: 0.1, col: GOLD, end: LAVA, grav: 3 });
  }
  shard(x: number, y: number, n: number, sp = 7, s = 1) {
    for (let k = 0; k < n; k++) { const q = this.sh[this.shN = (this.shN + 1) % SH]; const a = Math.random() * 6.28; q.p.set(x + rnd(0.4) * s, y + rnd(0.8) * s, rnd(0.4)); q.v.set(Math.cos(a) * sp * Math.random(), Math.abs(Math.sin(a)) * sp * Math.random() + 2, rnd(3)); q.w.set(rnd(12), rnd(12), rnd(12)); q.t = rnd(2.6, 1.2); q.s = rnd(1.5, 0.4) * s; }
  }
  arc(x: number, y: number, face: number, r: number, rot: number, col: T.Color, d = 0.2, tilt = 0.5) {
    const a = this.arcs[this.arcN = (this.arcN + 1) % this.arcs.length]; a.t = 0; a.d = d; a.m.visible = true; a.m.position.set(x, y, 0.3);
    a.m.scale.set(r * face, r, r); a.m.rotation.set(tilt, 0, rot * face); ((a.m.material as T.ShaderMaterial).uniforms.c.value as T.Color).copy(col);
  }
  ring(x: number, y: number, r: number, col: T.Color, d = 0.4, flat = false) { const a = this.rings[this.ringN = (this.ringN + 1) % this.rings.length]; a.t = 0; a.d = d; a.r = r; a.m.visible = true; a.m.position.set(x, y, 0.2); a.m.rotation.x = flat ? -1.35 : 0; (a.m.material as T.MeshBasicMaterial).color.copy(col); }
  light(x: number, y: number, k: number, c = TEAL) { this.flash = Math.max(this.flash, k); this.flashPos.set(x, y, 1.6); this.flashCol.copy(c); }

  update(d: number) {
    const { pos, v, st, col, siz, c0, c1 } = this;
    for (let i = 0; i < N; i++) {
      const s = i * 5, q = i * 3;
      if (st[s] <= 0) { siz[i] = 0; continue; }
      st[s] -= d; const k = Math.max(0, st[s] / st[s + 1]), f = Math.max(0, 1 - st[s + 4] * d);
      v[q] *= f; v[q + 1] = v[q + 1] * f - st[s + 3] * d; v[q + 2] *= f;
      pos[q] += v[q] * d; pos[q + 1] += v[q + 1] * d; pos[q + 2] += v[q + 2] * d;
      const b = Math.min(1, k * 2.2);
      for (let j = 0; j < 3; j++) col[q + j] = (c1[q + j] + (c0[q + j] - c1[q + j]) * k * k) * b;
      siz[i] = st[s + 2] * (0.35 + 0.65 * k);
    }
    for (const n of ['position', 'color', 'size']) this.geo.attributes[n].needsUpdate = true;
    const m = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3();
    this.sh.forEach((s, i) => {
      if (s.t <= -1) return;
      s.t -= d;
      if (s.t <= 0) { s.t = -1; m.makeScale(0, 0, 0); this.shards.setMatrixAt(i, m); return; }
      s.v.y -= 22 * d; s.p.addScaledVector(s.v, d); s.r.x += s.w.x * d; s.r.y += s.w.y * d; s.r.z += s.w.z * d;
      const f = this.floor(s.p.x, s.p.y + 0.5) + 0.05; if (s.p.y < f) { s.p.y = f; s.v.y *= -0.35; s.v.x *= 0.6; s.v.z *= 0.6; s.w.multiplyScalar(0.5); }
      m.compose(s.p, q.setFromEuler(s.r), sc.setScalar(s.s * Math.min(1, s.t * 3))); this.shards.setMatrixAt(i, m);
    });
    this.shards.instanceMatrix.needsUpdate = true;
    for (const a of this.arcs) if (a.m.visible) { a.t += d; const k = a.t / a.d; if (k >= 1) a.m.visible = false; (a.m.material as T.ShaderMaterial).uniforms.k.value = k; }
    for (const a of this.rings) if (a.m.visible) { a.t += d; const k = a.t / a.d; if (k >= 1) a.m.visible = false; a.m.scale.setScalar(0.2 + a.r * (1 - (1 - k) ** 3)); (a.m.material as T.MeshBasicMaterial).opacity = (1 - k) ** 2 * 0.7; }
    this.flash = Math.max(0, this.flash - d * 5 * Math.max(1, this.flash));
  }
}
const HOT = new T.Color(0.05, 0.46, 0.36), CORE = new T.Color(0.6, 0.62, 0.3), DEEP = new T.Color(0.0, 0.1, 0.2);
