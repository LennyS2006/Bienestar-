import { COLA_MAX, CONSTRUIBLES, CUPO_MAX, EDIFICIOS_D, MEJORA, MERCADO, MUROS, RECURSOS_D, TECNICA_IDS, UNIDADES, UNIDAD_IDS, type CostoD } from '../datos/duelo';
import { PASO_D, type Bando, type Duelo, type Orden, type SucesoD } from './duelo';
import type { Conductor } from './duelo_partida';

/**
 * Cambia cada vez que cambian las reglas o los números de un duelo.
 * Dos teléfonos solo juegan juntos si tienen la misma versión: si no, cada uno vería otra partida.
 */
export const VERSION_D = 5;

/** pasos que dura un turno: dos décimas de segundo */
const PASOS = 2;
/** turnos que pasan entre que se da una orden y se cumple, al empezar; después se acomoda sola */
const DEMORA = 3, MINIMA = 2, MAXIMA = 10;
/** cada cuántos turnos se compara que los dos vean lo mismo */
const CADA = 25;
/** segundos que se espera a la otra persona: al empezar, y si se corta en el medio */
const AL_EMPEZAR = 120, EN_JUEGO = 40;
const MAX_ORDENES = 12;
/** Letras que entran en el mensaje de un turno: el servidor no acepta más de seis mil. Lo que no entra va en el turno siguiente. */
const MAX_LETRAS = 5000;

/** Lo que lleva y trae los turnos entre los dos teléfonos. */
export interface Canal {
  /** ¿tiene conexión este teléfono? */
  readonly conectado: boolean;
  /** ¿sigue conectado el otro? */
  readonly otro: boolean;
  /** Empieza a escuchar. También entrega lo que haya llegado antes. */
  escucha(alLlegar: (texto: string) => void, alCerrar: (gana: Bando | -1) => void): void;
  envia(n: number, texto: string): void;
  /** Le deja dicho al otro cómo terminó, cuando no terminó jugando. Con −1, que se anuló o que no llegó a empezar. */
  avisa(gana: Bando | -1): void;
  /** Se va de la sala. Si la partida ya terminó, deja dicho cómo, por si el otro se cortó justo en ese momento. */
  cerrar(gana?: Bando | -1): void;
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e6;
const ent = (v: unknown): v is number => num(v) && Number.isInteger(v);
const de = <T extends string>(l: readonly T[], v: unknown): v is T => l.includes(v as T);

/** Arma la orden de nuevo, solo con lo que corresponde: del otro teléfono puede llegar cualquier cosa. */
export function limpia(q: unknown): Orden | null {
  if (!q || typeof q !== 'object') return null;
  const o = q as Record<string, unknown>, { x, y, a, b, n, e, t, i, r } = o;
  const u = Array.isArray(o.u) && o.u.length > 0 && o.u.length <= CUPO_MAX && o.u.every(ent) ? (o.u as number[]).slice() : null;
  switch (o.o) {
    case 'ir': case 'marchar': return u && num(x) && num(y) ? { o: o.o, u, x, y } : null;
    case 'atacar': return u && ent(a) ? { o: 'atacar', u, a } : null;
    case 'juntar': return u && ent(n) ? { o: 'juntar', u, n } : null;
    case 'oficio': return u && de(RECURSOS_D, r) ? { o: 'oficio', u, r } : null;
    case 'levantar': return u && de(CONSTRUIBLES, t) && ent(x) && ent(y) ? { o: 'levantar', u, t, x, y } : null;
    case 'muralla': return u && de(MUROS, t) && ent(x) && ent(y) && ent(a) && ent(b) ? { o: 'muralla', u, t, x, y, a, b } : null;
    case 'ayudar': return u && ent(e) ? { o: 'ayudar', u, e } : null;
    case 'parar': return u ? { o: 'parar', u } : null;
    case 'explorar': return u ? { o: 'explorar', u } : null;
    case 'subir': return u && ent(b) ? { o: 'subir', u, b } : null;
    case 'bajar': return ent(b) && num(x) && num(y) ? { o: 'bajar', b, x, y } : null;
    case 'crear': return ent(e) && de(UNIDAD_IDS, t) ? { o: 'crear', e, t } : null;
    case 'investigar': return ent(e) && de(TECNICA_IDS, t) ? { o: 'investigar', e, t } : null;
    case 'cambiar': return de(RECURSOS_D, o.de) && de(RECURSOS_D, a) ? { o: 'cambiar', de: o.de, a } : null;
    case 'mejorar': return { o: 'mejorar' };
    case 'sacar': return ent(e) && ent(i) && i >= 0 && i < COLA_MAX ? { o: 'sacar', e, i } : null;
    case 'punto': return ent(e) && num(x) && num(y) ? { o: 'punto', e, x, y, n: ent(n) ? n : 0 } : null;
    case 'derribar': return ent(e) ? { o: 'derribar', e } : null;
    case 'rendirse': return { o: 'rendirse' };
    default: return null;
  }
}

/**
 * Un duelo entre dos teléfonos. Cada uno juega la partida entera por su cuenta y solo se mandan las órdenes,
 * turno por turno. Una orden se cumple unos turnos después de darla, en el mismo momento en los dos.
 * Nadie empieza un turno sin saber qué mandó el otro para ese turno, así que siempre ven lo mismo.
 */
export class PartidaLinea implements Conductor {
  parte = 0;
  pausa = true;
  espera: string | null = null;
  demora = DEMORA;
  /** Una orden que parecía posible no se pudo cumplir un momento después. */
  alFallar: ((no: string) => void) | null = null;

