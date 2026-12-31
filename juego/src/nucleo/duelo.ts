import {
  AL_EMPEZAR, ALDEANOS_AL_EMPEZAR, CARGA, COLA_MAX, CUPO_MAX, DURACION, EDIFICIOS_D, MEJORA, NODOS, RECURSOS_D, RITMO, UNIDADES,
  type CostoD, type DatosEdificio, type DatosUnidad, type EdificioId, type NodoId, type RecursoD, type UnidadId,
} from '../datos/duelo';
import { CENTROS_D, LADO_D, MapaDuelo } from './duelo_mapa';

/** Cada cuánto avanza el duelo, en segundos. */
export const PASO_D = 0.1;
export type Bando = 0 | 1;
type P = [number, number];

/** Lo que puede pedir quien juega. Son solo datos: así viajan igual por la red. */
export type Orden =
  | { o: 'ir' | 'marchar'; u: number[]; x: number; y: number }
  | { o: 'atacar'; u: number[]; a: number }
  | { o: 'juntar'; u: number[]; n: number }
  | { o: 'oficio'; u: number[]; r: RecursoD }
  | { o: 'levantar'; u: number[]; t: EdificioId; x: number; y: number }
  | { o: 'ayudar'; u: number[]; e: number }
  | { o: 'parar'; u: number[] }
  | { o: 'crear'; e: number; t: UnidadId }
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
  | { h: 'obra'; e: number; cerca: boolean }
  /** le pegaron: corre a la Gran Tinaja y vuelve al trabajo cuando pasa el susto */
  | { h: 'huir'; hasta: number };

export interface Unidad {
  k: 'u'; id: number; j: Bando; t: UnidadId; d: DatosUnidad;
  x: number; y: number;
  /** dónde estaba en el paso anterior, para dibujar el movimiento parejo */
  ax: number; ay: number;
  /** hacia dónde mira */
  mx: number; my: number;
  vida: number;
  tarea: Tarea;
  /** en qué estaba antes de que la mandaran a construir */
  antes: Tarea | null;
  via: P[]; iv: number;
  carga: number; de: RecursoD | null;
  reloj: number;
  /** segundos desde que empezó a dar un golpe, o −1 */
  gesto: number; pego: boolean;
  foco: number; piensa: number;
  /** de dónde salió a perseguir a alguien */
  cx: number; cy: number;
  /** casilla que tiene tomada para trabajar, o −1 */
  puesto: number;
  junta: number; atasco: number;
  anda: boolean; trabaja: boolean;
}

export interface EnCola { t: UnidadId | 'mejora'; falta: number; de: number; va: boolean }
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
}
export interface Nodo { k: 'n'; id: number; t: NodoId; x: number; y: number; c: number; queda: number; total: number; dib: number }
export interface TiroD { de: number; a: number; j: Bando; clase: 'flecha' | 'olla'; x0: number; y0: number; x: number; y: number; t: number; dura: number; dano: number; d: DatosUnidad | null; alto: boolean }

export type SucesoD =
  | { s: 'golpe'; u: Unidad; a: Unidad | Edificio }
  | { s: 'tiro'; t: TiroD }
  | { s: 'llega'; t: TiroD }
  | { s: 'cae'; u: Unidad }
  | { s: 'derrumbe'; e: Edificio }
  | { s: 'entrega'; u: Unidad; r: RecursoD; n: number }
  | { s: 'nace'; u: Unidad }
  | { s: 'cimiento'; e: Edificio }
  | { s: 'hecho'; e: Edificio }
  | { s: 'mejora'; j: Bando }
  | { s: 'agotado'; n: Nodo }
  | { s: 'alarma'; j: Bando; x: number; y: number }
  /** a alguien se le terminó lo que juntaba y no hay más cerca */
  | { s: 'sin'; j: Bando; r: RecursoD }
  | { s: 'lleno'; j: Bando }
  | { s: 'fin' };

export interface CuentaD { junto: Record<RecursoD, number>; creados: number; caidos: number; bajas: number; derribados: number; obras: number; valor: number }
interface Aldea { rec: Record<RecursoD, number>; mejora: boolean; cuenta: CuentaD; alarma: number; aviso: number }

const L = LADO_D, N = L * L;
const celda = (x: number, y: number) => (x < 0 || y < 0 || x >= L || y >= L ? -1 : Math.floor(y) * L + Math.floor(x));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by));
const valor = (c: CostoD) => RECURSOS_D.reduce((s, r) => s + (c[r] ?? 0), 0);
/** casillas en orden de cercanía al (0, 0), para repartir a la gente que marcha junta */
const RUEDA: P[] = [];
for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) RUEDA.push([x, y]);
RUEDA.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1] || a[1] - b[1] || a[0] - b[0]);
const GOLPE = 0.25, GESTO = 0.6;

/**
 * Las reglas de un duelo. No sabe nada de dibujos, de dedos ni de red: recibe órdenes y avanza de a pasos fijos.
 * Con la misma semilla y las mismas órdenes da siempre lo mismo, aunque se juegue en dos teléfonos distintos.
 */
export class Duelo {
  readonly mapa: MapaDuelo;
  n = 0;
  unidades: Unidad[] = [];
  edificios: Edificio[] = [];
  nodos: Nodo[] = [];
  tiros: TiroD[] = [];
  readonly aldeas: [Aldea, Aldea];
  fin: { gana: Bando | -1; por: 'centro' | 'gente' | 'rendicion' | 'tiempo' | 'abandono' | 'desfase' } | null = null;
  /** 1 donde no se puede pasar */
  readonly solido = new Uint8Array(N);
  /** quién ocupa cada casilla: un nodo o un edificio, también las huertas, que sí se pisan */
  readonly dueno = new Int32Array(N);
  private readonly porId = new Map<number, Unidad | Edificio | Nodo>();
  private readonly tomada = new Int32Array(N);
  private siguiente = 1;
  private s: SucesoD[] = [];

