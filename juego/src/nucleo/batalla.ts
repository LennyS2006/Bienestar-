import { CRECE, EDIFICIOS } from '../datos/edificios';
import { REGIONES, grietaHonda, misionPorId, oleadas, type Mision } from '../datos/misiones';
import { DRAGONES, RESECOS, TROPAS, type Combate, type DatosDragon } from '../datos/tropas';
import { fuerzaNivel, type Juego, type ResultadoBatalla } from './juego';
import { LADO, casilla } from './mundo';
import { Terreno } from './terreno';
import type { Dragon, Especie, ResecoId, TropaId } from './tipos';
import { azar, entre } from './util';

/** La batalla avanza a paso fijo: con la misma semilla y las mismas órdenes siempre termina igual. */
export const PASO = 0.05;
/** Tamaño del campo de una misión: de la aldea (x = 0) hacia los Resecos (x = LARGO). */
export const LARGO = 17;
export const ANCHO = 8;
/** El golpe cae en el cuarto cuadro de la animación (0,3 s) y todo el gesto dura 0,6 s. */
const GOLPE = 0.3;
const GESTO = 0.6;
export const HUMO_MAX = 10;
export const CUESTA = { soplo: 5, animo: 3, ollazo: 4 };
const VELOCIDAD = { flecha: 11, olla: 5.5, humo: 7, fuego: 8 };

export type Bando = 0 | 1;
export type Clase = 'tropa' | 'dragon' | 'reseco' | 'torre' | 'muralla' | 'centro';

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
  orden: { x: number; y: number; hasta: number } | null;
  escudo: number;
  hasta: { lento: number; hielo: number; ciego: number; animo: number; escudo: number };
  ruta: [number, number][];
  rutaEn: number;
  rutaA: [number, number];
  piensa: number;
  dragon?: number;
  invocado?: boolean;
  llama: number;
}

export interface Tiro {
  clase: 'flecha' | 'olla' | 'humo' | 'fuego';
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

export type Suceso =
  | { q: 'ataca'; f: Figura }
  | { q: 'tiro'; t: Tiro }
  | { q: 'dano'; f: Figura; n: number }
  | { q: 'cura'; f: Figura; n: number }
  | { q: 'cae'; f: Figura }
  | { q: 'llega'; f: Figura }
  | { q: 'estalla'; x: number; y: number; radio: number; clase: Tiro['clase'] | 'golpe' }
  | { q: 'soplo'; f: Figura; tipo: DatosDragon['soplo']['tipo']; x: number; y: number; radio: number }
  | { q: 'animo' }
  | { q: 'oleada'; n: number; de: number }
  | { q: 'fin'; gana: boolean };

export interface Estorbo { t: string; x: number; y: number; r: number }
export interface Ejercito { tropas: Partial<Record<TropaId, number>>; dragones: Dragon[]; niveles: Partial<Record<TropaId, number>> }

const fuerzaReseco = (nivel: number) => 1 + 0.2 * (nivel - 1);

export class Batalla {
  t = 0;
  humo = 4;
  readonly figuras: Figura[] = [];
  readonly tiros: Tiro[] = [];
  readonly estorbos: Estorbo[] = [];
  /** por dónde salen los Resecos en una defensa */
  readonly grietas: [number, number][] = [];
  terreno: Terreno;
  fin: { gana: boolean } | null = null;
  /** usa las habilidades por su cuenta */
  auto = false;
  foco: Figura | null = null;
  centro: Figura | null = null;
  readonly mision: Mision | null;
  readonly id: string;
  private sucesos: Suceso[] = [];
  private pendientes: { seg: number; tipo: ResecoId; n: number; nivel: number; oleada?: number }[] = [];
  private r: () => number;
  private siguiente = 1;
  private readonly inicial: Partial<Record<TropaId, number>>;
  private cuposIniciales = 0;
  private totalOleadas = 0;
  private poderOllazo = 110;

