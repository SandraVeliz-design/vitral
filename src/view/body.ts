import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export interface Anim { scene: T.Object3D; clips: Map<string, T.AnimationClip>; bind: Map<string, T.Matrix4>; strike: Record<string, number>; gait: Record<string, number> }
const other = (n: string) => {
  const s = n.endsWith('_l') ? 'L' : n.endsWith('_r') ? 'R' : '', b = n.replace(/_[lr]$/, '');
  const m: Record<string, string> = { pelvis: 'hips', spine_01: 'spine001', spine_02: 'spine002', spine_03: 'spine003', neck_01: 'neck', head: 'head', Head: 'head', clavicle: 'shoulder', upperarm: 'upper_arm', lowerarm: 'forearm', hand: 'hand', thigh: 'thigh', calf: 'shin', foot: 'foot', ball: 'toe' };
  const f = b.match(/^(index|middle|ring|pinky|thumb)_(0\d)$/); return 'DEF-' + (f ? (f[1] === 'thumb' ? '' : 'f_') + f[1] + f[2] : m[b] ?? '?') + s;
};
const skinned = (o: T.Object3D) => { const r: T.SkinnedMesh[] = []; o.traverse(k => { if ((k as T.SkinnedMesh).isSkinnedMesh) r.push(k as T.SkinnedMesh); }); return r; };
const binds = (o: T.Object3D) => { const m = new Map<string, T.Matrix4>(); for (const s of skinned(o)) s.skeleton.bones.forEach((b, i) => m.set(b.name, s.skeleton.boneInverses[i].clone().invert())); return m; };