  constructor(readonly semilla: number) {
    this.mapa = new MapaDuelo(semilla);
    for (let c = 0; c < N; c++) if (!this.mapa.firme[c]) this.solido[c] = 1;
    for (const q of this.mapa.nodos) {
      const n: Nodo = { k: 'n', id: this.siguiente++, t: q.t, x: q.x + 0.5, y: q.y + 0.5, c: q.y * L + q.x, queda: q.queda, total: q.queda, dib: q.dib };
      this.nodos.push(n);
      this.porId.set(n.id, n);
      this.solido[n.c] = 1;
      this.dueno[n.c] = n.id;
    }
    const nueva = (): Aldea => ({ rec: { ...AL_EMPEZAR }, mejora: false, alarma: -99, aviso: -99, cuenta: { junto: { comida: 0, madera: 0, piedra: 0, oro: 0 }, creados: 0, caidos: 0, bajas: 0, derribados: 0, obras: 0, valor: 0 } });
    this.aldeas = [nueva(), nueva()];
    for (const j of [0, 1] as Bando[]) {
      const [x, y] = CENTROS_D[j], g = j ? -1 : 1;
      const c = this.poner(j, 'centro', x - 2, y - 2);
      c.avance = 1;
      c.vida = c.max;
      for (let i = 0; i < ALDEANOS_AL_EMPEZAR; i++) this.nacer(j, 'aldeano', x + g * (2.9 + (i % 2) * 0.1), y + g * (i * 1.1 - 1.6));
    }
    this.s = [];
  }

  get t(): number { return this.n * PASO_D; }
  get resta(): number { return Math.max(0, DURACION - this.t); }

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

  /** Cuánta gente hay, contando la que ya se está formando. */
  ocupa(j: Bando): number {
    let n = 0;
    for (const u of this.unidades) if (u.j === j) n += u.d.cupo;
    for (const e of this.edificios) if (e.j === j) for (const q of e.cola) if (q.va && q.t !== 'mejora') n += UNIDADES[q.t].cupo;
    return n;
  }

  cupo(j: Bando): number {
    let n = 0;
    for (const e of this.edificios) if (e.j === j && e.avance >= 1) n += e.d.cupo ?? 0;
    return Math.min(CUPO_MAX, n);
  }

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

  porQueNoLevantar(j: Bando, t: EdificioId): string | null {
    const d = EDIFICIOS_D[t];
    if (t === 'centro') return 'Hay una sola Gran Tinaja';
    if (d.mejora && !this.aldeas[j].mejora) return 'Primero mejora la Gran Tinaja';
    if (t === 'casa' && this.cupo(j) >= CUPO_MAX) return `Ya hay lugar para ${CUPO_MAX}`;
    return this.faltaPara(j, d.costo);
  }

