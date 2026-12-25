import * as T from 'three';
import './style.css';
import { Input } from './sim/input';
import { Game, XP_LEVEL, type Save } from './sim/game';
import { MOVE_LIST } from './sim/moves';
import { ENDING, MEMORIES } from './sim/story';
import { ZONES } from './sim/world';
import { Stage } from './view/scene';
import { GOLD, LAVA, TEAL } from './view/models';
import { Sound } from './audio';

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!;
const KEY = 'vitral.save.v1';
const readSave = (): Save | null => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };

const mgr = new T.LoadingManager();
const input = new Input(window), game = new Game(input), snd = new Sound();
const stage = new Stage($<HTMLCanvasElement>('#c'), game, mgr);
let screen: 'title' | 'select' | 'play' | 'pause' | 'moves' | 'mem' | 'end' = 'title', master = readSave()?.master ?? false, pendingTraining = false, pendingCont = false, back: 'title' | 'pause' = 'title';
mgr.onProgress = (_u, a, b) => { $('#load s').style.transform = `scaleX(${a / b})`; };
mgr.onLoad = () => { $('#load').style.opacity = '0'; setTimeout(() => $('#load').style.display = 'none', 800); };
mgr.onError = u => console.error('No se pudo cargar', u);

// ───────────── Menús ─────────────
const menu = $('#menu');
function show(html: string, cls: string) { menu.innerHTML = `<div class="in ${cls}">${html}</div>`; menu.classList.add('on'); input.enabled = false; input.clear(); document.body.classList.remove('play'); }
menu.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (b && !b.disabled) { snd.play('ui'); act(b.dataset.a!); } });
function title() {
  screen = 'title'; stage.menu = 'title'; $('#hud').classList.add('off'); document.body.classList.remove('bossy', 'cine');
  const s = readSave();
  show(`<div class="pane"><h1>VITRAL</h1><p class="sub">El último fuego</p>
    ${s ? '<button class="pri" data-a="cont">Continuar</button>' : ''}<button ${s ? '' : 'class="pri"'} data-a="new">Nueva partida</button>
    <button data-a="train">Sala de combate</button><button data-a="moves">Combos y controles</button></div>`, 'side');
}
function select() {
  screen = 'select'; stage.menu = 'select';
  const st = [['Fuerza', 0.8], ['Velocidad', 0.7], ['Alcance', 0.55], ['Control', 0.95]] as const;
  show(`<div class="roster"><div class="sel"><span>D</span></div><div><span>?</span></div><div><span>?</span></div></div>
    <div class="pane"><p class="name">Dren Askar</p><p class="lore">Maestro vidriero de Oriel. Guarda la última llama del Gran Horno en un brazo de vidrio negro. Cada vez que ella crece, él olvida algo.</p>
    ${st.map(([n, v]) => `<div class="stat">${n}<div class="bar"><s style="transform:scaleX(${v})"></s></div></div>`).join('')}
    <div class="modes"><button data-a="easy" class="${master ? '' : 'sel'}"><strong>Fluido</strong><span>Combos fáciles y apuntado amplio</span></button><button data-a="hard" class="${master ? 'sel' : ''}"><strong>Maestro</strong><span>Más daño, menos ayuda</span></button></div>
    <button class="pri" data-a="go">${pendingTraining ? 'Entrar a la sala' : 'Encender la llama'}</button><button data-a="title">Volver</button></div>`, 'side');
}
function pause() {
  screen = 'pause'; const s = game.save;
  show(`<div><h2>Pausa</h2><p>Llama nivel ${s.level} · ${s.level < 3 ? `${s.xp} de ${XP_LEVEL[s.level]} brasas` : 'nivel máximo'} · ${s.frags.length} de ${MEMORIES.length} recuerdos · Mejor combo: ${game.combo.best}</p>
    <div class="row"><button class="pri" data-a="resume">Seguir</button><button data-a="moves">Combos y controles</button><button data-a="mem">Recuerdos</button><button data-a="mode">Modo: ${game.master ? 'Maestro' : 'Fluido'}</button><button data-a="mute">Sonido sí / no</button><button data-a="title">Salir al título</button></div></div>`, 'sheet');
}
function moves() {
  back = screen === 'play' || screen === 'pause' ? 'pause' : 'title'; screen = 'moves';
  show(`<div><h2>Combos y controles</h2><div class="keys"><span><b>A</b> <b>D</b> moverse</span><span><b>Espacio</b> saltar, doble salto</span><span><b>Clic izq.</b> o <b>J</b> = L (ligero)</span><span><b>Clic der.</b> o <b>K</b> = F (fuerte)</span><span><b>E</b> fuego</span><span><b>F</b> hilo</span><span><b>Shift</b> esquivar</span><span><b>Q</b> bloquear</span><span><b>R</b> súper</span><span><b>Tab</b> cambiar modo</span></div>
    <table><tr><th>Movimiento</th><th>Fluido</th><th>Maestro</th><th>Efecto</th></tr>${MOVE_LIST.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table><p class="lore">Las flechas suponen que miras a la derecha. Los comandos de Maestro también funcionan en Fluido.</p><div class="row"><button class="pri" data-a="back">Volver</button></div></div>`, 'sheet');
}
function mem() { screen = 'mem'; back = 'pause'; show(`<div><h2>Recuerdos</h2><div class="mem">${MEMORIES.map(([n, t], i) => game.save.frags.includes(i) ? `<div><b>${n}</b>${t}</div>` : '<div class="no"><b>Sin encontrar</b>Un fragmento dorado lo guarda.</div>').join('')}</div><div class="row"><button class="pri" data-a="back">Volver</button></div></div>`, 'sheet'); }
function ending() { screen = 'end'; $('#hud').classList.add('off'); show(`<div>${ENDING.map((t, i) => `<p style="animation-delay:${i * 2.6}s">${t}</p>`).join('')}<p style="animation-delay:${ENDING.length * 2.6}s"><button class="pri" data-a="title">Fin del Acto 1</button></p></div>`, 'end'); }
function play() { screen = 'play'; stage.menu = ''; menu.classList.remove('on'); menu.innerHTML = ''; input.enabled = true; input.clear(); document.body.classList.add('play'); $('#hud').classList.remove('off'); (document.activeElement as HTMLElement)?.blur(); }
function setMode(m: boolean) { master = m; game.save.master = m; const s = readSave(); if (s) { s.master = m; localStorage.setItem(KEY, JSON.stringify(s)); } }
function act(a: string) {
  if (a === 'cont') { pendingCont = true; pendingTraining = false; const s = readSave(); stage.clearViews(); game.start({ cont: s, master }); play(); }
  else if (a === 'new' || a === 'train') { pendingTraining = a === 'train'; pendingCont = false; select(); }
  else if (a === 'easy' || a === 'hard') { setMode(a === 'hard'); select(); }
  else if (a === 'go') { stage.clearViews(); game.start({ training: pendingTraining, master }); zoneId = -1; play(); if (pendingTraining) tip('Practica con tres rivales. Tu energía se recarga sola. Pulsa <b>C</b> para ver los combos.', 7); }
  else if (a === 'title') { stage.clearViews(); game.start({ cont: readSave(), master }); title(); }
  else if (a === 'moves') moves(); else if (a === 'mem') mem(); else if (a === 'resume') play();
  else if (a === 'back') back === 'pause' ? pause() : title();
  else if (a === 'mode') { setMode(!game.master); pause(); } else if (a === 'mute') snd.mute();
}
input.onMenu = a => {
  if (a === 'pause') { if (screen === 'play') pause(); else if (screen === 'pause') play(); else if (screen === 'moves' || screen === 'mem') act('back'); }
  else if (a === 'moves' && (screen === 'play' || screen === 'pause')) moves();
  else if (a === 'mode' && screen === 'play') { setMode(!game.master); toast(`Modo ${game.master ? 'Maestro' : 'Fluido'}`); }
};
const NAMES: Record<string, string> = { left: '←', right: '→', down: '↓', up: 'Salto', L: 'L', H: 'F', fire: 'E', hook: 'Hilo', dodge: 'Esquive', guard: 'Bloqueo', super: 'Súper' };
input.onPress = a => { if (!game.training) return; const l = $('#log'), d = document.createElement('div'); d.textContent = NAMES[a] ?? a; l.prepend(d); while (l.children.length > 10) l.lastChild!.remove(); };