export async function loadAnim(mgr: T.LoadingManager): Promise<Anim> {
  const l = new GLTFLoader(mgr), [a, b] = await Promise.all([l.loadAsync('anim/ual1.glb'), l.loadAsync('anim/ual2.glb')]);
  const base = b.scene, clips = new Map<string, T.AnimationClip>(), bind = binds(base), sb = binds(a.scene);
  for (const c of b.animations) { c.tracks = c.tracks.filter(t => t.name.endsWith('.quaternion') || t.name === 'pelvis.position'); clips.set(c.name, c); }
  // Traslada la primera biblioteca al esqueleto de la segunda comparando orientaciones en el mundo.
  base.updateMatrixWorld(true); const bones: T.Bone[] = []; base.traverse(o => { if ((o as T.Bone).isBone && bind.has(o.name)) bones.push(o as T.Bone); });
  const src = new Map<string, T.Object3D>(); a.scene.traverse(o => src.set(o.name, o));
  const pairs = bones.filter(k => src.has(other(k.name)) && sb.has(other(k.name))).map(k => { const n = other(k.name), q = (m: T.Matrix4) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m)); return { bone: k, src: src.get(n)!, off: q(sb.get(n)!).invert().multiply(q(bind.get(k.name)!)) }; });
  const mixer = new T.AnimationMixer(a.scene), Q = new T.Quaternion(), V = new T.Vector3();
  const want = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Roll', 'Jump_Start', 'Jump_Loop', 'Jump_Land', 'Sword_Attack', 'Sword_Idle', 'Punch_Cross', 'Punch_Jab', 'Hit_Chest', 'Hit_Head', 'Death01', 'Spell_Simple_Enter', 'Spell_Simple_Idle_Loop', 'Spell_Simple_Shoot', 'Crouch_Idle_Loop', 'Fixing_Kneeling', 'PickUp_Table', 'Crouch_Fwd_Loop'];
  for (const c of a.animations) {
    if (!want.includes(c.name)) continue; mixer.stopAllAction(); const act = mixer.clipAction(c); act.reset().play(); act.setLoop(T.LoopOnce, 1); act.clampWhenFinished = true;
    const n = Math.max(2, Math.round(c.duration * 30) + 1), times = new Float32Array(n), qs = pairs.map(() => new Float32Array(n * 4)), ps = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      times[i] = c.duration * i / (n - 1); act.time = Math.min(times[i], c.duration - 1e-4); act.paused = true; mixer.update(0); a.scene.updateMatrixWorld(true);
      const world = new Map<T.Object3D, T.Quaternion>();
      pairs.forEach((p, k) => {
        const w = p.src.getWorldQuaternion(new T.Quaternion()).multiply(p.off); world.set(p.bone, w); const par = p.bone.parent!, pw = world.get(par) ?? par.getWorldQuaternion(new T.Quaternion());
        Q.copy(pw).invert().multiply(w).toArray(qs[k], i * 4); if (p.bone.name === 'pelvis') par.worldToLocal(p.src.getWorldPosition(V)).toArray(ps, i * 3);
      });
    }
    const tr: T.KeyframeTrack[] = pairs.map((p, k) => new T.QuaternionKeyframeTrack(p.bone.name + '.quaternion', times as any, qs[k] as any)); tr.push(new T.VectorKeyframeTrack('pelvis.position', times as any, ps as any)); clips.set(c.name, new T.AnimationClip(c.name, c.duration, tr));
  }
  // Mide el instante del impacto y la zancada de cada animación para que nada patine.
  const strike: Record<string, number> = {}, gait: Record<string, number> = {}, m2 = new T.AnimationMixer(base), get = (n: string) => base.getObjectByName(n)!;
  const at = (c: T.AnimationClip, t: number, n: string) => { const k = m2.clipAction(c); k.play(); k.paused = true; k.time = t; m2.update(0); base.updateMatrixWorld(true); return get(n).getWorldPosition(new T.Vector3()); };
  for (const [n, c] of clips) {
    m2.stopAllAction();
    if (/Walk_Loop|Jog|Sprint/.test(n)) { let s = 0, k = 0, min = 9; const P: T.Vector3[] = []; for (let i = 0; i <= 60; i++) { const p = at(c, c.duration * i / 60 * 0.999, 'ball_l'); P.push(p); min = Math.min(min, p.y); } for (let i = 1; i <= 60; i++) if (P[i].y < min + 0.025) { s += (P[i - 1].z - P[i].z) / (c.duration / 60); k++; } gait[n] = s / Math.max(1, k); }
    else if (/Sword|Punch|Melee|Tree|Throw|Shoot|OneShot|Scratch/.test(n)) { let best = 0, prev = [at(c, 0, 'hand_r'), at(c, 0, 'hand_l')]; for (let t = 1 / 60; t < c.duration; t += 1 / 60) { const now = [at(c, t, 'hand_r'), at(c, t, 'hand_l')]; const v = Math.max(now[0].distanceTo(prev[0]), now[1].distanceTo(prev[1])); if (v > best) { best = v; strike[n] = t; } prev = now; } }
  }
  m2.stopAllAction(); skinned(base).forEach(s => s.skeleton.pose());
  return { scene: base, clips, bind, strike, gait };
}

export type Region = 'torso' | 'legs' | 'armR' | 'armL' | 'head' | 'feet';
const REG: Region[] = ['torso', 'legs', 'armR', 'armL', 'head', 'feet'];
const region = (n: string): number => /^(foot|ball|calf)/.test(n) ? 5 : /^(thigh|pelvis)/.test(n) ? 1 : /^head|^Head|^neck/.test(n) ? 4 : /_r$/.test(n) && !/^clav/.test(n) ? 2 : /_l$/.test(n) && !/^(clav|upperarm)/.test(n) ? 3 : 0;
const cache = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
/** Separa la malla en zonas (torso, brazos, piernas…) para vestir a cada personaje. */
function split(s: T.SkinnedMesh) {
  const g0 = s.geometry; if (cache.has(g0)) return cache.get(g0)!; const g = g0.clone(), ix = g.index!, J = g.attributes.skinIndex, W = g.attributes.skinWeight, L: number[][] = REG.map(() => []);
  const reg = (v: number) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const q = W.getComponent(v, k); if (q > w) { w = q; b = J.getComponent(v, k); } } return region(s.skeleton.bones[b].name); };
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); L[reg(a)].push(a, ix.getX(i + 1), ix.getX(i + 2)); }
  g.setIndex(L.flat()); g.clearGroups(); let o = 0; L.forEach((l, i) => { if (l.length) g.addGroup(o, l.length, i); o += l.length; }); cache.set(g0, g); return g;
}
export interface Mix { n: string; w?: number; t?: number; speed?: number; from?: number }

