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
