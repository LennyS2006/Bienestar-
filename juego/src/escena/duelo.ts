import Phaser from 'phaser';
import { vibra } from '../android';
import { app, suena } from '../app';
import { EDIFICIOS_D, NODOS, type EdificioId, type RecursoD } from '../datos/duelo';
import { PASO_D, type Bando, type Edificio, type Nodo, type SucesoD, type TiroD, type Unidad } from '../nucleo/duelo';
import { LADO_D } from '../nucleo/duelo_mapa';
import type { Conductor } from '../nucleo/duelo_partida';
import { azar, entre } from '../nucleo/util';
import { Cielo, type Fuente } from './cielo';
import { fuenteCifras } from './fabricar';
import { Gestos } from './gestos';
import { DIBUJOS, ponCuadro, ponPieza } from './hojas';
import { MEDIO_ALTO, MEDIO_ANCHO, NE, SO, aCasillaX, aCasillaY, enPantalla, rumbo } from './iso';
import { Piso } from './piso';
import { COLOR, del } from './tinte';
import { Vivo } from './vivo';

interface Cuerpo { u: Unidad; dib: string; s: Phaser.GameObjects.Image; aro: Phaser.GameObjects.Image; bulto: Phaser.GameObjects.Image | null; fila: number; t: number; destello: number; cae: number; alto: number; sale: number }
interface Obra { e: Edificio; dib: string; img: Phaser.GameObjects.Image; andamio: Phaser.GameObjects.Image | null; vivo: Vivo | null; golpe: number; humo: number; x: number; alto: number }
interface Vuelo { t: TiroD; s: Phaser.GameObjects.Image; desde: number }
type Chorro = Phaser.GameObjects.Particles.ParticleEmitter;
export type Tocado = { que: 'unidad'; u: Unidad } | { que: 'edificio'; e: Edificio } | { que: 'nodo'; n: Nodo } | { que: 'suelo'; x: number; y: number };
export type ModoD = { que: 'poner'; t: EdificioId; x: number; y: number; no: string | null } | { que: 'punto'; e: number };

const ARBOLES: [string, number, number][] = [['roble', 0.78, 0xffffff], ['ceibo', 0.76, 0xffffff], ['abedul', 0.74, 0xffffff], ['pino', 0.8, 0xffffff], ['roble', 0.7, 0xe2f0c8], ['sauce', 0.7, 0xffffff], ['roble', 0.84, 0xd4e8c0]];
const ICONO_D: Record<RecursoD, string> = { comida: 'i_comida', madera: 'i_madera', piedra: 'i_piedra', oro: 'i_moneda' };
const TINTA_D: Record<RecursoD, number> = { comida: 0xffb25a, madera: 0xe6b27a, piedra: 0xdfe6ee, oro: 0xffd84a };
const BLANCO = 0xffffff, FIESTA = [0xe0412f, 0xe8a82e, 0x1f8a83, 0xfbf1de, 0x7fc8ff];
/** lo que mide una casilla en la pantalla, a lo ancho */
const RADIO = 128 * Math.SQRT1_2;
/** el dibujo de cada unidad, sin el bando */
const figuraDe = (u: Unidad) => (u.t === 'aldeano' ? (u.id % 2 ? 'aldeano' : 'aldeana') : u.t);

