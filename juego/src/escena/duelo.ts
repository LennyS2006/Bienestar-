import Phaser from 'phaser';
import { vibra } from '../android';
import { app, suena } from '../app';
import { EDIFICIOS_D, NODOS, TECNICAS, UNIDADES, esTropa, type EdificioId, type RecursoD, type UnidadId } from '../datos/duelo';
import { PASO_D, type Bando, type Edificio, type Nodo, type SucesoD, type TiroD, type Unidad } from '../nucleo/duelo';
import { CENTROS_D, LADO_D } from '../nucleo/duelo_mapa';
import type { Conductor } from '../nucleo/duelo_partida';
import { A_LA_VISTA, SIN_VER } from '../nucleo/duelo_vista';
import { azar, entre } from '../nucleo/util';
import { juntaDe, ponSombra, sombrasDeMuro, tramoDe } from './cerco';
import { Cielo, type Fuente } from './cielo';
import { fuenteCifras } from './fabricar';
import { Gestos } from './gestos';
import { DIBUJOS, clave, ponCuadro, ponPieza, type Accion } from './hojas';
import { MEDIO_ALTO, MEDIO_ANCHO, NE, SO, aCasillaX, aCasillaY, enPantalla, rumbo } from './iso';
import { Niebla } from './niebla';
import { paisajeDe, sueloDe, type Paisaje } from './paisaje';
import { Piso } from './piso';
import { COLOR, del, tallaDe, vestirDragon } from './tinte';
import { Vivo } from './vivo';

interface Cuerpo { u: Unidad; dib: string; s: Phaser.GameObjects.Image; aro: Phaser.GameObjects.Image; bulto: Phaser.GameObjects.Image | null; fila: number; t: number; destello: number; cae: number; alto: number; talla: number;
  /** de 0 a 1: cuánto se deja ver. Lo propio, siempre 1 */
  ve: number;
  /** para la estela de los barcos */
  estela: number }
interface Obra {
  e: Edificio; dib: string; img: Phaser.GameObjects.Image; andamio: Phaser.GameObjects.Image | null; vivo: Vivo | null; golpe: number; humo: number; x: number; alto: number;
  /** ¿se sabe que está?, ¿se está viendo?, y cómo estaba la última vez que se vio */
  sabe: boolean; ve: boolean; vida: number; avance: number;
  /** ya se dibuja entero */
  entera: boolean;
  /** de los muros: la sombra en el piso, con quién se junta y, si es una puerta, si está abierta */
  sombra: Phaser.GameObjects.Image | null; junta: number; abierta: boolean;
}
/** Lo que no se mueve de su lugar: árboles, minas, peces y adornos. */
interface Fijo { c: number; img: Phaser.GameObjects.Image; vivo: Vivo | null; sabe: boolean }
interface Vuelo { t: TiroD; s: Phaser.GameObjects.Image; desde: number }
type Chorro = Phaser.GameObjects.Particles.ParticleEmitter;
export type Tocado = { que: 'unidad'; u: Unidad } | { que: 'edificio'; e: Edificio } | { que: 'nodo'; n: Nodo } | { que: 'suelo'; x: number; y: number };
export type ModoD = { que: 'poner'; t: EdificioId; x: number; y: number; no: string | null } | { que: 'punto'; e: number }
  /** trazar un muro: de dónde a dónde va, cuántos tramos son y para cuántos alcanza. `hay` es falso mientras no se marcó nada */
  | { que: 'muro'; t: EdificioId; hay: boolean; x: number; y: number; a: number; b: number; n: number; alcanza: number };

const ICONO_D: Record<RecursoD, string> = { comida: 'i_comida', madera: 'i_madera', piedra: 'i_piedra', oro: 'i_moneda' };
const TINTA_D: Record<RecursoD, number> = { comida: 0xffb25a, madera: 0xe6b27a, piedra: 0xdfe6ee, oro: 0xffd84a };
const BLANCO = 0xffffff, FIESTA = [0xe0412f, 0xe8a82e, 0x1f8a83, 0xfbf1de, 0x7fc8ff];
/** lo que mide una casilla en la pantalla, a lo ancho */
const RADIO = 128 * Math.SQRT1_2;
/** el dibujo de cada unidad, sin el bando */
const figuraDe = (u: Unidad) => (u.t === 'aldeano' ? (u.id % 2 ? 'aldeano' : 'aldeana') : u.t);

/** El lugar de un duelo: dibuja lo que pasa y convierte los toques en órdenes. Las reglas están en otro lado. */
export class EscenaDuelo extends Phaser.Scene {
  c!: Conductor;
  gestos!: Gestos;
  margen = { arriba: 0, abajo: 0 };
  /** gente elegida */
  readonly elegidos = new Set<number>();
  /** edificio propio elegido, o 0 */
  elegido = 0;
  modo: ModoD | null = null;
  alElegir: (() => void) | null = null;
  alSuceso: ((s: SucesoD) => void) | null = null;
  alAvisar: ((texto: string) => void) | null = null;
  alTerminar: (() => void) | null = null;
  /** para la guía de la primera partida */
  marca: (() => { x: number; y: number } | null) | null = null;

  private piso!: Piso;
  private cielo!: Cielo;
  private niebla!: Niebla;
  paisaje!: Paisaje;
  private cuerpos = new Map<number, Cuerpo>();
  private obras = new Map<number, Obra>();
  private nodos = new Map<number, Fijo>();
  private fijos: Fijo[] = [];
  private vuelos: Vuelo[] = [];
  private cifras: { t: Phaser.GameObjects.BitmapText; v: number }[] = [];
  private barras!: Phaser.GameObjects.Graphics;
  private suelo!: Phaser.GameObjects.Graphics;
  private encima!: Phaser.GameObjects.Graphics;
  private fantasma: Phaser.GameObjects.Image | null = null;
  private bandera: Phaser.GameObjects.Image | null = null;
  private guia!: Phaser.GameObjects.Image;
  /** los tramos del muro que se está trazando */
  private trazos: Phaser.GameObjects.Image[] = [];
  private trazando = false;
  /** cambió algún muro: hay que volver a ver cómo se juntan */
  private cerco = false;
  private relojPuertas = 0;
  private polvo!: Chorro;
  private tiestos!: Chorro;
  private nube!: Chorro;
  private fuego!: Chorro;
  private brillo!: Chorro;
  private papel!: Chorro;
  private espuma!: Chorro;
  private caja: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private lastTap = { t: 0, id: 0 };
  private final = -1;
  /** ya se mostró que terminó */
  private acabo = false;
  private roto = false;
  /** terminó: ya no hay nada que esconder */
  private abierto = false;
  private mirada = -1;
  private agarre: [number, number] | null = null;

  constructor() { super('Duelo'); }

  init(d: { c: Conductor }) {
    this.c = d.c;
    this.elegidos.clear();
    this.elegido = 0;
    this.modo = null;
    this.cuerpos = new Map();
    this.obras = new Map();
    this.nodos = new Map();
    this.fijos = [];
    this.vuelos = [];
    this.cifras = [];
    this.fantasma = this.bandera = null;
    this.trazos = [];
    this.trazando = false;
    this.cerco = true;
    this.relojPuertas = 0;
    this.caja = this.agarre = null;
    this.final = -1;
    this.acabo = this.roto = this.abierto = false;
    this.mirada = -1;
    this.alElegir = this.alSuceso = this.alAvisar = this.alTerminar = this.marca = null;
  }

  private get d() { return this.c.d; }
  private get yo(): Bando { return this.c.yo; }
  private lado(j: Bando): number { return j === this.yo ? 0 : 1; }