  constructor(id: string, readonly ejercito: Ejercito, semilla: number, juego?: Juego) {
    this.id = id;
    this.r = azar(semilla);
    this.inicial = { ...ejercito.tropas };
    this.mision = id === 'defensa' ? null : misionPorId(id) ?? grietaHonda(0);
    this.poderOllazo = 110 + 45 * ((juego?.tinaja ?? 1) - 1);
    if (this.mision) {
      this.terreno = new Terreno(LARGO * 2, ANCHO * 2, 0.5, 0, -ANCHO / 2);
      this.armarCampo(this.mision);
    } else {
      this.terreno = new Terreno(LADO, LADO);
      this.armarAldea(juego!);
    }
  }

  // ------------------------------------------------------------ preparación

  private nueva(bando: Bando, clase: Clase, tipo: string, c: Combate, x: number, y: number, fuerza: number): Figura {
    const vida = Math.round(c.vida * fuerza);
    const f: Figura = {
      id: this.siguiente++, bando, clase, tipo, c, x, y, ax: x, ay: y, vida, max: vida, dano: c.dano * fuerza, mx: bando ? -1 : 1, my: 0, estado: 'quieto',
      meta: null, gesto: -1, pego: false, espera: this.r() * 0.4, corrida: 0, orden: null, escudo: 0, hasta: { lento: 0, hielo: 0, ciego: 0, animo: 0, escudo: 0 },
      ruta: [], rutaEn: -9, rutaA: [0, 0], piensa: this.r() * 0.25, llama: c.llama ? c.llama.cada * 0.6 : 0,
    };
    this.figuras.push(f);
    return f;
  }

  private armarCampo(m: Mision): void {
    const r = this.r;
    const tipos = REGIONES[m.region].estorbos;
    const angosto = m.id === 'cumbre-2';
    for (let k = 0, i = 0; k < m.estorbos && i < 300; i++) {
      const x = angosto ? 7.6 + (k % 2) * 0.9 + r() * 0.3 : 5.6 + r() * 4.8;
      const lado = k % 2 ? 1 : -1;
      const y = angosto ? lado * (1.7 + Math.floor(k / 2) * 0.95 * 0.55 + r() * 0.2) : (r() - 0.5) * (ANCHO - 0.8);
      if (Math.abs(y) > ANCHO / 2 - 0.2 || this.estorbos.some((e) => Math.hypot(e.x - x, e.y - y) < (angosto ? 0.7 : 1.5))) continue;
      this.estorbos.push({ t: tipos[Math.floor(r() * tipos.length)], x, y, r: 0.42 });
      k++;
    }
    for (const e of this.estorbos) this.terreno.circulo(e.x, e.y, e.r + 0.12);

    this.formar(3.9, 0, -1);
    const puestos: [ResecoId, number][] = m.enemigos.flatMap(([t, n]) => Array.from({ length: n }, () => [t, 0] as [ResecoId, number]));
    puestos.sort((a, b) => this.fila(RESECOS[a[0]]) - this.fila(RESECOS[b[0]]));
    this.enFilas(puestos.map(([t]) => ({ t, radio: RESECOS[t].radio })), 11.6, 1, (t, x, y) => this.reseco(t, x, y, m.nivel));
    for (const [seg, tipo, n] of m.refuerzos ?? []) this.pendientes.push({ seg, tipo, n, nivel: m.nivel });
  }

  private reseco(tipo: ResecoId, x: number, y: number, nivel: number): Figura {
    return this.nueva(1, 'reseco', tipo, RESECOS[tipo], x, y, fuerzaReseco(nivel));
  }

  /** Adelante quienes pelean de cerca, atrás quienes tiran o curan. */
  private fila(c: Combate): number {
    return c.cura ? 3 : c.alcance > 5 ? 4 : c.alcance > 2 ? 2 : c.vida > 400 ? 0 : 1;
  }

