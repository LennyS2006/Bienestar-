import Phaser from 'phaser';
import { app } from '../app';
import { REGIONES } from '../datos/misiones';
import type { Batalla } from '../nucleo/batalla';
import { PLAYA, type Recorrido } from '../nucleo/recorrido';
import { Aire } from './aire';
import { Bosque } from './bosque';
import { Cielo, type Fuente } from './cielo';
import { Combate } from './combate';
import { Compania } from './compania';
import { fuenteCifras } from './fabricar';
import { Gestos } from './gestos';
import { ponPieza } from './hojas';
import { MEDIO_ALTO, MEDIO_ANCHO, aCasillaX, aCasillaY, enPantalla } from './iso';
import { Obras } from './obras';
import { Piso } from './piso';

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
  private compania!: Compania;
  private adornos: Fuente[] = [];
  private carro!: Fuente;
  private avisaLista!: () => void;
  /** se cumple cuando las animaciones ya están cargadas */
  lista!: Promise<void>;

  constructor() {
    super('Campo');
  }

  init(d: { b: Batalla }) {
    this.b = d.b;
    this.q = d.b.recorrido!;
    this.adornos = [];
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
    this.combate = new Combate(this, this.b, {
      punto: enPantalla,
      alCaer: (f) => this.obras.derrumbar(f),
      alGolpe: (f) => this.obras.golpe(f),
      alto: (f) => this.obras.alto(f),
      alHallar: () => this.vaciarCarro(),
    });
    this.gestos = new Gestos(this, { x0: L * 6, x1: L * (MEDIO_ANCHO * 2 - 6), y0: -L * MEDIO_ALTO * 0.92, y1: L * MEDIO_ALTO * 0.92 });
    this.gestos.margen = this.margen;
    // al empezar se ve la isla entera, y después de un rato la cámara baja hasta la gente
    this.compania = new Compania(this, this.b, this.gestos, 900);
    this.gestos.alTocar = (x, y) => { this.combate.tocar(aCasillaX(x, y), aCasillaY(x, y)); this.compania.toca(); };
    this.gestos.alMover = () => this.compania.arrastra();
    this.medir();
    this.scale.on('resize', this.medir, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.medir, this); this.combate.destruir(); this.obras.destruir(); this.piso.destruir(); this.bosque.destruir(); this.aire.destruir(); this.cielo.destruir(); });
    void this.combate.preparar().then(() => this.avisaLista());
  }

  private medir() {
    const L = this.q.lado, q = this.compania, { W, A } = q.pantalla;
    this.gestos.zoomMin = Phaser.Math.Clamp(Math.min(W / (L * MEDIO_ANCHO * 1.7), A / (L * MEDIO_ALTO * 1.9)), 0.07 / this.scale.zoom, q.cerca);
    this.gestos.zoomMax = q.cerca * 1.9;
    if (q.vuelo > 0) this.gestos.irA((L * MEDIO_ANCHO * 2) / 2, 0, this.gestos.zoomMin, 0);
    else { q.seguir(0); this.gestos.actualizar(0); }
    this.arboles();
  }

  /** Lleva la vista a un lugar de la isla, por ejemplo al tocar el mapa chiquito. */
  mirar(x: number, y: number) { this.compania.mirar(x, y); }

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

  private arboles() {
    const g = this.gestos, w = this.scale.width / 2 / g.zoom, h = this.scale.height / 2 / g.zoom;
    this.bosque.ver(g.x - w, g.y - h, g.x + w, g.y + h);
  }

  update(t: number, dt: number) {
    dt = Math.min(dt, 120);
    this.combate.actualizar(dt);
    this.compania.actualizar(dt, this.combate.pausa);
    this.gestos.actualizar(dt);
    this.arboles();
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
