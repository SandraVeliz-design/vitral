import { Howl, Howler } from 'howler';

const VOL: Record<string, number> = { swing1: 0.35, swing2: 0.35, heavy: 0.45, hit1: 0.6, hit2: 0.6, hit3: 0.75, slam: 0.7, rock: 0.5, glass1: 0.6, glass2: 0.7, chime: 0.4, fire1: 0.45, fire2: 0.5, fire3: 0.55, boom: 0.6, parry: 0.7, block: 0.5, hook: 0.5, dash: 0.25, hurt: 0.5, die: 0.4, roar: 0.9, growl: 0.5, step: 0.2, gong: 0.6, bell: 0.5, ui: 0.4, gem: 0.6 };
const AMB = ['amb_water', 'amb_wind', 'amb_wind', 'amb_deep', 'amb_forge', 'amb_wind'];

export class Sound {
  private s: Record<string, Howl> = {}; private amb: Record<string, Howl> = {}; private cur = ''; private last: Record<string, number> = {};
  private burn: Howl; private burning = false; private ctx?: AudioContext; private out?: GainNode; private next = 0; private beat = 0; mood = 0; intensity = 0;
  constructor() {
    for (const k in VOL) this.s[k] = new Howl({ src: [`snd/${k}.ogg`], volume: VOL[k] });
    for (const k of new Set(AMB)) this.amb[k] = new Howl({ src: [`snd/${k}.ogg`], loop: true, volume: 0 });
    this.burn = new Howl({ src: ['snd/burn.ogg'], loop: true, volume: 0 });
  }
  play(k: string, rate = 1) {
    const n = performance.now(); if (n - (this.last[k] ?? 0) < 45) return; this.last[k] = n;
    const h = this.s[k]; if (!h) return; h.rate(rate * (0.93 + Math.random() * 0.14), h.play());
  }
  zone(z: number) { this.mood = z; const k = AMB[z]; if (k === this.cur) return; const o = this.amb[this.cur], a = this.amb[k]; o?.fade(o.volume(), 0, 1500); if (!a.playing()) a.play(); a.fade(a.volume(), 0.22, 1500); this.cur = k; }
  fire(on: boolean) { if (on === this.burning) return; this.burning = on; if (on && !this.burn.playing()) this.burn.play(); this.burn.fade(this.burn.volume(), on ? 0.3 : 0, on ? 80 : 300); }
  get muted(): boolean { return !!(Howler as any)._muted; }
  mute() { const m = !(Howler as any)._muted; Howler.mute(m); if (this.out) this.out.gain.value = m ? 0 : 0.5; return m; }

