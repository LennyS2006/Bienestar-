import type Phaser from 'phaser';
import { REGIONES } from '../datos/misiones';
import { CLARO, bandaDe, enClaro, plaza, tiendas } from '../nucleo/campamento';
import type { Juego } from '../nucleo/juego';
import { LADO, casilla } from '../nucleo/mundo';
import { Terreno } from '../nucleo/terreno';
import type { Campamento } from '../nucleo/tipos';
import type { Fuente } from './cielo';
import { cargarFuerte } from './fabricar';
import { ponPieza } from './hojas';
import { aCasillaX, aCasillaY, enPantalla } from './iso';
import { Paseante } from './paseantes';
import { Vivo } from './vivo';

/** Los Resecos que acampan al lado de la aldea: sus tiendas, la fogata y quienes dan vueltas mientras nadie los molesta. */
export class Acampe {
  private readonly cosas: { a: Fuente; vivo: Vivo | null; tienda: boolean }[] = [];
  private readonly gente: Paseante[] = [];
  private readonly globo: Phaser.GameObjects.Image;
  private readonly suelo = new Terreno(LADO, LADO);
  private readonly libres: [number, number][] = [];
  private pelean = false;
  private roto = false;

  constructor(private readonly e: Phaser.Scene, j: Juego, readonly c: Campamento) {
    const b = bandaDe(c.grado, c.semilla), p = plaza(j), l = tiendas(c, b.casas, p), desde = Math.atan2(p.y - c.y, p.x - c.x), tinte = REGIONES[0].tinte;
    this.suelo.celdas.fill(1);
    for (let y = c.y - 5; y < c.y + 5; y++) for (let x = c.x - 5; x < c.x + 5; x++) if (enClaro(c, x, y)) this.suelo.celdas[casilla(x, y)] = 0;
    for (const q of l) for (const i of this.suelo.bajo(q.x, q.y, 1, 1)) this.suelo.celdas[i] = 1;
    this.suelo.pon(c.x + 0.5, c.y + 0.5, 1);
    for (let y = c.y - 5; y < c.y + 5; y++) for (let x = c.x - 5; x < c.x + 5; x++) if (!this.suelo.valor(x + 0.5, y + 0.5)) this.libres.push([x + 0.5, y + 0.5]);
    this.pon('fogata', c.x + 0.5, c.y + 0.5, 1.2);
    this.pon('estandarte', c.x + Math.cos(desde + 1.05) * 3.5, c.y + Math.sin(desde + 1.05) * 3.5);
    void cargarFuerte(e.game).then(() => {
      if (this.roto) return;
      for (const q of l) this.pon(q.t, q.x, q.y, 1, tinte, true);
      // estacas a la espalda; del lado de la aldea queda abierto
      for (let k = 0; k < 17; k++) {
        const g = desde + Math.PI + ((k - 8) / 8) * 1.75;
        this.pon('r_muro_torre', c.x + Math.cos(g) * (CLARO + 0.15), c.y + Math.sin(g) * (CLARO + 0.15), 0.66, tinte);
      }
    }).catch(() => undefined);
    const quienes = b.guardias.flatMap(([t, n]) => Array<string>(Math.min(3, n)).fill(t)).slice(0, 5);
    for (const t of quienes) { const [x, y] = this.libre(); const q = new Paseante(e, t, x, y, 0.55); q.base = { x: c.x, y: c.y, r: CLARO }; this.gente.push(q); }
    const m = enPantalla(c.x, c.y);
    this.globo = e.add.image(m.sx, m.sy - 120, 'burbujas', 'i_ataque').setOrigin(0.5, 0.92).setDepth(945);
  }

  private libre(): [number, number] { return this.libres[Math.floor(Math.random() * this.libres.length)]; }

  private pon(t: string, x: number, y: number, k = 1, tinte = 0xffffff, tienda = false): void {
    const p = enPantalla(x, y), img = this.e.add.image(p.sx, p.sy, 'mundo', 'barril').setDepth(p.prof);
    ponPieza(img, t);
    img.setScale(k).setTint(tinte).setVisible(!tienda || !this.pelean);
    this.cosas.push({ a: { img, dibujo: t }, vivo: k === 1 ? Vivo.de(this.e, img, t) : null, tienda });
  }

  /** ¿Se tocó el campamento, o su globo? */
  toca(sx: number, sy: number): boolean {
    const g = this.globo;
    return Math.hypot(aCasillaX(sx, sy) - this.c.x, aCasillaY(sx, sy) - this.c.y) < CLARO + 0.2 || Math.hypot(sx - g.x, sy - (g.y - 60 * g.scaleY)) < 62 * g.scaleX;
  }

  /** Durante la pelea las tiendas y los guardias los dibuja la batalla. */
  pelear(si: boolean): void {
    this.pelean = si;
    for (const o of this.cosas) if (o.tienda) o.a.img.setVisible(!si);
    for (const q of this.gente) q.s.setVisible(!si);
    this.globo.setVisible(!si);
  }

  fuentes(): Iterable<Fuente> { return this.cosas.map((o) => o.a); }

  actualizar(t: number, dt: number, esc: number): void {
    for (const o of this.cosas) o.vivo?.actualizar(t, dt);
    if (this.pelean) return;
    for (const q of this.gente) q.actualizar(dt, this.suelo, () => this.libre());
    const m = enPantalla(this.c.x, this.c.y);
    this.globo.setScale(esc * 1.12).setY(m.sy - 118 - Math.abs(Math.sin(t * 2.2)) * 12);
  }

  destruir(): void {
    this.roto = true;
    for (const o of this.cosas) { o.vivo?.destruir(); o.a.img.destroy(); }
    for (const q of this.gente) q.vete();
    this.globo.destroy();
  }
}
