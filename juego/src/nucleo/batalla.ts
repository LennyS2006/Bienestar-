import { CRECE, EDIFICIOS } from '../datos/edificios';
import { OBRAS, type Plano } from '../datos/fortalezas';
import { grietaHonda, misionPorId, oleadas, type Mision } from '../datos/misiones';
import { AMABLES, DRAGONES, HEROES, RESECOS, TROPAS, type Combate, type DatosHeroe, type TipoSoplo } from '../datos/tropas';
import { bandaDe, plaza, tiendas } from './campamento';
import { fuerzaDragon, fuerzaHeroe, fuerzaNivel, type Juego, type ResultadoBatalla } from './juego';
import { LADO, casilla } from './mundo';
import { girar, recorridoDe, type Recorrido } from './recorrido';
import { Terreno } from './terreno';
import type { Campamento, Dragon, Especie, HeroeId, ResecoId, TropaId } from './tipos';
import { azar, entre } from './util';

/** La batalla avanza a paso fijo: con la misma semilla y las mismas órdenes siempre termina igual. */
export const PASO = 0.05;
/** Caminando todos juntos, sin nadie enfrente, van a este paso: así llegan al mismo tiempo. */
const MARCHA = 3;
/** a esta distancia un guardia dormido se despierta, y a esta otra la gente deja de caminar y se prepara */
const OIDO = 5.3, VISTA = 6.4;
/** hasta dónde se puede tirar una olla desde donde está la gente */
const TIRO_OLLA = 8.5;
/** El golpe cae en el cuarto cuadro de la animación (0,3 s) y todo el gesto dura 0,6 s. */
const GOLPE = 0.3;
const GESTO = 0.6;
export const HUMO_MAX = 10;
export const CUESTA = { soplo: 5, animo: 3, ollazo: 4 };
const VELOCIDAD = { flecha: 11, olla: 5.5, humo: 7, fuego: 8, sal: 9 };
/** un héroe no puede usar su poder apenas empieza */
const PRIMER_PODER = 6;
/** segundos que espera la gente antes de seguir camino sola */
const ESPERA = 5;
/** cerca de la aldea se espera más: a esa gente la lleva quien juega */
const ESPERA_CERCA = 20;
/** lo que «cuesta» en casillas romper un tramo de muralla en lugar de rodearla */
const ROMPER = 6;

export type Bando = 0 | 1;
export type Clase = 'tropa' | 'dragon' | 'heroe' | 'reseco' | 'torre' | 'muralla' | 'centro' | 'obra';

export interface Figura {
  id: number;
  bando: Bando;
  clase: Clase;
  /** identificador del dibujo: 'lancero', 'hornalla_adulto', 'cardoncho'… */
  tipo: string;
  c: Combate;
  x: number;
  y: number;
  /** posición en el paso anterior, para dibujar movimiento suave */
  ax: number;
  ay: number;
  vida: number;
  max: number;
  dano: number;
  /** hacia dónde mira */
  mx: number;
  my: number;
  estado: 'quieto' | 'anda' | 'ataca' | 'cae';
  meta: Figura | null;
  /** tiempo dentro del gesto de ataque, o −1 si no está atacando */
  gesto: number;
  pego: boolean;
  espera: number;
  /** cuánto corrió desde el último golpe */
  corrida: number;
  orden: { x: number; y: number; hasta: number; marcha?: boolean } | null;
  escudo: number;
  hasta: { lento: number; hielo: number; ciego: number; animo: number; escudo: number; mareo: number; reto: number };
  ruta: [number, number][];
  rutaEn: number;
  rutaA: [number, number];
  piensa: number;
  dragon?: number;
  invocado?: boolean;
  llama: number;
  /** tamaño del dibujo; los pedazos de una escoria son más chicos */
  talla: number;
  /** lo que queda de su capa de vidrio */
  capa: number;
  /** cuenta atrás del golpe especial de un jefe, o del poder de un héroe */
  recarga: number;
  heroe?: HeroeId;
  /** a quién ataca sí o sí mientras dure el reto */
  reto: Figura | null;
  /** media base de lo que es cuadrado; el resto se mide como un círculo */
  medio?: [number, number];
  /** puesto que cuida un guardia */
  puesto?: [number, number];
  /** con quiénes está: si uno se despierta, se despiertan todos */
  grupo?: number;
  /** celdas que tapa, para dejarlas libres cuando caiga */
  ocupa?: number[];
  /** posición en la lista de piezas de un asalto */
  pieza?: number;
}

export interface Tiro {
  clase: 'flecha' | 'olla' | 'humo' | 'fuego' | 'sal';
  x0: number; y0: number; x: number; y: number;
  t: number;
  dura: number;
  blanco: Figura | null;
  bando: Bando;
  dano: number;
  area: number;
  frena: number;
  /** quien lo lanzó */
  de: Figura | null;
}

/** Golpe anunciado en el suelo. */
export interface Aviso { x: number; y: number; radio: number; t: number; dura: number; dano: number; aturde: number; fuego: boolean; de: Figura }

export type Suceso =
  | { q: 'ataca'; f: Figura }
  | { q: 'tiro'; t: Tiro }
  | { q: 'dano'; f: Figura; n: number }
  | { q: 'cura'; f: Figura; n: number }
  | { q: 'cae'; f: Figura }
  | { q: 'llega'; f: Figura }
  | { q: 'estalla'; x: number; y: number; radio: number; clase: Tiro['clase'] | 'golpe' }
  | { q: 'soplo'; f: Figura; tipo: TipoSoplo; x: number; y: number; radio: number }
  | { q: 'poder'; f: Figura; tipo: DatosHeroe['poder']['tipo']; x: number; y: number; radio: number }
  | { q: 'avisa'; a: Aviso }
  | { q: 'golpazo'; a: Aviso }
  | { q: 'quiebra'; f: Figura }
  | { q: 'rayo'; de: Figura; puntos: [number, number][] }
  | { q: 'baja'; f: Figura }
  | { q: 'animo' }
  | { q: 'oleada'; n: number; de: number }
  | { q: 'despierta'; grupo: number; ultimo: boolean }
  | { q: 'hallazgo'; x: number; y: number }
  | { q: 'fin'; gana: boolean };

export interface Ejercito {
  tropas: Partial<Record<TropaId, number>>;
  dragones: Dragon[];
  niveles: Partial<Record<TropaId, number>>;
  heroes?: { id: HeroeId; nivel: number }[];
}
/** Alguien que todavía no bajó al campo en un asalto. */
interface Listo { t: string; radio: number; c: Combate; clase: Clase; fuerza: number; dragon?: number; heroe?: HeroeId }

const fuerzaReseco = (nivel: number) => 1 + 0.2 * (nivel - 1);
const NADA: Combate = { nombre: '', vida: 1, dano: 0, alcance: 0, cadencia: 9, vel: 0, radio: 0.5 };
/** qué guardias quedan en cada claro del camino: el resto espera en la aldea */
const REPARTO: Record<number, number>[] = [{}, { 2: 0, 6: 0 }, { 2: 0, 6: 0, 4: 1, 8: 1 }];

export class Batalla {
  t = 0;
  humo = 4;
  readonly figuras: Figura[] = [];
  readonly tiros: Tiro[] = [];
  readonly golpes: Aviso[] = [];
  /** por dónde salen los Resecos en una defensa */
  readonly grietas: [number, number][] = [];
  terreno: Terreno;
  fin: { gana: boolean } | null = null;
  /** usa las habilidades por su cuenta */
  auto = false;
  foco: Figura | null = null;
  centro: Figura | null = null;
  readonly mision: Mision | null;
  /** el camino de una misión */
  readonly recorrido: Recorrido | null = null;
  /** un campamento de Resecos cerca de la aldea */
  readonly campamento: Campamento | null = null;
  /** lugares a los que hay que llegar, en orden */
  paradas: { x: number; y: number; r: number }[] = [];
  /** cuál toca ahora */
  parada = 0;
  /** segundos que lleva la gente sin pelear ni caminar */
  quietos = 0;
  /** alguien pasó por la carreta perdida */
  hallado = false;
  readonly id: string;
  /** grupos de Resecos que todavía no vieron a nadie */
  private readonly dormidos = new Set<number>();
  /** momento en que se despertó la aldea enemiga */
  private alarma = -1;
  private sucesos: Suceso[] = [];
  private pendientes: { seg: number; tipo: ResecoId; n: number; nivel: number; oleada?: number }[] = [];
  private r: () => number;
  private siguiente = 1;
  private readonly inicial: Partial<Record<TropaId, number>>;
  private cuposIniciales = 0;
  private totalOleadas = 0;
  private poderOllazo = 110;
  /** en un asalto: quienes esperan para bajar */
  readonly reserva: Listo[] = [];
  /** casillas de un asalto donde no se puede bajar */
  vedado = new Uint8Array(0);
  private aislado = new Uint8Array(0);
  /** el asalto empieza a contar cuando baja la primera persona */
  empezo = true;
  private pesoTotal = 0;
  private botinTotal = 0;
  private bajando: { seg: number; x: number; y: number; q: Listo }[] = [];

  constructor(id: string, readonly ejercito: Ejercito, semilla: number, juego?: Juego, readonly plano: Plano | null = null) {
    this.id = id;
    this.r = azar(semilla);
    this.inicial = { ...ejercito.tropas };
    this.mision = id === 'defensa' || id === 'campamento' || plano ? null : misionPorId(id) ?? grietaHonda(0);
    this.poderOllazo = 110 + 45 * ((juego?.tinaja ?? 1) - 1);
    if (plano) {
      this.terreno = new Terreno(plano.lado, plano.lado);
      this.armarAsalto(plano);
    } else if (this.mision) {
      this.recorrido = recorridoDe(this.mision);
      this.terreno = this.recorrido.terreno();
      this.armarCampo(this.mision, this.recorrido);
    } else {
      this.terreno = new Terreno(LADO, LADO);
      this.campamento = id === 'campamento' ? juego!.e.campamento : null;
      if (this.campamento) this.armarCampamento(juego!, this.campamento);
      else this.armarAldea(juego!);
    }
  }

  // ------------------------------------------------------------ preparación