  private enFilas<T>(lista: { t: T; radio: number }[], x0: number, sentido: number, poner: (t: T, x: number, y: number) => void): void {
    let x = x0;
    for (let i = 0; i < lista.length;) {
      const fila: typeof lista = [];
      let largo = 0;
      while (i < lista.length && largo + lista[i].radio * 2 + 0.25 <= ANCHO - 1 && fila.length < 7) { largo += lista[i].radio * 2 + 0.25; fila.push(lista[i++]); }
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

  private listaPropia(): { t: string; radio: number; c: Combate; clase: Clase; fuerza: number; dragon?: number }[] {
    const l: { t: string; radio: number; c: Combate; clase: Clase; fuerza: number; dragon?: number }[] = [];
    for (const [t, n] of Object.entries(this.ejercito.tropas) as [TropaId, number][]) {
      for (let i = 0; i < n; i++) l.push({ t, radio: TROPAS[t].radio, c: TROPAS[t], clase: 'tropa', fuerza: fuerzaNivel(this.ejercito.niveles[t] ?? 1) });
      this.cuposIniciales += n * TROPAS[t].cupo;
    }
    for (const d of this.ejercito.dragones) l.push({ t: `${d.especie}_adulto`, radio: 0.55, c: DRAGONES[d.especie], clase: 'dragon', fuerza: 1 + 0.25 * (d.nivel - 1), dragon: d.id });
    return l.sort((a, b) => this.fila(a.c) - this.fila(b.c));
  }

  private formar(x: number, y: number, sentido: number): void {
    this.enFilas(this.listaPropia().map((q) => ({ t: q, radio: q.radio })), x, sentido, (q, fx, fy) => {
      this.nueva(0, q.clase, q.t, q.c, Math.max(0.4, fx), y + fy, q.fuerza).dragon = q.dragon;
    });
  }

  private armarAldea(j: Juego): void {
    const g = j.ocupacion();
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
      const p = g[casilla(x, y)] ? j.pieza(g[casilla(x, y)]) : undefined;
      const llano = p && ['flores_a', 'flores_b'].includes(p.t);
      if (!j.abierta(x, y) || j.suelo(x, y).startsWith('agua') || (p && !llano)) this.terreno.celdas[casilla(x, y)] = p?.t === 'muralla' && !p.obra ? 2 : 1;
    }
    const nada: Combate = { nombre: '', vida: 1, dano: 0, alcance: 0, cadencia: 9, vel: 0, radio: 0.5 };
    for (const p of j.e.piezas) {
      if (p.obra === 'nueva') continue;
      const ed = EDIFICIOS[p.t];
      if (!ed) continue;
      const [w, h] = ed.casillas;
      const x = p.x + w / 2, y = p.y + h / 2, vida = ed.vida * CRECE.vida[p.n - 1];
      if (p.t === 'centro') this.centro = this.nueva(0, 'centro', p.t, { ...nada, nombre: ed.nombre, vida, radio: 2 }, x, y, 1);
      else if (p.t === 'muralla') this.nueva(0, 'muralla', p.t, { ...nada, nombre: ed.nombre, vida }, x, y, 1);
      else if (ed.ataque) {
        const a = ed.ataque;
        this.nueva(0, 'torre', p.t, { ...nada, nombre: ed.nombre, vida, dano: a.dano * CRECE.dano[p.n - 1], alcance: a.alcance, cadencia: a.cadencia, proyectil: a.proyectil, area: a.radio, radio: w / 2 }, x, y, 1);
      }
    }
    // la gente espera en la plaza, delante de la Gran Tinaja
    const c = this.centro!;
    const lugares: [number, number][] = [];
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (!this.terreno.celdas[casilla(x, y)]) lugares.push([x + 0.5, y + 0.5]);
    lugares.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.y) - Math.hypot(b[0] - c.x, b[1] - c.y));
    this.listaPropia().forEach((q, i) => {
      const [x, y] = lugares[Math.floor(i / 2) % Math.max(1, lugares.length)] ?? [c.x, c.y + 3];
      this.nueva(0, q.clase, q.t, q.c, x + (i % 2 ? 0.22 : -0.22), y + (i % 2 ? -0.2 : 0.2), q.fuerza).dragon = q.dragon;
    });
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
    for (const q of [...t]) if (q in RESECOS && RESECOS[q as ResecoId].llama) t.add(RESECOS[q as ResecoId].llama!.tipo);
    return [...t];
  }

