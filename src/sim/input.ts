export type Act = 'left' | 'right' | 'fwd' | 'back' | 'jump' | 'L' | 'H' | 'fire' | 'hook' | 'dodge' | 'guard' | 'super' | 'mode' | 'pause' | 'moves' | 'skip' | 'lock' | 'heal' | 'low' | 'arm' | 'map' | 'p1' | 'p2' | 'p3' | 'p4' | 'p5';
const KEYS: Record<string, Act> = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', Space: 'jump',
  KeyJ: 'L', KeyK: 'H', KeyE: 'fire', KeyF: 'hook', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyQ: 'guard', KeyR: 'super', Tab: 'mode', Escape: 'pause', KeyC: 'moves', KeyN: 'skip', KeyT: 'heal', KeyZ: 'low', KeyG: 'arm', KeyM: 'map', KeyX: 'lock', Digit1: 'p1', Digit2: 'p2', Digit3: 'p3', Digit4: 'p4', Digit5: 'p5',
};
const BUFFER = 0.32;

export class Input {
  held = new Set<Act>(); now = 0; enabled = false;
  yaw = Math.PI; pitch = -0.16;            // cámara
  aim = { x: 0, y: 0, z: 0 };              // punto bajo la mira; lo calcula la vista
  dir = { x: 0, y: 0, z: 1 };              // dirección de la mira
  aimId = -1;                              // enemigo bajo la mira
  dash = -9; private taps = new Map<Act, number>(); // doble toque de una dirección: correr
  sens = 0.0024;
  /** Con la rueda de brazos abierta, el ratón elige en lugar de mover la cámara. */
  dial: { x: number; y: number } | null = null; onWheel: (n: 1 | -1) => void = () => {}; onDigit: (n: number) => boolean = () => false; private wheelAt = 0;
  onMenu: (a: Act) => void = () => {}; onPress: (a: Act) => void = () => {};
  private pressed = new Map<Act, number>(); private dirs: { d: string; t: number }[] = [];
  constructor(el: Window) {
    el.addEventListener('keydown', e => { const a = KEYS[e.code]; if (!a) return; if (this.enabled || a === 'pause' || a === 'moves' || a === 'map') e.preventDefault(); if (this.dial && /^Digit[1-5]$/.test(e.code) && this.onDigit(+e.code[5] - 1)) return; if (!e.repeat) this.down(a); });
    el.addEventListener('wheel', e => { if (!this.enabled || !e.deltaY || performance.now() - this.wheelAt < 170) return; this.wheelAt = performance.now(); this.onWheel(e.deltaY > 0 ? 1 : -1); }, { passive: true });
    el.addEventListener('keyup', e => { const a = KEYS[e.code]; if (a) this.held.delete(a); });
    el.addEventListener('mousemove', e => { if (!this.enabled || Math.abs(e.movementX) > 400) return; if (this.dial) { const q = this.dial, x = q.x + e.movementX, y = q.y + e.movementY, l = Math.max(1, Math.hypot(x, y) / 90); q.x = x / l; q.y = y / l; return; } this.yaw -= e.movementX * this.sens; this.pitch = Math.max(-1.15, Math.min(0.75, this.pitch - e.movementY * this.sens)); });
    el.addEventListener('mousedown', e => { if (this.enabled) { if (e.button === 0) this.down('L'); if (e.button === 2) this.down('H'); if (e.button === 1) { e.preventDefault(); this.down('lock'); } } });
    el.addEventListener('mouseup', e => { if (e.button === 0) this.held.delete('L'); if (e.button === 2) this.held.delete('H'); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('blur', () => this.clear());
  }
  clear() { this.dial = null; this.held.clear(); this.pressed.clear(); this.dirs = []; }
  down(a: Act) {
    if (a === 'pause' || a === 'map' || a === 'moves' || a === 'mode' || a === 'skip') { this.onMenu(a); return; }
    if (!this.enabled) return;
    if (a === 'fwd' || a === 'back' || a === 'left' || a === 'right') { if (this.now - (this.taps.get(a) ?? -9) < 0.3) this.dash = this.now; this.taps.set(a, this.now); }
    this.held.add(a); this.pressed.set(a, this.now);
    if (a === 'fwd' || a === 'back') { this.dirs.push({ d: a === 'fwd' ? 'u' : 'd', t: this.now }); if (this.dirs.length > 8) this.dirs.shift(); }
    this.onPress(a);
  }
  has(a: Act) { return this.now - (this.pressed.get(a) ?? -9) < BUFFER; }
  drop(...a: Act[]) { a.forEach(x => this.pressed.delete(x)); }
  /** Secuencias con W (u) y S (d). */
  motion(seq: string, win = 0.6) {
    const s = this.dirs.slice(-seq.length);
    if (s.length < seq.length || this.now - s[0].t > win || !s.every((e, i) => e.d === seq[i])) return false;
    this.dirs = []; return true;
  }
  /** Dirección pedida en el mundo, relativa a la cámara. */
  wish() {
    const h = this.held, f = +h.has('fwd') - +h.has('back'), r = +h.has('right') - +h.has('left'); if (!f && !r) return null;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), x = s * f - c * r, z = c * f + s * r, l = Math.hypot(x, z); return { x: x / l, z: z / l };
  }
}
