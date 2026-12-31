import {
  AL_EMPEZAR, ALDEANOS_AL_EMPEZAR, CARGA, CARGA_BARCA, COLA_MAX, CUPO_MAX, EDIFICIOS_D, MAPAS_D, MEJORA, MERCADO, NODOS, RECURSOS_D, RITMO, SUMA, TECNICAS, TECNICA_IDS, TRAMOS_MAX, UNIDADES, esTecnica, esTropa,
  type CostoD, type DatosEdificio, type DatosUnidad, type EdificioId, type NodoId, type RecursoD, type TecnicaId, type UnidadId,
} from '../datos/duelo';
import { CENTROS_D, LADO_D, MapaDuelo } from './duelo_mapa';
import type { FinDuelo } from './juego';
import { A_LA_VISTA, SIN_VER, Vista } from './duelo_vista';

/** Cada cuánto avanza el duelo, en segundos. */
export const PASO_D = 0.1;
export type Bando = 0 | 1;
type P = [number, number];

/** Lo que puede pedir quien juega. Son solo datos: así viajan igual por la red. */
export type Orden =
  /** «ir» obedece y nada más; «marchar» va peleando con lo que encuentre */
  | { o: 'ir' | 'marchar'; u: number[]; x: number; y: number }
  | { o: 'atacar'; u: number[]; a: number }
  | { o: 'juntar'; u: number[]; n: number }
  | { o: 'oficio'; u: number[]; r: RecursoD }
  | { o: 'levantar'; u: number[]; t: EdificioId; x: number; y: number }
  /** un muro de una esquina a la otra: derecho o en ele */
  | { o: 'muralla'; u: number[]; t: EdificioId; x: number; y: number; a: number; b: number }
  | { o: 'ayudar'; u: number[]; e: number }
  | { o: 'parar'; u: number[] }
  | { o: 'explorar'; u: number[] }
  /** gente que sube a una barcaza, y la barcaza que la deja en otra costa */
  | { o: 'subir'; u: number[]; b: number }
  | { o: 'bajar'; b: number; x: number; y: number }
  | { o: 'crear'; e: number; t: UnidadId }
  | { o: 'investigar'; e: number; t: TecnicaId }
  | { o: 'cambiar'; de: RecursoD; a: RecursoD }
  | { o: 'mejorar' }
  | { o: 'sacar'; e: number; i: number }
  | { o: 'punto'; e: number; x: number; y: number; n?: number }
  | { o: 'derribar'; e: number }
  | { o: 'rendirse' };

type Tarea =
  | { h: 'nada' }
  | { h: 'ir' | 'marchar'; x: number; y: number }
  | { h: 'atacar'; a: number }
  /** `n` es un nodo o una huerta; `f` dice en qué anda: yendo, juntando o llevando */
  | { h: 'juntar'; n: number; r: RecursoD; f: 'va' | 'junta' | 'lleva'; a: number }
  | { h: 'obra'; e: number; cerca: boolean; n: number }
  /** le pegaron: corre a la Gran Tinaja y vuelve al trabajo cuando pasa el susto */
  | { h: 'huir'; hasta: number }
  /** `c` es la casilla que va a descubrir */
  | { h: 'explorar'; c: number }
  | { h: 'subir'; b: number }
  /** `q` y `m` son las casillas de tierra y de agua donde se arrima; `x`, `y`, adónde va la gente después; `n`, cuántas veces buscó otro lugar */
  | { h: 'bajar'; x: number; y: number; q: number; m: number; n: number };

export interface Unidad {
  k: 'u'; id: number; j: Bando; t: UnidadId; d: DatosUnidad;
  x: number; y: number;
  /** dónde estaba en el paso anterior, para dibujar el movimiento parejo */
  ax: number; ay: number;
  /** hacia dónde mira */
  mx: number; my: number;
  vida: number;
  /** toda la vida que puede tener: sube con las corazas */
  max: number;
  /** el pedazo de tierra o de agua donde está: no puede salir de ahí por su cuenta */
  reg: number;
  tarea: Tarea;
  /** en qué estaba antes de que la mandaran a construir */
  antes: Tarea | null;
  via: P[]; iv: number;
  carga: number; de: RecursoD | null;
  reloj: number;
  /** segundos desde que empezó a dar un golpe, o −1 */
  gesto: number; pego: boolean;
  foco: number; piensa: number;
  /** lo que está rompiendo para abrirse paso, o 0 */
  rompe: number;
  /** la mandaron a atacar: cuando termina con uno busca al siguiente, y también rompe casas */
  bravo: boolean;
  /** todavía nadie le dio una orden: si le tira una torre se aparta. Una vez que la mandan a un lugar, ahí se queda */
  nueva: boolean;
  /** a quién no pudo alcanzar, y hasta cuándo no lo vuelve a intentar */
  nolo: number; nohasta: number;
  /** de dónde salió a perseguir a alguien */
  cx: number; cy: number;
  /** casilla que tiene tomada para trabajar, o −1 */
  puesto: number;
  junta: number; atasco: number;
  /** Desde dónde y hace cuántos pasos que camina sin avanzar. */
  px: number; py: number; quieto: number;
  anda: boolean; trabaja: boolean;
  /** la gente que lleva una barcaza */
  dentro: Unidad[];
}

export interface EnCola { t: UnidadId | 'mejora' | TecnicaId; falta: number; de: number; va: boolean }
export interface Edificio {
  k: 'e'; id: number; j: Bando; t: EdificioId; d: DatosEdificio;
  /** el medio, y la casilla de la esquina */
  x: number; y: number; x0: number; y0: number;
  vida: number; max: number;
  /** de 0 a 1; en 1 está terminado */
  avance: number;
  cola: EnCola[];
  /** adónde va la gente que sale de acá */
  punto: { x: number; y: number; n: number } | null;
  reloj: number;
  /** quién trabaja la huerta */
  granjero: number;
  /** ¿ya lo vio la otra aldea? */
  visto: boolean;
  /** ¿Ya cierra el paso? Un muro, recién cuando está terminado o si se puso en lugar de otro. */
  firme: boolean;
}
export interface Nodo { k: 'n'; id: number; t: NodoId; x: number; y: number; c: number; queda: number; total: number; dib: number }
export interface TiroD { de: number; a: number; j: Bando; clase: 'flecha' | 'olla' | 'fuego' | 'roca'; x0: number; y0: number; x: number; y: number; t: number; dura: number; dano: number; d: DatosUnidad | null; alto: boolean }

export type SucesoD =
  | { s: 'golpe'; u: Unidad; a: Unidad | Edificio }
  | { s: 'tiro'; t: TiroD }
  | { s: 'llega'; t: TiroD }
  | { s: 'cae'; u: Unidad }
  | { s: 'derrumbe'; e: Edificio }
  | { s: 'entrega'; u: Unidad; r: RecursoD; n: number }
  | { s: 'nace'; u: Unidad }
  | { s: 'cimiento'; e: Edificio }
  /** un tramo de muro que deja su lugar a otro mejor o a una puerta */
  | { s: 'cambia'; e: Edificio }
  | { s: 'hecho'; e: Edificio }
  | { s: 'mejora'; j: Bando }
  | { s: 'tecnica'; j: Bando; t: TecnicaId; n: number }
  | { s: 'cambio'; j: Bando; de: RecursoD; a: RecursoD; n: number }
  | { s: 'agotado'; n: Nodo }
  | { s: 'alarma'; j: Bando; x: number; y: number }
  /** a alguien se le terminó lo que juntaba y no hay más cerca; o no tiene dónde dejarlo */
  | { s: 'sin'; j: Bando; r: RecursoD; donde: boolean; mar: boolean; cerrado: boolean }
  | { s: 'lleno'; j: Bando }
  /** vio por primera vez algo de la otra aldea */
  | { s: 'encuentra'; j: Bando; e: Edificio }
  /** ya no le queda nada por descubrir caminando */
  | { s: 'explorado'; j: Bando }
  /** no hay forma de acercarse a quien tenía que atacar */
  | { s: 'lejos'; j: Bando }
  | { s: 'sube' | 'baja'; u: Unidad; b: Unidad }
  | { s: 'fin' };

export interface CuentaD { junto: Record<RecursoD, number>; creados: number; caidos: number; bajas: number; derribados: number; obras: number }
interface Aldea {
  rec: Record<RecursoD, number>; mejora: boolean;
  /** cuánto vale cada recurso en su mercado */
  precio: Record<RecursoD, number>;
  tec: Record<TecnicaId, number>;
  cuenta: CuentaD; alarma: number; aviso: number;
}

const L = LADO_D, N = L * L;
const celda = (x: number, y: number) => (x < 0 || y < 0 || x >= L || y >= L ? -1 : Math.floor(y) * L + Math.floor(x));
/** el medio de una casilla */
const medio = (c: number): P => [(c % L) + 0.5, Math.floor(c / L) + 0.5];
const dist = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
/** casillas en orden de cercanía al (0, 0), para repartir a la gente que marcha junta */
/** Un pedazo de tierra con menos casillas que estas, rodeado de cosas macizas, es un hueco. */
const HUECO = 40;
const VECINAS: P[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const RUEDA: P[] = [];
for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) RUEDA.push([x, y]);
RUEDA.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1] || a[1] - b[1] || a[0] - b[0]);
const GOLPE = 0.25, GESTO = 0.6;
/** cada cuántos pasos se vuelve a mirar el mapa, y cada cuántos se acomodan los precios del mercado */
const OTEAR = 5, ACOMODAR = 100;
/** quienes van y vienen trabajando no se estorban entre ellos */
const obrero = (t: UnidadId) => t === 'aldeano' || t === 'barca';
/** ¿Llegan hasta ahí las flechas de alguno de esos edificios? */
const bajoTiro = (l: Edificio[], x: number, y: number) => l.some((e) => dist(x, y, e.x, e.y) < e.d.dispara!.alcance + 0.8);
export const cargaDe = (t: UnidadId) => (t === 'barca' ? CARGA_BARCA : CARGA);

/**
 * Las reglas de un duelo. No sabe nada de dibujos, de dedos ni de red: recibe órdenes y avanza de a pasos fijos.
 * Con la misma semilla y las mismas órdenes da siempre lo mismo, aunque se juegue en dos teléfonos distintos.
 */
export class Duelo {
  readonly mapa: MapaDuelo;
  readonly vista = new Vista();
  n = 0;
  unidades: Unidad[] = [];
  edificios: Edificio[] = [];
  nodos: Nodo[] = [];
  tiros: TiroD[] = [];
  readonly aldeas: [Aldea, Aldea];
  fin: { gana: Bando | -1; por: FinDuelo } | null = null;
  /** 1 donde hay algo macizo, y 1 donde no se puede navegar */
  readonly solido = new Uint8Array(N);
  /** 1 donde no puede caminar cada aldea: lo macizo, menos sus propias puertas */
  readonly suelo: [Uint8Array, Uint8Array] = [new Uint8Array(N), new Uint8Array(N)];
  /** Tierra desde donde se puede ir a cualquier lado. Lo demás que está libre son huecos cerrados por árboles, piedras o edificios. */
  private readonly abierto: [Uint8Array, Uint8Array] = [new Uint8Array(N), new Uint8Array(N)];
  /** De qué pedazo es cada casilla de tierra para cada aldea: caminando no se pasa de uno a otro. Los separan los muros. */
  private readonly parte: [Int32Array, Int32Array] = [new Int32Array(N), new Int32Array(N)];
  private readonly fila = new Int32Array(N);
  private revuelto = true;
  readonly marino = new Uint8Array(N);
  /** quién ocupa cada casilla: un nodo o un edificio, también las huertas, que sí se pisan */
  readonly dueno = new Int32Array(N);
  private readonly porId = new Map<number, Unidad | Edificio | Nodo>();
  private readonly tomada = new Int32Array(N);
  private siguiente = 1;
  private s: SucesoD[] = [];

  constructor(readonly semilla: number, mapa?: MapaDuelo['id']) {
    this.mapa = new MapaDuelo(semilla, mapa);
    for (let c = 0; c < N; c++) this.despeja(c);
    for (const q of this.mapa.nodos) {
      const n: Nodo = { k: 'n', id: this.siguiente++, t: q.t, x: q.x + 0.5, y: q.y + 0.5, c: q.y * L + q.x, queda: q.queda, total: q.queda, dib: q.dib };
      this.nodos.push(n);
      this.porId.set(n.id, n);
      this.solido[n.c] = this.suelo[0][n.c] = this.suelo[1][n.c] = 1;      // los peces no frenan a los barcos
      this.dueno[n.c] = n.id;
    }
    const cada = <T extends string>(l: readonly T[], v: number) => Object.fromEntries(l.map((k) => [k, v])) as Record<T, number>;
    const nueva = (): Aldea => ({ rec: { ...AL_EMPEZAR }, mejora: false, precio: cada(RECURSOS_D, MERCADO.precio), tec: cada(TECNICA_IDS, 0), alarma: -99, aviso: -99, cuenta: { junto: cada(RECURSOS_D, 0), creados: 0, caidos: 0, bajas: 0, derribados: 0, obras: 0 } });
    this.aldeas = [nueva(), nueva()];
    for (const j of [0, 1] as Bando[]) {
      const [x, y] = CENTROS_D[j], g = j ? -1 : 1;
      const c = this.poner(j, 'centro', x - 2, y - 2);
      c.avance = 1;
      c.vida = c.max;
      for (let i = 0; i < ALDEANOS_AL_EMPEZAR; i++) this.nacer(j, 'aldeano', x + g * (2.9 + (i % 2) * 0.1), y + g * (i * 1.1 - 1.6));
      this.nacer(j, 'explorador', x + g * 4.2, y + g * 3.4);
    }
    this.otear();
    this.s = [];
  }

  get t(): number { return this.n * PASO_D; }

  // ------------------------------------------------------------ preguntas

