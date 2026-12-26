// Introducción: cinco vidrieras animadas que cuentan de qué trata la historia antes de la costa.
import { INTRO } from '../sim/story';

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 R; uniform float t, k; uniform int S; out vec4 o;
const vec3 TEAL = vec3(.2,.95,.8), GOLD = vec3(1.,.72,.24), LAVA = vec3(1.,.3,.06), BONE = vec3(.92,.88,.78);
vec3 C; vec2 U; float E, N, I, G; // color, coordenada y escala de las piezas, borde más cercano, región y luz propia
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1,311.7)), dot(p, vec2(269.5,183.3))); return fract(sin(p) * 43758.5453); }
float h1(vec2 p){ return h2(p).x; }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
void lay(float s, vec3 c, float n, float g){ I += 7.; if (s < 0.) { C = c; E = -s; N = n; G = g; U = vec2(1e4); U.x = I; } else E = min(E, s); }
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float cap(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d*h) - mix(r0, r1, h); }
float ell(vec2 p, vec2 r){ float q = length(p / r); return (q - 1.) * min(r.x, r.y); }
float trap(vec2 p, float w0, float w1, float h){ return max(abs(p.x) - mix(w0, w1, clamp(p.y / h, 0., 1.)), max(-p.y, p.y - h)); }
float arch(vec2 p, float w, float y0, float y1){ float c = y1 - w; return p.y > c ? length(p - vec2(0, c)) - w : max(abs(p.x) - w, y0 - p.y); }
float dia(vec2 p, vec2 r){ return (abs(p.x) / r.x + abs(p.y) / r.y - 1.) * min(r.x, r.y) * .8; }
float flame(vec2 p, float w, float h, float s){ float u = clamp(p.y / h, 0., 1.), x = p.x + sin(p.y * 7. / h - t * 3.2 + s) * w * .22 * u; return max(abs(x) - w * 1.75 * pow(1. - u, .85) * pow(u + .02, .45), max(-p.y, p.y - h)) * .75; }
float man(vec2 p, float h){ p /= h; return min(length(p - vec2(0, .86)) - .13, trap(p, .27, .11, .72)) * h; }
void fire(vec2 p, float w, float h){ lay(flame(p, w, h, 0.), LAVA, 7., .5); lay(flame(p - vec2(0, h*.03), w*.68, h*.72, 1.), GOLD, 7., .7); lay(flame(p - vec2(0, h*.05), w*.36, h*.42, 2.), vec3(1.,.95,.75), 7., 1.); }
void house(vec2 p, float w, float h, vec3 c, vec3 lit){ lay(box(p - vec2(0, h*.5), vec2(w, h*.5)), c, 6., 0.); lay(trap(p - vec2(0, h), w*1.2, .0, w*1.1), c * vec3(1.5,.7,.6), 6., 0.); lay(arch(p, w*.3, h*.3, h*.72), lit, 5., length(lit) > .6 ? .5 : 0.); }
void town(vec2 q, vec3 c, vec3 lit){ house(q - vec2(-1.17,-.8), .13, .42, c, lit); house(q - vec2(-.84,-.8), .12, .28, c*1.25, lit); house(q - vec2(.86,-.8), .13, .34, c, lit); house(q - vec2(1.18,-.8), .12, .5, c*1.2, lit); }
void sky(vec2 q, vec2 c, vec3 a, vec3 b, float n){ vec2 d = q - c; float r = length(d); C = mix(a, b, smoothstep(.25, 1.25, r)); N = 5.; U = vec2(atan(d.x, d.y) * n / 6.2832, r * 3.4); E = 1.; I = 1.; G = 0.; }
void oven(vec2 q, vec3 c, vec3 in_){ lay(arch(q, .4, -.8, .5), c, 6.5, 0.); lay(arch(q, .3, -.8, .3), c * .55, 5., 0.); lay(arch(q, .23, -.8, .16), in_, 4.5, length(in_) > .6 ? .35 : 0.); }
void scene(vec2 q){
  if (S == 0) { // el Horno encendido
    sky(q, vec2(0,.05), GOLD * 1.05, vec3(.05,.42,.45), 22.); lay(length(q - vec2(0,.05)) - .66, vec3(1.,.5,.12), 5., .15); lay(length(q - vec2(0,.05)) - .54, GOLD, 5., .2);
    lay(q.y + .62 - .1 * sin(q.x * 2.6 + .6), vec3(.12,.42,.2), 4., 0.); lay(q.y + .8, vec3(.3,.24,.1), 5., 0.);
    town(q, vec3(.42,.3,.24), GOLD); oven(q, vec3(.5,.13,.08), vec3(.75,.16,.03)); fire(q - vec2(0,-.78), .19, .86);
  } else if (S == 1) { // el precio: cada figura entrega un recuerdo
    sky(q, vec2(0,0), vec3(.62,.26,.62), vec3(.09,.12,.44), 18.); lay(length(q - vec2(0,.12)) - .47, vec3(.85,.34,.24), 5., .1);
    lay(q.y + .74, vec3(.16,.12,.28), 5., 0.); lay(trap(q - vec2(0,-.8), .12, .3, .3), vec3(.38,.27,.16), 6., 0.); fire(q - vec2(0,-.5), .23, 1.18);
    for (int i = 0; i < 6; i++) { float f = float(i), s = i < 3 ? -1. : 1., n = mod(f, 3.), x = s * (n < 1. ? .42 : n < 2. ? .84 : 1.15), h = .5 + .08 * sin(f * 2.3); vec2 p = q - vec2(x, -.86); vec3 c = n < 1. ? vec3(.16,.42,.5) : n < 2. ? vec3(.5,.2,.22) : vec3(.35,.4,.2);
      lay(cap(p, vec2(-s*.06, h*.62), vec2(-s*.17, h*.98), .035, .022), vec3(.72,.5,.36), 5., 0.); lay(trap(p, h*.29, h*.11, h*.72), c, 6., 0.); lay(length(p - vec2(0, h*.85)) - h*.13, vec3(.76,.54,.4), 4., 0.); }
    for (int i = 0; i < 9; i++) { float f = float(i), u = fract(t * .11 + f * .37), s = mod(f, 2.) < 1. ? -1. : 1., x0 = s * (.3 + .32 * mod(f, 3.) + .1); vec2 c = mix(vec2(x0, -.32), vec2(s * .05, .05), u); c.y += sin(u * 3.14) * .34; vec3 v = mod(f, 3.) < 1. ? TEAL : mod(f, 3.) < 2. ? vec3(1.,.5,.75) : vec3(.75,.85,1.); lay(dia(q - c, vec2(.034, .055) * (1. - u * .5)), v, 2., 1.); }
  } else if (S == 2) { // la noche en que se apagó
    sky(q, vec2(0,.36), vec3(.2,.34,.52), vec3(.03,.07,.17), 14.); lay(length(q - vec2(0,.72)) - .15, vec3(.75,.88,.95), 4., .25);
    lay(q.y + .58 - .12 * sin(q.x * 2.6 + .6), vec3(.32,.44,.56), 4., 0.); lay(q.y + .78 - .03 * sin(q.x * 9.), vec3(.68,.78,.86), 4., 0.);
    town(q, vec3(.12,.17,.26), vec3(.02,.03,.06)); oven(q, vec3(.13,.16,.24), vec3(.02,.03,.05));
    lay(man(q - vec2(.0 + .02 * sin(t * .8), -.8), .42), vec3(.005), 3., 0.); lay(length(q - vec2(-.13,-.76)) - .022, LAVA, 2., .6 + .4 * sin(t * 2.)); lay(length(q - vec2(.15,-.77)) - .016, LAVA, 2., .6 + .4 * sin(t * 2.6));
    for (int i = 0; i < 16; i++) { float f = float(i), v = fract(h1(vec2(f, 3.)) - t * (.05 + .03 * h1(vec2(f, 9.)))); vec2 c = vec2((h1(vec2(f, 1.)) * 2. - 1.) * 1.35 + sin(t * .7 + f) * .05, v * 2. - 1.); lay(dia(q - c, vec2(.02 + .012 * h1(vec2(f, 5.)))), vec3(.95), 2., .5); }
  } else if (S == 3) { // Dren y la última llama
    sky(q, vec2(0,-.1), vec3(.85,.42,.3), vec3(.16,.12,.36), 20.); float sea = q.y + .22; lay(sea, vec3(.05,.36,.42), 5., 0.); if (sea < 0.) U = vec2(q.x * 3.2 + sin(q.y * 20.) * .2, q.y * 11.);
    vec2 c = vec2(.04, .3), d = q - c; lay(length(d) - .46, GOLD * .95, 5., .15); if (length(d) < .46) U = vec2(atan(d.x, d.y) * 18. / 6.2832, length(d) * 3.);
    vec2 p = q - vec2(.04, 0); lay(trap(p - vec2(0,-1.), .5, .3, .88), vec3(.5,.45,.36), 5., 0.); lay(trap(p - vec2(0,-1.), .27, .17, .72), vec3(.42,.2,.09), 5., 0.);
    lay(box(p - vec2(0,-.06), vec2(.085,.12)), vec3(.6,.38,.26), 3., 0.); lay(ell(p - vec2(0,-.12), vec2(.25,.085)), vec3(.62,.07,.06), 7., 0.);
    lay(ell(p - vec2(0,.34), vec2(.21,.235)), vec3(.62,.67,.72), 9., 0.); lay(ell(p - vec2(0,.25), vec2(.165,.215)), vec3(.78,.52,.36), 3., 0.); lay(max(ell(p - vec2(0,.12), vec2(.18,.2)), p.y - .19 - abs(p.x) * .45), vec3(.7,.74,.78), 9., 0.); lay(box(p - vec2(0,.125), vec2(.05,.008)), vec3(.3,.1,.08), 1., 0.);
    vec2 e = vec2(abs(p.x), p.y); lay(cap(e, vec2(.035,.325), vec2(.115,.345), .014, .008), vec3(.6,.64,.68), 1., 0.); lay(ell(e - vec2(.072,.285), vec2(.027,.013)), TEAL, 1., 1.); lay(cap(p, vec2(0,.29), vec2(0,.205), .012, .024), vec3(.62,.38,.25), 1., 0.);
    for (int i = 0; i < 4; i++) { float f = float(i); vec2 b = q - vec2(-.24 - f * .055, -.2 - f * .035); float a = .35 + f * .22, x = b.x * cos(a) + b.y * sin(a), y = -b.x * sin(a) + b.y * cos(a); lay(trap(vec2(x, y), .035, 0., .3 - f * .035), TEAL * .55, 9., .25); }
    vec3 g = vec3(.03,.06,.075); lay(cap(q, vec2(-.3,-.3), vec2(-.44,-.72), .095, .075), g, 9., 0.); lay(cap(q, vec2(-.44,-.72), vec2(-.35,-.3), .075, .055), g * 1.4, 9., 0.); lay(ell(q - vec2(-.345,-.24), vec2(.075,.07)), g * 1.6, 12., 0.);
    vec2 v = q - vec2(-.345,-.2); lay(flame(v, .1, .5, 0.), TEAL * .8, 7., .6); lay(flame(v - vec2(0,.015), .06, .32, 1.), vec3(.6,1.,.92), 7., 1.);
  } else { // el camino y la Madre Escoria
    sky(q, vec2(0,.3), vec3(.9,.26,.1), vec3(.2,.06,.22), 20.);
    vec2 e = vec2(abs(q.x), q.y); vec3 m = vec3(.13,.05,.07); // la jefa, tan alta como el cielo
    for (int i = 0; i < 4; i++) { float f = float(i), a = .12 + f * .3; vec2 b = e - vec2(.03 + f * .04, .66 - f * .03); lay(trap(vec2(b.x * cos(a) - b.y * sin(a), b.x * sin(a) + b.y * cos(a)), .035, 0., .27 - f * .03), vec3(.34,.1,.1), 9., 0.); }
    lay(cap(e, vec2(.32,.32), vec2(.82,.12), .13, .1), m * 1.3, 5., 0.); lay(cap(e, vec2(.82,.12), vec2(1.02,-.42), .1, .07), m * 1.6, 5., 0.); lay(ell(q - vec2(0,.1), vec2(.44,.42)), m, 5., 0.); lay(ell(q - vec2(0,.58), vec2(.14,.19)), m * 1.7, 5., 0.);
    float P = .75 + .25 * sin(t * 1.7); lay(ell(e - vec2(.055,.6), vec2(.032,.017)), GOLD, 1., P); lay(ell(q - vec2(0,.47), vec2(.05,.02)), LAVA, 1., P); lay(dia(q - vec2(0,.24), vec2(.1,.15)), LAVA, 9., P);
    lay(q.y + .12 - .05 * sin(q.x * 5.), vec3(.1,.1,.2), 4., 0.); lay(arch(q - vec2(0,-.2), .15, 0., .3), vec3(.36,.16,.1), 8., 0.); lay(arch(q - vec2(0,-.2), .09, 0., .22), vec3(.02), 4., 0.);
    float u = clamp((-.2 - q.y) / .8, 0., 1.); lay(max(abs(q.x - sin(u * 6.) * .16 * u * (1. - u) * 2.) - mix(.05, .34, u * u), q.y + .2), vec3(.62,.5,.4), 5., 0.);
    vec2 p = q - vec2(0,-.92); lay(trap(p, .13, .06, .34), vec3(.55,.07,.06), 7., 0.); lay(trap(p - vec2(0,.27), .075, .085, .13), vec3(.5,.45,.36), 6., 0.); lay(length(p - vec2(0,.455)) - .055, vec3(.72,.76,.8), 4., 0.); lay(cap(p, vec2(.085,.37), vec2(.15,.18), .026, .02), vec3(.03,.07,.08), 5., 0.); lay(flame(p - vec2(.155,.17), .04, .2, 0.), TEAL, 3., 1.);
  }
}
void main(){
  float asp = R.x / R.y, sc = min(R.y * .36, R.x * .5 / 1.46); vec2 q = (gl_FragCoord.xy - vec2(R.x * .5, R.y * .605)) / sc;
  float w = min(arch(q, .585, -.95, 1.), arch(vec2(abs(q.x) - 1.0, q.y), .355, -.95, .7)), on = 0.; vec3 col = vec3(0);
  vec3 tint = S == 0 ? vec3(1.,.55,.2) : S == 1 ? vec3(.7,.3,.6) : S == 2 ? vec3(.2,.4,.7) : S == 3 ? vec3(.35,.7,.65) : vec3(.9,.22,.1);
  if (w < 0.) {
    scene(q); float id = U.y > 9e3 ? U.x : I; vec2 u = U.y > 9e3 ? q * N + id * 3.7 : U; // sin coordenada propia, piezas irregulares
    vec2 c = floor(u), f = fract(u), best = c; float d1 = 9., d2 = 9.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), p = g + .5 + (h2(c + g) - .5) * .8 - f; float d = length(p); if (d < d1) { d2 = d1; d1 = d; best = c + g; } else d2 = min(d2, d); }
    float h = h1(best + id), cut = N < 2.5 ? 1. : (d2 - d1) * .5 / N, lead = min(min(cut, E), -w);
    on = smoothstep(0., .22, k * 1.9 - h * .8 - length(q) * .5);
    float light = .72 + .4 * noise(q * 1.6 + vec2(t * .12, -t * .07)) + .12 * sin(t * 1.3 + h * 40.), grain = .86 + .2 * noise(q * vec2(70., 24.)) + .1 * noise(q * 190.);
    vec3 v = C * (.62 + .72 * h) * light * grain; v = mix(v, v.gbr, (h1(best * 1.7) - .5) * .16); v += C * G * (.55 + .25 * sin(t * 5. + h * 9.));
    v *= .8 + .5 * smoothstep(.0, .05, lead); // cada pieza es más clara hacia el centro
    col = mix(v * .035, v, on) + BONE * .35 * exp(-pow((k * 1.9 - h * .8 - length(q) * .5 - .1) * 9., 2.)) * (1. - on * .4);
    float px = 1.4 / sc; col = mix(vec3(.012,.014,.016) + .05 * smoothstep(.007, .001, abs(lead - .003)), col, smoothstep(.0055 - px * .4, .0055 + px, lead));
  } else { // piedra alrededor, bañada por la luz de la vidriera
    float s = noise(q * 9.) * .5 + noise(q * 38.) * .5, rim = smoothstep(.05, .035, w) * smoothstep(-.0, .012, w); col = vec3(.02,.021,.024) * (.5 + s) * smoothstep(1.2, .1, w) + tint * smoothstep(.05, 1., k) * (exp(-w * 7.) * .2 * (.5 + s) + rim * .12);
    vec2 b = q - vec2(0, -.95); if (b.y < 0.) col += tint * .16 * smoothstep(.05, 1., k) * exp(b.y * 1.9) * smoothstep(1.5 - b.y * .5, .3, abs(b.x)) * (.7 + .3 * noise(vec2(b.x * 5. / (1. - b.y * .6), t * .2)));
  }
  col = pow(col / (1. + col * .22), vec3(.86)); o = vec4(col + (h1(gl_FragCoord.xy + t) - .5) * .012, 1.);
}`;

const IN = 1.7, OUT = 0.55;
export class Intro {
  on = false; n = 0; private t = 0; private leave = -1; private box = document.createElement('div'); private cv!: HTMLCanvasElement; private gl: WebGL2RenderingContext | null = null; private at: Record<string, WebGLUniformLocation | null> = {}; private done = () => {}; private last = '';
  constructor(private cue: (n: number) => void) {
    this.box.id = 'intro'; document.body.appendChild(this.box); this.box.addEventListener('click', e => { if (!this.on) return; if ((e.target as HTMLElement).closest('.salta')) this.end(); else this.next(); });
    window.addEventListener('keydown', e => { if (!this.on || e.ctrlKey || e.altKey || e.metaKey || /^(F\d+|Tab)$/.test(e.code)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; if (e.code === 'Escape') this.end(); else if (e.code === 'ArrowLeft') this.go(Math.max(0, this.n - 1)); else if (/^(Space|Enter|NumpadEnter|ArrowRight|KeyE)$/.test(e.code)) this.next(); }, true);
  }
  /** Empieza el relato. `last` es el texto del botón final; `done` se llama al terminar o saltar. */
  play(last: string, done: () => void) {
    this.on = true; this.done = done; this.last = last; this.box.innerHTML = `<canvas></canvas><div class="txt" aria-live="polite"><h2></h2><p></p></div><div class="pie"><span class="pts">${INTRO.map(() => '<i></i>').join('')}</span><span><b>Espacio</b> o clic: seguir</span><button class="salta" type="button"><b>Esc</b> Saltar</button></div>`; this.box.classList.add('on'); this.cv = this.box.querySelector('canvas')!;
    try { this.build(); } catch (e) { console.warn('Introducción sin vidrieras', e); this.gl = null; } this.go(0);
  }
  private build() {
    const gl = this.gl = this.cv.getContext('webgl2', { antialias: false, alpha: false }); if (!gl) return; const P = gl.createProgram()!;
    for (const [k, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const q = gl.createShader(k)!; gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(q) ?? ''); gl.attachShader(P, q); }
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P) ?? ''); gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); for (const u of ['R', 't', 'k', 'S']) this.at[u] = gl.getUniformLocation(P, u);
  }
  private go(n: number) {
    this.n = n; this.t = 0; this.leave = -1; const s = INTRO[n], x = this.box.querySelector<HTMLElement>('.txt')!; x.classList.remove('va'); void x.offsetWidth; x.classList.add('va'); x.querySelector('h2')!.textContent = s.title; x.querySelector('p')!.textContent = s.text;
    this.box.querySelectorAll('.pts i').forEach((e, i) => e.classList.toggle('si', i <= n)); this.box.querySelector('.pie span:nth-child(2)')!.innerHTML = n === INTRO.length - 1 ? `<b>Enter</b> ${this.last}` : '<b>Espacio</b> o clic: seguir'; this.cue(n);
  }
  private next() { if (this.leave >= 0) return; if (this.n >= INTRO.length - 1) this.end(); else { this.leave = 0; this.box.querySelector('.txt')!.classList.remove('va'); } }
  private end() { this.on = false; this.box.classList.remove('on'); this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.gl = null; this.box.innerHTML = ''; this.done(); }
  frame(d: number) {
    this.t += d; if (this.leave >= 0 && (this.leave += d) > OUT) { this.go(this.n + 1); } else if (this.leave < 0 && this.n < INTRO.length - 1 && this.t > INTRO[this.n].time) this.next();
    const gl = this.gl, c = this.cv; if (!gl) return; const r = Math.min(devicePixelRatio, 1.5), W = Math.round(innerWidth * r), H = Math.round(innerHeight * r); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; gl.viewport(0, 0, W, H); }
    gl.uniform2f(this.at.R, W, H); gl.uniform1f(this.at.t, this.t + this.n * 20); gl.uniform1f(this.at.k, this.leave >= 0 ? 1 - this.leave / OUT : Math.min(1, this.t / IN)); gl.uniform1i(this.at.S, this.n); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
