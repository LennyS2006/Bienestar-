/** Las salas de los duelos en línea, sobre Firebase Realtime Database. Se carga aparte, recién al buscar con quién jugar. */
import {
  connectDatabaseEmulator, getDatabase, goOffline, goOnline, onChildAdded, onChildChanged, onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set, type Database, type Unsubscribe,
} from 'firebase/database';
import type { Bando } from '../nucleo/duelo';
import { VERSION_D, type Canal } from '../nucleo/duelo_linea';
import type { NombreAldea } from '../nucleo/tipos';
import { FIREBASE } from './config';
import { EMULADOR, laApp } from './firebase';

export interface Ficha { uid: string; nombre: NombreAldea; nivel: number }
/** Una partida acordada: los dos parten de la misma semilla. Quien abrió la sala es el bando 0. */
export interface Sala { id: string; yo: Bando; semilla: number; otro: Ficha; canal: Canal }

type Problema = 'no_existe' | 'llena' | 'version' | 'propia' | 'sin_red';
const problema = (q: Problema) => Object.assign(new Error(q), { code: `sala/${q}` });

/** Cada mensaje ocupa un lugar de una rueda: la sala no crece aunque la partida sea larga. */
const RUEDA = 32;
/** milésimas que un lugar en la espera se considera ocupado, y que dura un código */
const FRESCO = 40_000, VENCE = 30 * 60_000;
// sin letras ni números que se confundan
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LARGO_CODIGO = 5;
const clave = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) => LETRAS[x % LETRAS.length]).join('');
const nada = () => {};

// ------------------------------------------------------------ conexión

let db: Database | null = null, usos = 0, desfase = 0;

/** El plan gratis deja cien teléfonos conectados a la vez: solo se conecta quien busca o juega. */
function tomar(): void {
  usos++;
  if (db) { goOnline(db); return; }
  db = getDatabase(laApp(), EMULADOR ? 'https://demo-barro-default-rtdb.firebaseio.com' : FIREBASE.databaseURL);
  if (EMULADOR) connectDatabaseEmulator(db, EMULADOR, 9000);
  onValue(ref(db, '.info/serverTimeOffset'), (s) => { desfase = Number(s.val()) || 0; });
}
function soltar(): void {
  usos--;
  setTimeout(() => { if (!usos && db) goOffline(db); }, 1500);
}
const en = (ruta: string) => ref(db!, ruta);
const ahora = () => Date.now() + desfase;

/** Sin conexión, Firebase espera para siempre: acá no. */
function conTope<T>(p: Promise<T>, ms = 12_000): Promise<T> {
  return new Promise((bien, mal) => { const t = setTimeout(() => mal(problema('sin_red')), ms); p.then((v) => { clearTimeout(t); bien(v); }, (e) => { clearTimeout(t); if (e && !e.code && /permission/i.test(e.message)) e.code = 'PERMISSION_DENIED'; mal(e); }); });
}
const leer = (ruta: string) => conTope(new Promise<unknown>((bien, mal) => { onValue(en(ruta), (s) => bien(s.val()), mal, { onlyOnce: true }); }));