  /** Resecos que faltan vencer, contando los que todavía no llegan. */
  faltan(): number {
    return this.figuras.filter((f) => f.bando === 1 && f.vida > 0).length + this.pendientes.reduce((s, p) => s + p.n, 0);
  }

  // ------------------------------------------------------------ órdenes

  /** Toda la gente va a un punto y, al llegar, vuelve a pelear por su cuenta. */
  mover(x: number, y: number): void {
    this.foco = null;
    const gente = this.figuras.filter((f) => f.bando === 0 && f.vida > 0 && f.c.vel > 0);
    if (!gente.length) return;
    const cx = gente.reduce((s, f) => s + f.x, 0) / gente.length, cy = gente.reduce((s, f) => s + f.y, 0) / gente.length;
    for (const f of gente) {
      const dx = entre(f.x - cx, -1.6, 1.6), dy = entre(f.y - cy, -1.6, 1.6);
      f.orden = { x: x + dx * 0.8, y: y + dy * 0.8, hasta: this.t + 9 };
      f.meta = null;
    }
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
    const aliado = s.tipo === 'cura' || s.tipo === 'corteza';
    const lista = this.figuras.filter((g) => g.vida > 0 && g.c.vel > 0 && g.bando === (aliado ? 0 : 1));
    let mejor: Figura | null = null, valor = 0;
    for (const g of lista) {
      if (Math.hypot(g.x - f.x, g.y - f.y) > 6) continue;
      let v = 0;
      for (const o of lista) {
        if (Math.hypot(o.x - g.x, o.y - g.y) > s.radio) continue;
        v += s.tipo === 'cura' ? Math.min(s.fuerza, o.max - o.vida) / 100 + 0.01 : 1 + Math.min(2, o.vida / 300);
      }
      if (v > valor) { valor = v; mejor = g; }
    }
    return mejor;
  }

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
      if (g.vida <= 0 || g.c.vel <= 0 || Math.hypot(g.x - p.x, g.y - p.y) > s.radio + g.c.radio) continue;
      if (s.tipo === 'cura' && g.bando === 0) this.curar(g, fuerza);
      else if (s.tipo === 'corteza' && g.bando === 0) { g.escudo = Math.max(g.escudo, fuerza); g.hasta.escudo = this.t + s.dura!; }
      else if (g.bando === 1) {
        const jefe = g.tipo === 'rey_reseco' ? 0.4 : 1;
        if (s.tipo === 'hielo') g.hasta.hielo = this.t + s.dura! * jefe;
        if (s.tipo === 'destello') g.hasta.ciego = this.t + s.dura! * jefe;
        if (s.tipo === 'viento') {
          const d = Math.hypot(g.x - f.x, g.y - f.y) || 1;
          this.empujar(g, ((g.x - f.x) / d) * 2.4 * jefe, ((g.y - f.y) / d) * 2.4 * jefe);
          g.hasta.ciego = this.t + s.dura! * jefe;
        }
        if (s.tipo === 'fuego' || s.tipo === 'hielo' || s.tipo === 'destello' || s.tipo === 'viento') this.herir(g, fuerza, f);
      }
    }
    return true;
  }

  animar(): boolean {
    if (this.fin || this.humo < CUESTA.animo) return false;
    this.humo -= CUESTA.animo;
    for (const f of this.figuras) if (f.bando === 0 && f.vida > 0) f.hasta.animo = this.t + 6;
    this.sucesos.push({ q: 'animo' });
    return true;
  }

  ollazo(x: number, y: number): boolean {
    if (this.fin || this.humo < CUESTA.ollazo) return false;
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
    this.sucesos = [];
    if (this.fin) return this.sucesos;
    this.t += PASO;
    this.humo = Math.min(HUMO_MAX, this.humo + PASO / 5);
    this.llegadas();
    if (this.auto) this.decidirSolo();
    for (const f of this.figuras) { f.ax = f.x; f.ay = f.y; }
    for (const f of [...this.figuras]) if (f.vida > 0) this.actuar(f);
    this.separar();
    this.volar();
    this.revisarFin();
    return this.sucesos;
  }

  private llegadas(): void {
    for (const p of this.pendientes.filter((q) => q.seg <= this.t)) {
      this.pendientes.splice(this.pendientes.indexOf(p), 1);
      if (p.oleada) this.sucesos.push({ q: 'oleada', n: p.oleada, de: this.totalOleadas });
      for (let i = 0; i < p.n; i++) {
        const [gx, gy] = this.grietas.length ? this.grietas[(i + (p.oleada ?? 0)) % this.grietas.length] : [LARGO - 0.6, 0];
        const f = this.grietas.length
          ? this.reseco(p.tipo, gx + (this.r() - 0.5) * 0.8, gy + (this.r() - 0.5) * 0.8, p.nivel)
          : this.reseco(p.tipo, gx - this.r() * 0.8, (this.r() - 0.5) * (ANCHO - 2), p.nivel);
        this.sucesos.push({ q: 'llega', f });
      }
    }
  }

  private decidirSolo(): void {
    if (Math.round(this.t / PASO) % 10) return;
    for (const d of this.dragones()) {
      const p = d.vida > 0 && this.humo >= CUESTA.soplo ? this.puntoSoplo(d) : null;
      if (!p) continue;
      const s = DRAGONES[d.tipo.replace('_adulto', '') as Especie].soplo;
      const cerca = this.figuras.filter((g) => g.vida > 0 && g.c.vel > 0 && g.bando === p.bando && Math.hypot(g.x - p.x, g.y - p.y) <= s.radio);
      if (s.tipo === 'cura' ? cerca.some((g) => g.vida < g.max * 0.6) : cerca.length > 1 || p.vida > 300) { this.soplar(d); return; }
    }
    if (!this.dragones().some((d) => d.vida > 0) && this.humo >= CUESTA.ollazo) {
      const e = this.figuras.filter((g) => g.bando === 1 && g.vida > 0);
      const b = e.map((g) => ({ g, n: e.filter((o) => Math.hypot(o.x - g.x, o.y - g.y) < 1.5).length })).sort((a, c) => c.n - a.n)[0];
      if (b && (b.n > 1 || b.g.vida > 200)) this.ollazo(b.g.x, b.g.y);
    }
  }

  private mirar(f: Figura, x: number, y: number): void {
    const d = Math.hypot(x - f.x, y - f.y);
    if (d > 0.01) { f.mx = (x - f.x) / d; f.my = (y - f.y) / d; }
  }

  private distancia(a: Figura, b: Figura): number {
    return Math.max(0, Math.hypot(a.x - b.x, a.y - b.y) - a.c.radio - b.c.radio);
  }

  private actuar(f: Figura): void {
    const h = f.hasta;
    if (h.escudo <= this.t) f.escudo = 0;
    if (h.hielo > this.t) { f.estado = 'quieto'; f.gesto = -1; return; }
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
      if (Math.hypot(o.x - f.x, o.y - f.y) < 0.45 || o.hasta < this.t) f.orden = null;
      else { this.avanzar(f, o.x, o.y, ritmo * lento); return; }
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

  private elegir(f: Figura): Figura | null {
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
    if (this.centro && f.bando === 1) {
      // en la aldea: primero quien moleste, después las torres cercanas, y si no, la Gran Tinaja
      const cerca = enemigos.filter((g) => (g.c.vel > 0 && this.distancia(f, g) < 3) || (g.clase === 'torre' && this.distancia(f, g) < 2.2));
      if (cerca.length) return this.masConveniente(f, cerca);
      if (f.meta?.clase === 'muralla' && f.meta.vida > 0 && this.distancia(f, f.meta) < 1) return f.meta;
      return this.centro;
    }
    const alcanzables = f.c.vel > 0 ? (this.centro ? enemigos.filter((g) => Math.hypot(g.x - this.centro!.x, g.y - this.centro!.y) < 9 || this.distancia(f, g) < 4) : enemigos) : enemigos.filter((g) => this.distancia(f, g) <= f.c.alcance);
    return this.masConveniente(f, alcanzables);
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
  private avanzar(f: Figura, x: number, y: number, ritmo: number): void {
    const vuela = f.c.vuela ?? false;
    let dx = x, dy = y;
    if (!vuela && !this.terreno.recto(f.x, f.y, x, y, f.bando ? 1 : 1)) {
      const viejo = this.t - f.rutaEn > 0.9 || Math.hypot(f.rutaA[0] - x, f.rutaA[1] - y) > 1;
      if (viejo) {
        f.ruta = this.terreno.ruta(f.x, f.y, x, y, f.bando ? 5 : 0);
        f.rutaEn = this.t + this.r() * 0.2;
        f.rutaA = [x, y];
      }
      while (f.ruta.length > 1 && this.terreno.recto(f.x, f.y, f.ruta[1][0], f.ruta[1][1], 1)) f.ruta.shift();
      if (f.ruta.length && Math.hypot(f.ruta[0][0] - f.x, f.ruta[0][1] - f.y) < 0.2) f.ruta.shift();
      if (f.ruta.length) [dx, dy] = f.ruta[0];
    }
    const d = Math.hypot(dx - f.x, dy - f.y);
    if (d < 0.02) { f.estado = 'quieto'; return; }
    const v = Math.min(d, f.c.vel * ritmo * PASO);
    f.mx = (dx - f.x) / d;
    f.my = (dy - f.y) / d;
    f.estado = 'anda';
    f.corrida += v;
    const nx = f.x + f.mx * v, ny = f.y + f.my * v;
    if (vuela) { f.x = nx; f.y = ny; }
    else {
      const muro = f.bando === 1 && this.centro && this.terreno.valor(nx + f.mx * 0.3, ny + f.my * 0.3) === 2;
      if (muro) {
        const m = this.figuras.find((g) => g.clase === 'muralla' && g.vida > 0 && Math.abs(g.x - (nx + f.mx * 0.3)) <= 0.51 && Math.abs(g.y - (ny + f.my * 0.3)) <= 0.51);
        if (m) { f.meta = m; f.piensa = 0.6; return; }
      }
      const limite = 1;
      const choca = (a: number, b: number) => { const q = this.terreno.valor(a, b); return q === limite && this.terreno.valor(f.x, f.y) !== 1; };
      if (!choca(nx, ny)) { f.x = nx; f.y = ny; }
      else if (!choca(nx, f.y)) f.x = nx;
      else if (!choca(f.x, ny)) f.y = ny;
    }
    this.dentro(f);
  }

  private dentro(f: Figura): void {
    if (this.centro) { f.x = entre(f.x, 0.3, LADO - 0.3); f.y = entre(f.y, 0.3, LADO - 0.3); }
    else { f.x = entre(f.x, 0.3, LARGO - 0.3); f.y = entre(f.y, -ANCHO / 2 + 0.3, ANCHO / 2 - 0.3); }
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
    let n = f.dano;
    if (f.c.embiste && f.corrida > 2) {
      n *= f.c.embiste;
      if (m.c.vel > 0 && m.c.radio < 0.45) this.empujar(m, f.mx * 0.5, f.my * 0.5);
      this.sucesos.push({ q: 'estalla', x: m.x, y: m.y, radio: 0.7, clase: 'golpe' });
    }
    f.corrida = 0;
    if (f.c.proyectil) {
      const d = Math.hypot(m.x - f.x, m.y - f.y);
      const t: Tiro = { clase: f.c.proyectil, x0: f.x, y0: f.y, x: m.x, y: m.y, t: 0, dura: Math.max(0.12, d / VELOCIDAD[f.c.proyectil]), blanco: m, bando: f.bando, dano: n, area: f.c.area ?? 0, frena: f.c.frena ?? 0, de: f };
      this.tiros.push(t);
      this.sucesos.push({ q: 'tiro', t });
      return;
    }
    if (this.distancia(f, m) > f.c.alcance + 0.8) return; // se le escapó
    this.herir(m, n, f, true);
    if (f.c.area) for (const g of [...this.figuras]) if (g !== m && g.bando === m.bando && g.vida > 0 && g.c.vel > 0 && Math.hypot(g.x - m.x, g.y - m.y) < f.c.area + g.c.radio) this.herir(g, n * 0.6, f, true);
  }

  private volar(): void {
    for (const t of [...this.tiros]) {
      t.t += PASO;
      if (t.blanco && t.blanco.vida > 0 && t.clase !== 'olla') { t.x = t.blanco.x; t.y = t.blanco.y; }
      if (t.t < t.dura) continue;
      this.tiros.splice(this.tiros.indexOf(t), 1);
      if (!t.area) { if (t.blanco && t.blanco.vida > 0) this.herir(t.blanco, t.dano, t.de); continue; }
      this.sucesos.push({ q: 'estalla', x: t.x, y: t.y, radio: t.area, clase: t.clase });
      for (const g of [...this.figuras]) {
        if (g.bando === t.bando || g.vida <= 0) continue;
        const d = Math.hypot(g.x - t.x, g.y - t.y) - g.c.radio;
        if (d > t.area || (g.c.vel <= 0 && g !== t.blanco)) continue;
        this.herir(g, t.dano * (g === t.blanco || d < t.area * 0.4 ? 1 : 0.65), t.de);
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
    if (f.c.coraza) n = Math.max(n * 0.3, n - f.c.coraza);
    if (f.hasta.ciego > this.t) n *= 1.4;
    if (cuerpo && f.c.espinas && de && de.vida > 0) this.herir(de, n * f.c.espinas, null);
    if (f.escudo > 0) { const s = Math.min(f.escudo, n); f.escudo -= s; n -= s; }
    f.vida -= n;
    if (n >= 1) this.sucesos.push({ q: 'dano', f, n: Math.round(n) });
    // si alguien quieto recibe un golpe, responde
    if (f.vida > 0 && de && de.vida > 0 && f.c.vel > 0 && !f.meta && !f.orden) f.meta = de;
    if (f.vida > 0) return;
    f.vida = 0;
    f.estado = 'cae';
    f.gesto = -1;
    if (this.foco === f) this.foco = null;
    if (f.clase === 'muralla') this.terreno.pon(f.x, f.y, 0);
    if (f.bando === 1 && !f.invocado) this.humo = Math.min(HUMO_MAX, this.humo + 0.5);
    this.sucesos.push({ q: 'cae', f });
  }

  private revisarFin(): void {
    if (this.centro && this.centro.vida <= 0) { this.terminar(false); return; }
    const quedan = this.figuras.some((f) => f.bando === 1 && f.vida > 0) || this.pendientes.length > 0;
    if (!quedan) this.terminar(true);
    else if (!this.centro && !this.figuras.some((f) => f.bando === 0 && f.vida > 0 && f.c.vel > 0 && !f.c.cura)) this.terminar(false);
    else if (this.t > 300) this.terminar(false);
  }

  private terminar(gana: boolean): void {
    this.fin = { gana };
    this.sucesos.push({ q: 'fin', gana });
  }

  // ------------------------------------------------------------ resultado

  caidos(): Partial<Record<TropaId, number>> {
    const c: Partial<Record<TropaId, number>> = {};
    for (const t of Object.keys(this.inicial) as TropaId[]) {
      const quedan = this.figuras.filter((f) => f.clase === 'tropa' && f.tipo === t && f.vida > 0).length;
      const n = (this.inicial[t] ?? 0) - quedan;
      if (n > 0) c[t] = n;
    }
    return c;
  }

  /** Una estrella por ganar, otra por cuidar a la gente y otra por ser veloz. */
  estrellas(): number {
    if (!this.fin?.gana) return 0;
    if (!this.mision) return 1;
    const perdidos = (Object.entries(this.caidos()) as [TropaId, number][]).reduce((s, [t, n]) => s + n * TROPAS[t].cupo, 0);
    return 1 + (perdidos <= this.cuposIniciales / 3 ? 1 : 0) + (this.t <= this.mision.marca ? 1 : 0);
  }

  resultado(): ResultadoBatalla {
    return {
      mision: this.id, gana: this.fin?.gana ?? false, estrellas: this.estrellas(), caidos: this.caidos(),
      dragones: this.dragones().map((f) => ({ id: f.dragon!, cae: f.vida <= 0 })),
    };
  }
}
