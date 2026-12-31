import { ADORNOS, CRECE, EDIFICIOS, NIVEL_MAX, OBSTACULOS, TERRENOS, TERRENO_DE, TINAJA } from '../datos/edificios';
import type { NivelRival } from '../datos/duelo';
import { ENCARGOS, type Encargo } from '../datos/encargos';
import { FORTALEZAS, fortalezaPorId, type Fortaleza } from '../datos/fortalezas';
import { LOGROS, PREMIO_LOGRO, RUTAS, TAREAS, ligaDe, tareaPorId, type Logro, type Tarea } from '../datos/logros';
import { ORDEN_MISIONES, misionPorId } from '../datos/misiones';
import { DRAGONES, ESPECIES, HEROES, HEROE_IDS, RESECOS, RULETA, TROPAS, TROPA_IDS } from '../datos/tropas';
import { ESPERAS, ROBO, bandaDe, buscarClaro, enClaro, sanearCampamento } from './campamento';
import { FILAS, LADO, LADO_VIEJO, PARCELA, PARCELAS, PRIMERAS, VERSION, agrandar, casilla, centroParcela, enMapa, parcelaDe, sumaParcela, tieneParcela, zonaDe } from './mundo';
import { type Amigo, type Campamento, Impedimento, NOMBRE_RECURSO, RECURSOS, type Costo, type Dragon, type Especie, type Estado, type HeroeId, type Pieza, type Recurso, type TropaId } from './tipos';
import { Emisor, azar, entre } from './util';

export type Avisos = {
  cambio: undefined;
  pieza: { que: 'nueva' | 'cambia' | 'mueve' | 'quita'; p: Pieza };
  cosecha: { p: Pieza; rec: Recurso; n: number };
  gana: { costo: Costo; p?: Pieza };
  termina: Pieza;
  entrena: { p: Pieza; t: TropaId };
  dragon: { que: 'nace' | 'crece' | 'sube' | 'come' | 'llega'; d: Dragon };
  nivel: number;
  encargo: Encargo;
  heroe: HeroeId;
  logro: Logro;
  tarea: Tarea;
  parcela: number;
  suelo: number[];
  campamento: Campamento;
};

export interface ResultadoBatalla {
  mision: string;
  gana: boolean;
  estrellas: number;
  caidos: Partial<Record<TropaId, number>>;
  dragones: { id: number; cae: boolean }[];
  heroes?: { id: HeroeId; cae: boolean }[];
  /** en un asalto: parte de la fortaleza que cayó, y parte del botín */
  toma?: number;
  botin?: number;
  /** en una misión: encontraron la carreta perdida */
  hallado?: boolean;
}
export interface Ganado { premio: Costo; xp: number; salvados: Partial<Record<TropaId, number>>; huevo?: Especie; primera: boolean; laureles?: number }

/** Contra quién fue un duelo: la máquina, con tres maneras de jugar, u otra persona. */
export type NivelDuelo = NivelRival | 'linea';
/** `primera` son las brasas de más por ganarle por primera vez. */
const PREMIO_DUELO: Record<NivelDuelo, { k: number; brasa: number; laureles: number; primera: number }> = {
  facil: { k: 0.7, brasa: 1, laureles: 3, primera: 3 }, normal: { k: 1.1, brasa: 3, laureles: 7, primera: 6 },
  dificil: { k: 1.7, brasa: 6, laureles: 14, primera: 15 }, linea: { k: 1.7, brasa: 6, laureles: 14, primera: 10 },
};
export const DUELOS_DIA = 3;
/** Cómo puede terminar un duelo. */
export type FinDuelo = 'centro' | 'gente' | 'rendicion' | 'abandono' | 'desfase';
/** La parte del premio que se lleva quien pelea hasta el final y pierde. */
const CONSUELO = 0.25;

/** Experiencia total que hace falta para llegar a un nivel. */
export const xpPara = (nivel: number) => Math.round(45 * (nivel - 1) ** 1.75);
export const COMIDAS_CRIA = 6;
export const COMIDAS_ADULTO = 5;
const PASO_NIVEL = 0.12;
export const fuerzaNivel = (nivel: number) => 1 + PASO_NIVEL * (nivel - 1);
export const fuerzaDragon = (nivel: number) => 1 + 0.25 * (nivel - 1);
export const fuerzaHeroe = (nivel: number) => 1 + 0.14 * (nivel - 1);
export const NIVEL_TROPA = 7;
/** Cuánto vale una unidad de cada recurso, contra una de madera. */
const VALE: Record<Recurso, number> = { madera: 1, barro: 1, comida: 0.8, piedra: 1.4, oro: 1.4 };
/** Cada cuánto se gira la ruleta de la tienda. */
export const SEMANA = 7 * 86400000;

/** Qué huevo deja una pareja. Siempre es el mismo: no hay azar. */
export function cruza(a: { especie: Especie; nivel: number }, b: { especie: Especie; nivel: number }): Especie {
  const mezcla = ESPECIES.find((e) => { const m = DRAGONES[e].mezcla; return m && ((m[0] === a.especie && m[1] === b.especie) || (m[0] === b.especie && m[1] === a.especie)); });
  if (mezcla) return mezcla;
  if (a.especie !== b.especie && DRAGONES[a.especie].mezcla && DRAGONES[b.especie].mezcla) return 'arcillon';
  return (b.nivel > a.nivel ? b : a).especie;
}

/** Las reglas del juego. No dibuja nada: cambia el estado y avisa. Todo se mide con marcas de tiempo, así que sigue avanzando con la app cerrada. */
export class Juego {
  readonly avisos = new Emisor<Avisos>();
  private grilla: Int32Array | null = null;
  private nivelVisto: number;
  private listos = new Set<string>();

  constructor(public e: Estado, readonly ahora: () => number = Date.now) {
    this.nivelVisto = this.nivel;
    for (const q of this.encargosActivos()) if (this.cumplido(q)) this.listos.add(q.id);
    for (const l of LOGROS) if (this.logroListo(l)) this.listos.add(`logro:${l.id}`);
    for (const t of this.tareas()) if (this.avanceTarea(t) >= t.meta) this.listos.add(`tarea:${t.id}`);
  }

  // ------------------------------------------------------------ consultas

  get nivel(): number {
    let n = 1;
    while (xpPara(n + 1) <= this.e.xp) n++;
    return n;
  }

  /** Avance dentro del nivel, de 0 a 1. */
  get avanceNivel(): number {
    const n = this.nivel;
    return (this.e.xp - xpPara(n)) / (xpPara(n + 1) - xpPara(n));
  }

  get tinaja(): number {
    return this.e.piezas.find((p) => p.t === 'centro')?.n ?? 1;
  }

  pieza(id: number): Pieza | undefined {
    return this.e.piezas.find((p) => p.id === id);
  }

  /** Edificios terminados de un tipo. Uno en plena mejora sigue contando con su nivel actual. */
  hechos(t: string): Pieza[] {
    return this.e.piezas.filter((p) => p.t === t && p.obra !== 'nueva');
  }

  tiene(t: string): boolean {
    return this.hechos(t).length > 0;
  }

  tam(p: { t: string; obra?: string }): [number, number] {
    return (EDIFICIOS[p.t] ?? ADORNOS[p.t] ?? OBSTACULOS[p.t])?.casillas ?? [1, 1];
  }

  /** Un árbol o una roca que ya estaba en la isla, no plantado por quien juega. */
  esObstaculo(p: Pieza): boolean {
    return p.t in OBSTACULOS && p.desde === undefined;
  }

  suelo(x: number, y: number): string {
    return TERRENO_DE[this.e.suelo[casilla(x, y)]] ?? 'pasto_1';
  }

  parcelaAbierta(i: number): boolean {
    return tieneParcela(this.e.parcelas, i);
  }

  abierta(x: number, y: number): boolean {
    return enMapa(x, y) && this.parcelaAbierta(parcelaDe(x, y));
  }

  /** Qué pieza ocupa cada casilla (0 si está libre). */
  ocupacion(): Int32Array {
    if (!this.grilla) {
      this.grilla = new Int32Array(LADO * LADO);
      for (const p of this.e.piezas) {
        const [w, h] = this.tam(p);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (enMapa(p.x + i, p.y + j)) this.grilla[casilla(p.x + i, p.y + j)] = p.id;
      }
    }
    return this.grilla;
  }

  piezaEn(x: number, y: number): Pieza | undefined {
    const id = enMapa(x, y) ? this.ocupacion()[casilla(x, y)] : 0;
    return id ? this.pieza(id) : undefined;
  }