  /** ¿Entra un edificio con la esquina en esa casilla? */
  cabe(j: Bando, t: EdificioId, x0: number, y0: number): boolean {
    const n = EDIFICIOS_D[t].lado, c = this.edificios.find((e) => e.j !== j && e.t === 'centro');
    for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) { const i = celda(x, y); if (i < 0 || this.solido[i] || this.dueno[i]) return false; }
    return !c || this.hasta(x0 + n / 2, y0 + n / 2, c) > 7;
  }

  /** Lo que vale cada aldea: decide si se acaba el tiempo. */
  puntos(j: Bando): number {
    let n = this.aldeas[j].cuenta.valor;
    for (const u of this.unidades) if (u.j === j) n += valor(u.d.costo);
    for (const e of this.edificios) if (e.j === j) n += e.t === 'centro' ? Math.round((e.vida / e.max) * 600) + (this.aldeas[j].mejora ? 480 : 0) : Math.round(valor(e.d.costo) * e.avance);
    return Math.floor(n / 10);
  }

  /** Un número que resume todo el estado: si en dos teléfonos da distinto, dejaron de jugar la misma partida. */
  huella(): number {
    let h = this.n | 0;
    const mete = (v: number) => { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; };
    for (const u of this.unidades) { mete(u.id); mete(Math.round(u.x * 512)); mete(Math.round(u.y * 512)); mete(Math.round(u.vida * 8)); }
    for (const e of this.edificios) { mete(e.id); mete(Math.round(e.vida * 8)); mete(Math.round(e.avance * 4096)); }
    for (const a of this.aldeas) for (const r of RECURSOS_D) mete(a.rec[r]);
    mete(this.nodos.length);
    return h >>> 0;
  }

  // ------------------------------------------------------------ órdenes

  /** Cumple una orden. Devuelve por qué no, o null si salió bien. */
  ordenar(j: Bando, o: Orden): string | null {
    if (this.fin) return 'El duelo ya terminó';
    const mios = 'u' in o ? [...new Set(o.u)].map((id) => this.unidad(id)).filter((u): u is Unidad => u?.j === j).sort((a, b) => a.id - b.id) : [];
    const aldeanos = mios.filter((u) => u.t === 'aldeano');
    switch (o.o) {
      case 'ir': case 'marchar': {
        if (!mios.length) return 'No hay nadie para mandar';
        const x = Math.max(1, Math.min(L - 1, o.x)), y = Math.max(1, Math.min(L - 1, o.y));
        mios.forEach((u, i) => {
          const [a, b] = mios.length > 1 ? RUEDA[Math.min(i, RUEDA.length - 1)] : [0, 0], [u1, v1] = this.libre(x + a * 0.8, y + b * 0.8);
          this.soltar(u);
          u.tarea = { h: u.t === 'aldeano' ? 'ir' : o.o, x: u1, y: v1 };
          this.rumbear(u, u1, v1);
        });
        return null;
      }
      case 'atacar': {
        const a = this.ver(o.a);
        if (!mios.length || !a || a.k === 'n' || a.j === j) return 'Ahí no hay a quién atacar';
        for (const u of mios) { this.soltar(u); u.tarea = { h: 'atacar', a: a.id }; u.foco = a.id; u.piensa = 0; }
        return null;
      }
      case 'juntar': {
        const n = this.ver(o.n);
        if (!aldeanos.length) return 'Solo los aldeanos juntan';
        if (n?.k === 'e' && n.t === 'huerta' && n.j === j) { for (const u of aldeanos) { this.soltar(u); if (n.avance < 1) this.aObra(u, n); else if (!this.aHuerta(u, n)) this.oficio(u, 'comida'); } return null; }
        if (n?.k !== 'n') return 'Ahí no hay nada para juntar';
        for (const u of aldeanos) { this.soltar(u); if (!this.aNodo(u, n)) this.oficio(u, NODOS[n.t].r, n); }
        return null;
      }
      case 'oficio': {
        if (!aldeanos.length) return 'Solo los aldeanos juntan';
        let van = 0;
        for (const u of aldeanos) { this.soltar(u); if (this.oficio(u, o.r)) van++; }
        return van ? null : o.r === 'comida' ? 'No quedan frutas cerca: construye una huerta' : `No queda ${o.r} a mano`;
      }
      case 'levantar': {
        const no = this.porQueNoLevantar(j, o.t);
        if (no) return no;
        if (!aldeanos.length) return 'Elige un aldeano para construir';
        if (!this.cabe(j, o.t, o.x, o.y)) return 'Ahí no entra';
        this.pagar(j, EDIFICIOS_D[o.t].costo);
        const e = this.poner(j, o.t, o.x, o.y);
        this.s.push({ s: 'cimiento', e });
        for (const u of aldeanos) { this.recordar(u); this.aObra(u, e); }
        return null;
      }
      case 'ayudar': {
        const e = this.edificio(o.e);
        if (!e || e.j !== j || !aldeanos.length) return 'Ahí no hay nada que hacer';
        if (e.avance >= 1 && e.vida >= e.max) return 'Ese edificio está sano';
        for (const u of aldeanos) { this.recordar(u); this.aObra(u, e); }
        return null;
      }
      case 'parar':
        for (const u of mios) { this.soltar(u); u.tarea = { h: 'nada' }; u.cx = u.x; u.cy = u.y; }
        return null;
      case 'crear': {
        const e = this.edificio(o.e);
        if (!e || !UNIDADES[o.t]) return 'Todavía no se puede';
        const no = this.porQueNoCrear(j, e, o.t);
        if (no) return no;
        this.pagar(j, UNIDADES[o.t].costo);
        e.cola.push({ t: o.t, falta: UNIDADES[o.t].seg, de: UNIDADES[o.t].seg, va: false });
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
        this.cobrar(j, q.t === 'mejora' ? MEJORA.costo : UNIDADES[q.t].costo);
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

  termina(gana: Bando | -1, por: NonNullable<Duelo['fin']>['por']): void {
    if (this.fin) return;
    this.fin = { gana, por };
    this.s.push({ s: 'fin' });
  }

  private pagar(j: Bando, c: CostoD): void { for (const r of RECURSOS_D) this.aldeas[j].rec[r] -= c[r] ?? 0; }
  private cobrar(j: Bando, c: CostoD): void { for (const r of RECURSOS_D) this.aldeas[j].rec[r] += c[r] ?? 0; }

  private poner(j: Bando, t: EdificioId, x0: number, y0: number): Edificio {
    const d = EDIFICIOS_D[t], m = d.lado / 2;
    const e: Edificio = { k: 'e', id: this.siguiente++, j, t, d, x: x0 + m, y: y0 + m, x0, y0, vida: Math.round(d.vida * 0.1), max: d.vida, avance: 0, cola: [], punto: null, reloj: 0, granjero: 0 };
    this.edificios.push(e);
    this.porId.set(e.id, e);
    for (let y = y0; y < y0 + d.lado; y++) for (let x = x0; x < x0 + d.lado; x++) { const c = y * L + x; this.dueno[c] = e.id; if (t !== 'huerta') this.solido[c] = 1; }
    return e;
  }

  private quitar(e: Edificio): void {
    e.vida = 0;
    for (let y = e.y0; y < e.y0 + e.d.lado; y++) for (let x = e.x0; x < e.x0 + e.d.lado; x++) { const c = y * L + x; this.dueno[c] = 0; this.solido[c] = 0; }
    this.edificios = this.edificios.filter((q) => q !== e);
    this.porId.delete(e.id);
    this.s.push({ s: 'derrumbe', e });
  }

  private nacer(j: Bando, t: UnidadId, x: number, y: number): Unidad {
    const d = UNIDADES[t], m = j ? -1 : 1;
    const u: Unidad = {
      k: 'u', id: this.siguiente++, j, t, d, x, y, ax: x, ay: y, mx: m * 0.7, my: m * 0.7, vida: d.vida, tarea: { h: 'nada' }, antes: null, via: [], iv: 0, carga: 0, de: null, reloj: 0, gesto: -1, pego: false,
      foco: 0, piensa: 0, cx: x, cy: y, puesto: -1, junta: 0, atasco: 0, anda: false, trabaja: false,
    };
    this.unidades.push(u);
    this.porId.set(u.id, u);
    this.aldeas[j].cuenta.creados++;
    this.s.push({ s: 'nace', u });
    return u;
  }

  // ------------------------------------------------------------ caminos

  private readonly g = new Int32Array(N);
  private readonly de = new Int32Array(N);
  private readonly sello = new Int32Array(N);
  private readonly cerrado = new Int32Array(N);
  private vuelta = 0;
  private readonly hF = new Int32Array(N * 9);
  private readonly hC = new Int32Array(N * 9);

  /** La casilla libre más cercana a un punto. */
  libre(x: number, y: number): P {
    const c = celda(x, y);
    if (c >= 0 && !this.solido[c]) return [x, y];
    const i = Math.max(0, Math.min(L - 1, Math.floor(x))), j = Math.max(0, Math.min(L - 1, Math.floor(y)));
    for (let r = 1; r < L; r++) {
      let mejor: P | null = null, d = Infinity;
      for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const u = i + a, v = j + b, k = celda(u, v);
        if (k < 0 || this.solido[k]) continue;
        const q = (u + 0.5 - x) * (u + 0.5 - x) + (v + 0.5 - y) * (v + 0.5 - y);
        if (q < d) { d = q; mejor = [u + 0.5, v + 0.5]; }
      }
      if (mejor) return mejor;
    }
    return [x, y];
  }

  /**
   * Camino más corto (A*) hasta alguna casilla libre del rectángulo. Si no se puede llegar, se acerca lo más posible.
   * `id` es quien camina, para no elegir un lugar de trabajo que ya tomó otro; con 0 no importa.
   */
  private camino(x: number, y: number, x0: number, y0: number, x1: number, y1: number, id: number): { via: P[]; llega: boolean; fin: number } {
    const ini = celda(x, y), { g, de, sello, cerrado, hF, hC, solido } = this, v = ++this.vuelta;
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
      if (hc === 0 && (!id || !dueno || dueno === id) && (!solido[c] || c === ini)) { mejor = c; llega = true; break; }
      const cx = c % L, cy = (c - cx) / L;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        if (!a && !b) continue;
        const X = cx + a, Y = cy + b;
        if (X < 0 || Y < 0 || X >= L || Y >= L) continue;
        const q = Y * L + X;
        if (cerrado[q] === v || solido[q]) continue;
        if (a && b && (solido[cy * L + X] || solido[Y * L + cx])) continue;      // sin cortar esquinas
        const costo = g[c] + (a && b ? 14 : 10);
        if (sello[q] === v && g[q] <= costo) continue;
        sello[q] = v; g[q] = costo; de[q] = c;
        mete(costo + h(q), q);
      }
    }
    const l: P[] = [];
    for (let c = mejor; c >= 0 && c !== ini; c = de[c]) { const cx = c % L; l.push([cx + 0.5, (c - cx) / L + 0.5]); }
    l.reverse();
    // se saltan los puntos que sobran: adonde se puede ir derecho, se va derecho
    const via: P[] = [];
    let px = x, py = y;
    for (let i = 0; i < l.length; i++) if (i + 1 === l.length || !this.recto(px, py, l[i + 1][0], l[i + 1][1])) { via.push(l[i]); [px, py] = l[i]; }
    return { via, llega, fin: mejor };
  }

  /** ¿Se puede ir en línea recta sin rozar nada? */
  private recto(ax: number, ay: number, bx: number, by: number): boolean {
    const d = dist(ax, ay, bx, by), n = Math.max(1, Math.ceil(d * 4)), lx = (-(by - ay) / (d || 1)) * 0.27, ly = ((bx - ax) / (d || 1)) * 0.27;
    for (let k = 1; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, y = ay + ((by - ay) * k) / n, a = celda(x + lx, y + ly), b = celda(x - lx, y - ly);
      if (a < 0 || b < 0 || this.solido[a] || this.solido[b]) return false;
    }
    return true;
  }

  /** Pone a alguien en camino hacia un punto. */
  private rumbear(u: Unidad, x: number, y: number): boolean {
    const [a, b] = this.libre(x, y), i = Math.floor(a), j = Math.floor(b), q = this.camino(u.x, u.y, i, j, i, j, 0);
    u.via = q.via;
    u.iv = 0;
    u.atasco = 0;
    if (q.llega) { if (u.via.length) u.via[u.via.length - 1] = [a, b]; else u.via = [[a, b]]; }
    return q.llega;
  }

  /** Pone a alguien en camino hasta quedar al lado de algo. Si va a trabajar, se guarda el lugar. */
  private arrimar(u: Unidad, a: Edificio | Nodo, trabajo: boolean): boolean {
    const [x0, y0, n] = a.k === 'n' ? [a.c % L, Math.floor(a.c / L), 1] : [a.x0, a.y0, a.d.lado];
    if (u.puesto >= 0) { this.tomada[u.puesto] = 0; u.puesto = -1; }
    const q = this.camino(u.x, u.y, x0 - 1, y0 - 1, x0 + n, y0 + n, trabajo ? u.id : 0);
    u.via = q.via;
    u.iv = 0;
    u.atasco = 0;
    if (trabajo && q.llega) { this.tomada[q.fin] = u.id; u.puesto = q.fin; }
    return q.llega;
  }

  private pisa(u: Unidad, x: number, y: number): boolean {
    const c = celda(x, y);
    if (c >= 0 && (!this.solido[c] || this.solido[celda(u.x, u.y)])) { u.x = x; u.y = y; return true; }
    return false;
  }

  /** Avanza por su camino. Devuelve true cuando llegó. */
  private camina(u: Unidad): boolean {
    let falta = u.d.vel * (u.carga >= CARGA ? 0.92 : 1) * PASO_D;
    while (falta > 1e-6 && u.iv < u.via.length) {
      const [x, y] = u.via[u.iv], dx = x - u.x, dy = y - u.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 0.02) { u.iv++; continue; }
      const k = Math.min(1, falta / d), nx = u.x + dx * k, ny = u.y + dy * k;
      u.mx = dx / d; u.my = dy / d;
      if (this.pisa(u, nx, ny)) { if (k === 1) u.iv++; }
      else if (!this.pisa(u, nx, u.y) && !this.pisa(u, u.x, ny)) { u.atasco++; break; }
      else u.atasco++;
      u.anda = true;
      falta -= d * k;
      if (u.atasco > 6 && u.via.length) { const [fx, fy] = u.via[u.via.length - 1]; this.rumbear(u, fx, fy); break; }
    }
    return u.iv >= u.via.length;
  }

  // ------------------------------------------------------------ el trabajo

  /** Deja lo que estaba haciendo. */
  private soltar(u: Unidad): void {
    if (u.puesto >= 0) { this.tomada[u.puesto] = 0; u.puesto = -1; }
    if (u.tarea.h === 'juntar') { const h = this.edificio(u.tarea.n); if (h?.granjero === u.id) h.granjero = 0; }
    u.via = [];
    u.iv = 0;
    u.foco = 0;
    u.gesto = -1;
    u.antes = null;
    u.trabaja = false;
  }

  /** Lo mismo, pero se acuerda de qué juntaba para volver cuando termine la obra. */
  private recordar(u: Unidad): void {
    const a = u.tarea.h === 'juntar' ? u.tarea : u.antes;
    this.soltar(u);
    u.antes = a;
  }

  private aObra(u: Unidad, e: Edificio): void {
    this.arrimar(u, e, true);
    u.tarea = { h: 'obra', e: e.id, cerca: false };
  }

  private aNodo(u: Unidad, n: Nodo): boolean {
    if (!this.arrimar(u, n, true)) return false;
    const { r } = NODOS[n.t];
    if (u.de !== r) { u.carga = 0; u.de = r; }
    u.tarea = { h: 'juntar', n: n.id, r, f: 'va', a: 0 };
    return true;
  }

  private aHuerta(u: Unidad, e: Edificio): boolean {
    const g = this.unidad(e.granjero);
    if (g && g !== u && g.tarea.h === 'juntar' && g.tarea.n === e.id) return false;
    if (!this.rumbear(u, e.x - 0.55 + (e.id % 3) * 0.3, e.y + 0.45)) return false;
    e.granjero = u.id;
    if (u.de !== 'comida') { u.carga = 0; u.de = 'comida'; }
    u.tarea = { h: 'juntar', n: e.id, r: 'comida', f: 'va', a: 0 };
    return true;
  }

  /** El lugar más cercano para dejar lo que se junta. */
  private entrega(j: Bando, x: number, y: number): Edificio | undefined {
    let mejor = this.centro(j), d = mejor ? this.hasta(x, y, mejor) : Infinity;
    for (const e of this.edificios) if (e.j === j && e.d.recibe && e.avance >= 1) { const q = this.hasta(x, y, e); if (q < d) { d = q; mejor = e; } }
    return mejor;
  }

  /** Busca dónde juntar un recurso, cerca de quien lo pide y de un depósito. Con `cerca`, sin alejarse de ahí. */
  private oficio(u: Unidad, r: RecursoD, cerca?: { x: number; y: number }): boolean {
    const x = cerca?.x ?? u.x, y = cerca?.y ?? u.y, l: { n: Nodo; v: number }[] = [], van = new Map<number, number>();
    for (const q of this.unidades) if (q !== u && q.tarea.h === 'juntar') van.set(q.tarea.n, (van.get(q.tarea.n) ?? 0) + 1);
    for (const n of this.nodos) {
      if (NODOS[n.t].r !== r) continue;
      const d = dist(x, y, n.x, n.y), e = this.entrega(u.j, n.x, n.y);
      if (!e || (cerca && d > 9)) continue;
      const v = d * (cerca ? 1 : 0.5) + this.hasta(n.x, n.y, e) * (cerca ? 0.5 : 1.5) + (van.get(n.id) ?? 0) * 1.1;
      l.push({ n, v });
    }
    l.sort((a, b) => a.v - b.v || a.n.id - b.n.id);
    // de los árboles de adentro del monte no hay de dónde agarrarse: se prueban unos cuantos
    let pruebas = 0;
    for (const { n, v } of l) {
      if (r === 'comida' && v > 24) break;
      if (!this.alLado(n)) continue;
      if (this.aNodo(u, n)) return true;
      if (++pruebas > 5) break;
    }
    if (r === 'comida') for (const e of this.edificios.filter((q) => q.j === u.j && q.t === 'huerta' && q.avance >= 1).sort((a, b) => this.hasta(x, y, a) - this.hasta(x, y, b) || a.id - b.id)) if (this.aHuerta(u, e)) return true;
    return false;
  }

  /** ¿Queda alguna casilla libre al lado para trabajar? */
  private alLado(n: Nodo): boolean {
    const x = n.c % L, y = Math.floor(n.c / L);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const c = celda(x + a, y + b); if (c >= 0 && !this.solido[c] && !this.tomada[c]) return true; }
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
      if (!e || e.avance < 1) { const q = this.entrega(u.j, u.x, u.y); if (q) { k.a = q.id; this.arrimar(u, q, false); } return; }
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
    u.junta += PASO_D * RITMO[huerta ? 'huerta' : k.r] * (this.aldeas[u.j].mejora ? MEJORA.junta : 1);
    if (u.junta < 1) return;
    u.junta -= 1;
    u.carga++;
    if (n.k === 'n' && --n.queda <= 0) this.agotar(n);
    if (u.carga >= CARGA) this.llevar(u, k);
  }

  private llevar(u: Unidad, k: Extract<Tarea, { h: 'juntar' }>): void {
    const e = this.entrega(u.j, u.x, u.y);
    if (!e) return;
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
    if (this.oficio(u, r, a) || this.oficio(u, r)) return;
    u.tarea = { h: 'nada' };
    const q = this.aldeas[u.j];
    if (this.t - q.aviso > 12) { q.aviso = this.t; this.s.push({ s: 'sin', j: u.j, r }); }
  }

  private agotar(n: Nodo): void {
    this.nodos = this.nodos.filter((q) => q !== n);
    this.porId.delete(n.id);
    this.solido[n.c] = 0;
    this.dueno[n.c] = 0;
    this.s.push({ s: 'agotado', n });
  }

  private huir(u: Unidad): void {
    const c = this.centro(u.j);
    if (!c || this.hasta(u.x, u.y, c) < 4) return;
    this.recordar(u);
    this.arrimar(u, c, false);
    u.tarea = { h: 'huir', hasta: this.t + 7 };
  }

  private refugiado(u: Unidad, k: Extract<Tarea, { h: 'huir' }>): void {
    if (!this.camina(u) || this.t < k.hasta) return;
    if (this.unidades.some((q) => q.j !== u.j && q.t !== 'aldeano' && dist(q.x, q.y, u.x, u.y) < 9)) { k.hasta = this.t + 2; return; }
    const { antes } = u;
    u.piensa = 6;
    this.soltar(u);
    u.tarea = { h: 'nada' };
    if (antes?.h === 'juntar') { if (!this.oficio(u, antes.r)) this.seguir(u, antes.r); }
  }

  private obrar(u: Unidad, k: Extract<Tarea, { h: 'obra' }>, manos: Map<number, number>): void {
    const e = this.edificio(k.e);
    if (!e || (e.avance >= 1 && e.vida >= e.max)) { this.terminoObra(u, e); return; }
    if (!k.cerca) {
      if (!this.camina(u)) return;
      if (this.hasta(u.x, u.y, e) > 0.95 && !(e.t === 'huerta' && this.hasta(u.x, u.y, e) < 0.01)) { if (u.atasco++ > 12) { u.atasco = 0; if (!this.arrimar(u, e, true)) this.arrimar(u, e, false); } return; }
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
      if (e.avance >= 1) { this.aldeas[e.j].cuenta.obras++; this.s.push({ s: 'hecho', e }); }
    } else e.vida = Math.min(e.max, e.vida + e.max * k1 * 0.7);
  }

  /** Terminó de construir: sigue con lo que tenga más sentido. */
  private terminoObra(u: Unidad, e: Edificio | undefined): void {
    const { antes } = u;
    this.soltar(u);
    u.tarea = { h: 'nada' };
    if (e?.t === 'huerta' && this.aHuerta(u, e)) return;
    // si dejaron otra obra a medias cerca, va para allá
    const otra = this.edificios.filter((q) => q.j === u.j && q.avance < 1 && this.hasta(u.x, u.y, q) < 12).sort((a, b) => this.hasta(u.x, u.y, a) - this.hasta(u.x, u.y, b) || a.id - b.id)[0];
    if (otra) { this.aObra(u, otra); u.antes = antes; return; }
    if (e?.t === 'deposito') {
      const n = this.nodos.filter((q) => dist(e.x, e.y, q.x, q.y) < 6).sort((a, b) => dist(e.x, e.y, a.x, a.y) - dist(e.x, e.y, b.x, b.y) || a.id - b.id)[0];
      if (n && this.oficio(u, NODOS[n.t].r, e)) return;
    }
    if (antes?.h === 'juntar') this.seguir(u, antes.r);
  }

  // ------------------------------------------------------------ la pelea

  /** A quién conviene atacar desde acá. */
  private blanco(u: Unidad, radio: number, casas: number): Unidad | Edificio | null {
    let mejor: Unidad | Edificio | null = null, v = Infinity;
    for (const q of this.unidades) {
      if (q.j === u.j) continue;
      const d = dist(u.x, u.y, q.x, q.y);
      if (d > radio || (u.d.minimo && d < u.d.minimo)) continue;
      const k = d + (q.t === 'aldeano' ? 1.6 : 0) - ((u.d.contra[q.t] ?? 1) - 1) * 0.9 + (u.t === 'cucharon' ? 6 : 0);
      if (k < v) { v = k; mejor = q; }
    }
    if (mejor && u.t !== 'cucharon') return mejor;
    for (const e of this.edificios) {
      if (e.j === u.j) continue;
      const d = this.hasta(u.x, u.y, e);
      if (d > casas) continue;
      const k = d - (e.d.dispara && e.avance >= 1 ? 2 : 0) + (e.t === 'huerta' ? 2 : 0);
      if (k < v) { v = k; mejor = e; }
    }
    return mejor;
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
    if (!a || a.k === 'n' || a.j === u.j) {
      a = undefined;
      u.foco = 0;
      if (k.h === 'atacar') { this.queda(u); return; }
    }
    // cada tanto mira si hay alguien mejor a quien atacar
    if (k.h !== 'atacar' && u.t !== 'aldeano' && u.piensa <= 0) {
      u.piensa = 0.4 + (u.id % 3) * 0.1;
      const lejos = u.d.alcance > 3 ? u.d.alcance + 1.6 : 5.4, q = this.blanco(u, lejos, k.h === 'marchar' ? 3.4 : 8.5);
      if (q && q.id !== u.foco && (!a || a.k === 'e' || dist(u.x, u.y, q.x, q.y) < dist(u.x, u.y, a.x, a.y) - 1.2)) { if (!a) { u.cx = u.x; u.cy = u.y; } a = q; u.foco = q.id; u.via = []; u.iv = 0; }
    }
    if (!a) {
      if (k.h === 'marchar' && (!u.via.length || u.iv >= u.via.length) && dist(u.x, u.y, k.x, k.y) > 0.9) this.rumbear(u, k.x, k.y);
      if (k.h === 'marchar') { if (this.camina(u)) this.queda(u); }
      else if (dist(u.x, u.y, u.cx, u.cy) > 1.4) { if (u.iv >= u.via.length) this.rumbear(u, u.cx, u.cy); this.camina(u); }
      return;
    }
    // si se aleja demasiado de su lugar, vuelve
    if (k.h === 'nada' && dist(u.x, u.y, u.cx, u.cy) > 10.5) { u.foco = 0; u.piensa = 2.5; this.rumbear(u, u.cx, u.cy); return; }
    const d = this.hasta(u.x, u.y, a), alcance = u.d.alcance + (a.k === 'e' ? 0.12 : 0);
    if (d <= alcance && !(u.d.minimo && dist(u.x, u.y, a.x, a.y) < u.d.minimo && a.k === 'u')) {
      u.via = [];
      u.iv = 0;
      this.mirar(u, a.x, a.y);
      if (u.reloj <= 0) { u.gesto = 0; u.pego = false; u.reloj = u.d.cadencia; }
      return;
    }
    if (u.iv >= u.via.length || (a.k === 'u' && u.piensa <= 0.1)) {
      if (a.k === 'u') this.rumbear(u, a.x, a.y);
      else if (d > 1 || u.d.alcance > 1) this.arrimar(u, a, false);
      else u.via = [[Math.max(a.x - a.d.lado / 2, Math.min(a.x + a.d.lado / 2, u.x)), Math.max(a.y - a.d.lado / 2, Math.min(a.y + a.d.lado / 2, u.y))]], u.iv = 0;
      if (k.h === 'atacar' || u.piensa <= 0.1) u.piensa = 0.6;
    }
    this.camina(u);
  }

  /** Se queda cuidando el lugar donde está. */
  private queda(u: Unidad): void {
    u.tarea = { h: 'nada' };
    u.via = [];
    u.iv = 0;
    u.cx = u.x;
    u.cy = u.y;
    u.piensa = 0;
  }

  private golpear(u: Unidad, a: Unidad | Edificio): void {
    if (u.d.tiro) {
      const d = dist(u.x, u.y, a.x, a.y);
      this.tirar({ de: u.id, a: a.id, j: u.j, clase: u.d.tiro, x0: u.x, y0: u.y, x: a.x, y: a.y, t: 0, dura: Math.max(0.15, d / (u.d.tiro === 'olla' ? 5.5 : 11)), dano: u.d.dano, d: u.d, alto: false });
      return;
    }
    if (this.hasta(u.x, u.y, a) > u.d.alcance + 0.7) return;
    this.s.push({ s: 'golpe', u, a });
    this.lastimar(a, u.d.dano, u.d, u.j, u.id);
    if (u.d.area) this.alrededor(a, a.x, a.y, u.d.area, u.d.dano * 0.6, u.d, u.j, u.id);
  }

  private tirar(t: TiroD): void {
    this.tiros.push(t);
    this.s.push({ s: 'tiro', t });
  }

  private alrededor(menos: Unidad | Edificio | null, x: number, y: number, radio: number, dano: number, d: DatosUnidad, j: Bando, de: number): void {
    for (const q of [...this.unidades]) if (q.j !== j && q !== menos && dist(x, y, q.x, q.y) - q.d.radio < radio) this.lastimar(q, dano, d, j, de);
  }

  private lastimar(a: Unidad | Edificio, dano: number, d: DatosUnidad | null, j: Bando, de: number): void {
    if (a.vida <= 0) return;
    const k = d ? d.contra[a.k === 'u' ? a.t : 'edificio'] ?? 1 : a.k === 'u' ? 1 : 0.3, n = Math.max(1, dano * k - (a.k === 'u' ? a.d.coraza ?? 0 : 0));
    a.vida -= n;
    const suya = this.aldeas[a.j], mia = this.aldeas[j];
    if (this.t - suya.alarma > 9 && (a.k === 'e' || a.t === 'aldeano')) { suya.alarma = this.t; this.s.push({ s: 'alarma', j: a.j, x: a.x, y: a.y }); }
    if (a.k === 'u' && a.t === 'aldeano' && a.vida > 0 && a.piensa <= 0 && a.tarea.h !== 'huir' && a.tarea.h !== 'atacar' && a.tarea.h !== 'ir') this.huir(a);
    if (a.k === 'u' && a.t !== 'aldeano' && a.tarea.h === 'nada' && !a.foco) { a.foco = de; a.piensa = 1.2; a.cx = a.x; a.cy = a.y; }
    if (a.vida > 0) return;
    a.vida = 0;
    mia.cuenta.valor += Math.round(valor(a.d.costo) * 0.5);
    if (a.k === 'u') {
      this.soltar(a);
      suya.cuenta.caidos++;
      mia.cuenta.bajas++;
      this.unidades = this.unidades.filter((q) => q !== a);
      this.porId.delete(a.id);
      this.s.push({ s: 'cae', u: a });
      // sin gente y sin con qué criar más, no hay nada que hacer
      if (!this.unidades.some((q) => q.j === a.j) && suya.rec.comida < UNIDADES.aldeano.costo.comida! && !this.edificios.some((e) => e.j === a.j && e.cola.some((q) => q.t !== 'mejora'))) this.termina(j, 'gente');
      return;
    }
    mia.cuenta.derribados++;
    const centro = a.t === 'centro';
    if (centro) this.termina(j, 'centro');
    this.quitar(a);
  }

  // ------------------------------------------------------------ los edificios

  private edificar(e: Edificio): void {
    const a = this.aldeas[e.j];
    if (e.avance < 1) return;
    const q = e.cola[0];
    if (q) {
      if (!q.va) {
        const pide = q.t === 'mejora' ? 0 : UNIDADES[q.t].cupo;
        if (!pide || this.ocupa(e.j) + pide <= this.cupo(e.j)) q.va = true;
        else if (this.t - a.aviso > 12) { a.aviso = this.t; this.s.push({ s: 'lleno', j: e.j }); }
      }
      if (q.va && (q.falta -= PASO_D) <= 0) {
        e.cola.shift();
        if (q.t === 'mejora') { a.mejora = true; e.max += MEJORA.vida; e.vida += MEJORA.vida; this.s.push({ s: 'mejora', j: e.j }); } else this.salir(e, q.t);
      }
    }
    const f = e.d.dispara;
    if (!f || (e.reloj -= PASO_D) > 0) return;
    const l = this.unidades.filter((u) => u.j !== e.j && dist(u.x, u.y, e.x, e.y) < f.alcance + (e.d.lado > 1 ? 0.6 : 0)).sort((p, s) => dist(p.x, p.y, e.x, e.y) - dist(s.x, s.y, e.x, e.y) || p.id - s.id);
    if (!l.length) { e.reloj = 0.2; return; }
    e.reloj = f.cadencia;
    const n = e.t === 'centro' && a.mejora ? MEJORA.flechas : f.flechas;
    for (let i = 0; i < n; i++) { const u = l[i % l.length]; this.tirar({ de: e.id, a: u.id, j: e.j, clase: 'flecha', x0: e.x, y0: e.y, x: u.x, y: u.y, t: -i * 0.1, dura: Math.max(0.2, dist(e.x, e.y, u.x, u.y) / 11), dano: f.dano, d: null, alto: true }); }
  }

  /** Alguien termina su entrenamiento y sale por el lado que da a su destino. */
  private salir(e: Edificio, t: UnidadId): void {
    const p = e.punto, m = LADO_D / 2, hx = p?.x ?? m, hy = p?.y ?? m;
    let x = e.x, y = e.y, d = Infinity;
    for (let b = -1; b <= e.d.lado; b++) for (let a = -1; a <= e.d.lado; a++) {
      if (a >= 0 && b >= 0 && a < e.d.lado && b < e.d.lado) continue;
      const u = e.x0 + a + 0.5, v = e.y0 + b + 0.5, c = celda(u, v);
      if (c < 0 || this.solido[c]) continue;
      const q = dist(u, v, hx, hy);
      if (q < d) { d = q; x = u; y = v; }
    }
    if (d === Infinity) [x, y] = this.libre(e.x, e.y);
    const u = this.nacer(e.j, t, x, y);
    if (!p) return;
    if (t !== 'aldeano') { u.tarea = { h: 'marchar', x: p.x, y: p.y }; this.rumbear(u, p.x, p.y); return; }
    const n = this.ver(p.n);
    if (n?.k === 'n') { if (!this.aNodo(u, n)) this.oficio(u, NODOS[n.t].r, p); return; }
    if (n?.k === 'e' && n.t === 'huerta') { if (n.avance < 1) this.aObra(u, n); else if (!this.aHuerta(u, n)) this.oficio(u, 'comida'); return; }
    // el nodo que se había elegido ya se terminó: sigue con lo que haya ahí
    const cerca = p.n ? this.nodos.filter((q) => dist(p.x, p.y, q.x, q.y) < 5).sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y) || a.id - b.id)[0] : undefined;
    if (cerca && this.oficio(u, NODOS[cerca.t].r, p)) return;
    u.tarea = { h: 'ir', x: p.x, y: p.y };
    this.rumbear(u, p.x, p.y);
  }

  // ------------------------------------------------------------ avance

  /** Un paso de una décima de segundo. Devuelve lo que pasó, para dibujarlo. */
  paso(): SucesoD[] {
    // terminado no avanza más, pero todavía avisa lo último: alguien puede haberse rendido entre dos pasos
    if (this.fin) { const s = this.s; this.s = []; return s; }
    this.n++;
    for (const u of this.unidades) { u.ax = u.x; u.ay = u.y; u.anda = u.trabaja = false; if (u.reloj > 0) u.reloj -= PASO_D; }
    for (const e of [...this.edificios]) if (e.vida > 0) this.edificar(e);
    const manos = new Map<number, number>();
    for (const u of [...this.unidades]) {
      // cayó una Gran Tinaja: nadie más hace nada
      if (this.fin) break;
      if (u.vida <= 0) continue;
      // si le construyeron encima, sale por donde pueda
      if (this.solido[celda(u.x, u.y)]) { const [x, y] = this.libre(u.x, u.y), d = dist(u.x, u.y, x, y), k = Math.min(1, 0.32 / (d || 1)); u.x += (x - u.x) * k; u.y += (y - u.y) * k; u.anda = true; u.atasco = 9; continue; }
      const k = u.tarea;
      if (u.t === 'aldeano' && u.piensa > 0) u.piensa -= PASO_D;
      if (k.h === 'juntar') this.juntar(u, k);
      else if (k.h === 'obra') this.obrar(u, k, manos);
      else if (k.h === 'huir') this.refugiado(u, k);
      else this.pelear(u);
    }
    for (const t of [...this.tiros]) {
      if (this.fin) break;
      t.t += PASO_D;
      const a = this.ver(t.a);
      if (a && a.k === 'u' && t.clase === 'flecha') { t.x = a.x; t.y = a.y; }
      if (t.t < t.dura) continue;
      this.tiros.splice(this.tiros.indexOf(t), 1);
      this.s.push({ s: 'llega', t });
      const cerca = a && a.k !== 'n' && (t.clase === 'flecha' || this.hasta(t.x, t.y, a) < 0.7) ? a : null;
      if (cerca) this.lastimar(cerca, t.dano, t.d, t.j, t.de);
      if (t.clase === 'olla' && t.d) this.alrededor(cerca, t.x, t.y, t.d.area ?? 1, t.dano * 0.7, t.d, t.j, t.de);
    }
    this.separar();
    if (!this.fin && this.t >= DURACION) { const a = this.puntos(0), b = this.puntos(1); this.termina(a === b ? -1 : a > b ? 0 : 1, 'tiempo'); }
    const s = this.s;
    this.s = [];
    return s;
  }

  /** Nadie queda parado encima de otro. */
  private separar(): void {
    const l = this.unidades;
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k], dx = b.x - a.x, m = a.d.radio + b.d.radio;
      if (dx > m || dx < -m) continue;
      const dy = b.y - a.y;
      if (dy > m || dy < -m) continue;
      // los aldeanos que van y vienen no se estorban entre ellos
      if (a.t === 'aldeano' && b.t === 'aldeano' && a.j === b.j && (a.anda || b.anda || (a.trabaja && b.trabaja))) continue;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= m) continue;
      const ux = d > 0.001 ? dx / d : i % 2 ? 1 : -1, uy = d > 0.001 ? dy / d : 0, o = (m - d) * 0.3, fa = a.gesto >= 0 || a.trabaja ? 0.25 : 1, fb = b.gesto >= 0 || b.trabaja ? 0.25 : 1;
      this.pisa(a, a.x - ux * o * fa, a.y - uy * o * fa);
      this.pisa(b, b.x + ux * o * fb, b.y + uy * o * fb);
    }
  }
}
