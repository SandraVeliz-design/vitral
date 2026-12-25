// Obra Final: poses del héroe y del rival, y plano de cámara de cada remate.
import * as T from 'three';
import type { Actor } from '../sim/actor';
import type { Player } from '../sim/game';
import type { Mix } from './body';

const cl = (v: number) => Math.max(0, Math.min(1, v)), UP = new T.Vector3(0, 1, 0);
/** Pose de Dren. reach: el brazo se estira hacia el rival. arma: dirección de la hoja o la lanza y hacia dónde mira su lomo. */
export interface Pose { list: Mix[]; rate: number; pitch: number; dy: number; flip: number; walk: boolean; reach: boolean; tool: '' | 'sword' | 'spear'; dir?: T.Vector3; back?: T.Vector3; len: number }
export function heroPose(p: Player): Pose {
  const f = p.target as Actor, t = p.t, n = p.superN, F = new T.Vector3(p.fx, 0, p.fz), o: Pose = { list: [{ n: 'Melee_Hook', t: t < 0.3 ? 0.05 : 0.27 }], rate: t < 0.3 ? 14 : 34, pitch: t < 0.3 ? -0.1 : 0.12, dy: 0, flip: 0, walk: false, reach: t >= 0.3 && n < 3, tool: '', len: 1 };
  const blade = (e: number) => { o.dir = F.clone().multiplyScalar(Math.cos(e)).addScaledVector(UP, Math.sin(e)); o.back = F.clone().multiplyScalar(-Math.sin(e)).addScaledVector(UP, Math.cos(e)); };
  switch (f.kind) {
    case 'lancero':
      if (n < 1) break; o.tool = 'spear'; o.reach = false; o.rate = 26;
      if (n < 2) { o.list = [{ n: t < 0.8 ? 'Sword_Idle' : 'Sword_Regular_C', ...(t < 0.8 ? {} : { t: 0.15 }) }]; o.pitch = t < 0.8 ? -0.05 : 0.18; blade(t < 0.8 ? 0.3 - (t - 0.3) * 25.13 : 0.05); if (t >= 0.8) o.len = 0.6; }
      else { o.list = [{ n: 'Sword_Attack', t: 0.42 }]; o.pitch = n < 3 ? -0.08 : 0.05; blade(n < 3 ? Math.min(0.62, 0.12 + (t - 1) * 1.6) : Math.max(-0.5, 0.62 - (t - 1.85) * 3)); } break;
    case 'coloso':
      o.tool = 'sword'; o.reach = false; o.len = 1.35;
      if (t < 0.72) { o.list = [{ n: 'Sword_Regular_B', t: n < 1 ? 0.05 : 0.27 + Math.min(0.2, (t - 0.3) * 0.6) }]; o.rate = n < 1 ? 20 : 55; o.pitch = 0.4; o.dy = -0.2; }
      else if (n < 2) { const e = t < 1.28 ? 2.3 : 2.3 - cl((t - 1.28) / 0.13) * 2.7; o.list = [{ n: 'NinjaJump_Idle_Loop' }]; o.rate = 26; o.pitch = t < 1.28 ? -0.3 : 0.5; o.len = 1.9; blade(e); }
      else { o.list = [{ n: 'Crouch_Idle_Loop' }]; o.rate = 40; o.pitch = n < 3 ? 0.42 : 0.2; o.len = n < 3 ? 1.9 : 1.2; blade(-0.4); } break;
    case 'brasero': if (n >= 2) { o.reach = false; o.walk = t > 1.3; o.list = [{ n: 'Idle_Loop' }]; o.rate = 12; o.pitch = 0; } break;
    case 'espadachin':
      o.tool = 'sword'; o.reach = false; o.len = 1.1;
      if (n < 1) { o.list = [{ n: 'Sword_Regular_B', t: 0.05 }]; o.rate = 12; o.pitch = 0.36; o.dy = -0.16; }
      else { o.list = [{ n: 'Sword_Regular_B', t: 0.42 }]; o.rate = 60; o.pitch = n < 3 ? 0.34 : 0.05; o.dy = n < 3 ? -0.18 : 0; } break;
    case 'silbido': if (n >= 2) { o.reach = false; o.list = [{ n: 'Sword_Idle' }]; o.rate = 12; o.pitch = -0.04; } else if (n >= 1) o.pitch = t > 0.8 ? 0.3 : 0.05; break;
    case 'polilla': if (n >= 1) { o.pitch = n < 2 ? 0.1 : -0.06 * Math.sin(t * 40); o.rate = 26; } break;
    default: o.list = [{ n: 'Melee_Hook', t: t < 0.3 ? 0.05 : n < 3 ? 0.27 : 0.27 + Math.min(0.2, (t - 1.3) * 0.5) }];
  }
  return o;
}
/** Reacción del rival mientras lo rematan. */
export function foePose(a: Actor, p: Player): { list: Mix[]; rate: number; pitch: number; heat: number } {
  const t = p.t, n = p.target === a && p.state === 'finish' ? p.superN : 0, limp = { list: [{ n: 'Hit_Knockback', t: 0.2 }] as Mix[], rate: 22, pitch: -0.18 + Math.sin(t * 34) * 0.05, heat: 1 };
  if (a.kind === 'espadachin') return n < 1 ? { list: [{ n: 'Sword_Regular_B', t: 0.05 }], rate: 12, pitch: 0.36, heat: 3 } : n < 2.5 ? { list: [{ n: 'Sword_Regular_A', t: 0.36 }], rate: 60, pitch: 0.3, heat: 1 } : { list: [{ n: 'Hit_Chest', t: 0.16 }], rate: 10, pitch: 0.25 + Math.sin(t * 50) * 0.03, heat: 6 };
  if (n < 1) return { list: [{ n: 'Zombie_Idle_Loop', speed: 1.8 }], rate: 14, pitch: 0.18 + Math.sin(t * 4) * 0.06, heat: 1 };
  if (a.kind === 'silbido' && n >= 2) return { list: [{ n: 'Hit_Chest', t: 0.12 }], rate: 14, pitch: -0.22 + Math.sin(t * 75) * 0.05, heat: 2 + (t - 0.95) * 10 };
  if (a.kind === 'coloso') return { list: [{ n: 'Crouch_Idle_Loop' }], rate: 9, pitch: n < 2 ? 0.45 : 0.3, heat: n < 2 ? 1 : 5 };
  if (a.kind === 'brasero' && n >= 2) return { list: [{ n: 'Fixing_Kneeling', t: 0.6 }], rate: 10, pitch: 0.1 + Math.sin(t * 60) * 0.05, heat: 3 + (t - 1.1) * 9 };
  if (a.kind === 'lancero' && n < 2) return { list: [{ n: 'Hit_Chest', t: 0.2 }], rate: 20, pitch: 0.22, heat: 1 };
  return { ...limp, heat: a.kind === 'brasero' ? 2 + t * 4 : a.kind === 'lancero' && t > 1.35 ? 2 + (t - 1.35) * 14 : 1 };
}
/** Plano del remate: foco entre ambos, distancia, altura, ángulo y cuánto se oscurece el día. */
export function shot(p: Player, ground: number) {
  const f = p.target as Actor, t = p.t, n = p.superN, yaw = p.yaw, s = { mix: 0.5, y: p.y + 1.45, d: 3.6, fov: 46, yaw: yaw + 1.15 - t * 0.25, pitch: -0.08, dark: 0, follow: 30 };
  switch (f.kind) {
    case 'madre': s.mix = 0.4; s.y = p.y + 2.6; s.d = 12; break;
    case 'lancero': s.d = n < 2 ? 4.4 : 5; s.y = ground + (n < 2 ? 1.4 : 1.9); s.pitch = n < 2 ? -0.05 : 0.1; s.yaw = yaw + 1.45 - t * 0.2; break;
    case 'coloso': s.d = n < 1 ? 5.2 : 8.6; s.y = ground + (t < 0.72 ? 1.5 : 3); s.pitch = t < 0.72 ? -0.02 : 0.1; s.yaw = yaw + 1.25 - t * 0.12; s.fov = 50; s.mix = 0.6; break;
    case 'brasero': if (n < 2) break; s.mix = 0.12; s.d = 3.9; s.y = ground + 1.45; s.pitch = 0.02; s.fov = 48; s.yaw = Math.atan2(f.x - p.x, f.z - p.z) + 0.3; s.follow = 5; break;
    case 'espadachin': s.d = n < 1 ? 5.6 : 6.2 - Math.min(1.4, (t - 1) * 1.2); s.y = ground + 1.2; s.pitch = 0; s.fov = 42; s.yaw = yaw + 1.571; s.dark = t > 0.35 && n < 3 ? 0.72 : 0; break;
    case 'silbido': s.d = n < 2 ? 2.9 : 5.4; s.y = ground + (n < 2 ? 1.75 : 1.8); s.fov = n < 2 ? 40 : 50; s.yaw = yaw + 1.3 - t * 0.15; s.pitch = n < 2 ? 0 : 0.06; s.mix = n < 2 ? 0.7 : 0.5; s.dark = n >= 2 && n < 3 ? 0.6 : 0; s.follow = 8; break;
    case 'polilla': s.d = 2.7; s.y = p.y + 1.5; s.yaw = yaw + 0.95 - t * 0.2; s.pitch = -0.02; s.fov = 44; break;
  }
  return s;
}