  // Música original generada por código: colchón grave, campanas de vidrio y percusión según la tensión.
  music() {
    if (!Howler.ctx) return;
    if (!this.ctx) { this.ctx = Howler.ctx; this.out = this.ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ctx.destination); this.next = this.ctx.currentTime + 0.1; }
    const c = this.ctx; if (c.state !== 'running') return;
    if (this.next < c.currentTime - 1) this.next = c.currentTime;
    while (this.next < c.currentTime + 0.25) { this.tick(this.next, this.beat++); this.next += 60 / (this.intensity > 1 ? 132 : 104) / 2; }
  }
  private note(t: number, f: number, d: number, v: number, type: OscillatorType, cut: number, atk = 0.01) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = cut;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(l).connect(g).connect(this.out!); o.start(t); o.stop(t + d + 0.05);
  }
  /** Silbido de flauta: tono agudo con vibrato, una segunda voz disonante y soplo. */
  whistle(f0 = 1500, f1 = 700, d = 1, v = 0.16) {
    if (!this.ctx || !this.out || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.06); g.gain.setValueAtTime(v, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(this.out);
    for (const k of [1, 1.059]) { const o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), m = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f0 * k, t); o.frequency.exponentialRampToValueAtTime(f1 * k, t + d); l.frequency.value = 7.5; m.gain.value = 26; l.connect(m).connect(o.frequency); a.gain.value = k > 1 ? 0.45 : 1; o.connect(a).connect(g); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); }
    const n = c.createBufferSource(), b = c.createBuffer(1, Math.ceil(c.sampleRate * d), c.sampleRate), q = b.getChannelData(0); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3; bp.frequency.setValueAtTime(f0 * 1.6, t); bp.frequency.exponentialRampToValueAtTime(f1 * 1.6, t + d); n.buffer = b; n.connect(bp).connect(g); n.start(t);
  }
  /** Grito humano sintético: cuerda vocal áspera filtrada por las formantes de una «a» abierta. */
  shout(d = 0.95, v = 0.5) {
    if (!this.ctx || !this.out || this.ctx.state !== 'running') return; const c = this.ctx, t = c.currentTime, g = c.createGain(), mix = c.createGain(), sh = c.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) cv[i] = Math.tanh((i / 128 - 1) * 3.2); sh.curve = cv;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v, t + d * 0.65); g.gain.exponentialRampToValueAtTime(0.0001, t + d); mix.connect(sh).connect(g).connect(this.out);
    const F = [[720, 7, 1], [1180, 9, 0.7], [2550, 10, 0.35], [3400, 10, 0.2]].map(([f, q, a]) => { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * 0.75, t); b.frequency.linearRampToValueAtTime(f, t + 0.12); k.gain.value = a * 2; b.connect(k).connect(mix); return b; });
    for (const m of [1, 1.012, 0.5]) { const o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(150 * m, t); o.frequency.linearRampToValueAtTime(265 * m, t + 0.14); o.frequency.setValueAtTime(265 * m, t + d * 0.55); o.frequency.exponentialRampToValueAtTime(140 * m, t + d); l.frequency.value = 27 * m; lg.gain.value = 16; l.connect(lg).connect(o.frequency); a.gain.value = m === 0.5 ? 0.35 : 0.5; o.connect(a); for (const b of F) a.connect(b); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); }
    const n = c.createBufferSource(), b = c.createBuffer(1, Math.ceil(c.sampleRate * d), c.sampleRate), q = b.getChannelData(0), ng = c.createGain(); for (let i = 0; i < q.length; i++) q[i] = Math.random() * 2 - 1; ng.gain.value = 0.3; n.buffer = b; n.connect(ng); for (const f of F) ng.connect(f); n.start(t);
  }
  private drum(t: number, f: number, v: number) { const c = this.ctx!, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.35, t + 0.18); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(g).connect(this.out!); o.start(t); o.stop(t + 0.4); }
  private tick(t: number, b: number) {
    const root = [55, 49, 51.9, 43.7, 41.2, 55][this.mood], prog = [0, 0, -4, 3][Math.floor(b / 16) % 4], sc = [0, 2, 3, 7, 8, 10, 12, 14], hz = (n: number) => root * 2 ** ((n + prog) / 12);
    if (b % 16 === 0) for (const n of [0, 7, 15]) this.note(t, hz(n + 12), 5, 0.05, 'sawtooth', 420, 1.4);
    if (b % 16 === 0) this.note(t, hz(0), 4.6, 0.16, 'triangle', 300, 0.3);
    if (Math.random() < (this.intensity ? 0.16 : 0.24)) this.note(t, hz(36 + sc[Math.floor(Math.random() * 8)]), 2.2, 0.035, 'sine', 5000);
    if (this.intensity) {
      const s = b % 8; if (s === 0 || s === 3 || (this.intensity > 1 && s === 6)) this.drum(t, 105, 0.42); if (s === 4) this.drum(t, 190, 0.26);
      if (b % 2 === 0 || this.intensity > 1) this.note(t, hz(12 + (s === 6 ? 3 : s === 7 ? 2 : 0)), 0.17, 0.09, 'sawtooth', 700);
    }
  }
}