  /** Motivo por el que no cabe ahí, o null si cabe. */
  estorba(t: string, x: number, y: number, salvo = 0): string | null {
    const [w, h] = this.tam({ t });
    const agua = EDIFICIOS[t]?.agua ?? ADORNOS[t]?.agua ?? false;
    const g = this.ocupacion(), c = this.e.campamento;
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (!enMapa(i, j)) return 'Eso queda fuera de la isla';
        if (!this.abierta(i, j)) return 'Esa parcela todavía no es tuya';
        if (c && enClaro(c, i, j)) return 'Ahí hay Resecos acampando: sácalos primero';
        const mojada = this.suelo(i, j).startsWith('agua');
        if (agua && !mojada) return 'Tiene que ir sobre el agua';
        if (!agua && mojada) return 'No se puede construir sobre el agua';
        const o = g[casilla(i, j)];
        if (o && o !== salvo) return 'Ahí ya hay algo';
      }
    }
    return null;
  }

  guarda(): number {
    return TINAJA[this.tinaja - 1].guarda + this.hechos('granero').reduce((s, p) => s + EDIFICIOS.granero.guarda! * CRECE.guarda[p.n - 1], 0);
  }

  vecinos(): number {
    return this.e.piezas.reduce((s, p) => {
      const v = EDIFICIOS[p.t]?.vecinos;
      return v && p.obra !== 'nueva' ? s + Math.round(v * CRECE.vecinos[p.n - 1]) : s;
    }, 0);
  }

  ocupados(): number {
    return this.e.piezas.reduce((s, p) => s + (EDIFICIOS[p.t]?.gente ?? 0), 0);
  }

  encanto(): number {
    return this.e.piezas.reduce((s, p) => s + (this.esObstaculo(p) ? 0 : ADORNOS[p.t]?.encanto ?? 0), 0);
  }

  /** Lo que suma el encanto al oro de las casas, como fracción. */
  extraEncanto(): number {
    return Math.min(0.6, this.encanto() * 0.01);
  }

  cupo(): number {
    return ['cuartel', 'cocina'].reduce((s, t) => s + this.hechos(t).reduce((q, p) => q + Math.round(EDIFICIOS[t].cupo! * CRECE.cupo[p.n - 1]), 0), 0);
  }

  /** Lugar que ocupan las tropas listas y las que se están entrenando. */
  cupoUsado(): number {
    let n = TROPA_IDS.reduce((s, t) => s + (this.e.tropas[t] ?? 0) * TROPAS[t].cupo, 0);
    for (const p of this.e.piezas) for (const c of p.cola ?? []) n += TROPAS[c.t].cupo;
    return n;
  }

  nivelTropa(t: TropaId): number {
    return this.e.niveles[t] ?? 1;
  }

  obras(): Pieza[] {
    return this.e.piezas.filter((p) => p.obra);
  }

  albanilesLibres(): number {
    return this.e.albaniles - this.obras().length;
  }

  hay(t: string): number {
    return this.e.piezas.filter((p) => p.t === t && !this.esObstaculo(p)).length;
  }

  maximo(t: string): number {
    return EDIFICIOS[t]?.maximo[this.tinaja - 1] ?? 60;
  }

  costoNivel(t: string, nivel: number): Costo {
    if (t === 'centro') return TINAJA[nivel - 1]?.costo ?? {};
    const base = EDIFICIOS[t]?.costo ?? ADORNOS[t]?.costo ?? {};
    const k = CRECE.costo[nivel - 1] ?? 1;
    return Object.fromEntries(Object.entries(base).map(([r, n]) => [r, k === 1 ? n : Math.round((n * k) / 10) * 10]));
  }

  segNivel(t: string, nivel: number): number {
    if (t === 'centro') return TINAJA[nivel - 1]?.seg ?? 0;
    return Math.round((EDIFICIOS[t]?.seg ?? 0) * (CRECE.seg[nivel - 1] ?? 1));
  }

  alcanza(c: Costo): boolean {
    return (Object.entries(c) as [Recurso | 'brasa', number][]).every(([r, n]) => (r === 'brasa' ? this.e.brasa : this.e.rec[r]) >= n);
  }

  /** «Te falta madera (30) y oro (12)» */
  falta(c: Costo): string | null {
    const f = (Object.entries(c) as [Recurso | 'brasa', number][])
      .map(([r, n]) => [r, n - (r === 'brasa' ? this.e.brasa : this.e.rec[r])] as const)
      .filter(([, n]) => n > 0)
      .map(([r, n]) => `${NOMBRE_RECURSO[r]} (${Math.ceil(n)})`);
    return f.length ? `Te falta ${f.join(' y ')}` : null;
  }

  /** Motivo por el que no se puede construir ahora, o null si se puede. */
  porQueNo(t: string): string | null {
    const ed = EDIFICIOS[t];
    const ad = ADORNOS[t];
    if (ed) {
      if (!ed.maximo[this.tinaja - 1]) return `Se desbloquea con la Gran Tinaja en nivel ${ed.maximo.findIndex((n) => n > 0) + 1}`;
      if (this.hay(t) >= this.maximo(t)) {
        const sube = ed.maximo.findIndex((n) => n > this.hay(t));
        return sube < 0 ? 'Ya tienes todos los que se pueden' : `Mejora la Gran Tinaja a nivel ${sube + 1} para tener otro`;
      }
      if (ed.gente && this.vecinos() - this.ocupados() < ed.gente) return 'Faltan vecinos: construye una choza o una casa';
    } else if (ad?.tinaja && this.tinaja < ad.tinaja) return `Se desbloquea con la Gran Tinaja en nivel ${ad.tinaja}`;
    const falta = this.falta(this.costoNivel(t, 1));
    if (falta) return falta;
    if (ed?.seg && this.albanilesLibres() < 1) return 'Todos los albañiles están ocupados';
    return null;
  }

  porQueNoMejorar(p: Pieza): string | null {
    const ed = EDIFICIOS[p.t];
    if (!ed || p.t === 'muralla') return 'No tiene mejoras';
    if (p.n >= (ed.nivelMax ?? NIVEL_MAX)) return 'Ya está en su mejor nivel';
    if (p.obra) return 'Está en obra';
    if (p.t !== 'centro' && p.n >= this.tinaja) return `Necesita la Gran Tinaja en nivel ${p.n + 1}`;
    if (p.cola?.length) return 'Espera a que termine el entrenamiento';
    return this.falta(this.costoNivel(p.t, p.n + 1)) ?? (this.albanilesLibres() < 1 ? 'Todos los albañiles están ocupados' : null);
  }

  /** Unidades por minuto, con los extras incluidos. */
  tasa(p: Pieza): number {
    const ed = EDIFICIOS[p.t];
    if (!ed?.tasa) return 0;
    let k = CRECE.tasa[p.n - 1];
    if (ed.vecinos) k *= 1 + this.extraEncanto();
    if (p.t === 'huerta' && this.molinoCerca(p)) k *= 1.5;
    return ed.tasa * k;
  }

  molinoCerca(huerta: Pieza): boolean {
    return this.hechos('molino').some((m) => Math.abs(m.x + 1 - (huerta.x + 1.5)) <= 5 && Math.abs(m.y + 1 - (huerta.y + 1.5)) <= 5);
  }

  tope(p: Pieza): number {
    return Math.round((EDIFICIOS[p.t]?.tope ?? 0) * CRECE.tope[p.n - 1]);
  }

  /** Lo que un edificio tiene listo para cosechar. */
  acumulado(p: Pieza): number {
    if (!EDIFICIOS[p.t]?.produce || p.obra || p.desde === undefined) return 0;
    return Math.min(this.tope(p), Math.floor((Math.max(0, this.ahora() - p.desde) / 60000) * this.tasa(p)));
  }

  /** ¿Vale la pena mostrar la burbuja? */
  maduro(p: Pieza): boolean {
    const n = this.acumulado(p);
    return n >= Math.max(5, this.tope(p) * 0.3) || (n > 0 && n >= this.tope(p));
  }

  espacio(r: Recurso): number {
    return Math.max(0, this.guarda() - this.e.rec[r]);
  }

  costoAcelerar(fin: number): number {
    return Math.max(1, Math.ceil(((fin - this.ahora()) / 60000) ** 0.8));
  }

  // ------------------------------------------------------------ acciones

  private pagar(c: Costo): void {
    const falta = this.falta(c);
    if (falta) throw new Impedimento(falta);
    for (const [r, n] of Object.entries(c) as [Recurso | 'brasa', number][]) {
      if (r === 'brasa') this.e.brasa -= n;
      else this.e.rec[r] -= n;
    }
  }

  /** Suma recursos sin pasar del almacén. Los premios pueden pasarse un poco para no perderse. */
  ganar(c: Costo, p?: Pieza, holgura = 1): Costo {
    const dado: Costo = {};
    const tope = this.guarda() * holgura;
    for (const [r, n] of Object.entries(c) as [Recurso | 'brasa', number][]) {
      if (r === 'brasa') { this.e.brasa += n; dado.brasa = n; continue; }
      const va = Math.max(0, Math.min(n, tope - this.e.rec[r]));
      this.e.rec[r] += va;
      if (va > 0) dado[r] = va;
    }
    this.avisos.emitir('gana', { costo: dado, p });
    return dado;
  }

  sumarXp(n: number): void {
    this.e.xp += n;
    while (this.nivelVisto < this.nivel) {
      this.nivelVisto++;
      this.e.brasa += 5;
      this.avisos.emitir('nivel', this.nivelVisto);
    }
  }

  contar(clave: string, n = 1): void {
    this.e.cuenta[clave] = (this.e.cuenta[clave] ?? 0) + n;
  }

  private cambio(): void {
    this.revisarEncargos();
    this.avisos.emitir('cambio', undefined);
  }

  private valor(c: Costo): number {
    return (c.madera ?? 0) + (c.barro ?? 0) + (c.comida ?? 0) * 0.6 + (c.piedra ?? 0) * 1.4 + (c.oro ?? 0) * 1.2;
  }

  construir(t: string, x: number, y: number): Pieza {
    const no = this.porQueNo(t) ?? this.estorba(t, x, y);
    if (no) throw new Impedimento(no);
    this.pagar(this.costoNivel(t, 1));
    const p: Pieza = { id: this.e.siguiente++, t, x, y, n: 1 };
    const seg = this.segNivel(t, 1);
    if (seg) { p.obra = 'nueva'; p.fin = this.ahora() + seg * 1000; }
    else p.desde = this.ahora();
    this.e.piezas.push(p);
    this.grilla = null;
    if (ADORNOS[t]) this.contar('adorno');
    this.avisos.emitir('pieza', { que: 'nueva', p });
    if (!seg && EDIFICIOS[t]) { this.contar(`hecho:${t}`); this.sumarXp(Math.ceil(this.valor(this.costoNivel(t, 1)) / 14)); }
    this.cambio();
    return p;
  }

  mover(id: number, x: number, y: number): void {
    const p = this.pieza(id);
    if (!p) return;
    if (this.esObstaculo(p)) throw new Impedimento('Eso no se puede mover: despéjalo');
    const no = this.estorba(p.t, x, y, id);
    if (no) throw new Impedimento(no);
    p.x = x;
    p.y = y;
    this.grilla = null;
    this.avisos.emitir('pieza', { que: 'mueve', p });
    this.cambio();
  }

  /** Quita un adorno o un tramo de muralla y devuelve la mitad. */
  quitar(id: number): void {
    const p = this.pieza(id);
    if (!p) return;
    if (this.esObstaculo(p) || (EDIFICIOS[p.t] && p.t !== 'muralla')) throw new Impedimento('Los edificios se pueden mover, pero no quitar');
    this.borrar(p);
    this.ganar(Object.fromEntries(Object.entries(this.costoNivel(p.t, 1)).map(([r, n]) => [r, Math.floor(n / 2)])), p);
    this.cambio();
  }

  private borrar(p: Pieza): void {
    this.e.piezas = this.e.piezas.filter((q) => q !== p);
    this.grilla = null;
    this.avisos.emitir('pieza', { que: 'quita', p });
  }

  mejorar(id: number): void {
    const p = this.pieza(id);
    if (!p) return;
    const no = this.porQueNoMejorar(p);
    if (no) throw new Impedimento(no);
    if (EDIFICIOS[p.t].produce && this.acumulado(p) > 0 && this.espacio(EDIFICIOS[p.t].produce!) > 0) this.cosechar(id);
    this.pagar(this.costoNivel(p.t, p.n + 1));
    p.obra = 'mejora';
    p.fin = this.ahora() + this.segNivel(p.t, p.n + 1) * 1000;
    this.avisos.emitir('pieza', { que: 'cambia', p });
    this.cambio();
  }

  despejar(id: number): void {
    const p = this.pieza(id);
    if (!p || p.obra) return;
    if (!this.esObstaculo(p)) throw new Impedimento('Eso no se despeja');
    if (!this.abierta(p.x, p.y)) throw new Impedimento('Esa parcela todavía no es tuya');
    if (this.albanilesLibres() < 1) throw new Impedimento('Todos los albañiles están ocupados');
    p.obra = 'despeje';
    p.fin = this.ahora() + OBSTACULOS[p.t].seg * 1000;
    this.avisos.emitir('pieza', { que: 'cambia', p });
    this.cambio();
  }

  acelerar(id: number): void {
    const p = this.pieza(id);
    if (!p?.fin || !p.obra) return;
    this.pagar({ brasa: this.costoAcelerar(p.fin) });
    p.fin = this.ahora();
    this.revisar();
  }

  private terminar(p: Pieza): void {
    const obra = p.obra;
    const fin = p.fin ?? this.ahora();
    delete p.obra;
    delete p.fin;
    if (obra === 'despeje') {
      const o = OBSTACULOS[p.t];
      this.borrar(p);
      this.ganar(o.da, p);
      this.sumarXp(o.xp);
      this.contar('despeja');
    } else {
      if (obra === 'mejora') { p.n++; this.contar('mejora'); }
      else this.contar(`hecho:${p.t}`);
      p.desde = fin;
      if (p.t === 'centro') this.e.cuenta.tinaja = p.n;
      if (p.t === 'embarcadero' && obra === 'nueva') this.e.bote = fin;
      this.sumarXp(Math.ceil(this.valor(this.costoNivel(p.t, p.n)) / 14));
      this.avisos.emitir('pieza', { que: 'cambia', p });
    }
    this.avisos.emitir('termina', p);
  }

  cosechar(id: number): number {
    const p = this.pieza(id);
    const rec = p && EDIFICIOS[p.t]?.produce;
    if (!p || !rec) return 0;
    const hay = this.acumulado(p);
    if (hay < 1) throw new Impedimento('Todavía no hay nada para cosechar');
    const n = Math.min(hay, Math.floor(this.espacio(rec)));
    if (n < 1) throw new Impedimento(`No te cabe más ${NOMBRE_RECURSO[rec]}: mejora el granero o gasta un poco`);
    // con Resecos acampando cerca, una parte se pierde en el camino al granero
    const llega = this.e.campamento ? Math.max(1, Math.round(n * (1 - ROBO))) : n;
    this.e.rec[rec] += llega;
    p.desde = this.ahora() - ((hay - n) / this.tasa(p)) * 60000;
    this.contar('cosecha');
    this.contar(`cosecha:${rec}`);
    this.sumarXp(1);
    this.avisos.emitir('cosecha', { p, rec, n: llega });
    this.cambio();
    return llega;
  }

  // ---- parcelas y suelo

  costoParcela(): { costo: Costo; tinaja: number } {
    let k = -PRIMERAS.length;
    for (let i = 0; i < PARCELAS; i++) if (this.parcelaAbierta(i)) k++;
    return { costo: { oro: Math.round((100 + 40 * k + 9 * k * k) / 10) * 10 }, tinaja: k < 3 ? 1 : k < 10 ? 2 : k < 21 ? 3 : 4 };
  }

  /** Lo que aparece al abrir una parcela: depende de qué parte de la isla sea. */
  hallazgo(i: number): Costo {
    const { x, y } = centroParcela(i), n = Math.round((this.costoParcela().costo.oro! * 0.55) / 10) * 10;
    switch (zonaDe(x, y)) {
      case 'bosque': return { madera: n };
      case 'nieve': return { piedra: Math.round(n * 0.7), brasa: 2 };
      case 'seco': return { barro: n };
      case 'playa': return { comida: n, brasa: 3 };
      default: return { comida: n };
    }
  }

  parcelaVecina(i: number): boolean {
    const x = i % FILAS, y = Math.floor(i / FILAS);
    return !this.parcelaAbierta(i) && ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([a, b]) => x + a >= 0 && x + a < FILAS && y + b >= 0 && y + b < FILAS && this.parcelaAbierta(i + a + b * FILAS));
  }

  porQueNoAmpliar(i: number): string | null {
    if (this.parcelaAbierta(i)) return 'Ya es tuya';
    if (!this.parcelaVecina(i)) return 'Primero abre una parcela vecina';
    if (this.acampan(i)) return 'Hay Resecos acampando ahí: sácalos primero';
    const { costo, tinaja } = this.costoParcela();
    return this.tinaja < tinaja ? `Necesitas la Gran Tinaja en nivel ${tinaja}` : this.falta(costo);
  }

  ampliar(i: number): Costo {
    const no = this.porQueNoAmpliar(i);
    if (no) throw new Impedimento(no);
    const hay = this.hallazgo(i);
    this.pagar(this.costoParcela().costo);
    this.e.parcelas = sumaParcela(this.e.parcelas, i);
    this.contar('parcela');
    this.sumarXp(20);
    const dado = this.ganar(hay, undefined, 1.5);
    this.avisos.emitir('parcela', i);
    this.cambio();
    return dado;
  }

  pintar(t: string, x: number, y: number): void {
    const ter = TERRENOS[t];
    if (!ter?.pintable) return;
    if (!this.abierta(x, y)) throw new Impedimento('Esa parcela todavía no es tuya');
    const i = casilla(x, y);
    if (this.suelo(x, y).startsWith('agua')) throw new Impedimento('El agua se queda como está');
    if (this.e.suelo[i] === ter.letra) return;
    this.pagar(ter.costo ?? {});
    this.e.suelo = this.e.suelo.slice(0, i) + ter.letra + this.e.suelo.slice(i + 1);
    this.avisos.emitir('suelo', [i]);
    this.cambio();
  }

  // ---- tropas

  porQueNoEntrenar(p: Pieza, t: TropaId): string | null {
    const d = TROPAS[t];
    if (this.tinaja < d.tinaja) return `Necesitas la Gran Tinaja en nivel ${d.tinaja}`;
    if (p.obra) return 'El edificio está en obra';
    if ((p.cola?.length ?? 0) >= 12) return 'La fila de entrenamiento está llena';
    if (this.cupoUsado() + d.cupo > this.cupo()) return 'No hay lugar para más tropas: mejora el cuartel o la cocina';
    return this.falta(d.costo);
  }

  segEntrenar(p: Pieza, t: TropaId): number {
    return Math.round(TROPAS[t].seg * [1, 0.8, 0.6, 0.5, 0.4][p.n - 1]);
  }

  entrenar(id: number, t: TropaId): void {
    const p = this.pieza(id);
    if (!p || !EDIFICIOS[p.t].entrena?.includes(t)) return;
    const no = this.porQueNoEntrenar(p, t);
    if (no) throw new Impedimento(no);
    this.pagar(TROPAS[t].costo);
    p.cola ??= [];
    const desde = Math.max(this.ahora(), p.cola.at(-1)?.fin ?? 0);
    p.cola.push({ t, fin: desde + this.segEntrenar(p, t) * 1000 });
    this.cambio();
  }

  acelerarCola(id: number): void {
    const p = this.pieza(id);
    if (!p?.cola?.length) return;
    this.pagar({ brasa: this.costoAcelerar(p.cola.at(-1)!.fin) });
    for (const c of p.cola) c.fin = this.ahora();
    this.revisar();
  }

  costoFragua(t: TropaId): Costo {
    const n = this.nivelTropa(t), k = TROPAS[t].cupo ** 0.6;
    return { oro: Math.round(110 * n ** 1.6 * k / 10) * 10, piedra: Math.round(70 * n ** 1.6 * k / 10) * 10 };
  }

  porQueNoFragua(t: TropaId): string | null {
    const f = this.hechos('fragua')[0];
    if (!f) return 'Necesitas una fragua';
    if (this.nivelTropa(t) >= NIVEL_TROPA) return 'Ya está en su mejor nivel';
    if (this.nivelTropa(t) > f.n + 1) return `Mejora la fragua a nivel ${f.n + 1}`;
    return this.falta(this.costoFragua(t));
  }

  mejorarTropa(t: TropaId): void {
    const no = this.porQueNoFragua(t);
    if (no) throw new Impedimento(no);
    this.pagar(this.costoFragua(t));
    this.e.niveles[t] = this.nivelTropa(t) + 1;
    this.contar('fragua');
    this.sumarXp(20);
    this.cambio();
  }

  // ---- dragones

  nidos(): number {
    const h = this.hechos('horno')[0];
    return h ? (h.n >= 4 ? 3 : h.n >= 2 ? 2 : 1) : 0;
  }

  segIncubar(esp: Especie): number {
    return Math.round(DRAGONES[esp].incuba * [1, 1, 0.6, 0.6, 0.4][(this.hechos('horno')[0]?.n ?? 1) - 1]);
  }

  porQueNoIncubar(esp: Especie): string | null {
    if (!this.nidos()) return 'Necesitas un horno de dragones';
    if (!this.e.huevos[esp]) return 'No tienes ese huevo';
    if (this.e.dragones.filter((d) => d.fase === 'huevo').length >= this.nidos()) return 'El horno está ocupado';
    if (this.e.dragones.length >= this.lugarDragones()) return 'No hay lugar para más dragones: mejora el nidal';
    return this.falta({ madera: DRAGONES[esp].lena });
  }

  incubar(esp: Especie): Dragon {
    const no = this.porQueNoIncubar(esp);
    if (no) throw new Impedimento(no);
    this.pagar({ madera: DRAGONES[esp].lena });
    this.e.huevos[esp]!--;
    const d: Dragon = { id: this.e.siguiente++, especie: esp, fase: 'huevo', fin: this.ahora() + this.segIncubar(esp) * 1000, comidas: 0, nivel: 1 };
    this.e.dragones.push(d);
    this.cambio();
    return d;
  }

  acelerarHuevo(id: number): void {
    const d = this.e.dragones.find((q) => q.id === id);
    if (d?.fase !== 'huevo' || !d.fin) return;
    this.pagar({ brasa: this.costoAcelerar(d.fin) });
    d.fin = this.ahora();
    this.revisar();
  }

  costoComida(d: Dragon): Costo {
    return { comida: d.fase === 'cria' ? 25 + 10 * d.comidas : 90 + 60 * (d.nivel - 1) };
  }

  porQueNoAlimentar(d: Dragon): string | null {
    if (d.fase === 'huevo') return 'Todavía no nace';
    if (d.fase === 'adulto' && d.nivel >= this.maxNivelDragon()) return this.tinaja < 4 && d.nivel < 7 ? 'Para crecer más necesita la Gran Tinaja en nivel 4' : this.tinaja < 5 && d.nivel < 7 ? 'Para crecer más necesita la Gran Tinaja en nivel 5' : 'Ya no puede crecer más';
    if (this.ocupado(d)) return this.ocupado(d)!;
    if ((d.hambre ?? 0) > this.ahora()) return 'Todavía no tiene hambre';
    return this.falta(this.costoComida(d));
  }

  alimentar(id: number): void {
    const d = this.e.dragones.find((q) => q.id === id);
    if (!d) return;
    const no = this.porQueNoAlimentar(d);
    if (no) throw new Impedimento(no);
    this.pagar(this.costoComida(d));
    d.comidas++;
    this.contar('alimenta');
    this.sumarXp(3);
    this.avisos.emitir('dragon', { que: 'come', d });
    if (d.fase === 'cria') {
      d.hambre = this.ahora() + (15 + 15 * d.comidas) * 1000;
      if (d.comidas >= COMIDAS_CRIA) {
        d.fase = 'adulto';
        d.comidas = 0;
        d.hambre = this.ahora();
        this.contar('crece');
        this.sumarXp(40);
        this.avisos.emitir('dragon', { que: 'crece', d });
      }
    } else {
      d.hambre = this.ahora() + 5 * 60000;
      if (d.comidas >= COMIDAS_ADULTO) {
        d.nivel++;
        d.comidas = 0;
        this.sumarXp(30);
        this.avisos.emitir('dragon', { que: 'sube', d });
      }
    }
    this.cambio();
  }

  dragonesListos(): Dragon[] {
    return this.e.dragones.filter((d) => d.fase === 'adulto' && (d.descansa ?? 0) <= this.ahora() && !this.ocupado(d));
  }

  /** Cuántos dragones van a cada batalla. */
  maxDragones(): number {
    return 1 + (this.tiene('observatorio') ? 1 : 0) + (this.tinaja >= 5 ? 1 : 0);
  }

  maxNivelDragon(): number {
    return [5, 5, 5, 6, 7][this.tinaja - 1];
  }

  /** Cuántos dragones caben en la aldea. */
  lugarDragones(): number {
    return 8 + 2 * (this.hechos('nidal')[0]?.n ?? 0);
  }

  // ---- nidal: parejas y vuelos

  /** En qué anda un dragón que no está libre, o null. */
  ocupado(d: Dragon): string | null {
    if (this.e.cria?.de.includes(d.id)) return 'Está en el nidal';
    return this.e.vuelos.some((v) => v.dragon === d.id) ? 'Salió a volar' : null;
  }

  segCria(huevo: Especie): number {
    const base = huevo === 'arcillon' ? 3 * 3600 : DRAGONES[huevo].mezcla ? 3600 : 1200;
    return Math.round(base * [1, 0.85, 0.7, 0.55, 0.45][(this.hechos('nidal')[0]?.n ?? 1) - 1]);
  }

  costoCria(huevo: Especie): Costo {
    return huevo === 'arcillon' ? { comida: 2600, oro: 2200 } : DRAGONES[huevo].mezcla ? { comida: 1100, oro: 700 } : { comida: 500, oro: 250 };
  }

  porQueNoCriar(a: Dragon | undefined, b: Dragon | undefined): string | null {
    if (!this.tiene('nidal')) return 'Necesitas un nidal';
    if (this.e.cria) return 'El nidal está ocupado';
    if (!a || !b || a === b) return 'Elige dos dragones adultos';
    for (const d of [a, b]) if (d.fase !== 'adulto' || this.ocupado(d)) return this.ocupado(d) ?? 'Tienen que ser adultos';
    if (this.e.dragones.length + Object.values(this.e.huevos).reduce((s, n) => s + n, 0) >= this.lugarDragones()) return 'No hay lugar para más dragones: mejora el nidal';
    return this.falta(this.costoCria(cruza(a, b)));
  }

  criar(ida: number, idb: number): void {
    const a = this.e.dragones.find((d) => d.id === ida), b = this.e.dragones.find((d) => d.id === idb);
    const no = this.porQueNoCriar(a, b);
    if (no) throw new Impedimento(no);
    const huevo = cruza(a!, b!);
    this.pagar(this.costoCria(huevo));
    this.e.cria = { de: [ida, idb], huevo, fin: this.ahora() + this.segCria(huevo) * 1000 };
    this.cambio();
  }

  acelerarCria(): void {
    if (!this.e.cria) return;
    this.pagar({ brasa: this.costoAcelerar(this.e.cria.fin) });
    this.e.cria.fin = this.ahora();
    this.cambio();
  }

  recogerHuevo(): Especie {
    const c = this.e.cria;
    if (!c || c.fin > this.ahora()) throw new Impedimento('Todavía no hay huevo');
    this.e.cria = null;
    this.e.huevos[c.huevo] = (this.e.huevos[c.huevo] ?? 0) + 1;
    this.contar('cria');
    this.sumarXp(DRAGONES[c.huevo].mezcla || c.huevo === 'arcillon' ? 120 : 40);
    this.cambio();
    return c.huevo;
  }

  maxVuelos(): number {
    return Math.min(3, this.hechos('nidal')[0]?.n ?? 0);
  }

  porQueNoVolar(d: Dragon | undefined): string | null {
    if (!this.tiene('nidal')) return 'Necesitas un nidal';
    if (!d || d.fase !== 'adulto') return 'Tiene que ser adulto';
    if (this.ocupado(d)) return this.ocupado(d);
    return this.e.vuelos.length >= this.maxVuelos() ? 'No pueden salir más a la vez' : null;
  }

  mandar(id: number, ruta: number): void {
    const d = this.e.dragones.find((q) => q.id === id), no = this.porQueNoVolar(d);
    if (no || !RUTAS[ruta]) throw new Impedimento(no ?? 'Esa ruta no existe');
    this.e.vuelos.push({ dragon: id, ruta, fin: this.ahora() + RUTAS[ruta].min * 60000 });
    this.cambio();
  }

  /** Lo que trae un dragón: depende de la ruta y de su nivel. */
  premioVuelo(d: Dragon, ruta: number): Costo {
    const k = (1 + 0.3 * (d.nivel - 1)) * [1, 1, 1, 1.7, 2.6][this.tinaja - 1];
    return Object.fromEntries(Object.entries(RUTAS[ruta].da).map(([r, n]) => [r, r === 'brasa' ? n : Math.round((n * k) / 10) * 10]));
  }

  recibir(id: number): Costo {
    const v = this.e.vuelos.find((q) => q.dragon === id), d = this.e.dragones.find((q) => q.id === id);
    if (!v || !d || v.fin > this.ahora()) throw new Impedimento('Todavía no vuelve');
    this.e.vuelos = this.e.vuelos.filter((q) => q !== v);
    this.contar('vuelo');
    this.sumarXp(10 + 15 * v.ruta);
    const dado = this.ganar(this.premioVuelo(d, v.ruta), undefined, 1.25);
    this.cambio();
    return dado;
  }

  // ---- héroes

  private casaHeroes(): number { return this.hechos('casa_heroes')[0]?.n ?? 0; }

  fortalezasTomadas(): number { return FORTALEZAS.filter((f) => this.e.asaltos[f.id]).length; }

  /** Qué falta para que llegue un héroe, o null si ya puede venir. */
  faltaHeroe(id: HeroeId): string | null {
    const q = HEROES[id].llega;
    const bien = this.casaHeroes() >= (q.casa ?? 1) && (!q.mision || this.e.estrellas[q.mision]) && this.fortalezasTomadas() >= (q.fortalezas ?? 0);
    return bien ? null : q.texto;
  }

  private revisarHeroes(): boolean {
    let algo = false;
    for (const id of HEROE_IDS) {
      if (this.e.heroes[id] || this.faltaHeroe(id)) continue;
      this.e.heroes[id] = { nivel: 1 };
      this.sumarXp(60);
      this.avisos.emitir('heroe', id);
      algo = true;
    }
    return algo;
  }

  maxHeroes(): number { return this.casaHeroes() >= 4 ? 2 : this.casaHeroes() ? 1 : 0; }

  maxNivelHeroe(): number { return this.casaHeroes() * 3; }

  heroesListos(): HeroeId[] {
    return HEROE_IDS.filter((id) => this.e.heroes[id] && (this.e.heroes[id]!.descansa ?? 0) <= this.ahora());
  }

  costoHeroe(id: HeroeId): Costo {
    const n = this.e.heroes[id]?.nivel ?? 1, c = (k: number) => Math.round((k * n ** 1.55) / 10) * 10;
    return { comida: c(150), oro: c(130) };
  }

  porQueNoSubirHeroe(id: HeroeId): string | null {
    const q = this.e.heroes[id];
    if (!q) return HEROES[id].llega.texto;
    if (q.nivel >= this.maxNivelHeroe()) return this.casaHeroes() >= NIVEL_MAX ? 'Ya está en su mejor nivel' : `Mejora el Salón de los Héroes a nivel ${this.casaHeroes() + 1}`;
    return this.falta(this.costoHeroe(id));
  }

  subirHeroe(id: HeroeId): void {
    const no = this.porQueNoSubirHeroe(id);
    if (no) throw new Impedimento(no);
    this.pagar(this.costoHeroe(id));
    this.e.heroes[id]!.nivel++;
    this.contar('subeHeroe');
    this.sumarXp(20);
    this.cambio();
  }

  // ---- batallas

  disponible(mision: string): boolean {
    if (mision.startsWith('honda-')) return Boolean(this.e.estrellas['cumbre-4']);
    const i = ORDEN_MISIONES.indexOf(mision);
    return i === 0 || (i > 0 && Boolean(this.e.estrellas[ORDEN_MISIONES[i - 1]]));
  }

  /** Bajas, gente que se salva, y descanso de dragones y héroes. */
  private bajas(r: ResultadoBatalla): Partial<Record<TropaId, number>> {
    const cur = this.hechos('curanderia')[0];
    const parte = cur ? [0.3, 0.45, 0.6, 0.68, 0.75][cur.n - 1] : 0;
    const salvados: Partial<Record<TropaId, number>> = {};
    for (const [t, n] of Object.entries(r.caidos) as [TropaId, number][]) {
      const s = Math.round(n * parte);
      if (s) salvados[t] = s;
      this.e.tropas[t] = Math.max(0, (this.e.tropas[t] ?? 0) - n + s);
    }
    for (const { id, cae } of r.dragones) {
      const d = this.e.dragones.find((q) => q.id === id);
      if (d) d.descansa = this.ahora() + (cae ? 8 : 2) * 60000;
    }
    for (const { id, cae } of r.heroes ?? []) {
      const q = this.e.heroes[id];
      if (q) q.descansa = this.ahora() + (cae ? 6 : 1) * 60000;
      this.e.lider = id;
    }
    return salvados;
  }

  // ---- asaltos

  fortalezaAbierta(f: Fortaleza): boolean { return Boolean(this.e.estrellas[f.pide]); }

  /** El botín entero que se puede sacar ahora: cada estrella nueva da un tercio, y repetir da algo siempre. */
  terminarAsalto(r: ResultadoBatalla): Ganado {
    const f = fortalezaPorId(r.mision)!, salvados = this.bajas(r), antes = this.e.asaltos[f.id] ?? 0;
    const nuevas = Math.max(0, r.estrellas - antes), k = nuevas / 3 + 0.35 * (r.botin ?? 0);
    const primera = antes === 0 && r.estrellas > 0;
    if (nuevas) this.e.asaltos[f.id] = r.estrellas;
    const premio: Costo = Object.fromEntries(Object.entries(f.botin).map(([q, n]) => [q, q === 'brasa' ? Math.round((n * nuevas) / 3) : Math.round(n * k)]).filter(([, n]) => (n as number) > 0));
    const laureles = Math.round((f.laureles * nuevas) / 3) + (r.estrellas > 0 && !nuevas ? 1 : 0);
    const xp = Math.round(f.xp * (nuevas / 3 + (r.estrellas ? 0.15 : 0.03)));
    this.e.laureles += laureles;
    this.contar('asalto');
    if (r.estrellas) this.contar('gana');
    if (primera) this.contar('fortaleza');
    const dado = this.ganar(premio, undefined, 1.5);
    this.sumarXp(xp);
    this.cambio();
    return { premio: dado, xp, salvados, primera, laureles };
  }

  /** ¿Ya se desafió hoy a esta aldea? Se puede repetir, pero sin premio. */
  desafiada(clave: string, dia: string): boolean { return this.e.desafios[clave] === dia; }

  /** Un desafío es amistoso: la otra aldea no pierde nada. */
  terminarDesafio(r: ResultadoBatalla, clave: string, nivel: number, dia: string): Ganado {
    const salvados = this.bajas(r), repite = this.desafiada(clave, dia);
    let premio: Costo = {}, laureles = 0, xp = 5;
    if (r.estrellas > 0) {
      if (!repite) {
        for (const [k, d] of Object.entries(this.e.desafios)) if (d !== dia) delete this.e.desafios[k];
        this.e.desafios[clave] = dia;
        const k = (0.4 + 0.6 * (r.botin ?? 0)) * (1 + 0.1 * ligaDe(this.e.laureles)), n = 160 + 40 * nivel;
        premio = { oro: Math.round(n * k), comida: Math.round(n * k), madera: Math.round(n * 0.7 * k), barro: Math.round(n * 0.7 * k) };
        if (r.estrellas === 3) premio.brasa = 2;
        laureles = Math.max(2, Math.round([0, 5, 9, 14][r.estrellas] * entre(0.5 + (nivel / Math.max(1, this.nivel)) * 0.5, 0.5, 1.4)));
        this.contar('desafio');
      }
      xp = Math.round((15 + 4 * nivel) * (repite ? 0.2 : 1));
      this.contar('gana');
    }
    this.e.laureles += laureles;
    const dado = this.ganar(premio, undefined, 1.25);
    this.sumarXp(xp);
    this.cambio();
    return { premio: dado, xp, salvados, primera: false, laureles };
  }

  // ---- duelos

  /** Premios enteros de duelo que quedan hoy. Después se puede seguir jugando, por menos. */
  duelosConPremio(dia: string): number {
    let n = 0;
    for (let i = 1; i <= DUELOS_DIA; i++) if (!this.desafiada(`duelo:${i}`, dia)) n++;
    return n;
  }

  /** Lo que da ganar un duelo ahora. Crece con la aldea y con la liga. */
  premioDuelo(nivel: NivelDuelo, dia: string, enSerio = true): { premio: Costo; laureles: number; entero: boolean } {
    const q = PREMIO_DUELO[nivel], entero = enSerio && this.duelosConPremio(dia) > 0, n = (180 + 45 * this.nivel) * q.k * (entero ? 1 : 0.3) * (1 + 0.1 * ligaDe(this.e.laureles));
    const premio: Costo = { oro: Math.round(n), comida: Math.round(n), madera: Math.round(n * 0.8), barro: Math.round(n * 0.8) };
    if (this.tinaja >= 2) premio.piedra = Math.round(n * 0.5);
    const brasa = (entero ? q.brasa : 0) + (this.e.cuenta[`duelo:${nivel}`] || !enSerio ? 0 : q.primera);
    if (brasa) premio.brasa = brasa;
    return { premio, laureles: entero ? q.laureles : 1, entero };
  }

  /** Termina un duelo de aldeas. A quien le ganan peleando también se lleva algo; quien se rinde o se va, nada. */
  terminarDuelo(r: { gana: boolean; nivel: NivelDuelo; seg: number; por: FinDuelo }, dia: string): Ganado {
    // si la otra persona se va apenas empieza, no cuenta como un duelo entero
    const enSerio = r.nivel !== 'linea' || r.seg >= 90, q = this.premioDuelo(r.nivel, dia, enSerio), { k } = PREMIO_DUELO[r.nivel];
    let premio: Costo = {}, laureles = 0, xp = 5, primera = false;
    if (r.gana) {
      ({ premio, laureles } = q);
      if (q.entero) {
        for (const [c, d] of Object.entries(this.e.desafios)) if (d !== dia) delete this.e.desafios[c];
        for (let i = 1; i <= DUELOS_DIA; i++) if (!this.desafiada(`duelo:${i}`, dia)) { this.e.desafios[`duelo:${i}`] = dia; break; }
      }
      xp = Math.round((25 + 5 * this.nivel) * k * (q.entero ? 1 : 0.3));
      primera = enSerio && !this.e.cuenta[`duelo:${r.nivel}`];
      if (enSerio) for (const c of ['duelo', `duelo:${r.nivel}`, 'gana']) this.contar(c);
    } else if (r.por === 'centro' || r.por === 'gente') {
      premio = Object.fromEntries(Object.entries(q.premio).filter(([c]) => c !== 'brasa').map(([c, n]) => [c, Math.round(n * CONSUELO)]));
      xp = 10 + 2 * this.nivel;
    }
    this.e.laureles += laureles;
    const dado = this.ganar(premio, undefined, 1.5);
    this.sumarXp(xp);
    this.cambio();
    return { premio: dado, xp, salvados: {}, primera, laureles };
  }

  /** Aplica bajas y premios. Devuelve lo ganado y a quién salvó la curandería. */
  terminarBatalla(r: ResultadoBatalla): Ganado {
    const salvados = this.bajas(r);
    let premio: Costo = {}, xp = 0, primera = false;
    let huevo: Especie | undefined;
    if (r.mision === 'defensa') {
      const n = this.e.defensas;
      if (r.gana) {
        premio = { oro: 180 + 60 * n, comida: 120 + 40 * n, brasa: 2 + Math.min(6, n) };
        xp = 60 + 15 * n;
        this.e.defensas++;
        this.contar('defiende');
      } else {
        // los Resecos se llevan un poco, nunca destruyen nada
        for (const rec of RECURSOS) this.e.rec[rec] = Math.floor(this.e.rec[rec] * 0.92);
      }
      this.e.proximaGrieta = this.ahora() + 4 * 3600000;
    } else {
      const m = misionPorId(r.mision);
      if (r.gana && m) {
        const antes = this.e.estrellas[r.mision] ?? 0;
        primera = antes === 0;
        this.e.estrellas[r.mision] = Math.max(antes, r.estrellas);
        const k = (primera ? 1 : 0.35) * (r.hallado ? 1.25 : 1);
        premio = Object.fromEntries(Object.entries(m.premio).filter(([q]) => primera || q !== 'brasa').map(([q, n]) => [q, Math.round(n * k)]));
        xp = Math.round(m.xp * (primera ? 1 : 0.3));
        if (primera && m.huevo) { huevo = m.huevo; this.e.huevos[huevo] = (this.e.huevos[huevo] ?? 0) + 1; }
        if (primera && r.mision.startsWith('honda-')) this.e.hondura = Math.max(this.e.hondura, Number(r.mision.slice(6)));
        this.contar('gana');
        this.contar(`mision:${r.mision}`);
        if (m.enemigos.some(([t]) => RESECOS[t].jefe)) this.contar('jefe');
      }
    }
    const dado = r.gana ? this.ganar(premio, undefined, 1.5) : {};
    if (!r.gana) xp = 5;
    this.sumarXp(xp);
    this.cambio();
    return { premio: dado, xp, salvados, huevo, primera };
  }

  // ---- campamentos

  /** Misiones ganadas; las grietas hondas cuentan la mitad. */
  private grado(): number { return ORDEN_MISIONES.filter((id) => this.e.estrellas[id]).length + Math.floor(this.e.hondura / 2); }

  /** ¿Tocan parte de esa parcela? */
  acampan(i: number): boolean {
    const c = this.e.campamento, x0 = (i % FILAS) * PARCELA, y0 = Math.floor(i / FILAS) * PARCELA;
    if (c) for (let y = y0; y < y0 + PARCELA; y++) for (let x = x0; x < x0 + PARCELA; x++) if (enClaro(c, x, y)) return true;
    return false;
  }

  /** ¿Ya es hora de que se instale alguien cerca? */
  tocaCampamento(): boolean {
    return !this.e.campamento && this.e.proximoCampamento <= this.ahora() && Boolean(this.e.estrellas[ORDEN_MISIONES[0]]) && this.tiene('cuartel');
  }

  /** Unos Resecos se instalan al lado de la aldea, si encuentran lugar. */
  acampar(): Campamento | null {
    if (!this.tocaCampamento()) return null;
    const semilla = (this.e.semilla + (this.e.cuenta.campamento ?? 0) * 7919 + Math.floor(this.ahora() / 60000)) >>> 0, l = buscarClaro(this, azar(semilla));
    if (!l) { this.e.proximoCampamento = this.ahora() + 3600000; return null; }
    for (const id of l.quita) { const p = this.pieza(id); if (p) this.borrar(p); }
    const c: Campamento = { x: l.x, y: l.y, grado: this.grado(), semilla, desde: this.ahora(), senda: l.senda };
    this.e.campamento = c;
    this.avisos.emitir('campamento', c);
    this.cambio();
    return c;
  }

  /** Si los sacaron, se van y dejan lo que tenían. Si no, ahí siguen. */
  terminarCampamento(r: ResultadoBatalla): Ganado {
    const c = this.e.campamento, salvados = this.bajas(r), n = this.e.cuenta.campamento ?? 0;
    let premio: Costo = {}, xp = 5;
    if (r.gana && c) {
      const b = bandaDe(c.grado, c.semilla);
      xp = b.xp;
      this.e.campamento = null;
      this.e.proximoCampamento = this.ahora() + (ESPERAS[n] ?? 180 + (c.semilla % 120)) * 60000;
      this.contar('campamento');
      this.contar('gana');
      premio = this.ganar(b.premio, undefined, 1.5);
    }
    this.sumarXp(xp);
    this.cambio();
    return { premio, xp, salvados, primera: r.gana && !n };
  }

  porQueNoDefender(): string | null {
    if (this.tinaja < 2) return 'Llega con la Gran Tinaja en nivel 2';
    if (this.e.proximaGrieta > this.ahora()) return 'La grieta está cerrada por ahora';
    return null;
  }

  // ---- comercio, bote y regalos

  cambioMercado(de: Recurso, a: Recurso, n: number): number {
    const m = this.hechos('mercado')[0];
    return m ? Math.floor(n * (VALE[de] / VALE[a]) * [0.6, 0.7, 0.8, 0.85, 0.9][m.n - 1]) : 0;
  }

  cambiar(de: Recurso, a: Recurso, n: number): number {
    if (!this.tiene('mercado')) throw new Impedimento('Necesitas un mercado');
    const da = Math.min(this.cambioMercado(de, a, n), Math.floor(this.espacio(a)));
    if (de === a || da < 1) throw new Impedimento('No te cabe más de eso');
    this.pagar({ [de]: n });
    this.ganar({ [a]: da });
    this.contar('cambio');
    this.cambio();
    return da;
  }

  horasBote(): number {
    return [4, 3, 2, 1.75, 1.5][(this.hechos('embarcadero')[0]?.n ?? 1) - 1];
  }

  boteListo(): boolean {
    return this.tiene('embarcadero') && this.e.bote <= this.ahora();
  }

  abrirBote(): Costo {
    if (!this.boteListo()) throw new Impedimento('El bote todavía no llega');
    const r = azar(this.e.semilla + this.e.siguiente + (this.e.cuenta.bote ?? 0) * 977);
    const n = 60 + this.nivel * 14;
    const lista = [...RECURSOS].sort(() => r() - 0.5).slice(0, 3);
    const c: Costo = Object.fromEntries(lista.map((q) => [q, Math.round(n * (0.7 + r() * 0.8))]));
    if (r() < 0.35) c.brasa = 1 + Math.floor(r() * 3);
    if (lista.every((q) => this.e.rec[q] >= this.guarda() * 1.25)) throw new Impedimento('Tienes los almacenes llenos: gasta un poco antes de abrir el cofre');
    this.e.bote = this.ahora() + this.horasBote() * 3600000;
    this.contar('bote');
    const dado = this.ganar(c, undefined, 1.25);
    this.cambio();
    return dado;
  }

  // ---- tienda

  /** Cuánto da la tienda de un recurso por `precioOferta()` brasas: más o menos un cuarto del almacén. */
  oferta(r: Recurso): number {
    return Math.round(TINAJA[this.tinaja - 1].guarda / 4 / VALE[r] / 5) * 5;
  }

  precioOferta(): number {
    return 5 + 3 * this.tinaja;
  }

  porQueNoComprar(r: Recurso): string | null {
    if (this.espacio(r) < this.oferta(r)) return 'No te cabe en el almacén: gasta un poco antes';
    return this.falta({ brasa: this.precioOferta() });
  }

  comprar(r: Recurso): Costo {
    const no = this.porQueNoComprar(r);
    if (no) throw new Impedimento(no);
    this.pagar({ brasa: this.precioOferta() });
    const dado = this.ganar({ [r]: this.oferta(r) });
    this.contar('compra');
    this.cambio();
    return dado;
  }

  /** Cuándo se puede volver a girar la ruleta. Si el reloj del teléfono se atrasó, se espera una semana desde ahora y no más. */
  proximoGiro(): number {
    if (this.e.ruleta > this.ahora()) this.e.ruleta = this.ahora();
    return this.e.ruleta ? this.e.ruleta + SEMANA : 0;
  }

  giroListo(): boolean {
    return this.proximoGiro() <= this.ahora();
  }

  /** Un dragón al azar, una vez por semana. Llega la cría; si en la aldea no hay lugar, queda su huevo.
   *  Lo que toca depende de la partida y de cuántas veces se giró: cerrar el juego en medio del giro no cambia la suerte. */
  girar(): { casillero: number; especie: Especie; d: Dragon | null } {
    if (!this.giroListo()) throw new Impedimento('La ruleta se gira una vez por semana');
    const r = azar(this.e.semilla ^ Math.imul((this.e.cuenta.ruleta ?? 0) + 1, 0x9e3779b1)), casillero = Math.floor(r() * RULETA.length), especie = RULETA[casillero];
    let d: Dragon | null = null;
    if (this.e.dragones.length < this.lugarDragones()) {
      d = { id: this.e.siguiente++, especie, fase: 'cria', comidas: 0, nivel: 1, hambre: this.ahora() };
      this.e.dragones.push(d);
      this.avisos.emitir('dragon', { que: 'llega', d });
    } else this.e.huevos[especie] = (this.e.huevos[especie] ?? 0) + 1;
    this.e.ruleta = this.ahora();
    this.contar('ruleta');
    this.cambio();
    return { casillero, especie, d };
  }

  /** Un regalo por día. La racha crece hasta siete días. */
  regaloPendiente(dia: string): number {
    if (this.e.regaloDia === dia) return 0;
    const ayer = new Date(new Date(`${dia}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
    return this.e.regaloDia === ayer ? Math.min(7, this.e.racha + 1) : 1;
  }

  premioDia(racha: number): Costo {
    return racha === 7 ? { brasa: 20, oro: 300 } : { oro: 40 + 30 * racha, comida: 30 + 20 * racha, brasa: 1 + Math.floor(racha / 2) };
  }

  tomarRegalo(dia: string): Costo {
    const n = this.regaloPendiente(dia);
    if (!n) throw new Impedimento('Ya tomaste el regalo de hoy');
    this.e.regaloDia = dia;
    this.e.racha = n % 7;
    const dado = this.ganar(this.premioDia(n), undefined, 1.5);
    this.cambio();
    return dado;
  }

  /** Visitar a un amigo da un premio chico, una vez al día por amigo. */
  visitar(uid: string, dia: string): Costo | null {
    if (this.e.visitas[uid] === dia) return null;
    for (const [k, d] of Object.entries(this.e.visitas)) if (d !== dia && !k.startsWith('#')) delete this.e.visitas[k];
    this.e.visitas[uid] = dia;
    this.contar('visita');
    this.sumarXp(5);
    const dado = this.ganar({ oro: 20 + this.nivel * 3, comida: 20 + this.nivel * 3 });
    this.cambio();
    return dado;
  }

  /** Regalos que dejaron los vecinos. Cuentan hasta diez por día. */
  recibirRegalos(cuantos: number, dia: string): Costo | null {
    const c = this.e.cuenta;
    if (this.e.visitas['#regalos'] !== dia) { this.e.visitas['#regalos'] = dia; c.regalosHoy = 0; }
    const n = Math.min(cuantos, 10 - (c.regalosHoy ?? 0));
    if (n < 1) return null;
    c.regalosHoy = (c.regalosHoy ?? 0) + n;
    const dado = this.ganar({ oro: 30 * n, comida: 30 * n, brasa: Math.min(2, n) });
    this.cambio();
    return dado;
  }

  agregarAmigo(a: Amigo): void {
    if (this.e.amigos.some((q) => q.uid === a.uid)) throw new Impedimento('Ya es tu amigo');
    if (this.e.amigos.length >= 30) throw new Impedimento('Puedes tener hasta 30 amigos');
    this.e.amigos.push(a);
    this.cambio();
  }

  quitarAmigo(uid: string): void {
    this.e.amigos = this.e.amigos.filter((a) => a.uid !== uid);
    this.cambio();
  }

  costoAlbanil(): number | null {
    return { 2: 40, 3: 90 }[this.e.albaniles] ?? null;
  }

  contratarAlbanil(): void {
    const c = this.costoAlbanil();
    if (!c) throw new Impedimento('No hay más albañiles en la isla');
    this.pagar({ brasa: c });
    this.e.albaniles++;
    this.cambio();
  }

  // ---- encargos

  encargosActivos(): Encargo[] {
    return ENCARGOS.filter((q) => !this.e.encargos.includes(q.id)).slice(0, 3);
  }

  avance(q: Encargo): number {
    return Math.min(q.meta, this.e.cuenta[q.cuenta] ?? 0);
  }

  cumplido(q: Encargo): boolean {
    return this.avance(q) >= q.meta;
  }

  // ---- logros

  /** Cuánto lleva de un contador. Los que empiezan con «#» se calculan mirando la aldea. */
  medida(cuenta: string): number {
    const e = this.e, suma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    switch (cuenta) {
      case '#vecinos': return this.vecinos();
      case '#encanto': return this.encanto();
      case '#tinaja': return this.tinaja;
      case '#estrellas': return ORDEN_MISIONES.reduce((n, id) => n + (e.estrellas[id] ?? 0), 0);
      case '#hondura': return e.hondura;
      case '#asaltos': return suma(e.asaltos);
      case '#laureles': return e.laureles;
      case '#especies': return new Set(e.dragones.filter((d) => d.fase !== 'huevo').map((d) => d.especie)).size;
      case '#heroes': return Object.keys(e.heroes).length;
      case '#nivelHeroe': return Math.max(0, ...Object.values(e.heroes).map((h) => h.nivel));
      case '#nivel': return this.nivel;
      default: return e.cuenta[cuenta] ?? 0;
    }
  }

  /** El escalón que toca ahora (0, 1 o 2), o 3 si ya se cobraron todos. */
  escalon(l: Logro): number { return entre(this.e.logros[l.id] ?? 0, 0, 3); }

  logroListo(l: Logro): boolean {
    const n = this.escalon(l);
    return n < 3 && this.medida(l.cuenta) >= l.metas[n];
  }

  cobrarLogro(id: string): Costo {
    const l = LOGROS.find((q) => q.id === id);
    if (!l || !this.logroListo(l)) throw new Impedimento('Ese logro todavía no está');
    const n = this.escalon(l);
    this.e.logros[id] = n + 1;
    this.listos.delete(`logro:${id}`);
    const dado = this.ganar({ brasa: PREMIO_LOGRO[n] });
    this.sumarXp([20, 60, 200][n]);
    this.cambio();
    return dado;
  }

  // ---- tareas del día

  private sirve(t: Tarea): boolean {
    if (!t.pide) return true;
    if (t.pide === '#campamento') return this.tiene('cuartel') && (this.e.campamento !== null || (Boolean(this.e.estrellas[ORDEN_MISIONES[0]]) && this.e.proximoCampamento < this.ahora() + 2 * 3600000));
    if (t.pide === '#fortaleza') return Boolean(this.e.estrellas['llano-4']);
    if (t.pide === '#dragon') return this.e.dragones.some((d) => d.fase !== 'huevo' && !(d.fase === 'adulto' && d.nivel >= this.maxNivelDragon()));
    if (t.pide === '#obstaculo') return this.e.piezas.filter((p) => this.esObstaculo(p) && this.abierta(p.x, p.y)).length >= t.meta;
    return this.tiene(t.pide);
  }

  /** Elige las tres tareas de hoy. `dia` es la fecha del teléfono, como 2027-01-31. */
  prepararDia(dia: string): void {
    if (this.e.dia?.fecha === dia) return;
    const r = azar(this.e.semilla + [...dia].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7));
    const mezcla = TAREAS.filter((t) => this.sirve(t)).map((t) => [r(), t] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, t]) => t);
    this.e.dia = { fecha: dia, tareas: mezcla.map((t) => t.id), base: Object.fromEntries(mezcla.map((t) => [t.cuenta, this.e.cuenta[t.cuenta] ?? 0])), hechas: [], cofre: false };
    for (const k of [...this.listos]) if (k.startsWith('tarea:')) this.listos.delete(k);
    this.cambio();
  }

  tareas(): Tarea[] { return (this.e.dia?.tareas ?? []).map(tareaPorId).filter((t) => t !== undefined); }

  avanceTarea(t: Tarea): number { return entre((this.e.cuenta[t.cuenta] ?? 0) - (this.e.dia?.base[t.cuenta] ?? 0), 0, t.meta); }

  premioTarea(): Costo { const n = 60 + 22 * this.nivel; return { oro: n, comida: n, brasa: 2 }; }
  premioCofre(): Costo { const n = 120 + 45 * this.nivel; return { oro: n, madera: n, barro: n, brasa: 8 }; }

  cobrarTarea(id: string): Costo {
    const d = this.e.dia, t = tareaPorId(id);
    if (!d || !t || !d.tareas.includes(id) || d.hechas.includes(id) || this.avanceTarea(t) < t.meta) throw new Impedimento('Esa tarea todavía no está');
    d.hechas.push(id);
    const dado = this.ganar(this.premioTarea(), undefined, 1.5);
    this.sumarXp(25);
    this.cambio();
    return dado;
  }

  cobrarCofre(): Costo {
    const d = this.e.dia;
    if (!d || d.cofre || !d.tareas.length || d.hechas.length < d.tareas.length) throw new Impedimento('Primero completa las tareas de hoy');
    d.cofre = true;
    this.contar('dia');
    const dado = this.ganar(this.premioCofre(), undefined, 1.5);
    this.sumarXp(60);
    this.cambio();
    return dado;
  }

  /** Cuántos premios esperan en el panel de encargos. */
  premiosListos(): number {
    const d = this.e.dia;
    return this.encargosActivos().filter((q) => this.cumplido(q)).length + LOGROS.filter((l) => this.logroListo(l)).length
      + this.tareas().filter((t) => !d!.hechas.includes(t.id) && this.avanceTarea(t) >= t.meta).length + (d && !d.cofre && d.tareas.length && d.hechas.length >= d.tareas.length ? 1 : 0);
  }

  private revisarEncargos(): void {
    for (const l of LOGROS) if (!this.listos.has(`logro:${l.id}`) && this.logroListo(l)) { this.listos.add(`logro:${l.id}`); this.avisos.emitir('logro', l); }
    for (const t of this.tareas()) if (!this.listos.has(`tarea:${t.id}`) && !this.e.dia!.hechas.includes(t.id) && this.avanceTarea(t) >= t.meta) { this.listos.add(`tarea:${t.id}`); this.avisos.emitir('tarea', t); }
    for (const q of this.encargosActivos()) {
      if (!this.cumplido(q) || this.listos.has(q.id)) continue;
      this.listos.add(q.id);
      this.avisos.emitir('encargo', q);
    }
  }

  cobrarEncargo(id: string): Costo {
    const q = this.encargosActivos().find((c) => c.id === id);
    if (!q || !this.cumplido(q)) throw new Impedimento('Ese encargo todavía no está listo');
    this.e.encargos.push(id);
    this.listos.delete(id);
    if (q.huevo) this.e.huevos[q.huevo] = (this.e.huevos[q.huevo] ?? 0) + 1;
    const dado = this.ganar(q.premio, undefined, 1.5);
    this.sumarXp(q.xp);
    this.cambio();
    return dado;
  }

  // ------------------------------------------------------------ el paso del tiempo

  /** Cierra todo lo que ya terminó. Se llama una vez por segundo y al volver a abrir la app. */
  revisar(): void {
    const t = this.ahora();
    let algo = false;
    for (const p of [...this.e.piezas]) {
      if (p.obra && (p.fin ?? 0) <= t) { this.terminar(p); algo = true; }
      while (p.cola?.length && p.cola[0].fin <= t) {
        const { t: tropa } = p.cola.shift()!;
        this.e.tropas[tropa] = (this.e.tropas[tropa] ?? 0) + 1;
        this.contar('entrena');
        this.contar(`entrena:${tropa}`);
        this.sumarXp(TROPAS[tropa].cupo);
        this.avisos.emitir('entrena', { p, t: tropa });
        algo = true;
      }
      if (p.cola && !p.cola.length) delete p.cola;
    }
    for (const d of this.e.dragones) {
      if (d.fase === 'huevo' && (d.fin ?? 0) <= t) {
        d.fase = 'cria';
        delete d.fin;
        d.hambre = t;
        this.contar('nace');
        this.sumarXp(25);
        this.avisos.emitir('dragon', { que: 'nace', d });
        algo = true;
      }
    }
    if (this.revisarHeroes()) algo = true;
    if (algo) this.cambio();
  }
}

/** Deja un estado guardado en condiciones de usarse, o devuelve null si no sirve. */
export function sanear(bruto: unknown): Estado | null {
  const e = bruto as Estado;
  if (!e || typeof e !== 'object' || !Array.isArray(e.piezas) || typeof e.suelo !== 'string') return null;
  // las partidas de la isla chica pasan a la grande
  if (e.version === 1 && e.suelo.length === LADO_VIEJO * LADO_VIEJO) { agrandar(e); e.cuenta = { ...e.cuenta, crecio: 1 }; }
  if (e.version !== VERSION || e.suelo.length !== LADO * LADO) return null;
  if (!e.piezas.some((p) => p.t === 'centro')) return null;
  const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  e.piezas = e.piezas.filter((p) => (p.t in EDIFICIOS || p.t in ADORNOS || p.t in OBSTACULOS) && enMapa(p.x, p.y));
  for (const p of e.piezas) p.n = entre(Math.floor(num(p.n, 1)), 1, EDIFICIOS[p.t]?.nivelMax ?? NIVEL_MAX);
  e.rec = Object.fromEntries(RECURSOS.map((r) => [r, Math.max(0, num(e.rec?.[r]))])) as Estado['rec'];
  e.brasa = Math.max(0, num(e.brasa));
  e.xp = Math.max(0, num(e.xp));
  e.siguiente = Math.max(num(e.siguiente, 1), 1 + Math.max(0, ...e.piezas.map((p) => p.id), ...(e.dragones ?? []).map((d) => d.id)));
  e.albaniles = entre(num(e.albaniles, 2), 2, 4);
  e.revision = num(e.revision);
  // las partidas de versiones anteriores no traen todo: lo que falta empieza vacío
  for (const k of ['tropas', 'niveles', 'huevos', 'estrellas', 'cuenta', 'visitas', 'heroes', 'asaltos', 'logros', 'desafios'] as const) if (!e[k] || typeof e[k] !== 'object') (e as unknown as Record<string, unknown>)[k] = {};
  for (const k of ['dragones', 'encargos', 'amigos', 'vuelos'] as const) if (!Array.isArray(e[k])) (e as unknown as Record<string, unknown>)[k] = [];
  e.dragones = e.dragones.filter((d) => d.especie in DRAGONES);
  for (const d of e.dragones) d.nivel = entre(Math.floor(num(d.nivel, 1)), 1, 7);
  const vivo = (id: number) => e.dragones.some((d) => d.id === id && d.fase === 'adulto');
  e.vuelos = e.vuelos.filter((v) => vivo(v?.dragon) && RUTAS[v.ruta] && Number.isFinite(v.fin));
  if (!e.cria || !(e.cria.huevo in DRAGONES) || !e.cria.de?.every(vivo) || !Number.isFinite(e.cria.fin)) e.cria = null;
  for (const id of Object.keys(e.heroes)) if (!(id in HEROES)) delete e.heroes[id as HeroeId]; else e.heroes[id as HeroeId]!.nivel = entre(Math.floor(num(e.heroes[id as HeroeId]!.nivel, 1)), 1, 15);
  if (!(e.lider in HEROES)) e.lider = '';
  e.laureles = Math.max(0, num(e.laureles));
  e.campamento = sanearCampamento(e.campamento);
  e.proximoCampamento = num(e.proximoCampamento);
  e.ruleta = Math.max(0, num(e.ruleta));
  if (!e.dia || !Array.isArray(e.dia.tareas) || !Array.isArray(e.dia.hechas) || !e.dia.base) e.dia = null;
  return e;
}