  create() {
    fuenteCifras(this);
    app.avisos.emitir('ambiente', {});
    const { mapa, semilla } = this.d, L = LADO_D, { liviano } = app.ajustes;
    this.cameras.main.setBackgroundColor(0x120f16);
    this.paisaje = paisajeDe(mapa.id, semilla);
    this.piso = new Piso(this, { x0: 0, y0: 0, w: L, h: L, mar: mapa.id === 'isla' || mapa.id === 'islas', tipo: sueloDe(mapa, this.paisaje, semilla), niebla: () => 0 }, { liviano, hierba: this.paisaje.hierba });
    this.niebla = new Niebla(this, this.d.vista, this.yo, 610);
    this.suelo = this.add.graphics().setDepth(-856);
    this.barras = this.add.graphics().setDepth(700);
    this.encima = this.add.graphics().setDepth(760);
    this.guia = this.add.image(0, 0, 'flecha_guia').setOrigin(0.5, 1).setDepth(780).setVisible(false);
    const base = { emitting: false, lifespan: { min: 280, max: 640 }, scale: { start: 0.6, end: 0 } };
    this.polvo = this.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 110 }, angle: { min: 180, max: 360 }, alpha: { start: 0.6, end: 0 }, tint: 0xd8b48a, gravityY: 40 }).setDepth(650);
    this.tiestos = this.add.particles(0, 0, 'tiesto', { ...base, lifespan: { min: 380, max: 760 }, speed: { min: 80, max: 230 }, angle: { min: 200, max: 340 }, rotate: { min: 0, max: 360 }, scale: { start: 0.62, end: 0.2 }, gravityY: 700 }).setDepth(715);
    this.nube = this.add.particles(0, 0, 'bocanada', { emitting: false, lifespan: { min: 700, max: 1600 }, speed: { min: 16, max: 90 }, angle: { min: 190, max: 350 }, scale: { start: 0.35, end: 1.35 }, alpha: { start: 0.75, end: 0 }, rotate: { min: -40, max: 40 }, tint: 0xe6cfb0, gravityY: -14 }).setDepth(640);
    this.fuego = this.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 90 }, angle: { min: 230, max: 310 }, scale: { start: 0.7, end: 0 }, tint: [0xffd060, 0xff8a2a, 0xe0401c], blendMode: 'ADD', gravityY: -70 }).setDepth(720);
    this.brillo = this.add.particles(0, 0, 'punto', { ...base, speed: { min: 20, max: 150 }, lifespan: { min: 400, max: 900 }, scale: { start: 0.36, end: 0 }, blendMode: 'ADD', gravityY: -40 }).setDepth(730);
    this.papel = this.add.particles(0, 0, 'tiesto', { emitting: false, lifespan: { min: 1100, max: 2000 }, speed: { min: 160, max: 420 }, angle: { min: 235, max: 305 }, rotate: { start: 0, end: 720 }, scale: { start: 0.6, end: 0.4 }, alpha: { start: 1, end: 0, ease: 'Quint.easeIn' }, tint: FIESTA, gravityY: 420 }).setDepth(735);
    this.espuma = this.add.particles(0, 0, 'bocanada', { emitting: false, lifespan: { min: 700, max: 1300 }, speed: { min: 2, max: 14 }, scale: { start: 0.14, end: 0.5 }, alpha: { start: 0.55, end: 0 }, rotate: { min: -40, max: 40 }, tint: 0xf4fdff }).setDepth(-852);
    this.cielo = new Cielo(this, { cielo: false, clima: false, liviano, hora: 0.3 });
    sombrasDeMuro(this);
    this.sembrar();
    for (const q of this.d.nodos) this.brota(q);
    for (const e of this.d.edificios) this.levanta(e);
    for (const u of this.d.unidades) this.alta(u);

    this.gestos = new Gestos(this, { x0: L * 5, x1: L * (MEDIO_ANCHO * 2 - 5), y0: -L * MEDIO_ALTO * 0.92, y1: L * MEDIO_ALTO * 0.92 });
    this.gestos.margen = this.margen;
    this.gestos.espera = 330;
    this.gestos.alTocar = (x, y) => this.toca(x, y);
    this.gestos.alMantener = (x, y) => { if (this.modo || this.final >= 0) return false; this.caja = { x0: x, y0: y, x1: x, y1: y }; if (app.ajustes.vibrar) vibra(); return 'arrastra'; };
    this.gestos.alArrastrar = (fase, x, y) => this.arrastra(fase, x, y);
    this.medir();
    const c = this.d.centro(this.yo)!, p = enPantalla(c.x, c.y);
    this.gestos.irA(p.sx, p.sy, this.gestos.zoomMin, 0);
    this.gestos.irA(p.sx, p.sy, this.cerca, 1100);
    this.scale.on('resize', this.medir, this);
    this.events.once('shutdown', () => {
      this.roto = true;
      this.scale.off('resize', this.medir, this);
      for (const o of this.obras.values()) o.vivo?.destruir();
      for (const f of this.fijos) f.vivo?.destruir();
      this.cielo.destruir();
      this.piso.destruir();
      this.niebla.destruir();
    });
    this.dibujar(0);
  }

  private get alto(): number { const m = this.margen; return Math.max(100, this.scale.height - m.arriba - m.abajo); }
  /** Acercamiento de siempre: entra una buena parte de la aldea. */
  get cerca(): number { return Math.min(this.alto / 520, this.scale.width / 900); }

  private medir() {
    const g = this.gestos, antes = g.zoom;
    g.zoomMin = Math.min(this.alto / (LADO_D * MEDIO_ALTO * 1.15), this.cerca * 0.6);
    g.zoomMax = this.cerca * 1.9;
    if (antes < g.zoomMin || antes > g.zoomMax) g.zoom = entre(antes, g.zoomMin, g.zoomMax);
  }

  // ------------------------------------------------------------ el lugar

  /** Flores, piedritas y matas, donde no molestan. Son solo adorno. */
  private sembrar() {
    const { d } = this, r = azar(d.semilla + 5), L = LADO_D;
    for (let i = 0; i < (app.ajustes.liviano ? 70 : 170); i++) {
      const x = 1.5 + r() * (L - 3), y = 1.5 + r() * (L - 3), c = d.mapa.costa(x, y), v = r(), q = Math.floor(y) * L + Math.floor(x), [a, b, e, f] = this.paisaje.matas;
      if (c < 0.7 || d.mapa.aSenda(x, y) < 1.05 || d.dueno[q]) continue;
      const t = c < 1.5 ? (v < 0.5 ? 'juncos' : 'roca_a') : v < 0.36 ? a : v < 0.7 ? b : v < 0.86 ? e : f, p = enPantalla(x, y);
      const img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(p.prof - 0.4).setVisible(false);
      ponPieza(img, t);
      img.setScale(0.36 + r() * 0.26).setFlipX(r() < 0.5);
      this.fijos.push({ c: q, img, vivo: null, sabe: false });
    }
  }

  private brota(n: Nodo) {
    const p = enPantalla(n.x, n.y), { arboles } = this.paisaje, peces = n.t === 'cardumen', img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(peces ? -852 : p.prof).setVisible(false);
    let t = 'roca_b', k = 0.92, tinte = BLANCO;
    if (n.t === 'arbol') [t, k, tinte] = arboles[n.dib % arboles.length];
    else if (n.t === 'frutal') [t, k] = n.dib % 3 ? ['bayas', 1.12] : ['naranjo', 0.68];
    else if (n.t === 'oro') [t, k] = ['veta_oro', 1.02];
    else if (peces) [t, k] = ['cardumen', 1.25];
    ponPieza(img, t);
    k *= 0.93 + ((n.dib * 7) % 13) / 90;
    img.setScale(k).setTint(tinte).setFlipX((n.t === 'frutal' || n.t === 'piedra') && n.dib % 2 === 0);
    const f: Fijo = { c: n.c, img, vivo: Vivo.de(this, img, t), sabe: false };
    this.nodos.set(n.id, f);
    this.fijos.push(f);
  }

  private dibujoDe(e: Edificio, junta = 0, abierta = false): string {
    if (e.d.muro) return del(tramoDe(e.t, e.x0, e.y0, junta, abierta), this.lado(e.j));
    return del(e.t === 'centro' && this.d.aldeas[e.j].mejora ? 'centro_3' : e.d.dibujo, this.lado(e.j));
  }

  private levanta(e: Edificio) {
    const p = enPantalla(e.x, e.y), dib = this.dibujoDe(e), prof = e.t === 'huerta' ? p.prof - 2.6 : p.prof, img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(prof);
    ponPieza(img, dib);
    const sabe = this.abierto || e.j === this.yo || e.visto, o: Obra = { e, dib, img, andamio: null, vivo: null, golpe: 0, humo: Math.random(), x: p.sx, alto: DIBUJOS[dib].ancla[1], sabe, ve: sabe, vida: e.vida, avance: e.avance, entera: e.avance >= 1, sombra: null, junta: 0, abierta: false };
    img.setVisible(sabe);
    if (e.d.muro) {
      this.cerco = true;
      o.sombra = this.add.image(p.sx, p.sy, 'sombra_muro', '0').setDepth(-859).setTint(0x14200c).setAlpha(0.32).setVisible(sabe);
      ponSombra(o.sombra, 0);
    } else if (e.avance < 1) {
      o.andamio = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(prof - 0.1);
      ponPieza(o.andamio, del('obra', this.lado(e.j)));
      o.andamio.setScale(e.d.lado / 2).setVisible(sabe && !e.d.agua);
    } else o.vivo = Vivo.de(this, img, dib);
    this.obras.set(e.id, o);
  }

  /** ¿Hay un muro de esa aldea en esa casilla, que ya se conozca? */
  private hayMuro(j: Bando, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= LADO_D || y >= LADO_D) return false;
    const e = this.d.edificio(this.d.dueno[y * LADO_D + x]);
    return e?.j === j && Boolean(e.d.muro) && (this.obras.get(e.id)?.sabe ?? false);
  }

  /** Pone el dibujo de cada tramo según con quién quedó pegado. */
  private cercar(): void {
    this.cerco = false;
    for (const o of this.obras.values()) {
      const { e } = o;
      if (!e.d.muro) continue;
      o.junta = juntaDe(e.x0, e.y0, (x, y) => this.hayMuro(e.j, x, y));
      this.vestirTramo(o);
      ponSombra(o.sombra!, e.d.paso ? (tramoDe(e.t, 0, 0, o.junta).endsWith('y') ? 10 : 5) : o.junta);
    }
  }
  private vestirTramo(o: Obra): void {
    const dib = this.dibujoDe(o.e, o.junta, o.abierta);
    if (dib === o.dib) return;
    o.dib = dib;
    ponPieza(o.img, dib);
    o.alto = DIBUJOS[dib].ancla[1];
  }

  /** Las puertas se abren cuando se acerca alguien de su aldea. */
  private abrirPuertas(): void {
    for (const o of this.obras.values()) {
      const { e } = o;
      if (!e.d.paso || !o.ve || o.avance < 1) continue;
      const abre = this.d.unidades.some((u) => u.j === e.j && !u.d.mar && !u.d.vuela && Math.abs(u.x - e.x) < 1.25 && Math.abs(u.y - e.y) < 1.25);
      if (abre === o.abierta) continue;
      o.abierta = abre;
      this.vestirTramo(o);
      if (e.j === this.yo && this.seVe(o.x, o.img.y)) suena('paso');
    }
  }

  /** Trae los dibujos de los dragones apenas alguien empieza a entrenar uno. */
  private dragones(): void {
    const van = new Set<string>();
    for (const e of this.d.edificios) if (e.t === 'horno') for (const q of e.cola) if (q.t !== 'mejora' && !(q.t in TECNICAS) && UNIDADES[q.t as UnidadId]?.vuela) van.add(`${q.t}|${this.lado(e.j)}`);
    for (const u of this.d.unidades) if (u.d.vuela) van.add(`${u.t}|${this.lado(u.j)}`);
    for (const q of van) { const [t, lado] = q.split('|'), k = del(t, Number(lado)); if (!this.textures.exists(clave(k, 'vuelo')) || !this.textures.exists(clave(k, 'ataca'))) vestirDragon(this.game, t, Number(lado), () => !this.roto).catch((e) => console.warn('No se pudo traer un dragón', e)); }
  }

  private alta(u: Unidad) {
    const p = enPantalla(u.x, u.y), dib = del(figuraDe(u), this.lado(u.j)), ve = u.j === this.yo ? 1 : 0, talla = u.d.vuela ? tallaDe(u.t) : 1;
    this.cuerpos.set(u.id, {
      u, dib, fila: u.j ? SO : NE, t: Math.random(), destello: 0, cae: -1, ve, estela: 0, talla, alto: (DIBUJOS[dib].ancla[1] - 6) * talla, bulto: null,
      aro: this.add.image(p.sx, p.sy, 'anillo').setDepth(-858).setVisible(Boolean(ve)),
      s: this.add.image(p.sx, p.sy, 'mundo', 'barril').setScale(talla).setDepth(p.prof).setVisible(Boolean(ve)),
    });
    if (u.d.vuela) this.dragones();
  }

  // ------------------------------------------------------------ elegir y mandar

  /** ¿Se está viendo esa casilla ahora mismo? */
  private aVista(cx: number, cy: number): boolean { return this.abierto || this.d.sabe(this.yo, cx, cy) === A_LA_VISTA; }

  /** Qué hay bajo el dedo. Lo que no se ve no cuenta: no se puede adivinar tocando a ciegas. */
  private queHay(x: number, y: number, radio: number): { mia: Unidad | null; otra: Unidad | null; edificio: Edificio | null; nodo: Nodo | null } {
    const k = 1 / (this.gestos.zoom * this.scale.zoom), R = radio * k;
    let mia: Unidad | null = null, otra: Unidad | null = null, dm = R, dt = R * 1.15;
    for (const { u, s, alto, cae, ve } of this.cuerpos.values()) {
      if (cae >= 0 || ve < 0.3) continue;
      const dx = s.x - x, dy = (s.y - alto * 0.42 - y) * 0.8, d = Math.sqrt(dx * dx + dy * dy) - alto * 0.12;
      if (u.j === this.yo ? d < dm : d < dt) { if (u.j === this.yo) { dm = d; mia = u; } else { dt = d; otra = u; } }
    }
    const cx = aCasillaX(x, y), cy = aCasillaY(x, y), en = cx >= 0 && cy >= 0 && cx < LADO_D && cy < LADO_D ? this.d.ver(this.d.dueno[Math.floor(cy) * LADO_D + Math.floor(cx)]) : undefined;
    const { d, yo } = this;
    let edificio = en?.k === 'e' && d.conoce(yo, en) ? en : null, nodo = en?.k === 'n' && d.conoce(yo, en) ? en : null, prof = -1e9;
    if (!edificio) for (const o of this.obras.values()) {
      const w = o.e.d.muro ? 34 : o.e.d.lado * 46, q = o.img;
      if (!o.sabe) continue;
      if (o.e.t !== 'huerta' && Math.abs(q.x - x) < w && y < q.y && y > q.y - o.alto * (o.e.d.muro ? 0.55 : 0.8) && q.depth > prof) { prof = q.depth; edificio = o.e; }
    }
    if (!edificio && !nodo) for (const [id, { img: q, sabe }] of this.nodos) {
      if (!sabe) continue;
      const alto = Math.max(40 * k, q.displayHeight * q.originY * 0.8);
      if (Math.abs(q.x - x) < Math.max(26 * k, q.displayWidth * 0.2) && y < q.y + 16 * k && y > q.y - alto && q.depth > prof) { prof = q.depth; nodo = this.d.nodo(id) ?? null; }
    }
    // el dedo sobre un edificio propio busca el edificio, no a quien quedó atrás o pasa cerca
    if (mia && edificio?.j === yo && !edificio.d.muro && (dm > 13 * k || mia.x - mia.y < edificio.x - edificio.y)) mia = null;
    return { mia, otra, edificio, nodo };
  }

  private toca(x: number, y: number) {
    if (this.final >= 0) return;
    const cx = entre(aCasillaX(x, y), 0.5, LADO_D - 0.5), cy = entre(aCasillaY(x, y), 0.5, LADO_D - 0.5), { modo, d, yo } = this;
    if (modo?.que === 'poner') { this.llevarA(cx, cy); suena('pone'); return; }
    if (modo?.que === 'muro') { this.trazar(cx, cy, !modo.hay); suena('pone'); return; }
    const hay = this.queHay(x, y, this.elegidos.size ? 20 : 30);
    if (modo?.que === 'punto') {
      const n = hay.nodo?.id ?? (hay.edificio?.j === yo && hay.edificio.t === 'huerta' ? hay.edificio.id : 0), a = hay.nodo ?? { x: cx, y: cy };
      this.modo = null;
      if (this.manda({ o: 'punto', e: modo.e, x: a.x, y: a.y, n })) { this.aro(x, y, 1, 0xffd84a); suena('marcha'); }
      this.alElegir?.();
      return;
    }
    const gente = this.gente(), aldeanos = gente.filter((u) => u.t === 'aldeano'), barcos = gente.filter((u) => u.d.mar);
    if (gente.length) {
      // tocar una barcaza propia con gente de tierra elegida es subir
      const b = hay.mia;
      if (b?.d.lugar && !this.elegidos.has(b.id) && gente.length > barcos.length) {
        if (this.manda({ o: 'subir', u: gente.filter((u) => !u.d.mar).map((u) => u.id), b: b.id })) { const p = enPantalla(b.x, b.y); this.aro(p.sx, p.sy, 1.3, 0x7be07a); suena('marcha'); }
        return;
      }
      const a = hay.otra ?? (hay.edificio && hay.edificio.j !== yo ? hay.edificio : null);
      if (a) { if (this.manda({ o: 'atacar', u: gente.map((u) => u.id), a: a.id })) { const p = enPantalla(a.x, a.y); this.aro(p.sx, p.sy, a.k === 'e' ? a.d.lado * 0.9 : 1, 0xff5a3c); suena('foco'); } return; }
      if (aldeanos.length === gente.length) {
        const e = hay.edificio;
        if (e && e.j === yo && (e.avance < 1 || e.vida < e.max || e.t === 'huerta') && !hay.mia) {
          const u = aldeanos.map((q) => q.id), si = e.avance < 1 || e.vida < e.max ? this.manda({ o: 'ayudar', u, e: e.id }) : this.manda({ o: 'juntar', u, n: e.id });
          if (si) { const p = enPantalla(e.x, e.y); this.aro(p.sx, p.sy, e.d.lado * 0.8, 0xffd84a); suena('construye'); }
          return;
        }
        if (hay.nodo && !hay.mia && !e) { this.aJuntar(aldeanos, hay.nodo); return; }
      }
      if (barcos.length === gente.length && !hay.mia) {
        const pesca = gente.filter((u) => u.t === 'barca');
        if (hay.nodo?.t === 'cardumen' && pesca.length) { this.aJuntar(pesca, hay.nodo); return; }
        // con la barcaza cargada, tocar la tierra es bajar ahí
        const cargadas = gente.filter((u) => u.dentro.length), c = Math.floor(cy) * LADO_D + Math.floor(cx);
        if (cargadas.length && !d.mapa.agua[c] && !(hay.edificio && hay.edificio.j === yo)) {
          let si = false;
          for (const b of cargadas) si = this.manda({ o: 'bajar', b: b.id, x: cx, y: cy }) || si;
          if (si) { this.aro(x, y, 1.2, 0x7be07a); suena('marcha'); }
          return;
        }
      }
    }
    if (hay.mia) {
      const ahora = performance.now(), otra = this.lastTap.id && ahora - this.lastTap.t < 380 && d.unidad(this.lastTap.id)?.t === hay.mia.t;
      this.lastTap = { t: ahora, id: hay.mia.id };
      this.elige(otra ? this.aLaVista().filter((u) => u.t === hay.mia!.t).map((u) => u.id) : [hay.mia.id]);
      suena('toque');
      return;
    }
    if (hay.edificio && hay.edificio.j === yo) { this.eligeEdificio(hay.edificio.id); suena('toque'); return; }
    if (gente.length) {
      const o = { u: gente.map((u) => u.id), x: cx, y: cy };
      if (!this.manda({ o: 'ir', ...o })) return;
      this.aro(x, y, 1, 0x35c9b5);
      suena('marcha');
      this.sinPaso(gente, cx, cy);
      return;
    }
    if (hay.nodo) { this.alAvisar?.(`${NODOS[hay.nodo.t].nombre}: quedan ${hay.nodo.queda}. ${hay.nodo.t === 'cardumen' ? 'Los saca una barca de pesca' : 'Elige un aldeano y tócalo para juntar'}`); suena('toque'); return; }
    if (hay.edificio) { this.alAvisar?.(`${hay.edificio.d.nombre} del rival: ${Math.ceil((hay.edificio.vida / hay.edificio.max) * 100)} % en pie`); suena('toque'); return; }
    this.elige([]);
  }

  /** Si mandaron gente a la otra orilla, avisa que caminando no se llega. */
  private sinPaso(l: Unidad[], cx: number, cy: number): void {
    const { d, yo } = this, c = Math.floor(cy) * LADO_D + Math.floor(cx), { agua, region, tam } = d.mapa;
    if (d.vista.de[yo][c] === SIN_VER || !l.some((u) => !u.d.mar) || agua[c] || tam[region[c]] < 12) return;
    if (l.every((u) => u.d.mar || u.reg !== region[c])) this.alAvisar?.('Está del otro lado del agua: hace falta una barcaza');
  }

  private aJuntar(l: Unidad[], n: Nodo) {
    if (!this.manda({ o: 'juntar', u: l.map((u) => u.id), n: n.id })) return;
    const p = enPantalla(n.x, n.y);
    this.aro(p.sx, p.sy, 0.9, 0xffd84a);
    suena('cosecha');
  }

  /** Da una orden y avisa si no se puede. */
  manda(o: Parameters<Conductor['manda']>[0]): boolean {
    const no = this.c.manda(o);
    if (no) { this.alAvisar?.(no); suena('no'); }
    return !no;
  }

  /** La gente elegida que sigue en pie. */
  gente(): Unidad[] {
    const l: Unidad[] = [];
    for (const id of this.elegidos) { const u = this.d.unidad(id); if (u) l.push(u); else this.elegidos.delete(id); }
    return l;
  }

  aLaVista(): Unidad[] {
    const g = this.gestos, w = this.scale.width / 2 / g.zoom, h = this.scale.height / 2 / g.zoom;
    return [...this.cuerpos.values()].filter((c) => c.u.j === this.yo && c.cae < 0 && Math.abs(c.s.x - g.x) < w && Math.abs(c.s.y - g.y) < h).map((c) => c.u);
  }

  elige(ids: number[]): void {
    this.elegidos.clear();
    for (const id of ids) this.elegidos.add(id);
    this.elegido = 0;
    this.quitarModo();
    this.alElegir?.();
  }

  eligeEdificio(id: number): void {
    this.elegidos.clear();
    this.elegido = id;
    this.quitarModo();
    this.alElegir?.();
  }

  private arrastra(fase: 'empieza' | 'sigue' | 'termina', x: number, y: number): boolean {
    const m = this.modo;
    if (m?.que === 'poner') {
      const cx = aCasillaX(x, y), cy = aCasillaY(x, y), n = EDIFICIOS_D[m.t].lado;
      if (fase === 'empieza') {
        const p = enPantalla(m.x + n / 2, m.y + n / 2), alto = this.fantasma ? this.fantasma.displayHeight * this.fantasma.originY : 60;
        if (Math.abs(cx - m.x - n / 2) > n / 2 + 0.7 || Math.abs(cy - m.y - n / 2) > n / 2 + 0.7) if (Math.abs(x - p.sx) > n * 44 || y > p.sy || y < p.sy - alto) return false;
        this.agarre = [cx - m.x - n / 2, cy - m.y - n / 2];
        return true;
      }
      if (this.agarre && fase === 'sigue') this.llevarA(cx - this.agarre[0], cy - this.agarre[1]);
      return true;
    }
    if (m?.que === 'muro') {
      const cx = entre(aCasillaX(x, y), 0, LADO_D - 0.01), cy = entre(aCasillaY(x, y), 0, LADO_D - 0.01);
      if (fase === 'empieza') {
        // desde una punta de lo ya trazado se la mueve; desde otro lado empieza uno nuevo, recién cuando el dedo se corre
        const cerca = (i: number, k: number) => Math.abs(cx - i - 0.5) < 1.3 && Math.abs(cy - k - 0.5) < 1.3;
        this.agarre = [cx, cy];
        this.trazando = false;
        if (m.hay && !cerca(m.a, m.b) && cerca(m.x, m.y)) { [m.x, m.y, m.a, m.b] = [m.a, m.b, m.x, m.y]; this.trazando = true; } else if (m.hay && cerca(m.a, m.b)) this.trazando = true;
        return true;
      }
      if (!this.agarre) return true;
      if (!this.trazando && Math.hypot(cx - this.agarre[0], cy - this.agarre[1]) > 0.55) { this.trazar(...this.agarre, true); this.trazando = true; }
      if (fase === 'sigue') { if (this.trazando) this.trazar(cx, cy, false); return true; }
      if (!this.trazando) this.trazar(cx, cy, !m.hay);
      this.trazando = false;
      this.agarre = null;
      suena('pone');
      return true;
    }
    if (fase === 'empieza' || !this.caja) return false;
    this.caja.x1 = x;
    this.caja.y1 = y;
    if (fase === 'sigue') return true;
    const q = this.caja, x0 = Math.min(q.x0, x), x1 = Math.max(q.x0, x), y0 = Math.min(q.y0, y), y1 = Math.max(q.y0, y), k = 1 / (this.gestos.zoom * this.scale.zoom);
    this.caja = null;
    if (x1 - x0 < 16 * k && y1 - y0 < 16 * k) {
      // sin mover el dedo: todos los del mismo tipo que se ven
      const { mia } = this.queHay(x, y, 30);
      if (mia) { this.elige(this.aLaVista().filter((u) => u.t === mia.t).map((u) => u.id)); suena('toque'); }
      return true;
    }
    const l = [...this.cuerpos.values()].filter((c) => c.u.j === this.yo && c.cae < 0 && c.s.x > x0 && c.s.x < x1 && c.s.y - c.alto * 0.3 > y0 && c.s.y - c.alto * 0.3 < y1).map((c) => c.u);
    // si hay de todo, el dedo buscaba a los soldados; si no, a los aldeanos
    const s = l.filter((u) => esTropa(u.t)), a = l.filter((u) => u.t === 'aldeano');
    if (l.length) { this.elige((s.length ? s : a.length ? a : l).map((u) => u.id)); suena('toque'); } else this.elige([]);
    return true;
  }

  // ------------------------------------------------------------ construir

  /** Empieza a elegir el lugar de un edificio. */
  ponerEdificio(t: EdificioId): void {
    if (EDIFICIOS_D[t].muro && !EDIFICIOS_D[t].paso) { this.quitarModo(); this.modo = { que: 'muro', t, hay: false, x: 0, y: 0, a: 0, b: 0, n: 0, alcanza: this.d.alcanzaPara(this.yo, t) }; this.alElegir?.(); return; }
    const l = this.gente(), c = this.d.centro(this.yo), n = EDIFICIOS_D[t].lado, g = this.gestos, vx = aCasillaX(g.x, g.y), vy = aCasillaY(g.x, g.y);
    const cerca = l.length ? { x: l.reduce((s, u) => s + u.x, 0) / l.length, y: l.reduce((s, u) => s + u.y, 0) / l.length } : c;
    if (!cerca) return;
    // cerca de la gente y a la vista, con un pasillo alrededor
    const ox = (cerca.x + vx) / 2, oy = (cerca.y + vy) / 2;
    const { agua = false } = EDIFICIOS_D[t], reg = l[0]?.reg ?? 0, R = agua ? LADO_D : 9;
    let mejor: [number, number] | null = null, v = Infinity;
    for (let y = Math.max(0, Math.floor(oy) - R); y <= Math.min(LADO_D, oy + R); y++) for (let x = Math.max(0, Math.floor(ox) - R); x <= Math.min(LADO_D, ox + R); x++) {
      if (!this.d.cabe(this.yo, t, x, y) || (reg && !this.d.alcanzable(this.yo, reg, x, y, n))) continue;
      const dx = x + n / 2 - ox, dy = y + n / 2 - oy, pega = !this.d.cabe(this.yo, t, x - 1, y) || !this.d.cabe(this.yo, t, x + 1, y) || !this.d.cabe(this.yo, t, x, y - 1) || !this.d.cabe(this.yo, t, x, y + 1);
      const q = Math.sqrt(dx * dx + dy * dy) + (pega ? 2.5 : 0) + (this.d.mapa.aSenda(x + n / 2, y + n / 2) < n / 2 ? 2 : 0)
        // una puerta va en un muro que ya está
        - (EDIFICIOS_D[t].paso && this.hayMuro(this.yo, x, y) ? 30 : 0);
      if (q < v) { v = q; mejor = [x, y]; }
    }
    if (agua && !mejor) { this.alAvisar?.('Todavía no se ve ninguna orilla: sal a explorar'); suena('no'); return; }
    const [x, y] = mejor ?? [Math.floor(ox), Math.floor(oy)];
    this.modo = { que: 'poner', t, x, y, no: null };
    this.fantasma?.destroy();
    this.fantasma = this.add.image(0, 0, 'mundo', 'barril').setDepth(750).setAlpha(0.82);
    ponPieza(this.fantasma, del(EDIFICIOS_D[t].dibujo, 0));
    this.llevarA(x + n / 2, y + n / 2);
    const p = enPantalla(x + n / 2, y + n / 2);
    g.irA(p.sx, p.sy, g.zoom, 320);
  }

  private llevarA(cx: number, cy: number) {
    const m = this.modo;
    if (m?.que !== 'poner') return;
    const n = EDIFICIOS_D[m.t].lado;
    m.x = Math.round(cx - n / 2);
    m.y = Math.round(cy - n / 2);
    if (EDIFICIOS_D[m.t].paso) {
      // se pega al muro propio que tenga más a mano, y se da vuelta para quedar en línea
      let v = 1.7;
      for (let y = m.y - 1, X = m.x, Y = m.y; y <= Y + 1; y++) for (let x = X - 1; x <= X + 1; x++) { const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (q < v && this.hayMuro(this.yo, x, y) && this.d.cabe(this.yo, m.t, x, y)) { v = q; m.x = x; m.y = y; } }
      if (this.fantasma) ponPieza(this.fantasma, del(tramoDe(m.t, m.x, m.y, juntaDe(m.x, m.y, (x, y) => this.hayMuro(this.yo, x, y))), 0));
    }
    m.no = this.d.cabe(this.yo, m.t, m.x, m.y) ? null : this.d.sabe(this.yo, cx, cy) === SIN_VER ? 'Primero hay que descubrir ese lugar' : EDIFICIOS_D[m.t].agua ? 'Va en el agua, pegado a la orilla' : 'Ahí no entra';
    this.alElegir?.();
  }

  confirmar(u: number[]): void {
    const m = this.modo;
    if (m?.que !== 'poner') return;
    if (this.manda({ o: 'levantar', u, t: m.t, x: m.x, y: m.y })) { suena('construye'); this.quitarModo(); this.alElegir?.(); }
  }

  /** Con el dedo contra el borde mientras se traza, la vista se corre para ese lado. */
  private correr(seg: number): void {
    const p = this.input.activePointer, g = this.gestos, k = 1 / this.scale.zoom, w = this.scale.width, h = this.scale.height, b = 52 * k, { arriba, abajo } = this.margen;
    const dx = p.x < b ? p.x - b : p.x > w - b ? p.x - w + b : 0, dy = p.y < arriba + b * 0.4 ? p.y - arriba - b * 0.4 : p.y > h - abajo ? p.y - h + abajo : 0;
    if (!p.isDown || (!dx && !dy)) return;
    const v = (300 * k * seg) / g.zoom;
    g.x += entre(dx / b, -1, 1) * v;
    g.y += entre(dy / b, -1, 1) * v;
    this.arrastra('sigue', g.mundoX(p.x), g.mundoY(p.y));
  }

  /** Lleva la punta del muro a esa casilla; con `nuevo` empieza ahí. */
  private trazar(cx: number, cy: number, nuevo: boolean): void {
    const m = this.modo, x = entre(Math.floor(cx), 0, LADO_D - 1), y = entre(Math.floor(cy), 0, LADO_D - 1);
    if (m?.que !== 'muro' || (!nuevo && m.hay && x === m.a && y === m.b)) return;
    if (nuevo) { m.x = x; m.y = y; }
    m.hay = true;
    // no se estira más allá de lo que se puede levantar de una vez
    const l = this.d.recorre(m.x, m.y, x, y);
    [m.a, m.b] = l[l.length - 1];
    this.pintarTrazo();
    this.alElegir?.();
  }

  /** Muestra el muro como va a quedar, ya junto con lo que hay. */
  private pintarTrazo(): void {
    const m = this.modo, { d, yo } = this, l = m?.que === 'muro' && m.hay ? d.tramos(yo, m.t, m.x, m.y, m.a, m.b) : [], van = new Set(l.map(([x, y]) => y * LADO_D + x));
    if (m?.que === 'muro') { m.n = l.length; m.alcanza = d.alcanzaPara(yo, m.t); }
    while (this.trazos.length < l.length) this.trazos.push(this.add.image(0, 0, 'mundo', 'barril').setVisible(false));
    this.trazos.forEach((s, i) => {
      s.setVisible(i < l.length);
      if (i >= l.length || m?.que !== 'muro') return;
      const [x, y] = l[i], p = enPantalla(x + 0.5, y + 0.5);
      ponPieza(s, del(tramoDe(m.t, x, y, juntaDe(x, y, (a, b) => (a >= 0 && b >= 0 && a < LADO_D && van.has(b * LADO_D + a)) || this.hayMuro(yo, a, b))), 0));
      s.setPosition(p.sx, p.sy).setDepth(p.prof + 0.02).setAlpha(0.78).setTint(i < m.alcanza ? BLANCO : 0xff9a8a);
    });
  }

  /** Manda levantar lo trazado, y queda listo para seguir con otro. */
  levantarMuro(u: number[]): boolean {
    const m = this.modo;
    if (m?.que !== 'muro' || !m.hay) return false;
    if (!this.manda({ o: 'muralla', u, t: m.t, x: m.x, y: m.y, a: m.a, b: m.b })) return false;
    suena('construye');
    m.hay = false;
    this.pintarTrazo();
    this.alElegir?.();
    return true;
  }

  quitarModo(): void {
    this.modo = null;
    this.agarre = null;
    this.trazando = false;
    for (const s of this.trazos) s.destroy();
    this.trazos = [];
    this.fantasma?.destroy();
    this.fantasma = null;
  }

  mirar(x: number, y: number, dura = 450): void {
    const p = enPantalla(x, y);
    this.gestos.irA(p.sx, p.sy, Math.max(this.gestos.zoom, this.cerca * 0.8), dura);
  }

  /** Lo que muestra la cámara, en casillas: las cuatro esquinas. */
  marco(): [number, number][] {
    const g = this.gestos, w = this.scale.width / 2 / g.zoom, h = this.scale.height / 2 / g.zoom;
    return ([[-w, -h], [w, -h], [w, h], [-w, h]] as const).map(([a, b]) => [aCasillaX(g.x + a, g.y + b), aCasillaY(g.x + a, g.y + b)]);
  }

  // ------------------------------------------------------------ dibujo

  private seVe(x: number, y: number): boolean {
    const g = this.gestos, w = this.scale.width / 2 / g.zoom + 60, h = this.scale.height / 2 / g.zoom + 60;
    return Math.abs(x - g.x) < w && Math.abs(y - g.y) < h;
  }

  /** ¿Esa casilla está a la vista, sin que la tape una barra? */
  seMira(cx: number, cy: number): boolean {
    const g = this.gestos, p = enPantalla(cx, cy), w = this.scale.width / 2 / g.zoom - 90, y = (p.sy - g.y) * g.zoom + this.scale.height / 2;
    return Math.abs(p.sx - g.x) < w && y > this.margen.arriba + 70 * g.zoom && y < this.scale.height - this.margen.abajo;
  }

  private aro(x: number, y: number, radio: number, color: number): void {
    const a = this.add.image(x, y, 'anillo').setTint(color).setScale(radio * 0.25).setDepth(-850);
    this.tweens.add({ targets: a, scale: radio * 0.72, alpha: 0, duration: 420, ease: 'Cubic.easeOut', onComplete: () => a.destroy() });
  }

  update(t: number, dt: number) {
    dt = Math.min(dt, 200);
    for (const s of this.c.avanza(dt)) {
      // que falle el dibujo de una cosa no puede llevarse puesto lo que sigue, y menos el final de la partida
      try { this.suceso(s); this.alSuceso?.(s); } catch (e) { console.error('No se pudo mostrar', s.s, e); }
    }
    if (this.d.fin && this.final < 0 && !this.acabo) this.acaba();
    if (this.trazando) this.correr(dt / 1000);
    this.dibujar(dt);
    this.gestos.actualizar(dt);
    for (const o of this.obras.values()) o.vivo?.actualizar(t / 1000, dt, o.e.avance < 1);
    this.repasar();
    for (const f of this.fijos) if (f.vivo) f.vivo.actualizar(t / 1000, dt);
    this.cielo.actualizar(dt, this.fuentes());
    this.piso.actualizar(dt);
    this.niebla.actualizar(dt);
    if (this.final > 0 && (this.final -= dt) <= 0) this.alTerminar?.();
  }

  /** Muestra lo que se va descubriendo, y no gasta en dibujar lo que quedó afuera de la pantalla. */
  private repasar(): void {
    const { d, yo, gestos: g } = this, v = d.vista.de[yo], w = this.scale.width / 2 / g.zoom + 190, h = this.scale.height / 2 / g.zoom, arriba = g.y - h - 40, abajo = g.y + h + 260;
    if (this.mirada !== d.vista.vuelta) {
      this.mirada = d.vista.vuelta;
      for (const f of this.fijos) if (!f.sabe && (this.abierto || v[f.c] !== SIN_VER)) { f.sabe = true; if (app.ajustes.liviano) continue; f.img.setAlpha(0); this.tweens.add({ targets: f.img, alpha: 1, duration: 320 }); }
      for (const o of this.obras.values()) {
        const { e } = o, { lado: n } = e.d;
        o.ve = this.abierto || e.j === yo;
        for (let y = e.y0; y < e.y0 + n && !o.ve; y++) for (let x = e.x0; x < e.x0 + n; x++) if (v[y * LADO_D + x] === A_LA_VISTA) { o.ve = true; break; }
        if (o.sabe || !(o.ve || e.visto)) continue;
        o.sabe = true;
        o.img.setVisible(true);
        o.andamio?.setVisible(!e.d.agua);
        o.sombra?.setVisible(true);
        if (e.d.muro) this.cerco = true;
      }
    }
    for (const { img, sabe } of this.fijos) { const si = sabe && Math.abs(img.x - g.x) < w && img.y > arriba && img.y < abajo; if (img.visible !== si) img.setVisible(si); }
  }

  private *fuentes(): Iterable<Fuente> {
    for (const o of this.obras.values()) if (o.sabe && o.avance >= 1) yield { img: o.img, dibujo: o.dib };
  }

  private dibujar(dt: number) {
    const { d, yo } = this, g = this.barras.clear(), s0 = this.suelo.clear(), en = this.encima.clear(), seg = dt / 1000, k = this.c.parte, corre = !this.c.pausa, late = 0.5 + 0.5 * Math.sin(this.time.now / 160);
    if (this.cerco) this.cercar();
    if ((this.relojPuertas -= seg) <= 0) { this.relojPuertas = 0.18; this.abrirPuertas(); this.dragones(); }
    for (const [id, c] of this.cuerpos) {
      const { u, s, aro } = c;
      if (c.cae >= 0) {
        c.cae += seg;
        // la gente cae; los barcos se van a pique
        const q = Math.min(1, c.cae / (u.d.mar ? 1.1 : 0.55));
        if (u.d.mar) s.setAlpha((1 - q * q) * c.ve).setAngle(q * 22).setY(s.y + seg * 22); else s.setAlpha((1 - q * q) * c.ve).setScale(c.talla, c.talla * Math.max(0.15, 1 - q * 0.75));
        aro.setAlpha(0.5 * (1 - q) * c.ve);
        if (q >= 1) { s.destroy(); aro.destroy(); c.bulto?.destroy(); this.cuerpos.delete(id); }
        continue;
      }
      const x = u.ax + (u.x - u.ax) * k, y = u.ay + (u.y - u.ay) * k, q = enPantalla(x, y), h = enPantalla(x + u.mx, y + u.my);
      // al rival se lo ve solo mientras alguien lo mira
      if (u.j !== yo) {
        const si = this.abierto || d.mira(yo, u);
        c.ve = entre(c.ve + (si ? seg : -seg) * 5, 0, 1);
        const ver = c.ve > 0;
        if (s.visible !== ver) { s.setVisible(ver); aro.setVisible(ver); if (!ver) c.bulto?.setVisible(false); }
        s.setPosition(q.sx, q.sy);
        if (!ver) { c.destello = 0; continue; }
        s.setAlpha(c.ve);
      }
      c.fila = rumbo(h.sx - q.sx, h.sy - q.sy, c.fila);
      if (corre) c.t += seg;
      let col = 0, a: Accion = u.d.vuela ? 'vuelo' : 'camina';
      if (u.gesto >= 0) { a = 'ataca'; col = entre(Math.floor((u.gesto + k * PASO_D) * 10), 0, 5); }
      else if (u.trabaja) { a = 'ataca'; const f = c.t * 7.5 + id; col = Math.floor(f) % 6; if (col === 3 && this.golpeDe !== id && seg > 0) this.trabajo(c, q.sx, q.sy); if (col === 4 && this.golpeDe === id) this.golpeDe = 0; }
      else if (u.d.vuela) col = Math.floor(c.t * 8) % 6;
      else if (u.anda) col = Math.floor(c.t * (5 + u.d.vel * 2.6)) % 6;
      const listo = ponCuadro(s, c.dib, a, c.fila, col) || !u.d.vuela;
      // lo que vuela pasa por encima de casas y muros
      s.setPosition(q.sx, q.sy).setDepth(q.prof + (u.d.vuela ? 6 : 0));
      // el dibujo del dragón puede tardar un instante en llegar: hasta entonces queda solo su aro
      if (u.d.vuela && c.ve > 0 && s.visible !== listo) s.setVisible(listo);
      if (u.d.mar) this.navega(c, q.sx, q.sy, corre ? seg : 0);
      const mia = this.elegidos.has(id);
      aro.setPosition(q.sx, q.sy).setTint(mia ? BLANCO : COLOR[this.lado(u.j)]).setAlpha((mia ? 0.95 : 0.55) * c.ve).setScale(u.d.radio * (mia ? 1.18 + late * 0.08 : 0.92));
      if (c.destello > 0 && (c.destello -= seg) <= 0) s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(BLANCO);
      this.bulto(c, q.sx, q.sy, q.prof);
      if ((u.vida < u.max || mia) && c.ve > 0.5) this.barra(g, q.sx, q.sy - c.alto - 10, u.d.cupo > 1 || u.d.mar ? 58 : 40, u.vida / u.max, u.j, 6);
      if (u.dentro.length && u.j === yo) this.pasaje(g, u, q.sx, q.sy - c.alto - 24);
    }
    for (const o of this.obras.values()) this.dibujarObra(o, g, s0, seg);
    this.volar(k);
    this.senales(s0, en, late);
    for (const n of this.cifras) if (n.v > 0) { n.v -= seg; n.t.y -= seg * 46; n.t.setAlpha(entre(n.v * 2.4, 0, 1)); if (n.v <= 0) n.t.setVisible(false); }
  }

  /** Los barcos se mecen y dejan estela. */
  private navega(c: Cuerpo, x: number, y: number, seg: number): void {
    const t = this.time.now / 1000, f = c.u.id * 1.7, der = c.fila === 1 || c.fila === 2 ? 1 : -1, abajo = c.fila < 2 ? 1 : -1;
    c.s.setY(y + Math.sin(t * 1.9 + f) * 2.2).setRotation(Math.sin(t * 1.3 + f) * 0.022);
    if (!c.u.anda || app.ajustes.liviano || c.ve < 0.5 || (c.estela -= seg) > 0 || !seg) return;
    c.estela = 0.13;
    if (this.seVe(x, y)) this.espuma.emitParticleAt(x - der * 34, y - abajo * 15, 1);
  }

  /** Un punto por cada lugar de la barcaza: llenos los ocupados. */
  private pasaje(g: Phaser.GameObjects.Graphics, b: Unidad, x: number, y: number): void {
    const n = b.d.lugar!, usa = n - this.d.lugarEn(b), w = 8.5, x0 = x - ((n / 2 - 1) * w) / 2;
    for (let i = 0; i < n; i++) g.fillStyle(i < usa ? 0xf2b632 : 0x2b1a14, i < usa ? 1 : 0.6).fillCircle(x0 + (i % (n / 2)) * w, y + (i < n / 2 ? -9 : 0), 3.4);
  }

  /** de quién fue el último golpe de trabajo que echó astillas */
  private golpeDe = 0;

  /** Astillas, piedritas u hojas de quien está trabajando. */
  private trabajo(c: Cuerpo, x: number, y: number): void {
    this.golpeDe = c.u.id;
    if (!this.seVe(x, y) || app.ajustes.liviano) return;
    const k = c.u.tarea, r = k.h === 'juntar' ? k.r : null, der = c.fila === 1 || c.fila === 2 ? 1 : -1, abajo = c.fila < 2 ? 1 : -1;
    if (r) { const n = this.d.nodo((k as { n: number }).n), img = n && this.nodos.get(n.id)?.img; if (img && n.t === 'arbol' && !this.tweens.isTweening(img)) this.tweens.add({ targets: img, angle: { from: 0, to: der * 1.6 }, duration: 90, yoyo: true }); }
    if (c.u.d.mar) { this.espuma.emitParticleAt(x + der * 40, y + abajo * 14, 1); this.tiestos.setParticleTint(0xc8f0ff); } else this.tiestos.setParticleTint(r === 'comida' ? 0x7fc25a : r === 'madera' ? 0xc08a50 : r === 'oro' ? 0xffd84a : r === 'piedra' ? 0xc9ced6 : 0xd98a5a);
    this.tiestos.emitParticleAt(x + der * 24, y - 16 + abajo * 8, 2);
  }

  /** Lo que lleva un aldeano a la aldea. */
  private bulto(c: Cuerpo, x: number, y: number, prof: number): void {
    const k = c.u.tarea, lleva = !esTropa(c.u.t) && k.h === 'juntar' && k.f === 'lleva' && c.u.de;
    if (!lleva) { c.bulto?.setVisible(false); return; }
    c.bulto ??= this.add.image(0, 0, 'iconos', ICONO_D[lleva]).setScale(0.27);
    c.bulto.setVisible(true).setFrame(ICONO_D[lleva], false, false).setPosition(x, y - c.alto - 2).setDepth(prof + 0.05).setAlpha(c.ve);
  }

  private dibujarObra(o: Obra, g: Phaser.GameObjects.Graphics, s0: Phaser.GameObjects.Graphics, seg: number) {
    const { e, img } = o, mio = this.elegido === e.id, y = img.y;
    if (!o.sabe) return;
    // de lo que no se está viendo, queda la última imagen
    if (o.ve) { o.vida = e.vida; o.avance = e.avance; }
    const { avance, vida } = o;
    if (o.golpe > 0) {
      o.golpe -= seg;
      const si = o.golpe > 0.045;
      img.setTintMode(si ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY).setTint(BLANCO).setX(o.x + (o.golpe > 0 ? (Math.random() - 0.5) * 6 : 0));
    }
    if (avance < 1) {
      // crece desde el suelo, detrás del andamio
      const h = img.frame.height, w = img.frame.width, k = 0.14 + avance * 0.86;
      img.setCrop(0, h * (1 - k), w, h * k).setAlpha(0.35 + avance * 0.65);
      o.andamio?.setAlpha(1);
      o.sombra?.setAlpha(0.32 * avance);
      if (!e.d.muro || avance > 0.02 || mio) this.barra(g, img.x, y - o.alto * k * 0.8 - 18, 40 + e.d.lado * 14, avance, -1, 9);
    } else {
      if (!o.entera) { o.entera = true; o.andamio?.destroy(); o.andamio = null; o.sombra?.setAlpha(0.32); img.setCrop().setAlpha(1); o.vivo = Vivo.de(this, img, o.dib); }
      if (vida < e.max || mio) this.barra(g, img.x, y - o.alto - 14, 40 + e.d.lado * 22, vida / e.max, e.j, 9);
      const q = e.cola[0];
      if (q && e.j === this.yo) this.barra(g, img.x, y - o.alto - (vida < e.max || mio ? 28 : 14), 40 + e.d.lado * 14, 1 - q.falta / q.de, -1, 7);
      const r = vida / e.max;
      if (o.ve && r < 0.55 && !e.d.muro && (o.humo -= seg) <= 0 && this.seVe(img.x, y)) {
        o.humo = 0.3 + Math.random() * 0.4;
        const w = e.d.lado * 26, x = img.x + (Math.random() - 0.5) * w;
        this.nube.emitParticleAt(x, y - o.alto * 0.55, 1);
        if (r < 0.3) this.fuego.emitParticleAt(x, y - o.alto * 0.35, 3);
      }
    }
    if (!mio) return;
    const W = e.d.lado * RADIO * 1.05;
    s0.lineStyle(6, 0xffffff, 0.95).strokeEllipse(img.x, y, W, W / 2, 44);
    const f = e.d.dispara;
    if (f && e.avance >= 1) { const R = f.alcance * RADIO * 2; s0.lineStyle(4, 0xffffff, 0.3).strokeEllipse(img.x, y, R, R / 2, 60); }
  }

  /** `j` en −1 es una barra de avance. */
  private barra(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, k: number, j: number, h: number): void {
    k = entre(k, 0, 1);
    g.fillStyle(0x2b1a14, 0.8).fillRect(x - w / 2 - 2, y - 2, w + 4, h + 4);
    g.fillStyle(j < 0 ? 0xf2b632 : j !== this.yo ? 0xe0412f : k > 0.4 ? 0x57c26a : 0xe8a82e, 1).fillRect(x - w / 2, y, w * k, h);
  }

  /** El lugar que se elige, la caja para elegir gente, el punto de reunión y la flecha de la guía. */
  private senales(s: Phaser.GameObjects.Graphics, en: Phaser.GameObjects.Graphics, late: number) {
    const m = this.modo, rombo = (g: Phaser.GameObjects.Graphics, x: number, y: number, color: number, a: number) => { const p = enPantalla(x + 0.5, y + 0.5); g.fillStyle(color, a).beginPath().moveTo(p.sx - 62, p.sy).lineTo(p.sx, p.sy - 31).lineTo(p.sx + 62, p.sy).lineTo(p.sx, p.sy + 31).closePath().fillPath(); };
    if (m?.que === 'poner' && this.fantasma) {
      const { lado: n, agua } = EDIFICIOS_D[m.t], p = enPantalla(m.x + n / 2, m.y + n / 2), { d } = this, malo = agua ? d.marino : d.solido, sabe = d.vista.de[this.yo];
      for (let y = m.y; y < m.y + n; y++) for (let x = m.x; x < m.x + n; x++) { const c = y * LADO_D + x, mal = x < 0 || y < 0 || x >= LADO_D || y >= LADO_D || malo[c] || d.dueno[c] || sabe[c] === SIN_VER; rombo(s, x, y, mal || m.no ? 0xe0412f : 0x7be07a, mal ? 0.7 : 0.45); }
      this.fantasma.setPosition(p.sx, p.sy).setTint(m.no ? 0xff9a8a : BLANCO).setAlpha(0.72 + late * 0.16);
      const f = EDIFICIOS_D[m.t].dispara;
      if (f) s.lineStyle(4, 0xffffff, 0.4).strokeEllipse(p.sx, p.sy, f.alcance * RADIO * 2, f.alcance * RADIO, 60);
    }
    if (m?.que === 'muro' && m.hay) {
      const usa = new Set(this.d.tramos(this.yo, m.t, m.x, m.y, m.a, m.b).map(([x, y]) => y * LADO_D + x));
      // en rojo donde no entra; donde ya hay un muro propio no hace falta nada
      for (const [x, y] of this.d.recorre(m.x, m.y, m.a, m.b)) { const si = usa.has(y * LADO_D + x); if (si || !this.hayMuro(this.yo, x, y)) rombo(s, x, y, si ? 0x7be07a : 0xe0412f, si ? 0.4 : 0.55); }
      const k = 1 / (this.gestos.zoom * this.scale.zoom);
      for (const [x, y] of m.x === m.a && m.y === m.b ? [[m.a, m.b]] : [[m.x, m.y], [m.a, m.b]]) { const p = enPantalla(x + 0.5, y + 0.5); en.fillStyle(0xffffff, 0.35).fillCircle(p.sx, p.sy, (13 + late * 4) * k).lineStyle(2.5 * k, 0xffffff, 0.95).strokeCircle(p.sx, p.sy, (13 + late * 4) * k); }
    }
    const e = this.elegido ? this.d.edificio(this.elegido) : undefined;
    if (this.elegido && !e) { this.elegido = 0; this.alElegir?.(); }
    if (e?.punto) {
      const p = enPantalla(e.punto.x, e.punto.y), o = enPantalla(e.x, e.y);
      if (!this.bandera) { this.bandera = this.add.image(0, 0, 'mundo', 'barril'); ponPieza(this.bandera, del('estandarte', 0)); this.bandera.setScale(0.62); }
      this.bandera.setVisible(true).setPosition(p.sx, p.sy).setDepth(p.prof + 0.2);
      const n = Math.max(1, Math.round(Math.hypot(p.sx - o.sx, p.sy - o.sy) / 34));
      s.fillStyle(0xffffff, 0.75);
      for (let i = 1; i < n; i++) s.fillEllipse(o.sx + ((p.sx - o.sx) * i) / n, o.sy + ((p.sy - o.sy) * i) / n, 12, 6);
    } else this.bandera?.setVisible(false);
    if (this.caja) {
      const { x0, y0, x1, y1 } = this.caja, x = Math.min(x0, x1), y = Math.min(y0, y1), w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), k = 1 / (this.gestos.zoom * this.scale.zoom);
      if (w + h < 10 * k) en.lineStyle(3 * k, 0xffffff, 0.9).strokeCircle(x0, y0, (16 + late * 6) * k);
      else en.fillStyle(0xffffff, 0.16).fillRect(x, y, w, h).lineStyle(2.5 * k, 0xffffff, 0.95).strokeRect(x, y, w, h);
    }
    const q = this.marca?.() ?? null;
    this.guia.setVisible(Boolean(q));
    if (q) {
      // si queda afuera de la pantalla, la flecha se queda en el borde de ese lado
      const p = enPantalla(q.x, q.y), g = this.gestos, w = this.scale.width / 2 / g.zoom, h = this.scale.height / 2 / g.zoom, m = this.margen;
      this.guia.setPosition(entre(p.sx, g.x - w + 60, g.x + w - 110), entre(p.sy - 74, g.y - h + (m.arriba + (p.sx < g.x - w * 0.25 ? 130 : 60) / this.scale.zoom) / g.zoom, g.y + h - (m.abajo + 14) / g.zoom) - late * 16).setScale(0.8);
    }
  }

  private lanzar(t: TiroD) {
    if (t.j !== this.yo && !this.aVista(t.x0, t.y0) && !this.aVista(t.x, t.y)) return;
    const c = this.cuerpos.get(t.de), o = this.obras.get(t.de);
    const s = this.add.image(0, 0, 'iconos', t.clase === 'olla' ? 'i_olla' : 'i_flecha').setScale(t.clase === 'olla' ? 0.46 : 0.4).setDepth(710).setVisible(false);
    if (t.clase === 'fuego') s.setTexture('punto').setTint(0xffa030).setScale(1.25).setBlendMode('ADD');
    else if (t.clase === 'roca') { ponPieza(s, 'roca_b'); s.setOrigin(0.5).setScale(0.34); }
    this.vuelos.push({ t, s, desde: c ? c.alto * 0.62 : o ? o.alto * 0.8 : 60 });
  }

  private volar(k: number) {
    for (const v of [...this.vuelos]) {
      const { t, s } = v;
      if (t.t >= t.dura) { s.destroy(); this.vuelos.splice(this.vuelos.indexOf(v), 1); continue; }
      const real = t.t + (this.c.pausa ? 0 : k * PASO_D);
      if (real < 0) continue;
      const a = enPantalla(t.x0, t.y0), b = enPantalla(t.x, t.y), arco = { olla: 130, flecha: 26, fuego: 6, roca: 44 }[t.clase];
      const en = (n: number): [number, number] => [a.sx + (b.sx - a.sx) * n, a.sy + (b.sy - a.sy) * n - v.desde * (1 - n) - 26 * n - Math.sin(n * Math.PI) * arco];
      const n = entre(real / t.dura, 0, 1), [x, y] = en(n);
      if (t.clase === 'flecha') { const [x1, y1] = en(n + 0.03); s.setRotation(Math.atan2(y1 - y, x1 - x) + Math.PI / 4); } else if (t.clase === 'fuego') { if (this.seVe(x, y)) this.fuego.emitParticleAt(x, y, app.ajustes.liviano ? 1 : 2); } else s.rotation += 0.12;
      s.setPosition(x, y).setVisible(true);
    }
  }

  private numero(x: number, y: number, texto: string, color: number) {
    let c = this.cifras.find((q) => q.v <= 0);
    if (!c) { if (this.cifras.length > 20) return; c = { t: this.add.bitmapText(0, 0, 'cifras', '').setOrigin(0.5).setDepth(800), v: 0 }; this.cifras.push(c); }
    c.v = 1;
    c.t.setText(texto).setPosition(x, y).setTint(color).setAlpha(1).setVisible(true).setScale(0.62);
  }

  // ------------------------------------------------------------ lo que pasa

  private ultimoGolpe = 0;

  private suceso(s: SucesoD) {
    const { yo } = this;
    switch (s.s) {
      case 'golpe': case 'llega': {
        const a = s.s === 'golpe' ? s.a : this.d.ver(s.t.a), q = s.s === 'golpe' ? s.a : s.t, p = enPantalla(q.x, q.y);
        if (!this.aVista(q.x, q.y) && !(a && a.k !== 'n' && a.j === yo)) break;
        if (a && a.k === 'u') { const c = this.cuerpos.get(a.id); if (c && c.cae < 0) { if (c.destello <= 0) c.s.setTint(BLANCO).setTintMode(Phaser.TintModes.FILL); c.destello = 0.07; } } else if (a?.k === 'e') { const o = this.obras.get(a.id); if (o && o.golpe <= 0) o.golpe = 0.1; }
        if (!this.seVe(p.sx, p.sy)) break;
        if (s.s === 'llega' && s.t.clase === 'olla') { this.tiestos.setParticleTint(0xa84a27); this.tiestos.explode(9, p.sx, p.sy - 6); this.fuego.explode(8, p.sx, p.sy - 10); suena('estalla'); }
        else if (s.s === 'llega' && s.t.clase === 'fuego') { for (let i = app.ajustes.liviano ? 6 : 11; i > 0; i--) this.fuego.emitParticleAt(p.sx + (Math.random() - 0.5) * 74, p.sy - 8 + (Math.random() - 0.5) * 34, 1); suena('fuego'); }
        else if (s.s === 'llega' && s.t.clase === 'roca') { this.tiestos.setParticleTint(0x9a948c); this.tiestos.explode(12, p.sx, p.sy - 8); this.nube.explode(3, p.sx, p.sy); suena('estalla'); }
        if (this.time.now - this.ultimoGolpe > 110) { this.ultimoGolpe = this.time.now; suena('golpe'); }
        break;
      }
      case 'tiro': { this.lanzar(s.t); const p = enPantalla(s.t.x0, s.t.y0), { clase } = s.t; if (this.seVe(p.sx, p.sy) && this.aVista(s.t.x0, s.t.y0)) suena(clase === 'flecha' ? 'flecha' : clase === 'fuego' ? 'fuego' : 'lanza'); break; }
      case 'cae': {
        const c = this.cuerpos.get(s.u.id);
        if (!c) break;
        if (c.ve <= 0) { this.quitaCuerpo(c); break; }
        c.cae = 0;
        c.s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(BLANCO);
        if (s.u.d.mar) { this.espuma.explode(12, c.s.x, c.s.y); this.tiestos.setParticleTint(0xc8f0ff); this.tiestos.explode(10, c.s.x, c.s.y - 6); } else this.polvo.explode(9, c.s.x, c.s.y - 10);
        if (this.elegidos.delete(s.u.id)) this.alElegir?.();
        if (this.seVe(c.s.x, c.s.y)) suena(s.u.j === yo ? 'pierde' : 'cae');
        break;
      }
      case 'derrumbe': this.derrumba(s.e); break;
      case 'entrega': {
        if (s.u.j !== yo) break;
        const p = enPantalla(s.u.x, s.u.y);
        if (this.seVe(p.sx, p.sy)) this.numero(p.sx, p.sy - 74, `+${s.n}`, TINTA_D[s.r]);
        break;
      }
      case 'nace': { this.alta(s.u); const p = enPantalla(s.u.x, s.u.y); if (this.aVista(s.u.x, s.u.y)) (s.u.d.mar ? this.espuma : this.polvo).explode(6, p.sx, p.sy); if (s.u.j === yo) suena('baja'); break; }
      case 'sube': {
        const c = this.cuerpos.get(s.u.id), b = this.cuerpos.get(s.b.id);
        if (this.elegidos.delete(s.u.id)) this.alElegir?.();
        if (!c) break;
        if (c.ve <= 0 || !b) { this.quitaCuerpo(c); break; }
        // un saltito hasta la cubierta
        this.cuerpos.delete(s.u.id);
        c.aro.destroy();
        c.bulto?.destroy();
        this.tweens.add({ targets: c.s, x: b.s.x, duration: 260 });
        this.tweens.add({ targets: c.s, y: Math.min(c.s.y, b.s.y) - 46, duration: 130, ease: 'Quad.easeOut', yoyo: true, onComplete: () => c.s.destroy() });
        if (s.u.j === yo && this.seVe(c.s.x, c.s.y)) suena('paso');
        break;
      }
      case 'baja': { this.alta(s.u); if (this.aVista(s.u.x, s.u.y)) { const p = enPantalla(s.u.x, s.u.y); this.polvo.explode(5, p.sx, p.sy); if (this.seVe(p.sx, p.sy)) suena('baja'); } break; }
      case 'tecnica': {
        if (s.j !== yo) break;
        suena('nivel');
        this.brillo.setParticleTint(0xffe08a);
        for (const c of this.cuerpos.values()) if (c.u.j === yo && c.cae < 0 && esTropa(c.u.t) && this.seVe(c.s.x, c.s.y)) this.brillo.explode(4, c.s.x, c.s.y - c.alto * 0.5);
        for (const o of this.obras.values()) if (o.e.j === yo && o.e.t === 'fragua') this.brillo.explode(14, o.x, o.img.y - o.alto * 0.5);
        break;
      }
      case 'cambio': {
        if (s.j !== yo) break;
        suena('moneda');
        const e = [...this.obras.values()].find((o) => o.e.id === this.elegido && o.e.t === 'mercado');
        if (e) this.numero(e.x, e.img.y - e.alto * 0.7, `+${s.n}`, TINTA_D[s.a]);
        break;
      }
      case 'cambia': { const o = this.obras.get(s.e.id); if (o) { this.obras.delete(s.e.id); o.img.destroy(); o.sombra?.destroy(); } if (this.elegido === s.e.id) { this.elegido = 0; this.alElegir?.(); } break; }
      case 'cimiento': { this.levanta(s.e); const o = this.obras.get(s.e.id)!; if (o.ve && !s.e.d.muro) (s.e.d.agua ? this.espuma : this.nube).explode(5, o.x, o.img.y); break; }
      case 'hecho': { const o = this.obras.get(s.e.id); if (o?.ve && s.e.d.muro && !s.e.d.paso) this.polvo.explode(3, o.x, o.img.y); else if (o?.ve) { this.brillo.setParticleTint(0xffe08a); this.brillo.explode(16, o.x, o.img.y - o.alto * 0.5); this.nube.explode(4, o.x, o.img.y); } if (s.e.j === yo) suena(s.e.d.muro ? 'pone' : 'listo'); break; }
      case 'mejora': {
        const o = this.obras.get(this.d.centro(s.j)?.id ?? 0);
        if (!o) break;
        o.vivo?.destruir();
        o.dib = this.dibujoDe(o.e);
        ponPieza(o.img, o.dib);
        o.alto = DIBUJOS[o.dib].ancla[1];
        o.vivo = Vivo.de(this, o.img, o.dib);
        if (o.ve) { this.nube.explode(16, o.x, o.img.y - 40); this.papel.explode(26, o.x, o.img.y - o.alto); }
        if (s.j === yo) suena('nivel');
        break;
      }
      case 'agotado': {
        const f = this.nodos.get(s.n.id);
        this.nodos.delete(s.n.id);
        if (!f) break;
        const { img } = f;
        this.fijos = this.fijos.filter((q) => q !== f);
        f.vivo?.destruir();
        this.tweens.killTweensOf(img);
        if (!f.sabe || !this.aVista(s.n.x, s.n.y)) { img.destroy(); break; }
        img.setVisible(true).setAlpha(1);
        if (s.n.t === 'arbol') { const x = img.x, y = img.y, prof = img.depth; this.tweens.add({ targets: img, angle: s.n.dib % 2 ? 82 : -82, alpha: 0, duration: 620, ease: 'Quad.easeIn', onComplete: () => img.destroy() }); const t = this.add.image(x, y, 'mundo', 'barril').setDepth(prof - 0.3); ponPieza(t, 'tocon'); t.setScale(0.62); } else this.tweens.add({ targets: img, scale: 0.1, alpha: 0, duration: 320, onComplete: () => img.destroy() });
        (s.n.t === 'cardumen' ? this.espuma : this.polvo).explode(6, img.x, img.y);
        break;
      }
      case 'fin': this.acaba(); break;
      default: break;
    }
  }

  private quitaCuerpo(c: Cuerpo): void {
    c.s.destroy();
    c.aro.destroy();
    c.bulto?.destroy();
    this.cuerpos.delete(c.u.id);
  }

  private derrumba(e: Edificio) {
    const o = this.obras.get(e.id);
    if (!o) return;
    this.obras.delete(e.id);
    o.vivo?.destruir();
    o.andamio?.destroy();
    o.sombra?.destroy();
    if (e.d.muro) this.cerco = true;
    // si nadie lo vio caer, desaparece sin hacer ruido
    if (!o.ve) { o.img.destroy(); return; }
    const { img } = o, x = o.x, y = img.y, n = e.d.lado;
    img.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xd8c0a8).setCrop();
    this.tweens.add({ targets: img, scaleY: 0.15, scaleX: 1.12, y: y + 12, alpha: 0, duration: e.t === 'centro' ? 520 : 280, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
    if (e.d.agua) this.espuma.explode(16, x, y);
    else if (e.t !== 'huerta' && e.avance > 0.3 && !(e.d.muro && app.ajustes.liviano)) {
      const r = this.add.image(x, y, 'mundo', 'barril').setDepth(-846).setAlpha(0);
      ponPieza(r, 'ruina');
      r.setScale((n / 2) * 0.86);
      this.tweens.add({ targets: r, alpha: 1, delay: 140, duration: 200 });
      this.tweens.add({ targets: r, alpha: 0, delay: 26000, duration: 5000, onComplete: () => r.destroy() });
    }
    for (let i = 0; i < 5 + n * 4; i++) this.nube.emitParticleAt(x + (Math.random() - 0.5) * n * 84, y - Math.random() * n * 30, 1);
    this.tiestos.setParticleTint(0xc07a50);
    this.tiestos.explode(6 + n * 5, x, y - 20);
    if (this.elegido === e.id) { this.elegido = 0; this.alElegir?.(); }
    if (this.seVe(x, y)) { suena(e.d.muro ? 'quiebra' : 'derrumbe'); if (!e.d.muro) this.cameras.main.shake(140 + n * 40, 0.002 + n * 0.0007); }
  }

  private acaba() {
    if (this.acabo) return;
    this.acabo = true;
    // lo primero es el reloj del cartel: pase lo que pase con los adornos, tiene que salir
    this.final = 2600;
    const f = this.d.fin!, gano = f.gana === this.yo;
    // se terminó el secreto: se ve todo el mapa
    this.abierto = true;
    this.mirada = -1;
    this.niebla.revela();
    this.quitarModo();
    this.caja = null;
    this.elegidos.clear();
    this.elegido = 0;
    this.alElegir?.();
    if (f.gana >= 0) {
      const [x, y] = CENTROS_D[f.gana ? 0 : 1];
      this.mirar(x, y, 700);
    }
    suena(gano ? 'victoria' : 'derrota');
    if (gano) this.time.delayedCall(500, () => { if (this.roto) return; for (const c of [...this.cuerpos.values()].filter((q) => q.u.j === this.yo && q.cae < 0).slice(0, 14)) this.papel.explode(8, c.s.x, c.s.y - c.alto * 0.7); });
  }
}