// ───────────── Avisos ─────────────
const timers: Record<string, number> = {};
function on(id: string, s: number) { const e = $(id); e.classList.add('on'); clearTimeout(timers[id]); timers[id] = window.setTimeout(() => e.classList.remove('on'), s * 1000); }
const toast = (t: string) => { $('#toast').textContent = t; on('#toast', 3); };
const tip = (t: string, s = 6.5) => { $('#tip').innerHTML = t; on('#tip', s); };
const call = (t: string, gold = false) => { const d = document.createElement('div'); d.textContent = t; if (gold) d.className = 'gold'; const c = $('#call'); c.append(d); while (c.children.length > 4) c.firstChild!.remove(); setTimeout(() => d.remove(), 1100); };
const big = (t: string) => { $('#big')?.remove(); const d = document.createElement('div'); d.id = 'big'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 1700); };
const flash = (k: number) => { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = String(k); requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = '0'; }); };
const RANKS: [number, string][] = [[28, 'VITRAL'], [20, 'Incendio'], [13, 'Hoguera'], [7, 'Llama'], [3, 'Brasa']];

// ───────────── Eventos del juego → efectos ─────────────
function events() {
  const fx = stage.fx;
  for (const e of game.ev.splice(0)) switch (e.t) {
    case 'swing': {
      snd.play(e.heavy ? 'heavy' : Math.random() < 0.5 ? 'swing1' : 'swing2'); if (e.fire) snd.play('fire1');
      const c = e.fire ? TEAL : PALE, f = e.face;
      if (e.id === 'l1') fx.arc(e.x, e.y + 0.2, f, 1.9, -0.9, c, 0.2, 1.0); else if (e.id === 'l2') fx.arc(e.x, e.y + 0.2, f, 2, -1.3, c, 0.2, -0.9);
      else if (e.id === 'h1') fx.arc(e.x, e.y, f, 2.3, -1.0, c, 0.34); else if (e.id === 'h3') { fx.arc(e.x, e.y, f, 2.8, -1.1, TEAL, 0.36, 0.9); fx.arc(e.x, e.y, f, 2.2, -1.2, GOLD, 0.4, -0.5); }
      else if (e.id.startsWith('launch')) { fx.arc(e.x, e.y + 0.6, f, e.id === 'launchX' ? 3.2 : 2.6, -1.2, TEAL, 0.4, 0.2); fx.arc(e.x, e.y + 1.2, f, 2, -0.6, GOLD, 0.45, 0.6); for (let i = 0; i < 46; i++) fx.flame(e.x + (Math.random() - 0.5), e.y - 1 + Math.random() * 3.4, 0.9, 0, 14); snd.play('fire2'); }
      else if (e.id === 'a1' || e.id === 'a2') fx.arc(e.x, e.y, f, 2.1, e.id === 'a1' ? -1 : -1.7, c, 0.18, e.id === 'a1' ? 0.4 : -0.6); else if (e.id === 'a3') { fx.arc(e.x, e.y, f, 2.4, -1.2, TEAL, 0.3, 0.1); fx.arc(e.x, e.y, f, 2.4, 1.6, TEAL, 0.34, 0.1); } else if (e.id === 'ah') fx.arc(e.x, e.y, f, 2.5, -1.1, GOLD, 0.26, 0.9);
      if (e.heavy || e.fire) call(e.name, e.id === 'launchX'); break;
    }
    case 'hit': {
      if (e.light) { fx.burst(e.x, e.y, 4, 4, { col: TEAL, end: GOLD, size: 0.2, life: 0.3 }); if (Math.random() < 0.4) snd.play('hit1', 1.3); break; }
      const c = e.guarded ? COLD : e.fire ? TEAL : GOLD;
      fx.burst(e.x, e.y, e.heavy ? 34 : 16, e.heavy ? 13 : 8, { col: c, end: LAVA, size: 0.24, life: 0.38, grav: 9, z: 0.5 }); fx.p(e.x, e.y, { col: WHITE, end: c, size: e.heavy ? 4.2 : 2.6, life: 0.11, z: 0.6 }); fx.ring(e.x, e.y, e.heavy ? 2 : 1.1, c, 0.22); fx.light(e.x, e.y, e.heavy ? 2 : 1, c);
      stage.addShake(e.heavy ? 0.5 : 0.2); snd.play(e.guarded ? 'block' : e.heavy ? 'hit3' : Math.random() < 0.5 ? 'hit1' : 'hit2'); break;
    }
    case 'launch': flash(0.12); break;
    case 'hook': snd.play('hook'); call('Hilo de Vidrio'); fx.ring(e.x, e.y, 1.6, TEAL, 0.3); break;
    case 'perfect': call('¡Perfecto!', true); snd.play('chime'); fx.ring(e.x, e.y, 3, GOLD, 0.4); break;
    case 'arrive': fx.ring(e.x, e.y, 2, TEAL, 0.25); break;
    case 'ignite': snd.play('fire3'); fx.burst(e.x, e.y, 24, 6, { col: TEAL, size: 0.4 }); break;
    case 'fireEnd': fx.burst(e.x, e.y, 40, 8, { col: TEAL, end: GOLD, size: 0.35 }); break;
    case 'glass': snd.play('chime'); break;
    case 'erupt': for (let i = 0; i < 150; i++) fx.flame(e.x + (Math.random() - 0.5) * (2 + e.k * 0.6), e.y + Math.random() * 1.5, 1.5, (Math.random() - 0.5) * 10, 20 + Math.random() * 46); fx.ring(e.x, e.y + 0.2, 4, TEAL, 0.5, true); fx.light(e.x, e.y + 1, 4); fx.shard(e.x, e.y + 0.3, 14, 9); stage.addShake(0.9); snd.play('boom'); snd.play('slam'); call('Vena Subterránea'); break;
    case 'quake': fx.ring(e.x, e.y + 0.15, 4.5 * e.k, GOLD, 0.45, true); fx.burst(e.x, e.y + 0.2, 34, 9 * e.k, { col: DUST, end: DUST, size: 0.6, life: 0.6, vy: 3 }); fx.shard(e.x, e.y + 0.2, Math.round(10 * e.k), 7); stage.addShake(0.8 * e.k); snd.play('slam'); break;
    case 'dust': fx.burst(e.x, e.y + 0.1, 8, 3, { col: DUST, size: 0.5, life: 0.5 }); break;
    case 'land': fx.burst(e.x, e.y + 0.05, 6, 2.5, { col: DUST, size: 0.4, life: 0.4 }); snd.play('step'); break;
    case 'jump2': fx.ring(e.x, e.y + 0.1, 1.3, TEAL, 0.3, true); fx.burst(e.x, e.y, 14, 4, { col: TEAL, size: 0.25 }); snd.play('swing2', 1.3); break;
    case 'dodge': snd.play('dash', 1.4); break;
    case 'ember': fx.p(e.x, e.y, { vy: 6, life: 0.5, size: 0.7, col: GOLD, end: LAVA }); break;
    case 'puff': case 'splash': fx.burst(e.x, e.y, e.t === 'splash' ? 30 : 12, 7, { col: GOLD, end: LAVA, size: 0.4 }); if (e.t === 'splash') { snd.play('rock'); stage.addShake(0.25); } break;
    case 'spit': snd.play('fire1', 1.4); break;
    case 'foeSwing': snd.play('swing1', 0.8); break;
    case 'alert': if (e.kind === 'coloso') snd.play('growl'); break;
    case 'growl': snd.play('growl', 0.7); break;
    case 'roar': snd.play('roar', 0.7); stage.addShake(1); fx.ring(e.x, e.y, 9, LAVA, 0.7); break;
    case 'phase': toast(e.n === 2 ? 'La tierra se abre' : 'El Horno Menor arde'); break;
    case 'break': call('Guardia rota', true); snd.play('glass1'); fx.ring(e.x, e.y, 3, COLD, 0.4); fx.shard(e.x, e.y, 20); stage.addShake(0.7); break;
    case 'dazed': snd.play('chime'); break;
    case 'parry': snd.play('parry'); call('Parry', true); flash(0.25); fx.ring(e.x, e.y, 2.6, GOLD, 0.35); fx.burst(e.x, e.y, 30, 12, { col: GOLD, end: LAVA }); break;
    case 'block': snd.play('block'); fx.burst(e.x, e.y, 10, 6, { col: COLD }); break;
    case 'hurt': snd.play('hurt'); stage.addShake(0.6); fx.burst(e.x, e.y, 18, 7, { col: LAVA, size: 0.3 }); break;
    case 'death': big('Te apagaste'); snd.play('gong'); break;
    case 'kill': fx.shard(e.x, e.y, 22, 7); fx.burst(e.x, e.y, 34, 7, { col: GOLD, end: LAVA, size: 0.35, life: 0.8 }); snd.play('glass2'); snd.play('die'); break;
    case 'shatter': fx.shard(e.x, e.y, e.n, e.big ? 13 : 8, e.big ? 1.3 : 0.9); fx.ring(e.x, e.y, e.big ? 6 : 2.4, TEAL, 0.5); fx.light(e.x, e.y, 5); if (e.big) { flash(0.7); stage.addShake(1.4); } snd.play('glass1'); snd.play('glass2'); break;
    case 'finish': document.body.classList.add('cine'); snd.play('gong', 1.2); break;
    case 'glassify': snd.play('chime', 0.7); fx.burst(e.x, e.y, 40, 4, { col: TEAL, size: 0.4 }); break;
    case 'fatal': big('Obra Final'); setTimeout(() => document.body.classList.remove('cine'), 700); break;
    case 'super': big('Mil Vitrales'); flash(0.4); snd.play('gong', 1.4); fx.ring(e.x, e.y, 9, TEAL, 0.6); break;
    case 'blink': fx.arc(e.x, e.y, e.face, 2.6, -1 + Math.random(), TEAL, 0.24, Math.random() * 2 - 1); for (let i = 0; i < 22; i++) { const k = i / 22; fx.p(e.x0 + (e.x - e.x0) * k, e.y0 + (e.y - e.y0) * k, { col: TEAL, size: 0.5, life: 0.25 }); } fx.shard(e.x, e.y, 5); break;
    case 'superEnd': fx.shard(e.x, e.y, 110, 15); fx.ring(e.x, e.y, 13, TEAL, 0.7); flash(0.5); stage.addShake(1.4); snd.play('glass2'); snd.play('boom'); break;
    case 'level': big(`Llama nivel ${e.n}`); toast(e.text); snd.play('bell'); fx.burst(game.p.x, game.p.y + 1, 120, 10, { col: TEAL, end: GOLD, size: 0.5, life: 1 }); setTimeout(() => tip(e.n === 2 ? 'Nivel 2: al soltar <b>E</b>, el fuego se vuelve una plataforma de vidrio.' : 'Nivel 3: diriges dos llamas y el vidrio estalla.', 7), 1800); break;
    case 'lantern': toast('Farol encendido'); snd.play('bell'); fx.burst(e.x + 0.8, e.y + 2.6, 50, 5, { col: TEAL, size: 0.4, life: 0.9 }); break;
    case 'fragment': toast(`Recuerdo: ${MEMORIES[e.n][0]}`); snd.play('gem'); fx.burst(e.x, e.y, 50, 6, { col: GOLD, size: 0.35, life: 0.8 }); break;
    case 'echo': $('#echo b').textContent = e.who; $('#echo p').textContent = e.text; on('#echo', 6.5); break;
    case 'tip': tip(e.text); break;
    case 'comboEnd': if (e.n >= 7) call(`${e.n} golpes, ${Math.round(e.dmg)} de daño`, true); break;
    case 'boss': toast('Lo que el Horno desechó'); snd.play('gong', 0.7); break;
    case 'save': localStorage.setItem(KEY, JSON.stringify(game.save)); break;
    case 'win': setTimeout(() => { if (screen === 'play') ending(); }, 3200); break;
    case 'respawn': document.body.classList.remove('cine'); stage.clearViews(); break;
  }
}
const WHITE = new T.Color(1.6, 1.6, 1.5), PALE = new T.Color(0.55, 0.75, 0.78), COLD = new T.Color(0.5, 0.8, 1.2), DUST = new T.Color(0.16, 0.14, 0.12);

