// Silbido hecho espada: hoja espectral, grieta en el suelo con losas levantadas y aviso de la trayectoria.
import * as T from 'three';
import type { Game } from '../sim/game';
import { boulder } from './geo';

const NOISE = 'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }';
const A = new T.Color(0.62, 0.2, 1.5), B = new T.Color(0.12, 1.25, 1.05), SEG = 72, ACR = 8, LEN = 40;

function sword() {
  const s = new T.Shape(); s.moveTo(0.05, -1); s.quadraticCurveTo(0.62, 0.4, 0.52, 1.6); s.lineTo(0.4, 4.4); s.lineTo(0.95, 4.5); s.lineTo(0.95, 4.72); s.lineTo(0.13, 4.72); s.lineTo(0.12, 6); s.lineTo(-0.12, 6); s.lineTo(-0.13, 4.72); s.lineTo(-0.95, 4.72); s.lineTo(-0.95, 4.5); s.lineTo(-0.4, 4.4); s.lineTo(-0.44, 1.4); s.quadraticCurveTo(-0.4, 0, 0.05, -1);
  const g = new T.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.09, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -0.05); g.rotateY(-Math.PI / 2); return g; // el filo mira a +z
}
const bladeMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 1 }, c: { value: A.clone() } },
  vertexShader: 'varying vec3 p; varying vec3 nn; varying vec3 e; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); nn=normalize(normalMatrix*normal); e=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
  fragmentShader: `varying vec3 p,nn,e; uniform float t,k; uniform vec3 c; ${NOISE}
    void main(){ float rim=pow(1.-abs(dot(nn,e)),1.5), front=smoothstep(.18,.55,p.z)*step(p.y,4.45), wave=.5+.5*sin(p.y*9.-t*34.+p.z*5.), sm=n(vec2(p.y*2.2-t*5.,p.z*5.+t));
      float hilt=smoothstep(4.4,4.5,p.y), fuller=smoothstep(.1,.03,abs(p.z))*(1.-hilt), edge=smoothstep(.09,.0,abs(p.z-(p.y<1.6?.55:mix(.52,.4,(p.y-1.6)/2.8))))*(1.-hilt); vec3 q=c*(.05+sm*.16+wave*.07)+c*fuller*(.35+.5*wave)+vec3(.75,.62,.95)*edge*.9+c*rim*.35+vec3(.16,.13,.1)*hilt; float a=(.8+edge*.2+rim*.15)*k; gl_FragColor=vec4(q,clamp(a,0.,1.)); }` });
function strip() {
  const p: number[] = [], u: number[] = [], x: number[] = []; for (let i = 0; i <= SEG; i++) for (let j = 0; j <= ACR; j++) { p.push(0, 0, 0); u.push(i / SEG * LEN, j / ACR * 2 - 1); } const W = ACR + 1; for (let i = 0; i < SEG; i++) for (let j = 0; j < ACR; j++) { const k = i * W + j; x.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(x); return g;
}
const groundMat = (warn: boolean) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, blending: warn ? T.AdditiveBlending : T.NormalBlending, uniforms: { t: { value: 0 }, k: { value: 0 }, len: { value: 0 }, c: { value: A.clone() }, s: { value: 0 } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: warn ? `varying vec2 v; uniform float t,k,len; uniform vec3 c; void main(){ if(v.x>len) discard; float a=abs(v.y), w=mix(.9,.42,k), edge=smoothstep(.07,.0,abs(a-w)), fill=step(a,w)*(.1+.45*step(.6,fract(v.x*.45-a*.7-t*2.6))); float f=smoothstep(len,len-6.,v.x)*smoothstep(0.,1.,v.x); gl_FragColor=vec4(c*(edge*1.4+fill*(.35+k*.8))*f*(.35+k),1.); }`
    : `varying vec2 v; uniform float t,k,len,s; uniform vec3 c; ${NOISE}
      void main(){ if(v.x>len) discard; float j=(n(vec2(v.x*1.9+s,1.))-.5)*.5+(n(vec2(v.x*6.+s,5.))-.5)*.22, y=v.y+j*.8, tip=smoothstep(0.,1.6,len-v.x)*smoothstep(0.,.8,v.x), w=(.2+.2*n(vec2(v.x*1.3+s,9.))+.1*n(vec2(v.x*7.,s)))*tip, d=abs(y)-w;
        float hole=smoothstep(.02,-.03,d), lip=smoothstep(.16,0.,abs(d)), burn=smoothstep(.42,0.,d)*(.4+.6*n(vec2(v.x*4.,v.y*5.+s)));
        float heat=exp(-t*.42)*(.75+.25*sin(t*9.+v.x)), branch=smoothstep(.06,.0,abs(n(vec2(v.x*2.6,v.y*2.6+s))-.5))*smoothstep(.95,.3,abs(v.y))*tip;
        vec3 q=mix(vec3(.018,.012,.02),vec3(.004,.0,.01),hole)+c*(hole*smoothstep(-.12,-.34,d)*.22*heat+smoothstep(.075,0.,abs(d))*.75*heat+branch*.22*heat); float a=max(max(hole,burn*.75),max(lip*.6,branch*.6)); gl_FragColor=vec4(q,a*k); }` });
