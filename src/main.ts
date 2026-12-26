import * as T from 'three';
import './style.css';
import { Input } from './sim/input';
import { FIST_AT, FIST_COST, Game, HEAL_COST, MOON_AT, MOON_COST, XP_LEVEL, type Save } from './sim/game';
import { AIR, CHAIN, LESSONS, MOVES, MOVE_LIST, POWERS, type MoveId } from './sim/moves';
import { ARMS, ARM_XP, MATS, TECH_SEQ, armLevel, armOf, armTree, armXp, hasArm, mats, treeOf, type Arm, type ArmId, type MatId } from './sim/arms';
import { Atlas, goal } from './view/map';
import { ENDING, MEMORIES } from './sim/story';
import { ZONES, path } from './sim/world';
import { Stage } from './view/scene';
import { Intro } from './view/intro';
import { GOLD, LAVA, TEAL } from './view/geo';
import { Sound } from './audio';
import { GIFTS, hasGift, shieldLevel } from './sim/shield';
import { isLow } from './sim/ground';
import { Voice } from './voice';

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!;
const KEY = 'vitral.save.v2', readSave = (): Save | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
/** Dibuja los comandos: L y F son los clics del ratón; el resto, teclas. */
const LM = '<i class="ms l" title="clic izquierdo"></i>', RM = '<i class="ms r" title="clic derecho"></i>';
const cmd = (s: string) => s.replace(/[Tt]ecla F/g, '§').replace(/[Tt]ecla T/g, 'T').replace(/\b(Espacio|WASD|Shift|Tab)\b/g, '<b>$1</b>').replace(/(?<![\wáéíóúñ<>/])([WASDERQCNTXZGM12345])(?![\wáéíóúñ>])/g, '<b>$1</b>').replace(/(?<![\wáéíóúñ<>/])L(?![\wáéíóúñ>])/g, LM).replace(/(?<![\wáéíóúñ<>/])F(?![\wáéíóúñ>])/g, RM).replace(/§/g, '<b>F</b>');

const mgr = new T.LoadingManager(), input = new Input(window), game = new Game(input), snd = new Sound(), voz = new Voice(), canvas = $<HTMLCanvasElement>('#c'), stage = new Stage(canvas, game, mgr);
let screen: 'title' | 'select' | 'play' | 'pause' | 'moves' | 'mem' | 'map' | 'intro' | 'end' = 'title', master = readSave()?.master ?? false, training = false, back: 'title' | 'pause' = 'title', locked = false;
/** Vidrieras del comienzo, con un sonido para cada una. */
const intro = new Intro(n => { snd.play('glass1', 0.7); const [k, r] = ([['gong', 0.7], ['chime', 0.7], ['boom', 0.6], ['fire1', 0.8], ['growl', 0.6]] as [string, number][])[n]; snd.play(k, r); });
function tale(last: string, done: () => void) { screen = 'intro'; document.body.classList.remove('play', 'menu'); $('#hud').classList.add('off'); menu.classList.remove('on'); menu.innerHTML = ''; input.enabled = false; input.clear(); intro.play(last, done); }
mgr.onProgress = (_u, a, b) => { $('#load s').style.transform = `scaleX(${a / b})`; }; mgr.onError = u => console.error('No se pudo cargar', u);

// ───────────── Ratón ─────────────
const grab = () => { try { const r = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { /* el navegador no lo permite aquí: se sigue con el ratón libre */ } };
document.addEventListener('pointerlockchange', () => { const on = document.pointerLockElement === canvas; if (!on && locked && screen === 'play') pause(); locked = on; });
canvas.addEventListener('mousedown', () => { if (screen === 'play' && !locked) grab(); });

// ───────────── Menús ─────────────
const menu = $('#menu');
/** Rosetón de vidrio que corona cada menú. */
const ROSE = (() => { const C = ['#35f2d0', '#1c8f8a', '#ffc04a', '#ff5a14', '#b56bff', '#ff5a14', '#ffc04a', '#1c8f8a', '#35f2d0'], P = (r: number, a: number) => [200 - Math.cos(a) * r, 200 - Math.sin(a) * r].map(v => v.toFixed(1)).join(' '); let s = ''; for (const [r0, r1, o] of [[62, 118, 0.5], [122, 188, 0.26]]) C.forEach((c, i) => { const a = i / 9 * Math.PI + 0.012, b = (i + 1) / 9 * Math.PI - 0.012; s += `<path d="M${P(r0, a)}L${P(r1, a)}A${r1} ${r1} 0 0 1 ${P(r1, b)}L${P(r0, b)}A${r0} ${r0} 0 0 0 ${P(r0, a)}Z" fill="${r1 > 150 ? C[(i + 4) % 9] : c}" opacity="${o}"/>`; }); return `<svg class="rose" viewBox="0 0 400 200" aria-hidden="true">${s}<path d="M146 200a54 54 0 0 1 108 0Z" fill="#35f2d0" opacity=".16"/><path d="M200 152l17 26-17 22-17-22Z" fill="#8dffe9"/></svg>`; })();
/** Ventanal: menú vertical con rosetón, cabecera, opciones y ayuda. */
const pane = (head: string, items: string, cls = '') => `<div class="win ${cls}">${ROSE}<header>${head}</header><nav>${items}</nav><footer><b>↑</b> <b>↓</b> elegir<i></i><b>Enter</b> aceptar</footer></div>`;
/** Hoja: columna larga que se recorre de arriba abajo. */
const sheet = (h: string, body: string) => `<div class="win hoja"><header><h2>${h}</h2></header><div class="scroll">${body}</div><nav><button data-a="back">Volver</button></nav></div>`;
const item = (a: string, t: string, small = '', cls = '') => `<button data-a="${a}" class="${cls}"><span>${t}</span>${small ? `<small>${small}</small>` : ""}</button>`;
function show(html: string, cls: string) {
  const was = (document.activeElement as HTMLElement)?.dataset?.a; menu.innerHTML = `<div class="in ${cls}">${html}</div>`; menu.classList.add('on'); document.body.classList.add('menu'); input.enabled = false; input.clear(); document.body.classList.remove('play'); if (document.pointerLockElement) document.exitPointerLock();
  const b = options(); (b.find(q => q.dataset.a === was) ?? b[0])?.focus({ preventScroll: true });
}
const options = () => [...menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
menu.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (b && !b.disabled) { snd.play('ui'); act(b.dataset.a!); } });
menu.addEventListener('mousemove', e => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (b && b !== document.activeElement) b.focus({ preventScroll: true }); });
window.addEventListener('keydown', e => {
  if (screen === 'play' || screen === 'end' || screen === 'intro') return; const d = e.code === 'ArrowDown' || e.code === 'KeyS' ? 1 : e.code === 'ArrowUp' || e.code === 'KeyW' ? -1 : 0; if (!d) return; e.preventDefault();
  const l = menu.querySelector('.scroll'); if (l) { l.scrollBy({ top: d * 120, behavior: 'smooth' }); return; } const b = options(); b[(b.indexOf(document.activeElement as HTMLButtonElement) + d + b.length) % b.length]?.focus({ preventScroll: true });
});
function title() {
  screen = 'title'; stage.menu = 'title'; $('#hud').classList.add('off'); document.body.classList.remove('bossy', 'cine', 'duelo'); $('#card').classList.remove('on'); const s = readSave();
  show(pane('<h1>VITRAL</h1><p class="sub">El último fuego</p>', (s ? item('cont', 'Continuar', `Llama nivel ${s.level}`) : '') + item('new', 'Nueva partida') + item('train', 'Sala de combate') + item('intro', 'La historia') + item('moves', 'Combos y controles')), 'side');
}
function select() {
  screen = 'select'; stage.menu = 'select';
  show(pane(`<h2>Dren Askar</h2><p class="lore">Maestro vidriero de Oriel. Guarda la última llama del Gran Horno en un brazo de vidrio negro. Cada vez que ella crece, él olvida algo.</p>`, item('go', training ? 'Entrar a la sala' : 'Encender la llama') + `<h4>Dificultad</h4>` + item('easy', 'Fluido', 'Más tiempo para combinar y mira con ayuda', master ? 'opt' : 'opt sel') + item('hard', 'Maestro', 'Más daño, menos ayuda', master ? 'opt sel' : 'opt') + `<h4></h4>` + item('title', 'Volver')), 'side');
}
function pause() {
  screen = 'pause'; stage.menu = ''; const s = game.save, n = shieldLevel(game);
  show(pane(`<h2>Pausa</h2><dl><dt>Llama</dt><dd>Nivel ${s.level}${s.level < 3 ? ` · ${s.xp} de ${XP_LEVEL[s.level]} brasas` : ""}</dd><dt>Escudo</dt><dd>Nivel ${n} ${GIFTS.map(q => `<i class="gem ${q.id}${hasGift(game, q.id) ? " si" : ""}"></i>`).join("")}</dd><dt>Mejor combo</dt><dd>${game.combo.best} golpes</dd></dl>`,
    item('resume', 'Seguir') + item('map', 'Mapa') + item('shield', 'Escudo') + item('moves', 'Combos y controles') + item('mem', 'Recuerdos', `${s.frags.length} de ${MEMORIES.length}`) + item('mode', 'Dificultad', game.master ? 'Maestro' : 'Fluido') + item('mute', 'Sonido', snd.muted ? 'No' : 'Sí') + item('title', 'Salir al título')), 'mid');
}
function moves() {
  back = screen === 'play' || screen === 'pause' ? 'pause' : 'title'; screen = 'moves'; const gr = [...new Set(MOVE_LIST.map(m => m[3]))], K: [string, string][] = [['<b>W</b> <b>A</b> <b>S</b> <b>D</b>', 'Moverse'], ['<b>W</b> <b>W</b>', 'Correr'], ['<b>Ratón</b>', 'Cámara y mira'], ['<b>Espacio</b>', 'Saltar y doble salto'], [LM, 'Golpe ligero'], [RM, 'Golpe fuerte'], ['<b>Shift</b>', 'Esquivar; mantener para correr'], ['<b>Q</b>', 'Cubrirse'], ['<b>E</b>', 'Fuego'], ['<b>F</b>', 'Hilo'], ['<b>1</b> … <b>5</b>', 'Poderes'], ['<b>T</b>', 'Curarte (gasta energía)'], ['<b>R</b>', 'Súper'], ['<b>X</b>', 'Fijar objetivo; también con la rueda'], ['<b>Z</b>', 'Corriendo, deslizarse; quieto, tirarse al suelo'], ['<b>G</b> o rueda', 'Siguiente brazo, sin parar de pelear'], ['Mantener <b>G</b>', 'Elegir o forjar brazo con el ratón o <b>1</b> … <b>5</b>; el tiempo se ralentiza'], ['<b>M</b>', 'Mapa'], ['<b>Esc</b>', 'Pausa'], ['<b>Tab</b>', 'Cambiar dificultad']];
  show(sheet('Combos y controles', `<h3>Controles</h3>${K.map(([k, t]) => `<div class="fila"><span class="cmd">${k}</span><p>${t}</p></div>`).join("")}${ARMS.map(armRows).join('')}${gr.map(g => `<h3>${g === 'Tierra' ? 'Tierra, con el Brazo del Horno' : g}</h3>${MOVE_LIST.filter(m => m[3] === g).map(m => `<div class="fila"><span class="cmd">${cmd(m[1])}</span><p><strong>${m[0]}</strong>${m[2]}</p></div>`).join("")}`).join("")}`), 'mid');
}
/** Combos propios de un brazo, en filas, con el nivel que abre cada técnica. */
const hex = (a: Arm) => `#${a.col.toString(16).padStart(6, '0')}`;
const armRows = (a: Arm) => { const t = treeOf(a, 1), k = hasArm(game, a.id) ? armLevel(game, a.id) : 0; return `<h3 style="color:${hex(a)}">${a.name}${k ? ` · nivel ${k}` : ''}</h3><p class="intro">${a.text}${k || !a.mat ? '' : ` Se forja con ${MATS[a.mat].name}, de ${MATS[a.mat].from}.`}</p>` + [['LLLL', ['L', 'LL', 'LLL', 'LLLL']], ['FF', ['F', 'FF']]].map(([s, l]) => `<div class="fila"><span class="cmd">${icons(s as string)}</span><p><strong>${(l as string[]).map(q => MOVES[t[q]].name).join(', ')}</strong></p></div>`).join('') + a.techs.map(([id, tx], i) => `<div class="fila ${k > i + 1 ? '' : 'cerrada'}"><span class="cmd">${icons(TECH_SEQ[i])}</span><p><strong>${MOVES[id].name}${k > i + 1 ? '' : ` (nivel ${i + 2})`}</strong>${tx}</p></div>`).join('') + `<div class="fila"><span class="cmd">${icons('LLL')}</span><p><strong>${a.art}</strong>${a.artText}</p></div>`; };