const ficha = (f: Ficha) => ({ uid: f.uid, nombre: [f.nombre[0], f.nombre[1]], nivel: f.nivel });
/** Lee los datos de la otra persona sin confiar en que vengan bien. */
function deFicha(v: unknown): Ficha | null {
  const f = v as Partial<Ficha> | null, n = f?.nombre, bien = (x: unknown, tope: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= tope;
  return f && typeof f.uid === 'string' && n && bien(n[0], 99) && bien(n[1], 99) ? { uid: f.uid, nombre: [n[0], n[1]], nivel: bien(f.nivel, 500) ? f.nivel! : 1 } : null;
}

// ------------------------------------------------------------ la partida

function canal(id: string, yo: Bando): Canal {
  const base = `salas/${id}`, rival: Bando = yo ? 0 : 1, bajas: Unsubscribe[] = [], ida = en(`${base}/ida/${yo}`);
  let conectado = true, otro = true, cerrado = false, dicho = false, vino = false;
  return {
    get conectado() { return conectado; },
    get otro() { return otro; },
    escucha(alLlegar, alCerrar) {
      const suyos = en(`${base}/m/${rival}`), llega = (s: { val(): unknown }) => { const v = s.val(); if (typeof v === 'string') { vino = true; alLlegar(v); } };
      bajas.push(onChildAdded(suyos, llega, nada), onChildChanged(suyos, llega, nada));
      bajas.push(onValue(en('.info/connected'), (s) => {
        conectado = s.val() === true;
        // si se corta, la base le avisa al otro; al volver se borra el aviso
        if (conectado && !cerrado) void onDisconnect(ida).set(serverTimestamp()).then(() => { if (!cerrado) return set(ida, null); }).catch(nada);
      }));
      bajas.push(onValue(en(`${base}/ida/${rival}`), (s) => { otro = !s.exists(); }, nada));
      bajas.push(onValue(en(`${base}/fin`), (s) => { const v = s.val(); if (v !== -1 && v !== 0 && v !== 1) return; dicho = true; alCerrar(v); }, nada));
      // si la sala ya no está, el otro terminó mientras este teléfono no miraba. Si nunca mandó nada, se arrepintió antes de empezar
      let hubo = false;
      bajas.push(onValue(en(`${base}/a/uid`), (s) => { if (s.exists()) hubo = true; else if (hubo) alCerrar(vino ? rival : -1); }, nada));
    },
    envia(n, texto) { void set(en(`${base}/m/${yo}/${n % RUEDA}`), texto).catch(nada); },
    avisa(gana) { dicho = true; void set(en(`${base}/fin`), gana).catch(nada); },
    cerrar(gana) {
      if (cerrado) return;
      cerrado = true;
      if (gana !== undefined && !dicho) this.avisa(gana);
      for (const b of bajas) b();
      void onDisconnect(ida).cancel().catch(nada);
      void set(ida, serverTimestamp()).catch(nada);
      // el otro puede venir un poco atrás: se le deja tiempo para leer lo último. Si antes se cierra la app, la borra la base
      void onDisconnect(en(base)).remove().catch(nada);
      setTimeout(() => { void remove(en(base)).catch(nada).finally(soltar); }, 9000);
    },
  };
}

// ------------------------------------------------------------ encontrarse

/** De la semilla salen el mapa y todo lo que tiene adentro. */
export const semillaNueva = (): number => crypto.getRandomValues(new Uint32Array(1))[0];

/** Una sala abierta, esperando que entre alguien. */
class Abierta {
  perdida = false;
  private baja: Unsubscribe | null = null;
  private listo = false;

  constructor(readonly id: string, private readonly yo: Ficha, private readonly alEntrar: (s: Sala) => void, readonly semilla = semillaNueva()) {}

  /** La `pasajera` se borra sola si se corta la conexión. La de un código no: quien invita suele salir a mandar el mensaje. */
  async abrir(pasajera: boolean): Promise<void> {
    const r = en(`salas/${this.id}`);
    await conTope(set(r, { v: VERSION_D, semilla: this.semilla, cuando: serverTimestamp(), a: ficha(this.yo) }));
    if (pasajera) void onDisconnect(r).remove().catch(nada);
    if (this.listo) return;
    this.baja = onValue(r, (s) => {
      if (this.listo) return;
      if (!s.exists()) { this.perdida = true; this.suelta(); return; }
      const otro = deFicha(s.child('b').val());
      if (!otro) return;
      this.suelta();
      void onDisconnect(r).cancel().catch(nada);
      tomar();
      this.alEntrar({ id: this.id, yo: 0, semilla: this.semilla, otro, canal: canal(this.id, 0) });
    }, nada);
    if (this.listo) this.baja();
  }

  private suelta(): void { this.listo = true; this.baja?.(); }

  async borrar(): Promise<void> {
    this.suelta();
    const r = en(`salas/${this.id}`);
    void onDisconnect(r).cancel().catch(nada);
    await conTope(remove(r)).catch(nada);
  }
}

/** Entra a la sala de otra persona. */
async function ocupar(yo: Ficha, id: string): Promise<Sala> {
  let s: { v?: unknown; semilla?: unknown; cuando?: unknown; a?: unknown } | null;
  // si ya hay dos jugando, la base ni siquiera la muestra
  try { s = await leer(`salas/${id}`) as typeof s; } catch (e) { throw (e as { code?: string }).code === 'sala/sin_red' ? e : problema('llena'); }
  const otro = deFicha(s?.a);
  if (!s || !otro || !Number.isInteger(s.semilla) || Number(s.cuando) < ahora() - VENCE) throw problema('no_existe');
  if (otro.uid === yo.uid) throw problema('propia');
  if (s.v !== VERSION_D) throw problema('version');
  try { await conTope(set(en(`salas/${id}/b`), ficha(yo))); } catch (e) { throw (e as { code?: string }).code === 'sala/sin_red' ? e : problema('llena'); }
  tomar();
  return { id, yo: 1, semilla: s.semilla as number, otro, canal: canal(id, 1) };
}

/** Hay un solo lugar de espera. Si hay alguien, se lo lleva y devuelve su sala; si no, deja la propia. */
async function lugar(sala: string, uid: string): Promise<string | null> {
  let presa: string | null = null;
  await conTope(runTransaction(en(`espera/v${VERSION_D}`), (q: { sala?: unknown; uid?: unknown; cuando?: unknown } | null) => {
    presa = null;
    if (q && q.uid !== uid && typeof q.sala === 'string' && Number(q.cuando) > ahora() - FRESCO) { presa = q.sala; return null; }
    return { sala, uid, cuando: serverTimestamp() };
  }, { applyLocally: false }));
  return presa;
}

/** Deja libre el lugar de espera, si todavía es de esta sala. */
const liberar = (sala: string) => { void runTransaction(en(`espera/v${VERSION_D}`), (q: { sala?: unknown } | null) => (!q || q.sala === sala ? null : undefined), { applyLocally: false }).catch(nada); };

/** Busca a cualquiera que también esté buscando. Devuelve cómo dejar de buscar. */
export function buscar(yo: Ficha, alEncontrar: (s: Sala) => void, alFallar: (e: unknown) => void): () => void {
  let vivo = true, mia: Abierta | null = null, tic = 0, fallas = 0;
  tomar();
  const listo = (s: Sala) => { if (!vivo) { s.canal.cerrar(); return; } vivo = false; clearTimeout(tic); if (s.yo === 0) liberar(s.id); soltar(); alEncontrar(s); };
  const vuelta = async () => {
    let espera = 8000;
    try {
      if (!mia || mia.perdida) { mia = new Abierta(clave(9), yo, listo); await mia.abrir(true); }
      const presa = vivo ? await lugar(mia.id, yo.uid) : null;
      if (presa && vivo) {
        await mia.borrar();
        mia = null;
        espera = 200;
        if (vivo) listo(await ocupar(yo, presa));
      }
      fallas = 0;
    } catch (e) {
      // la persona se fue justo: se sigue buscando. Si es otra cosa, dos veces seguidas, se avisa
      if (!String((e as { code?: string }).code).startsWith('sala/') || (e as { code?: string }).code === 'sala/sin_red') { if (++fallas > 1) { if (vivo) { dejar(); alFallar(e); } return; } espera = 1500; }
    }
    if (vivo) tic = window.setTimeout(() => void vuelta(), espera);
  };
  const dejar = () => {
    if (!vivo) return;
    vivo = false;
    clearTimeout(tic);
    if (mia) liberar(mia.id);
    void (mia?.borrar() ?? Promise.resolve()).finally(soltar);
  };
  void vuelta();
  return dejar;
}

/** Abre una sala con un código corto para pasarle a alguien. */
export async function invitar(yo: Ficha, alEntrar: (s: Sala) => void, semilla = semillaNueva()): Promise<{ codigo: string; dejar: () => void }> {
  tomar();
  for (let i = 0; ; i++) {
    const codigo = clave(LARGO_CODIGO);
    let vivo = true;
    const a = new Abierta(codigo, yo, (s) => { if (!vivo) { s.canal.cerrar(); return; } vivo = false; soltar(); alEntrar(s); }, semilla);
    try {
      await a.abrir(false);
      return { codigo, dejar: () => { if (!vivo) return; vivo = false; void a.borrar().finally(soltar); } };
    } catch (e) {
      // podía estar ocupado ese código: se prueba con otro
      if (i >= 2 || (e as { code?: string }).code === 'sala/sin_red') { void a.borrar().finally(soltar); throw e; }
    }
  }
}

/** Entra con el código que pasó otra persona. */
export async function conCodigo(yo: Ficha, codigo: string): Promise<Sala> {
  tomar();
  try { return await ocupar(yo, codigo.trim().toUpperCase()); } finally { soltar(); }
}