  ver(id: number): Unidad | Edificio | Nodo | undefined { return this.porId.get(id); }
  unidad(id: number): Unidad | undefined { const q = this.porId.get(id); return q?.k === 'u' ? q : undefined; }
  edificio(id: number): Edificio | undefined { const q = this.porId.get(id); return q?.k === 'e' ? q : undefined; }
  nodo(id: number): Nodo | undefined { const q = this.porId.get(id); return q?.k === 'n' ? q : undefined; }
  /** La Gran Tinaja de una aldea. Ya no está en el momento en que cae. */
  centro(j: Bando): Edificio | undefined { return this.edificios.find((e) => e.j === j && e.t === 'centro'); }
  gente(j: Bando): Unidad[] { return this.unidades.filter((u) => u.j === j); }
  tiene(j: Bando, t: EdificioId): boolean { return this.edificios.some((e) => e.j === j && e.t === t && e.avance >= 1); }
  alcanza(j: Bando, c: CostoD): boolean { const { rec } = this.aldeas[j]; return RECURSOS_D.every((r) => rec[r] >= (c[r] ?? 0)); }
  get hayAgua(): boolean { return MAPAS_D[this.mapa.id].agua; }

  /** Lo que sabe una aldea de una casilla: nada, que la descubrió, o que la está viendo. */
  sabe(j: Bando, x: number, y: number): number { const c = celda(x, y); return c < 0 ? SIN_VER : this.vista.de[j][c]; }
  /** ¿Esa aldea tiene a la vista a esa persona? */
  mira(j: Bando, u: Unidad): boolean { return u.j === j || this.sabe(j, u.x, u.y) === A_LA_VISTA; }
  /** ¿Esa aldea sabe que ese edificio o ese recurso está ahí? */
  conoce(j: Bando, a: Edificio | Nodo): boolean { return a.k === 'e' ? a.j === j || a.visto : this.vista.de[j][a.c] !== SIN_VER; }

  /** Cuánta gente hay, contando la que va embarcada y la que ya se está formando. */
  ocupa(j: Bando): number {
    let n = 0;
    for (const u of this.unidades) if (u.j === j) { n += u.d.cupo; for (const q of u.dentro) n += q.d.cupo; }
    for (const e of this.edificios) if (e.j === j) for (const q of e.cola) if (q.va && q.t !== 'mejora' && !esTecnica(q.t)) n += UNIDADES[q.t].cupo;
    return n;
  }

  cupo(j: Bando): number {
    let n = 0;
    for (const e of this.edificios) if (e.j === j && e.avance >= 1) n += e.d.cupo ?? 0;
    return Math.min(CUPO_MAX, n);
  }

  /** Cuánto lugar le queda a una barcaza. */
  lugarEn(b: Unidad): number { let n = b.d.lugar ?? 0; for (const q of b.dentro) n -= q.d.cupo; return n; }

  /** Distancia desde un punto hasta el borde de alguien o de algo. */
  hasta(x: number, y: number, a: Unidad | Edificio | Nodo): number {
    if (a.k === 'u') return dist(x, y, a.x, a.y) - a.d.radio;
    const m = a.k === 'e' ? a.d.lado / 2 : 0.5, dx = Math.max(0, Math.abs(x - a.x) - m), dy = Math.max(0, Math.abs(y - a.y) - m);
    return Math.sqrt(dx * dx + dy * dy);
  }

  faltaPara(j: Bando, c: CostoD): string | null {
    const { rec } = this.aldeas[j], falta = RECURSOS_D.filter((r) => rec[r] < (c[r] ?? 0));
    return falta.length ? `Falta ${falta.join(' y ')}` : null;
  }

  porQueNoCrear(j: Bando, e: Edificio, t: UnidadId): string | null {
    const d = UNIDADES[t];
    if (e.j !== j || e.t !== d.de || e.avance < 1) return 'Todavía no se puede';
    if (d.mejora && !this.aldeas[j].mejora) return 'Primero mejora la Gran Tinaja';
    if (e.cola.length >= COLA_MAX) return 'Ya hay cinco en la fila';
    return this.faltaPara(j, d.costo);
  }

  porQueNoMejorar(j: Bando): string | null {
    const c = this.centro(j);
    if (this.aldeas[j].mejora) return 'La Gran Tinaja ya está mejorada';
    if (!c) return 'La Gran Tinaja cayó';
    if (c.cola.some((q) => q.t === 'mejora')) return 'Ya se está mejorando';
    if (c.cola.length >= COLA_MAX) return 'Ya hay cinco en la fila';
    return this.faltaPara(j, MEJORA.costo);
  }

  /** Lo que sigue en una de las mejoras de la fragua, o null si ya está toda. */
  siguienteDe(j: Bando, t: TecnicaId): { costo: CostoD; seg: number } | null { return TECNICAS[t].niveles[this.aldeas[j].tec[t]] ?? null; }

  porQueNoInvestigar(j: Bando, e: Edificio, t: TecnicaId): string | null {
    const q = this.siguienteDe(j, t);
    if (e.j !== j || e.t !== 'fragua' || e.avance < 1) return 'Todavía no se puede';
    if (!q) return 'Ya está al máximo';
    if (this.edificios.some((f) => f.j === j && f.cola.some((c) => c.t === t))) return 'Ya se está haciendo';
    if (this.aldeas[j].tec[t] > 0 && !this.aldeas[j].mejora) return 'Primero mejora la Gran Tinaja';
    if (e.cola.length >= COLA_MAX) return 'Ya hay cinco en la fila';
    return this.faltaPara(j, q.costo);
  }

  porQueNoLevantar(j: Bando, t: EdificioId): string | null {
    const d = EDIFICIOS_D[t];
    if (t === 'centro') return 'Hay una sola Gran Tinaja';
    if (d.agua && !this.hayAgua) return 'En este mapa no hay agua';
    if (d.mejora && !this.aldeas[j].mejora) return 'Primero mejora la Gran Tinaja';
    if (t === 'casa' && this.cupo(j) >= CUPO_MAX) return `Ya hay lugar para ${CUPO_MAX}`;
    return this.faltaPara(j, d.costo);
  }

  /** ¿Puede ir un tramo de muro en el lugar de otro? Una puerta en un muro, o la piedra en vez de la madera. */
  private cambia(j: Bando, e: Edificio | undefined, t: EdificioId): boolean {
    const d = EDIFICIOS_D[t];
    return e?.j === j && e.firme && Boolean(e.d.muro && d.muro) && (d.paso && !e.d.paso ? d.muro! >= e.d.muro! : d.muro! > e.d.muro! && Boolean(d.paso) === Boolean(e.d.paso));
  }

  /** Las casillas de un muro de una esquina a la otra: primero por el lado más largo y después por el otro. */
  recorre(x: number, y: number, a: number, b: number): P[] {
    const l: P[] = [[x, y]], sx = Math.sign(a - x), sy = Math.sign(b - y), porX = Math.abs(a - x) >= Math.abs(b - y);
    let i = x, k = y;
    while (l.length < TRAMOS_MAX && (i !== a || k !== b)) { if (porX ? i !== a : k === b) i += sx; else k += sy; l.push([i, k]); }
    return l;
  }
  /** De esas casillas, las que se pueden usar. */
  tramos(j: Bando, t: EdificioId, x: number, y: number, a: number, b: number): P[] { return this.recorre(x, y, a, b).filter(([i, k]) => this.cabe(j, t, i, k)); }
  /** Para cuántos alcanza lo que hay. */
  alcanzaPara(j: Bando, t: EdificioId): number { const { rec } = this.aldeas[j], { costo } = EDIFICIOS_D[t]; let n = Infinity; for (const r of RECURSOS_D) if (costo[r]) n = Math.min(n, Math.floor(rec[r] / costo[r]!)); return Math.max(0, n); }

  porQueNoMuralla(j: Bando, t: EdificioId, x: number, y: number, a: number, b: number): string | null {
    if (!EDIFICIOS_D[t].muro || EDIFICIOS_D[t].paso) return 'Eso no es un muro';
    return this.porQueNoLevantar(j, t) ?? (this.tramos(j, t, x, y, a, b).length ? null : 'Ahí no entra');
  }