// ───────────── Rueda de brazos: se abre jugando, con el tiempo ralentizado ─────────────
let dialT = -1, dialOn = false, dialPick = 0, dialKey = '';
const SLOT = (i: number) => { const a = i / 5 * Math.PI * 2 - Math.PI / 2; return [Math.cos(a), Math.sin(a)]; };
const swapTo = (id: ArmId | 'next' | 'prev') => { game.swap = { id, t: 0.6 }; };
input.onWheel = n => { if (screen === 'play' && !dialOn) swapTo(n > 0 ? 'next' : 'prev'); };
input.onDigit = n => { if (!dialOn) return false; dialPick = n; input.dial = { x: SLOT(n)[0] * 80, y: SLOT(n)[1] * 80 }; return true; };
function closeDial(take: boolean) { if (dialOn && take) { const id = ARMS[dialPick].id; if (id !== armOf(game).id) swapTo(id); } dialOn = false; dialT = -1; input.dial = null; $('#dial').classList.remove('on'); }
/** Tocar G cambia al siguiente; mantenerla abre la rueda. Devuelve la velocidad del tiempo. */
function dial(real: number) {
  if (screen !== 'play') { if (dialT >= 0) closeDial(false); return 1; }
  if (input.held.has('arm') && !game.p.dead && !game.show) {
    if (dialT < 0) dialT = 0; dialT += real;
    if (!dialOn && dialT > 0.18) { dialOn = true; dialPick = ARMS.indexOf(armOf(game)); input.dial = { x: 0, y: 0 }; dialKey = ''; $('#dial').classList.add('on'); snd.play('ui', 1.3); }
    const q = input.dial; if (dialOn && q && Math.hypot(q.x, q.y) > 28) { let b = -9; ARMS.forEach((_, i) => { const [x, y] = SLOT(i), c = x * q.x + y * q.y; if (c > b) { b = c; dialPick = i; } }); }
    if (dialOn) drawDial();
  } else if (dialT >= 0) { if (dialOn) closeDial(!!input.dial); else { dialT = -1; swapTo('next'); } }
  return dialOn ? 0.12 : 1;
}
function drawDial() {
  const key = dialPick + armOf(game).id + ARMS.map(a => +hasArm(game, a.id) + armXp(game, a.id)).join(); if (key === dialKey) return; if (dialKey) snd.play('ui', 1.5); dialKey = key; const a = ARMS[dialPick], has = hasArm(game, a.id), k = armLevel(game, a.id), x = armXp(game, a.id), can = !has && mats(game, a.mat!) >= a.need;
  $('#dial').innerHTML = ARMS.map((q, i) => { const [X, Y] = SLOT(i), h = hasArm(game, q.id), f = !h && mats(game, q.mat!) >= q.need; return `<div class="slot${i === dialPick ? ' pick' : ''}${h ? '' : f ? ' forja' : ' no'}" style="--c:${hex(q)};transform:translate(-50%,-50%) translate(${(X * 238).toFixed(0)}px,${(Y * 208).toFixed(0)}px)"><i></i><b>${q.name.replace(/^Brazo (del|de) /, '')}</b><small>${h ? `Nivel ${armLevel(game, q.id)}` : f ? 'Forjar' : 'Sin forjar'}</small></div>`; }).join('')
    + `<div class="info" style="--c:${hex(a)}"><h2>${a.name}</h2><p>${has ? a.text : can ? 'Suelta G para forjarlo aquí mismo' : `Falta ${MATS[a.mat!].name}, de ${MATS[a.mat!].from}`}</p>${a.techs.map(([id], i) => `<div class="${has && k > i + 1 ? '' : 'cerrada'}">${icons(TECH_SEQ[i])}<span>${MOVES[id].name}</span><em>nivel ${i + 2}</em></div>`).join('')}${has && !game.training && k < 3 ? `<div class="xp"><s style="transform:scaleX(${(x - ARM_XP[k - 1]) / (ARM_XP[k] - ARM_XP[k - 1])})"></s></div><small>${ARM_XP[k] - x} golpes para el nivel ${k + 1}</small>` : ''}</div>`;
}
let armKey = '';
/** Tira de brazos junto a los poderes: cuál llevas, su nivel y cuánto falta para el siguiente. */
function armStrip() {
  const now = armOf(game), k = armLevel(game), x = armXp(game, now.id), g = k > 2 ? 1 : (x - ARM_XP[k - 1]) / (ARM_XP[k] - ARM_XP[k - 1]), key = now.id + ARMS.map(a => hasArm(game, a.id) ? armLevel(game, a.id) : mats(game, a.mat!) >= a.need ? 'f' : 0).join('') + g.toFixed(2); if (key === armKey) return; armKey = key;
  $('#arms').innerHTML = `<b>G</b>${ARMS.map(a => { const h = hasArm(game, a.id); return `<i class="${a === now ? 'on' : ''}${h ? '' : mats(game, a.mat!) >= a.need ? ' forja' : ' no'}" style="--c:${hex(a)}"><u>${h ? armLevel(game, a.id) : ''}</u></i>`; }).join('')}<span>${now.name.replace(/^Brazo (del|de) /, '')}<s style="--c:${hex(now)}"><u style="transform:scaleX(${g})"></u></s></span>`; document.documentElement.style.setProperty('--arm', hex(now));
}
let atlas: Atlas | null = null; const chart = () => atlas ??= new Atlas(game);
function map() {
  back = screen === 'play' ? back : 'pause'; mapFrom = screen === 'play'; screen = 'map'; const s = game.save;
  show(`<div class="win hoja mapa"><header><h2>Mapa</h2><p class="lore">${game.training ? 'Estás en la sala de combate' : goal(game).text}</p></header><canvas id="map"></canvas><p class="leyenda"><i class="tu"></i>Tú<i class="far"></i>Farol<i class="rec"></i>Recuerdo (${s.frags.length} de ${MEMORIES.length})<i class="jef"></i>Jefe</p><nav><button data-a="mapback">Volver</button></nav></div>`, 'mid'); chart().full($<HTMLCanvasElement>('#map'));
}
let mapFrom = false;
function mem() { screen = 'mem'; back = 'pause'; show(sheet('Recuerdos', MEMORIES.map(([n, t], i) => game.save.frags.includes(i) ? `<div class="carta"><strong>${n}</strong><p>${t}</p></div>` : '<div class="carta no"><strong>Sin encontrar</strong><p>Un fragmento dorado lo guarda.</p></div>').join('')), 'mid'); }
function shield() {
  screen = 'mem'; back = 'pause';
  show(sheet(`Escudo · nivel ${shieldLevel(game)}`, '<p class="intro">Cada jefe vencido deja un vidrio en tu escudo: aguanta más, se repone antes y gana una habilidad.</p>' + GIFTS.map(q => hasGift(game, q.id) ? `<div class="carta ${q.id}"><strong><i class="gem si ${q.id}"></i>${q.name}</strong><p>${q.text}</p></div>` : `<div class="carta no"><strong><i class="gem"></i>${q.name}</strong><p>Vence a ${q.who} para conseguirlo.</p></div>`).join('')), 'mid');
}
function ending() { screen = 'end'; $('#hud').classList.add('off'); show(`<div>${ENDING.map((t, i) => `<p style="animation-delay:${i * 2.6}s">${t}</p>`).join('')}<p style="animation-delay:${ENDING.length * 2.6}s"><button class="pri" data-a="title">Fin del Acto 1</button></p></div>`, 'end'); }
function play() { screen = 'play'; document.body.classList.remove('menu'); stage.menu = ''; menu.classList.remove('on'); menu.innerHTML = ''; input.enabled = true; input.clear(); document.body.classList.add('play'); $('#hud').classList.remove('off'); (document.activeElement as HTMLElement)?.blur(); lessonShown = -1; grab(); }
function setMode(m: boolean) { master = m; game.save.master = m; const s = readSave(); if (s) { s.master = m; localStorage.setItem(KEY, JSON.stringify(s)); } }
function act(a: string) {
  if (a === 'cont') { training = false; stage.clearViews(); game.start({ cont: readSave(), master }); zoneId = -1; play(); }
  else if (a === 'new' || a === 'train') { training = a === 'train'; select(); }
  else if (a === 'easy' || a === 'hard') { setMode(a === 'hard'); select(); }
  else if (a === 'go') { const go = () => { stage.clearViews(); game.start({ training, master }); zoneId = -1; play(); }; if (training) go(); else tale('Empezar', go); }
  else if (a === 'intro') tale('Volver', title);
  else if (a === 'title') { stage.clearViews(); game.start({ cont: readSave(), master }); game.ev = []; title(); }
  else if (a === 'map') map(); else if (a === 'mapback') { if (mapFrom) play(); else pause(); }
  else if (a === 'moves') moves(); else if (a === 'mem') mem(); else if (a === 'shield') shield(); else if (a === 'resume') play(); else if (a === 'back') { if (back === 'pause') pause(); else title(); }
  else if (a === 'mode') { setMode(!game.master); pause(); } else if (a === 'mute') { snd.mute(); pause(); }
}
input.onMenu = a => {
  if (a === 'pause') { if (screen === 'play') pause(); else if (screen === 'pause') play(); else if (screen === 'map') act('mapback'); else if (screen === 'moves' || screen === 'mem') act('back'); }
  else if (a === 'map') { if (screen === 'play' || screen === 'pause') map(); else if (screen === 'map') act('mapback'); }
  else if (a === 'moves' && (screen === 'play' || screen === 'pause')) moves();
  else if (a === 'skip' && screen === 'play') game.skipLessons();
  else if (a === 'mode' && screen === 'play') { setMode(!game.master); toast(`Modo ${game.master ? 'Maestro' : 'Fluido'}`); }
};

// ───────────── Avisos ─────────────
const timers: Record<string, number> = {};
function on(id: string, s: number) { const e = $(id); e.classList.add('on'); clearTimeout(timers[id]); timers[id] = window.setTimeout(() => e.classList.remove('on'), s * 1000); }
let steps = 0, smashAt = 0, healTip = false;
const toast = (t: string) => { $('#toast').textContent = t; on('#toast', 3); }, tip = (t: string, s = 6.5) => { $('#tip').innerHTML = t; on('#tip', s); };
const call = (t: string, gold = false) => { const d = document.createElement('div'); d.textContent = t; if (gold) d.className = 'gold'; const c = $('#call'); c.append(d); while (c.children.length > 4) c.firstChild!.remove(); setTimeout(() => d.remove(), 1100); };
const big = (t: string) => { $('#big')?.remove(); const d = document.createElement('div'); d.id = 'big'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 1700); };
const flash = (k: number) => { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = String(k); requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = '0'; }); };
const RANKS: [number, string][] = [[28, 'VITRAL'], [20, 'Incendio'], [13, 'Hoguera'], [7, 'Llama'], [3, 'Brasa']];

// ───────────── Eventos del juego → efectos ─────────────
/** Estelas por golpe: [radio, inclinación, color, duración, invertida, altura extra]. */
const ARCS: Record<string, [number, number, 0 | 1 | 2, number, boolean, number][]> = {
  l1: [[1.7, 0.35, 0, 0.2, false, 0.1]], l2: [[1.75, -0.3, 0, 0.2, true, 0.1]], l3: [[1.8, 0.9, 0, 0.2, false, 0.1]], l4: [[2.4, 0.1, 1, 0.32, false, 0], [2.4, 0.1, 1, 0.36, true, 0.2]], h1: [[2.1, 1.35, 0, 0.3, false, 0.2]], h2: [[2.1, -1.2, 0, 0.28, true, 0.2]], h4: [[2.8, 1.45, 1, 0.38, false, 0.5], [2.5, 1.3, 2, 0.42, false, 0.5]],
  sweep: [[2.4, 0, 0, 0.3, false, -0.6], [2.4, 0.1, 1, 0.34, true, -0.5]], h3: [[2.6, 0.5, 1, 0.34, false, 0.1], [2.4, -0.5, 2, 0.36, true, 0.1], [2.2, 0, 1, 0.4, false, 0]], rush: [[2, 0.2, 0, 0.24, false, 0]], launch: [[2.3, 1.5, 1, 0.36, false, 0.9], [2, 1.1, 2, 0.42, false, 1.3]], launchX: [[2.9, 1.5, 1, 0.4, false, 1], [2.5, -1.3, 2, 0.45, true, 1.5]],
  a1: [[1.9, 0.5, 0, 0.18, false, 0]], a2: [[1.9, -0.5, 0, 0.18, true, 0]], a3: [[2.2, 1.4, 1, 0.3, false, 0], [2.2, 1.6, 1, 0.34, true, 0]], ah: [[2.2, 1.1, 2, 0.26, false, 0.1]], claw: [[2.1, 0.7, 2, 0.3, false, 0]], trail: [[2, 1.4, 1, 0.3, false, 0]],
  mill: [[2.6, 0.1, 1, 0.34, false, 0.3], [2.6, 0.1, 0, 0.38, true, -0.3]], streak: [[2.1, 0.2, 2, 0.28, false, 0], [1.8, -0.4, 1, 0.24, true, 0]], anvil: [[2.8, 1.5, 2, 0.34, false, 0.5]], cross: [[2.4, 0.8, 1, 0.3, false, 0.1], [2.4, -0.8, 1, 0.3, true, 0.1]], e1: [[2.1, 0.6, 2, 0.22, false, 0]], e2: [[2.1, -0.6, 2, 0.22, true, 0], [2.2, 0.2, 2, 0.26, false, 0]],
  d1: [[2.1, 0.5, 2, 0.26, false, 0.25], [2, 0.5, 2, 0.3, false, 0], [1.9, 0.5, 2, 0.34, false, -0.25]], d2: [[2.2, -0.5, 2, 0.26, true, 0.25], [2.1, -0.5, 2, 0.3, true, 0], [2, -0.5, 2, 0.34, true, -0.25]], d3: [[2.5, 1.35, 2, 0.3, false, 0.6], [2.4, 1.6, 2, 0.34, false, 0.6], [2.3, 1.1, 2, 0.38, false, 0.6]], vortex: [[2.2, 0.1, 2, 0.3, false, 0]],
};
const own = (n: number): (typeof ARCS)[string] => [[[1.9, 0.5, 0, 0.18, false, 0.1]], [[1.9, -0.5, 0, 0.18, true, 0.1]], [[2.6, 0.05, 0, 0.32, false, 0.2], [2.6, 0.05, 1, 0.36, true, -0.2]], [[2.3, 1.35, 0, 0.3, false, 0.2]]][n] as (typeof ARCS)[string];
Object.assign(ARCS, { relevo: [[2.9, 0, 0, 0.3, false, 0.1], [2.9, 0, 1, 0.36, true, -0.2]], hfan: ARCS.h3, hcrown: ARCS.h4, z1: [[1.7, 0.7, 1, 0.16, false, 0.2], [1.6, 0.7, 1, 0.18, false, 0], [1.5, 0.7, 1, 0.2, false, -0.2]], z2: [[1.8, 0.8, 1, 0.2, false, 0.1], [1.8, -0.8, 1, 0.2, true, 0.1]], z3: [[1.7, 1.3, 0, 0.18, false, 0.2], [1.7, -1.3, 1, 0.22, true, -0.1]], z4: [[2.3, 0.3, 1, 0.26, false, 0.4], [2.3, -0.3, 1, 0.34, true, 0], [2.3, 0.1, 0, 0.42, false, -0.4]], zblink: [[2, 0.9, 1, 0.24, false, 0.1], [2, -0.9, 0, 0.26, true, 0.1]], zecho: [[2.1, 0.2, 0, 0.24, false, 0.1]],
  f1: [[2.5, 0.12, 0, 0.18, false, 0.1]], f2: [[2.5, -0.12, 0, 0.18, true, 0.1]], f4: [[3, 0, 0, 0.3, false, -0.1], [2.8, 0, 1, 0.36, false, -0.1]], fdraw: [[3, 1.5, 0, 0.24, false, 0.4]], c1: [[1.4, 0, 1, 0.16, false, 0.2]], c2: own(3), c4: [[2.6, 1.5, 1, 0.34, false, 0.5], [2.3, 1.5, 0, 0.3, false, 0.5]], cram: [[1.7, 0.1, 1, 0.3, false, 0.1]], cmeteor: [[3, 1.5, 1, 0.5, false, 0.8]],
  s1: [[1.7, 0.4, 2, 0.2, false, 0.1]], s3: [[2.4, 0.25, 2, 0.32, false, 0.2], [2.4, -0.25, 1, 0.38, true, -0.2]], s4: [[2.5, 1.5, 2, 0.36, false, 0.8], [2.2, 1.1, 1, 0.4, false, 1.1]], sburst: own(2) });