/** La isla de un duelo: dibuja lo que pasa y convierte los toques en órdenes. Las reglas están en otro lado. */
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
  private cuerpos = new Map<number, Cuerpo>();
  private obras = new Map<number, Obra>();
  private nodos = new Map<number, Phaser.GameObjects.Image>();
  private adornos: Phaser.GameObjects.Image[] = [];
  private vuelos: Vuelo[] = [];
  private cifras: { t: Phaser.GameObjects.BitmapText; v: number }[] = [];
  private barras!: Phaser.GameObjects.Graphics;
  private suelo!: Phaser.GameObjects.Graphics;
  private encima!: Phaser.GameObjects.Graphics;
  private fantasma: Phaser.GameObjects.Image | null = null;
  private bandera: Phaser.GameObjects.Image | null = null;
  private guia!: Phaser.GameObjects.Image;
  private polvo!: Chorro;
  private tiestos!: Chorro;
  private nube!: Chorro;
  private fuego!: Chorro;
  private brillo!: Chorro;
  private papel!: Chorro;
  private caja: { x0: number; y0: number; x1: number; y1: number } | null = null;
  private lastTap = { t: 0, id: 0 };
  private final = -1;
  /** ya se mostró que terminó */
  private acabo = false;
  private roto = false;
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
    this.adornos = [];
    this.vuelos = [];
    this.cifras = [];
    this.fantasma = this.bandera = null;
    this.caja = this.agarre = null;
    this.final = -1;
    this.acabo = this.roto = false;
    this.alElegir = this.alSuceso = this.alAvisar = this.alTerminar = this.marca = null;
  }

  private get d() { return this.c.d; }
  private get yo(): Bando { return this.c.yo; }
  private lado(j: Bando): number { return j === this.yo ? 0 : 1; }

  create() {
    fuenteCifras(this);
    app.avisos.emitir('ambiente', {});
    const { mapa } = this.d, L = LADO_D, { liviano } = app.ajustes, n = this.d.semilla % 97;
    this.cameras.main.setBackgroundColor(0x3a8bc9);
    const tipo = (x: number, y: number) => {
      const u = x + 0.5, v = y + 0.5, c = mapa.costa(u, v);
      if (c <= 0) return 'agua_honda';
      if (c < 1.35) return 'arena';
      if (mapa.aSenda(u, v) < 0.86) return 'tierra';
      const m = Math.sin(x * 0.42 + n) + Math.cos(y * 0.47 - x * 0.18 + n * 0.3) + Math.sin((x + y) * 0.21 + n * 1.7) * 0.6;
      return m > 1 ? 'pasto_2' : 'pasto_1';
    };
    this.piso = new Piso(this, { x0: 0, y0: 0, w: L, h: L, mar: true, tipo, niebla: () => 0 }, { liviano });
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
    this.cielo = new Cielo(this, { cielo: false, clima: false, liviano, hora: 0.3 });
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
      this.cielo.destruir();
      this.piso.destruir();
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
      const x = 1.5 + r() * (L - 3), y = 1.5 + r() * (L - 3), c = d.mapa.costa(x, y), v = r();
      if (c < 0.7 || d.mapa.aSenda(x, y) < 1.05 || d.dueno[Math.floor(y) * L + Math.floor(x)]) continue;
      const t = c < 1.5 ? (v < 0.5 ? 'juncos' : 'roca_a') : v < 0.36 ? 'flores_a' : v < 0.7 ? 'flores_b' : v < 0.86 ? 'arbusto' : 'roca_a', p = enPantalla(x, y);
      const img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(p.prof - 0.4);
      ponPieza(img, t);
      this.adornos.push(img.setScale(0.36 + r() * 0.26).setFlipX(r() < 0.5));
    }
  }

  private brota(n: Nodo) {
    const p = enPantalla(n.x, n.y), img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(p.prof);
    let t = 'roca_b', k = 0.92, tinte = BLANCO;
    if (n.t === 'arbol') [t, k, tinte] = ARBOLES[n.dib % ARBOLES.length];
    else if (n.t === 'frutal') [t, k] = n.dib % 3 ? ['bayas', 1.12] : ['naranjo', 0.68];
    else if (n.t === 'oro') [t, k] = ['veta_oro', 1.02];
    ponPieza(img, t);
    k *= 0.93 + ((n.dib * 7) % 13) / 90;
    img.setScale(k).setTint(tinte).setFlipX(n.t !== 'oro' && n.dib % 2 === 0 && n.t !== 'arbol');
    this.nodos.set(n.id, img);
  }

  private dibujoDe(e: Edificio): string {
    return del(e.t === 'centro' && this.d.aldeas[e.j].mejora ? 'centro_3' : e.d.dibujo, this.lado(e.j));
  }

  private levanta(e: Edificio) {
    const p = enPantalla(e.x, e.y), dib = this.dibujoDe(e), prof = e.t === 'huerta' ? p.prof - 2.6 : p.prof, img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(prof);
    ponPieza(img, dib);
    const o: Obra = { e, dib, img, andamio: null, vivo: null, golpe: 0, humo: Math.random(), x: p.sx, alto: DIBUJOS[dib].ancla[1] };
    if (e.avance < 1) {
      o.andamio = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(prof - 0.1);
      ponPieza(o.andamio, del('obra', this.lado(e.j)));
      o.andamio.setScale(e.d.lado / 2);
    } else o.vivo = Vivo.de(this, img, dib);
    this.obras.set(e.id, o);
  }

  private alta(u: Unidad) {
    const p = enPantalla(u.x, u.y), dib = del(figuraDe(u), this.lado(u.j));
    this.cuerpos.set(u.id, {
      u, dib, fila: u.j ? SO : NE, t: Math.random(), destello: 0, cae: -1, sale: 0, alto: DIBUJOS[dib].ancla[1] - 6, bulto: null,
      aro: this.add.image(p.sx, p.sy, 'anillo').setDepth(-858),
      s: this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(p.prof),
    });
  }

  // ------------------------------------------------------------ elegir y mandar

  /** Qué hay bajo el dedo. `gente` dice si también cuentan las personas propias. */
  private queHay(x: number, y: number, radio: number): { mia: Unidad | null; otra: Unidad | null; edificio: Edificio | null; nodo: Nodo | null } {
    const k = 1 / (this.gestos.zoom * this.scale.zoom), R = radio * k;
    let mia: Unidad | null = null, otra: Unidad | null = null, dm = R, dt = R * 1.15;
    for (const { u, s, alto, cae } of this.cuerpos.values()) {
      if (cae >= 0) continue;
      const dx = s.x - x, dy = (s.y - alto * 0.42 - y) * 0.8, d = Math.sqrt(dx * dx + dy * dy) - alto * 0.12;
      if (u.j === this.yo ? d < dm : d < dt) { if (u.j === this.yo) { dm = d; mia = u; } else { dt = d; otra = u; } }
    }
    const cx = aCasillaX(x, y), cy = aCasillaY(x, y), en = cx >= 0 && cy >= 0 && cx < LADO_D && cy < LADO_D ? this.d.ver(this.d.dueno[Math.floor(cy) * LADO_D + Math.floor(cx)]) : undefined;
    let edificio = en?.k === 'e' ? en : null, nodo = en?.k === 'n' ? en : null, prof = -1e9;
    if (!edificio) for (const o of this.obras.values()) {
      const w = o.e.d.lado * 46, q = o.img;
      if (o.e.t !== 'huerta' && Math.abs(q.x - x) < w && y < q.y && y > q.y - o.alto * 0.8 && q.depth > prof) { prof = q.depth; edificio = o.e; }
    }
    if (!edificio && !nodo) for (const [id, q] of this.nodos) {
      const alto = Math.max(40 * k, q.displayHeight * q.originY * 0.8);
      if (Math.abs(q.x - x) < Math.max(26 * k, q.displayWidth * 0.2) && y < q.y + 16 * k && y > q.y - alto && q.depth > prof) { prof = q.depth; nodo = this.d.nodo(id) ?? null; }
    }
    return { mia, otra, edificio, nodo };
  }

  private toca(x: number, y: number) {
    if (this.final >= 0) return;
    const cx = entre(aCasillaX(x, y), 0.5, LADO_D - 0.5), cy = entre(aCasillaY(x, y), 0.5, LADO_D - 0.5), { modo, d, yo } = this;
    if (modo?.que === 'poner') { this.llevarA(cx, cy); suena('pone'); return; }
    const hay = this.queHay(x, y, this.elegidos.size ? 20 : 30);
    if (modo?.que === 'punto') {
      const n = hay.nodo?.id ?? (hay.edificio?.j === yo && hay.edificio.t === 'huerta' ? hay.edificio.id : 0), a = hay.nodo ?? { x: cx, y: cy };
      this.modo = null;
      if (this.manda({ o: 'punto', e: modo.e, x: a.x, y: a.y, n })) { this.aro(x, y, 1, 0xffd84a); suena('marcha'); }
      this.alElegir?.();
      return;
    }
    const gente = this.gente(), aldeanos = gente.filter((u) => u.t === 'aldeano');
    if (gente.length) {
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
    }
    if (hay.mia) {
      const ahora = performance.now(), otra = this.lastTap.id && ahora - this.lastTap.t < 380 && d.unidad(this.lastTap.id)?.t === hay.mia.t;
      this.lastTap = { t: ahora, id: hay.mia.id };
      this.elige(otra ? this.aLaVista().filter((u) => u.t === hay.mia!.t).map((u) => u.id) : [hay.mia.id]);
      suena('toque');
      return;
    }
    if (hay.edificio && hay.edificio.j === yo && !(gente.length && aldeanos.length < gente.length)) { this.eligeEdificio(hay.edificio.id); suena('toque'); return; }
    if (gente.length) {
      const o = { u: gente.map((u) => u.id), x: cx, y: cy };
      if (this.manda({ o: aldeanos.length === gente.length ? 'ir' : 'marchar', ...o })) { this.aro(x, y, 1, 0x35c9b5); suena('marcha'); }
      return;
    }
    if (hay.nodo) { this.alAvisar?.(`${NODOS[hay.nodo.t].nombre}: quedan ${hay.nodo.queda}. Elige un aldeano y tócalo para juntar`); suena('toque'); return; }
    if (hay.edificio) { this.alAvisar?.(`${hay.edificio.d.nombre} del rival: ${Math.ceil((hay.edificio.vida / hay.edificio.max) * 100)} % en pie`); suena('toque'); return; }
    this.elige([]);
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
    // si hay de los dos, el dedo buscaba a los soldados
    const s = l.filter((u) => u.t !== 'aldeano');
    if (l.length) { this.elige((s.length ? s : l).map((u) => u.id)); suena('toque'); } else this.elige([]);
    return true;
  }

  // ------------------------------------------------------------ construir

  /** Empieza a elegir el lugar de un edificio. */
  ponerEdificio(t: EdificioId): void {
    const l = this.gente(), c = this.d.centro(this.yo), n = EDIFICIOS_D[t].lado, g = this.gestos, vx = aCasillaX(g.x, g.y), vy = aCasillaY(g.x, g.y);
    const cerca = l.length ? { x: l.reduce((s, u) => s + u.x, 0) / l.length, y: l.reduce((s, u) => s + u.y, 0) / l.length } : c;
    if (!cerca) return;
    // cerca de la gente y a la vista, con un pasillo alrededor
    const ox = (cerca.x + vx) / 2, oy = (cerca.y + vy) / 2;
    let mejor: [number, number] | null = null, v = Infinity;
    for (let y = Math.floor(oy) - 9; y <= oy + 9; y++) for (let x = Math.floor(ox) - 9; x <= ox + 9; x++) {
      if (!this.d.cabe(this.yo, t, x, y)) continue;
      const dx = x + n / 2 - ox, dy = y + n / 2 - oy, pega = !this.d.cabe(this.yo, t, x - 1, y) || !this.d.cabe(this.yo, t, x + 1, y) || !this.d.cabe(this.yo, t, x, y - 1) || !this.d.cabe(this.yo, t, x, y + 1);
      const q = Math.sqrt(dx * dx + dy * dy) + (pega ? 2.5 : 0) + (this.d.mapa.aSenda(x + n / 2, y + n / 2) < n / 2 ? 2 : 0);
      if (q < v) { v = q; mejor = [x, y]; }
    }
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
    m.no = this.d.cabe(this.yo, m.t, m.x, m.y) ? null : 'Ahí no entra';
    this.alElegir?.();
  }

  confirmar(u: number[]): void {
    const m = this.modo;
    if (m?.que !== 'poner') return;
    if (this.manda({ o: 'levantar', u, t: m.t, x: m.x, y: m.y })) { suena('construye'); this.quitarModo(); this.alElegir?.(); }
  }

  quitarModo(): void {
    this.modo = null;
    this.agarre = null;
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
    this.dibujar(dt);
    this.gestos.actualizar(dt);
    for (const o of this.obras.values()) o.vivo?.actualizar(t / 1000, dt, o.e.avance < 1);
    this.cielo.actualizar(dt, this.fuentes());
    this.piso.actualizar(dt);
    if (this.final > 0 && (this.final -= dt) <= 0) this.alTerminar?.();
  }

  private *fuentes(): Iterable<Fuente> {
    for (const o of this.obras.values()) if (o.e.avance >= 1) yield { img: o.img, dibujo: o.dib };
  }

  private dibujar(dt: number) {
    const g = this.barras.clear(), s0 = this.suelo.clear(), en = this.encima.clear(), seg = dt / 1000, k = this.c.parte, corre = !this.c.pausa, late = 0.5 + 0.5 * Math.sin(this.time.now / 160);
    for (const [id, c] of this.cuerpos) {
      const { u, s, aro } = c;
      if (c.cae >= 0) {
        c.cae += seg;
        const q = Math.min(1, c.cae / 0.55);
        s.setAlpha(1 - q * q).setScale(1, Math.max(0.15, 1 - q * 0.75));
        aro.setAlpha(0.5 * (1 - q));
        if (q >= 1) { s.destroy(); aro.destroy(); c.bulto?.destroy(); this.cuerpos.delete(id); }
        continue;
      }
      const x = u.ax + (u.x - u.ax) * k, y = u.ay + (u.y - u.ay) * k, q = enPantalla(x, y), h = enPantalla(x + u.mx, y + u.my);
      c.fila = rumbo(h.sx - q.sx, h.sy - q.sy, c.fila);
      if (corre) c.t += seg;
      let col = 0, a: 'camina' | 'ataca' = 'camina';
      if (u.gesto >= 0) { a = 'ataca'; col = entre(Math.floor((u.gesto + k * PASO_D) * 10), 0, 5); }
      else if (u.trabaja) { a = 'ataca'; const f = c.t * 7.5 + id; col = Math.floor(f) % 6; if (col === 3 && this.golpeDe !== id && seg > 0) this.trabajo(c, q.sx, q.sy); if (col === 4 && this.golpeDe === id) this.golpeDe = 0; }
      else if (u.anda) col = Math.floor(c.t * (5 + u.d.vel * 2.6)) % 6;
      ponCuadro(s, c.dib, a, c.fila, col);
      s.setPosition(q.sx, q.sy).setDepth(q.prof);
      const mia = this.elegidos.has(id);
      aro.setPosition(q.sx, q.sy).setTint(mia ? BLANCO : COLOR[this.lado(u.j)]).setAlpha(mia ? 0.95 : 0.55).setScale(u.d.radio * (mia ? 1.18 + late * 0.08 : 0.92));
      if (c.destello > 0 && (c.destello -= seg) <= 0) s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(BLANCO);
      this.bulto(c, q.sx, q.sy, q.prof);
      if (u.vida < u.d.vida || mia) this.barra(g, q.sx, q.sy - c.alto - 10, u.d.cupo > 1 ? 58 : 40, u.vida / u.d.vida, u.j, 6);
    }
    for (const o of this.obras.values()) this.dibujarObra(o, g, s0, seg);
    this.volar(k);
    this.senales(s0, en, late);
    for (const n of this.cifras) if (n.v > 0) { n.v -= seg; n.t.y -= seg * 46; n.t.setAlpha(entre(n.v * 2.4, 0, 1)); if (n.v <= 0) n.t.setVisible(false); }
  }

  /** de quién fue el último golpe de trabajo que echó astillas */
  private golpeDe = 0;

  /** Astillas, piedritas u hojas de quien está trabajando. */
  private trabajo(c: Cuerpo, x: number, y: number): void {
    this.golpeDe = c.u.id;
    if (!this.seVe(x, y) || app.ajustes.liviano) return;
    const k = c.u.tarea, r = k.h === 'juntar' ? k.r : null, der = c.fila === 1 || c.fila === 2 ? 1 : -1, abajo = c.fila < 2 ? 1 : -1;
    if (r) { const n = this.d.nodo((k as { n: number }).n), img = n && this.nodos.get(n.id); if (img && n.t === 'arbol' && !this.tweens.isTweening(img)) this.tweens.add({ targets: img, angle: { from: 0, to: der * 1.6 }, duration: 90, yoyo: true }); }
    this.tiestos.setParticleTint(r === 'comida' ? 0x7fc25a : r === 'madera' ? 0xc08a50 : r === 'oro' ? 0xffd84a : r === 'piedra' ? 0xc9ced6 : 0xd98a5a);
    this.tiestos.emitParticleAt(x + der * 24, y - 16 + abajo * 8, 2);
  }

  /** Lo que lleva un aldeano a la aldea. */
  private bulto(c: Cuerpo, x: number, y: number, prof: number): void {
    const k = c.u.tarea, lleva = c.u.t === 'aldeano' && k.h === 'juntar' && k.f === 'lleva' && c.u.de;
    if (!lleva) { c.bulto?.setVisible(false); return; }
    c.bulto ??= this.add.image(0, 0, 'iconos', ICONO_D[lleva]).setScale(0.27);
    c.bulto.setVisible(true).setFrame(ICONO_D[lleva], false, false).setPosition(x, y - c.alto - 2).setDepth(prof + 0.05);
  }

  private dibujarObra(o: Obra, g: Phaser.GameObjects.Graphics, s0: Phaser.GameObjects.Graphics, seg: number) {
    const { e, img } = o, mio = this.elegido === e.id, y = img.y;
    if (o.golpe > 0) {
      o.golpe -= seg;
      const si = o.golpe > 0.045;
      img.setTintMode(si ? Phaser.TintModes.FILL : Phaser.TintModes.MULTIPLY).setTint(BLANCO).setX(o.x + (o.golpe > 0 ? (Math.random() - 0.5) * 6 : 0));
    }
    if (e.avance < 1) {
      // crece desde el suelo, detrás del andamio
      const h = img.frame.height, w = img.frame.width, k = 0.14 + e.avance * 0.86;
      img.setCrop(0, h * (1 - k), w, h * k).setAlpha(0.35 + e.avance * 0.65);
      o.andamio?.setAlpha(1);
      this.barra(g, img.x, y - o.alto * k * 0.8 - 18, 40 + e.d.lado * 14, e.avance, -1, 9);
    } else {
      if (o.andamio) { o.andamio.destroy(); o.andamio = null; img.setCrop().setAlpha(1); o.vivo = Vivo.de(this, img, o.dib); }
      if (e.vida < e.max || mio) this.barra(g, img.x, y - o.alto - 14, 40 + e.d.lado * 22, e.vida / e.max, e.j, 9);
      const q = e.cola[0];
      if (q && e.j === this.yo) this.barra(g, img.x, y - o.alto - (e.vida < e.max || mio ? 28 : 14), 40 + e.d.lado * 14, 1 - q.falta / q.de, -1, 7);
      const r = e.vida / e.max;
      if (r < 0.55 && (o.humo -= seg) <= 0 && this.seVe(img.x, y)) {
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
      const n = EDIFICIOS_D[m.t].lado, p = enPantalla(m.x + n / 2, m.y + n / 2), { d } = this;
      for (let y = m.y; y < m.y + n; y++) for (let x = m.x; x < m.x + n; x++) { const c = y * LADO_D + x, mal = x < 0 || y < 0 || x >= LADO_D || y >= LADO_D || d.solido[c] || d.dueno[c]; rombo(s, x, y, mal || m.no ? 0xe0412f : 0x7be07a, mal ? 0.7 : 0.45); }
      this.fantasma.setPosition(p.sx, p.sy).setTint(m.no ? 0xff9a8a : BLANCO).setAlpha(0.72 + late * 0.16);
      const f = EDIFICIOS_D[m.t].dispara;
      if (f) s.lineStyle(4, 0xffffff, 0.4).strokeEllipse(p.sx, p.sy, f.alcance * RADIO * 2, f.alcance * RADIO, 60);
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
    const c = this.cuerpos.get(t.de), o = this.obras.get(t.de);
    const s = this.add.image(0, 0, 'iconos', t.clase === 'olla' ? 'i_olla' : 'i_flecha').setScale(t.clase === 'olla' ? 0.46 : 0.4).setDepth(710).setVisible(false);
    this.vuelos.push({ t, s, desde: c ? c.alto * 0.62 : o ? o.alto * 0.8 : 60 });
  }

  private volar(k: number) {
    for (const v of [...this.vuelos]) {
      const { t, s } = v;
      if (t.t >= t.dura) { s.destroy(); this.vuelos.splice(this.vuelos.indexOf(v), 1); continue; }
      const real = t.t + (this.c.pausa ? 0 : k * PASO_D);
      if (real < 0) continue;
      const a = enPantalla(t.x0, t.y0), b = enPantalla(t.x, t.y), arco = t.clase === 'olla' ? 130 : 26;
      const en = (n: number): [number, number] => [a.sx + (b.sx - a.sx) * n, a.sy + (b.sy - a.sy) * n - v.desde * (1 - n) - 26 * n - Math.sin(n * Math.PI) * arco];
      const n = entre(real / t.dura, 0, 1), [x, y] = en(n);
      if (t.clase === 'flecha') { const [x1, y1] = en(n + 0.03); s.setRotation(Math.atan2(y1 - y, x1 - x) + Math.PI / 4); } else s.rotation += 0.12;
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
        const a = s.s === 'golpe' ? s.a : this.d.ver(s.t.a), p = s.s === 'golpe' ? enPantalla(s.a.x, s.a.y) : enPantalla(s.t.x, s.t.y);
        if (a && a.k === 'u') { const c = this.cuerpos.get(a.id); if (c && c.cae < 0) { if (c.destello <= 0) c.s.setTint(BLANCO).setTintMode(Phaser.TintModes.FILL); c.destello = 0.07; } } else if (a?.k === 'e') { const o = this.obras.get(a.id); if (o && o.golpe <= 0) o.golpe = 0.1; }
        if (!this.seVe(p.sx, p.sy)) break;
        if (s.s === 'llega' && s.t.clase === 'olla') { this.tiestos.setParticleTint(0xa84a27); this.tiestos.explode(9, p.sx, p.sy - 6); this.fuego.explode(8, p.sx, p.sy - 10); suena('estalla'); }
        if (this.time.now - this.ultimoGolpe > 110) { this.ultimoGolpe = this.time.now; suena('golpe'); }
        break;
      }
      case 'tiro': { this.lanzar(s.t); const p = enPantalla(s.t.x0, s.t.y0), olla = s.t.clase === 'olla'; if (this.seVe(p.sx, p.sy)) suena(olla ? 'lanza' : 'flecha'); break; }
      case 'cae': {
        const c = this.cuerpos.get(s.u.id);
        if (!c) break;
        c.cae = 0;
        c.s.setTintMode(Phaser.TintModes.MULTIPLY).setTint(BLANCO);
        this.polvo.explode(9, c.s.x, c.s.y - 10);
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
      case 'nace': { this.alta(s.u); const p = enPantalla(s.u.x, s.u.y); this.polvo.explode(6, p.sx, p.sy); if (s.u.j === yo) suena('baja'); break; }
      case 'cimiento': { this.levanta(s.e); const o = this.obras.get(s.e.id)!; this.nube.explode(5, o.x, o.img.y); break; }
      case 'hecho': { const o = this.obras.get(s.e.id); if (o) { this.brillo.setParticleTint(0xffe08a); this.brillo.explode(16, o.x, o.img.y - o.alto * 0.5); this.nube.explode(4, o.x, o.img.y); } if (s.e.j === yo) suena('listo'); break; }
      case 'mejora': {
        const o = this.obras.get(this.d.centro(s.j)?.id ?? 0);
        if (!o) break;
        o.vivo?.destruir();
        o.dib = this.dibujoDe(o.e);
        ponPieza(o.img, o.dib);
        o.alto = DIBUJOS[o.dib].ancla[1];
        o.vivo = Vivo.de(this, o.img, o.dib);
        this.nube.explode(16, o.x, o.img.y - 40);
        this.papel.explode(26, o.x, o.img.y - o.alto);
        if (s.j === yo) suena('nivel');
        break;
      }
      case 'agotado': {
        const img = this.nodos.get(s.n.id);
        this.nodos.delete(s.n.id);
        if (!img) break;
        this.tweens.killTweensOf(img);
        if (s.n.t === 'arbol') { const x = img.x, y = img.y, prof = img.depth; this.tweens.add({ targets: img, angle: s.n.dib % 2 ? 82 : -82, alpha: 0, duration: 620, ease: 'Quad.easeIn', onComplete: () => img.destroy() }); const t = this.add.image(x, y, 'mundo', 'barril').setDepth(prof - 0.3); ponPieza(t, 'tocon'); t.setScale(0.62); } else this.tweens.add({ targets: img, scale: 0.1, alpha: 0, duration: 320, onComplete: () => img.destroy() });
        this.polvo.explode(6, img.x, img.y);
        break;
      }
      case 'fin': this.acaba(); break;
      default: break;
    }
  }

  private derrumba(e: Edificio) {
    const o = this.obras.get(e.id);
    if (!o) return;
    this.obras.delete(e.id);
    o.vivo?.destruir();
    o.andamio?.destroy();
    const { img } = o, x = o.x, y = img.y, n = e.d.lado;
    img.setTintMode(Phaser.TintModes.MULTIPLY).setTint(0xd8c0a8).setCrop();
    this.tweens.add({ targets: img, scaleY: 0.15, scaleX: 1.12, y: y + 12, alpha: 0, duration: e.t === 'centro' ? 520 : 280, ease: 'Quad.easeIn', onComplete: () => img.destroy() });
    if (e.t !== 'huerta' && e.avance > 0.3) {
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
    if (this.seVe(x, y)) { suena('derrumbe'); this.cameras.main.shake(140 + n * 40, 0.002 + n * 0.0007); }
  }

  private acaba() {
    if (this.acabo) return;
    this.acabo = true;
    // lo primero es el reloj del cartel: pase lo que pase con los adornos, tiene que salir
    this.final = 2600;
    const f = this.d.fin!, gano = f.gana === this.yo;
    this.quitarModo();
    this.caja = null;
    this.elegidos.clear();
    this.elegido = 0;
    this.alElegir?.();
    if (f.gana >= 0 && f.por !== 'tiempo') {
      const p = this.d.edificios.find((e) => e.t === 'centro' && e.j !== f.gana) ?? { x: (f.gana ? 0 : 1) * (LADO_D - 20) + 10, y: (f.gana ? 0 : 1) * (LADO_D - 20) + 10 };
      this.mirar(p.x, p.y, 700);
    }
    suena(gano ? 'victoria' : 'derrota');
    if (gano) this.time.delayedCall(500, () => { if (this.roto) return; for (const c of [...this.cuerpos.values()].filter((q) => q.u.j === this.yo && q.cae < 0).slice(0, 14)) this.papel.explode(8, c.s.x, c.s.y - c.alto * 0.7); });
  }
}
