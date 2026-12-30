import Phaser from 'phaser';
import { app } from '../app';
import { REGIONES } from '../datos/misiones';
import type { Batalla } from '../nucleo/batalla';
import { PLAYA, type Recorrido } from '../nucleo/recorrido';
import { Aire } from './aire';
import { Bosque } from './bosque';
import { Cielo, type Fuente } from './cielo';
import { Combate } from './combate';
import { fuenteCifras } from './fabricar';
import { Gestos } from './gestos';
import { ponPieza } from './hojas';
import { MEDIO_ALTO, MEDIO_ANCHO, aCasillaX, aCasillaY, enPantalla } from './iso';
import { Obras } from './obras';
import { Piso } from './piso';

/** píxeles del mundo que entran a lo ancho con el teléfono parado, y a lo alto con el teléfono acostado */
const ANCHO_VISTA = 780, ALTO_VISTA = 480;
/** milisegundos que se respeta el lugar que eligió el dedo antes de volver con la gente */
const PASEO = 5000;

/**
 * La isla de una misión: un bosque con caminos que se bifurcan, guardias en los claros y la aldea de los Resecos en la otra punta.
 * La cámara va con la gente, pero se puede arrastrar para mirar qué hay más adelante.
 */
export class Campo extends Phaser.Scene {
  b!: Batalla;
  combate!: Combate;
  gestos!: Gestos;
  margen = { arriba: 0, abajo: 0 };
  private q!: Recorrido;
  private piso!: Piso;
  private bosque!: Bosque;
  private obras!: Obras;
  private cielo!: Cielo;
  private aire!: Aire;
  private guia!: Phaser.GameObjects.Graphics;
  private adornos: Fuente[] = [];
  private carro!: Fuente;
  private avisaLista!: () => void;
  /** lo que quien juega acercó o alejó la vista respecto de la de siempre */
  private aumento = 1;
  /** momento hasta el que manda el dedo */
  private paseo = 0;
  /** al empezar se ve la isla entera, y después de este rato la cámara baja hasta la gente */
  private vuelo = 0;
  private via: [number, number][] = [];
  private viaHasta = 0;
  /** se cumple cuando las animaciones ya están cargadas */
  lista!: Promise<void>;

  constructor() {
    super('Campo');
  }

  init(d: { b: Batalla }) {
    this.b = d.b;
    this.q = d.b.recorrido!;
    this.adornos = [];
    this.aumento = 1;
    this.paseo = this.viaHasta = 0;
    this.vuelo = 900;
    this.via = [];
    this.lista = new Promise<void>((r) => { this.avisaLista = r; });
  }

