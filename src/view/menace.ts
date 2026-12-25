// Presencia de los rivales fuertes: aura de llamas y nombre sobre la cabeza.
import * as T from 'three';
import type { Actor } from '../sim/actor';
import type { Game } from '../sim/game';

/** Fuerza del aura: 0 no se ve. Depende de lo peligroso que es el rival, no de la distancia. */
export const menace = (a: Actor) => a.kind === 'madre' ? 2.1 : a.kind === 'espadachin' || a.kind === 'silbido' ? (a.rage ? 1.55 : 1.1) : a.kind === 'coloso' ? 0.42 : 0;
const TINT: Record<string, [number, number]> = { espadachin: [0xff1408, 0x3a0004], coloso: [0x3fa8ff, 0x04182c], madre: [0xff5a10, 0x3a0c00], silbido: [0xa040ff, 0x14002a] };
const RED = ['#ff0d00', '#5c0000', '#0a0000', '#ffe3d6', '#e0230f', '#6b0400', '#8d0a02'], VIOLET = ['#8a1cff', '#2a005c', '#05000c', '#f6e8ff', '#9a3cf0', '#33086b', '#4d0f9a'];

const auraMat = (kind: string) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 }, a: { value: new T.Color(TINT[kind][0]) }, b: { value: new T.Color(TINT[kind][1]) } },
  vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 v; uniform float t,k; uniform vec3 a,b;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float f(vec2 p){ return n(p)*.55+n(p*2.1+3.)*.3+n(p*4.3+7.)*.15; }
    void main(){
      vec2 p=vec2((v.x-.5)*2.,v.y); float y=p.y;
      float w=f(vec2(p.x*3.4,y*3.2-t*1.6)), q=f(vec2(p.x*7.+9.,y*5.-t*2.7));
      float body=mix(.6,.2,smoothstep(.05,.95,y));
      float e=body+(w-.5)*.95*(.3+y)-abs(p.x);
      float s=smoothstep(0.,.22,e)*(1.-smoothstep(.62,1.,y+(q-.5)*.5))*smoothstep(0.,.12,y+(w-.5)*.1);
      float rim=smoothstep(0.,.08,e)*(1.-smoothstep(.08,.3,e)), lick=smoothstep(.56,.78,q)*s;
      rim*=.35+q; vec3 c=b*.5+a*(rim*1.1+lick*1.3);
      gl_FragColor=vec4(c,clamp((s*.62+rim*.4*s+lick*.4)*min(1.,k),0.,.85));
    }` });

/** Letrero tétrico: letras rasgadas que gotean. */
function plate(name: string, sub: string, C = RED, size = 128) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + size + 'px "Palatino Linotype",Palatino,Georgia,serif'; (x as any).letterSpacing = size < 100 ? '4px' : '14px';
  x.shadowColor = C[0]; x.shadowBlur = 34; x.fillStyle = C[1]; x.fillText(name, 512, 118); x.fillText(name, 512, 118); x.shadowBlur = 0; x.lineWidth = 10; x.strokeStyle = C[2]; x.strokeText(name, 512, 118); const g = x.createLinearGradient(0, 60, 0, 180); g.addColorStop(0, C[3]); g.addColorStop(0.45, C[4]); g.addColorStop(1, C[5]); x.fillStyle = g; x.fillText(name, 512, 118);
  const w = x.measureText(name).width; x.fillStyle = C[6]; for (let i = 0; i < 17; i++) { const a = Math.sin(i * 12.9) * 0.5 + 0.5, X = 512 - w / 2 + 20 + (w - 40) * ((i * 0.618) % 1), L = 14 + a * 60; if (x.getImageData(X, 156, 1, 1).data[3] < 40) continue; x.beginPath(); x.moveTo(X - 3, 154); x.lineTo(X + 3, 154); x.lineTo(X + 1.2, 158 + L); x.arc(X, 158 + L, 2.6, 0, 6.3); x.lineTo(X - 1.2, 158 + L); x.fill(); }
  x.globalCompositeOperation = 'destination-out'; x.lineWidth = 3; for (let i = 0; i < 7; i++) { const Y = 74 + i * 15 + Math.sin(i * 7) * 6; x.beginPath(); x.moveTo(512 - w / 2 - 20 + i * 30, Y); x.lineTo(512 - w / 2 + 150 + i * w / 8, Y - 15); x.stroke(); } x.globalCompositeOperation = 'source-over';
  x.font = 'italic 46px "Palatino Linotype",Palatino,Georgia,serif'; (x as any).letterSpacing = '9px'; x.shadowColor = '#000'; x.shadowBlur = 10; x.fillStyle = '#e9d9cf'; x.fillText(sub, 512, 262);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, opacity: 0 })); s.scale.set(2.9, 0.906, 1); s.renderOrder = 22; return s;
}

export class Menace {
  private auras = new Map<number, T.Mesh<T.PlaneGeometry, T.ShaderMaterial>>(); private names: Record<string, T.Sprite>; private geo = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  constructor(private scene: T.Scene) { this.names = { espadachin: plate('IRENO VASS', 'el Filo Callado'), silbido: plate('EL SILBIDO DEL DIABLO', 'si suena cerca, ya es tarde', VIOLET, 66) }; for (const s of Object.values(this.names)) { s.visible = false; scene.add(s); } }
  clear() { for (const m of this.auras.values()) { m.removeFromParent(); m.material.dispose(); } this.auras.clear(); for (const s of Object.values(this.names)) s.visible = false; }
  update(g: Game, cam: T.Camera, now: number, real: number, on: boolean) {
    const seen = new Set<number>(); const duels: Record<string, Actor> = {};
    if (on) for (const a of [...g.foes, g.boss] as Actor[]) {
      const k = menace(a), d = a.dist(g.p); if (!k || a.dead || a.state === 'dormant' || a.state === 'finished' || d > 70) continue; seen.add(a.id); if (this.names[a.kind]) duels[a.kind] = a;
      let m = this.auras.get(a.id); if (!m) { m = new T.Mesh(this.geo, auraMat(a.kind)); m.frustumCulled = false; m.renderOrder = 3; this.scene.add(m); this.auras.set(a.id, m); }
      const u = m.material.uniforms, dx = cam.position.x - a.x, dz = cam.position.z - a.z, l = Math.hypot(dx, dz) || 1, boss = a.kind === 'madre', back = a.w * 0.55, want = Math.min(1, k) * (a.state === 'dazed' ? 0.3 : 1); u.t.value = now * (a.rage ? 1.5 : 1); u.k.value += (want - u.k.value) * (1 - Math.exp(-2.5 * real));
      const H = a.h * (boss ? 1.25 : 1.12 + k * 0.42), W = a.w * (boss ? 2.2 : 1.5 + k * 1.5) * (1 + Math.sin(now * 5 + a.id) * 0.03); m.position.set(a.x - dx / l * back, a.y - 0.08, a.z - dz / l * back); m.rotation.y = Math.atan2(dx, dz); m.scale.set(W, H, 1);
    }
    for (const [id, m] of this.auras) if (!seen.has(id)) { m.material.uniforms.k.value -= real * 1.5; if (m.material.uniforms.k.value <= 0) { m.removeFromParent(); m.material.dispose(); this.auras.delete(id); } }
    for (const [kind, s] of Object.entries(this.names)) { const duel = duels[kind], mat = s.material, vis = duel && duel.dist(g.p) < 45 && !g.show ? 1 : 0; mat.opacity += (vis * (0.9 + Math.sin(now * 13) * 0.05 + (Math.sin(now * 2.3) > 0.985 ? -0.5 : 0)) - mat.opacity) * (1 - Math.exp(-5 * real)); s.visible = mat.opacity > 0.02; if (duel) { const q = (kind === 'silbido' ? 1.45 : 1) * Math.max(1, Math.hypot(cam.position.x - duel.x, cam.position.z - duel.z) / 9); s.scale.set(2.9 * q, 0.906 * q, 1); s.position.set(duel.x, duel.y + duel.h + 0.55 + 0.35 * q, duel.z); } }
  }
}
