// Luna de Vidrio: estela circular del corte, marca en el suelo y chispas de la hoja.
import * as T from 'three';
import type { Game } from '../sim/game';
import type { Fx } from './fx';
import { TEAL } from './geo';

const PALE = new T.Color(1.6, 2.6, 2.5), SEG = 180;
/** Corona plana de radio 0.12 a 1; uv.x es el ángulo desde el inicio del corte y uv.y el radio. */
function crown(rows: number, r0: number) {
  const p: number[] = [], u: number[] = [], x: number[] = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= SEG; i++) { const a = i / SEG * Math.PI * 2, r = r0 + (1 - r0) * j / rows; p.push(Math.sin(a) * r, 0, Math.cos(a) * r); u.push(i / SEG, j / rows); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < SEG; i++) { const k = j * (SEG + 1) + i; x.push(k, k + 1, k + SEG + 1, k + 1, k + SEG + 2, k + SEG + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(x); return g;
}
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

export class MoonFx {
  private blades: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = []; private mark: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; private time = 0;
  constructor(scene: T.Scene) {
    const g = crown(3, 0.12);
    for (let i = 0; i < 3; i++) {
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { a: { value: 0 }, k: { value: 0 }, s: { value: i * 7.3 }, t: { value: 0 }, w: { value: i ? 0.5 : 1 } }, vertexShader: VS, fragmentShader: `varying vec2 v; uniform float a,k,s,t,w;
        float h(float x){ return fract(sin(x*91.7+s)*43758.5); } float n(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h(i),h(i+1.),f); }
        void main(){
          float q=v.x*6.28318; if(q>a) discard; float lag=mod(a-q,6.28318), r=v.y;
          float tail=exp(-lag*mix(.95,.16,t)), edge=smoothstep(.9,.985,r)*(1.-smoothstep(.992,1.,r));
          float streak=pow(n(r*46.+lag*.5),3.)*.9+pow(n(r*130.),6.)*1.6;
          float body=smoothstep(.15,.98,r)*(1.-smoothstep(.985,1.,r)), head=exp(-lag*7.)*smoothstep(.1,.35,r);
          vec3 c=vec3(.08,.95,.82)*body*body*(.07+streak*.55)*tail*(1.-t*.75) + vec3(.6,1.15,1.1)*edge*(tail*1.05+.12) + vec3(.9,1.3,1.25)*head*body*.8;
          gl_FragColor=vec4(c*k*w,1.); }` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 12; m.rotation.order = 'YXZ'; scene.add(m); this.blades.push(m);
    }
    const mg = crown(8, 0.8); this.mark = new T.Mesh(mg, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { k: { value: 0 }, a: { value: 7 }, t: { value: 0 }, cut: { value: 0 } }, vertexShader: VS, fragmentShader: `varying vec2 v; uniform float k,a,t,cut;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ float q=v.x*6.28318, j=(n(vec2(v.x*90.,1.))-.5)*.12+(n(vec2(v.x*260.,4.))-.5)*.06, d=abs(v.y-.8+j*cut), line=smoothstep(.07,.0,d), glow=smoothstep(.4,.0,d)*.1, dash=mix(step(.42,fract(v.x*36.-t*.6)),1.,cut);
        vec3 c=mix(vec3(.05,.7,.6),vec3(.25,.95,.88),cut)*(line*dash+glow)*k*step(q,a); gl_FragColor=vec4(c,1.); }` })); this.mark.frustumCulled = false; this.mark.visible = false; this.mark.renderOrder = 4; scene.add(this.mark);
  }
  update(g: Game, fx: Fx, d: number) {
    const M = g.moon, on = !!M && M.phase > 0; this.time += d; this.mark.visible = !!M; if (!M) { for (const b of this.blades) b.visible = false; return; }
    const out = M.phase === 3 ? M.t : 0, fade = M.phase === 3 ? Math.max(0, 1 - out / 0.42) ** 1.6 : 1, y = M.y + 1.12;
    this.blades.forEach((b, i) => {
      b.visible = on && fade > 0.01 && (i === 0 || M.k > 1 || i === 1); if (!b.visible) return; const u = b.material.uniforms, s = M.r * [1, 0.86, 0.7][i] * (1 + out * 1.5); u.a.value = M.a - i * 0.16; u.k.value = fade * (M.phase === 2 ? 0.75 + Math.sin(M.t * 60) * 0.06 : 1); u.t.value = M.phase === 1 ? 0 : Math.min(1, (M.phase === 3 ? 0.34 + M.t : M.t) / 0.3);
      b.position.set(M.x, y + [0, 0.24, -0.26][i], M.z); b.rotation.set([0.02, 0.09, -0.07][i], M.th, [0.03, -0.06, 0.08][i]); b.scale.set(s, 1, s);
    });
    // Círculo en el suelo: anuncia el alcance mientras carga y queda grabado tras el corte
    const mk = this.mark, u = mk.material.uniforms, p = mk.geometry.attributes.position as T.BufferAttribute, w = g.world, uv = mk.geometry.attributes.uv; u.t.value = this.time; u.cut.value = M.phase ? 1 : 0; u.a.value = M.phase === 1 ? M.a : 7; u.k.value = M.phase === 0 ? 0.55 : M.phase === 3 ? 0.9 * Math.max(0, 1 - M.t / 2.8) ** 1.3 : 0.9; mk.position.set(M.x, 0, M.z);
    if (M.phase < 3 || M.t < 0.6) { for (let i = 0; i < p.count; i++) { const a = uv.getX(i) * 6.2832 + M.th, r = M.r * (0.8 + 0.25 * uv.getY(i)); const X = Math.sin(a) * r, Z = Math.cos(a) * r; p.setXYZ(i, X, w.floor(M.x + X, M.z + Z, M.y + 1) + 0.06, Z); } p.needsUpdate = true; }
    // Punta de la hoja: hilo de chispas y polvo levantado
    if (M.phase === 1 && d > 0) for (let i = 0; i < 26; i++) { const a = M.th + M.a - Math.random() * 0.5, r = M.r * (0.55 + Math.random() * 0.45), X = M.x + Math.sin(a) * r, Z = M.z + Math.cos(a) * r; fx.p(X, y + (Math.random() - 0.5) * 0.25, Z, { vx: Math.cos(a) * 7 + Math.sin(a) * 3, vy: Math.random() * 2, vz: -Math.sin(a) * 7 + Math.cos(a) * 3, col: i % 3 ? TEAL : PALE, end: TEAL, size: 0.08 + Math.random() * 0.14, life: 0.45, drag: 2 }); }
    if (M.phase === 0 && d > 0 && Math.random() < d * 110) { const a = Math.random() * 6.28, r = 1.4 + Math.random() * 1.6, tip = M.th, q = 1.9, X = M.x + Math.sin(tip) * q, Z = M.z + Math.cos(tip) * q; fx.p(X + Math.cos(a) * r, y + (Math.random() - 0.3) * 1.6, Z + Math.sin(a) * r, { vx: -Math.cos(a) * r * 3, vy: 0, vz: -Math.sin(a) * r * 3, col: TEAL, end: PALE, size: 0.1, life: 0.32 }); }
  }
}