/** Efectos de las técnicas por tiempos; el color de cada brazo ya tiñe TEAL. */
function techFx(e: Record<string, any>) {
  const fx = stage.fx, s = Math.sin(e.yaw), c = Math.cos(e.yaw);
  switch (e.id) {
    case 'crown': fx.ring(e.x, e.y + 0.2, e.z, e.r, TEAL, 0.4, true); for (let i = 0; i < 46; i++) { const a = i / 46 * 6.28; fx.flame(e.x + Math.cos(a) * e.r, e.y + 0.2, e.z + Math.sin(a) * e.r, 1, Math.cos(a) * 8, 16, Math.sin(a) * 8); } stage.addShake(0.4); snd.play('fire3', 1.1); break;
    case 'note': fx.ring(e.x, e.y, e.z, e.r * 1.6, TEAL, 0.32); fx.arc(e.x, e.y, e.z, e.yaw, e.r * 1.5, 0, PALE, 0.22); if (e.r < 0.8) snd.whistle(300, 180, 0.35, 0.16); break;
    case 'echo': for (const q of [0.15, -0.35]) fx.arc(e.x, e.y + q, e.z, e.yaw, 2.3 + e.n * 0.3, e.n > 1 ? -0.5 : 0.5, TEAL, 0.24, e.n > 1); snd.play('swing2', 1.2 + e.n * 0.25); snd.whistle(1500 + e.n * 400, 900, 0.15, 0.06); break;
    case 'phantom': { const a = e.n * 2.4, r = 2.2; for (let i = 0; i < 16; i++) fx.p(e.x + Math.cos(a) * r, e.y - 1 + i * 0.11, e.z + Math.sin(a) * r, { vx: -Math.cos(a) * 14, vz: -Math.sin(a) * 14, col: TEAL, end: TEAL, size: 0.4, life: 0.26 }); fx.arc(e.x, e.y, e.z, -a, 2, (e.n % 3 - 1) * 0.8, PALE, 0.2, e.n % 2 === 0); snd.play(e.n % 2 ? 'swing1' : 'swing2', 1.3); break; }
    case 'requiem': fx.ring(e.x, e.y - 0.9, e.z, 5, TEAL, 0.45, true); fx.burst(e.x, e.y, e.z, 80, 11, { col: TEAL, end: PALE, size: 0.2, life: 0.55 }); snd.whistle(2400, 500, 0.7, 0.16); snd.play('boom', 1); stage.addShake(1); break;
    case 'cut': { const a = e.n * 2.1, r = 1 + e.n % 3; fx.arc(e.x + Math.cos(a) * r, e.y - 0.3 + e.n % 4 * 0.35, e.z + Math.sin(a) * r, a * 1.7, 2.4, Math.sin(a * 3), e.n % 3 ? PALE : TEAL, 0.3, e.n % 2 === 0); if (e.n % 2) snd.play('swing2', 1.5 + e.n * 0.04); break; }
    case 'hundred': for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; fx.arc(e.x, e.y - 0.6 + i % 3 * 0.6, e.z, a, e.r * 0.8, (i % 3 - 1) * 0.6, i % 2 ? PALE : TEAL, 0.4, i % 2 === 0); } fx.ring(e.x, e.y - 0.9, e.z, e.r * 1.3, PALE, 0.4, true); snd.play('parry', 0.6); snd.play('hit3', 0.6); stage.addShake(1.1); break;
    case 'clap': fx.ring(e.x, e.y, e.z, 2.4, PALE, 0.25); for (let i = 0; i < 60; i++) { const a = e.yaw + (Math.random() - 0.5) * 0.9, v = 10 + Math.random() * 12; fx.p(e.x, e.y + Math.random() - 0.5, e.z, { vx: Math.sin(a) * v, vy: Math.random() * 2, vz: Math.cos(a) * v, col: DUST, end: DUST, size: 0.9, life: 0.4, drag: 4 }); } snd.play('slam', 1.3); snd.play('boom', 1.5); stage.addShake(0.7); break;
    case 'rock': fx.shard(e.x, e.y + 0.2, e.z, 9, 9); fx.burst(e.x, e.y + 0.5, e.z, 16, 6, { col: DUST, end: DUST, size: 1.3, life: 0.7 }); break;
    case 'lance': for (let i = 0; i < 44; i++) { const k = i / 44 * e.L; fx.p(e.x + s * k, e.y, e.z + c * k, { vy: Math.random() * 1.5, col: i % 3 ? GOLD : PALE, end: LAVA, size: 0.75 - k * 0.04, life: 0.24 + k * 0.02 }); } fx.light(e.x + s * 3, e.y, e.z + c * 3, 1.2, GOLD); snd.play('fire2', 1.4); snd.play('chime', 1.5); stage.addShake(0.4); break;
    case 'ember': for (let i = 0; i < 18; i++) fx.p(e.x, e.y + i * 0.32, e.z, { vy: -5, col: GOLD, end: LAVA, size: 0.75, life: 0.12 + i * 0.012 }); embers(e.x, e.y, e.z, 26, 0.8, 9); fx.ring(e.x, e.y + 0.15, e.z, 1.7, GOLD, 0.3, true); snd.play('boom', 1.6); stage.addShake(0.3); break;
    case 'sun': { const k = e.k; if (!k) { snd.play('fire3', 0.7); snd.play('chime', 0.6); } fx.p(e.x, e.y, e.z, { col: GOLD, end: GOLD, size: 1.4 + k * 1.6, life: 0.14 }); for (let j = 0; j < 7; j++) { const a = Math.random() * 6.28, r = 3 + Math.random() * 2; fx.p(e.x + Math.cos(a) * r, e.y - 2 + Math.random() * 2, e.z + Math.sin(a) * r, { vx: -Math.cos(a) * r * 2.4, vy: 1.6, vz: -Math.sin(a) * r * 2.4, col: GOLD, end: LAVA, size: 0.3, life: 0.4, drag: 0 }); } fx.light(e.x, e.y, e.z, 0.7, GOLD); break; }
    case 'noon': embers(e.x, e.y - 1.2, e.z, 200, 3.6, 13); fx.ring(e.x, e.y - 1.2, e.z, e.r * 1.3, GOLD, 0.5, true); fx.ring(e.x, e.y, e.z, e.r * 0.8, PALE, 0.35); fx.light(e.x, e.y + 1, e.z, 3, GOLD); stage.addShake(1.4); snd.play('boom', 0.7); snd.play('gong', 1.4); break;
  }
}
const embers = (x: number, y: number, z: number, n: number, r: number, up: number) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = Math.sqrt(Math.random()) * r; stage.fx.p(x + Math.cos(a) * q, y + Math.random() * 0.5, z + Math.sin(a) * q, { vx: Math.cos(a) * 2, vz: Math.sin(a) * 2, vy: up * (0.3 + Math.random()), life: 0.35 + Math.random() * 0.4, size: 0.35 + Math.random() * 0.5, col: Math.random() < 0.4 ? GOLD : LAVA, end: LAVA, drag: 2 }); } };
let cutAt = 0, artAt = 0, downTip = false; const C2 = new T.Color();
function events() {
  const fx = stage.fx;
  for (const e of game.ev.splice(0)) switch (e.t) {
    case 'swing': {
      snd.play(e.heavy ? 'heavy' : Math.random() < 0.5 ? 'swing1' : 'swing2'); if (e.fire) snd.play('fire1'); if (e.id.startsWith('launch')) voz.say('launch'); else if (['l4', 'h3', 'h4', 'burst', 'dive', 'claw', 'anvil', 'cross'].includes(e.id)) voz.say('heavy');
      for (const [r, roll, c, d, rev, dy] of ARCS[e.id] ?? []) setTimeout(() => fx.arc(game.p.x, game.p.y + 1.1 + dy, game.p.z, e.yaw, r, roll, [PALE, TEAL, GOLD][c], d, rev), 70);
      if (e.id.startsWith('launch')) { for (let i = 0; i < 46; i++) fx.flame(e.x + Math.sin(e.yaw) * 0.6 + Math.random() - 0.5, e.y - 1 + Math.random() * 3.2, e.z + Math.cos(e.yaw) * 0.6 + Math.random() - 0.5, 0.85, 0, 14); snd.play('fire2'); }
      if (e.id === 'burst' || e.id === 'h4') setTimeout(() => { const p = game.p, X = p.x + (e.id === 'h4' ? p.fx * 1.2 : 0), Z = p.z + (e.id === 'h4' ? p.fz * 1.2 : 0); for (let i = 0; i < 110; i++) { const a = Math.random() * 6.28; fx.flame(X + Math.cos(a) * 0.8, p.y + 0.3 + Math.random() * 0.6, Z + Math.sin(a) * 0.8, 1.1, Math.cos(a) * 45, 5, Math.sin(a) * 45); } fx.ring(X, p.y + 0.15, Z, 4.6, TEAL, 0.45, true); fx.shard(X, p.y + 0.2, Z, 10, 7); fx.light(X, p.y + 1, Z, 3); stage.addShake(0.7); snd.play('boom'); }, 290);
      call(e.name, e.id === 'launchX'); break;
    }
    case 'hit': {
      if (e.id === 'superStorm') break; // la ráfaga tiene sus propios efectos
      if (e.light) { fx.burst(e.x, e.y, e.z, 4, 4, { col: TEAL, end: GOLD, size: 0.16, life: 0.3 }); if (Math.random() < 0.4) snd.play('hit1', 1.3); break; }
      const c = e.guarded ? COLD : e.fire || armOf(game).id !== 'horno' ? TEAL : GOLD; fx.burst(e.x, e.y, e.z, e.heavy ? 34 : 16, e.heavy ? 11 : 7, { col: c, end: LAVA, size: 0.17, life: 0.36, grav: 9 }); fx.p(e.x, e.y, e.z, { col: c, end: c, size: e.heavy ? 1.7 : 1, life: 0.09 }); fx.ring(e.x, e.y, e.z, e.heavy ? 1.5 : 0.9, c, 0.22); fx.light(e.x, e.y, e.z, e.heavy ? 0.7 : 0.35, c);
      stage.addShake(e.heavy ? 0.55 : 0.25); snd.play(e.guarded ? 'block' : e.heavy ? 'hit3' : Math.random() < 0.5 ? 'hit1' : 'hit2'); break;
    }
    case 'launch': flash(0.1); break;
    case 'knock': { const k = e.soft ? 0.5 : 1; for (let i = 0; i < 30 * k; i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * 4; fx.p(e.x + Math.cos(a) * 0.5, e.y + 0.1, e.z + Math.sin(a) * 0.5, { vx: Math.cos(a) * s, vy: 0.6 + Math.random() * 1.6, vz: Math.sin(a) * s, col: DUST, end: DUST, size: 0.9 + Math.random() * 0.7, life: 0.7, drag: 3 }); } fx.ring(e.x, e.y + 0.1, e.z, 2.2 * k, DUST, 0.35, true); if (!e.soft) fx.shard(e.x, e.y + 0.2, e.z, 5, 4); stage.addShake(0.8 * k); snd.play('slam', e.soft ? 1.4 : 0.95); if (!e.soft) snd.play('hurt', 0.8); if (!downTip) { downTip = true; tip('Estás en el suelo: golpea con los <b>clics</b>, sopla fuego con <b>E</b>, rueda con <b>Shift</b> o levántate de un salto con <b>Espacio</b>', 8); } break; }
    case 'recover': call('Recuperación', true); fx.ring(e.x, e.y, e.z, 1.5, TEAL, 0.3); snd.play('swing2', 1.4); break;
    case 'slide': call('Deslizarse'); snd.play('dash', 0.8); fx.burst(e.x, e.y + 0.1, e.z, 18, 4, { col: DUST, end: DUST, size: 0.9, life: 0.5 }); break;
    case 'gburst': for (let i = 0; i < 120; i++) { const a = Math.random() * 6.28; fx.flame(e.x + Math.cos(a) * 0.7, e.y + 0.15 + Math.random() * 0.4, e.z + Math.sin(a) * 0.7, 1, Math.cos(a) * 42, 3, Math.sin(a) * 42); } fx.ring(e.x, e.y + 0.12, e.z, e.r, TEAL, 0.4, true); fx.light(e.x, e.y + 0.6, e.z, 2.4); stage.addShake(0.6); snd.play('boom', 1.2); snd.play('fire3'); break;
    case 'arm': { const a = ARMS.find(q => q.id === e.id)!; call(a.name, true); C2.set(a.col); fx.ring(e.x, e.y, e.z, 1.8, C2.clone(), 0.35); fx.burst(e.x, e.y, e.z, 50, 6, { col: C2.clone(), end: PALE, size: 0.16, life: 0.5 }); fx.shard(e.x, e.y, e.z, 8, 5); fx.light(e.x, e.y, e.z, 1.2, C2.clone()); snd.play('glass1', 0.9); snd.play('chime', 1.1); break; }
    case 'armNone': call('Solo tienes un brazo'); tip('Vence a un Coloso para forjar el segundo. Mantén <b>G</b> para ver de dónde sale cada uno', 5); snd.play('ui', 0.6); break;
    case 'armLack': { const a = ARMS.find(q => q.id === e.id)!; call('Sin forjar'); tip(`${a.name}: falta ${MATS[a.mat!].name}, de ${MATS[a.mat!].from}`, 4); snd.play('ui', 0.6); break; }
    case 'tech': techFx(e); break;
    case 'armUp': { const a = ARMS.find(q => q.id === e.id)!; C2.set(a.col); big(`Brazo nivel ${e.n}`); toast(a.name); { const [id, tx] = a.techs[e.n - 2]; tip(`Técnica nueva ${icons(TECH_SEQ[e.n - 2])} <strong>${MOVES[id].name}</strong>. ${tx}`, 9); } fx.ring(e.x, e.y, e.z, 4, C2.clone(), 0.6); fx.burst(e.x, e.y, e.z, 110, 9, { col: C2.clone(), end: PALE, size: 0.22, life: 0.9 }); fx.shard(e.x, e.y, e.z, 26, 9); snd.play('gong', 1.3); snd.play('glass1', 0.6); break; }
    case 'loot': { const m = MATS[e.m as MatId], a = ARMS.find(q => q.mat === e.m)!, n = mats(game, e.m); C2.set(a.col); const c = C2.clone(); for (let i = 0; i < 26; i++) setTimeout(() => { const p = game.p, k = i / 26; fx.p(e.x + (p.x - e.x) * k + Math.sin(i * 1.3) * 0.3, e.y + (p.y + 1.1 - e.y) * k + Math.sin(k * 3.14) * 1.4, e.z + (p.z - e.z) * k + Math.cos(i * 1.3) * 0.3, { col: c, end: PALE, size: 0.42, life: 0.4 }); if (i === 25) { snd.play('gem', 0.8); fx.ring(p.x, p.y + 1.1, p.z, 1.4, c, 0.3); } }, 500 + i * 26); const d = document.createElement('div'); d.innerHTML = `<i style="background:#${a.col.toString(16).padStart(6, '0')}"></i>${m.name}${e.n > 1 ? ` ×${e.n}` : ''}<small>${hasArm(game, a.id) ? '' : n >= a.need ? `Mantén G para forjar el ${a.name}` : `${n} de ${a.need} para el ${a.name}`}</small>`; $('#log').prepend(d); setTimeout(() => d.remove(), 7000); break; }
    case 'art': { const a = ARMS.find(q => q.id === e.id)!; if (performance.now() - artAt > 3500) { artAt = performance.now(); call(a.art, true); } fx.light(e.x, e.y, e.z, 0.9); fx.shard(e.x, e.y, e.z, 5, 6); snd.play(e.id === 'horno' ? 'glass2' : e.id === 'coloso' ? 'rock' : 'swing2', 0.9); if (e.id === 'eco') snd.whistle(1800, 700, 0.45, 0.1); break; }
    case 'artFilo': { const s = Math.sin(e.yaw), c = Math.cos(e.yaw); for (let i = -12; i <= 12; i++) fx.p(e.x + s * i / 24 * e.L, e.y, e.z + c * i / 24 * e.L, { col: PALE, end: TEAL, size: 0.6 - Math.abs(i) * 0.02, life: 0.3 }); fx.arc(e.x, e.y, e.z, e.yaw, e.L * 0.42, 0.08, PALE, 0.28); fx.arc(e.x, e.y, e.z, e.yaw + Math.PI, e.L * 0.42, 0.08, TEAL, 0.34); snd.play('parry', 1.5); snd.play('swing1', 1.3); stage.addShake(0.4); break; }
    case 'artAlba': embers(e.x, e.y - 0.8, e.z, 90, e.r * 0.5, 13); fx.ring(e.x, e.y - 0.9, e.z, e.r * 1.3, GOLD, 0.4, true); fx.ring(e.x, e.y, e.z, e.r, PALE, 0.3); fx.light(e.x, e.y, e.z, 2, GOLD); stage.addShake(0.7); snd.play('boom', 1.25); snd.play('chime', 1.3); break;
    case 'hook': voz.say('hook'); snd.play('hook'); call('Hilo de Vidrio'); fx.ring(e.x, e.y, e.z, 1.4, TEAL, 0.3); break;
    case 'nohook': call('Nada a tu alcance'); break;
    case 'perfect': call('¡Perfecto!', true); snd.play('chime'); fx.ring(e.x, e.y, e.z, 2.6, GOLD, 0.4); break;
    case 'arrive': fx.ring(e.x, e.y, e.z, 1.6, TEAL, 0.25); break;
    case 'ignite': snd.play('fire3'); fx.burst(e.x, e.y, e.z, 24, 5, { col: TEAL, size: 0.3 }); break;
    case 'fireEnd': fx.burst(e.x, e.y, e.z, 40, 8, { col: TEAL, end: GOLD, size: 0.3 }); break;
    case 'glass': snd.play('chime'); break;
    case 'erupt': for (let i = 0; i < 170; i++) fx.flame(e.x + (Math.random() - 0.5) * (2 + e.k * 0.6), e.y + Math.random() * 1.5, e.z + (Math.random() - 0.5) * (2 + e.k * 0.6), 1.3, (Math.random() - 0.5) * 10, 20 + Math.random() * 46, (Math.random() - 0.5) * 10); fx.ring(e.x, e.y + 0.2, e.z, 4, TEAL, 0.5, true); fx.light(e.x, e.y + 1, e.z, 4); fx.shard(e.x, e.y + 0.3, e.z, 14, 9); stage.addShake(0.9); snd.play('boom'); snd.play('slam'); call('Vena Subterránea'); break;
    case 'quake': fx.ring(e.x, e.y + 0.15, e.z, 4.2 * e.k, GOLD, 0.45, true); for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 6 * e.k; fx.p(e.x, e.y + 0.2, e.z, { vx: Math.cos(a) * s, vy: 1 + Math.random() * 2, vz: Math.sin(a) * s, col: DUST, end: DUST, size: 1.2, life: 0.8, drag: 3 }); } fx.shard(e.x, e.y + 0.2, e.z, Math.round(10 * e.k), 7); stage.addShake(0.8 * e.k); snd.play('slam'); break;
    case 'skid': snd.play('dash', 0.55); if (e.k > 0.7) snd.play('rock', 1.7); for (let i = 0; i < 6 + 14 * e.k; i++) fx.p(e.x + game.p.fx * 0.5, e.y + 0.06, e.z + game.p.fz * 0.5, { vx: game.p.fx * (2 + Math.random() * 4) + Math.random() * 2 - 1, vy: 0.5 + Math.random() * 1.4, vz: game.p.fz * (2 + Math.random() * 4) + Math.random() * 2 - 1, col: DUST, end: DUST, size: 0.7 + Math.random() * 0.6, life: 0.6, drag: 3 }); break;
    case 'treeHit': case 'treeFall': { const big = e.t === 'treeFall'; for (let i = 0; i < (big ? 34 : 14); i++) { const a = Math.random() * 6.28, s = 2 + Math.random() * (big ? 6 : 3); fx.p(e.x, e.y + 0.3 + Math.random() * 1.2, e.z, { vx: Math.cos(a) * s, vy: 1 + Math.random() * 4, vz: Math.sin(a) * s, col: WOOD, end: WOOD, size: 0.1 + Math.random() * 0.16, life: 0.9, grav: 14 }); } fx.burst(e.x, e.y + 5 * e.s, e.z, big ? 16 : 8, 3, { col: DUST, size: 1, life: 1.1 }); snd.play('rock', big ? 0.6 : 1.3); break; }
    case 'treeLand': for (let i = -3; i < 5; i++) fx.burst(e.x + Math.sin(e.a) * i * 1.5, e.y + 0.2, e.z + Math.cos(e.a) * i * 1.5, 9, 4, { col: DUST, size: 1.2, life: 0.9 }); stage.addShake(0.3 * e.s * Math.max(0, 1 - Math.hypot(e.x - game.p.x, e.z - game.p.z) / 35)); snd.play('slam', 0.6); break;
    case 'foeStep': for (let i = 0; i < 3; i++) fx.p(e.x + (Math.random() - 0.5) * 0.3, e.y + 0.05, e.z + (Math.random() - 0.5) * 0.3, { vx: -e.vx * 0.2 + Math.random() - 0.5, vy: 0.5 + Math.random() * 0.6, vz: -e.vz * 0.2 + Math.random() - 0.5, col: DUST, end: DUST, size: 0.5, life: 0.45, drag: 3 }); break;
    case 'smash': { stage.rubble(e as any); const h = Math.max(0.4, e.y1 - e.y); for (let i = 0; i < 5; i++) fx.burst(e.x + (Math.random() - 0.5) * 2 * e.hx, e.y + Math.random() * h, e.z + (Math.random() - 0.5) * 2 * e.hz, 5, 3.4, { col: DUST, end: DUST, size: 1.9, life: 1.3 }); const near = Math.max(0, 1 - Math.hypot(e.x - game.p.x, e.z - game.p.z) / 28); stage.addShake(0.35 * near, 1.6); if (near > 0 && performance.now() - smashAt > 70) { smashAt = performance.now(); snd.play('rock', 0.5 + Math.random() * 0.25); snd.play('slam', 0.7); } break; }
    case 'heal': fx.ring(e.x, e.y + 0.1, e.z, 2.4, TEAL, 0.7, true); snd.play('chime', 0.8); snd.play('fire1', 0.6); break;
    case 'rage': if (voz.has('rage')) voz.say('rage', true); else snd.shout(); snd.play('roar', 1.25); snd.play('boom', 0.8); big('¡Furia!'); tip('Furia: durante unos segundos pegas más fuerte y no te derriban', 6); stage.addShake(1.1); for (const q of [0.4, 0.7, 1]) fx.ring(e.x, e.y - 1.3, e.z, e.r * q, q < 1 ? GOLD : LAVA, 0.35 + q * 0.3, true); fx.ring(e.x, e.y, e.z, 3.5, LAVA, 0.35); fx.burst(e.x, e.y, e.z, 110, 13, { col: LAVA, end: LAVA, size: 0.24, life: 0.7 }); fx.light(e.x, e.y, e.z, 2.6, LAVA); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; fx.p(e.x + Math.cos(a), e.y - 1.4, e.z + Math.sin(a), { vx: Math.cos(a) * 11, vy: 0.8, vz: Math.sin(a) * 11, col: DUST, end: DUST, size: 0.9, life: 0.7, drag: 3 }); } break;
    case 'healed': fx.ring(e.x, e.y + 0.1, e.z, 3.4, GOLD, 0.5, true); fx.burst(e.x, e.y + 1.1, e.z, 50, 5, { col: TEAL, end: GOLD, size: 0.16, life: 0.6 }); fx.light(e.x, e.y + 1.2, e.z, 1.6); snd.play('gem', 0.9); call('Aliento del Horno'); break;
    case 'healNo': tip(e.full ? 'Tu vida ya está completa' : `Te falta energía para curarte: junta golpes hasta la marca <b>T</b>`, 2.5); snd.play('ui', 0.6); break;
    case 'duelGo': document.body.classList.remove('duelo'); $('#card').classList.remove('on'); big(NAMES[e.kind]); snd.play('gong', 1.1); stage.addShake(0.5); break;
    case 'stormBurst': { const k = e.mega ? 1.4 : 1; stage.spikes(e.x, e.z, e.mega); $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 90); flash(0.22); for (let i = 0; i < 230 * k; i++) { const a = Math.random() * 6.28, r = Math.random() * 1.6; fx.flame(e.x + Math.cos(a) * r, e.y + Math.random() * 1.5, e.z + Math.sin(a) * r, 1.3, Math.cos(a) * 7, 16 + Math.random() * 60 * k, Math.sin(a) * 7); } embers(e.x, e.y + 0.6, e.z, 260, 3.2 * k, 19); fx.ring(e.x, e.y + 0.25, e.z, 9 * k, LAVA, 0.5, true); fx.ring(e.x, e.y + 1.8, e.z, 5 * k, GOLD, 0.4); fx.shard(e.x, e.y + 1, e.z, 70, 15); fx.light(e.x, e.y + 2, e.z, 5, GOLD); stage.addShake(2.4 * k, 3); snd.play('glass2', 0.6); snd.play('boom', 0.55); snd.play('fire3', 0.6); break; }
    case 'moon': snd.play('chime', 0.55); snd.play('swing1', 0.6); fx.ring(e.x, e.y, e.z, 1.3, TEAL, 0.3); break;
    case 'moonReady': snd.play('glass1', e.k > 1 ? 0.8 : 1.3); snd.play('parry', e.k > 1 ? 1.1 : 1.6); fx.ring(e.x, e.y - 1, e.z, 2.2 + e.k, e.k > 1 ? PALE : TEAL, 0.4, true); fx.light(e.x, e.y, e.z, 0.6 + e.k * 0.5); stage.addShake(0.25 * e.k); call(e.k > 1 ? 'Luna llena' : 'Suelta', true); break;
    case 'moonCut': voz.say('moon', true); call('Luna de Vidrio', true); snd.play('swing2', 0.55); snd.play('heavy', 0.7); snd.play('parry', 0.6); if (e.k > 1) snd.play('swing1', 0.45); stage.addShake(0.5); break;
    case 'moonHit': fx.arc(e.x, e.y, e.z, e.yaw + Math.PI / 2, 1.8, 0.05, PALE, 0.35); fx.burst(e.x, e.y, e.z, 14, 9, { col: PALE, end: TEAL, size: 0.14, life: 0.35 }); snd.play('hit2', 1.5); break;
    case 'moonHush': if (e.n) snd.play('bell', 1.5); break;
    case 'moonEnd': { const k = e.k > 1 ? 1.4 : 1; flash(0.16); $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 80); fx.ring(e.x, e.y, e.z, e.r * 1.7, PALE, 0.45, true); fx.ring(e.x, e.y - 1, e.z, e.r * 1.3, TEAL, 0.6, true); for (let i = 0; i < 90 * k; i++) { const a = Math.random() * 6.28, r = e.r * (0.7 + Math.random() * 0.35), s = 4 + Math.random() * 9; fx.p(e.x + Math.cos(a) * r, e.y - 0.9 + Math.random(), e.z + Math.sin(a) * r, { vx: Math.cos(a) * s, vy: 1 + Math.random() * 7, vz: Math.sin(a) * s, col: i % 3 ? TEAL : PALE, end: TEAL, size: 0.12 + Math.random() * 0.2, life: 0.7, grav: 9 }); } for (let i = 0; i < 12 * k; i++) { const a = i / (12 * k) * 6.28; fx.shard(e.x + Math.cos(a) * e.r * 0.92, e.y - 0.6, e.z + Math.sin(a) * e.r * 0.92, 4, 6); } fx.light(e.x, e.y + 1, e.z, 3); stage.addShake(1.5 * k, 2.4); snd.play('glass2', 0.7); snd.play('boom', 0.8); snd.play('gong', 1.5); break; }
    case 'dust': fx.burst(e.x, e.y + 0.1, e.z, 8, 3, { col: DUST, size: 0.9, life: 0.6 }); break;
    case 'jump': fx.burst(e.x, e.y + 0.05, e.z, 8, 2.2, { col: DUST, size: 0.7, life: 0.45 }); snd.play('step', 1.2); break;
    case 'land': { const k = Math.min(1.6, e.v / 12); for (let i = 0; i < 14 * k; i++) { const a = Math.random() * 6.28; fx.p(e.x, e.y + 0.05, e.z, { vx: Math.cos(a) * 3 * k, vy: 0.5, vz: Math.sin(a) * 3 * k, col: DUST, end: DUST, size: 0.8, life: 0.5, drag: 4 }); } if (e.v > 15) { stage.addShake(0.4 * k); snd.play('slam', 1.5); } else snd.play('step'); break; }
    case 'jump2': fx.ring(e.x, e.y + 0.1, e.z, 1.2, TEAL, 0.3, true); fx.burst(e.x, e.y, e.z, 16, 3.5, { col: TEAL, size: 0.2 }); snd.play('swing2', 1.3); break;
    case 'dodge': snd.play('dash', 1.4); break;
    case 'ember': fx.p(e.x, e.y, e.z, { vy: 6, life: 0.5, size: 0.6, col: GOLD, end: LAVA }); break;
    case 'puff': case 'splash': fx.burst(e.x, e.y, e.z, e.t === 'splash' ? 30 : 12, 7, { col: GOLD, end: LAVA, size: 0.35 }); if (e.t === 'splash') { snd.play('rock'); stage.addShake(0.25); } break;
    case 'spit': snd.play('fire1', 1.4); break; case 'foeSwing': snd.play('swing1', 0.8); break; case 'alert': if (e.kind === 'coloso') snd.play('growl'); break; case 'growl': snd.play('growl', 0.7); break;
    case 'roar': snd.play('roar', 0.7); stage.addShake(1); fx.ring(e.x, e.y, e.z, 9, LAVA, 0.7); break;
    case 'phase': toast(e.n === 2 ? 'La tierra se abre' : 'El Horno Menor arde'); break;
    case 'break': call('Guardia rota', true); snd.play('glass1'); fx.ring(e.x, e.y, e.z, 2.6, COLD, 0.4); fx.shard(e.x, e.y, e.z, 20); stage.addShake(0.7); break;
    case 'dazed': snd.play('chime'); break;
    case 'parry': snd.play('parry'); call('Parry', true); flash(0.22); fx.ring(e.x, e.y, e.z, 2, GOLD, 0.35); fx.burst(e.x, e.y, e.z, 30, 10, { col: GOLD, end: LAVA }); break;
    case 'block': snd.play('block'); fx.burst(e.x, e.y, e.z, 10, 6, { col: COLD }); break;
    case 'hurt': voz.say('hurt'); snd.play('hurt'); stage.addShake(0.6); fx.burst(e.x, e.y, e.z, 18, 6, { col: LAVA, size: 0.22 }); break;
    case 'death': big('Te apagaste'); snd.play('gong'); break;
    case 'kill': if (e.cut) { snd.play('die'); break; } fx.shard(e.x, e.y, e.z, 26, 7); fx.burst(e.x, e.y, e.z, 34, 6, { col: GOLD, end: LAVA, size: 0.28, life: 0.8 }); snd.play('glass2'); snd.play('die'); break;
    case 'reset': stage.drop(e.id); break;
    case 'charge': snd.play('fire1', 0.7); break; case 'nomana': call('Falta fuego'); snd.play('ui', 0.6); break;
    case 'armReady': snd.play('glass1', 0.6); snd.play('growl', 0.6); fx.ring(e.x, e.y - 1.4, e.z, 2.6, LAVA, 0.4, true); fx.shard(e.x, e.y - 0.4, e.z, 14, 6); stage.addShake(0.5); call('Suelta', true); break;
    case 'giant': voz.say('giant', true); call('Puño del Horno', true); snd.play('heavy', 0.6); snd.play('growl', 0.8); snd.play('boom', 1.3); fx.ring(e.x, e.y, e.z, 3, TEAL, 0.35); fx.ring(e.x, e.y - 1.4, e.z, 5, GOLD, 0.4, true); fx.shard(e.x, e.y, e.z, 40, 11); embers(e.x, e.y - 1.2, e.z, 60, 1, 8); fx.light(e.x, e.y, e.z, 2.4); stage.addShake(0.9); break;
    case 'collapse': for (let i = 0; i < 110; i++) { const a = Math.random() * 6.28, r = e.r * (0.3 + Math.random() * 0.8), s = 1.5 + Math.random() * 3; fx.p(e.x + Math.cos(a) * r, e.y + 0.8, e.z + Math.sin(a) * r, { vx: Math.cos(a) * s, vy: 1.5 + Math.random() * 4, vz: Math.sin(a) * s, col: DUST, end: DUST, size: 1.5 + Math.random() * 1.6, life: 0.9 + Math.random() * 0.8, drag: 2.4 }); } stage.addShake(1.9, 2.1); snd.play('rock', 0.55); snd.play('slam', 0.5); snd.play('boom', 0.5); break;
    case 'grab': snd.play('hit3', 0.7); snd.play('hook', 0.7); fx.ring(e.x, e.y, e.z, 1.8, TEAL, 0.3); fx.burst(e.x, e.y, e.z, 26, 6, { col: TEAL, size: 0.2 }); stage.addShake(1); snd.play('slam', 1.1); break;
    case 'squeeze': snd.play('glass1', e.n > 2 ? 0.45 : 0.6); snd.play('rock', 0.6); snd.play('heavy', 0.5); fx.ring(e.x, e.y, e.z, 2.8, LAVA, 0.3); fx.shard(e.x, e.y, e.z, 16, 9); fx.burst(e.x, e.y, e.z, 110, 11, { col: GOLD, end: LAVA, size: 0.22, life: 0.6, grav: 12 }); stage.addShake(1.1); break;
    case 'crush': $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 130); flash(0.1); embers(e.x, e.y, e.z, 120, 3.4, 11); embers(e.x, e.y, e.z, 45, 1.4, 24); fx.ring(e.x, e.y + 0.2, e.z, 12, DUST, 0.7, true); snd.play('boom', 0.42); snd.play('slam', 0.4); for (let i = 0; i < 80; i++) { const a = Math.random() * 6.28, s = 5 + Math.random() * 8; fx.p(e.x, e.y + 0.2, e.z, { vx: Math.cos(a) * s, vy: 1 + Math.random() * 3, vz: Math.sin(a) * s, col: DUST, end: DUST, size: 1.6, life: 1, drag: 3 }); } fx.ring(e.x, e.y + 0.15, e.z, 7, TEAL, 0.55, true); fx.ring(e.x, e.y + 0.15, e.z, 4.5, GOLD, 0.45, true); fx.shard(e.x, e.y + 0.3, e.z, 34, 11); fx.light(e.x, e.y + 1, e.z, 0.9, GOLD); stage.addShake(2.5, 2.5); snd.play('slam', 0.7); snd.play('boom', 0.7); snd.play('glass2', 0.8); break;
    case 'foeWarn': fx.ring(e.x, e.y, e.z, e.hard ? 1.6 : 1, e.hard ? RED : GOLD, 0.45); fx.p(e.x, e.y, e.z, { col: e.hard ? RED : GOLD, end: e.hard ? RED : GOLD, size: e.hard ? 2 : 1.1, life: 0.35 }); snd.play('parry', e.hard ? 0.6 : 1.3); break;
    case 'guardBreak': call('Escudo roto', true); fx.shard(e.x, e.y, e.z, 26, 8); fx.ring(e.x, e.y, e.z, 2.2, LAVA, 0.35); snd.play('glass1', 0.8); stage.addShake(0.9); break;
    case 'lockon': snd.play('ui', 1.4); break; case 'unlock': snd.play('ui', 0.8); break; case 'nolock': call('Sin objetivo cerca'); break;
    case 'wait': { const q = $('#powers').children[e.k] as HTMLElement | undefined; q?.classList.remove('no'); void q?.offsetWidth; q?.classList.add('no'); break; }
    case 'sprint': fx.burst(e.x, e.y + 0.1, e.z, 14, 3.5, { col: DUST, end: DUST, size: 0.8, life: 0.5 }); snd.play('dash', 1.2); break;
    case 'wall': voz.say('wall', true); call('¡Ramas!', true); for (const o of game.world.walls) { fx.shard(o.x, o.y + 0.4, o.z, 5, 6); fx.burst(o.x, o.y + 1, o.z, 12, 4, { col: TEAL, size: 0.2 }); } fx.light(e.x, e.y + 1.5, e.z, 1.5); stage.addShake(0.6); snd.play('glass1', 0.75); snd.play('rock'); snd.play('chime', 0.8); break;
    case 'frost': voz.say('frost'); for (let i = 0; i < 230; i++) { const a = e.yaw + (Math.random() - 0.5) * 1.2, s = 12 + Math.random() * 16; fx.p(e.x + Math.sin(a) * 0.7, e.y + (Math.random() - 0.5) * 0.5, e.z + Math.cos(a) * 0.7, { vx: Math.sin(a) * s, vy: (Math.random() - 0.4) * 4, vz: Math.cos(a) * s, col: ICE, end: ICE, size: 0.3 + Math.random() * 0.6, life: 0.35 + Math.random() * 0.4, drag: 2.2 }); } snd.play('chime', 0.6); snd.play('dash', 0.7); snd.play('glass2', 1.5); break;
    case 'freeze': fx.ring(e.x, e.y, e.z, 1.7, COLD, 0.35); fx.shard(e.x, e.y, e.z, 7, 4); snd.play('glass1', 1.5); break;
    case 'thaw': fx.shard(e.x, e.y, e.z, 9, 4); snd.play('glass2', 1.7); break;
    case 'claws': if (e.n === 1) voz.say('dance', true); embers(e.x, e.y, e.z, 34, 0.7, 6); snd.play('fire2', 1.3); break;
    case 'storm': voz.say(e.n === 60 ? 'storm60' : 'storm', true); call(e.n === 60 ? 'Sesenta Brasas' : 'Treinta Brasas', true); if (e.n === 60) { fx.shard(e.x, e.y + 0.6, e.z, 36, 10); embers(e.x, e.y, e.z, 90, e.r * 0.8, 9); snd.play('boom', 0.8); } snd.play('chime', 0.6); snd.play('glass1', 0.7); snd.play('growl', 0.9); fx.ring(e.x, e.y + 0.15, e.z, e.r, GOLD, 0.5, true); fx.light(e.x, e.y + 1.5, e.z, 1, GOLD); stage.addShake(0.7); break;
    case 'stormHit': { const s = (Math.random() - 0.5) * 0.7, c = [GOLD, TEAL, LAVA][e.n % 3]; fx.arc(e.x, e.y + s, e.z, e.yaw + Math.PI, 1.3 + Math.random() * 0.4, Math.random() * 3 - 1.5, c, 0.15, e.n % 2 === 0); fx.burst(e.x, e.y + s, e.z, 9, 8, { col: c, end: LAVA, size: 0.16, life: 0.3 }); fx.ring(e.x, e.y + s, e.z, 0.7, c, 0.14); stage.addShake(0.3, 0.75); snd.play(e.n % 2 ? 'hit1' : 'hit2', 1 + e.n * 0.02); if (e.n % 3 === 0) snd.play('swing2', 1.4); break; }
    case 'stormRound': call(`${e.n} golpes`, true); fx.ring(e.x, e.y + 0.15, e.z, 1.4 * e.k, GOLD, 0.35, true); fx.shard(e.x, e.y + 0.8, e.z, 8, 6); stage.addShake(0.6, 1); snd.play('hit3', 0.8 + e.k * 0.1); snd.play('chime', 0.7 + e.k * 0.15); break;
    case 'stormRise': fx.light(e.x, e.y, e.z, 1.2); snd.play('growl', 0.6); snd.play('heavy', 0.5); stage.addShake(0.6); break;
    case 'stormEnd': { const k = e.n === 60 ? 1.35 : 1; $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 150); setTimeout(() => call(`${e.n} golpes`, true), 350); fx.ring(e.x, e.y + 0.2, e.z, 11 * k, DUST, 0.6, true); fx.burst(e.x, e.y + 0.8, e.z, 110, 15 * k, { col: LAVA, end: LAVA, size: 0.24, life: 0.7, grav: 16 }); for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, s = 6 + Math.random() * 9 * k; fx.p(e.x, e.y + 0.2, e.z, { vx: Math.cos(a) * s, vy: 0.6 + Math.random() * 2.4, vz: Math.sin(a) * s, col: DUST, end: DUST, size: 1.7, life: 0.9, drag: 3 }); } stage.addShake(2.6 * k, 3); snd.play('slam', 0.4); snd.play('boom', 0.42); snd.play('rock', 0.5); break; }
    case 'bladeDraw': voz.say('blade', true); call('Filo de Tres Cortes', true); snd.play('parry', 1.5); fx.ring(e.x, e.y, e.z, 1.2, PALE, 0.25); break;
    case 'blade': { const n = 26; for (let i = 0; i < n; i++) { const k = i / n; fx.p(e.x0 + (e.x - e.x0) * k, e.y0 + (e.y - e.y0) * k, e.z0 + (e.z - e.z0) * k, { col: PALE, end: TEAL, size: 0.5, life: 0.3 }); } fx.arc((e.x + e.x0) / 2, (e.y + e.y0) / 2, (e.z + e.z0) / 2, e.yaw, 3.4, 0.4, PALE, 0.3); for (const q of e.hits) { fx.arc(q.x, q.y - 0.15, q.z, e.yaw, 2.2, 0.4, PALE, 0.35); fx.arc(q.x, q.y + 0.35, q.z, e.yaw, 2.2, 0.4, PALE, 0.35, true); } snd.play('swing2', 1.7); snd.play('parry', 0.8); stage.addShake(0.35); break; }
    case 'slice': fx.burst(e.x, e.y, e.z, 70, 9, { col: LAVA, end: LAVA, size: 0.18, life: 0.7, grav: 14 }); fx.arc(e.x, e.y, e.z, e.yaw, 2, 0.4, LAVA, 0.25); if (e.split) call('Partido en tres', true); stage.addShake(0.9, 1.4); snd.play('hit3', 0.7); snd.play('glass1', 0.6); snd.play('rock', 1.1); break;
    case 'pierce': fx.burst(e.x + Math.sin(e.yaw) * 0.4, e.y, e.z + Math.cos(e.yaw) * 0.4, 80, 9, { col: LAVA, end: LAVA, size: 0.2, life: 0.6, grav: 12 }); fx.light(e.x, e.y, e.z, 0.7, LAVA); stage.addShake(1.3, 1.6); snd.play('hit3', 0.55); snd.play('slam', 0.9); snd.play('rock', 0.9); break;
    case 'rip': $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 110); fx.burst(e.x, e.y, e.z, 150, 12, { col: LAVA, end: LAVA, size: 0.22, life: 0.8, grav: 15 }); stage.addShake(1.9, 2.2); snd.play('slam', 0.6); snd.play('rock', 0.6); snd.play('boom', 0.8); break;
    case 'dance': voz.say('dance', true); call('¡Arismandi!', true); snd.play('growl', 1.5); break;
    case 'danceHit': fx.arc(e.x, e.y, e.z, e.yaw + Math.PI, 1.6, Math.random() * 3 - 1.5, GOLD, 0.2, Math.random() < 0.5); fx.arc(e.x, e.y + 0.2, e.z, e.yaw + Math.PI, 1.5, Math.random() * 3 - 1.5, LAVA, 0.24); embers(e.x, e.y - 0.6, e.z, 14, 0.5, 5); snd.play('swing2', 1.3); break;
    case 'danceEnd': embers(e.x, e.y, e.z, 330, 1.6, 17); fx.ring(e.x, e.y + 0.15, e.z, 4.5, GOLD, 0.5, true); fx.ring(e.x, e.y + 1.4, e.z, 3, LAVA, 0.4); fx.light(e.x, e.y + 1.5, e.z, 3, GOLD); fx.shard(e.x, e.y + 0.5, e.z, 16, 10); stage.addShake(1.1); flash(0.12); snd.play('boom'); snd.play('fire3', 0.8); break;
    case 'vortex': voz.say('vortex'); snd.play('fire3', 0.7); snd.play('roar', 1.6); fx.ring(e.x, e.y + 0.2, e.z, 6, GOLD, 0.6, true); break;
    case 'vortexEnd': embers(e.x, e.y, e.z, 300, 2.6, 12); fx.ring(e.x, e.y + 0.3, e.z, 7, LAVA, 0.6, true); fx.light(e.x, e.y + 2, e.z, 3, GOLD); stage.addShake(1); snd.play('boom', 0.85); break;
    case 'sever': { const c = LAVA; fx.burst(e.x, e.y, e.z, 46, 8, { col: c, end: LAVA, size: 0.2, life: 0.6, grav: 14 }); fx.burst(e.x, e.y, e.z, 14, 4, { col: DUST, end: DUST, size: 0.7, life: 0.5 }); fx.light(e.x, e.y, e.z, 0.9, GOLD); stage.addShake(0.5); snd.play('rock', 1.25); snd.play('die', 1.2); if (performance.now() - cutAt > 900) { cutAt = performance.now(); call('¡Amputado!', true); } break; }
    case 'revive': stage.drop(e.id); fx.burst(e.x, e.y + 1, e.z, 30, 3, { col: GOLD, size: 0.3, life: 0.7 }); break;
    case 'shatter': fx.shard(e.x, e.y, e.z, e.n, e.big ? 12 : 8, e.big ? 1.2 : 0.9); fx.ring(e.x, e.y, e.z, e.big ? 5 : 2.2, TEAL, 0.5); fx.light(e.x, e.y, e.z, 5); if (e.big) { flash(0.6); stage.addShake(1.4); } snd.play('glass1'); snd.play('glass2'); break;
    case 'mine': if (e.v) { fx.ring(e.x, e.y + 0.12, e.z, e.r, e.k > 0.6 ? RED : VIO, 0.26, true); break; } fx.ring(e.x, e.y + 0.12, e.z, e.r, e.k > 0.6 ? RED : LAVA, 0.26, true); embers(e.x, e.y, e.z, 5, e.r * 0.8, 2 + e.k * 3); break;
    case 'mineBoom': if (e.v) { fx.ring(e.x, e.y + 0.15, e.z, e.r * 1.4, VIO, 0.3, true); fx.shard(e.x, e.y + 0.2, e.z, 5, 5); fx.burst(e.x, e.y + 0.4, e.z, 26, 7, { col: VIO, end: VIO, size: 0.16, life: 0.4 }); stage.addShake(0.3); snd.play('rock', 1.2); snd.play('swing1', 0.6); break; } for (let i = 0; i < 46; i++) { const a = Math.random() * 6.28, q = Math.random() * e.r * 0.7; fx.p(e.x + Math.cos(a) * q, e.y + 0.2, e.z + Math.sin(a) * q, { vy: 7 + Math.random() * 11, col: GOLD, end: LAVA, size: 0.8, life: 0.45, drag: 2 }); } fx.ring(e.x, e.y + 0.15, e.z, e.r * 1.3, GOLD, 0.3, true); stage.addShake(0.35); snd.play('boom', 1.5); break;
    case 'cast': snd.play('fire2', 0.7); fx.ring(e.x, e.y, e.z, 1.6, LAVA, 0.35); embers(e.x, e.y, e.z, 26, 0.4, 7); break;
    case 'ward': fx.ring(e.x, e.y, e.z, 1.5, COLD, 0.5); fx.burst(e.x, e.y, e.z, 16, 3, { col: COLD, size: 0.2 }); snd.play('chime', 1.3); break;
    case 'ash': for (const [x, y, z] of [[e.x0, e.y0, e.z0], [e.x, e.y, e.z]]) fx.burst(x, y, z, 40, 4, { col: DUST, end: LAVA, size: 0.7, life: 0.6 }); snd.play('fire1', 0.6); break;
    case 'duel': { const w = e.kind === 'silbido'; $('#card').classList.toggle('vio', w); $('#card').innerHTML = w ? '<span>Flautista</span><h1>El Silbido del Diablo</h1><h2>La Boca del Bosque</h2><p>Tocó para que nadie más tuviera que oír el silencio.</p>' : '<span>Duelista</span><h1>Ireno Vass</h1><h2>El Filo Callado</h2><p>Nadie recuerda haberlo oído llegar.</p>'; if (w) { tip('Su silbido parte la tierra: <b>esquívalo</b>, cúbrete con <b>Q</b> o cúbrete justo a tiempo para devolvérselo', 7); if (!game.show) { big(NAMES.silbido); snd.play('gong', 0.7); break; } } } if (game.show) { document.body.classList.add('duelo'); $('#card').classList.add('on'); snd.play('gong', 0.5); snd.play('growl', 0.45); } else { big('Ireno Vass'); toast('El Filo Callado'); snd.play('gong', 0.9); } break;
    case 'duelRage': fx.ring(e.x, e.y, e.z, 5, e.kind ? VIO : RED, 0.6); fx.burst(e.x, e.y, e.z, 70, 9, { col: e.kind ? VIO : RED, end: LAVA, size: 0.24, life: 0.7 }); stage.addShake(0.8); snd.play('parry', 0.5); snd.play('gong', 1.3); break;
    case 'duelEnd': toast(e.kind === 'silbido' ? 'El bosque vuelve a estar en silencio' : 'El Filo Callado ha caído'); snd.play('gong', 0.6); break;
    case 'stance': fx.ring(e.x, e.y, e.z, 1.5, RED, 0.7); call('Contraataque: espera'); snd.play('parry', 0.6); break;
    case 'foeSlash': fx.arc(e.x, e.y, e.z, e.yaw, 2.6, e.n === 9 ? 0 : e.n % 2 ? 0.6 : -0.6, RED, 0.2, e.n % 2 === 0); snd.play('swing2', 1.1); break;
    case 'foeIai': fx.arc(e.x, e.y, e.z, e.yaw, 3.2, 0.1, PALE, 0.3); for (let i = 0; i < 30; i++) fx.p(e.x + Math.sin(e.yaw) * i * 0.4, e.y, e.z + Math.cos(e.yaw) * i * 0.4, { col: RED, end: RED, size: 0.4, life: 0.3 }); snd.play('swing2', 0.7); snd.play('parry', 1.2); break;
    case 'pipe': if (['claw', 'sweep', 'slam'].includes(e.k)) { if (e.d > 0.4) snd.whistle(420, 700, 0.25, 0.08); break; } if (e.k === 'bite') { fx.ring(e.x, e.y, e.z, 1.4, RED, 0.45); snd.play('growl', 1.2); break; } if (e.k === 'rain') { snd.whistle(1200, 2700, e.d, 0.1); break; } if (e.k === 'whistle' || e.k === 'trio') snd.whistle(650, 1900, e.d, 0.1); else if (e.k === 'notes') snd.whistle(1100, 1500, e.d, 0.08); else snd.play('growl', 0.7); break;
    case 'whistle': snd.whistle(2300, 480, 1.1, 0.2); snd.play('swing2', 0.45); snd.play('rock', 0.55); fx.ring(e.x, e.y, e.z, 1.8, VIO, 0.3); fx.light(e.x, e.y, e.z, 0.5, VIO); stage.addShake(0.6); break;
    case 'claw': { const v = e.k === 'claw' ? [-0.16, 0, 0.16] : [0]; for (const o of v) fx.arc(e.x, e.y + o * 1.3, e.z, e.yaw, e.k === 'sweep' ? 3.3 : 2.5, e.k === 'sweep' ? 0 : e.k === 'slam' ? 1.5 : e.n % 2 ? 0.6 : -0.6, e.k === 'claw' ? RED : VIO, 0.22, e.n % 2 === 0); snd.play(e.k === 'claw' ? 'swing1' : 'swing2', e.k === 'bite' ? 0.6 : 1.1); if (e.k === 'bite') { snd.play('growl', 1.5); fx.burst(e.x, e.y + 0.4, e.z, 20, 5, { col: VIO, end: RED, size: 0.14, life: 0.35 }); } break; }
    case 'bite': fx.burst(e.x, e.y, e.z, 50, 7, { col: RED, end: RED, size: 0.16, life: 0.5, grav: 9 }); snd.play('hit3', 0.8); stage.addShake(0.8); break;
    case 'wardEco': fx.ring(e.x, e.y, e.z, 1.9, VIO, 0.3); fx.burst(e.x, e.y, e.z, 22, 9, { col: VIO, end: COLD, size: 0.14, life: 0.35 }); snd.play('chime', 1.4); break;
    case 'wardFilo': fx.arc(e.x, e.y, e.z, e.yaw, 3, -0.5, RED, 0.28); fx.arc(e.x, e.y, e.z, e.yaw, 2.7, 0.5, PALE, 0.22, true); snd.play('parry', 1.25); snd.play('swing1', 1.2); stage.addShake(0.4); break;
    case 'wardAlba': call('Vidrio del Alba', true); fx.ring(e.x, e.y - 0.9, e.z, e.r, GOLD, 0.55, true); fx.ring(e.x, e.y, e.z, e.r * 0.7, PALE, 0.4); fx.shard(e.x, e.y, e.z, 40, 12); embers(e.x, e.y, e.z, 90, 1, 10); fx.light(e.x, e.y, e.z, 2.4, GOLD); snd.play('boom', 1.1); snd.play('glass1', 0.6); snd.play('chime', 0.7); stage.addShake(1); break;
    case 'shieldUp': { const q = GIFTS.find(v => v.id === e.id)!, c = { eco: VIO, filo: RED, alba: GOLD }[q.id]; big(`Escudo nivel ${e.n}`); toast(q.name); tip(q.text, 9); fx.ring(e.x, e.y, e.z, 3, c, 0.5); fx.ring(e.x, e.y - 1, e.z, 5, c, 0.7, true); fx.burst(e.x, e.y, e.z, 80, 8, { col: c, end: PALE, size: 0.2, life: 0.8 }); fx.light(e.x, e.y, e.z, 2, c); snd.play('chime', 0.8); snd.play('gong', 1.4); wards(e.id); break; }
    case 'scream': snd.whistle(900, 260, 0.9, 0.2); snd.play('roar', 1.5); fx.ring(e.x, e.y, e.z, 5, VIO, 0.4); fx.burst(e.x, e.y, e.z, 60, 12, { col: VIO, end: VIO, size: 0.2, life: 0.5 }); stage.addShake(1); break;
    case 'vanish': for (const [x, y, z] of [[e.x0, e.y0, e.z0], [e.x, e.y, e.z]]) { fx.burst(x, y, z, 40, 3.5, { col: DUST, end: DUST, size: 1.2, life: 0.8 }); fx.burst(x, y, z, 24, 5, { col: VIO, end: VIO, size: 0.14, life: 0.5 }); } snd.whistle(1700, 2600, 0.3, 0.09); snd.play('dash', 0.7); break;
    case 'echoCut': fx.shard(e.x, e.y + 0.2, e.z, 0, 5); for (let i = 0; i < 16; i++) { const s = (i % 2 ? 1 : -1) * (3 + Math.random() * 5); fx.p(e.x, e.y + 0.2, e.z, { vx: Math.cos(e.yaw) * s, vy: 3 + Math.random() * 5, vz: -Math.sin(e.yaw) * s, col: DUST, end: DUST, size: 0.3 + Math.random() * 0.6, life: 0.7, grav: 14 }); } fx.light(e.x, e.y + 1, e.z, 0.22, e.mine ? TEAL : VIO); if (Math.hypot(e.x - game.p.x, e.z - game.p.z) < 12) stage.addShake(0.35); snd.play('rock', 0.8); break;
    case 'echoEnd': fx.ring(e.x, e.y, e.z, 2.6, e.mine ? TEAL : VIO, 0.35); fx.burst(e.x, e.y, e.z, 46, 9, { col: VIO, end: VIO, size: 0.18, life: 0.5 }); snd.play('glass1', 0.7); stage.addShake(0.6); break;
    case 'echoBack': call('Silbido devuelto', true); snd.whistle(500, 2600, 0.7, 0.2); snd.play('parry', 0.7); snd.play('swing2', 0.6); fx.ring(e.x, e.y, e.z, 4, TEAL, 0.4); fx.light(e.x, e.y, e.z, 2.2); stage.addShake(1.1); break;
    case 'echoHit': fx.burst(e.x, e.y, e.z, 90, 11, { col: TEAL, end: VIO, size: 0.22, life: 0.6 }); fx.arc(e.x, e.y, e.z, e.yaw, 3, Math.PI / 2, PALE, 0.4); fx.light(e.x, e.y, e.z, 2); stage.addShake(1.4); snd.play('hit3', 0.6); snd.play('boom', 0.9); break;
    case 'finFlute': $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 90); fx.burst(e.x, e.y, e.z, 70, 7, { col: LAVA, end: LAVA, size: 0.16, life: 0.6, grav: 13 }); stage.addShake(1.3); snd.play('hit3', 0.6); snd.play('rock', 0.9); snd.whistle(300, 2600, 1.5, 0.16); break;
    case 'finEcho': stage.wind2.spire(e.x, e.y, e.z, e.yaw); fx.ring(e.x, e.y + 0.2, e.z, 6, VIO, 0.5, true); fx.burst(e.x, e.y + 1, e.z, 120, 12, { col: VIO, end: VIO, size: 0.24, life: 0.7 }); fx.light(e.x, e.y + 1.5, e.z, 2.6, VIO); flash(0.12); stage.addShake(2, 2.4); snd.play('boom', 0.6); snd.play('swing2', 0.4); snd.whistle(2600, 400, 1, 0.2); break;
    case 'finTake': snd.play('hook', 0.6); snd.play('rock', 1.2); snd.play('parry', 0.9); fx.burst(e.x, e.y, e.z, 50, 8, { col: LAVA, end: LAVA, size: 0.18, life: 0.5, grav: 14 }); stage.addShake(0.8); break;
    case 'finFeed': for (let i = 0; i < 9; i++) fx.flame(e.x + (Math.random() - 0.5) * 0.35, e.y + (Math.random() - 0.5) * 0.3, e.z + (Math.random() - 0.5) * 0.35, e.s * 0.7, 0, 1.6, 0); fx.light(e.x, e.y, e.z, 0.8, GOLD); if (Math.random() < 0.12) snd.play('fire2', 0.9); break;
    case 'finSlash': fx.arc(e.x, e.y, e.z, e.yaw, 3, 0.1, PALE, 0.3); fx.burst(e.x, e.y, e.z, 70, 9, { col: LAVA, end: LAVA, size: 0.2, life: 0.6, grav: 14 }); stage.addShake(1); snd.play('swing2', 0.8); snd.play('hit3', 0.6); snd.play('rock', 0.7); break;
    case 'finLeap': fx.ring(e.x, e.y + 0.15, e.z, 2.4, DUST, 0.4, true); snd.play('swing1', 0.6); break;
    case 'finSplit': $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 90); for (let i = 0; i < 70; i++) { const y = Math.random() * e.h; fx.p(e.x - Math.sin(e.yaw) * 0.6, e.y + y, e.z - Math.cos(e.yaw) * 0.6, { vx: (Math.random() - 0.5) * 3, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 3, col: i % 3 ? TEAL : PALE, end: TEAL, size: 0.22, life: 0.6 }); } fx.arc(e.x, e.y + e.h * 0.5, e.z, e.yaw, 3.6, Math.PI / 2, PALE, 0.4); fx.shard(e.x, e.y + 0.3, e.z, 24, 8); fx.ring(e.x, e.y + 0.15, e.z, 6, TEAL, 0.5, true); fx.light(e.x, e.y + 1.5, e.z, 2.4); stage.addShake(2, 2.4); snd.play('slam', 0.6); snd.play('boom', 0.8); snd.play('parry', 0.5); break;
    case 'finBlast': embers(e.x, e.y - 0.8, e.z, Math.round(90 * e.k), 1 + e.k, 10); fx.burst(e.x, e.y, e.z, Math.round(120 * e.k), 11, { col: GOLD, end: LAVA, size: 0.3, life: 0.8, grav: 6 }); fx.ring(e.x, e.y, e.z, 3 * e.k, GOLD, 0.4); fx.light(e.x, e.y, e.z, 1.6 * e.k, GOLD); flash(0.12 * e.k); stage.addShake(1.4 * e.k, 2.2); snd.play('boom', e.k > 1 ? 0.6 : 0.9); snd.play('burn', 0.8); snd.play('rock', 0.7); break;
    case 'finDash': snd.play('dash', 1.3); snd.play('swing2', 1.6); fx.arc(e.x + Math.sin(e.yaw) * 1.9, e.y, e.z + Math.cos(e.yaw) * 1.9, e.yaw, 3.2, 0.25, PALE, 0.45); break;
    case 'finHush': $('#c').classList.add('impact'); setTimeout(() => $('#c').classList.remove('impact'), 70); for (let i = -14; i <= 14; i++) fx.p(e.x + Math.sin(e.yaw) * i * 0.26, e.y, e.z + Math.cos(e.yaw) * i * 0.26, { col: PALE, end: TEAL, size: 0.3, life: 0.5 }); snd.play('parry', 1.7); snd.play('bell', 0.7); break;
    case 'finCrack': fx.shard(e.x, e.y, e.z, 12, 4); fx.burst(e.x, e.y, e.z, 30, 5, { col: LAVA, end: LAVA, size: 0.14, life: 0.5, grav: 12 }); snd.play('glass1', 1.4); break;
    case 'finWing': fx.burst(e.x, e.y, e.z, 60, 7, { col: GOLD, end: LAVA, size: 0.18, life: 0.6, grav: 10 }); fx.burst(e.x, e.y, e.z, 16, 3, { col: DUST, end: DUST, size: 0.5, life: 0.7 }); stage.addShake(0.8); snd.play('rock', 1.5); snd.play('die', 1.5); break;
    case 'finish': call(e.name, true); voz.say('finish', true); document.body.classList.add('cine'); snd.play('gong', 1.2); break;
    case 'glassify': snd.play('chime', 0.7); fx.burst(e.x, e.y, e.z, 40, 3, { col: TEAL, size: 0.3 }); break;
    case 'fatal': big('Obra Final'); setTimeout(() => document.body.classList.remove('cine'), 700); break;
    case 'super': big('Súper combo'); flash(0.4); snd.play('gong', 1.4); fx.ring(e.x, e.y, e.z, 9, TEAL, 0.6, true); break;
    case 'blink': fx.arc(e.x, e.y, e.z, e.yaw, 2.4, Math.random() * 3 - 1.5, TEAL, 0.24, Math.random() < 0.5); for (let i = 0; i < 22; i++) { const k = i / 22; fx.p(e.x0 + (e.x - e.x0) * k, e.y0 + (e.y - e.y0) * k, e.z0 + (e.z - e.z0) * k, { col: TEAL, size: 0.45, life: 0.25 }); } fx.shard(e.x, e.y, e.z, 5); break;
    case 'superCharge': voz.say('super', true); big('¡Wisinganza!'); snd.play('gong', 0.8); snd.play('roar', 1.5); for (let i = 0; i < 5; i++) setTimeout(() => { const p = game.p, x = p.x + p.fx * 2.6, z = p.z + p.fz * 2.6; fx.ring(x, p.y - 0.6, z, 5 - i * 0.7, i % 2 ? GOLD : TEAL, 0.35); for (let k = 0; k < 60; k++) { const a = Math.random() * 6.28, r = 2 + Math.random() * 4; fx.p(x + Math.cos(a) * r, p.y - 2 + Math.random() * 3, z + Math.sin(a) * r, { vx: -Math.cos(a) * r * 2.6, vy: 1.5, vz: -Math.sin(a) * r * 2.6, col: k % 3 ? TEAL : GOLD, size: 0.3, life: 0.4, drag: 0 }); } stage.addShake(0.35); }, i * 160); break;
    case 'superEnd': for (let i = 0; i < 150; i++) { const a = Math.random() * 6.28, s = Math.random(); fx.flame(e.x + Math.cos(a) * s * 2, e.y - 3 + Math.random() * 7, e.z + Math.sin(a) * s * 2, 1, Math.cos(a) * 60, 40 * Math.random(), Math.sin(a) * 60); } fx.ring(e.x, e.y - 3, e.z, 18, GOLD, 0.8, true); fx.ring(e.x, e.y - 1, e.z, 8, GOLD, 0.5); fx.light(e.x, e.y, e.z, 2.5); fx.shard(e.x, e.y, e.z, 110, 15); fx.ring(e.x, e.y, e.z, 12, TEAL, 0.7, true); flash(0.2); stage.addShake(1.4); snd.play('glass2'); snd.play('boom'); break;
    case 'lesson': { const l = $('#lesson'); l.classList.remove('ok'); void l.offsetWidth; l.classList.add('ok'); snd.play('bell', 1.3); lessonShown = -1; if (e.done) { toast('Ya dominas la llama'); tip('El camino sigue hacia el <strong>norte</strong>. Los faroles curan y guardan la partida. Pulsa <b>C</b> para ver todos los combos.', 9); setTimeout(() => tip('Poderes: <b>1</b> muro, <b>2</b> congelar, <b>3</b> <b>3</b> <b>3</b> danza de garras, <b>4</b> torbellino. Con <b>T</b> fijas un objetivo y con <b>W</b> <b>W</b> corres.', 10), 9500); } break; }
    case 'level': big(`Llama nivel ${e.n}`); toast(e.text); snd.play('bell'); fx.burst(e.x, e.y, e.z, 120, 9, { col: TEAL, end: GOLD, size: 0.4, life: 1 }); setTimeout(() => tip(e.n === 2 ? 'Nivel 2: al soltar <b>E</b>, el fuego se vuelve un camino de vidrio que puedes pisar.' : 'Nivel 3: diriges dos llamas y el vidrio estalla.', 7), 1800); break;
    case 'lantern': toast('Farol encendido'); snd.play('bell'); fx.burst(e.x + 0.8, e.y + 2.6, e.z, 50, 4, { col: TEAL, size: 0.3, life: 0.9 }); break;
    case 'fragment': toast(`Recuerdo: ${MEMORIES[e.n]?.[0] ?? ''}`); snd.play('gem'); fx.burst(e.x, e.y, e.z, 50, 5, { col: GOLD, size: 0.3, life: 0.8 }); break;
    case 'echo': $('#echo b').textContent = e.who; $('#echo p').textContent = e.text; on('#echo', 6.5); break;
    case 'comboEnd': if (e.n >= 7) call(`${e.n} golpes, ${Math.round(e.dmg)} de daño`, true); break;
    case 'boss': toast('Lo que el Horno desechó'); snd.play('gong', 0.7); break;
    case 'save': localStorage.setItem(KEY, JSON.stringify(game.save)); break;
    case 'win': setTimeout(() => { if (screen === 'play') ending(); }, 3200); break;
    case 'respawn': document.body.classList.remove('cine', 'duelo'); $('#card').classList.remove('on'); stage.clearViews(); break;
  }
}
const PALE = new T.Color(0.5, 0.7, 0.74), COLD = new T.Color(0.5, 0.8, 1.2), ICE = new T.Color(0.1, 0.26, 0.4), RED = new T.Color(1.4, 0.05, 0.03), VIO = new T.Color(0.75, 0.25, 1.7), DUST = new T.Color(0.07, 0.062, 0.052);