  /** ¿Entra un edificio con la esquina en esa casilla? Tiene que ser un lugar ya descubierto. */
  cabe(j: Bando, t: EdificioId, x0: number, y0: number): boolean {
    const { lado: n, agua = false, muro } = EDIFICIOS_D[t];
    if (muro && celda(x0, y0) >= 0 && this.cambia(j, this.edificio(this.dueno[y0 * L + x0]), t)) return true;
    const c = this.edificios.find((e) => e.j !== j && e.t === 'centro'), malo = agua ? this.marino : this.solido;
    for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) { const i = celda(x, y); if (i < 0 || malo[i] || this.dueno[i] || this.vista.de[j][i] === SIN_VER) return false; }
    if (agua && !this.enOrilla(x0, y0, n)) return false;
    return !c || this.hasta(x0 + n / 2, y0 + n / 2, c) > 7;
  }

  /** Un muelle toca la tierra por un lado, para poder construirlo, y por otro el agua abierta, para que salgan los barcos. */
  private enOrilla(x0: number, y0: number, n: number): boolean {
    let tierra = 0, agua = 0;
    if (this.mapa.tam[this.mapa.region[y0 * L + x0]] < 40) return false;
    for (let i = 0; i < n; i++) for (const [x, y] of [[x0 + i, y0 - 1], [x0 + i, y0 + n], [x0 - 1, y0 + i], [x0 + n, y0 + i]]) { const c = celda(x, y); if (c < 0) continue; if (!this.solido[c]) tierra++; if (!this.marino[c]) agua++; }
    return tierra > 0 && agua > 1;
  }

  /** Cuánto se recibe en el mercado por un lote. */
  cambio(j: Bando, de: RecursoD, a: RecursoD): number { const { precio } = this.aldeas[j]; return Math.floor((MERCADO.lote * precio[de] * MERCADO.queda) / precio[a]); }

  porQueNoCambiar(j: Bando, de: RecursoD, a: RecursoD): string | null {
    if (de === a) return 'Elige dos cosas distintas';
    if (!this.tiene(j, 'mercado')) return 'Primero construye un mercado';
    return this.faltaPara(j, { [de]: MERCADO.lote });
  }

  /** Un número que resume todo el estado: si en dos teléfonos da distinto, dejaron de jugar la misma partida. */
  huella(): number {
    let h = this.n | 0;
    const mete = (v: number) => { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; };
    for (const u of this.unidades) { mete(u.id); mete(Math.round(u.x * 512)); mete(Math.round(u.y * 512)); mete(Math.round(u.vida * 8)); for (const q of u.dentro) mete(q.id); }
    for (const e of this.edificios) { mete(e.id); mete(Math.round(e.vida * 8)); mete(Math.round(e.avance * 4096)); mete(e.cola.length); }
    for (const a of this.aldeas) { for (const r of RECURSOS_D) { mete(a.rec[r]); mete(a.precio[r]); } for (const t of TECNICA_IDS) mete(a.tec[t]); }
    mete(this.nodos.length);
    mete(this.vista.cuantas[0]);
    mete(this.vista.cuantas[1]);
    return h >>> 0;
  }

  // ------------------------------------------------------------ órdenes

  /** Cumple una orden. Devuelve por qué no, o null si salió bien. */
  ordenar(j: Bando, o: Orden): string | null {
    if (this.fin) return 'El duelo ya terminó';
    const mios = 'u' in o ? [...new Set(o.u)].map((id) => this.unidad(id)).filter((u): u is Unidad => u?.j === j).sort((a, b) => a.id - b.id) : [];
    const aldeanos = mios.filter((u) => u.t === 'aldeano');
    for (const u of mios) u.nueva = false;
    switch (o.o) {
      case 'ir': case 'marchar': {
        if (!mios.length) return 'No hay nadie para mandar';
        const x = Math.max(1, Math.min(L - 1, o.x)), y = Math.max(1, Math.min(L - 1, o.y));
        let tierra = 0, mar = 0, cielo = 0;
        for (const u of mios) {
          const [a, b] = mios.length > 1 ? RUEDA[Math.min(u.d.mar ? mar++ : u.d.vuela ? cielo++ : tierra++, RUEDA.length - 1)] : [0, 0], aire = u.d.mar ? 1.5 : u.d.vuela ? 1.3 : 0.8;
          this.mandar(u, o.o, x + a * aire, y + b * aire);
        }
        return null;
      }
      case 'atacar': {
        const a = this.ver(o.a);
        if (!mios.length || !a || a.k === 'n' || a.j === j) return 'Ahí no hay a quién atacar';
        const pelean = mios.filter((u) => u.d.dano > 0), van = pelean.filter((u) => this.puede(u, a, true));
        if (!van.length) return !pelean.length ? 'Ese barco no pelea' : a.k === 'u' && a.d.vuela && !pelean.some((u) => this.leDa(u, a)) ? 'A un dragón solo le llegan las flechas y otro dragón' : 'Desde acá no se puede llegar';
        // contra una casa sigue con las de al lado; contra una persona, termina y se queda
        for (const u of van) { this.soltar(u); u.bravo = a.k === 'e' && esTropa(u.t); u.tarea = { h: 'atacar', a: a.id }; u.foco = a.id; u.piensa = 0; }
        return null;
      }
      case 'juntar': {
        const n = this.ver(o.n);
        if (n?.k === 'e' && n.t === 'huerta' && n.j === j) {
          if (!aldeanos.length) return 'Solo los aldeanos juntan';
          for (const u of aldeanos) { this.soltar(u); if (n.avance < 1) this.aObra(u, n); else if (!this.aHuerta(u, n)) this.oficio(u, 'comida'); }
          return null;
        }
        if (n?.k !== 'n') return 'Ahí no hay nada para juntar';
        const mar = Boolean(NODOS[n.t].mar), saben = mios.filter((u) => u.t === (mar ? 'barca' : 'aldeano')), van = saben.filter((u) => u.reg === this.regionDe(n));
        if (!saben.length) return mar ? 'Para pescar hace falta una barca' : 'Solo los aldeanos juntan';
        if (!van.length) return mar ? 'Esas aguas no se comunican' : 'Ahí solo se llega en barcaza';
        if (!this.entrega(van[0], n.x, n.y)) return mar ? 'Primero construye un muelle' : this.encerrado(van[0]) ? 'Está cerrado: falta una puerta' : 'Primero construye un depósito de ese lado';
        for (const u of van) { this.soltar(u); if (!this.aNodo(u, n)) this.oficio(u, NODOS[n.t].r, n); }
        return null;
      }
      case 'oficio': {
        const van = mios.filter((u) => obrero(u.t));
        if (!van.length) return 'Solo los aldeanos juntan';
        let n = 0;
        for (const u of van) { this.soltar(u); if (this.oficio(u, o.r)) n++; }
        if (!n && aldeanos.length && this.edificios.some((e) => e.j === j && e.firme && e.d.muro) && this.nodos.some((q) => NODOS[q.t].r === o.r && this.conoce(j, q) && this.regionDe(q) === aldeanos[0].reg && !this.hayPaso(aldeanos[0], q.x, q.y))) return 'Está cerrado: falta una puerta';
        return n ? null : !aldeanos.length ? 'No se ven peces: sal a explorar' : o.r === 'comida' ? 'No se ven frutas cerca: construye una huerta' : `No se ve ${o.r}: sal a explorar`;
      }
      case 'levantar': {
        const no = this.porQueNoLevantar(j, o.t);
        if (no) return no;
        if (!aldeanos.length) return 'Elige un aldeano para construir';
        if (!this.cabe(j, o.t, o.x, o.y)) return 'Ahí no entra';
        const van = aldeanos.filter((u) => this.llegaA(u, o.x, o.y, EDIFICIOS_D[o.t].lado));
        if (!van.length) return this.alcanzable(j, aldeanos[0].reg, o.x, o.y, EDIFICIOS_D[o.t].lado) ? 'No hay paso hasta ahí' : 'Ahí solo se llega en barcaza';
        this.pagar(j, EDIFICIOS_D[o.t].costo);
        const e = this.cimentar(j, o.t, o.x, o.y);
        for (const u of van) { this.recordar(u); this.aObra(u, e); }
        return null;
      }
      case 'muralla': {
        const no = this.porQueNoMuralla(j, o.t, o.x, o.y, o.a, o.b);
        if (no) return no;
        if (!aldeanos.length) return 'Elige un aldeano para construir';
        const l = this.tramos(j, o.t, o.x, o.y, o.a, o.b).filter(([x, y]) => aldeanos.some((u) => this.llegaA(u, x, y, 1))).slice(0, this.alcanzaPara(j, o.t));
        if (!l.length) return 'No hay paso hasta ahí';
        const obra = l.map(([x, y]) => { this.pagar(j, EDIFICIOS_D[o.t].costo); return this.cimentar(j, o.t, x, y); });
        // se reparten a lo largo del muro, y cada uno empieza por la punta que le queda más a mano
        const [p, q] = [obra[0], obra[obra.length - 1]], van = aldeanos.sort((a, b) => dist(a.x, a.y, p.x, p.y) - dist(a.x, a.y, q.x, q.y) - dist(b.x, b.y, p.x, p.y) + dist(b.x, b.y, q.x, q.y) || a.id - b.id);
        van.forEach((u, i) => { this.recordar(u); this.aObra(u, van.length > 1 ? obra[Math.round((i * (obra.length - 1)) / (van.length - 1))] : dist(u.x, u.y, p.x, p.y) <= dist(u.x, u.y, q.x, q.y) ? p : q); });
        return null;
      }
      case 'ayudar': {
        const e = this.edificio(o.e);
        if (!e || e.j !== j || !aldeanos.length) return 'Ahí no hay nada que hacer';
        if (e.avance >= 1 && e.vida >= e.max) return 'Ese edificio está sano';
        const van = aldeanos.filter((u) => this.alcanzable(j, u.reg, e.x0, e.y0, e.d.lado));
        if (!van.length) return 'Ahí solo se llega en barcaza';
        for (const u of van) { this.recordar(u); this.aObra(u, e); }
        return null;
      }
      case 'parar':
        for (const u of mios) { this.soltar(u); u.bravo = false; }
        return null;
      case 'explorar': {
        const van = mios.filter((u) => u.t === 'explorador' || u.d.mar);
        if (!van.length) return 'Para eso está el explorador';
        if (this.porDescubrir(van[0]) < 0) return 'Ya no queda nada por descubrir';
        for (const u of van) { this.soltar(u); u.bravo = false; u.piensa = 0; u.tarea = { h: 'explorar', c: -1 }; }
        return null;
      }
      case 'subir': {
        const b = this.unidad(o.b), gente = mios.filter((u) => !u.d.mar && !u.d.vuela);
        if (!b || b.j !== j || !b.d.lugar) return 'Ahí no se puede subir';
        if (!gente.length) return 'No hay nadie para subir';
        let lugar = this.lugarEn(b);
        if (lugar <= 0) return 'La barcaza está llena';
        const { reg } = gente[0], q = this.orilla(reg, gente[0].x, gente[0].y, b, 0.75, gente[0]);
        if (!q) return 'La barcaza no puede acercarse ahí';
        const [tx, ty] = medio(q[0]), [mx, my] = medio(q[1]);
        let van = 0;
        for (const u of gente.sort((c, d) => dist(c.x, c.y, tx, ty) - dist(d.x, d.y, tx, ty) || c.id - d.id)) {
          if (u.reg !== reg || u.d.cupo > lugar) continue;
          lugar -= u.d.cupo;
          van++;
          this.soltar(u);
          u.bravo = false;
          u.tarea = { h: 'subir', b: b.id };
          this.rumbear(u, tx, ty);
        }
        if (!van) return 'No entra en la barcaza';
        this.mandar(b, 'ir', mx, my);
        return null;
      }
      case 'bajar': {
        const b = this.unidad(o.b), c = celda(o.x, o.y);
        if (!b || b.j !== j || !b.d.lugar) return 'Eso no lleva gente';
        if (!b.dentro.length) return 'La barcaza está vacía';
        if (c < 0 || this.mapa.agua[c]) return 'Toca la tierra donde quieras bajar';
        const q = this.orilla(this.mapa.region[c], o.x, o.y, b, 0.15);
        if (!q) return 'Ahí no hay orilla para bajar';
        this.soltar(b);
        b.tarea = { h: 'bajar', x: o.x, y: o.y, q: q[0], m: q[1], n: 0 };
        this.rumbear(b, ...medio(q[1]));
        return null;
      }
      case 'crear': {
        const e = this.edificio(o.e);
        if (!e || !UNIDADES[o.t]) return 'Todavía no se puede';
        const no = this.porQueNoCrear(j, e, o.t);
        if (no) return no;
        this.pagar(j, UNIDADES[o.t].costo);
        e.cola.push({ t: o.t, falta: UNIDADES[o.t].seg, de: UNIDADES[o.t].seg, va: false });
        return null;
      }
      case 'investigar': {
        const e = this.edificio(o.e);
        if (!e || !esTecnica(o.t)) return 'Todavía no se puede';
        const no = this.porQueNoInvestigar(j, e, o.t);
        if (no) return no;
        const { costo, seg } = this.siguienteDe(j, o.t)!;
        this.pagar(j, costo);
        e.cola.push({ t: o.t, falta: seg, de: seg, va: false });
        return null;
      }
      case 'cambiar': {
        const no = this.porQueNoCambiar(j, o.de, o.a);
        if (no) return no;
        const { rec, precio } = this.aldeas[j], n = this.cambio(j, o.de, o.a);
        rec[o.de] -= MERCADO.lote;
        rec[o.a] += n;
        precio[o.de] = Math.max(MERCADO.min, precio[o.de] - MERCADO.mueve);
        precio[o.a] = Math.min(MERCADO.max, precio[o.a] + MERCADO.mueve);
        this.s.push({ s: 'cambio', j, de: o.de, a: o.a, n });
        return null;
      }
      case 'mejorar': {
        const no = this.porQueNoMejorar(j);
        if (no) return no;
        this.pagar(j, MEJORA.costo);
        const { cola } = this.centro(j)!;
        // pasa adelante de los aldeanos que todavía esperan
        cola.splice(cola[0]?.va ? 1 : 0, 0, { t: 'mejora', falta: MEJORA.seg, de: MEJORA.seg, va: false });
        return null;
      }
      case 'sacar': {
        const e = this.edificio(o.e), q = e?.j === j ? e.cola[o.i] : undefined;
        if (!e || !q) return 'Ya salió';
        e.cola.splice(o.i, 1);
        this.cobrar(j, q.t === 'mejora' ? MEJORA.costo : esTecnica(q.t) ? this.siguienteDe(j, q.t)!.costo : UNIDADES[q.t].costo);
        return null;
      }
      case 'punto': {
        const e = this.edificio(o.e);
        if (!e || e.j !== j) return 'Ese edificio no es tuyo';
        e.punto = { x: Math.max(1, Math.min(L - 1, o.x)), y: Math.max(1, Math.min(L - 1, o.y)), n: o.n ?? 0 };
        return null;
      }
      case 'derribar': {
        const e = this.edificio(o.e);
        if (!e || e.j !== j || e.t === 'centro') return 'Ese no se puede quitar';
        if (e.avance < 1) this.cobrar(j, e.d.costo);
        this.quitar(e);
        return null;
      }
      case 'rendirse': this.termina(j ? 0 : 1, 'rendicion'); return null;
    }
  }

  termina(gana: Bando | -1, por: FinDuelo): void {
    if (this.fin) return;
    this.fin = { gana, por };
    this.s.push({ s: 'fin' });
  }

  private pagar(j: Bando, c: CostoD): void { for (const r of RECURSOS_D) this.aldeas[j].rec[r] -= c[r] ?? 0; }
  private cobrar(j: Bando, c: CostoD): void { for (const r of RECURSOS_D) this.aldeas[j].rec[r] += c[r] ?? 0; }

  /** Una casilla vuelve a ser lo que era: tierra o agua, sin nada encima. */
  private despeja(c: number): void { this.revuelto = true; this.dueno[c] = 0; this.solido[c] = this.suelo[0][c] = this.suelo[1][c] = this.mapa.agua[c]; this.marino[c] = this.mapa.agua[c] ^ 1; }

  /** Desde ahora cierra el paso. Las puertas, solo a la otra aldea. */
  private afirmar(e: Edificio): void {
    const { solido, marino, suelo } = this;
    e.firme = this.revuelto = true;
    for (let y = e.y0; y < e.y0 + e.d.lado; y++) for (let x = e.x0; x < e.x0 + e.d.lado; x++) { const c = y * L + x; solido[c] = marino[c] = suelo[e.j ? 0 : 1][c] = 1; suelo[e.j][c] = e.d.paso ? 0 : 1; }
  }

  /** Empieza una obra. Si va en lugar de otro tramo de muro, el paso sigue cerrado mientras tanto. */
  private cimentar(j: Bando, t: EdificioId, x: number, y: number): Edificio {
    const v = this.edificio(this.dueno[y * L + x]), k = v ? v.vida / v.max : 0;
    if (v) { this.edificios = this.edificios.filter((q) => q !== v); this.porId.delete(v.id); this.s.push({ s: 'cambia', e: v }); }
    const e = this.poner(j, t, x, y);
    if (v) { e.vida = Math.max(e.vida, Math.min(e.max, Math.round(v.max * k))); this.afirmar(e); }
    this.s.push({ s: 'cimiento', e });
    return e;
  }

  private poner(j: Bando, t: EdificioId, x0: number, y0: number): Edificio {
    const d = EDIFICIOS_D[t], m = d.lado / 2;
    const e: Edificio = { k: 'e', id: this.siguiente++, j, t, d, x: x0 + m, y: y0 + m, x0, y0, vida: Math.round(d.vida * 0.1), max: d.vida, avance: 0, cola: [], punto: null, reloj: 0, granjero: 0, visto: false, firme: false };
    this.edificios.push(e);
    this.porId.set(e.id, e);
    for (let y = y0; y < y0 + d.lado; y++) for (let x = x0; x < x0 + d.lado; x++) this.dueno[y * L + x] = e.id;
    if (t !== 'huerta' && !d.muro) this.afirmar(e);
    return e;
  }

  private quitar(e: Edificio): void {
    e.vida = 0;
    for (let y = e.y0; y < e.y0 + e.d.lado; y++) for (let x = e.x0; x < e.x0 + e.d.lado; x++) this.despeja(y * L + x);
    this.edificios = this.edificios.filter((q) => q !== e);
    this.porId.delete(e.id);
    this.s.push({ s: 'derrumbe', e });
  }

  /** La vida con la que sale una tropa, contando lo que se estudió en la fragua. */
  vidaDe(j: Bando, t: UnidadId): number {
    const d = UNIDADES[t], { tec } = this.aldeas[j];
    return Math.round(d.vida * (1 + (esTropa(t) ? tec.corazas * SUMA.corazas : 0) + (d.monta ? tec.herraduras * SUMA.herraduras : 0)));
  }
  /** Lo que lastima cada golpe. */
  danoDe(j: Bando, t: UnidadId): number {
    const d = UNIDADES[t], { tec } = this.aldeas[j];
    return d.dano * (1 + (d.tiro === 'flecha' ? tec.puntas * SUMA.puntas : d.tiro ? 0 : tec.filo * SUMA.filo));
  }
  private velDe(u: Unidad): number { return u.d.vel * (u.d.monta ? 1 + this.aldeas[u.j].tec.herraduras * SUMA.herraduras : 1); }

  private nacer(j: Bando, t: UnidadId, x: number, y: number): Unidad {
    const d = UNIDADES[t], m = j ? -1 : 1, vida = this.vidaDe(j, t);
    const u: Unidad = {
      k: 'u', id: this.siguiente++, j, t, d, x, y, ax: x, ay: y, mx: m * 0.7, my: m * 0.7, vida, max: vida, reg: this.mapa.region[celda(x, y)], tarea: { h: 'nada' }, antes: null, via: [], iv: 0, carga: 0, de: null, reloj: 0, gesto: -1, pego: false,
      foco: 0, piensa: 0, rompe: 0, bravo: false, nueva: true, nolo: 0, nohasta: 0, cx: x, cy: y, puesto: -1, junta: 0, atasco: 0, px: x, py: y, quieto: 0, anda: false, trabaja: false, dentro: [],
    };
    this.unidades.push(u);
    this.porId.set(u.id, u);
    this.aldeas[j].cuenta.creados++;
    this.s.push({ s: 'nace', u });
    return u;
  }

  /** Se terminó de estudiar algo: vale para toda la gente, también para la que va embarcada. */
  private aprender(j: Bando, t: TecnicaId): void {
    const n = ++this.aldeas[j].tec[t];
    for (const b of this.unidades) if (b.j === j) for (const u of [b, ...b.dentro]) { const max = this.vidaDe(j, u.t); u.vida += max - u.max; u.max = max; }
    this.s.push({ s: 'tecnica', j, t, n });
  }

  // ------------------------------------------------------------ lo que se ve

  /** Cada aldea mira alrededor de su gente y de sus edificios. */
  private otear(): void {
    const { vista } = this;
    vista.empieza();
    for (const u of this.unidades) vista.mira(u.j, u.x, u.y, u.d.vista);
    for (const e of this.edificios) vista.mira(e.j, e.x, e.y, e.avance >= 1 ? e.d.vista : 2 + e.d.lado / 2, e.d.lado % 2 === 0);
    for (const e of this.edificios) {
      if (e.visto) continue;
      const v = vista.de[e.j ? 0 : 1];
      for (let y = e.y0; y < e.y0 + e.d.lado && !e.visto; y++) for (let x = e.x0; x < e.x0 + e.d.lado; x++) if (v[y * L + x] === A_LA_VISTA) { e.visto = true; this.s.push({ s: 'encuentra', j: e.j ? 0 : 1, e }); break; }
    }
  }

  /**
   * La casilla que conviene ir a descubrir, y deja anotado cómo llegar: entre las que tocan lo conocido, la más cercana,
   * empezando por los alrededores de la aldea. No entra donde ya sabe que le tiran. −1 si no queda ninguna.
   */
  private porDescubrir(u: Unidad): number {
    const ini = celda(u.x, u.y), v = ++this.vuelta, { sello, de, g, hC } = this, malo = this.maloDe(u), sabe = this.vista.de[u.j], casa = this.centro(u.j) ?? u;
    const tiran = this.edificios.filter((e) => e.j !== u.j && e.visto && e.d.dispara), teme = (c: number) => tiran.some((e) => dist((c % L) + 0.5, Math.floor(c / L) + 0.5, e.x, e.y) < e.d.dispara!.alcance + 2);
    let i = 0, n = 0, mejor = -1, m = Infinity;
    hC[n++] = ini;
    sello[ini] = v; g[ini] = 0; de[ini] = -1;
    while (i < n) {
      const c = hC[i++], cx = c % L, cy = (c - cx) / L;
      if (sabe[c] === SIN_VER) { const q = g[c] + dist(cx, cy, casa.x, casa.y) * 0.9; if (q < m) { m = q; mejor = c; } continue; }
      const mala = tiran.length > 0 && teme(c);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = cx + a, Y = cy + b, q = Y * L + X;
        if ((!a && !b) || X < 0 || Y < 0 || X >= L || Y >= L || sello[q] === v || malo[q] || (a && b && (malo[cy * L + X] || malo[Y * L + cx]))) continue;
        if (tiran.length && !mala && teme(q)) continue;
        sello[q] = v; g[q] = g[c] + 1; de[q] = c;
        hC[n++] = q;
      }
    }
    return mejor;
  }

  private explorar(u: Unidad, k: Extract<Tarea, { h: 'explorar' }>): void {
    u.piensa -= PASO_D;
    const llego = this.camina(u);
    if (!llego && (u.piensa > 0 || this.vista.de[u.j][k.c] === SIN_VER)) return;
    u.piensa = 0.5;
    k.c = this.porDescubrir(u);
    if (k.c < 0) { this.queda(u); this.s.push({ s: 'explorado', j: u.j }); return; }
    u.via = this.trazar(u.x, u.y, celda(u.x, u.y), k.c, this.maloDe(u), u.d.mar ? 0.42 : 0.27);
    u.iv = 0;
    u.atasco = 0;
  }

  // ------------------------------------------------------------ caminos

  private readonly g = new Int32Array(N);
  private readonly de = new Int32Array(N);
  private readonly sello = new Int32Array(N);
  private readonly cerrado = new Int32Array(N);
  private vuelta = 0;
  private readonly hF = new Int32Array(N * 9);
  private readonly hC = new Int32Array(N * 9);

  /** En qué pedazo de tierra o de agua está alguien o algo. */
  regionDe(a: Unidad | Edificio | Nodo): number { return a.k === 'u' ? a.reg : this.mapa.region[a.k === 'n' ? a.c : a.y0 * L + a.x0]; }

  /** Por dónde no puede pasar alguien. */
  private maloDe(u: Unidad): Uint8Array { return u.d.mar ? this.marino : this.suelo[u.j]; }

  /** Donde esa aldea no tiene que dejar a nadie: tapado por algo, o un hueco del que no podría salir. */
  private cerrada(j: Bando, c: number): boolean {
    if (this.mapa.agua[c]) return this.marino[c] !== 0;
    if (this.revuelto) this.abrir();
    return !this.abierto[j][c];
  }

  /** Separa la tierra en pedazos que no se comunican, y aparta los huecos chicos que quedan entre cosas macizas. */
  private abrir(): void {
    const { fila } = this, { region } = this.mapa;
    this.revuelto = false;
    for (const j of [0, 1] as Bando[]) {
      const suelo = this.suelo[j], abierto = this.abierto[j], parte = this.parte[j], partes: P[] = [], mayor = new Map<number, number>();
      abierto.fill(0);
      parte.fill(0);
      let n = 0;
      for (let c = 0; c < N; c++) {
        if (suelo[c] || abierto[c]) continue;
        const ini = n, cual = partes.length + 1;
        fila[n++] = c;
        abierto[c] = 1;
        parte[c] = cual;
        for (let i = ini; i < n; i++) {
          const q = fila[i], x = q % L;
          for (const k of [x ? q - 1 : -1, x < L - 1 ? q + 1 : -1, q - L, q + L]) if (k >= 0 && k < N && !suelo[k] && !abierto[k]) { abierto[k] = 1; parte[k] = cual; fila[n++] = k; }
        }
        partes.push([ini, n]);
        mayor.set(region[c], Math.max(mayor.get(region[c]) ?? 0, n - ini));
      }
      for (const [a, b] of partes) if (b - a < HUECO && b - a < mayor.get(region[fila[a]])!) for (let i = a; i < b; i++) abierto[fila[i]] = 0;
    }
  }

  /** De qué pedazo es alguien, o 0 si no importa: va por el agua, vuela o está justo encima de algo. */
  private parteDe(u: Unidad): number {
    if (u.d.mar || u.d.vuela) return 0;
    if (this.revuelto) this.abrir();
    const parte = this.parte[u.j], x = Math.floor(u.x), y = Math.floor(u.y), c = celda(u.x, u.y);
    if (c >= 0 && parte[c]) return parte[c];
    for (const [a, b] of VECINAS) { const q = celda(x + a, y + b); if (q >= 0 && parte[q]) return parte[q]; }
    return 0;
  }

  /** ¿Alguna casilla de ese rectángulo es del pedazo donde está? Si no, lo separa un muro, el monte o el agua. */
  private comunica(u: Unidad, x0: number, y0: number, x1: number, y1: number): boolean {
    const q = this.parteDe(u), parte = this.parte[u.j];
    if (!q) return true;
    for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(L - 1, x1); x++) if (parte[y * L + x] === q) return true;
    return false;
  }
  /** ¿Se puede llegar caminando hasta alguien o algo? */
  private llegaHasta(u: Unidad, a: Unidad | Edificio): boolean {
    if (a.k === 'e') return this.comunica(u, a.x0 - 1, a.y0 - 1, a.x0 + a.d.lado, a.y0 + a.d.lado);
    const x = Math.floor(a.x), y = Math.floor(a.y), m = this.parte[u.j][y * L + x] ? 0 : 1;
    return this.comunica(u, x - m, y - m, x + m, y + m);
  }
  /** Está en un lugar cerrado por muros propios: no llega a ninguno de sus depósitos. */
  private encerrado(u: Unidad): boolean { return !u.d.mar && this.edificios.some((e) => e.j === u.j && e.d.recibe === 'aldeano' && e.avance >= 1 && this.regionDe(e) === u.reg); }
  /** ¿Puede ir caminando hasta ese punto? */
  hayPaso(u: Unidad, x: number, y: number): boolean { const i = Math.floor(x), k = Math.floor(y); return this.comunica(u, i - 1, k - 1, i + 1, k + 1); }

  /** La casilla libre más cercana a un punto, sin salir de un pedazo de tierra o de agua. Con `parte`, una adonde además se pueda llegar caminando. */
  libre(j: Bando, x: number, y: number, reg: number, parte = 0): P {
    const c = celda(x, y), { region } = this.mapa, suya = this.parte[j], sirve = (q: number) => region[q] === reg && !this.cerrada(j, q) && (!parte || suya[q] === parte);
    if (c >= 0 && sirve(c)) return [x, y];
    const i = Math.max(0, Math.min(L - 1, Math.floor(x))), k = Math.max(0, Math.min(L - 1, Math.floor(y)));
    let mejor: P | null = null, d = Infinity;
    // una vuelta más de la primera que encuentra: en las esquinas del cuadrado las casillas quedan más lejos
    for (let r = 1; r < L && d > (r - 1) * (r - 1); r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
      const u = i + a, v = k + b, q = celda(u, v);
      if (q < 0 || !sirve(q)) continue;
      const e = (u + 0.5 - x) * (u + 0.5 - x) + (v + 0.5 - y) * (v + 0.5 - y);
      if (e < d) { d = e; mejor = [u + 0.5, v + 0.5]; }
    }
    return mejor ?? [x, y];
  }

  /** ¿Puede alguien de esa aldea y de ese pedazo de tierra (o de agua) pararse al lado de algo? */
  alcanzable(j: Bando, reg: number, x0: number, y0: number, n: number): boolean {
    for (let y = y0 - 1; y <= y0 + n; y++) for (let x = x0 - 1; x <= x0 + n; x++) {
      if (x >= x0 && y >= y0 && x < x0 + n && y < y0 + n) continue;
      const c = celda(x, y);
      if (c >= 0 && this.mapa.region[c] === reg && !this.cerrada(j, c)) return true;
    }
    return false;
  }

  /** Marca todas las casillas a las que puede llegar alguien, y devuelve la marca. */
  private marcar(u: Unidad): number {
    const { sello, hC } = this, malo = this.maloDe(u), v = ++this.vuelta;
    let i = 0, n = 0;
    hC[n++] = celda(u.x, u.y);
    sello[hC[0]] = v;
    while (i < n) {
      const c = hC[i++], x = c % L;
      for (const q of [x ? c - 1 : -1, x < L - 1 ? c + 1 : -1, c - L, c + L]) if (q >= 0 && q < N && sello[q] !== v && !malo[q]) { sello[q] = v; hC[n++] = q; }
    }
    return v;
  }

  /** ¿Puede llegar caminando hasta quedar al lado de algo? */
  private llegaA(u: Unidad, x0: number, y0: number, n: number): boolean {
    return this.alcanzable(u.j, u.reg, x0, y0, n) && this.comunica(u, x0 - 1, y0 - 1, x0 + n, y0 + n);
  }

  /**
   * El lugar de la costa donde conviene que una barcaza se arrime: [casilla de tierra, casilla de agua].
   * `u` es alguien que tiene que poder llegar hasta ahí, y `peso`, cuánto importa lo que haya que navegar.
   */
  private orilla(tierra: number, x: number, y: number, b: Unidad, peso: number, u?: Unidad): P | null {
    const { region, orillas } = this.mapa, { sello } = this, vb = this.marcar(b), vu = u ? this.marcar(u) : 0;
    let mejor: P | null = null, d = Infinity;
    for (const o of orillas) {
      if (region[o[0]] !== tierra || sello[o[1]] !== vb || this.cerrada(b.j, o[0]) || (u && sello[o[0]] !== vu)) continue;
      const [tx, ty] = medio(o[0]), [mx, my] = medio(o[1]), q = dist(tx, ty, x, y) + dist(mx, my, b.x, b.y) * peso;
      if (q < d - 1e-9) { d = q; mejor = o; }
    }
    return mejor;
  }

  /**
   * Camino más corto (A*) hasta alguna casilla libre del rectángulo. Si no se puede llegar, se acerca lo más posible.
   * Si va a trabajar, no elige un lugar que ya tomó otro. En `veda` no se para: ahí va el muro que está levantando.
   */
  private camino(quien: Unidad, x0: number, y0: number, x1: number, y1: number, trabajo = false, veda = -1): { via: P[]; llega: boolean; fin: number } {
    const { x, y } = quien, mar = Boolean(quien.d.mar), id = trabajo ? quien.id : 0, ini = celda(x, y), { g, de, sello, cerrado, hF, hC } = this, malo = this.maloDe(quien), v = ++this.vuelta;
    if (ini < 0) return { via: [], llega: false, fin: -1 };
    const h = (c: number) => { const cx = c % L, cy = (c - cx) / L, dx = Math.max(x0 - cx, 0, cx - x1), dy = Math.max(y0 - cy, 0, cy - y1); return dx > dy ? dx * 10 + dy * 4 : dy * 10 + dx * 4; };
    let n = 0;
    const mete = (f: number, c: number) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (hF[p] <= f) break; hF[i] = hF[p]; hC[i] = hC[p]; i = p; } hF[i] = f; hC[i] = c; };
    const saca = () => {
      const c = hC[0], f = hF[--n], q = hC[n];
      let i = 0;
      for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && hF[m + 1] < hF[m]) m++; if (hF[m] >= f) break; hF[i] = hF[m]; hC[i] = hC[m]; i = m; }
      hF[i] = f; hC[i] = q;
      return c;
    };
    sello[ini] = v; g[ini] = 0; de[ini] = -1;
    mete(h(ini), ini);
    let mejor = ini, mh = h(ini), llega = false;
    while (n) {
      const c = saca();
      if (cerrado[c] === v) continue;
      cerrado[c] = v;
      const hc = h(c), dueno = this.tomada[c];
      if (hc < mh) { mh = hc; mejor = c; }
      if (hc === 0 && c !== veda && (!id || !dueno || dueno === id) && (!malo[c] || c === ini)) { mejor = c; llega = true; break; }
      const cx = c % L, cy = (c - cx) / L;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const X = cx + a, Y = cy + b;
        if (X < 0 || Y < 0 || X >= L || Y >= L) continue;
        const q = Y * L + X;
        if (cerrado[q] === v || malo[q]) continue;
        if (a && b && (malo[cy * L + X] || malo[Y * L + cx])) continue;      // sin cortar esquinas
        // los barcos prefieren no ir raspando la costa
        const costo = g[c] + (a && b ? 14 : 10) + (mar && this.mapa.costa(X, Y) > -1.2 ? 9 : 0);
        if (sello[q] === v && g[q] <= costo) continue;
        sello[q] = v; g[q] = costo; de[q] = c;
        mete(costo + h(q), q);
      }
    }
    return { via: this.trazar(x, y, ini, mejor, malo, mar ? 0.42 : 0.27), llega, fin: mejor };
  }

  /** Arma el camino que quedó anotado hasta una casilla, saltando los puntos que sobran: adonde se puede ir derecho, se va derecho. */
  private trazar(x: number, y: number, ini: number, fin: number, malo: Uint8Array, ancho: number): P[] {
    const l: P[] = [], via: P[] = [];
    for (let c = fin; c >= 0 && c !== ini; c = this.de[c]) l.push(medio(c));
    l.reverse();
    let px = x, py = y;
    for (let i = 0; i < l.length; i++) if (i + 1 === l.length || !this.recto(px, py, l[i + 1][0], l[i + 1][1], malo, ancho)) { via.push(l[i]); [px, py] = l[i]; }
    return via;
  }

  /** ¿Se puede ir en línea recta sin rozar nada? */
  private recto(ax: number, ay: number, bx: number, by: number, malo: Uint8Array, ancho: number): boolean {
    const d = dist(ax, ay, bx, by), n = Math.max(1, Math.ceil(d * 4)), lx = (-(by - ay) / (d || 1)) * ancho, ly = ((bx - ax) / (d || 1)) * ancho;
    for (let k = 1; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n, a = celda(x + lx, y + ly), b = celda(x - lx, y - ly);
      if (a < 0 || b < 0 || malo[a] || malo[b]) return false;
    }
    return true;
  }

  /** Pone a alguien en camino hacia un punto, o hasta lo más cerca que pueda de ahí. */
  private rumbear(u: Unidad, x: number, y: number): boolean {
    if (u.d.vuela) return this.volar(u, x, y);
    const [a, b] = this.libre(u.j, x, y, u.reg, this.parteDe(u)), i = Math.floor(a), j = Math.floor(b), q = this.camino(u, i, j, i, j);
    u.via = q.via;
    u.iv = 0;
    u.atasco = 0;
    if (q.llega) { if (u.via.length) u.via[u.via.length - 1] = [a, b]; else u.via = [[a, b]]; }
    return q.llega;
  }

  /** Por el aire se va derecho. */
  private volar(u: Unidad, x: number, y: number): boolean {
    u.via = [[Math.max(0.6, Math.min(L - 0.6, x)), Math.max(0.6, Math.min(L - 0.6, y))]];
    u.iv = 0;
    u.atasco = 0;
    return true;
  }

  /**
   * Lo primero que hay que romper para llegar a un lugar cerrado: el camino más corto contando lo que cuesta echar abajo
   * cada muro y cada casa del rival que esté en el medio. Sin muros de por medio, nada.
   */
  private brecha(u: Unidad, x0: number, y0: number, x1: number, y1: number): Edificio | null {
    const ini = celda(u.x, u.y), { g, de, sello, cerrado, hF, hC } = this, malo = this.maloDe(u), v = ++this.vuelta;
    const h = (c: number) => { const cx = c % L, cy = (c - cx) / L; return (Math.max(x0 - cx, 0, cx - x1) + Math.max(y0 - cy, 0, cy - y1)) * 10; };
    let n = 0;
    const mete = (f: number, c: number) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (hF[p] <= f) break; hF[i] = hF[p]; hC[i] = hC[p]; i = p; } hF[i] = f; hC[i] = c; };
    const saca = () => {
      const c = hC[0], f = hF[--n], q = hC[n];
      let i = 0;
      for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && hF[m + 1] < hF[m]) m++; if (hF[m] >= f) break; hF[i] = hF[m]; hC[i] = hC[m]; i = m; }
      hF[i] = f; hC[i] = q;
      return c;
    };
    const ajeno = (c: number) => { const e = this.dueno[c] ? this.edificio(this.dueno[c]) : undefined; return e && e.j !== u.j ? e : undefined; };
    sello[ini] = v; g[ini] = 0; de[ini] = -1;
    mete(h(ini), ini);
    let fin = -1;
    while (n) {
      const c = saca();
      if (cerrado[c] === v) continue;
      cerrado[c] = v;
      if (h(c) === 0) { fin = c; break; }
      const cx = c % L, cy = (c - cx) / L;
      for (const [a, b] of VECINAS) {
        const X = cx + a, Y = cy + b, q = Y * L + X;
        if (X < 0 || Y < 0 || X >= L || Y >= L || cerrado[q] === v) continue;
        const e = malo[q] ? ajeno(q) : undefined;
        if (malo[q] && !e) continue;
        const costo = g[c] + 10 + (e ? Math.round(e.vida / 12) : 0);
        if (sello[q] === v && g[q] <= costo) continue;
        sello[q] = v; g[q] = costo; de[q] = c;
        mete(costo + h(q), q);
      }
    }
    let e: Edificio | null = null;
    for (let c = fin; c >= 0 && c !== ini; c = de[c]) if (malo[c]) e = ajeno(c) ?? e;
    return e;
  }

  /** Lo que ya se averiguó para otros del mismo grupo: buscarlo cuesta, y salen todos casi del mismo lugar. */
  private readonly brechas = new Map<string, { t: number; e: number }>();
  private porDonde(u: Unidad, x0: number, y0: number, x1: number, y1: number): Edificio | null {
    // a quienes van a lo mismo (o a alguien de ese mismo encierro) les sirve la misma respuesta
    const parte = this.parte[u.j];
    let zona = 0;
    for (let y = Math.max(0, y0); y <= Math.min(L - 1, y1) && !zona; y++) for (let x = Math.max(0, x0); x <= Math.min(L - 1, x1) && !zona; x++) zona = parte[y * L + x];
    const k = `${u.j},${this.parteDe(u)},${zona},${Math.floor(x0 / 6)},${Math.floor(y0 / 6)},${Math.floor(u.x / 5)},${Math.floor(u.y / 5)}`, q = this.brechas.get(k), ya = q && this.t - q.t < 1.5 ? this.edificio(q.e) : undefined;
    if (ya) return ya;
    if (this.brechas.size > 60) this.brechas.clear();
    const e = this.brecha(u, x0, y0, x1, y1);
    if (e) this.brechas.set(k, { t: this.t, e: e.id });
    return e;
  }

  /** Para llegar ahí hay que romper algo: empieza por eso. Devuelve false si ni así se llega. */
  private abrirse(u: Unidad, x0: number, y0: number, x1: number, y1: number): boolean {
    const e = this.porDonde(u, x0, y0, x1, y1);
    if (!e) return false;
    if (!u.foco) { u.cx = u.x; u.cy = u.y; }
    u.foco = u.rompe = e.id;
    u.via = [];
    u.iv = 0;
    return true;
  }

  /** Pone a alguien en camino hasta quedar al lado de algo. Si va a trabajar, se guarda el lugar. */
  private arrimar(u: Unidad, a: Edificio | Nodo, trabajo: boolean): boolean {
    const [x0, y0, n] = a.k === 'n' ? [a.c % L, Math.floor(a.c / L), 1] : [a.x0, a.y0, a.d.lado];
    if (u.puesto >= 0) { this.tomada[u.puesto] = 0; u.puesto = -1; }
    if (u.d.vuela) return this.volar(u, Math.max(x0, Math.min(x0 + n, u.x)), Math.max(y0, Math.min(y0 + n, u.y)));
    const q = this.camino(u, x0 - 1, y0 - 1, x0 + n, y0 + n, trabajo, a.k === 'e' && a.d.muro ? y0 * L + x0 : -1);
    // si ya está en la casilla de al lado puede estar parado en la punta de más lejos: se arrima al medio, donde sí alcanza
    u.via = q.llega && !q.via.length ? [medio(q.fin)] : q.via;
    u.iv = 0;
    u.atasco = 0;
    if (trabajo && q.llega) { this.tomada[q.fin] = u.id; u.puesto = q.fin; }
    return q.llega;
  }

  private pisa(u: Unidad, x: number, y: number): boolean {
    const c = celda(x, y), malo = this.maloDe(u);
    if (c >= 0 && u.d.vuela) { u.x = x; u.y = y; u.reg = this.mapa.region[c]; return true; }
    if (c < 0 || (malo[c] && (!malo[celda(u.x, u.y)] || this.mapa.region[c] !== u.reg))) return false;
    u.x = x; u.y = y;
    return true;
  }

  /** Avanza por su camino. Devuelve true cuando llegó. */
  private camina(u: Unidad): boolean {
    let falta = this.velDe(u) * (u.carga >= cargaDe(u.t) ? 0.92 : 1) * PASO_D;
    if (dist(u.x, u.y, u.px, u.py) > 0.4) { u.px = u.x; u.py = u.y; u.quieto = 0; } else u.quieto++;
    while (falta > 1e-6 && u.iv < u.via.length) {
      const [x, y] = u.via[u.iv], dx = x - u.x, dy = y - u.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.02) { u.iv++; continue; }
      const k = Math.min(1, falta / d), nx = u.x + dx * k, ny = u.y + dy * k;
      u.mx = dx / d; u.my = dy / d;
      let pudo = true;
      if (this.pisa(u, nx, ny)) { if (k === 1) u.iv++; }
      else { u.atasco++; pudo = this.pisa(u, nx, u.y) || this.pisa(u, u.x, ny); }
      if (pudo) { u.anda = true; falta -= d * k; }
      // también si lo empujaron a un rincón, de donde no sale ni de costado: busca otro camino desde ahí
      if (u.atasco > 6) { const [fx, fy] = u.via[u.via.length - 1]; this.rumbear(u, fx, fy); break; }
      if (!pudo) break;
    }
    return u.iv >= u.via.length;
  }

  /** «ir» obedece y nada más; «marchar» va peleando con lo que encuentre. */
  private mandar(u: Unidad, h: 'ir' | 'marchar', x: number, y: number): void {
    const [a, b] = u.d.vuela ? [x, y] : this.libre(u.j, x, y, u.reg);
    this.soltar(u);
    u.bravo = h === 'marchar' && esTropa(u.t);
    u.tarea = { h: u.bravo ? 'marchar' : 'ir', x: a, y: b };
    this.rumbear(u, a, b);
  }

  // ------------------------------------------------------------ las barcazas

  private subir(u: Unidad, k: Extract<Tarea, { h: 'subir' }>): void {
    const b = this.unidad(k.b);
    if (!b || this.lugarEn(b) < u.d.cupo) { this.queda(u); return; }
    if (dist(u.x, u.y, b.x, b.y) < 2.3) {
      if (b.reloj > 0) return;
      b.reloj = 0.2;
      this.soltar(u);
      this.unidades = this.unidades.filter((q) => q !== u);
      this.porId.delete(u.id);
      b.dentro.push(u);
      this.s.push({ s: 'sube', u, b });
      return;
    }
    u.piensa -= PASO_D;
    if (!this.camina(u) || u.piensa > 0 || b.iv < b.via.length) return;
    // la barcaza quedó en otro lado: se buscan por la costa
    u.piensa = 1;
    const q = this.orilla(u.reg, b.x, b.y, b, 0, u);
    if (!q) return;
    this.rumbear(u, ...medio(q[0]));
    if (b.tarea.h === 'nada' && dist(b.x, b.y, ...medio(q[1])) > 0.3) this.mandar(b, 'ir', ...medio(q[1]));
  }

  private bajar(b: Unidad, k: Extract<Tarea, { h: 'bajar' }>): void {
    if (!b.dentro.length) { this.queda(b); return; }
    if (!this.camina(b)) return;
    if (dist(b.x, b.y, ...medio(k.m)) > 1.3 || this.cerrada(b.j, k.q)) {
      // algo le tapó el lugar: busca otro cerca
      const q = ++k.n > 6 ? null : this.orilla(this.mapa.region[k.q], k.x, k.y, b, 0.15);
      if (!q) { this.queda(b); this.s.push({ s: 'lejos', j: b.j }); return; }
      k.q = q[0]; k.m = q[1];
      this.rumbear(b, ...medio(q[1]));
      return;
    }
    if (b.reloj > 0) return;
    b.reloj = 0.3;
    const u = b.dentro.shift()!, reg = this.mapa.region[k.q], [tx, ty] = medio(k.q), [x, y] = this.libre(b.j, tx, ty, reg), d = dist(tx, ty, k.x, k.y), m = d > 3 ? 3 / d : 1, [a, c] = RUEDA[b.dentro.length % 30];
    u.x = u.ax = x; u.y = u.ay = y;
    u.reg = reg;
    this.unidades.push(u);
    this.porId.set(u.id, u);
    // no se amontonan en la orilla: entran un poco hacia donde les señalaron
    this.mandar(u, 'ir', tx + (k.x - tx) * m + a * 0.8, ty + (k.y - ty) * m + c * 0.8);
    this.s.push({ s: 'baja', u, b });
  }

  // ------------------------------------------------------------ el trabajo

  /** Deja lo que estaba haciendo y se queda donde está. */
  private soltar(u: Unidad): void {
    if (u.puesto >= 0) { this.tomada[u.puesto] = 0; u.puesto = -1; }
    if (u.tarea.h === 'juntar') { const h = this.edificio(u.tarea.n); if (h?.granjero === u.id) h.granjero = 0; }
    u.tarea = { h: 'nada' };
    u.via = [];
    u.iv = 0;
    u.foco = u.rompe = 0;
    u.gesto = -1;
    u.antes = null;
    u.trabaja = false;
    u.cx = u.x;
    u.cy = u.y;
  }

  /** Lo mismo, pero se acuerda de qué juntaba para volver cuando termine la obra. */
  private recordar(u: Unidad): void {
    const a = u.tarea.h === 'juntar' ? u.tarea : u.antes;
    this.soltar(u);
    u.antes = a;
  }

  private aObra(u: Unidad, e: Edificio): void {
    this.arrimar(u, e, true);
    u.tarea = { h: 'obra', e: e.id, cerca: false, n: 0 };
  }

  private aNodo(u: Unidad, n: Nodo): boolean {
    if (this.regionDe(n) !== u.reg || !this.arrimar(u, n, true)) return false;
    const { r } = NODOS[n.t];
    if (u.de !== r) { u.carga = 0; u.de = r; }
    u.tarea = { h: 'juntar', n: n.id, r, f: 'va', a: 0 };
    return true;
  }

  private aHuerta(u: Unidad, e: Edificio): boolean {
    const g = this.unidad(e.granjero);
    if (g && g !== u && g.tarea.h === 'juntar' && g.tarea.n === e.id) return false;
    if (this.regionDe(e) !== u.reg || !this.rumbear(u, e.x - 0.55 + (e.id % 3) * 0.3, e.y + 0.45)) return false;
    e.granjero = u.id;
    if (u.de !== 'comida') { u.carga = 0; u.de = 'comida'; }
    u.tarea = { h: 'juntar', n: e.id, r: 'comida', f: 'va', a: 0 };
    return true;
  }

  /** El lugar más cercano a un punto donde alguien puede dejar lo que junta. */
  private entrega(u: Unidad, x: number, y: number): Edificio | undefined {
    const quien = u.t === 'barca' ? 'barca' : 'aldeano';
    let mejor: Edificio | undefined, d = Infinity;
    for (const e of this.edificios) if (e.j === u.j && e.d.recibe === quien && e.avance >= 1 && this.regionDe(e) === u.reg) { const q = this.hasta(x, y, e); if (q < d && this.llegaHasta(u, e)) { d = q; mejor = e; } }
    return mejor;
  }

  /** Busca dónde juntar un recurso entre lo que ya se descubrió, cerca de quien lo pide y de un depósito. Con `cerca`, sin alejarse de ahí. */
  private oficio(u: Unidad, r: RecursoD, cerca?: { x: number; y: number }): boolean {
    const mar = u.t === 'barca', x = cerca?.x ?? u.x, y = cerca?.y ?? u.y, l: { n: Nodo; v: number }[] = [], van = new Map<number, number>(), sabe = this.vista.de[u.j];
    for (const q of this.unidades) if (q !== u && q.tarea.h === 'juntar') van.set(q.tarea.n, (van.get(q.tarea.n) ?? 0) + 1);
    for (const n of this.nodos) {
      if (NODOS[n.t].r !== r || Boolean(NODOS[n.t].mar) !== mar || sabe[n.c] === SIN_VER || this.regionDe(n) !== u.reg) continue;
      const d = dist(x, y, n.x, n.y);
      if (cerca && d > (mar ? 14 : 9)) continue;
      const e = this.entrega(u, n.x, n.y);
      if (!e) continue;
      const v = d * (cerca ? 1 : 0.5) + this.hasta(n.x, n.y, e) * (cerca ? 0.5 : 1.5) + (van.get(n.id) ?? 0) * (mar ? 2.5 : 1.1);
      l.push({ n, v });
    }
    l.sort((a, b) => a.v - b.v || a.n.id - b.n.id);
    // de los árboles de adentro del monte no hay de dónde agarrarse: se prueban unos cuantos
    let pruebas = 0;
    for (const { n, v } of l) {
      if (r === 'comida' && !mar && v > 24) break;
      if (!this.alLado(u, n)) continue;
      if (this.aNodo(u, n)) return true;
      if (++pruebas > 5) break;
    }
    if (r === 'comida' && !mar) for (const e of this.edificios.filter((q) => q.j === u.j && q.t === 'huerta' && q.avance >= 1).sort((a, b) => this.hasta(x, y, a) - this.hasta(x, y, b) || a.id - b.id)) if (this.aHuerta(u, e)) return true;
    return false;
  }

  /** ¿Queda alguna casilla libre al lado para trabajar? */
  private alLado(u: Unidad, n: Nodo): boolean {
    const x = n.c % L, y = Math.floor(n.c / L), reg = this.mapa.region[n.c], q = this.parteDe(u), parte = this.parte[u.j];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = celda(x + a, y + b); if (c >= 0 && this.mapa.region[c] === reg && !this.cerrada(u.j, c) && !this.tomada[c] && (!q || parte[c] === q)) return true; }
    return false;
  }

  private mirar(u: Unidad, x: number, y: number): void {
    const dx = x - u.x, dy = y - u.y, d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0.01) { u.mx = dx / d; u.my = dy / d; }
  }

  private juntar(u: Unidad, k: Extract<Tarea, { h: 'juntar' }>): void {
    const n = this.ver(k.n), huerta = n?.k === 'e' ? n : null;
    if (k.f === 'lleva') {
      const e = this.edificio(k.a);
      if (!e || e.avance < 1) { const q = this.entrega(u, u.x, u.y); if (q) { k.a = q.id; this.arrimar(u, q, false); } else this.sinTrabajo(u, k.r, true); return; }
      if (!this.camina(u) && this.hasta(u.x, u.y, e) > 0.55) return;
      if (this.hasta(u.x, u.y, e) > 1.2) { if (u.atasco++ > 20) { u.atasco = 0; this.arrimar(u, e, false); } return; }
      this.aldeas[u.j].rec[k.r] += u.carga;
      this.aldeas[u.j].cuenta.junto[k.r] += u.carga;
      this.s.push({ s: 'entrega', u, r: k.r, n: u.carga });
      u.carga = 0;
      if (huerta) { if (!this.aHuerta(u, huerta)) this.seguir(u, k.r); } else if (n?.k !== 'n' || !this.aNodo(u, n)) this.seguir(u, k.r);
      return;
    }
    if (!n) { if (u.carga > 0) this.llevar(u, k); else this.seguir(u, k.r); return; }
    if (k.f === 'va') {
      if (!this.camina(u)) return;
      if (n.k === 'n' && this.hasta(u.x, u.y, n) > 0.95) { if (!this.aNodo(u, n)) this.seguir(u, k.r); return; }
      k.f = 'junta';
    }
    u.trabaja = true;
    this.mirar(u, n.x + (huerta ? 0.4 : 0), n.y + (huerta ? -0.6 : 0));
    const a = this.aldeas[u.j];
    u.junta += PASO_D * RITMO[huerta ? 'huerta' : u.t === 'barca' ? 'pesca' : k.r] * (a.mejora ? MEJORA.junta : 1) * (1 + a.tec.herramientas * SUMA.herramientas);
    if (u.junta < 1) return;
    u.junta -= 1;
    u.carga++;
    if (n.k === 'n' && --n.queda <= 0) this.agotar(n);
    if (u.carga >= cargaDe(u.t)) this.llevar(u, k);
  }

  private llevar(u: Unidad, k: Extract<Tarea, { h: 'juntar' }>): void {
    const e = this.entrega(u, u.x, u.y);
    if (!e) { this.sinTrabajo(u, k.r, true); return; }
    if (u.puesto >= 0) { this.tomada[u.puesto] = 0; u.puesto = -1; }
    k.f = 'lleva';
    k.a = e.id;
    u.trabaja = false;
    this.arrimar(u, e, false);
  }

  /** Se terminó lo que juntaba: busca más de lo mismo por ahí. */
  private seguir(u: Unidad, r: RecursoD): void {
    const a = { x: u.x, y: u.y };
    this.soltar(u);
    if (!this.oficio(u, r, a) && !this.oficio(u, r)) this.sinTrabajo(u, r, false);
  }

  /** Se queda sin nada que hacer, y avisa. `donde`: lo que le falta es un lugar para dejar lo que junta. */
  private sinTrabajo(u: Unidad, r: RecursoD, donde: boolean): void {
    this.soltar(u);
    const q = this.aldeas[u.j];
    if (this.t - q.aviso > 12) { q.aviso = this.t; this.s.push({ s: 'sin', j: u.j, r, donde, mar: u.t === 'barca', cerrado: donde && this.encerrado(u) }); }
  }

  private agotar(n: Nodo): void {
    this.nodos = this.nodos.filter((q) => q !== n);
    this.porId.delete(n.id);
    this.despeja(n.c);
    this.s.push({ s: 'agotado', n });
  }

  private huir(u: Unidad): void {
    const c = u.d.mar ? this.entrega(u, u.x, u.y) : this.centro(u.j);
    if (!c || this.regionDe(c) !== u.reg || this.hasta(u.x, u.y, c) < 4) return;
    this.recordar(u);
    this.arrimar(u, c, false);
    u.tarea = { h: 'huir', hasta: this.t + 7 };
  }

  private refugiado(u: Unidad, k: Extract<Tarea, { h: 'huir' }>): void {
    if (!this.camina(u) || this.t < k.hasta) return;
    if (this.unidades.some((q) => q.j !== u.j && esTropa(q.t) && dist(q.x, q.y, u.x, u.y) < 9)) { k.hasta = this.t + 2; return; }
    const { antes } = u;
    u.piensa = 6;
    this.soltar(u);
    if (antes?.h === 'juntar' && !this.oficio(u, antes.r)) this.seguir(u, antes.r);
  }

  private obrar(u: Unidad, k: Extract<Tarea, { h: 'obra' }>, manos: Map<number, number>): void {
    const e = this.edificio(k.e);
    if (!e || (e.avance >= 1 && e.vida >= e.max)) { this.terminoObra(u, e); return; }
    if (!k.cerca) {
      if (!this.camina(u)) return;
      if (this.hasta(u.x, u.y, e) > 0.95 && !(e.t === 'huerta' && this.hasta(u.x, u.y, e) < 0.01)) {
        if (u.atasco++ <= 12) return;
        if (this.arrimar(u, e, true) || this.arrimar(u, e, false)) { k.n = 0; return; }
        // le cerraron el paso: no se queda esperando para siempre
        if (++k.n < 4) return;
        const { antes } = u;
        this.soltar(u);
        this.noLlega(u.j);
        if (antes?.h === 'juntar') this.seguir(u, antes.r);
        return;
      }
      k.cerca = true;
    }
    u.trabaja = true;
    this.mirar(u, e.x, e.y);
    // entre varios se termina antes, pero cada uno suma un poco menos
    const n = manos.get(e.id) ?? 0, k1 = (n ? 0.62 : 1) * (PASO_D / e.d.seg);
    manos.set(e.id, n + 1);
    if (e.avance < 1) {
      e.avance = Math.min(1, e.avance + k1);
      e.vida = Math.min(e.max, e.vida + e.max * 0.9 * k1);
      if (e.avance >= 1) { if (!e.firme && e.t !== 'huerta') this.afirmar(e); this.aldeas[e.j].cuenta.obras++; this.s.push({ s: 'hecho', e }); }
    } else e.vida = Math.min(e.max, e.vida + e.max * k1 * 0.7);
  }

  /** Terminó de construir: sigue con lo que tenga más sentido. */
  private terminoObra(u: Unidad, e: Edificio | undefined): void {
    const { antes } = u;
    this.soltar(u);
    if (e?.t === 'huerta' && this.aHuerta(u, e)) return;
    // si dejaron otra obra a medias cerca, va para allá
    const otras = this.edificios.filter((q) => q.j === u.j && q.avance < 1 && this.hasta(u.x, u.y, q) < 12 && this.llegaA(u, q.x0, q.y0, q.d.lado)), van = new Map<number, number>();
    // en un muro cada uno toma un tramo distinto
    if (otras.length > 1) for (const q of this.unidades) if (q.j === u.j && q.tarea.h === 'obra') van.set(q.tarea.e, 5);
    const lejos = (q: Edificio) => dist(u.x, u.y, q.x, q.y) - q.d.lado / 2 + (q.d.muro ? van.get(q.id) ?? 0 : 0), otra = otras.sort((a, b) => lejos(a) - lejos(b) || a.id - b.id)[0];
    if (otra) { this.aObra(u, otra); u.antes = antes; return; }
    if (e?.t === 'deposito') {
      const n = this.nodos.filter((q) => !NODOS[q.t].mar && dist(e.x, e.y, q.x, q.y) < 6).sort((a, b) => dist(e.x, e.y, a.x, a.y) - dist(e.x, e.y, b.x, b.y) || a.id - b.id)[0];
      if (n && this.oficio(u, NODOS[n.t].r, e)) return;
    }
    if (antes?.h === 'juntar') this.seguir(u, antes.r);
  }

  // ------------------------------------------------------------ la pelea

  /** ¿Lo que tira le llega? A lo que vuela, solo las flechas y otro que vuele. */
  private leDa(u: Unidad, a: Unidad | Edificio): boolean { return a.k === 'e' || !a.d.vuela || u.d.tiro === 'flecha' || Boolean(u.d.vuela); }

  private alcance(u: Unidad, a: Unidad | Edificio): number { return u.d.alcance + (a.k === 'e' ? 0.12 : 0); }

  /** El lugar más cercano, sin salir de su tierra o de su agua, desde donde le llega a alguien que está en otro lado. */
  private desde(u: Unidad, a: Unidad | Edificio): P | null {
    const r = this.alcance(u, a) - 0.08, m = (a.k === 'e' ? a.d.lado / 2 : a.d.radio) + r, suya = this.parteDe(u), parte = this.parte[u.j];
    let mejor: P | null = null, d = Infinity;
    for (let y = Math.max(0, Math.floor(a.y - m)); y <= Math.min(L - 1, Math.floor(a.y + m)); y++) for (let x = Math.max(0, Math.floor(a.x - m)); x <= Math.min(L - 1, Math.floor(a.x + m)); x++) {
      const c = y * L + x;
      if (this.mapa.region[c] !== u.reg || this.cerrada(u.j, c) || (suya && parte[c] !== suya) || this.hasta(x + 0.5, y + 0.5, a) > r) continue;
      const q = dist(x + 0.5, y + 0.5, u.x, u.y);
      if (q < d) { d = q; mejor = [x + 0.5, y + 0.5]; }
    }
    return mejor;
  }

  /** ¿Hay forma de que le pegue? A quien está del otro lado del agua, solo si le llega desde la orilla; con un muro de por medio, si le tira por encima o si está dispuesto a romperlo. */
  private puede(u: Unidad, a: Unidad | Edificio, rompe = false): boolean {
    if (!this.leDa(u, a)) return false;
    if (u.d.vuela || this.hasta(u.x, u.y, a) <= this.alcance(u, a)) return true;
    if (this.regionDe(a) === u.reg && (rompe || this.llegaHasta(u, a))) return true;
    return this.desde(u, a) !== null;
  }

  /** Los edificios del rival que disparan y que una aldea ya conoce. */
  private tiran(j: Bando): Edificio[] { return this.edificios.filter((e) => e.j !== j && e.visto && e.avance >= 1 && e.d.dispara); }

  /** Si en un lugar llegan las flechas de un edificio del rival, el más cercano donde no llegan, tirando para el lado de la aldea. */
  private amparo(j: Bando, x: number, y: number, reg: number): P | null {
    const l = this.tiran(j), c = this.centro(j);
    if (!bajoTiro(l, x, y)) return null;
    let mejor: P | null = null, v = Infinity;
    for (let i = 0; i < N; i++) {
      if (this.mapa.region[i] !== reg || this.cerrada(j, i)) continue;
      const a = (i % L) + 0.5, b = Math.floor(i / L) + 0.5, q = dist(a, b, x, y) + (c ? dist(a, b, c.x, c.y) * 0.35 : 0);
      if (q < v && !bajoTiro(l, a, b)) { v = q; mejor = [a, b]; }
    }
    return mejor;
  }

  /** A quién conviene atacar desde acá, entre lo que se ve. Con `casas` negativo no mira los edificios. Los muros no cuentan: se rompen solo si cierran el paso. */
  private blanco(u: Unidad, radio: number, casas: number, rompe: boolean): Unidad | Edificio | null {
    const veta = this.t < u.nohasta ? u.nolo : 0;
    // quien está de guardia no se mete solo donde ya sabe que le tiran
    const tiran = u.bravo ? [] : this.tiran(u.j), teme = (q: Unidad) => bajoTiro(tiran, q.x, q.y);
    let mejor: Unidad | Edificio | null = null, v = Infinity;
    for (const q of this.unidades) {
      if (q.j === u.j || q.id === veta) continue;
      const d = dist(u.x, u.y, q.x, q.y);
      if (d > radio || (u.d.minimo && d < u.d.minimo)) continue;
      const k = d + (q.d.civil ? 1.6 : 0) - ((u.d.contra[q.t] ?? 1) - 1) * 0.9 + (u.t === 'cucharon' ? 6 : 0);
      if (k >= v || !this.mira(u.j, q) || !this.puede(u, q, rompe) || (tiran.length && d - q.d.radio > u.d.alcance + 0.6 && teme(q))) continue;
      v = k;
      mejor = q;
    }
    if (casas < 0 || (mejor && u.t !== 'cucharon')) return mejor;
    for (const e of this.edificios) {
      if (e.j === u.j || !e.visto || e.d.muro || e.id === veta) continue;
      const d = this.hasta(u.x, u.y, e);
      if (d > casas) continue;
      const k = d - (e.d.dispara && e.avance >= 1 ? 2 : 0) + (e.t === 'huerta' ? 2 : 0);
      if (k < v && this.puede(u, e, rompe)) { v = k; mejor = e; }
    }
    return mejor;
  }

  /** Se pone en camino para llegarle a alguien. Devuelve false si ya está lo más cerca que se puede y no alcanza. */
  private acercar(u: Unidad, a: Unidad | Edificio, d: number): boolean {
    let llega: boolean;
    if (u.d.vuela) return a.k === 'u' ? this.volar(u, a.x, a.y) : this.arrimar(u, a, false);
    if (this.regionDe(a) !== u.reg || !this.llegaHasta(u, a)) {
      const p = this.desde(u, a);
      if (!p) {
        // del otro lado de un muro: lo rompe, si la mandaron a pelear
        if (this.regionDe(a) !== u.reg || !(u.bravo || u.tarea.h === 'atacar')) return false;
        return a.k === 'e' ? this.abrirse(u, a.x0 - 1, a.y0 - 1, a.x0 + a.d.lado, a.y0 + a.d.lado) : this.abrirse(u, Math.floor(a.x), Math.floor(a.y), Math.floor(a.x), Math.floor(a.y));
      }
      llega = this.rumbear(u, p[0], p[1]);
    } else if (a.k === 'u') llega = this.rumbear(u, a.x, a.y);
    else if (d > 1 || u.d.alcance > 1) llega = this.arrimar(u, a, false);
    else { const m = a.d.lado / 2; u.via = [[Math.max(a.x - m, Math.min(a.x + m, u.x)), Math.max(a.y - m, Math.min(a.y + m, u.y))]]; u.iv = 0; return true; }
    // quien está de guardia no da toda la vuelta por una puerta lejana. Si tira de lejos, se arrima al muro y tira por encima
    if (!u.bravo && u.tarea.h === 'nada' && this.largo(u) > d + 6) {
      const p = u.d.alcance > 1 ? this.desde(u, a) : null;
      if (!p || (this.rumbear(u, p[0], p[1]), this.largo(u) > d + 6)) return false;
    }
    return llega || u.via.length > 0;
  }

  /** Lo que le falta caminar. */
  private largo(u: Unidad): number { let n = 0, { x, y } = u; for (let i = u.iv; i < u.via.length; i++) { const [a, b] = u.via[i]; n += dist(x, y, a, b); x = a; y = b; } return n; }

  /** Se da por vencido con alguien: por un rato no lo vuelve a intentar. */
  private desiste(u: Unidad, a: Unidad | Edificio): void {
    const orden = u.tarea.h === 'atacar', { x, y } = u.tarea.h === 'marchar' ? u.tarea : u;
    u.nolo = a.id;
    u.nohasta = this.t + 5;
    u.foco = u.rompe = 0;
    u.via = [];
    u.iv = 0;
    if (u.tarea.h === 'marchar') this.rumbear(u, x, y);
    if (!orden) return;
    this.queda(u);
    this.noLlega(u.j);
  }

  /** Avisa que alguien no puede llegar, sin repetirlo a cada rato. */
  private noLlega(j: Bando): void {
    const q = this.aldeas[j];
    if (this.t - q.aviso > 6) { q.aviso = this.t; this.s.push({ s: 'lejos', j }); }
  }

  private pelear(u: Unidad): void {
    const k = u.tarea;
    if (u.gesto >= 0) {
      const a = this.ver(u.foco);
      u.gesto += PASO_D;
      if (!u.pego && u.gesto >= GOLPE) { u.pego = true; if (a && a.k !== 'n') this.golpear(u, a); }
      if (u.gesto >= GESTO) u.gesto = -1;
      return;
    }
    if (k.h === 'ir') { if (this.camina(u)) this.queda(u); return; }
    u.piensa -= PASO_D;
    let a = this.ver(u.foco);
    if (u.rompe && u.rompe !== u.foco) u.rompe = 0;
    // cayó lo que le cerraba el paso: sigue con quien le habían señalado
    if (!a && u.rompe && k.h === 'atacar') { a = this.ver(k.a); u.foco = a ? k.a : 0; u.rompe = 0; }
    if (!a || a.k === 'n' || a.j === u.j) {
      a = undefined;
      u.foco = u.rompe = 0;
      if (k.h === 'atacar') { this.queda(u); return; }
    }
    // cada tanto mira si hay alguien mejor a quien atacar. Los edificios, solo si la mandaron a pelear
    if (k.h !== 'atacar' && esTropa(u.t) && u.piensa <= 0) {
      u.piensa = 0.4 + (u.id % 3) * 0.1;
      const lejos = u.d.alcance > 3 ? u.d.alcance + 1.6 : 5.4, q = this.blanco(u, lejos, !u.bravo ? -1 : k.h === 'marchar' ? 3.4 : 8.5, u.bravo && !u.rompe);
      if (q && q.id !== u.foco && (!a || a.k === 'e' || dist(u.x, u.y, q.x, q.y) < dist(u.x, u.y, a.x, a.y) - 1.2)) { if (!a) { u.cx = u.x; u.cy = u.y; } a = q; u.foco = q.id; u.via = []; u.iv = 0; }
    }
    if (!a) {
      // adonde la mandaron está cerrado: se abre paso
      if (k.h === 'marchar' && u.piensa <= 0.3 && !u.d.vuela && !u.d.mar && !this.hayPaso(u, k.x, k.y)) { u.piensa = 0.6; if (this.abrirse(u, Math.floor(k.x), Math.floor(k.y), Math.floor(k.x), Math.floor(k.y))) return; }
      if (k.h === 'marchar' && (!u.via.length || u.iv >= u.via.length) && dist(u.x, u.y, k.x, k.y) > 0.9) this.rumbear(u, k.x, k.y);
      if (k.h === 'marchar') { if (this.camina(u)) this.queda(u); }
      else if (dist(u.x, u.y, u.cx, u.cy) > 1.4) { if (u.iv >= u.via.length) this.rumbear(u, u.cx, u.cy); this.camina(u); }
      return;
    }
    // lo perdió de vista: llega hasta donde lo vio por última vez y vuelve a lo suyo
    if (a.k === 'u' && !this.mira(u.j, a)) {
      if (u.iv < u.via.length && !this.camina(u)) return;
      u.foco = 0;
      u.via = [];
      u.iv = 0;
      if (k.h === 'atacar') this.queda(u);
      return;
    }
    // si se aleja demasiado de su lugar, vuelve
    if (k.h === 'nada' && dist(u.x, u.y, u.cx, u.cy) > (u.bravo ? 10.5 : 7.5)) { u.foco = 0; u.piensa = 2.5; this.rumbear(u, u.cx, u.cy); return; }
    const d = this.hasta(u.x, u.y, a);
    if (d <= this.alcance(u, a) && !(u.d.minimo && dist(u.x, u.y, a.x, a.y) < u.d.minimo && a.k === 'u')) {
      u.via = [];
      u.iv = 0;
      this.mirar(u, a.x, a.y);
      if (u.reloj <= 0) { u.gesto = 0; u.pego = false; u.reloj = u.d.cadencia; }
      return;
    }
    // hay otros rompiendo ese tramo y no queda lugar: prueba con el que tenga más a mano
    if (u.rompe && a.k === 'e' && a.d.muro && u.quieto > 12) { u.quieto = 0; const q = this.alCostado(u, a); if (q) { u.foco = u.rompe = q.id; a = q; u.via = []; u.iv = 0; } }
    if (u.iv >= u.via.length || (a.k === 'u' && u.piensa <= 0.1)) {
      if (!this.acercar(u, a, d)) { this.desiste(u, a); return; }
      if (k.h === 'atacar' || u.piensa <= 0.1) u.piensa = 0.6;
    }
    this.camina(u);
  }

  /** El tramo de muro más cercano entre los que están pegados a otro, y al que se puede llegar. */
  private alCostado(u: Unidad, a: Edificio): Edificio | null {
    let mejor: Edificio | null = null, d = Infinity;
    for (let y = a.y0 - 3; y <= a.y0 + 3; y++) for (let x = a.x0 - 3; x <= a.x0 + 3; x++) {
      const c = celda(x, y), e = c >= 0 && this.dueno[c] ? this.edificio(this.dueno[c]) : undefined;
      if (!e || e === a || e.j === u.j || !e.d.muro || !e.firme || !this.llegaHasta(u, e)) continue;
      const q = this.hasta(u.x, u.y, e);
      if (q < d) { d = q; mejor = e; }
    }
    return mejor;
  }

  /** Se queda cuidando el lugar donde está. */
  private queda(u: Unidad): void {
    u.tarea = { h: 'nada' };
    u.rompe = 0;
    u.via = [];
    u.iv = 0;
    u.cx = u.x;
    u.cy = u.y;
    u.piensa = 0;
  }

  private golpear(u: Unidad, a: Unidad | Edificio): void {
    const dano = this.danoDe(u.j, u.t);
    if (u.d.tiro) {
      const d = dist(u.x, u.y, a.x, a.y), dura = Math.max(0.15, d / (u.d.tiro === 'olla' ? 5.5 : u.d.tiro === 'flecha' ? 11 : 7.5)), n = u.d.flechas ?? 1;
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.5; this.tirar({ de: u.id, a: a.id, j: u.j, clase: u.d.tiro, x0: u.x - u.my * o, y0: u.y + u.mx * o, x: a.x, y: a.y, t: -i * 0.1, dura, dano, d: u.d, alto: Boolean(u.d.mar || u.d.vuela) }); }
      return;
    }
    if (this.hasta(u.x, u.y, a) > u.d.alcance + 0.7) return;
    this.s.push({ s: 'golpe', u, a });
    this.lastimar(a, dano, u.d, u.j, u.id);
    if (u.d.area) this.alrededor(a, a.x, a.y, u.d.area, dano * 0.6, u.d, u.j, u.id);
  }

  private tirar(t: TiroD): void {
    this.tiros.push(t);
    this.s.push({ s: 'tiro', t });
  }

  private alrededor(menos: Unidad | Edificio | null, x: number, y: number, radio: number, dano: number, d: DatosUnidad, j: Bando, de: number): void {
    // ni las ollas ni los golpes le llegan a lo que vuela
    for (const q of [...this.unidades]) if (q.j !== j && q !== menos && !(q.d.vuela && !d.vuela) && dist(x, y, q.x, q.y) - q.d.radio < radio) this.lastimar(q, dano, d, j, de);
  }

  private lastimar(a: Unidad | Edificio, dano: number, d: DatosUnidad | null, j: Bando, de: number): void {
    if (a.vida <= 0) return;
    const k = d ? d.contra[a.k === 'u' ? a.t : 'edificio'] ?? 1 : a.k === 'e' ? 0.3 : a.d.vuela ? 1.35 : 1, n = Math.max(1, dano * k - (a.d.coraza ?? 0));
    a.vida -= n;
    const suya = this.aldeas[a.j], mia = this.aldeas[j], quien = this.ver(de);
    if (this.t - suya.alarma > 9 && (a.k === 'e' || a.d.civil || (a.tarea.h === 'nada' && quien?.k === 'e'))) { suya.alarma = this.t; this.s.push({ s: 'alarma', j: a.j, x: a.x, y: a.y }); }
    if (a.vida > 0) { if (a.k === 'u') this.reaccionar(a, quien); return; }
    a.vida = 0;
    if (a.k === 'u') {
      // si se hunde una barcaza, se pierde también la gente que llevaba
      const n = 1 + a.dentro.length;
      this.soltar(a);
      suya.cuenta.caidos += n;
      mia.cuenta.bajas += n;
      this.unidades = this.unidades.filter((q) => q !== a);
      this.porId.delete(a.id);
      this.s.push({ s: 'cae', u: a });
      // sin gente y sin con qué criar más, no hay nada que hacer
      const puede = suya.rec.comida >= UNIDADES.aldeano.costo.comida! || (this.tiene(a.j, 'mercado') && RECURSOS_D.some((r) => suya.rec[r] >= MERCADO.lote));
      if (!puede && !this.unidades.some((q) => q.j === a.j) && !this.edificios.some((e) => e.j === a.j && e.cola.some((q) => q.t !== 'mejora' && !esTecnica(q.t)))) this.termina(j, 'gente');
      return;
    }
    mia.cuenta.derribados++;
    if (a.t === 'centro') this.termina(j, 'centro');
    this.quitar(a);
  }

  /** Qué hace alguien cuando le pegan. Quien obedece una orden, la sigue obedeciendo. */
  private reaccionar(u: Unidad, quien: Unidad | Edificio | Nodo | undefined): void {
    const { h } = u.tarea;
    if (obrero(u.t)) { if (u.piensa <= 0 && (h === 'nada' || h === 'juntar' || h === 'obra')) this.huir(u); return; }
    if (u.t === 'explorador') { if (h === 'nada') this.huir(u); else if (h === 'explorar') { u.via = []; u.iv = 0; } return; }
    // a una torre no se le va encima por su cuenta: solo si la habían mandado a pelear
    if (quien?.k === 'e' && u.nueva && h === 'nada' && !u.foco) { const a = u.d.vuela ? null : this.amparo(u.j, u.x, u.y, u.reg); if (a) this.mandar(u, 'ir', a[0], a[1]); return; }
    if (h !== 'nada' || u.foco || !esTropa(u.t) || !quien || quien.k === 'n' || (quien.k === 'e' && !u.bravo) || (quien.id === u.nolo && this.t < u.nohasta) || !this.puede(u, quien, u.bravo)) return;
    u.foco = quien.id;
    u.piensa = 1.2;
    u.cx = u.x;
    u.cy = u.y;
  }

  // ------------------------------------------------------------ los edificios

  private edificar(e: Edificio): void {
    const a = this.aldeas[e.j];
    if (e.avance < 1) return;
    const q = e.cola[0];
    if (q) {
      if (!q.va) {
        const pide = q.t === 'mejora' || esTecnica(q.t) ? 0 : UNIDADES[q.t].cupo;
        if (!pide || this.ocupa(e.j) + pide <= this.cupo(e.j)) q.va = true;
        else if (this.t - a.aviso > 12) { a.aviso = this.t; this.s.push({ s: 'lleno', j: e.j }); }
      }
      if (q.va && (q.falta -= PASO_D) <= 0) {
        e.cola.shift();
        if (q.t === 'mejora') { a.mejora = true; e.max += MEJORA.vida; e.vida += MEJORA.vida; this.s.push({ s: 'mejora', j: e.j }); } else if (esTecnica(q.t)) this.aprender(e.j, q.t); else this.salir(e, q.t);
      }
    }
    const f = e.d.dispara;
    if (!f || (e.reloj -= PASO_D) > 0) return;
    const l = this.unidades.filter((u) => u.j !== e.j && dist(u.x, u.y, e.x, e.y) < f.alcance + (e.d.lado > 1 ? 0.6 : 0)).sort((p, s) => dist(p.x, p.y, e.x, e.y) - dist(s.x, s.y, e.x, e.y) || p.id - s.id);
    if (!l.length) { e.reloj = 0.2; return; }
    e.reloj = f.cadencia;
    const n = e.t === 'centro' && a.mejora ? MEJORA.flechas : f.flechas, dano = f.dano * (1 + a.tec.puntas * SUMA.puntas);
    for (let i = 0; i < n; i++) { const u = l[i % l.length]; this.tirar({ de: e.id, a: u.id, j: e.j, clase: 'flecha', x0: e.x, y0: e.y, x: u.x, y: u.y, t: -i * 0.1, dura: Math.max(0.2, dist(e.x, e.y, u.x, u.y) / 11), dano, d: null, alto: true }); }
  }

  /** Alguien termina su entrenamiento y sale por el lado que da a su destino. Los barcos, por el lado del agua. Si ahí tira una torre, se aparta. */
  private salir(e: Edificio, t: UnidadId): void {
    const mar = Boolean(UNIDADES[t].mar), p = e.punto, reg = this.regionDe(e), lejos = p || obrero(t) ? null : this.amparo(e.j, e.x, e.y, reg), [hx, hy] = p ? [p.x, p.y] : lejos ?? [LADO_D / 2, LADO_D / 2];
    let x = e.x, y = e.y, d = Infinity;
    for (let b = -1; b <= e.d.lado; b++) for (let a = -1; a <= e.d.lado; a++) {
      if (a >= 0 && b >= 0 && a < e.d.lado && b < e.d.lado) continue;
      const u = e.x0 + a + 0.5, v = e.y0 + b + 0.5, c = celda(u, v);
      if (c < 0 || this.mapa.region[c] !== reg || this.cerrada(e.j, c)) continue;
      const q = mar && !p && !lejos ? this.mapa.costa(u, v) : dist(u, v, hx, hy);
      if (q < d) { d = q; x = u; y = v; }
    }
    if (d === Infinity) [x, y] = this.libre(e.j, e.x, e.y, reg);
    const u = this.nacer(e.j, t, x, y);
    // una barca sale a pescar sola si ya se vieron peces
    if (lejos) this.mandar(u, 'ir', lejos[0], lejos[1]);
    if (!p) { if (t === 'barca') this.oficio(u, 'comida'); return; }
    u.nueva = false;
    if (obrero(t)) {
      const n = this.ver(p.n);
      if (n?.k === 'n' && this.regionDe(n) === reg) { if (!this.aNodo(u, n)) this.oficio(u, NODOS[n.t].r, p); return; }
      if (t === 'aldeano' && n?.k === 'e' && n.t === 'huerta') { if (n.avance < 1) this.aObra(u, n); else if (!this.aHuerta(u, n)) this.oficio(u, 'comida'); return; }
      // el nodo que se había elegido ya se terminó: sigue con lo que haya ahí
      const cerca = p.n ? this.nodos.filter((q) => this.regionDe(q) === reg && dist(p.x, p.y, q.x, q.y) < 5).sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y) || a.id - b.id)[0] : undefined;
      if (cerca && this.oficio(u, NODOS[cerca.t].r, p)) return;
    }
    this.mandar(u, 'ir', p.x, p.y);
  }

  // ------------------------------------------------------------ avance

  /** Un paso de una décima de segundo. Devuelve lo que pasó, para dibujarlo. */
  paso(): SucesoD[] {
    // terminado no avanza más, pero todavía avisa lo último: alguien puede haberse rendido entre dos pasos
    if (this.fin) { const s = this.s; this.s = []; return s; }
    this.n++;
    for (const u of this.unidades) { u.ax = u.x; u.ay = u.y; u.anda = u.trabaja = false; if (u.reloj > 0) u.reloj -= PASO_D; }
    if (this.n % OTEAR === 0) this.otear();
    if (this.n % ACOMODAR === 0) for (const { precio } of this.aldeas) for (const r of RECURSOS_D) if (precio[r] !== MERCADO.precio) precio[r] += precio[r] < MERCADO.precio ? 1 : -1;
    for (const e of [...this.edificios]) if (e.vida > 0) this.edificar(e);
    const manos = new Map<number, number>();
    for (const u of [...this.unidades]) {
      // cayó una Gran Tinaja: nadie más hace nada
      if (this.fin) break;
      if (u.vida <= 0) continue;
      if (!u.d.vuela && this.cerrada(u.j, celda(u.x, u.y)) && this.escapar(u)) continue;
      const k = u.tarea;
      if (obrero(u.t) && u.piensa > 0) u.piensa -= PASO_D;
      if (k.h === 'juntar') this.juntar(u, k);
      else if (k.h === 'obra') this.obrar(u, k, manos);
      else if (k.h === 'huir') this.refugiado(u, k);
      else if (k.h === 'explorar') this.explorar(u, k);
      else if (k.h === 'subir') this.subir(u, k);
      else if (k.h === 'bajar') this.bajar(u, k);
      else this.pelear(u);
    }
    for (const t of [...this.tiros]) {
      if (this.fin) break;
      t.t += PASO_D;
      const a = this.ver(t.a);
      if (a && a.k === 'u' && t.clase !== 'olla') { t.x = a.x; t.y = a.y; }
      if (t.t < t.dura) continue;
      this.tiros.splice(this.tiros.indexOf(t), 1);
      this.s.push({ s: 'llega', t });
      const cerca = a && a.k !== 'n' && (t.clase !== 'olla' || this.hasta(t.x, t.y, a) < 0.7) ? a : null;
      if (cerca) this.lastimar(cerca, t.dano, t.d, t.j, t.de);
      if (t.clase !== 'flecha' && t.d) this.alrededor(cerca, t.x, t.y, t.d.area ?? 1, t.dano * 0.7, t.d, t.j, t.de);
    }
    this.separar();
    const s = this.s;
    this.s = [];
    return s;
  }

  /** Le construyeron encima, o quedó encerrado entre el monte y una obra nueva: sale por donde pueda y sigue con lo suyo. */
  private escapar(u: Unidad): boolean {
    const [x, y] = this.libre(u.j, u.x, u.y, u.reg), d = dist(u.x, u.y, x, y), k = Math.min(1, 0.32 / (d || 1)), t = u.tarea;
    if (d < 1e-6) return false;
    u.mx = (x - u.x) / d; u.my = (y - u.y) / d;
    u.x += (x - u.x) * k; u.y += (y - u.y) * k;
    u.anda = true;
    u.gesto = -1;
    u.via = [];
    u.iv = 0;
    u.atasco = 9;
    if (t.h === 'juntar' && t.f === 'junta') t.f = 'va';
    else if (t.h === 'obra') t.cerca = false;
    else if (t.h === 'ir' && k === 1) this.rumbear(u, t.x, t.y);
    return true;
  }

  /** Nadie queda parado encima de otro. */
  private separar(): void {
    const l = this.unidades, turno = (this.n >> 4) & 1;
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k], dx = b.x - a.x, m = (a.d.radio + b.d.radio) * (a.d.vuela && b.d.vuela ? 1.6 : 1);
      if (dx > m || dx < -m) continue;
      const dy = b.y - a.y;
      if (dy > m || dy < -m || a.d.mar !== b.d.mar || a.d.vuela !== b.d.vuela) continue;
      // quienes van y vienen trabajando no se estorban entre ellos
      if (a.t === b.t && obrero(a.t) && a.j === b.j && (a.anda || b.anda || (a.trabaja && b.trabaja))) continue;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= m) continue;
      const ux = d > 0.001 ? dx / d : i % 2 ? 1 : -1, uy = d > 0.001 ? dy / d : 0, o = (m - d) * 0.3;
      let fa = a.gesto >= 0 || a.trabaja ? 0.25 : 1, fb = b.gesto >= 0 || b.trabaja ? 0.25 : 1;
      // si caminan los dos cede uno solo: empujándose parejo hacia el mismo punto no pasaba ninguno
      if (a.anda && b.anda) { if (a.j === b.j ? a.id < b.id : a.j === turno) fa = 0; else fb = 0; }
      if (a.j === b.j) {
        // quien hace rato que no avanza se abre paso entre los suyos
        if (a.anda && a.quieto > 15) fa = 0;
        if (b.anda && b.quieto > 15) fb = 0;
        this.ocupado(a, b, m);
        this.ocupado(b, a, m);
      }
      this.empujar(a, -ux * o * fa, -uy * o * fa);
      this.empujar(b, ux * o * fb, uy * o * fb);
    }
  }

  /** A quien está parado, el empujón le corre también el puesto: si no, volvía y empujaba sin parar. */
  private empujar(u: Unidad, dx: number, dy: number): void {
    const { x, y } = u;
    if (this.pisa(u, x + dx, y + dy) && !u.anda && u.tarea.h === 'nada' && !u.foco) { u.cx += dx; u.cy += dy; }
  }

  /** Si en el lugar adonde va ya hay alguien de los suyos parado, alcanza con quedar al lado. */
  private ocupado(u: Unidad, q: Unidad, m: number): void {
    // si va a pegarle a alguien, el lugar de al lado sirve igual: no se queda por el camino
    if (!u.anda || q.anda || u.foco || !['ir', 'marchar', 'nada'].includes(u.tarea.h) || u.iv !== u.via.length - 1) return;
    if (dist(...u.via[u.iv], q.x, q.y) < m) this.queda(u);
  }
}