export class Body {
  root = new T.Group(); tilt = new T.Group(); inner: T.Object3D; meshes: T.SkinnedMesh[]; private mixer: T.AnimationMixer;
  private on = new Map<string, { a: T.AnimationAction; w: number; g: number; dur: number }>(); private bones = new Map<string, T.Object3D>(); phase = Math.random();
  constructor(public A: Anim, mats: Record<Region, T.Material>, scale = 1) {
    this.inner = clone(A.scene); this.meshes = skinned(this.inner); for (const s of this.meshes) { s.geometry = split(s); s.material = REG.map(r => mats[r]); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; }
    this.inner.traverse(o => { this.bones.set(o.name, o); if ((o as T.Bone).isBone) this.rest.push([o, o.quaternion.clone()]); }); this.tilt.position.y = 0.95; this.inner.position.y = -0.95; this.tilt.add(this.inner); this.root.add(this.tilt); this.root.scale.setScalar(scale); this.mixer = new T.AnimationMixer(this.inner);
  }
  bone(n: string) { return this.bones.get(n)!; }
  /** Cuelga un objeto modelado en la pose base (de pie, mirando a +z) del hueso indicado. */
  attach(n: string, o: T.Object3D) { const g = new T.Group(); g.matrixAutoUpdate = false; g.matrix.copy(this.A.bind.get(n)!).invert(); g.add(o); this.bone(n).add(g); return g; }
  mix(list: Mix[], d: number, rate = 12) {
    for (const e of this.on.values()) e.g = 0;
    for (const m of list) {
      const c = this.A.clips.get(m.n); if (!c) { console.warn('falta', m.n); continue; } let e = this.on.get(m.n);
      if (!e) { const a = this.mixer.clipAction(c); a.play(); a.paused = true; e = { a, w: 0, g: 0, dur: c.duration }; this.on.set(m.n, e); } else if (!e.a.isRunning() && e.w < 0.001) { e.a.play(); e.a.paused = true; }
      if (e.w < 0.02 && m.from !== undefined) e.a.time = m.from; e.g += m.w ?? 1; if (m.t !== undefined) e.a.time = Math.max(0, Math.min(e.dur - 1e-3, m.t)); else e.a.time = (e.a.time + d * (m.speed ?? 1) + e.dur) % e.dur;
    }
    // El mezclador no reescribe un hueso cuya animación no cambia: sin esto, los giros añadidos después se sumarían cuadro a cuadro.
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    const k = 1 - Math.exp(-rate * d); let sum = 0; const first = [...this.on.values()].every(e => e.w < 1e-4);
    for (const e of this.on.values()) { e.w = first ? e.g : e.w + (e.g - e.w) * k; if (e.w < 0.002 && !e.g) e.w = 0; sum += e.w; }
    for (const e of this.on.values()) { e.a.enabled = e.w > 0; e.a.setEffectiveWeight(e.w / (sum || 1)); } this.mixer.update(0);
    for (const [b, q] of this.rest) q.copy(b.quaternion);
  }
  private rest: [T.Object3D, T.Quaternion][] = [];
  /** Marcha: mezcla quieto, caminar, trotar y correr con los pies sincronizados a la velocidad real. */
  gait(signed: number, d: number, idle = 'Idle_Loop', walk = 'Walk_Loop', quick = false): Mix[] {
    const speed = Math.abs(signed), G = this.A.gait, D = (n: string) => this.A.clips.get(n)!.duration, vw = G.Walk_Loop, vj = G.Jog_Fwd_Loop, vs = G.Sprint_Loop, sp = speed / this.root.scale.x, r = (a: number, b: number) => Math.max(0, Math.min(1, (sp - a) / (b - a)));
    const wi = 1 - r(0.1, vw * 0.8), ws = r(vj * 1.15, vs), wj = (quick ? r(2.9, 4.5) : r(vw * 1.1, vj * 0.9)) * (1 - ws), ww = Math.max(0, 1 - wi - wj - ws), n = ww + wj + ws || 1, stride = (ww * vw * D('Walk_Loop') + wj * vj * D('Jog_Fwd_Loop') + ws * vs * D('Sprint_Loop')) / n;
    this.runK = quick ? (wj + ws) / n : 0; this.walkK = quick ? ww / n * (1 - wi) : 0; this.fast = ws / n; this.cadence = 1 + (wj * 0.5 + ws * 0.14 + ww * (Math.min(1, (vw / Math.max(sp, 0.1)) ** 0.55) - 1)) / n * (quick ? 1 : 0); this.phase = ((this.phase + d * sp * Math.sign(signed) / (stride || 1.5) * this.cadence) % 1 + 1) % 1; const f = this.phase, out: Mix[] = [];
    if (wi > 0.001) out.push({ n: idle, w: wi }); if (ww > 0.001) out.push({ n: walk, w: ww, t: f * D(walk) }); if (wj > 0.001) out.push({ n: 'Jog_Fwd_Loop', w: wj, t: f * D('Jog_Fwd_Loop') }); if (ws > 0.001) out.push({ n: 'Sprint_Loop', w: ws, t: f * D('Sprint_Loop') }); return out;
  }
  runK = 0; walkK = 0; private walk = 0; fast = 0; cadence = 1; stepN = 0; private run = 0; private cad = 1; private ahead = [0, 0]; private rise = [false, false];
  /** Gira un hueso alrededor de un eje del mundo. */
  twist(n: string, axis: T.Vector3, a: number) { const b = this.bone(n); b.updateWorldMatrix(true, false); const w = b.getWorldQuaternion(new T.Quaternion()), pq = b.parent!.getWorldQuaternion(new T.Quaternion()).invert(); b.quaternion.copy(pq.multiply(new T.Quaternion().setFromAxisAngle(axis, a)).multiply(w)); }
  /**
   * Carrera con peso. La cadencia sube y la zancada se acorta en la misma proporción, recolocando cada pie
   * con dos huesos, de modo que la suela sigue quieta sobre el suelo. Torso y brazos van en contra de las piernas.
   */
  stride(active: boolean, yaw: number, d: number, floor: (x: number, z: number) => number, vigor = -1) {
    const armed = vigor >= 0; // con arma: solo bracea el brazo libre
    const e = 1 - Math.exp(-12 * d); this.run += ((active ? this.runK : 0) - this.run) * e; this.cad += ((active ? this.cadence : 1) - this.cad) * e; this.walk += ((active ? this.walkK : 0) - this.walk) * e; const k = this.run, wk = this.walk, all = Math.min(1, k + wk); if (all < 0.02) return 0;
    const F = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), up = new T.Vector3(0, 1, 0), R = new T.Vector3().crossVectors(up, F), W = (n: string) => this.bone(n).getWorldPosition(new T.Vector3()); this.root.updateMatrixWorld(true); const fwd = [0, 0];
    const low = Math.min(W('ball_l').y, W('ball_r').y) - this.root.position.y; this.root.position.y -= Math.max(0, low - 0.03) * (0.5 - 0.35 * this.fast) * k + 0.045 * wk; this.root.updateMatrixWorld(true); // vuelo mas bajo: corre, no rebota
    (['l', 'r'] as const).forEach((s, i) => {
      const H = W('thigh_' + s), K = W('calf_' + s), A = W('foot_' + s), l1 = H.distanceTo(K), l2 = K.distanceTo(A), a = A.clone().sub(H).dot(F), foot = this.bone('foot_' + s), fq = foot.getWorldQuaternion(new T.Quaternion()); fwd[i] = a;
      if (active) { const rising = a > this.ahead[i] + 1e-4; if (this.rise[i] && !rising && a > 0.1 && all > 0.4) this.stepN++; this.rise[i] = rising; } this.ahead[i] = a;
      const G = A.clone().addScaledVector(F, a * (1 / this.cad - 1)); G.y += Math.max(-0.3, Math.min(0.35, floor(G.x, G.z) - floor(this.root.position.x, this.root.position.z))) * all; const dir = G.clone().sub(H), L = Math.min(dir.length(), (l1 + l2) * 0.998); dir.normalize(); const bend = K.clone().sub(H); bend.addScaledVector(dir, -bend.dot(dir)); if (bend.lengthSq() < 1e-6) bend.copy(F); bend.normalize();
      const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), knee = dir.clone().multiplyScalar(x).addScaledVector(bend, h);
      this.point('thigh_' + s, 'calf_' + s, knee.clone().normalize(), 1); this.point('calf_' + s, 'foot_' + s, dir.clone().multiplyScalar(L).sub(knee).normalize(), 1); foot.quaternion.copy(foot.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(fq));
    });
    const u = Math.max(-1, Math.min(1, (fwd[0] - fwd[1]) / 1.1)); // +1: pierna izquierda delante
    this.twist('spine_01', up, -u * 0.12 * k); this.twist('spine_03', up, -u * 0.17 * k); this.twist('Head', up, u * 0.24 * k); this.twist('spine_01', F, u * 0.04 * k);
    const A = Math.max(-0.3, vigor, Math.min(1, this.fast * 2.2 - 0.3)) * k, B = Math.max(0, A); // braceo fuerte solo al correr; al trotar, brazos contenidos
    this.twist('upperarm_l', R, u * 0.42 * A); if (!armed) this.twist('upperarm_r', R, -u * 0.42 * A); this.twist('lowerarm_l', R, -Math.max(0, -u) * 0.35 * B); if (!armed) this.twist('lowerarm_r', R, -Math.max(0, u) * 0.35 * B);
    if (wk > 0.02) for (const s of armed ? ['l'] : ['l', 'r']) { const q = s === 'l' ? 1 : -1, sw = q * u * 0.42; this.point('upperarm_' + s, 'lowerarm_' + s, up.clone().multiplyScalar(-1).addScaledVector(R, q * 0.2).addScaledVector(F, -sw).normalize(), 0.85 * wk); this.point('lowerarm_' + s, 'hand_' + s, up.clone().multiplyScalar(-1).addScaledVector(R, q * 0.06).addScaledVector(F, 0.28 - sw * 1.1).normalize(), 0.8 * wk); } // al caminar, los brazos cuelgan
    return u * k;
  }
  /** Cuánto está andando o corriendo ahora mismo, de 0 a 1. */
  get going() { return { run: this.run, all: Math.min(1, this.run + this.walk) }; }
  /** Gira la mano para que el arma (eje +z en reposo) apunte a una dirección del mundo. */
  aimHeld(n: string, dir: T.Vector3, k: number) { const b = this.bone(n); b.updateWorldMatrix(true, false); const w = b.getWorldQuaternion(new T.Quaternion()), rest = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(this.A.bind.get(n)!)).invert(), cur = new T.Vector3(0, 0, 1).applyQuaternion(rest).applyQuaternion(w), r = new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(cur.normalize(), dir.clone().normalize()), k); b.quaternion.copy(b.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(r).multiply(w)); }
  /** Coloca el arma con la hoja hacia una dirección y el lomo hacia otra. */
  hold(n: string, dir: T.Vector3, back: T.Vector3) { const b = this.bone(n), z = dir.clone().normalize(), x = back.clone().cross(z).normalize(), y = z.clone().cross(x), w = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)).multiply(new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(this.A.bind.get(n)!))); b.updateWorldMatrix(true, false); b.quaternion.copy(b.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(w)); }
  /** Derrape: baja la cadera, clava un pie delante y otro detrás en la dirección de la marcha y abre los brazos. */
  skid(k: number, yaw: number, floor: (x: number, z: number) => number) {
    if (k < 0.02) return; const F = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), up = new T.Vector3(0, 1, 0), R = new T.Vector3().crossVectors(up, F), W = (n: string) => this.bone(n).getWorldPosition(new T.Vector3()), o = this.root.position, y0 = o.y, g0 = floor(o.x, o.z), bx = o.x, bz = o.z;
    o.y -= 0.17 * k; o.addScaledVector(F, -0.16 * k); this.root.updateMatrixWorld(true);
    (['l', 'r'] as const).forEach((s, i) => {
      const H = W('thigh_' + s), K = W('calf_' + s), A = W('foot_' + s), l1 = H.distanceTo(K), l2 = K.distanceTo(A), foot = this.bone('foot_' + s), fq = foot.getWorldQuaternion(new T.Quaternion()), G = new T.Vector3(bx, 0, bz).addScaledVector(F, i ? -0.12 : 0.56).addScaledVector(R, i ? -0.17 : 0.15);
      G.y = y0 + Math.max(-0.3, Math.min(0.35, floor(G.x, G.z) - g0)) + 0.1; G.lerpVectors(A, G, k); const dir = G.sub(H), L = Math.min(dir.length(), (l1 + l2) * 0.998); dir.normalize(); const bend = K.sub(H).lerp(F.clone().multiplyScalar(0.4), k); bend.addScaledVector(dir, -bend.dot(dir)); if (bend.lengthSq() < 1e-6) bend.copy(F); bend.normalize();
      const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), knee = dir.clone().multiplyScalar(x).addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
      this.point('thigh_' + s, 'calf_' + s, knee.clone().normalize(), 1); this.point('calf_' + s, 'foot_' + s, dir.multiplyScalar(L).sub(knee).normalize(), 1); foot.quaternion.copy(foot.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(fq));
      const flat = F.clone().addScaledVector(R, i ? -0.5 : 0.12).normalize(); flat.y = i ? -0.35 : -0.12; this.point('foot_' + s, 'ball_' + s, flat.normalize(), k); // talón delantero y punta trasera
    });
    this.point('upperarm_l', 'lowerarm_l', R.clone().multiplyScalar(0.75).addScaledVector(up, -0.45).addScaledVector(F, 0.35).normalize(), 0.7 * k); this.point('upperarm_r', 'lowerarm_r', R.clone().multiplyScalar(-0.75).addScaledVector(up, -0.4).addScaledVector(F, -0.35).normalize(), 0.7 * k);
  }
  private pk = 0; private feet = [0, 1].map(() => ({ x: 0, z: 0, x0: 0, z0: 0, t: 1, T: 0.3, lift: 0 })); private sway = 0; private bob = 0;
  /**
   * Pasos en guardia hacia cualquier lado sin dejar de mirar al frente. Cada pie queda plantado en un punto del
   * suelo hasta que el cuerpo se aleja de él; entonces da un paso, y nunca se levantan los dos a la vez.
   */
  pace(active: boolean, vx: number, vz: number, yaw: number, d: number, floor: (x: number, z: number) => number) {
    if (d <= 0) return; const was = this.pk; this.pk += ((active ? 1 : 0) - this.pk) * (1 - Math.exp(-(active ? 15 : 13) * d)); const k = this.pk; if (k < 0.02) { this.pk = active ? k : 0; if (!active) return; }
    const F = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), up = new T.Vector3(0, 1, 0), R = new T.Vector3().crossVectors(up, F), W = (n: string) => this.bone(n).getWorldPosition(new T.Vector3()), o = this.root.position, bx = o.x, by = o.y, bz = o.z, v = Math.hypot(vx, vz), side = v > 0.05 ? Math.abs(vx * R.x + vz * R.z) / v : 0, S = this.feet;
    this.root.updateMatrixWorld(true); const A0 = [W('foot_l'), W('foot_r')], home = [1, -1].map(q => ({ x: bx + R.x * q * 0.17 + F.x * q * 0.1, z: bz + R.z * q * 0.17 + F.z * q * 0.1 }));
    S.forEach((s, i) => { if (was < 0.02 || Math.hypot(s.x - bx, s.z - bz) > 1.1) { s.x = A0[i].x; s.z = A0[i].z; s.t = 1; s.lift = 0; } });
    const far = S.map((s, i) => Math.hypot(s.x - home[i].x, s.z - home[i].z)), late = S.map((s, i) => v > 0.05 ? ((home[i].x - s.x) * vx + (home[i].z - s.z) * vz) / v : far[i]);
    if (S[0].t >= 1 && S[1].t >= 1) { const i = late[0] >= late[1] ? 0 : 1; if (far[i] > (v > 0.25 ? 0.05 : 0.09)) { const s = S[i]; s.t = 0; s.x0 = s.x; s.z0 = s.z; s.T = v > 0.25 ? 0.33 - 0.07 * side : 0.24; } }
    let air = 0; S.forEach((s, i) => {
      if (s.t >= 1) { s.lift = 0; return; } s.t = Math.min(1, s.t + d / s.T); const e = s.t * s.t * (3 - 2 * s.t), lead = s.T * (1 - s.t) + s.T * 0.52, gx = home[i].x + vx * lead, gz = home[i].z + vz * lead; s.x = s.x0 + (gx - s.x0) * e; s.z = s.z0 + (gz - s.z0) * e; s.lift = Math.sin(s.t * Math.PI) * (0.055 + Math.min(1, v / 2) * 0.05); air = i ? 1 : -1; if (s.t >= 1) { this.stepN++; this.phase = (this.phase + 0.5) % 1; }
    });
    const q0 = 1 - Math.exp(-9 * d); this.sway += (air * Math.min(1, v) - this.sway) * q0; this.bob += ((air ? 0.018 : 0) - this.bob) * q0; // el peso pasa al pie que apoya
    o.y += (0.845 + this.bob - ((W('thigh_l').y + W('thigh_r').y) / 2 - by)) * k; o.addScaledVector(R, -this.sway * 0.022 * k); this.root.updateMatrixWorld(true); const g0 = floor(bx, bz);
    (['l', 'r'] as const).forEach((s, i) => {
      const q = i ? -1 : 1, P = S[i], H = W('thigh_' + s), K = W('calf_' + s), A = W('foot_' + s), l1 = H.distanceTo(K), l2 = K.distanceTo(A), G = new T.Vector3(P.x, by + Math.max(-0.3, Math.min(0.35, floor(P.x, P.z) - g0)) + 0.1 + P.lift, P.z); G.lerpVectors(A, G, k);
      const dir = G.sub(H), L = Math.min(dir.length(), (l1 + l2) * 0.998); dir.normalize(); const bend = K.sub(H).normalize().lerp(F.clone().addScaledVector(R, q * 0.22), k); bend.addScaledVector(dir, -bend.dot(dir)); if (bend.lengthSq() < 1e-6) bend.copy(F); bend.normalize();
      const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), knee = dir.clone().multiplyScalar(x).addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
      this.point('thigh_' + s, 'calf_' + s, knee.clone().normalize(), 1); this.point('calf_' + s, 'foot_' + s, dir.multiplyScalar(L).sub(knee).normalize(), 1); const toe = F.clone().addScaledVector(R, q * 0.25).normalize(); toe.y = -0.3 - P.lift * 2.2; this.point('foot_' + s, 'ball_' + s, toe.normalize(), k);
    });
    this.twist('spine_01', up, this.sway * 0.05 * k); this.twist('spine_01', F, -this.sway * 0.025 * k);
  }
  /** Guardia: brazo de vidrio adelantado sosteniendo el escudo, la otra mano cerca del pecho y la vista al frente. */
  cover(k: number, yaw: number, hit: number) {
    if (k < 0.01) return; const F = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), up = new T.Vector3(0, 1, 0), R = new T.Vector3().crossVectors(up, F), V = (r: number, y: number, f: number) => R.clone().multiplyScalar(r).addScaledVector(up, y).addScaledVector(F, f).normalize();
    this.twist('spine_01', up, 0.16 * k); this.twist('spine_03', R, (0.05 - hit * 0.16) * k); this.twist('Head', up, -0.12 * k);
    this.point('upperarm_r', 'lowerarm_r', V(-0.22, -0.5 - hit * 0.25, 0.8), k); this.point('lowerarm_r', 'hand_r', V(0.28, 0.72 + hit * 0.3, 0.62), k);
    this.point('upperarm_l', 'lowerarm_l', V(0.2, -0.86, 0.36), k); this.point('lowerarm_l', 'hand_l', V(-0.34, 0.6, 0.68), k);
  }
  /** Rota un hueso para que apunte a una dirección del mundo, después de la animación. */
  point(n: string, child: string, dir: T.Vector3, k: number) {
    const b = this.bone(n), c = this.bone(child); b.updateWorldMatrix(true, true); const p = b.getWorldPosition(new T.Vector3()), cur = c.getWorldPosition(new T.Vector3()).sub(p).normalize(), q = new T.Quaternion().setFromUnitVectors(cur, dir), w = b.getWorldQuaternion(new T.Quaternion()), goal = q.multiply(w), pq = b.parent!.getWorldQuaternion(new T.Quaternion()).invert(); b.quaternion.slerp(pq.multiply(goal), k);
  }
}