  private nueva(bando: Bando, clase: Clase, tipo: string, c: Combate, x: number, y: number, fuerza: number): Figura {
    const vida = Math.round(c.vida * fuerza);
    const f: Figura = {
      id: this.siguiente++, bando, clase, tipo, c, x, y, ax: x, ay: y, vida, max: vida, dano: c.dano * fuerza, mx: bando ? -1 : 1, my: 0, estado: 'quieto',
      meta: null, gesto: -1, pego: false, espera: this.r() * 0.4, corrida: 0, orden: null, escudo: 0, hasta: { lento: 0, hielo: 0, ciego: 0, animo: 0, escudo: 0, mareo: 0, reto: 0 },
      ruta: [], rutaEn: -9, rutaA: [0, 0], piensa: this.r() * 0.25, llama: c.llama ? c.llama.cada * 0.6 : 0,
      talla: 1, capa: (c.capa ?? 0) * fuerza, recarga: c.especial ? c.especial.cada * 0.7 : 0, reto: null,
    };
    this.figuras.push(f);
    return f;
  }

  /** La gente desembarca en una punta de la isla; en la otra está la aldea de los Resecos. */
  private armarCampo(m: Mision, q: Recorrido): void {
    const e = q.entrada;
    this.enFilas(this.listaPropia().map((t) => ({ t, radio: t.radio })), 2.6, -1, (t, fx, fy) => {
      const [u, v] = girar(fx, fy, q.salida), [x, y] = this.terreno.libreCerca(e.x + u, e.y + v, 6) ?? [e.x, e.y], f = this.propia(t, x, y);
      [f.mx, f.my] = girar(1, 0, q.salida);
    }, 6);
    this.paradas = q.claros.slice(1);
    const guardias = q.claros.slice(1, -1), ultimo = guardias.length + 1, a = q.aldea;
    const enAldea: ResecoId[] = [], enClaro = guardias.map((): ResecoId[] => []);
    let i = 0;
    for (const [t, n] of m.enemigos) for (let k = 0; k < n; k++) {
      const g = RESECOS[t].jefe ? undefined : REPARTO[guardias.length][i++ % 9];
      (g === undefined ? enAldea : enClaro[g]).push(t);
    }
    for (const c of q.casas) this.levantar(c.t, c.x, c.y, [c.r, c.r], m.nivel, ultimo);
    const orden = (l: ResecoId[]) => l.sort((x, y) => this.fila(RESECOS[x]) - this.fila(RESECOS[y]));
    // alrededor de la fogata, los más duros del lado por donde se llega
    enClaro.forEach((l, g) => {
      const c = guardias[g], [px, py] = q.senda[Math.max(0, q.cerca(c.x, c.y) - 8)];
      this.rodear(orden(l), c.x, c.y, Math.atan2(py - c.y, px - c.x), m.nivel, g + 1);
    });
    this.enFilas(orden(enAldea).map((t) => ({ t, radio: RESECOS[t].radio })), -2.5, 1, (t, x, y) => { const [u, v] = girar(x, y, q.rumbo); this.apostar(t, a.x + u, a.y + v, m.nivel, ultimo, q.rumbo + Math.PI); }, 7);
    for (const [seg, tipo, n] of m.refuerzos ?? []) this.pendientes.push({ seg, tipo, n, nivel: m.nivel });
  }

  /** Un campamento en la tierra de al lado: la gente sale de la plaza y tiene que caminar hasta ahí. */
  private armarCampamento(j: Juego, c: Campamento): void {
    this.tapar(j, true);
    const b = bandaDe(c.grado, c.semilla), p = plaza(j), x = c.x + 0.5, y = c.y + 0.5, desde = Math.atan2(p.y - y, p.x - x);
    for (const q of tiendas(c, b.casas, p)) this.levantar(q.t, q.x, q.y, [1, 1], b.nivel, 1);
    this.terreno.pon(x, y, 1);
    this.paradas = [{ x, y, r: 3 }];
    this.rodear(b.guardias.flatMap(([t, n]) => Array<ResecoId>(n).fill(t)).sort((u, v) => this.fila(RESECOS[u]) - this.fila(RESECOS[v])), x, y, desde, b.nivel, 1);
    // si la plaza quedó encerrada entre edificios, salen del lugar más cercano que tenga camino
    const llega = this.terreno.alcance(c.x + 0.5, c.y - 0.5), lugares = this.huecos(p).filter(([a, d]) => llega[casilla(Math.floor(a), Math.floor(d))] && Math.hypot(a - x, d - y) > 9.4);
    this.formar(lugares, p);
    for (const f of this.figuras) if (!f.bando) this.mirar(f, x, y);
  }