  private acum = 0;
  private turno = 0;
  private k = 0;
  private abierto = -1;
  /** el próximo turno del que todavía no mandé nada */
  private mande = DEMORA;
  private pendientes: Orden[] = [];
  private readonly mios = new Map<number, Orden[]>();
  private readonly suyos = new Map<number, Orden[]>();
  private readonly huellas: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  private huella: [number, number] = [0, 0];
  private quieto = 0;
  private llego = false;
  /** con cuántos turnos de sobra llegó el mensaje más justo, desde el turno `desde` */
  private holgura = 99;
  private desde = 0;
  private cambio = 0;

  constructor(readonly d: Duelo, readonly yo: Bando, private readonly canal: Canal) {
    canal.escucha((t) => this.llega(t), (gana) => { if (!d.fin) d.termina(gana, gana < 0 && this.llego ? 'desfase' : 'abandono'); });
  }

  private get rival(): Bando { return this.yo ? 0 : 1; }

  avanza(ms: number): SucesoD[] {
    const { d } = this, l: SucesoD[] = [];
    if (this.pausa) return l;
    if (d.fin) { this.espera = null; this.parte = 1; return d.paso(); }
    this.acum = Math.min(this.acum + ms / 1000, PASO_D * 6);
    while (this.acum >= PASO_D && !d.fin) {
      if (this.k === 0 && !this.abre()) { this.aguarda(ms / 1000); break; }
      this.acum -= PASO_D;
      for (const s of d.paso()) l.push(s);
      if (++this.k === PASOS) { this.k = 0; this.turno++; }
    }
    this.parte = d.fin ? 1 : Math.min(1, this.acum / PASO_D);
    return l;
  }

  /** Empieza un turno: manda lo que se cumplirá más adelante y cumple lo que toca ahora. */
  private abre(): boolean {
    const { d, yo, turno } = this;
    if (this.abierto !== turno) {
      this.abierto = turno;
      if (turno && turno % CADA === 0) { this.huella = [turno, d.huella()]; this.compara(yo, ...this.huella); if (d.fin) return true; }
      while (this.mande <= turno + this.demora) this.despacha();
    }
    if (turno >= DEMORA && !this.suyos.has(turno)) return false;
    this.quieto = 0;
    this.espera = null;
    for (const j of [0, 1] as Bando[]) for (const o of (j === yo ? this.mios : this.suyos).get(turno) ?? []) { const no = d.ordenar(j, o); if (no && j === yo) this.alFallar?.(no); }
    this.mios.delete(turno);
    this.suyos.delete(turno);
    return true;
  }

  private despacha(): void {
    let van = 0;
    for (let l = 0; van < Math.min(MAX_ORDENES, this.pendientes.length); van++) { l += JSON.stringify(this.pendientes[van]).length + 1; if (van && l > MAX_LETRAS) break; }
    const n = this.mande++, texto = JSON.stringify([n, this.pista(), ...this.huella, ...this.pendientes.splice(0, van)]);
    // lo mío también se lee del mensaje: así los dos teléfonos cumplen exactamente lo mismo
    this.mios.set(n, this.ordenes(JSON.parse(texto) as unknown[]));
    this.canal.envia(n, texto);
  }

  private ordenes(q: unknown[]): Orden[] { return q.slice(4, 4 + MAX_ORDENES).map(limpia).filter((o): o is Orden => o !== null); }

  /** Le dice al otro si sus mensajes llegan justos (1) o con tiempo de sobra (2). */
  private pista(): number {
    if (!this.llego || this.turno < 10) return 0;
    const q = this.holgura < 0 ? 1 : this.turno - this.desde < 40 ? -1 : this.holgura >= 3 ? 2 : 0;
    if (q < 0) return 0;
    this.holgura = 99;
    this.desde = this.turno;
    return q;
  }

  private llega(texto: string): void {
    let q: unknown;
    try { q = JSON.parse(texto); } catch { return; }
    if (!Array.isArray(q) || !ent(q[0])) return;
    const n = q[0], { turno } = this;
    // repetido, o de otra época
    if (n < Math.max(DEMORA, turno) || n > turno + MAXIMA * 3 || this.suyos.has(n)) return;
    this.suyos.set(n, this.ordenes(q));
    this.llego = true;
    this.holgura = Math.min(this.holgura, n - turno);
    if (q[1] === 1 && turno - this.cambio > 8) { this.demora = Math.min(MAXIMA, this.demora + 1); this.cambio = turno; }
    if (q[1] === 2 && turno - this.cambio > 50) { this.demora = Math.max(MINIMA, this.demora - 1); this.cambio = turno; }
    if (ent(q[2]) && q[2] > 0 && typeof q[3] === 'number') this.compara(this.rival, q[2], q[3]);
  }

