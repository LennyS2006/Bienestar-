import Phaser from 'phaser';
import type { Batalla } from '../nucleo/batalla';
import type { Gestos } from './gestos';
import { enPantalla } from './iso';

/** píxeles del mundo que entran a lo ancho con el teléfono parado, y a lo alto con el teléfono acostado */
const ANCHO_VISTA = 780, ALTO_VISTA = 480;
/** milisegundos que se respeta el lugar que eligió el dedo antes de volver con la gente */
const PASEO = 5000;

/** Cuando hay que caminar hasta la pelea: la cámara que va con la gente y las flechas del suelo que muestran por dónde seguir. */
export class Compania {
  /** milisegundos que se mira el lugar antes de bajar con la gente */
  vuelo: number;
  /** lo que quien juega acercó o alejó la vista respecto de la de siempre */
  private aumento = 1;
  /** momento hasta el que manda el dedo */
  private paseo = 0;
  private via: [number, number][] = [];
  private viaHasta = 0;
  private readonly guia: Phaser.GameObjects.Graphics;

  constructor(private readonly e: Phaser.Scene, private readonly b: Batalla, private readonly g: Gestos, vuelo: number) {
    this.vuelo = vuelo;
    this.guia = e.add.graphics().setDepth(-852);
  }

  /** Acercamiento de siempre: entra un buen tramo de camino en cualquier pantalla. */
  get cerca(): number {
    const { W, A } = this.pantalla;
    return Math.min(W / ANCHO_VISTA, A / ALTO_VISTA, 1.1 / this.e.game.scale.zoom);
  }

  /** Ancho, y alto que no tapan las barras. */
  get pantalla(): { W: number; A: number } {
    const m = this.g.margen, s = this.e.scale;
    return { W: s.width, A: Math.max(100, s.height - m.arriba - m.abajo) };
  }

  /** El dedo movió o acercó la vista. */
  arrastra(): void {
    this.vuelo = 0;
    this.paseo = this.e.time.now + PASEO;
    this.aumento = Phaser.Math.Clamp(this.g.zoom / this.cerca, 0.3, 1.9);
  }

  /** Dio una orden: la vista vuelve pronto con la gente. */
  toca(): void { this.paseo = Math.min(this.paseo, this.e.time.now + 900); }

  /** Lleva la vista a un lugar, por ejemplo al tocar el mapa chiquito. */
  mirar(x: number, y: number): void {
    const p = enPantalla(x, y);
    this.vuelo = 0;
    this.g.irA(p.sx, p.sy, this.g.zoom, 500);
    this.paseo = this.e.time.now + PASEO;
  }

  /** Va con la gente: deja ver un poco hacia adelante y se acerca cuando pelean. Con `dt` en 0 salta. */
  seguir(dt: number): void {
    const { b, g } = this, { W, A } = this.pantalla, m = g.margen, c = b.medio(), q = enPantalla(c.x, c.y);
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
      const p = this.tramo()[Math.round(4.5 / b.terreno.paso)] ?? this.via.at(-1);
      if (p) { const r = enPantalla(p[0], p[1]), hx = (W / z) * 0.24, hy = (A / z) * 0.2; x += Phaser.Math.Clamp((r.sx - q.sx) * 0.7, -hx, hx); y += Phaser.Math.Clamp((r.sy - q.sy) * 0.9, -hy, hy); }
    }
    z = Phaser.Math.Clamp(z * this.aumento, g.zoomMin, g.zoomMax);
    const k = dt ? 1 - Math.exp(-dt / 700) : 1;
    g.zoom += (z - g.zoom) * k;
    g.x += (x - g.x) * k;
    g.y += (y + (m.abajo - m.arriba) / 2 / g.zoom - g.y) * k;
  }

  /** El camino que falta, vuelto a buscar cada tanto. */
  private tramo(): [number, number][] {
    if (this.e.time.now > this.viaHasta) { this.viaHasta = this.e.time.now + 700; this.via = this.b.porDonde(); }
    return this.via;
  }

  actualizar(dt: number, pausa: boolean): void {
    if (this.vuelo > 0) { if (!pausa) this.vuelo -= dt; } else if (this.e.time.now > this.paseo) this.seguir(dt);
    this.flechas(this.e.time.now / 1000);
  }

  /** Mientras nadie da una orden, por dónde sigue el camino. */
  private flechas(t: number): void {
    const g = this.guia.clear(), b = this.b, ver = Math.min(1, (b.quietos - 0.7) * 2), c = 1 / b.terreno.paso;
    if (ver <= 0 || b.auto || b.fin) return;
    const s = this.tramo(), largo = 8 * c;
    for (let k = 0; k < 4; k++) {
      const u = (t * 2.5 * c + k * 2 * c) % largo, i = Math.floor(u + 2 * c), salto = Math.ceil(1.5 * c), p = s[i], n = s[i + salto];
      if (!p || !n) continue;
      const r = (u % 1) / salto, d = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, dx = (n[0] - p[0]) / d, dy = (n[1] - p[1]) / d, x = p[0] + (n[0] - p[0]) * r, y = p[1] + (n[1] - p[1]) * r;
      const P = (a: number, l: number) => { const q = enPantalla(x + dx * a - dy * l, y + dy * a + dx * l); return new Phaser.Math.Vector2(q.sx, q.sy); };
      g.fillStyle(0xfff4d8, 0.85 * ver * Math.sin((u / largo) * Math.PI));
      g.fillPoints([P(0.42, 0), P(-0.12, 0.6), P(-0.42, 0.6), P(0.1, 0), P(-0.42, -0.6), P(-0.12, -0.6)], true);
    }
  }

  destruir(): void { this.guia.destroy(); }
}