interface Track { m: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; key: unknown }

export class WhistleFx {
  private blades: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = []; private tracks: Track[] = []; private warns: Track[] = []; private slabs: T.InstancedMesh; private time = 0; private up = { x: 0, y: 0, z: 0, yaw: 0, t: 9 };
  constructor(scene: T.Scene) {
    const g = sword(); for (let i = 0; i < 16; i++) { const m = new T.Mesh(g, bladeMat()); m.visible = m.frustumCulled = false; m.renderOrder = 11; m.rotation.order = 'YXZ'; scene.add(m); this.blades.push(m); }
    const mk = (w: boolean): Track => { const m = new T.Mesh(strip(), groundMat(w)); m.visible = m.frustumCulled = false; m.renderOrder = w ? 5 : 4; scene.add(m); return { m, key: null }; }; for (let i = 0; i < 10; i++) this.tracks.push(mk(false)); for (let i = 0; i < 5; i++) this.warns.push(mk(true));
    this.slabs = new T.InstancedMesh(boulder(4, 2).scale(0.42, 0.16, 0.34), new T.MeshStandardMaterial({ color: 0x3a322c, roughness: 1, flatShading: true }), 480); this.slabs.count = 0; this.slabs.frustumCulled = false; this.slabs.castShadow = this.slabs.receiveShadow = true; scene.add(this.slabs);
  }
  /** Una espada brota del suelo: remate de la minijefa. */
  spire(x: number, y: number, z: number, yaw: number) { this.up = { x, y, z, yaw, t: 0 }; }
  private lay(m: T.Mesh, x: number, z: number, dx: number, dz: number, half: number, g: Game) {
    const p = m.geometry.attributes.position as T.BufferAttribute, w = g.world; for (let i = 0; i <= SEG; i++) for (let j = 0; j <= ACR; j++) { const l = i / SEG * LEN, s = (j / ACR * 2 - 1) * half, X = x + dx * l + dz * s, Z = z + dz * l - dx * s; p.setXYZ(i * (ACR + 1) + j, X, w.ground(X, Z) + 0.05, Z); } p.needsUpdate = true;
  }
  update(g: Game, d: number) {
    this.time += d; let bi = 0; const blade = (x: number, y: number, z: number, yaw: number, k: number, mine: boolean, s = 1, lean = 0.2) => { const m = this.blades[bi++]; if (!m) return; m.visible = true; m.position.set(x, y, z); m.rotation.set(lean, yaw + 0.5, 0.1 + Math.sin(this.time * 38) * 0.02); m.scale.set(1, s, 1); const u = m.material.uniforms; u.t.value = this.time; u.k.value = k; u.c.value.copy(mine ? B : A); };
    for (const s of g.shots) if (s.kind === 'echo') { const l = Math.hypot(s.vx, s.vz) || 1, yaw = Math.atan2(s.vx, s.vz), grow = Math.min(1, s.t / 0.14 + 0.25), out = Math.min(1, (s.life - s.t) / 0.15); for (let i = 0; i < 3; i++) { const b = i * Math.min(1.1, s.rift!.len * 0.3); blade(s.x - s.vx / l * b, s.y, s.z - s.vz / l * b, yaw, [1, 0.22, 0.1][i] * out, s.mine, grow, 0.22 - i * 0.05); } }
    const U = this.up; if (U.t < 0.9) { U.t += d; const k = Math.min(1, U.t / 0.09); blade(U.x, U.y - 5 * (1 - k), U.z, U.yaw + Math.PI / 2, Math.min(1, (0.9 - U.t) / 0.4), false, 1.1, 0); }
    for (const m of g.mines) if (m.v) { const l = m.at - m.t; if (l < 0.3) blade(m.x, m.y + Math.max(0, l) * 46 + (l < 0 ? -0.5 : 0), m.z, m.x * 3, l < 0 ? Math.max(0, 1 + l / 0.7) : 1, false, 0.75, 0.06); }
    for (; bi < this.blades.length; bi++) this.blades[bi].visible = false;
    let n = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), rnd = (i: number) => { const q = Math.sin(i * 91.7) * 43758.5; return q - Math.floor(q); };
    this.tracks.forEach((tr, i) => {
      const r = g.rifts[i]; tr.m.visible = !!r; if (!r) { tr.key = null; return; } if (tr.key !== r) { tr.key = r; this.lay(tr.m, r.x, r.z, r.dx, r.dz, 1.25, g); }
      const u = tr.m.material.uniforms, end = Math.min(1, (r.life - r.t) / 1.6); u.t.value = r.t; u.k.value = end; u.len.value = r.len; u.c.value.copy(r.mine ? B : A); u.s.value = (r.x * 3.7 + r.z) % 50;
      for (let l = 0.7, q = 0; l < Math.min(r.len, LEN) && n < 480; l += 0.62, q++) for (const sd of [-1, 1]) { const a = rnd(q * 2 + sd + i * 77 + Math.floor(r.x * 10)), b = rnd(q * 5 + sd * 3 + i * 31), age = Math.min(1, (r.len - l) / 1.6), o = 0.5 + b * 0.35, X = r.x + r.dx * l + r.dz * sd * o, Z = r.z + r.dz * l - r.dx * sd * o, s = (0.35 + a * 0.75) * end; E.set(0, Math.atan2(r.dx, r.dz) + (b - 0.5) * 0.9, -sd * (0.35 + a * 0.6) * age, 'YXZ'); M.compose(new T.Vector3(X, g.world.ground(X, Z) - 0.12 + 0.16 * age * end, Z), Q.setFromEuler(E), new T.Vector3(s, s, s)); if (n < 480) this.slabs.setMatrixAt(n++, M); }
    });
    this.slabs.count = n; this.slabs.instanceMatrix.needsUpdate = true;
    const f = g.foes.find(q => q.kind === 'silbido' && q.state === 'wind' && (q.atk === 'whistle' || q.atk === 'trio') && !q.dead), A0 = !f ? [] : f.atk === 'whistle' ? [0] : f.rage ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.34, 0, 0.34]; this.warns.forEach((o, i) => { o.m.visible = i < A0.length; if (!f || i >= A0.length) return; const s = Math.sin(f.yaw + A0[i]), c = Math.cos(f.yaw + A0[i]); this.lay(o.m, f.x + s * 1.3, f.z + c * 1.3, s, c, 1, g); const u = o.m.material.uniforms; u.t.value = this.time; u.k.value = Math.min(1, f.t / f.windT); u.len.value = 27; });
  }
}