  create() {
    fuenteCifras(this);
    app.avisos.emitir('ambiente', {});
    const region = this.b.mision!.region, reg = REGIONES[region], liviano = app.ajustes.liviano, L = this.q.lado;
    this.cameras.main.setBackgroundColor(0x3a8bc9);
    this.obras = new Obras(this, enPantalla);
    for (const f of this.b.figuras) if (f.medio) this.obras.poner(f, f.tipo, reg.tinte);
    this.armar(region, liviano);
    this.aire = new Aire(this, region, liviano);
    this.cielo = new Cielo(this, { cielo: false, clima: false, liviano, hora: reg.hora });
    this.cielo.minimo = 0.5;
    this.guia = this.add.graphics().setDepth(-852);
    this.combate = new Combate(this, this.b, {
      punto: enPantalla,
      alCaer: (f) => this.obras.derrumbar(f),
      alGolpe: (f) => this.obras.golpe(f),
      alto: (f) => this.obras.alto(f),
      alHallar: () => this.vaciarCarro(),
    });
    this.gestos = new Gestos(this, { x0: L * 6, x1: L * (MEDIO_ANCHO * 2 - 6), y0: -L * MEDIO_ALTO * 0.92, y1: L * MEDIO_ALTO * 0.92 });
    this.gestos.margen = this.margen;
    this.gestos.alTocar = (x, y) => { this.combate.tocar(aCasillaX(x, y), aCasillaY(x, y)); this.paseo = Math.min(this.paseo, this.time.now + 900); };
    this.gestos.alMover = () => { this.vuelo = 0; this.paseo = this.time.now + PASEO; this.aumento = Phaser.Math.Clamp(this.gestos.zoom / this.cerca, 0.3, 1.9); };
    this.medir();
    this.scale.on('resize', this.medir, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.medir, this); this.combate.destruir(); this.obras.destruir(); this.piso.destruir(); this.bosque.destruir(); this.aire.destruir(); this.cielo.destruir(); });
    void this.combate.preparar().then(() => this.avisaLista());
  }

  /** Acercamiento de siempre: entra un buen tramo de camino en cualquier pantalla. */
  private get cerca(): number {
    const m = this.margen, W = this.scale.width, A = Math.max(100, this.scale.height - m.arriba - m.abajo);
    return Math.min(W / ANCHO_VISTA, A / ALTO_VISTA, 1.1 / this.game.scale.zoom);
  }

  private medir() {
    const L = this.q.lado, W = this.scale.width, A = Math.max(100, this.scale.height - this.margen.arriba - this.margen.abajo);
    this.gestos.zoomMin = Phaser.Math.Clamp(Math.min(W / (L * MEDIO_ANCHO * 1.7), A / (L * MEDIO_ALTO * 1.9)), 0.14, this.cerca);
    this.gestos.zoomMax = this.cerca * 1.9;
    if (this.vuelo > 0) this.gestos.irA((L * MEDIO_ANCHO * 2) / 2, 0, this.gestos.zoomMin, 0);
    else { this.seguir(0); this.gestos.actualizar(0); }
    this.arboles();
  }

  /** Lleva la vista a un lugar de la isla, por ejemplo al tocar el mapa chiquito. */
  mirar(x: number, y: number) {
    const p = enPantalla(x, y);
    this.gestos.irA(p.sx, p.sy, this.gestos.zoom, 500);
    this.paseo = this.time.now + PASEO;
  }

  // ------------------------------------------------------------ el lugar

  private armar(region: number, liviano: boolean) {
    const { q } = this, reg = REGIONES[region], n = this.b.id.length * 7 + region, L = q.lado;
    const tipo = (x: number, y: number) => {
      const u = x + 0.5, v = y + 0.5, c = q.costa(u, v);
      if (c <= 0) return 'agua_honda';
      if (Math.hypot(u - q.aldea.x, v - q.aldea.y) < q.aldea.r - 0.2) return reg.patio;
      if (q.cuanto(u, v) < -0.5) return reg.senda;
      if (c < PLAYA) return reg.playa;
      const m = Math.sin(x * 0.42 + n) + Math.cos(y * 0.47 - x * 0.18 + n * 0.3) + Math.sin((x + y) * 0.21 + n * 1.7) * 0.6;
      return reg.monte[m > 0.9 ? 1 : 0];
    };
    this.piso = new Piso(this, { x0: 0, y0: 0, w: L, h: L, mar: true, tipo, niebla: () => 0 }, { velo: 0.25, liviano, texturas: reg.texturas, brasa: reg.id === 'crater' ? 0.9 : reg.id === 'carbon' ? 0.35 : 0 });
    this.bosque = new Bosque(this, q, region, liviano);
    for (const e of q.estorbos) this.adorna(e.t, e.x, e.y, e.t === 'fogata' ? 1.25 : 0.85, e.t.startsWith('r_') ? reg.tinte : 0xffffff);
    // la aldea está cercada con estacas, menos donde llega un camino
    const a = q.aldea, vueltas = Math.floor(((a.r + 0.5) * 6.28) / 1.02);
    for (let k = 0; k < vueltas; k++) {
      const g = (k / vueltas) * Math.PI * 2, x = a.x + Math.cos(g) * (a.r + 0.5), y = a.y + Math.sin(g) * (a.r + 0.5);
      if (q.aCamino(x, y) > q.medio + 0.75) this.adorna('r_muro_torre', x, y, 0.72, reg.tinte);
    }
    const [cx, cy] = q.carreta, e = q.entrada, c = Math.cos(q.salida), s = Math.sin(q.salida);
    this.carro = this.adorna('carreta', cx, cy, 1.05);
    this.adorna('barril', cx + 0.9, cy + 0.6, 0.9);
    this.adorna('caja', cx - 0.6, cy + 0.9, 0.9);
    this.adorna('estandarte', e.x - c * 1.5 - s * (e.r - 0.6), e.y - s * 1.5 + c * (e.r - 0.6), 1);
    this.adorna('cartel', e.x + c * (e.r - 0.4) - s * (q.medio + 0.4), e.y + s * (e.r - 0.4) + c * (q.medio + 0.4), 1.05);
  }

  private adorna(t: string, x: number, y: number, k = 1, tinte = 0xffffff): Fuente {
    const p = enPantalla(x, y), img = this.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(p.prof);
    ponPieza(img, t);
    const a: Fuente = { img: img.setScale(k).setTint(tinte), dibujo: t };
    this.adornos.push(a);
    return a;
  }

  private vaciarCarro() {
    const { img } = this.carro;
    this.obras.lluviaDeOro(img.x, img.y - 30);
    img.setTint(0xa09488);
    this.tweens.add({ targets: img, scaleY: img.scaleY * 0.9, duration: 90, yoyo: true });
  }

  // ------------------------------------------------------------ la cámara

  /** Va con la gente: deja ver un poco hacia adelante y se acerca cuando pelean. Con `dt` en 0 salta. */
  private seguir(dt: number) {
    const m = this.margen, W = this.scale.width, A = Math.max(100, this.scale.height - m.arriba - m.abajo), b = this.b, c = b.medio(), g = this.gestos, q = enPantalla(c.x, c.y);
    let x0 = q.sx, x1 = q.sx, y0 = q.sy, y1 = q.sy, pelean = false;
    for (const f of b.figuras) {
      if (f.vida <= 0 || f.c.vel <= 0 || (f.bando === 1 && b.duerme(f)) || Math.hypot(f.x - c.x, f.y - c.y) > (f.bando ? 8 : 5.5)) continue;
      const p = enPantalla(f.x, f.y);
      if (f.bando) pelean = true;
      x0 = Math.min(x0, p.sx); x1 = Math.max(x1, p.sx); y0 = Math.min(y0, p.sy); y1 = Math.max(y1, p.sy);
    }
    let z = this.cerca, x = (x0 + x1) / 2, y = (y0 + y1) / 2 - 30;
    if (pelean) z = Phaser.Math.Clamp(Math.min(W / (x1 - x0 + 220), A / (y1 - y0 + 290)), z * 0.9, z * 1.35);
    else {
      // mirar hacia el tramo que sigue
      const p = this.tramo()[9];
      if (p) { const r = enPantalla(p[0], p[1]), hx = (W / z) * 0.24, hy = (A / z) * 0.2; x += Phaser.Math.Clamp((r.sx - q.sx) * 0.7, -hx, hx); y += Phaser.Math.Clamp((r.sy - q.sy) * 0.9, -hy, hy); }
    }
    z = Phaser.Math.Clamp(z * this.aumento, g.zoomMin, g.zoomMax);
    const k = dt ? 1 - Math.exp(-dt / 700) : 1;
    g.zoom += (z - g.zoom) * k;
    g.x += (x - g.x) * k;
    g.y += (y + (m.abajo - m.arriba) / 2 / g.zoom - g.y) * k;
  }

  private arboles() {
    const g = this.gestos, w = this.scale.width / 2 / g.zoom, h = this.scale.height / 2 / g.zoom;
    this.bosque.ver(g.x - w, g.y - h, g.x + w, g.y + h);
  }

  /** El camino que falta, vuelto a buscar cada tanto. */
  private tramo(): [number, number][] {
    if (this.time.now > this.viaHasta) { this.viaHasta = this.time.now + 700; this.via = this.b.porDonde(); }
    return this.via;
  }

  /** Flechas en el suelo que muestran por dónde sigue el camino mientras nadie da una orden. */
  private flechas(t: number) {
    const g = this.guia.clear(), b = this.b, ver = Math.min(1, (b.quietos - 0.7) * 2);
    if (ver <= 0 || b.auto || b.fin) return;
    const s = this.tramo();
    for (let k = 0; k < 4; k++) {
      const u = (t * 5 + k * 4) % 16, i = Math.floor(u) + 4, p = s[i], n = s[i + 3];
      if (!p || !n) continue;
      const r = (u % 1) / 3, d = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, dx = (n[0] - p[0]) / d, dy = (n[1] - p[1]) / d, x = p[0] + (n[0] - p[0]) * r, y = p[1] + (n[1] - p[1]) * r;
      const P = (a: number, l: number) => { const q = enPantalla(x + dx * a - dy * l, y + dy * a + dx * l); return new Phaser.Math.Vector2(q.sx, q.sy); };
      g.fillStyle(0xfff4d8, 0.85 * ver * Math.sin((u / 16) * Math.PI));
      g.fillPoints([P(0.42, 0), P(-0.12, 0.6), P(-0.42, 0.6), P(0.1, 0), P(-0.42, -0.6), P(-0.12, -0.6)], true);
    }
  }

  update(t: number, dt: number) {
    dt = Math.min(dt, 120);
    this.combate.actualizar(dt);
    if (this.vuelo > 0) { if (!this.combate.pausa) this.vuelo -= dt; } else if (this.time.now > this.paseo) this.seguir(dt);
    this.gestos.actualizar(dt);
    this.arboles();
    this.flechas(t / 1000);
    this.obras.actualizar(t / 1000, dt);
    this.aire.actualizar();
    this.cielo.actualizar(dt, this.fuentes());
    this.piso.actualizar(dt);
  }

  private *fuentes(): Iterable<Fuente> {
    yield* this.obras.fuentes();
    yield* this.adornos;
  }
}