// ───────────── HUD ─────────────
let zoneId = -1, shown = -1;
const sx = (s: string, k: number) => { $(s).style.transform = `scaleX(${Math.max(0, Math.min(1, k))})`; };
function hud() {
  const p = game.p, c = game.combo, b = game.boss;
  sx('.hp s', p.hp / 100); sx('.hp u', p.hp / 100); sx('.heat s', p.heat / 100); sx('.en s', p.energy / 100);
  $('.en').classList.toggle('full', p.energy >= 100); $('.heat').classList.toggle('lock', p.heatLock);
  $('#lvl b').textContent = String(game.save.level); $('#modeTag').textContent = game.master ? 'Modo Maestro' : 'Modo Fluido';
  $('#combo').classList.toggle('on', c.n > 1);
  if (c.n !== shown) { shown = c.n; if (c.n > 1) { const n = $('#combo b'); n.textContent = String(c.n); n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop'); $('#rank').textContent = RANKS.find(r => c.n >= r[0])?.[1] ?? ''; } }
  if (c.n) $('#combo small').textContent = `${Math.round(c.dmg)} de daño · ${3 - c.hooks} hilos`;
  const fight = b.state !== 'dormant' && !b.dead; $('#boss').classList.toggle('off', !fight); document.body.classList.toggle('bossy', fight);
  if (fight) { sx('.bh s', b.hp / b.max); sx('.bh u', b.hp / b.max); sx('.bg s', b.guard / b.guardMax); }
  const d = game.targets().find(f => f.state === 'dazed' && Math.abs(f.x - p.x) < 6);
  $('#prompt').textContent = d ? (game.master ? '↓ ↓ + clic derecho: Obra Final' : 'Clic derecho: Obra Final') : '';
  const cur = $('#cur'); cur.style.left = input.mouse.x * 100 + '%'; cur.style.top = input.mouse.y * 100 + '%'; cur.classList.toggle('hot', game.flames.length > 0 || !!game.vein);
  $('#log').style.display = game.training ? '' : 'none';
  const z = game.world.zone(p.x, p.y + 1);
  if (z !== zoneId) { zoneId = z; $('#zone h2').textContent = ZONES[z]; $('#zone p').textContent = ['Donde el mar espera', 'Donde empezó el frío', 'La ciudad de las ventanas', 'Bajo la piel del mundo', 'La puerta del Gran Horno', 'Practica sin límites'][z]; on('#zone', 3.4); }
  snd.zone(z); snd.fire(game.flames.length > 0 || !!game.vein); snd.intensity = fight ? 2 : game.foes.some(f => f.active && !f.dead && !f.dummy && Math.abs(f.x - p.x) < 16) ? 1 : 0;
}

// ───────────── Bucle ─────────────
const STEP = 1 / 120; let last = performance.now(), acc = 0;
export function advance(real: number) {
  let sim = 0;
  if (screen === 'play') { acc += real; const t0 = game.time; while (acc >= STEP) { game.step(STEP); acc -= STEP; } sim = Math.max(0, game.time - t0); events(); hud(); }
  stage.frame(real, sim);
}
function loop(t: number) { const d = Math.min(0.05, (t - last) / 1000); last = t; if (!(window as any).__hold) advance(d); snd.music(); requestAnimationFrame(loop); }
game.start({ cont: readSave(), master }); game.ev = [];
stage.preload(); title(); requestAnimationFrame(loop);
if (import.meta.env.DEV) Object.assign(window, { vitral: { game, stage, input, advance, act } });
void pendingCont;
