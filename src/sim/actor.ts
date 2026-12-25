import type { World } from './world';
export type Kind = 'dren' | 'hueco' | 'polilla' | 'coloso' | 'lancero' | 'brasero' | 'espadachin' | 'silbido' | 'madre';
let nextId = 1;
export const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class Actor {
  id = nextId++;
  z = 0; vx = 0; vy = 0; vz = 0; yaw = 0; ground = false;
  state = 'idle'; t = 0; hp: number; guard = 0; guardMax = 0; guardWait = 0;
  stun = 0; flash = 0; launched = false; weight = 1; dazedOnce = false; slammed = false;
  homeX: number; homeY = 0; homeZ = 0; active = false; attackCd = 1; burn = 0; glassy = 0; dummy = false; side = Math.random() < 0.5 ? 1 : -1; hitN = 0;
  windT = 0.6; atk: 'swipe' | 'lunge' | 'leap' | 'spin' | 'throw' | 'grab' | 'fan' | 'dive' | 'thrust' | 'charge' | 'mortar' | 'ward' | 'iai' | 'wave' | 'drop' | 'whistle' | 'scream' | 'notes' | 'claw' | 'sweep' | 'slam' | 'bite' | 'trio' | 'rain' = 'swipe'; feint = false; rage = false; landed = false; dirX = 0; dirY = 0; dirZ = 0; chain = 0; evadeCd = 0; saw = -1; streak = 0; frozen = 0; cut: '' | 'three' | 'half' | 'waist' = ''; lost: string[] = []; // táctica y miembros perdidos
  constructor(public kind: Kind, public x: number, public y: number, public w: number, public h: number, public max: number) { this.hp = max; this.homeX = x; this.homeY = y; }
  get dead() { return this.state === 'dead'; }
  get cy() { return this.y + this.h * 0.55; }
  get fx() { return Math.sin(this.yaw); }
  get fz() { return Math.cos(this.yaw); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  set(s: string) { this.state = s; this.t = 0; }
  dist(o: { x: number; z: number }) { return Math.hypot(o.x - this.x, o.z - this.z); }
  turn(yaw: number, max: number) { const d = wrap(yaw - this.yaw); this.yaw = wrap(this.yaw + Math.max(-max, Math.min(max, d))); }

  /** Integra movimiento y colisiones. Devuelve la velocidad de caída si aterriza en este paso. */
  move(d: number, w: World, grav: number, fly = false): number {
    const ox = this.x, oz = this.z;
    const tryMove = (nx: number, nz: number) => { const g = w.ground(nx, nz), l = Math.hypot(nx - ox, nz - oz); return g <= this.y + 0.12 + l * 1.35; };
    const nx = ox + this.vx * d, nz = oz + this.vz * d;
    if (tryMove(nx, nz)) { this.x = nx; this.z = nz; }
    else if (tryMove(nx, oz)) { this.x = nx; this.vz *= 0.5; }
    else if (tryMove(ox, nz)) { this.z = nz; this.vx *= 0.5; }
    else { this.vx *= 0.3; this.vz *= 0.3; }
    w.push(this);
    if (fly) { this.y = Math.max(w.ground(this.x, this.z) + 0.3, this.y + this.vy * d); this.ground = false; return 0; }
    const moved = Math.hypot(this.x - ox, this.z - oz);
    if (this.ground && this.vy <= 0) {
      const f = w.floor(this.x, this.z, this.y + 0.5);
      if (this.y - f < 0.28 + moved * 1.6) { this.y = f; this.vy = 0; return 0; }
      this.ground = false;
    }
    const py = this.y;
    this.vy = Math.max(-38, this.vy - grav * d);
    const ny = py + this.vy * d;
    if (this.vy > 0) { if (w.ceil(this.x, this.z, py + this.h, ny + this.h)) this.vy = 0; else this.y = ny; this.ground = false; return 0; }
    const f = w.floor(this.x, this.z, py + 0.15);
    if (ny <= f) { const v = -this.vy; this.y = f; this.vy = 0; this.ground = true; return Math.max(v, 0.01); }
    this.y = ny; return 0;
  }
}
