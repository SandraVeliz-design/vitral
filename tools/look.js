// Ayudas visuales de desarrollo: tiras de fotogramas y medida de deslizamiento de los pies.
import * as t from './test.js';
const g = window.vitral.game, S = window.vitral.stage, p = g.p;
const paint = cv => { let e = document.getElementById('strip') || document.body.appendChild(Object.assign(document.createElement('img'), { id: 'strip' })); e.style.cssText = 'position:fixed;left:0;top:0;width:100vw;z-index:9999'; e.src = cv.toDataURL(); };
export const clean = () => document.getElementById('strip')?.remove();
export const up = () => ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ShiftLeft'].forEach(k => t.key(k, 0));
const shot = (x, eye, at, rect, fov = 30, exp = 2.2) => { const c = S.cam.clone(); c.fov = fov; c.aspect = rect[2] / rect[3]; c.position.set(...eye); c.up.set(0, 1, 0); c.lookAt(...at); c.updateProjectionMatrix(); c.updateMatrixWorld(); S.r.setRenderTarget(null); S.r.toneMappingExposure = exp; S.r.render(S.scene, c); x.drawImage(S.r.domElement, ...rect); };
/** n fotogramas de un actor visto de lado (arriba) y desde atrás (abajo). */
export function strip(a = p, n = 8, dt = 3, yaw = null, far = 4.8) {
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 860; const x = cv.getContext('2d');
  for (let i = 0; i < n; i++) { t.show(dt / 60); const y = yaw ?? a.yaw, v = S.dren.root.visible; if (a === p) S.dren.root.visible = true; for (const row of [0, 1]) { const s = row ? -Math.sin(y) : Math.cos(y), q = row ? -Math.cos(y) : -Math.sin(y); shot(x, [a.x + s * far, a.y + 1.05, a.z + q * far], [a.x, a.y + 0.95, a.z], [i * 200, row * 430, 200, 430]); } S.dren.root.visible = v; } paint(cv);
}
/** Cuatro vistas grandes en distintos instantes. eye y at son funciones. */
export function four(eye, at, waits, fov = 60, exp = 1.8) { const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000; const x = cv.getContext('2d'); waits.forEach((w, i) => { if (typeof w === 'function') w(); else t.show(w); shot(x, eye(), at(), [(i % 2) * 800, (i >> 1) * 500, 800, 500], fov, exp); }); paint(cv); }
/** Lo que ve el jugador, en cuatro instantes. */
export function play(waits) { const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000; const x = cv.getContext('2d'); waits.forEach((w, i) => { if (typeof w === 'function') w(); else t.show(w); x.drawImage(S.r.domElement, (i % 2) * 800, (i >> 1) * 500, 800, 500); }); paint(cv); }
/** Velocidad del pie apoyado en el sentido de la marcha: cerca de cero es que no patina. */
export function slip(a = p, n = 150, lim = 0.05) {
  const b = a === p ? S.dren.body : S.views.get(a.id).body, V = b.root.position.constructor, r = []; let prev = null, n0 = b.stepN, vs = 0;
  for (let i = 0; i < n; i++) { t.show(1 / 60); const s = Math.hypot(a.vx, a.vz) || 1; vs += s / n; const o = ['l', 'r'].map(q => b.bone('ball_' + q).getWorldPosition(new V())), h = o.map(q => q.y - g.world.ground(q.x, q.z)); if (prev) o.forEach((q, j) => { if (h[j] < lim && prev.h[j] < lim) r.push(((q.x - prev.o[j].x) * a.vx + (q.z - prev.o[j].z) * a.vz) / s * 60); }); prev = { o, h }; }
  r.sort((x, y) => x - y); const q = k => r.length ? +r[Math.floor(r.length * k)].toFixed(2) : null; return { pasosMin: Math.round((b.stepN - n0) * 3600 / n), v: +vs.toFixed(2), apoyo: +(r.length / n / 2).toFixed(2), q25: q(0.25), med: q(0.5), q75: q(0.75) };
}
/** Pone un enemigo persiguiendo a Dren, que huye en línea recta. */
export function chase(kind, d = 14) { up(); t.stage3(kind, 1, 20); const f = g.foes[0]; p.x = 0; p.z = 240; p.y = g.world.ground(0, 240); f.x = 0; f.z = 240 + d; f.y = g.world.ground(0, f.z); f.yaw = Math.PI; f.attackCd = 99; window.vitral.input.yaw = Math.PI; p.inv = 999; return f; }
export { t };