  /** Si los dos teléfonos no ven lo mismo no hay partida que valga: se anula. */
  private compara(j: Bando, n: number, h: number): void {
    const [a, b] = this.huellas, mia = (j ? b : a), suya = (j ? a : b).get(n);
    if (mia.has(n)) return;
    mia.set(n, h);
    if (suya !== undefined && suya !== h && !this.d.fin) { this.d.termina(-1, 'desfase'); this.canal.avisa(-1); }
    for (const m of [a, b]) for (const k of m.keys()) if (k < n - CADA * 4) m.delete(k);
  }

  /** Falta lo que mandó el otro para este turno: se espera quieto. */
  private aguarda(seg: number): void {
    const { canal, d } = this, tope = this.llego ? EN_JUEGO : AL_EMPEZAR;
    this.acum = PASO_D;
    // al volver de otra aplicación puede venir un salto grande de tiempo: no cuenta entero
    this.quieto += Math.min(seg, 0.5);
    if (this.llego) this.holgura = -1;
    const falta = Math.ceil(tope - this.quieto);
    if (this.quieto > 0.8) this.espera = !canal.conectado ? `Sin conexión. Se corta en ${falta}` : !this.llego ? 'Esperando a que entre la otra persona…' : canal.otro ? (this.quieto > 6 ? `Esperando al rival… ${falta}` : 'Esperando al rival…') : `El rival perdió la conexión. Si no vuelve en ${falta}, ganas`;
    if (falta > 0) return;
    // si nunca llegó a entrar no gana nadie
    const gana = canal.conectado ? this.yo : this.rival;
    d.termina(this.llego ? gana : -1, 'abandono');
    if (canal.conectado) canal.avisa(gana);
  }

  manda(q: Orden): string | null {
    const { d, canal } = this;
    if (d.fin) return 'El duelo ya terminó';
    if (q.o === 'rendirse' && this.espera) { d.termina(this.rival, 'rendicion'); canal.avisa(this.rival); return null; }
    const corto = (v: number) => Math.round(v * 100) / 100;
    const o = limpia('x' in q ? { ...q, x: corto(q.x), y: corto(q.y) } : q);
    if (!o) return 'No hay nadie para mandar';
    const no = this.porQueNo(o);
    if (!no) this.pendientes.push(o);
    return no;
  }

  private costo(o: Orden): CostoD {
    switch (o.o) {
      case 'levantar': return EDIFICIOS_D[o.t].costo;
      case 'muralla': { const { costo } = EDIFICIOS_D[o.t], n = this.d.tramos(this.yo, o.t, o.x, o.y, o.a, o.b).length; return Object.fromEntries(RECURSOS_D.filter((r) => costo[r]).map((r) => [r, Math.min(costo[r]! * n, Math.max(0, this.d.aldeas[this.yo].rec[r]))])); }
      case 'crear': return UNIDADES[o.t].costo;
      case 'mejorar': return MEJORA.costo;
      case 'investigar': return this.d.siguienteDe(this.yo, o.t)?.costo ?? {};
      case 'cambiar': return { [o.de]: MERCADO.lote };
      default: return {};
    }
  }

  /** ¿Se podrá? Cuenta también lo que ya se pidió y todavía no se cumplió. */
  private porQueNo(o: Orden): string | null {
    const { d, yo } = this, { rec } = d.aldeas[yo], van = [...[...this.mios.values()].flat(), ...this.pendientes], gasto = van.map((q) => this.costo(q));
    const suma = (k: 1 | -1) => { for (const c of gasto) for (const r of RECURSOS_D) rec[r] += k * (c[r] ?? 0); };
    suma(-1);
    try {
      if (o.o === 'levantar') return d.porQueNoLevantar(yo, o.t) ?? (d.cabe(yo, o.t, o.x, o.y) ? null : 'Ahí no entra');
      if (o.o === 'muralla') return d.porQueNoMuralla(yo, o.t, o.x, o.y, o.a, o.b);
      if (o.o === 'mejorar') return van.some((q) => q.o === 'mejorar') ? 'Ya se está mejorando' : d.porQueNoMejorar(yo);
      if (o.o === 'cambiar') return d.porQueNoCambiar(yo, o.de, o.a);
      if (o.o === 'crear' || o.o === 'investigar') {
        const e = d.edificio(o.e);
        if (!e) return 'Todavía no se puede';
        if (o.o === 'investigar' && van.some((q) => q.o === 'investigar' && q.t === o.t)) return 'Ya se está haciendo';
        return (o.o === 'crear' ? d.porQueNoCrear(yo, e, o.t) : d.porQueNoInvestigar(yo, e, o.t)) ?? (e.cola.length + van.filter((q) => (q.o === 'crear' || q.o === 'investigar') && q.e === o.e).length >= COLA_MAX ? 'Ya hay cinco en la fila' : null);
      }
      return null;
    } finally { suma(1); }
  }

  cerrar(): void { this.canal.cerrar(this.d.fin?.gana); }
}