// ───────────── HUD ─────────────
let zoneId = -1, shown = -1, lessonShown = -1, guide = '';
/** Vidrios ganados, junto al nivel de la llama. */
let wardKey = '';
function wards(fresh = '') { const k = GIFTS.map(q => +hasGift(game, q.id)).join(''); if (k === wardKey && !fresh) return; wardKey = k; $('#ward').innerHTML = GIFTS.map(q => `<i class="gem ${q.id}${hasGift(game, q.id) ? ' si' : ''}${q.id === fresh ? ' new' : ''}"></i>`).join(''); $('#gs').className = [...GIFTS].reverse().find(q => hasGift(game, q.id))?.id ?? ''; }
const sx = (s: string, k: number) => { $(s).style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; }, icons = (s: string) => [...s].map(c => c === 'L' ? LM : c === 'D' ? '<b>3</b>' : RM).join('');
$('#powers').innerHTML = POWERS.map((q, i) => `<div><b>${i + 1}</b><span>${q.name}</span><s></s></div>`).join('');
const NAMES: Record<string, string> = { hueco: 'Hueco', coloso: 'Coloso', polilla: 'Polilla de Hollín', madre: 'Madre Escoria', lancero: 'Lancero de Sal', brasero: 'Brasero de Ceniza', espadachin: 'Ireno Vass', silbido: 'El Silbido del Diablo' };
/** Marca del objetivo: sigue al rival que recibirá el próximo ataque. */
function target() {
  const f = game.lock, e = $('#tgt'), q = f && screen === 'play' && game.p.state !== 'finish' ? stage.target(f) : null; e.classList.toggle('on', !!q); $('#cur').classList.toggle('aim', input.aimId >= 0); if (!q || !f) return;
  const s = Math.max(46, Math.min(innerHeight * 0.7, q.s * 1.1)), w = Math.max(40, s * (f === game.boss ? 0.9 : 0.62)); e.style.transform = `translate(${q.x - w / 2}px,${q.y - s / 2}px)`; e.style.width = `${w}px`; e.style.height = `${s}px`; e.classList.toggle('fix', game.fixed === f); e.querySelector('b')!.textContent = game.fixed === f ? NAMES[f.kind] : ''; (e.querySelector('u') as HTMLElement).style.transform = `scaleX(${Math.max(0, f.hp / f.max)})`;
}
const LOW_TIP = `<p>En el suelo</p><div>${LM}<span>Barrido</span></div><div>${RM}<span>Zarpazo ascendente</span></div><div><b>E</b><span>Soplo rasante</span></div><div><b>Shift</b><span>Rodar</span></div>`;
function hud() {
  const p = game.p, c = game.combo, b = game.boss;
  sx('.hp s', p.hp / 100); sx('.hp u', p.hp / 100); sx('.heat s', p.heat / 100); sx('.en s', p.energy / 100); $('.en').classList.toggle('full', p.energy >= 100); $('.en').classList.toggle('heal', p.energy >= HEAL_COST && p.hp < 99); if (!healTip && p.hp < 45 && p.energy >= HEAL_COST && !p.dead) { healTip = true; tip('Pulsa <b>T</b> para curarte con tu energía'); } $('.heat').classList.toggle('lock', p.heatLock); document.body.classList.toggle('furia', p.fury > 0); $('#lvl b').textContent = String(game.save.level); { const m = `${game.master ? 'Modo Maestro' : 'Modo Fluido'}`; if ($('#modeTag').textContent !== m) $('#modeTag').textContent = m; } armStrip();
  $('#combo').classList.toggle('on', c.n > 1); if (c.n !== shown) { shown = c.n; if (c.n > 1) { const n = $('#combo b'); n.textContent = String(c.n); n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); $('#rank').textContent = RANKS.find(r => c.n >= r[0])?.[1] ?? ''; } } if (c.n) $('#combo small').textContent = `${Math.round(c.dmg)} de daño · ${3 - c.hooks} hilos`;
  const mini = game.foes.find(f => (f.kind === 'espadachin' || f.kind === 'silbido') && f.active && !f.dead && f.dist(p) < 34), bossOn = b.state !== 'dormant' && !b.dead, fight = bossOn || !!mini, B = bossOn || !mini ? b : mini; if (fight) { const h = $('#boss h3'), n = bossOn ? 'Madre Escoria' : mini!.kind === 'silbido' ? 'El Silbido del Diablo' : 'Ireno Vass, el Filo Callado'; if (h.textContent !== n) h.textContent = n; } $('#boss').classList.toggle('off', !fight); document.body.classList.toggle('bossy', fight); if (fight) { sx('.bh s', B.hp / B.max); sx('.bh u', B.hp / B.max); sx('.bg s', B.guard / B.guardMax); }
  const d = game.targets().find(f => f.state === 'dazed' && p.dist(f) < 7); $('#prompt').innerHTML = d ? (game.master ? cmd('S W + F') : RM) + ' Obra Final' : '';
  // Guía: qué golpe sale ahora con cada botón
  const air = !p.ground, tr: Record<string, MoveId> = air ? AIR : armTree(game), q = p.seq, nx = (k: string) => { const s = tr[q + k] ? q + k : k; return MOVES[tr[s]].name; }, lift = !air && !q ? `<div><em>suelta</em>${RM}<span>${MOVES.launch.name}</span></div><div class="${p.heat < FIST_COST ? 'dim' : ''}"><em>carga</em>${RM}<span>Puño del Horno</span></div>` : '', hk = (air || c.n > 0) && c.hooks < 3 ? '<div><b>F</b><span>Perseguir con el Hilo</span></div>' : '';
  const moonTip = `<div class="${p.heat < MOON_COST[0] ? 'dim' : ''}"><em>mantén</em>${LM}<span>Luna de Vidrio</span></div>`; const airFist = air && p.heat >= FIST_COST ? `<div><em>carga</em>${RM}<span>Puño del Horno</span></div>` : ''; const left = !air && q.length >= 3 && CHAIN.startsWith(q) ? `<div class="route">${icons(CHAIN.slice(q.length))}<span>${p.energy >= 100 ? 'Sesenta Brasas' : MOVES.storm.name}</span></div>` : '';
  const html = isLow(p.state) ? LOW_TIP : `${left}<p>${q ? icons(q) : air ? 'En el aire' : 'Combo'}</p><div>${LM}<span>${nx('L')}</span></div><div>${RM}<span>${nx('F')}</span></div>${q.length < 2 ? moonTip : ''}${lift}${airFist}${hk}`; if (html !== guide) { guide = html; $('#guide').innerHTML = html; } $('#guide').classList.toggle('hot', !!q);
  const n = game.save.lesson, l = LESSONS[n], el = $('#lesson'); el.classList.toggle('off', !l || fight); if (l && lessonShown !== n) { lessonShown = n; el.innerHTML = `<small>Reto ${n + 1} de ${LESSONS.length}</small><strong>${l.text}</strong><div class="cmd">${cmd(l.keys)}</div><small>${cmd('N')} omitir los retos</small>`; }
  [...$('#powers').children].forEach((q, i) => { const k = p.cds[i] / POWERS[i].cd; (q.lastElementChild as HTMLElement).style.transform = `scaleY(${k})`; q.classList.toggle('ok', k <= 0); });
  wards(); $('#gs').classList.toggle('on', p.state === 'guard' || p.gs < 99); $('#gs').classList.toggle('bad', p.tired); sx('#gs s', p.gs / 100); const ch = p.state === 'charge' ? Math.min(1, p.t / FIST_AT) : p.state === 'moon' ? Math.min(1, p.superN ? (p.t - MOON_AT[0]) / (MOON_AT[1] - MOON_AT[0]) : p.t / MOON_AT[0]) : 0; $('#cur').style.setProperty('--ch', String(ch)); $('#cur').classList.toggle('charge', ch > 0); $('#cur').classList.toggle('full', ch >= 1);
  $('#cur').classList.toggle('hot', game.flames.length > 0 || !!game.vein);
  const z = game.world.zone(p.x, p.z); if (z !== zoneId) { zoneId = z; $('#zone h2').textContent = ZONES[z]; $('#zone p').textContent = ['Donde el mar espera', 'Donde empezó el frío', 'La ciudad de las ventanas', 'Bajo la piel del mundo', 'La puerta del Gran Horno'][z]; on('#zone', 3.4); }
  snd.zone(z); snd.fire(game.flames.length > 0 || !!game.vein); snd.intensity = fight ? 2 : game.foes.some(f => f.active && !f.dead && !f.dummy && f.dist(p) < 16) ? 1 : 0;
  chart().mini($<HTMLCanvasElement>('#mini'), input.yaw); const q2 = goal(game), m2 = game.training || !q2.kind ? '' : `${Math.round(Math.hypot(q2.x - p.x, q2.z - p.z))} m`; if ($('#meta').textContent !== m2) $('#meta').textContent = m2;
}

