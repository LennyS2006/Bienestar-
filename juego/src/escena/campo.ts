import Phaser from 'phaser';
import { REGIONES } from '../datos/misiones';
import { ANCHO, LARGO, type Batalla } from '../nucleo/batalla';
import { azar } from '../nucleo/util';
import { Combate } from './combate';
import { CIFRAS } from './fabricar';
import { ponPieza } from './hojas';
import { Suelo } from './suelo';

const H = 64 * Math.SQRT2, V = 32 * Math.SQRT2;
const FONDO = [0xb99a63, 0xd9c48a, 0xb9cfdc];

/**
 * El campo de una misión. La batalla avanza de abajo hacia arriba con el teléfono parado
 * y de izquierda a derecha con el teléfono acostado; las reglas son las mismas.
 */
export class Campo extends Phaser.Scene {
  b!: Batalla;
  combate!: Combate;
  margen = { arriba: 0, abajo: 0 };
  private parado = true;
  private adornos: Phaser.GameObjects.Image[] = [];
  private avisaLista!: () => void;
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
    if (!this.cache.bitmapFont.exists('cifras')) this.cache.bitmapFont.add('cifras', Phaser.GameObjects.RetroFont.Parse(this, CIFRAS as unknown as Phaser.Types.GameObjects.BitmapText.RetroFontConfig));
    const region = this.b.mision!.region, reg = REGIONES[region];
    this.cameras.main.setBackgroundColor(FONDO[region]);
    this.parado = this.scale.height > this.scale.width;
    const r = azar(this.b.mision!.nombre.length * 977 + region);
    const suelo = new Suelo(this, 4200);
    for (let s = -40; s <= 40; s++) for (let y = -40; y <= 40; y++) {
      const x = s + y;
      const u = x + y, v = x - y;
      if (Math.abs(u) > 27 || Math.abs(v) > 40) continue;
      const m = Math.sin(x * 0.55 + region) + Math.cos(y * 0.6 - x * 0.18) + r() * 0.5;
      suelo.pon(m > 1.35 ? reg.mezcla : reg.suelo, x, y);
    }
    this.combate = new Combate(this, this.b, { punto: this.punto });
    this.acomodar();
    this.scale.on('resize', this.acomodar, this);
    this.events.once('shutdown', () => { this.scale.off('resize', this.acomodar, this); this.combate.destruir(); });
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
    const c = this.cameras.main.setZoom(z);
    c.setScroll(-W / 2, -A / 2 + (m.abajo - m.arriba) / 2 / z - 34);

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

  update(_t: number, dt: number) {
    this.combate.actualizar(Math.min(dt, 120));
  }
}
