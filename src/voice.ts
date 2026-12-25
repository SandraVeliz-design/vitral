import { Howler } from 'howler';

/** Gritos: primero los archivos de la carpeta `voz`, encima los que se grabaron en este navegador (IndexedDB) y, si no hay, una voz sintética provisional. */
const FILES = import.meta.glob('../voz/*.{wav,mp3,ogg,m4a,aac,opus,webm}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const SLOTS: { id: string; name: string; when: string }[] = [
  { id: 'super', name: 'Wisinganza', when: 'Súper combo final' },
  { id: 'launch', name: 'Kiti Anki', when: 'Colmillo Solar, al elevar' },
  { id: 'dance', name: 'Arismandi', when: 'Danza de garras, tecla 3' },
  { id: 'wall', name: 'Ramas', when: 'Muro de vidrio, tecla 1' },
  { id: 'storm', name: 'Treinta Brasas', when: 'Remate de la cadena larga' },
  { id: 'storm60', name: 'Sesenta Brasas', when: 'La cadena larga con la energía llena' },
  { id: 'giant', name: 'Puño', when: 'Brazo gigante, cargar clic derecho' },
  { id: 'frost', name: 'Escarcha', when: 'Congelar, tecla 2' },
  { id: 'vortex', name: 'Torbellino', when: 'Remolino, tecla 4' },
  { id: 'blade', name: 'Cuchilla', when: 'Corte en tres, tecla 5' },
  { id: 'moon', name: 'Luna', when: 'Corte de 360 grados, mantener clic izquierdo' },
  { id: 'heavy', name: 'Golpe fuerte', when: 'Remates de combo con fuego' },
  { id: 'hook', name: 'Hilo', when: 'Al lanzarte al rival' },
  { id: 'finish', name: 'Obra Final', when: 'Remate al aturdido' },
  { id: 'rage', name: 'Furia', when: 'Grito al quedar con poca vida' },
  { id: 'hurt', name: 'Dolor', when: 'Al recibir un golpe' },
];
const MAX = 6, SPOKEN = ['super', 'launch', 'dance', 'wall', 'storm', 'storm60'];

export class Voice {
  private clips = new Map<string, { buf: AudioBuffer; from: number; gain: number }>(); private last = 0; private src: AudioBufferSourceNode | null = null;
  private db() { return new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('vitral-voz', 1); r.onupgradeneeded = () => r.result.createObjectStore('voz'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
  private async store<X>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<X>) { const db = await this.db(); try { return await new Promise<X>((ok, no) => { const r = f(db.transaction('voz', mode).objectStore('voz')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } finally { db.close(); } }
  async load() {
    for (const [f, url] of Object.entries(FILES)) { const n = slug(f.split('/').pop()!.replace(/\.[^.]+$/, '')), s = SLOTS.find(q => n.startsWith(slug(q.name))); if (s) try { await this.decode(s.id, await (await fetch(url)).arrayBuffer()); } catch (e) { console.warn('voz', f, e); } else console.warn('voz: nombre sin ataque', f); }
    for (const s of SLOTS) try { const b = await this.store<ArrayBuffer | undefined>('readonly', o => o.get(s.id)); if (b) await this.decode(s.id, b); } catch (e) { console.warn('voz', s.id, e); }
  }
  /** Voz del sistema mientras no haya grabación. Solo voces locales: el texto no sale del equipo. */
  private speak(id: string) {
    const s = SLOTS.find(q => q.id === id); if (!s || !SPOKEN.includes(id) || !('speechSynthesis' in window) || (Howler as any)._muted) return; const v = speechSynthesis.getVoices().filter(q => q.localService && q.lang.startsWith('es')); if (!v.length) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`¡${s.name}!`); u.voice = v.find(q => /pablo|raul|jorge|male/i.test(q.name)) ?? v[0]; u.lang = u.voice.lang; u.pitch = 0.45; u.rate = 1.25; speechSynthesis.speak(u);
  }
  /** Recorta el silencio inicial y nivela el volumen para que el grito caiga justo con el golpe. */
  private async decode(id: string, data: ArrayBuffer) {
    const buf = await Howler.ctx.decodeAudioData(data.slice(0)), d = buf.getChannelData(0); let peak = 0; for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i])); if (peak < 0.005) throw new Error('silencio');
    let i = 0; while (i < d.length && Math.abs(d[i]) < peak * 0.12) i++; this.clips.set(id, { buf, from: Math.max(0, i / buf.sampleRate - 0.02), gain: Math.min(8, 0.9 / peak) });
  }
  has(id: string) { return this.clips.has(id); }
  say(id: string, force = false) {
    const c = this.clips.get(id), n = performance.now(); if (!force && n - this.last < 700) return; if (!c) { if (SPOKEN.includes(id)) { this.last = n; this.speak(id); } return; } this.last = n; const x = Howler.ctx; try { this.src?.stop(); } catch { /* ya terminó */ }
    const s = x.createBufferSource(), g = x.createGain(); s.buffer = c.buf; g.gain.value = c.gain; s.connect(g).connect(Howler.masterGain); s.start(0, c.from, MAX); this.src = s;
  }
}