  /** Lo que no se puede pisar de la aldea. `afuera`: la tierra que todavía no es de nadie también se camina. */
  private tapar(j: Juego, afuera: boolean): void {
    const g = j.ocupacion();
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
      const p = g[casilla(x, y)] ? j.pieza(g[casilla(x, y)]) : undefined, llano = p && ['flores_a', 'flores_b'].includes(p.t);
      if ((!afuera && !j.abierta(x, y)) || j.suelo(x, y).startsWith('agua') || (p && !llano)) this.terreno.celdas[casilla(x, y)] = p?.t === 'muralla' && !p.obra ? 2 : 1;
    }
  }

  /** Las casillas libres, de la más cercana a la más lejana. */
  private huecos(c: { x: number; y: number }): [number, number][] {
    const l: [number, number][] = [];
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (!this.terreno.celdas[casilla(x, y)]) l.push([x + 0.5, y + 0.5]);
    return l.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.y) - Math.hypot(b[0] - c.x, b[1] - c.y));
  }

  /** La gente espera en la plaza, delante de la Gran Tinaja. */
  private formar(lugares: [number, number][], c: { x: number; y: number }): void {
    this.listaPropia().forEach((q, i) => {
      const [x, y] = lugares[Math.floor(i / 2) % Math.max(1, lugares.length)] ?? [c.x, c.y + 3];
      this.propia(q, x + (i % 2 ? 0.22 : -0.22), y + (i % 2 ? -0.2 : 0.2));
    });
  }

  /** Guardias alrededor de una fogata: los primeros de la lista, del lado por donde se llega. */
  private rodear(l: ResecoId[], x: number, y: number, desde: number, nivel: number, grupo: number): void {
    l.forEach((t, k) => {
      const giro = desde + (k % 2 ? 1 : -1) * Math.ceil((k % 8) / 2) * 0.76, d = 1.4 + Math.floor(k / 8) * 0.85;
      this.apostar(t, x + Math.cos(giro) * d, y + Math.sin(giro) * d, nivel, grupo, desde);
    });
  }

  /** Un Reseco que cuida un lugar, y no se mueve hasta que alguien se acerca. */
  private apostar(t: ResecoId, x: number, y: number, nivel: number, grupo: number, mira: number): void {
    const p = this.terreno.libreCerca(x, y, 4) ?? [x, y], f = this.reseco(t, p[0], p[1], nivel);
    f.puesto = p;
    [f.mx, f.my] = girar(1, 0, mira);
    f.grupo = grupo;
    this.dormidos.add(grupo);
  }

  /** Una construcción de los Resecos: no deja pasar hasta que la tiran abajo. */
  private levantar(t: string, x: number, y: number, medio: [number, number], nivel: number, grupo: number): void {
    const o = OBRAS[t], c: Combate = { ...NADA, nombre: o.nombre, vida: o.vida * 0.55, radio: medio[0] };
    if (o.ataque) Object.assign(c, { dano: o.ataque.dano, alcance: o.ataque.alcance, cadencia: o.ataque.cadencia, proyectil: o.ataque.proyectil, area: o.ataque.radio, minimo: o.ataque.minimo });
    const f = this.nueva(1, o.clase === 'muralla' ? 'muralla' : o.ataque ? 'torre' : 'obra', t, c, x, y, fuerzaReseco(nivel));
    f.medio = medio;
    f.grupo = grupo;
    f.ocupa = this.terreno.bajo(x, y, medio[0], medio[1]);
    for (const q of f.ocupa) this.terreno.celdas[q] = 1;
  }

  private reseco(tipo: ResecoId | TropaId, x: number, y: number, nivel: number): Figura {
    return this.nueva(1, 'reseco', tipo, RESECOS[tipo as ResecoId] ?? TROPAS[tipo as TropaId], x, y, fuerzaReseco(nivel));
  }

  /** Adelante quienes pelean de cerca, atrás quienes tiran o curan. */
  private fila(c: Combate): number {
    return c.cura ? 3 : c.alcance > 5 ? 4 : c.alcance > 2 ? 2 : c.vida > 400 ? 0 : 1;
  }

  private enFilas<T>(lista: { t: T; radio: number }[], x0: number, sentido: number, poner: (t: T, x: number, y: number) => void, ancho: number): void {
    let x = x0;
    for (let i = 0; i < lista.length;) {
      const fila: typeof lista = [];
      let largo = 0;
      while (i < lista.length && largo + lista[i].radio * 2 + 0.25 <= ancho && fila.length < 7) { largo += lista[i].radio * 2 + 0.25; fila.push(lista[i++]); }
      let y = -largo / 2;
      const hondo = Math.max(...fila.map((f) => f.radio));
      for (const f of fila) {
        y += f.radio + 0.125;
        poner(f.t, x + (this.r() - 0.5) * 0.15, y + (this.r() - 0.5) * 0.1);
        y += f.radio + 0.125;
      }
      x += sentido * (hondo * 2 + 0.2);
    }
  }

  private listaPropia(): Listo[] {
    const l: Listo[] = [];
    for (const [t, n] of Object.entries(this.ejercito.tropas) as [TropaId, number][]) {
      for (let i = 0; i < n; i++) l.push({ t, radio: TROPAS[t].radio, c: TROPAS[t], clase: 'tropa', fuerza: fuerzaNivel(this.ejercito.niveles[t] ?? 1) });
      this.cuposIniciales += n * TROPAS[t].cupo;
    }
    for (const d of this.ejercito.dragones) l.push({ t: `${d.especie}_adulto`, radio: 0.55, c: DRAGONES[d.especie], clase: 'dragon', fuerza: fuerzaDragon(d.nivel), dragon: d.id });
    for (const { id, nivel } of this.ejercito.heroes ?? []) l.push({ t: id, radio: HEROES[id].radio, c: HEROES[id], clase: 'heroe', fuerza: fuerzaHeroe(nivel), heroe: id });
    return l.sort((a, b) => this.fila(a.c) - this.fila(b.c));
  }

  private propia(q: Listo, x: number, y: number): Figura {
    const f = this.nueva(0, q.clase, q.t, q.c, x, y, q.fuerza);
    f.dragon = q.dragon;
    f.heroe = q.heroe;
    if (q.heroe) f.recarga = PRIMER_PODER;
    return f;
  }

  /** Fortaleza de los Resecos, o copia de una aldea. Lo que está quieto es del otro bando. */
  private armarAsalto(p: Plano): void {
    this.empezo = false;
    this.humo = 6;
    const k = fuerzaReseco(p.nivel);
    for (let y = 0; y < p.lado; y++) for (let x = 0; x < p.lado; x++) if (p.solido(x, y)) this.terreno.pon(x + 0.5, y + 0.5, 1);
    p.piezas.forEach((q, i) => {
      const o = OBRAS[q.t], ed = EDIFICIOS[q.t];
      if (!o && !ed) return;
      const muro = o ? o.clase === 'muralla' : q.t === 'muralla';
      for (let b = 0; b < q.h; b++) for (let a = 0; a < q.w; a++) this.terreno.pon(q.x + a + 0.5, q.y + b + 0.5, muro ? 2 : 1);
      const ata = o ? o.ataque : ed.ataque, fd = o ? k : CRECE.dano[q.n - 1], salta = o ? undefined : ed.ataque?.salta;
      const c: Combate = { ...NADA, nombre: (o ?? ed).nombre, vida: o ? o.vida : ed.vida * CRECE.vida[q.n - 1], radio: q.w / 2 };
      if (ata) Object.assign(c, { dano: ata.dano * (o ? 1 : fd), alcance: ata.alcance, cadencia: ata.cadencia, proyectil: ata.proyectil, area: ata.radio, minimo: o?.ataque?.minimo, salta });
      const clase: Clase = muro ? 'muralla' : (o ? o.clase === 'nucleo' : q.t === 'centro') ? 'centro' : ata ? 'torre' : 'obra';
      const f = this.nueva(1, clase, q.t, c, q.x + q.w / 2, q.y + q.h / 2, o ? k : 1);
      f.medio = [q.w / 2, q.h / 2];
      f.pieza = i;
      if (o?.suelta) f.llama = 4 + this.r() * 3;
      this.pesoTotal += this.peso(f);
      this.botinTotal += this.valorBotin(f);
    });
    this.buscarAislados(p);
    this.vedar();
    const c = this.nucleo;
    const libres: [number, number][] = [];
    for (let y = 0; y < p.lado; y++) for (let x = 0; x < p.lado; x++) if (!this.terreno.valor(x + 0.5, y + 0.5)) libres.push([x + 0.5, y + 0.5]);
    libres.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.y) - Math.hypot(b[0] - c.x, b[1] - c.y));
    let i = 0;
    for (const [t, n] of p.guardias) for (let v = 0; v < n; v++) {
      const [x, y] = libres[Math.min(libres.length - 1, Math.floor(i++ * 1.6 + this.r() * 5))] ?? [c.x, c.y];
      this.reseco(t, x + (this.r() - 0.5) * 0.4, y + (this.r() - 0.5) * 0.4, p.nivel).puesto = [x, y];
    }
    this.reserva.push(...this.listaPropia());
  }

  /** Lo que hay que tomar en un asalto. */
  get nucleo(): Figura { return this.figuras.find((f) => f.clase === 'centro' && f.bando === 1)!; }

  /** Quién puede romper murallas en lugar de saltarlas. */
  private rompe(f: Figura): boolean { return this.plano ? f.bando === 0 : f.bando === 1 && this.centro !== null; }

  private peso(f: Figura): number { return f.clase === 'muralla' || f.bando === 0 || f.c.vel > 0 ? 0 : f.clase === 'centro' ? 4 : f.clase === 'torre' ? 2 : 1; }
  private valorBotin(f: Figura): number { return f.bando === 0 || f.c.vel > 0 || f.clase === 'muralla' ? 0 : OBRAS[f.tipo] ? OBRAS[f.tipo].botin ?? 0 : f.clase === 'centro' ? 4 : ['granero', 'mina', 'mercado'].includes(f.tipo) ? 3 : 1; }

  /** Cuánto de la fortaleza ya cayó, de 0 a 1. */
  parteTomada(): number {
    return this.pesoTotal ? this.figuras.reduce((s, f) => s + (f.vida <= 0 ? this.peso(f) : 0), 0) / this.pesoTotal : 0;
  }

  /** Parte del botín que se consiguió, de 0 a 1. */
  parteBotin(): number {
    return this.botinTotal ? this.figuras.reduce((s, f) => s + (f.vida <= 0 ? this.valorBotin(f) : 0), 0) / this.botinTotal : 0;
  }

  /** Lugares desde donde no hay forma de llegar al corazón, como un islote. */
  private buscarAislados(p: Plano): void {
    const L = p.lado, n = this.nucleo;
    this.aislado = new Uint8Array(L * L).fill(1);
    const cola: [number, number][] = [[Math.floor(n.x), Math.floor(n.y)]];
    while (cola.length) {
      const [x, y] = cola.pop()!;
      if (x < 0 || y < 0 || x >= L || y >= L || !this.aislado[y * L + x] || p.solido(x, y)) continue;
      this.aislado[y * L + x] = 0;
      cola.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }

  /** Marca dónde no se puede bajar: sobre algo, o pegado a una construcción. */
  private vedar(): void {
    const L = this.plano!.lado;
    // en una aldea muy apretada se puede bajar más cerca: siempre tiene que haber por dónde entrar
    for (const m of [1, 0]) {
      this.vedado = this.aislado.slice();
      for (const f of this.figuras) {
        if (!f.medio || f.vida <= 0) continue;
        for (let y = Math.max(0, f.y - f.medio[1] - m); y < Math.min(L, f.y + f.medio[1] + m); y++) for (let x = Math.max(0, f.x - f.medio[0] - m); x < Math.min(L, f.x + f.medio[0] + m); x++) this.vedado[Math.floor(y) * L + Math.floor(x)] = 1;
      }
      let libres = 0;
      for (let i = 0; i < L * L; i++) if (!this.vedado[i] && !this.terreno.celdas[i]) libres++;
      if (libres >= 40) return;
    }
  }

  puedeBajar(x: number, y: number): boolean {
    const L = this.plano?.lado ?? 0;
    return x > 0.2 && y > 0.2 && x < L - 0.2 && y < L - 0.2 && !this.terreno.valor(x, y) && !this.vedado[Math.floor(y) * L + Math.floor(x)];
  }

  /** Baja a alguien de la reserva. `t` es el dibujo: 'lancero', 'hornalla_adulto', 'yesca'… */
  desplegar(t: string, x: number, y: number, dragon?: number): Figura | null {
    if (this.fin || !this.plano) return null;
    const i = this.reserva.findIndex((q) => q.t === t && (dragon === undefined || q.dragon === dragon));
    if (i < 0 || !this.puedeBajar(x, y)) return null;
    const [q] = this.reserva.splice(i, 1);
    this.empezo = true;
    const f = this.propia(q, x + (this.r() - 0.5) * 0.3, y + (this.r() - 0.5) * 0.3);
    const c = this.nucleo;
    this.mirar(f, c.x, c.y);
    this.sucesos.push({ q: 'baja', f });
    return f;
  }

  /** Lo que pasó desde la última entrega, incluidas las órdenes que llegan entre un paso y otro. */
  private entregar(): Suceso[] {
    const s = this.sucesos;
    this.sucesos = [];
    return s;
  }

  private armarAldea(j: Juego): void {
    this.tapar(j, false);
    for (const p of j.e.piezas) {
      if (p.obra === 'nueva') continue;
      const ed = EDIFICIOS[p.t];
      if (!ed) continue;
      const [w, h] = ed.casillas;
      const x = p.x + w / 2, y = p.y + h / 2, vida = ed.vida * CRECE.vida[p.n - 1];
      if (p.t === 'centro') this.centro = this.nueva(0, 'centro', p.t, { ...NADA, nombre: ed.nombre, vida, radio: 2 }, x, y, 1);
      else if (p.t === 'muralla') this.nueva(0, 'muralla', p.t, { ...NADA, nombre: ed.nombre, vida }, x, y, 1);
      else if (ed.ataque) {
        const a = ed.ataque;
        this.nueva(0, 'torre', p.t, { ...NADA, nombre: ed.nombre, vida, dano: a.dano * CRECE.dano[p.n - 1], alcance: a.alcance, cadencia: a.cadencia, proyectil: a.proyectil, area: a.radio, salta: a.salta, radio: w / 2 }, x, y, 1);
      }
    }
    const c = this.centro!, lugares = this.huecos(c);
    this.formar(lugares, c);
    // grietas lejos del centro y con camino
    const lejos = lugares.filter(([x, y]) => Math.hypot(x - c.x, y - c.y) > 6.5).reverse();
    for (let k = 0; k < 60 && this.grietas.length < 2 + (j.e.defensas > 2 ? 1 : 0) && lejos.length; k++) {
      const [x, y] = lejos[Math.floor(this.r() * lejos.length)];
      if (this.grietas.some(([a, b]) => Math.hypot(a - x, b - y) < 6)) continue;
      const u = this.terreno.ruta(x, y, c.x, c.y, 5).at(-1);
      if (u && Math.hypot(u[0] - c.x, u[1] - c.y) < 4) this.grietas.push([x, y]);
    }
    if (!this.grietas.length) this.grietas.push(lejos[0] ?? [c.x + 6, c.y]);
    const { nivel, lista } = oleadas(j.e.defensas);
    this.totalOleadas = lista.length;
    lista.forEach((o, i) => o.grupo.forEach(([tipo, n], k) => this.pendientes.push({ seg: o.seg, tipo, n, nivel, oleada: k ? undefined : i + 1 })));
  }

  /** Todos los dibujos que pueden aparecer, incluidos los que llegan más tarde. */
  tipos(): string[] {
    const t = new Set(this.figuras.filter((f) => f.c.vel > 0).map((f) => f.tipo));
    for (const p of this.pendientes) t.add(p.tipo);
    for (const q of this.reserva) t.add(q.t);
    if (this.plano) for (const f of this.figuras) { const s = OBRAS[f.tipo]?.suelta; if (s) t.add(this.plano.cria ?? s.tipo); }
    for (const q of [...t]) if (q in RESECOS && RESECOS[q as ResecoId].llama) t.add(RESECOS[q as ResecoId].llama!.tipo);
    return [...t];
  }

  /** Resecos que faltan vencer, contando los que todavía no llegan. */
  faltan(): number {
    return this.figuras.filter((f) => f.bando === 1 && f.vida > 0 && f.c.vel > 0).length + this.pendientes.reduce((s, p) => s + p.n, 0);
  }

  /** Construcciones de los Resecos que siguen en pie. */
  chozas(): number { return this.figuras.filter((f) => f.bando === 1 && f.vida > 0 && f.medio && f.clase !== 'muralla').length; }

  // ------------------------------------------------------------ órdenes

  /** Quienes pueden caminar de los nuestros. */
  gente(): Figura[] { return this.figuras.filter((f) => f.bando === 0 && f.vida > 0 && f.c.vel > 0); }

  /** El medio del grupo. */
  medio(): { x: number; y: number } {
    const g = this.gente(), n = Math.max(1, g.length);
    return { x: g.reduce((s, f) => s + f.x, 0) / n, y: g.reduce((s, f) => s + f.y, 0) / n };
  }

  /**
   * Toda la gente va a un punto y, al llegar, vuelve a pelear por su cuenta.
   * Si nadie los molesta van caminando juntos, y se detienen al encontrarse con alguien.
   */
  mover(x: number, y: number): boolean {
    this.foco = null;
    const p = this.recorrido || this.campamento ? this.terreno.libreCerca(x, y, 3) : [x, y];
    if (!p) return false;
    this.partir(p[0], p[1], this.viaja && !this.hayPelea());
    return true;
  }

  private partir(x: number, y: number, marcha: boolean): void {
    const gente = this.gente(), c = this.medio(), via = marcha ? this.camino(x, y) : [];
    for (const f of gente) {
      const dx = entre(f.x - c.x, -1.6, 1.6), dy = entre(f.y - c.y, -1.6, 1.6);
      const [ox, oy] = marcha ? this.terreno.libreCerca(x + dx * 0.8, y + dy * 0.8, 1.2) ?? [x, y] : [x + dx * 0.8, y + dy * 0.8];
      f.orden = { x: ox, y: oy, hasta: this.t + (marcha ? 45 : 9), marcha };
      f.meta = null;
      f.rutaEn = -9;
      // en una marcha el camino se busca una sola vez para todos: cada quien lo toma desde donde lo ve
      let k = -1;
      for (let i = Math.min(via.length - 1, 14); i >= 0 && k < 0; i--) if (this.terreno.recto(f.x, f.y, via[i][0], via[i][1], 1)) k = i;
      if (k >= 0) { f.ruta = [...via.slice(k), [ox, oy]]; f.rutaA = [ox, oy]; f.rutaEn = this.t + 40; }
    }
    this.quietos = 0;
  }

  /** Por dónde se llega caminando desde donde está la gente. */
  private camino(x: number, y: number): [number, number][] {
    const c = this.medio(), f = this.gente().reduce<Figura | null>((m, g) => (!m || Math.hypot(g.x - c.x, g.y - c.y) < Math.hypot(m.x - c.x, m.y - c.y) ? g : m), null);
    return f ? this.terreno.ruta(f.x, f.y, x, y, 0) : [];
  }

  /** El camino que falta hasta el próximo lugar con Resecos. */
  porDonde(): [number, number][] {
    const p = this.destino();
    return p ? this.camino(p.x, p.y) : [];
  }

  /** El primer grupo que siga en pie: dormido, se va a su lugar; despierto, a quien esté más cerca. */
  private destino(): { x: number; y: number } | null {
    const quedan = this.figuras.filter((f) => f.bando === 1 && f.vida > 0 && f.clase !== 'muralla'), c = this.medio();
    while (this.parada < this.paradas.length - 1 && !quedan.some((f) => f.grupo === this.parada + 1)) this.parada++;
    if (!this.paradas.length) return null;
    if (this.dormidos.has(this.parada + 1)) return this.paradas[this.parada];
    return quedan.reduce<Figura | null>((m, g) => (!m || Math.hypot(g.x - c.x, g.y - c.y) < Math.hypot(m.x - c.x, m.y - c.y) ? g : m), null) ?? this.paradas[this.parada];
  }

  /** ¿Es de las peleas en las que hay que caminar hasta el enemigo? */
  get viaja(): boolean { return this.recorrido !== null || this.campamento !== null; }

  /** Hay un Reseco despierto cerca, o uno dormido al que ya le ve la cara alguien que pelee: quien cura nunca va primero. */
  private hayPelea(): boolean {
    const g = this.gente();
    return this.figuras.some((m) => m.bando === 1 && m.vida > 0 && m.c.vel > 0 && g.some((f) => (this.duerme(m) ? !f.c.cura && this.ve(f, m, VISTA) : Math.hypot(m.x - f.x, m.y - f.y) < 11)));
  }

  /** ¿Están cerca y sin árboles en el medio? */
  private ve(a: Figura, b: Figura, hasta: number): boolean { return this.distancia(a, b) < hasta && this.terreno.recto(a.x, a.y, b.x, b.y, 1); }

  /** ¿Todavía no se dio cuenta de que llegó alguien? */
  duerme(f: Figura): boolean { return f.grupo !== undefined && this.dormidos.has(f.grupo); }

  private despertar(grupo: number): void {
    if (!this.dormidos.delete(grupo)) return;
    for (const f of this.figuras) if (f.grupo === grupo) { f.puesto = undefined; f.piensa = this.r() * 0.35; }
    const ultimo = !this.figuras.some((f) => f.grupo !== undefined && f.grupo > grupo);
    if (ultimo) this.alarma = this.t;
    this.sucesos.push({ q: 'despierta', grupo, ultimo });
  }

  /** Cuando no hay con quién pelear se sigue camino: enseguida en automático, y si no, después de esperar un rato. */
  private guiar(): void {
    const gente = this.gente();
    if (!gente.length) return;
    const q = this.recorrido?.carreta;
    if (q && !this.hallado && gente.some((f) => Math.hypot(f.x - q[0], f.y - q[1]) < 1.7)) { this.hallado = true; this.sucesos.push({ q: 'hallazgo', x: q[0], y: q[1] }); }
    if (this.hayPelea()) {
      for (const f of gente) if (f.orden?.marcha) { f.orden = null; f.piensa = 0; }
      this.quietos = 0;
      return;
    }
    const yendo = gente.filter((f) => f.orden?.marcha);
    if (yendo.length && yendo.length < gente.length * 0.35) for (const f of yendo) f.orden!.hasta = Math.min(f.orden!.hasta, this.t + 2.5);
    if (gente.some((f) => f.orden || (f.meta && !f.c.cura))) { this.quietos = 0; return; }
    this.quietos += PASO * 5;
    if (this.quietos < (this.auto ? 0.3 : this.campamento ? ESPERA_CERCA : ESPERA)) return;
    const p = this.destino();
    if (p) this.partir(p.x, p.y, true);
  }

  /** Todos contra uno. */
  enfocar(f: Figura): void {
    if (f.bando !== 1 || f.vida <= 0) return;
    this.foco = f;
    for (const g of this.figuras) if (g.bando === 0 && g.c.vel > 0 && !g.c.cura) { g.orden = null; g.meta = f; }
  }

  dragones(): Figura[] {
    return this.figuras.filter((f) => f.clase === 'dragon');
  }

  puedeSoplar(f: Figura): boolean {
    return !this.fin && f.vida > 0 && this.humo >= CUESTA.soplo && this.puntoSoplo(f) !== null;
  }

  private puntoSoplo(f: Figura): Figura | null {
    const s = DRAGONES[f.tipo.replace('_adulto', '') as Especie].soplo;
    const aliado = AMABLES.includes(s.tipo);
    const lista = this.figuras.filter((g) => g.vida > 0 && (g.c.vel > 0 || this.alcanzaArea(g)) && g.bando === (aliado ? 0 : 1));
    let mejor: Figura | null = null, valor = 0;
    for (const g of lista) {
      if (Math.hypot(g.x - f.x, g.y - f.y) > 6) continue;
      let v = 0;
      for (const o of lista) {
        if (Math.hypot(o.x - g.x, o.y - g.y) > s.radio) continue;
        v += s.tipo === 'cura' || s.tipo === 'molde' ? Math.min(s.fuerza, o.max - o.vida) / 100 + 0.01 : 1 + Math.min(2, o.vida / 300);
      }
      if (v > valor) { valor = v; mejor = g; }
    }
    return mejor;
  }

  /** Los golpes en grupo también rompen lo que levantaron los Resecos. */
  private alcanzaArea(g: Figura): boolean { return g.medio !== undefined && g.bando === 1 && g.clase !== 'muralla'; }

  soplar(f: Figura): boolean {
    const p = this.puedeSoplar(f) ? this.puntoSoplo(f) : null;
    if (!p) return false;
    this.humo -= CUESTA.soplo;
    const s = DRAGONES[f.tipo.replace('_adulto', '') as Especie].soplo;
    const fuerza = s.fuerza * (f.max / f.c.vida);
    this.mirar(f, p.x, p.y);
    f.gesto = 0;
    f.pego = true;
    f.estado = 'ataca';
    f.espera = f.c.cadencia;
    this.sucesos.push({ q: 'soplo', f, tipo: s.tipo, x: p.x, y: p.y, radio: s.radio }, { q: 'ataca', f });
    for (const g of [...this.figuras]) {
      if (g.vida <= 0 || (g.c.vel <= 0 && !(g.medio && g.bando === 1)) || Math.hypot(g.x - p.x, g.y - p.y) > s.radio + g.c.radio) continue;
      if (g.bando === 0) {
        if (s.tipo === 'cura' || s.tipo === 'molde') this.curar(g, fuerza);
        if (s.tipo === 'corteza') this.escudar(g, fuerza, s.dura!);
        continue;
      }
      if (AMABLES.includes(s.tipo)) continue;
      const jefe = g.c.jefe ? 0.4 : 1, dura = (s.dura ?? 0) * jefe;
      if (s.tipo === 'hielo' || s.tipo === 'alud') g.hasta.hielo = this.t + dura;
      if (s.tipo === 'destello' || s.tipo === 'estrellas') g.hasta.ciego = this.t + dura;
      if (s.tipo === 'vapor') g.hasta.lento = this.t + dura;
      if (s.tipo === 'alud') g.hasta.lento = this.t + dura + 4 * jefe;
      if (s.tipo === 'viento') {
        const d = Math.hypot(g.x - f.x, g.y - f.y) || 1;
        if (g.c.vel > 0) this.empujar(g, ((g.x - f.x) / d) * 2.4 * jefe, ((g.y - f.y) / d) * 2.4 * jefe);
        g.hasta.ciego = this.t + dura;
      }
      this.herir(g, fuerza, f);
    }
    if (s.amigos) for (const g of this.figuras) {
      if (g.bando !== 0 || g.vida <= 0 || g.c.vel <= 0 || Math.hypot(g.x - f.x, g.y - f.y) > 3.4) continue;
      const k = f.max / f.c.vida;
      if (s.amigos.cura) this.curar(g, s.amigos.cura * k);
      if (s.amigos.escudo) this.escudar(g, s.amigos.escudo * k, s.dura ?? 8);
      if (s.amigos.animo) g.hasta.animo = Math.max(g.hasta.animo, this.t + s.amigos.animo);
    }
    return true;
  }

  private escudar(g: Figura, n: number, dura: number): void {
    g.escudo = Math.max(g.escudo, n);
    g.hasta.escudo = this.t + dura;
  }

  // ---- héroes

  heroes(): Figura[] {
    return this.figuras.filter((f) => f.clase === 'heroe');
  }

  puedePoder(f: Figura): boolean {
    return !this.fin && f.vida > 0 && f.recarga <= 0 && this.puntoPoder(f) !== null;
  }

  /** Dónde rinde más el poder de un héroe, o null si ahora no serviría. */
  private puntoPoder(f: Figura): { x: number; y: number; valor: number } | null {
    const p = HEROES[f.heroe!].poder;
    if (p.tipo === 'llamarada') {
      const l = this.figuras.filter((g) => g.bando === 1 && g.vida > 0 && (g.c.vel > 0 || this.alcanzaArea(g)));
      let mejor: { x: number; y: number; valor: number } | null = null;
      for (const g of l) {
        if (this.distancia(f, g) > 5.5) continue;
        const valor = l.reduce((s, o) => s + (Math.hypot(o.x - g.x, o.y - g.y) <= p.radio ? 1 + Math.min(2, o.vida / 300) : 0), 0);
        if (!mejor || valor > mejor.valor) mejor = { x: g.x, y: g.y, valor };
      }
      return mejor;
    }
    const cerca = this.figuras.filter((g) => g.vida > 0 && g.bando === (p.tipo === 'abrazo' ? 0 : 1) && (g.c.vel > 0 || (p.tipo === 'flechas' && this.alcanzaArea(g))) && this.distancia(f, g) <= p.radio);
    if (!cerca.length) return null;
    const valor = p.tipo === 'abrazo' ? cerca.reduce((s, g) => s + Math.min(p.fuerza, g.max - g.vida) / 100, 0) + 0.01 : cerca.length;
    return { x: f.x, y: f.y, valor };
  }

  poder(f: Figura): boolean {
    const q = f.heroe && this.puedePoder(f) ? this.puntoPoder(f) : null;
    if (!q) return false;
    const p = HEROES[f.heroe!].poder, k = f.max / f.c.vida, fuerza = p.fuerza * k;
    f.recarga = p.cada;
    this.sucesos.push({ q: 'poder', f, tipo: p.tipo, x: q.x, y: q.y, radio: p.radio });
    if (p.tipo === 'llamarada') {
      this.gesticular(f, q.x, q.y);
      for (const g of [...this.figuras]) if (g.bando === 1 && g.vida > 0 && (g.c.vel > 0 || g.medio) && Math.hypot(g.x - q.x, g.y - q.y) <= p.radio + g.c.radio) this.herir(g, fuerza, f);
    } else if (p.tipo === 'muralla') {
      for (const g of this.figuras) {
        if (g.vida <= 0 || g.c.vel <= 0 || Math.hypot(g.x - f.x, g.y - f.y) > p.radio) continue;
        if (g.bando === 0) this.escudar(g, fuerza * (g === f ? 2 : 1), p.dura!);
        else { g.reto = f; g.hasta.reto = this.t + p.dura!; g.meta = f; }
      }
    } else if (p.tipo === 'abrazo') {
      for (const g of this.figuras) if (g.bando === 0 && g.vida > 0 && g.c.vel > 0 && Math.hypot(g.x - f.x, g.y - f.y) <= p.radio) { this.curar(g, fuerza); g.hasta.animo = Math.max(g.hasta.animo, this.t + p.dura!); }
    } else {
      const l = this.figuras.filter((g) => g.bando === 1 && g.vida > 0 && (g.c.vel > 0 || this.alcanzaArea(g)) && this.distancia(f, g) <= p.radio).sort((a, b) => this.distancia(f, a) - this.distancia(f, b)).slice(0, 10);
      this.gesticular(f, l[0].x, l[0].y);
      for (let i = 0; i < 10; i++) {
        const g = l[i % l.length], d = Math.hypot(g.x - f.x, g.y - f.y);
        const t: Tiro = { clase: 'flecha', x0: f.x, y0: f.y, x: g.x, y: g.y, t: -i * 0.05, dura: Math.max(0.2, d / VELOCIDAD.flecha), blanco: g, bando: 0, dano: fuerza, area: 0, frena: 0, de: f };
        this.tiros.push(t);
        this.sucesos.push({ q: 'tiro', t });
      }
    }
    return true;
  }

  private gesticular(f: Figura, x: number, y: number): void {
    this.mirar(f, x, y);
    f.gesto = 0;
    f.pego = true;
    f.estado = 'ataca';
    f.espera = f.c.cadencia;
    this.sucesos.push({ q: 'ataca', f });
  }

  animar(): boolean {
    if (this.fin || this.humo < CUESTA.animo) return false;
    this.humo -= CUESTA.animo;
    for (const f of this.figuras) if (f.bando === 0 && f.vida > 0) f.hasta.animo = this.t + 6;
    this.sucesos.push({ q: 'animo' });
    return true;
  }

  /** En un viaje la olla se tira desde donde está la gente. */
  alcanzaOlla(x: number, y: number): boolean { return !this.viaja || this.gente().some((f) => Math.hypot(f.x - x, f.y - y) < TIRO_OLLA); }

  ollazo(x: number, y: number): boolean {
    if (this.fin || this.humo < CUESTA.ollazo || !this.alcanzaOlla(x, y)) return false;
    this.humo -= CUESTA.ollazo;
    const t: Tiro = { clase: 'olla', x0: x - 3, y0: y, x, y, t: 0, dura: 0.7, blanco: null, bando: 0, dano: this.poderOllazo, area: 1.7, frena: 0, de: null };
    this.tiros.push(t);
    this.sucesos.push({ q: 'tiro', t });
    return true;
  }

  rendirse(): void {
    if (!this.fin) this.terminar(false);
  }

  // ------------------------------------------------------------ simulación

  /** Avanza un paso y devuelve lo que pasó, para dibujarlo. */
  paso(): Suceso[] {
    if (this.fin) return this.entregar();
    if (this.auto && this.plano && !this.bajando.length && this.reserva.length) this.planear();
    if (!this.empezo && !this.bajando.length) return this.entregar();
    this.empezo = true;
    this.t += PASO;
    this.humo = Math.min(HUMO_MAX, this.humo + PASO / 5);
    this.llegadas();
    if (this.viaja && Math.round(this.t / PASO) % 5 === 0) this.guiar();
    if (this.auto) this.decidirSolo();
    for (const f of this.figuras) { f.ax = f.x; f.ay = f.y; }
    for (const f of [...this.figuras]) if (f.vida > 0) this.actuar(f);
    this.separar();
    this.volar();
    this.caen();
    this.revisarFin();
    return this.entregar();
  }

  /** En automático: elige por dónde entrar y en qué orden bajan. */
  private planear(): void {
    const L = this.plano!.lado, c = this.nucleo.vida > 0 ? this.nucleo : this.figuras.find((f) => f.bando === 1 && f.medio && f.vida > 0) ?? this.nucleo;
    let mejor: [number, number] = [1, 1], valor = Infinity;
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      for (let r = Math.min(19, L * 0.72); r > 3; r -= 0.7) {
        const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
        if (!this.puedeBajar(x, y)) continue;
        // un paso más adentro, si se puede, y hasta ahí cuánto cuesta llegar
        const u = this.terreno.ruta(x, y, c.x, c.y, ROMPER);
        const v = u.length + u.filter(([a1, b1]) => this.terreno.valor(a1, b1) === 2).length * ROMPER + this.r() * 3;
        if (u.length && v < valor) { valor = v; mejor = [x, y]; }
        break;
      }
    }
    const [mx, my] = mejor, dx = -(c.y - my), dy = c.x - mx, d = Math.hypot(dx, dy) || 1;
    this.reserva.forEach((q, i) => {
      const lado = ((i % 5) - 2) * 0.8, atras = this.fila(q.c) >= 2;
      let x = mx + (dx / d) * lado, y = my + (dy / d) * lado;
      if (!this.puedeBajar(x, y)) [x, y] = mejor;
      this.bajando.push({ seg: this.t + (atras ? 2.2 : 0) + i * 0.12, x, y, q });
    });
  }

  private llegadas(): void {
    if (this.plano) {
      while (this.bajando.length && this.bajando[0].seg <= this.t) {
        const { q, x, y } = this.bajando.shift()!;
        if (this.reserva.includes(q)) this.desplegar(q.t, x, y, q.dragon);
      }
      for (const f of this.figuras) {
        const s = f.vida > 0 ? OBRAS[f.tipo]?.suelta : undefined;
        if (!s || f.hasta.hielo > this.t || (f.llama -= PASO) > 0) continue;
        f.llama = s.cada;
        if (this.figuras.filter((g) => g.invocado && g.vida > 0).length >= s.max * 2 || this.figuras.length > 150) continue;
        const tipo = this.plano.cria ?? s.tipo, n = RESECOS[tipo].valor > 2.4 ? 1 : s.cuantos;
        for (let i = 0; i < n; i++) {
          const a = this.r() * 6.28, g = this.reseco(tipo, f.x + Math.cos(a) * 1.5, f.y + Math.sin(a) * 1.5, this.plano.nivel);
          g.invocado = true;
          this.dentro(g);
          this.sucesos.push({ q: 'llega', f: g });
        }
      }
      for (const f of this.figuras) {
        const m = f.vida > 0 ? OBRAS[f.tipo]?.marea : undefined;
        if (m) for (const g of this.figuras) if (g.bando === 0 && g.vida > 0 && g.c.vel > 0 && Math.hypot(g.x - f.x, g.y - f.y) < m) g.hasta.lento = Math.max(g.hasta.lento, this.t + 0.3);
      }
      return;
    }
    if (this.viaja) {
      // los refuerzos salen de las chozas que sigan en pie, después de la alarma
      const casas = this.figuras.filter((f) => f.vida > 0 && f.clase === 'obra' && f.bando === 1), a = this.paradas[this.paradas.length - 1];
      if (!casas.length) this.pendientes = [];
      if (this.alarma < 0) return;
      for (const p of this.pendientes.filter((q) => q.seg <= this.t - this.alarma)) {
        this.pendientes.splice(this.pendientes.indexOf(p), 1);
        for (let i = 0; i < p.n; i++) {
          const c = casas[i % casas.length], d = Math.hypot(a.x - c.x, a.y - c.y) || 1, k = (c.medio![0] + 0.7) / d;
          const f = this.reseco(p.tipo, c.x + (a.x - c.x) * k + (this.r() - 0.5) * 0.9, c.y + (a.y - c.y) * k + (this.r() - 0.5) * 0.9, p.nivel);
          this.sucesos.push({ q: 'llega', f });
        }
      }
      return;
    }
    for (const p of this.pendientes.filter((q) => q.seg <= this.t)) {
      this.pendientes.splice(this.pendientes.indexOf(p), 1);
      if (p.oleada) this.sucesos.push({ q: 'oleada', n: p.oleada, de: this.totalOleadas });
      for (let i = 0; i < p.n; i++) {
        const [gx, gy] = this.grietas[(i + (p.oleada ?? 0)) % this.grietas.length];
        const f = this.reseco(p.tipo, gx + (this.r() - 0.5) * 0.8, gy + (this.r() - 0.5) * 0.8, p.nivel);
        this.sucesos.push({ q: 'llega', f });
      }
    }
  }

  private decidirSolo(): void {
    if (Math.round(this.t / PASO) % 10) return;
    for (const h of this.heroes()) {
      if (h.vida <= 0 || h.recarga > 0) continue;
      const q = this.puntoPoder(h);
      if (q && q.valor >= { llamarada: 3, muralla: 2, flechas: 2, abrazo: 2 }[HEROES[h.heroe!].poder.tipo]) this.poder(h);
    }
    for (const d of this.dragones()) {
      const p = d.vida > 0 && this.humo >= CUESTA.soplo ? this.puntoSoplo(d) : null;
      if (!p) continue;
      const s = DRAGONES[d.tipo.replace('_adulto', '') as Especie].soplo;
      const cerca = this.figuras.filter((g) => g.vida > 0 && (g.c.vel > 0 || this.alcanzaArea(g)) && g.bando === p.bando && Math.hypot(g.x - p.x, g.y - p.y) <= s.radio);
      if (s.tipo === 'cura' || s.tipo === 'molde' ? cerca.some((g) => g.vida < g.max * 0.6) : cerca.length > 1 || p.vida > 300) { this.soplar(d); return; }
    }
    if (!this.dragones().some((d) => d.vida > 0) && this.humo >= CUESTA.ollazo) {
      const e = this.figuras.filter((g) => g.bando === 1 && g.vida > 0 && g.clase !== 'muralla' && !this.duerme(g) && this.alcanzaOlla(g.x, g.y));
      const b = e.map((g) => ({ g, n: e.filter((o) => Math.hypot(o.x - g.x, o.y - g.y) < 1.5).length })).sort((a, c) => c.n - a.n)[0];
      if (b && (b.n > 1 || b.g.vida > 200)) this.ollazo(b.g.x, b.g.y);
    }
  }

  private mirar(f: Figura, x: number, y: number): void {
    const d = Math.hypot(x - f.x, y - f.y);
    if (d > 0.01) { f.mx = (x - f.x) / d; f.my = (y - f.y) / d; }
  }

  private distancia(a: Figura, b: Figura): number {
    if (a.medio || b.medio) {
      const dx = Math.max(0, Math.abs(a.x - b.x) - (a.medio?.[0] ?? 0) - (b.medio?.[0] ?? 0)), dy = Math.max(0, Math.abs(a.y - b.y) - (a.medio?.[1] ?? 0) - (b.medio?.[1] ?? 0));
      return Math.max(0, Math.hypot(dx, dy) - (a.medio ? 0 : a.c.radio) - (b.medio ? 0 : b.c.radio));
    }
    return Math.max(0, Math.hypot(a.x - b.x, a.y - b.y) - a.c.radio - b.c.radio);
  }

  private actuar(f: Figura): void {
    const h = f.hasta;
    if (this.duerme(f)) {
      f.piensa -= PASO;
      if (f.piensa > 0) return;
      f.piensa = 0.25;
      if (this.figuras.some((g) => g.bando === 0 && g.vida > 0 && g.c.vel > 0 && this.ve(g, f, OIDO))) this.despertar(f.grupo!);
      return;
    }
    if (h.escudo <= this.t) f.escudo = 0;
    if (f.heroe) f.recarga = Math.max(0, f.recarga - PASO);
    if (h.hielo > this.t || h.mareo > this.t) { f.estado = 'quieto'; f.gesto = -1; return; }
    const ritmo = h.animo > this.t ? 1.35 : 1;
    const lento = h.lento > this.t ? 0.55 : 1;
    f.espera -= PASO * ritmo * lento;

    if (f.c.llama && this.figuras.length < 90) {
      f.llama -= PASO;
      if (f.llama <= 0) {
        f.llama = f.c.llama.cada;
        const vivos = this.figuras.filter((g) => g.invocado && g.vida > 0).length;
        for (let i = 0; i < f.c.llama.cuantos && vivos + i < 8; i++) {
          const g = this.reseco(f.c.llama.tipo, f.x + (this.r() - 0.5) * 2, f.y + (this.r() - 0.5) * 2, (f.max / f.c.vida - 1) / 0.2 + 1);
          g.invocado = true;
          this.sucesos.push({ q: 'llega', f: g });
        }
      }
    }

    if (f.c.especial && f.meta && f.meta.vida > 0 && this.distancia(f, f.meta) < 6 && h.ciego <= this.t) {
      f.recarga -= PASO;
      if (f.recarga <= 0 && f.gesto < 0) { this.anunciar(f); return; }
    }

    // un gesto empezado se termina
    if (f.gesto >= 0) {
      f.gesto += PASO;
      if (!f.pego && f.gesto >= GOLPE) { f.pego = true; this.pegar(f); }
      if (f.gesto < GESTO) return;
      f.gesto = -1;
      f.estado = 'quieto';
    }

    if (f.orden) {
      const o = f.orden;
      if (Math.hypot(o.x - f.x, o.y - f.y) < (o.marcha ? 0.7 : 0.45) || o.hasta < this.t) f.orden = null;
      else { this.avanzar(f, o.x, o.y, ritmo * lento, o.marcha); return; }
    }

    f.piensa -= PASO;
    if (f.piensa <= 0 || !f.meta || f.meta.vida <= 0) {
      f.piensa = 0.3;
      f.meta = this.elegir(f);
    }
    const m = f.meta;
    if (!m) { f.estado = 'quieto'; return; }
    const d = this.distancia(f, m);
    if (d <= f.c.alcance && !(f.c.minimo && d < f.c.minimo)) {
      this.mirar(f, m.x, m.y);
      f.estado = 'quieto';
      if (f.espera <= 0 && h.ciego <= this.t && (!f.c.cura || m.vida < m.max)) {
        f.gesto = 0;
        f.pego = false;
        f.estado = 'ataca';
        f.espera = f.c.cadencia * (0.95 + this.r() * 0.1);
        this.sucesos.push({ q: 'ataca', f });
      }
      return;
    }
    if (f.c.vel <= 0) { f.meta = null; f.estado = 'quieto'; return; }
    if (f.c.minimo && d < f.c.minimo) { this.avanzar(f, f.x - (m.x - f.x), f.y - (m.y - f.y), ritmo * lento * 0.8); return; }
    this.avanzar(f, m.x, m.y, ritmo * lento);
  }

  /** Un jefe levanta la mano: el suelo avisa dónde va a caer el golpe. */
  private anunciar(f: Figura): void {
    const e = f.c.especial!;
    f.recarga = e.cada;
    const gente = this.figuras.filter((g) => g.bando !== f.bando && g.vida > 0 && g.c.vel > 0 && Math.hypot(g.x - f.x, g.y - f.y) < 8);
    if (!gente.length) return;
    this.gesticular(f, f.meta!.x, f.meta!.y);
    const n = e.cuantos ?? 1, fuerza = f.dano / f.c.dano;
    for (let i = 0; i < n; i++) {
      const g = e.cuantos ? gente[Math.floor(this.r() * gente.length)] : f.meta!, q = e.cuantos ? 1.6 : 0;
      const a: Aviso = { x: g.x + (this.r() - 0.5) * q, y: g.y + (this.r() - 0.5) * q, radio: e.radio, t: -i * 0.12, dura: e.avisa, dano: e.dano * fuerza, aturde: e.aturde ?? 0, fuego: e.fuego ?? false, de: f };
      this.golpes.push(a);
      this.sucesos.push({ q: 'avisa', a });
    }
  }

  /** Caen los golpes anunciados. */
  private caen(): void {
    for (const a of [...this.golpes]) {
      a.t += PASO;
      if (a.t < a.dura) continue;
      this.golpes.splice(this.golpes.indexOf(a), 1);
      if (a.de.vida <= 0 && !a.fuego) continue;
      this.sucesos.push({ q: 'golpazo', a });
      for (const g of [...this.figuras]) {
        if (g.bando === a.de.bando || g.vida <= 0 || g.c.vel <= 0 || (g.c.vuela && !a.fuego) || Math.hypot(g.x - a.x, g.y - a.y) > a.radio + g.c.radio * 0.4) continue;
        if (a.aturde) g.hasta.mareo = this.t + a.aturde;
        this.herir(g, a.dano, a.de);
      }
    }
  }

  private elegir(f: Figura): Figura | null {
    if (f.reto && f.hasta.reto > this.t && f.reto.vida > 0) return f.reto;
    if (f.c.cura) {
      let peor: Figura | null = null, v = 0.985;
      for (const g of this.figuras) {
        if (g === f || g.bando !== f.bando || g.vida <= 0 || g.c.vel <= 0) continue;
        const q = g.vida / g.max + this.distancia(f, g) * 0.03;
        if (g.vida < g.max && q < v) { v = q; peor = g; }
      }
      // sin heridos, acompaña a quien vaya más adelante
      return peor ?? this.figuras.filter((g) => g.bando === f.bando && g !== f && g.vida > 0 && g.c.vel > 0 && !g.c.cura).sort((a, b) => this.distancia(f, a) - this.distancia(f, b))[0] ?? null;
    }
    const enemigos = this.figuras.filter((g) => g.bando !== f.bando && g.vida > 0 && (g.c.vel > 0 || f.clase === 'reseco'));
    if (f.bando === 0 && this.foco && this.foco.vida > 0 && f.c.vel > 0) return this.foco;
    if (this.plano && f.c.vel > 0) return f.bando ? this.guardia(f, enemigos) : this.asaltante(f);
    if (this.viaja && f.bando === 0 && f.c.vel > 0) return this.viajero(f, enemigos);
    if (this.centro && f.bando === 1 && !this.viaja) {
      // en la aldea: primero quien moleste, después las torres cercanas, y si no, la Gran Tinaja
      const cerca = enemigos.filter((g) => (g.c.vel > 0 && this.distancia(f, g) < 3) || (g.clase === 'torre' && this.distancia(f, g) < 2.2));
      if (cerca.length) return this.masConveniente(f, cerca);
      if (f.meta?.clase === 'muralla' && f.meta.vida > 0 && this.distancia(f, f.meta) < 1) return f.meta;
      return this.centro;
    }
    const alcanzables = f.c.vel > 0 ? (this.centro ? enemigos.filter((g) => Math.hypot(g.x - this.centro!.x, g.y - this.centro!.y) < 9 || this.distancia(f, g) < 4) : enemigos) : enemigos.filter((g) => { const d = this.distancia(f, g); return d <= f.c.alcance && d >= (f.c.minimo ?? 0); });
    return this.masConveniente(f, alcanzables);
  }

  /** Quien va de camino pelea con lo que tenga a la vista, y si no queda nadie, contra las chozas. */
  private viajero(f: Figura, enemigos: Figura[]): Figura | null {
    const cerca = enemigos.filter((g) => (this.duerme(g) ? this.ve(f, g, VISTA + 0.8) : this.distancia(f, g) < 12));
    if (cerca.length) return this.masConveniente(f, cerca);
    if (f.meta?.medio && f.meta.vida > 0) return f.meta;
    let mejor: Figura | null = null, valor = 9;
    for (const g of this.figuras) {
      if (g.bando !== 1 || g.vida <= 0 || !g.medio || g.clase === 'muralla') continue;
      const v = this.distancia(f, g) - (g.clase === 'torre' ? 2 : 0) + ((f.id * 7 + g.id * 13) % 10) * 0.1;
      if (v < valor) { valor = v; mejor = g; }
    }
    return mejor;
  }

  /** Quien defiende una fortaleza se queda en su puesto hasta que alguien se acerca. */
  private guardia(f: Figura, enemigos: Figura[]): Figura | null {
    const vista = f.puesto ? 5 : 40;
    const cerca = enemigos.filter((g) => this.distancia(f, g) < vista || g === f.meta);
    if (cerca.length) return this.masConveniente(f, cerca);
    if (f.puesto && Math.hypot(f.x - f.puesto[0], f.y - f.puesto[1]) > 1.2) f.orden = { x: f.puesto[0], y: f.puesto[1], hasta: this.t + 6 };
    return null;
  }

  /** Quien asalta pelea con quien lo moleste, y si no, va contra los edificios. */
  private asaltante(f: Figura): Figura | null {
    const vivos = this.figuras.filter((g) => g.bando === 1 && g.vida > 0);
    const cerca = vivos.filter((g) => g.c.vel > 0 && this.distancia(f, g) < Math.max(2.8, f.c.alcance));
    if (cerca.length) return this.masConveniente(f, cerca);
    if (f.meta?.clase === 'muralla' && f.meta.vida > 0 && this.distancia(f, f.meta) < Math.max(1, f.c.alcance)) return f.meta;
    if (f.meta?.medio && f.meta.vida > 0 && f.meta.clase !== 'muralla') return f.meta;
    const obras = vivos.filter((g) => g.medio && g.clase !== 'muralla');
    const gusto = f.c.prefiere === 'torres' ? obras.filter((g) => g.clase === 'torre') : [];
    let mejor: Figura | null = null, valor = Infinity;
    for (const g of gusto.length ? gusto : obras) {
      const v = this.distancia(f, g) - (g.clase === 'torre' ? 0.8 : 0) + ((f.id * 7 + g.id * 13) % 10) * 0.12;
      if (v < valor) { valor = v; mejor = g; }
    }
    return mejor ?? vivos.filter((g) => g.c.vel > 0).sort((a, b) => this.distancia(f, a) - this.distancia(f, b))[0] ?? null;
  }

  private masConveniente(f: Figura, lista: Figura[]): Figura | null {
    let mejor: Figura | null = null, valor = Infinity;
    for (const g of lista) {
      const d = this.distancia(f, g);
      let v = d;
      if (g === f.meta) v -= 0.8;
      if (f.c.busca === 'lejos') v += g.c.alcance > 2 && g.clase !== 'dragon' ? -5 : 0;
      if (f.c.busca === 'grupo') {
        for (const o of lista) if (o !== g && Math.hypot(o.x - g.x, o.y - g.y) < (f.c.area ?? 1)) v -= 1.1;
        if (f.c.minimo && d < f.c.minimo) v += 4;
      }
      if (f.c.alcance < 1.5) {
        // si ya hay muchos encima de uno, mejor buscar otro
        let encima = 0;
        for (const o of this.figuras) if (o !== f && o.bando === f.bando && o.meta === g && o.vida > 0 && o.c.alcance < 1.5) encima++;
        v += Math.max(0, encima - 2) * 0.55;
      }
      if (v < valor) { valor = v; mejor = g; }
    }
    return mejor;
  }

  /** Camina hacia un punto y esquiva lo que haya en medio. */
  private avanzar(f: Figura, x: number, y: number, ritmo: number, marcha = false): void {
    // de camino, hasta los dragones van por el sendero
    const vuela = (f.c.vuela ?? false) && !marcha;
    let dx = x, dy = y;
    if (!vuela && !this.terreno.recto(f.x, f.y, x, y, f.bando ? 1 : 1)) {
      const viejo = this.t - f.rutaEn > (marcha ? 4 : 0.9) || Math.hypot(f.rutaA[0] - x, f.rutaA[1] - y) > 1;
      if (viejo) {
        f.ruta = this.terreno.ruta(f.x, f.y, x, y, this.rompe(f) ? (this.plano ? ROMPER : 5) : 0);
        f.rutaEn = this.t + this.r() * 0.2;
        f.rutaA = [x, y];
      }
      while (f.ruta.length > 1 && this.terreno.recto(f.x, f.y, f.ruta[1][0], f.ruta[1][1], 1)) f.ruta.shift();
      if (f.ruta.length && Math.hypot(f.ruta[0][0] - f.x, f.ruta[0][1] - f.y) < 0.2) f.ruta.shift();
      if (f.ruta.length) [dx, dy] = f.ruta[0];
    }
    const d = Math.hypot(dx - f.x, dy - f.y);
    if (d < 0.02) { f.estado = 'quieto'; return; }
    const v = Math.min(d, (marcha ? MARCHA : f.c.vel) * ritmo * PASO);
    f.mx = (dx - f.x) / d;
    f.my = (dy - f.y) / d;
    f.estado = 'anda';
    f.corrida += v;
    const nx = f.x + f.mx * v, ny = f.y + f.my * v;
    if (vuela) { f.x = nx; f.y = ny; }
    else {
      const muro = this.rompe(f) && this.terreno.valor(nx + f.mx * 0.3, ny + f.my * 0.3) === 2;
      if (muro) {
        const m = this.figuras.find((g) => g.clase === 'muralla' && g.vida > 0 && Math.abs(g.x - (nx + f.mx * 0.3)) <= 0.51 && Math.abs(g.y - (ny + f.my * 0.3)) <= 0.51);
        if (m) { f.meta = m; f.piensa = 0.6; return; }
      }
      const limite = 1;
      const choca = (a: number, b: number) => { const q = this.terreno.valor(a, b); return q === limite && this.terreno.valor(f.x, f.y) !== 1; };
      if (!choca(nx, ny)) { f.x = nx; f.y = ny; }
      else if (!choca(nx, f.y)) f.x = nx;
      else if (!choca(f.x, ny)) f.y = ny;
      else if (marcha) f.rutaEn = -9;
    }
    this.dentro(f);
  }

  private dentro(f: Figura): void {
    const L = this.recorrido?.lado ?? this.plano?.lado ?? LADO;
    f.x = entre(f.x, 0.3, L - 0.3);
    f.y = entre(f.y, 0.3, L - 0.3);
  }

  private empujar(f: Figura, dx: number, dy: number): void {
    for (let k = 0; k < 6; k++) {
      const x = f.x + dx / 6, y = f.y + dy / 6;
      if (this.terreno.valor(x, y)) break;
      f.x = x;
      f.y = y;
    }
    this.dentro(f);
  }

  /** Nadie se queda parado encima de otro. */
  private separar(): void {
    const l = this.figuras.filter((f) => f.vida > 0 && f.c.vel > 0);
    for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) {
      const a = l[i], b = l[k];
      if (Boolean(a.c.vuela) !== Boolean(b.c.vuela)) continue;
      const min = (a.c.radio + b.c.radio) * 0.92;
      let dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      let d = Math.sqrt(d2);
      if (d < 0.001) { dx = this.r() - 0.5; dy = this.r() - 0.5; d = Math.hypot(dx, dy) || 1; }
      const empuje = Math.min(0.08, (min - d) * 0.4);
      const pa = b.c.radio / (a.c.radio + b.c.radio);
      this.correr(a, (-dx / d) * empuje * pa * 2, (-dy / d) * empuje * pa * 2);
      this.correr(b, (dx / d) * empuje * (1 - pa) * 2, (dy / d) * empuje * (1 - pa) * 2);
    }
  }

  private correr(f: Figura, dx: number, dy: number): void {
    const x = f.x + dx, y = f.y + dy;
    if (f.c.vuela || !this.terreno.valor(x, y) || this.terreno.valor(f.x, f.y)) { f.x = x; f.y = y; this.dentro(f); }
  }

  private pegar(f: Figura): void {
    const m = f.meta;
    if (!m || m.vida <= 0) return;
    if (f.c.cura) { this.curar(m, f.c.cura * (f.max / f.c.vida)); return; }
    let n = f.dano * (m.medio ? f.c.contra ?? 1 : 1);
    if (f.c.embiste && f.corrida > 2) {
      n *= f.c.embiste;
      if (m.c.vel > 0 && m.c.radio < 0.45) this.empujar(m, f.mx * 0.5, f.my * 0.5);
      this.sucesos.push({ q: 'estalla', x: m.x, y: m.y, radio: 0.7, clase: 'golpe' });
    }
    f.corrida = 0;
    if (f.c.proyectil === 'rayo') { this.rayo(f, m, n); return; }
    if (f.c.proyectil) {
      const d = Math.hypot(m.x - f.x, m.y - f.y);
      const t: Tiro = { clase: f.c.proyectil, x0: f.x, y0: f.y, x: m.x, y: m.y, t: 0, dura: Math.max(0.12, d / VELOCIDAD[f.c.proyectil]), blanco: m, bando: f.bando, dano: n, area: f.c.area ?? 0, frena: f.c.frena ?? 0, de: f };
      this.tiros.push(t);
      this.sucesos.push({ q: 'tiro', t });
      return;
    }
    if (this.distancia(f, m) > f.c.alcance + 0.8) return; // se le escapó
    this.herir(m, n, f, true);
    if (f.c.frena && m.c.vel > 0) m.hasta.lento = Math.max(m.hasta.lento, this.t + f.c.frena);
    if (f.c.area) for (const g of [...this.figuras]) if (g !== m && g.bando === m.bando && g.vida > 0 && g.c.vel > 0 && Math.hypot(g.x - m.x, g.y - m.y) < f.c.area + g.c.radio) this.herir(g, n * 0.6, f, true);
  }

  /** Salta de un enemigo a otro, cada vez con menos fuerza. */
  private rayo(f: Figura, m: Figura, n: number): void {
    const tocados = [m], puntos: [number, number][] = [[f.x, f.y], [m.x, m.y]];
    for (let i = 0; i < (f.c.salta ?? 0); i++) {
      const u = tocados.at(-1)!;
      const g = this.figuras.filter((q) => q.bando !== f.bando && q.vida > 0 && q.c.vel > 0 && !tocados.includes(q) && Math.hypot(q.x - u.x, q.y - u.y) < 2.6).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
      if (!g) break;
      tocados.push(g);
      puntos.push([g.x, g.y]);
    }
    this.sucesos.push({ q: 'rayo', de: f, puntos });
    tocados.forEach((g, i) => this.herir(g, n * 0.75 ** i, f));
  }

  private volar(): void {
    for (const t of [...this.tiros]) {
      t.t += PASO;
      if (t.blanco && t.blanco.vida > 0 && t.clase !== 'olla') { t.x = t.blanco.x; t.y = t.blanco.y; }
      if (t.t < t.dura) continue;
      this.tiros.splice(this.tiros.indexOf(t), 1);
      if (!t.area) {
        if (t.blanco && t.blanco.vida > 0) { if (t.frena) t.blanco.hasta.lento = this.t + t.frena; this.herir(t.blanco, t.dano, t.de); }
        continue;
      }
      this.sucesos.push({ q: 'estalla', x: t.x, y: t.y, radio: t.area, clase: t.clase });
      for (const g of [...this.figuras]) {
        if (g.bando === t.bando || g.vida <= 0) continue;
        const d = g.medio ? Math.hypot(Math.max(0, Math.abs(g.x - t.x) - g.medio[0]), Math.max(0, Math.abs(g.y - t.y) - g.medio[1])) : Math.hypot(g.x - t.x, g.y - t.y) - g.c.radio;
        if (d > t.area || (g.c.vel <= 0 && g !== t.blanco && !g.medio)) continue;
        const contra = g.medio && g !== t.blanco ? t.de?.c.contra ?? 1 : 1;
        this.herir(g, t.dano * contra * (g === t.blanco || d < t.area * 0.4 ? 1 : 0.65), t.de);
        if (t.frena) g.hasta.lento = this.t + t.frena;
      }
    }
  }

  private curar(f: Figura, n: number): void {
    const va = Math.min(n, f.max - f.vida);
    if (f.vida <= 0 || va < 1) return;
    f.vida += va;
    this.sucesos.push({ q: 'cura', f, n: Math.round(va) });
  }

  private herir(f: Figura, n: number, de: Figura | null, cuerpo = false): void {
    if (f.vida <= 0) return;
    if (this.duerme(f)) this.despertar(f.grupo!);
    if (f.c.coraza) n = Math.max(n * 0.3, n - f.c.coraza);
    if (f.hasta.ciego > this.t) n *= 1.4;
    if (cuerpo && f.c.espinas && de && de.vida > 0) this.herir(de, n * f.c.espinas, null);
    if (f.escudo > 0) { const s = Math.min(f.escudo, n); f.escudo -= s; n -= s; }
    if (f.capa > 0) {
      const s = Math.min(f.capa, n);
      f.capa -= s;
      n -= s;
      if (f.capa <= 0) this.sucesos.push({ q: 'quiebra', f });
    }
    f.vida -= n;
    if (n >= 1) this.sucesos.push({ q: 'dano', f, n: Math.round(n) });
    // si alguien quieto recibe un golpe, responde
    if (f.vida > 0 && de && de.vida > 0 && f.c.vel > 0 && !f.meta && !f.orden) f.meta = de;
    if (f.vida > 0) return;
    f.vida = 0;
    f.estado = 'cae';
    f.gesto = -1;
    if (this.foco === f) this.foco = null;
    if (f.medio) this.despejar(f);
    else if (f.clase === 'muralla') this.terreno.pon(f.x, f.y, 0);
    if (f.bando === 1 && !f.invocado) this.humo = Math.min(HUMO_MAX, this.humo + 0.5);
    this.sucesos.push({ q: 'cae', f });
    if (f.c.parte) {
      const p = f.c.parte, c: Combate = { ...f.c, vida: f.c.vida * p.fuerza, dano: f.c.dano * p.fuerza * 1.3, radio: f.c.radio * p.talla, vel: f.c.vel * 1.35, parte: undefined };
      for (let i = 0; i < p.cuantos; i++) {
        const g = this.nueva(f.bando, f.clase, f.tipo, c, f.x, f.y, f.max / f.c.vida);
        g.talla = p.talla;
        g.invocado = f.invocado;
        this.empujar(g, (this.r() - 0.5) * 1.6, (i % 2 ? 1 : -1) * (0.5 + this.r() * 0.4));
        this.sucesos.push({ q: 'llega', f: g });
      }
    }
    if (f.c.estalla) {
      const { radio, dano } = f.c.estalla, k = f.dano / f.c.dano;
      this.sucesos.push({ q: 'estalla', x: f.x, y: f.y, radio, clase: 'olla' });
      // también quema a los suyos: si están juntos, revientan en cadena
      for (const g of [...this.figuras]) if (g !== f && g.vida > 0 && g.c.vel > 0 && !g.c.jefe && Math.hypot(g.x - f.x, g.y - f.y) < radio + g.c.radio) this.herir(g, dano * k * (g.bando === f.bando ? 0.6 : 1), null);
    }
  }

  /** Cae un edificio: el lugar queda libre para pasar y para bajar. */
  private despejar(f: Figura): void {
    const [w, h] = f.medio!;
    if (f.ocupa) for (const c of f.ocupa) this.terreno.celdas[c] = 0;
    else {
      for (let y = f.y - h + 0.5; y < f.y + h; y++) for (let x = f.x - w + 0.5; x < f.x + w; x++) this.terreno.pon(x, y, 0);
      this.vedar();
    }
    for (const g of this.figuras) if (g.meta === f) { g.meta = null; g.rutaEn = -9; }
    if (f.clase !== 'muralla') this.humo = Math.min(HUMO_MAX, this.humo + 0.5);
  }

  private revisarFin(): void {
    if (this.plano) {
      const toma = this.parteTomada();
      if (toma >= 0.999) this.terminar(true);
      else if (this.t > this.plano.tiempo || (!this.reserva.length && !this.figuras.some((f) => f.bando === 0 && f.vida > 0 && !f.c.cura) && !this.tiros.some((t) => t.bando === 0))) this.terminar(this.contarTomas() > 0);
      return;
    }
    if (this.centro && this.centro.vida <= 0) { this.terminar(false); return; }
    const quedan = this.figuras.some((f) => f.bando === 1 && f.vida > 0 && f.clase !== 'muralla') || this.pendientes.length > 0;
    if (!quedan) this.terminar(true);
    else if (this.viaja && !this.figuras.some((f) => f.bando === 0 && f.vida > 0 && f.c.vel > 0 && !f.c.cura)) this.terminar(false);
    else if (this.t > (this.viaja ? 480 : 300)) this.terminar(false);
  }

  private terminar(gana: boolean): void {
    this.fin = { gana };
    this.sucesos.push({ q: 'fin', gana });
  }

  // ------------------------------------------------------------ resultado

  caidos(): Partial<Record<TropaId, number>> {
    const c: Partial<Record<TropaId, number>> = {};
    if (this.plano) {
      for (const f of this.figuras) if (f.clase === 'tropa' && f.vida <= 0) c[f.tipo as TropaId] = (c[f.tipo as TropaId] ?? 0) + 1;
      return c;
    }
    for (const t of Object.keys(this.inicial) as TropaId[]) {
      const quedan = this.figuras.filter((f) => f.clase === 'tropa' && f.tipo === t && f.vida > 0).length;
      const n = (this.inicial[t] ?? 0) - quedan;
      if (n > 0) c[t] = n;
    }
    return c;
  }

  /** En un asalto: media fortaleza, el corazón, y todo. */
  contarTomas(): number {
    const p = this.parteTomada();
    return (p >= 0.5 ? 1 : 0) + (this.nucleo.vida <= 0 ? 1 : 0) + (p >= 0.999 ? 1 : 0);
  }

  /** Una estrella por ganar, otra por cuidar a la gente y otra por ser veloz. */
  estrellas(): number {
    if (this.plano) return this.contarTomas();
    if (!this.fin?.gana) return 0;
    if (!this.mision) return 1;
    const perdidos = (Object.entries(this.caidos()) as [TropaId, number][]).reduce((s, [t, n]) => s + n * TROPAS[t].cupo, 0);
    return 1 + (perdidos <= this.cuposIniciales / 3 ? 1 : 0) + (this.t <= this.mision.marca ? 1 : 0);
  }

  resultado(): ResultadoBatalla {
    return {
      mision: this.id, gana: this.fin?.gana ?? false, estrellas: this.estrellas(), caidos: this.caidos(),
      dragones: this.dragones().map((f) => ({ id: f.dragon!, cae: f.vida <= 0 })),
      heroes: this.heroes().map((f) => ({ id: f.heroe!, cae: f.vida <= 0 })),
      toma: this.plano ? this.parteTomada() : undefined, botin: this.plano ? this.parteBotin() : undefined, hallado: this.hallado || undefined,
    };
  }
}