// ───────────── Bucle ─────────────
const WOOD = new T.Color(0xa8804f); const STEP = 1 / 120; let last = performance.now();
/** Pasos iguales que cubren el cuadro exacto: el movimiento no da tirones a ninguna frecuencia de pantalla. */
export function advance(real: number) {
  if (intro.on) { intro.frame(real); return; }
  let sim = 0; const pace = dial(real); if (screen === 'play') { const t0 = game.time, n = Math.ceil(real / STEP - 1e-6); for (let i = 0; i < n; i++) game.step(real * pace / n); sim = Math.max(0, game.time - t0); events(); hud(); } stage.frame(real, sim); if (stage.ready) target();
  if (sim && game.p.runT > 0.8 && game.p.ground) for (let i = 0; i < 2; i++) { const p = game.p; stage.fx.p(p.x - p.fz * 0.35 + (Math.random() - 0.5) * 0.3, p.y + 0.7 + Math.random() * 0.7, p.z + p.fx * 0.35 + (Math.random() - 0.5) * 0.3, { vx: -p.fx * 2, vy: 0.4, vz: -p.fz * 2, col: TEAL, end: TEAL, size: 0.16 + Math.random() * 0.2, life: 0.45, drag: 1 }); } // a plena carrera, el brazo deja estela
  if (sim && stage.dren && stage.dren.body.stepN !== steps) { steps = stage.dren.body.stepN; const p = game.p, k = Math.min(1, p.speed / 9); if (p.ground) { snd.play('step', 0.9 + Math.random() * 0.25); for (let i = 0; i < 2 + 5 * k * k; i++) stage.fx.p(p.x + (Math.random() - 0.5) * 0.3, p.y + 0.05, p.z + (Math.random() - 0.5) * 0.3, { vx: -p.fx * (1 + 2 * k) + Math.random() - 0.5, vy: 0.5 + Math.random() * k, vz: -p.fz * (1 + 2 * k) + Math.random() - 0.5, col: DUST, end: DUST, size: 0.35 + 0.45 * k, life: 0.45, drag: 3 }); } } // pisada

}
function loop(t: number) { const d = Math.min(0.05, (t - last) / 1000); last = t; if (!(window as any).__hold) advance(d); snd.music(); requestAnimationFrame(loop); }
game.start({ cont: readSave(), master }); game.ev = []; void voz.load();
stage.init().then(() => { title(); $('#load').style.opacity = '0'; setTimeout(() => $('#load').style.display = 'none', 800); requestAnimationFrame(t => { last = t; loop(t); }); }).catch(e => { console.error(e); $('#load p').textContent = 'No se pudo encender el horno. Recarga la página.'; });
if (import.meta.env.DEV) Object.assign(window, { __path: path, vitral: { game, stage, input, advance, act, voz, intro } });
