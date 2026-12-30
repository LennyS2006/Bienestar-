import Phaser from 'phaser';
import { REGIONES } from '../datos/misiones';
import { ANCHO, LARGO, type Batalla } from '../nucleo/batalla';
import { azar } from '../nucleo/util';
import { app } from '../app';
import { Combate } from './combate';
import { Aire } from './aire';
import { fuenteCifras } from './fabricar';
import { ponPieza } from './hojas';
import { Piso } from './piso';

const H = 64 * Math.SQRT2, V = 32 * Math.SQRT2;

/**
 * El campo de una misión. La batalla avanza de abajo hacia arriba con el teléfono parado
 * y de izquierda a derecha con el teléfono acostado; las reglas son las mismas.
 */
export class Campo extends Phaser.Scene {
  b!: Batalla;
  combate!: Combate;
  margen = { arriba: 0, abajo: 0 };
  private piso!: Piso;
  private aire!: Aire;
  private parado = true;
  private adornos: Phaser.GameObjects.Image[] = [];
  private avisaLista!: () => void;
  /** encuadre del campo entero, y el de ahora */
  private todo = { x: 0, y: 0, z: 1 };
  private toma = { x: 0, y: 0, z: 1 };
  /** se cumple cuando las animaciones ya están cargadas */
  lista!: Promise<void>;

  constructor() {
    super('Campo');
  }

  init(d: { b: Batalla }) {
    this.b = d.b;
    this.adornos = [];
    this.lista = new Promise<void>((r) => { this.avisaLista = r; });
  }

  private punto = (x: number, y: number) => {
    const sx = this.parado ? y * H : (x - LARGO / 2) * H;
    const sy = this.parado ? -(x - LARGO / 2) * V : y * V;
    return { sx, sy, prof: sy / 32 };
  };

  private inverso(sx: number, sy: number): [number, number] {
    return this.parado ? [LARGO / 2 - sy / V, sx / H] : [sx / H + LARGO / 2, sy / V];
  }

  create() {
    fuenteCifras(this);
    app.avisos.emitir('ambiente', {});
    const region = this.b.mision!.region, reg = REGIONES[region];
    this.cameras.main.setBackgroundColor(reg.fondo);
    this.parado = this.scale.height > this.scale.width;
    const n = this.b.mision!.nombre.length * 7 + region;
    const tipo = (x: number, y: number) => {
      const m = Math.sin(x * 0.42 + n) + Math.cos(y * 0.47 - x * 0.18 + n * 0.3) + Math.sin((x + y) * 0.21 + n * 1.7) * 0.6;
      return m > 1.25 ? reg.mezcla : reg.suelo;
    };
    this.piso = new Piso(this, { x0: -40, y0: -40, w: 80, h: 80, mar: false, tipo, niebla: () => 0 }, { velo: 0.6, texturas: reg.texturas, brasa: reg.id === 'crater' ? 0.9 : reg.id === 'carbon' ? 0.35 : 0 });
    this.aire = new Aire(this, region, app.ajustes.liviano);
    this.combate = new Combate(this, this.b, { punto: this.punto });
    this.acomodar();
    this.scale.on('resize', this.acomodar, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.acomodar, this); this.combate.destruir(); this.piso.destruir(); this.aire.destruir(); });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.getDistance() > 24 * (window.devicePixelRatio || 1)) return;
      const c = this.cameras.main;
      const sx = c.scrollX + c.width / 2 + (p.x - c.width / 2) / c.zoom, sy = c.scrollY + c.height / 2 + (p.y - c.height / 2) / c.zoom;
      const [x, y] = this.inverso(sx, sy);
      this.combate.tocar(Phaser.Math.Clamp(x, 0.5, LARGO - 0.5), Phaser.Math.Clamp(y, -ANCHO / 2 + 0.4, ANCHO / 2 - 0.4));
    });
    void this.combate.preparar().then(() => this.avisaLista());
  }

  /** Ajusta la cámara y pone rocas y árboles alrededor del campo. */
  acomodar() {
    this.parado = this.scale.height > this.scale.width;
    const W = this.scale.width, A = this.scale.height, m = this.margen;
    const ancho = (this.parado ? ANCHO : LARGO) * H + 110, alto = (this.parado ? LARGO : ANCHO) * V + 190;
    const z = Phaser.Math.Clamp(Math.min(W / ancho, (A - m.arriba - m.abajo) / alto), 0.25, 1.7);
    this.todo = { x: 0, y: -34, z };
    this.toma = { ...this.todo };
    this.encuadrar();

    for (const a of this.adornos) a.destroy();
    this.adornos = [];
    const tipos = REGIONES[this.b.mision!.region].estorbos;
    const pon = (t: string, x: number, y: number, k = 1) => {
      const q = this.punto(x, y);
      const i = this.add.image(q.sx, q.sy, 'mundo', t).setDepth(q.prof);
      ponPieza(i, t);
      i.setScale(k);
      this.adornos.push(i);
    };
    for (const e of this.b.estorbos) pon(e.t, e.x, e.y, 0.8);
    const r = azar(91 + this.b.estorbos.length);
    const medioW = W / 2 / z + 160, medioA = A / 2 / z + 160;
    const puestos: [number, number][] = [];
    for (let i = 0; i < 900 && puestos.length < 46; i++) {
      const sx = (r() - 0.5) * 2 * medioW, sy = (r() - 0.5) * 2 * medioA;
      const [x, y] = this.inverso(sx, sy);
      if (x > -1.1 && x < LARGO + 1.1 && Math.abs(y) < ANCHO / 2 + 0.55) continue;
      if (puestos.some(([a, b]) => Math.hypot(a - x, b - y) < 1.35)) continue;
      puestos.push([x, y]);
      pon(tipos[Math.floor(r() * tipos.length)], x, y, 0.85 + r() * 0.35);
    }
  }

  private encuadrar() {
    const { x, y, z } = this.toma, m = this.margen;
    this.cameras.main.setZoom(z).setScroll(x - this.scale.width / 2, y - this.scale.height / 2 + (m.abajo - m.arriba) / 2 / z);
  }

  /** Acerca la cámara a donde están peleando, sin apuro y sin salirse del campo. */
  private seguir(dt: number) {
    const v = this.combate.encuadre();
    const m = this.margen, W = this.scale.width, A = this.scale.height - m.arriba - m.abajo, t = this.todo;
    let q = t;
    if (v) {
      const z = Phaser.Math.Clamp(Math.min(W / (v.x1 - v.x0 + 190), A / (v.y1 - v.y0 + 260)), t.z, t.z * 1.75);
      const libreX = Math.max(0, W / 2 / t.z - W / 2 / z), libreY = Math.max(0, A / 2 / t.z - A / 2 / z);
      q = { x: Phaser.Math.Clamp((v.x0 + v.x1) / 2, -libreX, libreX), y: Phaser.Math.Clamp((v.y0 + v.y1) / 2 - 30, t.y - libreY, t.y + libreY), z };
    }
    const k = 1 - Math.exp(-dt / (q.z < this.toma.z ? 420 : 900));
    for (const e of ['x', 'y', 'z'] as const) this.toma[e] += (q[e] - this.toma[e]) * k;
    this.encuadrar();
  }

  update(_t: number, dt: number) {
    dt = Math.min(dt, 120);
    this.combate.actualizar(dt);
    if (!this.combate.pausa) this.seguir(dt);
    this.aire.actualizar();
    this.piso.actualizar(dt);
  }
}
