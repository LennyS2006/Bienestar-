import type Phaser from 'phaser';
import { DIBUJOS, hoja, ponCuadro, type Accion } from './hojas';
import { aPantallaX, aPantallaY, rumbo, SE, SO } from './iso';
import type { Terreno } from '../nucleo/terreno';

/** Vecinos, animales, soldados y dragones que andan por la aldea. Solo adornan: no cambian ninguna regla. */
export class Paseante {
  readonly s: Phaser.GameObjects.Image;
  private ruta: [number, number][] = [];
  private pausa: number;
  private fila = Math.random() < 0.5 ? SO : SE;
  private t = Math.random() * 6;
  private accion: Accion = 'camina';
  private lista = false;
  /** punto alrededor del cual pasea */
  base: { x: number; y: number; r: number } | null = null;
  /** si trabaja, se queda en su lugar moviendo la herramienta */
  trabaja = false;
  volando = false;

  constructor(escena: Phaser.Scene, public id: string, public x: number, public y: number, readonly vel: number, readonly vuela = false) {
    this.s = escena.add.image(0, 0, 'mundo', 'barril').setVisible(false);
    this.pausa = Math.random() * 2500;
    const a: Accion[] = ['camina', ...(vuela ? (['vuelo'] as const) : []), ...(id.startsWith('aldean') ? (['ataca'] as const) : [])];
    void Promise.all(a.map((q) => hoja(escena.game, id, q))).then(() => { if (this.s.active) { this.lista = true; this.s.setVisible(true); this.dibujar(); } }).catch(() => undefined);
    this.dibujar();
  }

  mira(x: number, y: number): void {
    this.fila = rumbo(aPantallaX(x, y) - aPantallaX(this.x, this.y), aPantallaY(x, y) - aPantallaY(this.x, this.y), this.fila);
  }

  vete(): void {
    this.s.destroy();
  }

  private dibujar(quieto = true): void {
    this.s.setPosition(aPantallaX(this.x, this.y), aPantallaY(this.x, this.y));
    this.s.setDepth(this.volando ? this.x - this.y + 6 : this.x - this.y);
    if (!this.lista) return;
    const d = DIBUJOS[this.id].anim![this.accion];
    if (!d) return;
    const col = quieto && this.accion === 'camina' ? 0 : Math.floor(this.t * d.fps) % 6;
    ponCuadro(this.s, this.id, this.accion, this.fila, col);
  }

  actualizar(dt: number, terreno: Terreno, libre: () => [number, number] | null): void {
    this.t += dt / 1000;
    if (this.trabaja) {
      // un golpe de herramienta cada tanto, no uno detrás de otro
      this.accion = this.t % 1.5 < 0.6 ? 'ataca' : 'camina';
      const g = this.t;
      if (this.accion === 'ataca') this.t = this.t % 1.5;
      this.dibujar(this.accion === 'camina');
      this.t = g;
      return;
    }
    if (!this.ruta.length) {
      this.accion = this.volando ? 'vuelo' : 'camina';
      this.pausa -= dt;
      this.dibujar(!this.volando);
      if (this.pausa > 0) return;
      const m = this.destino(libre);
      this.pausa = 1200 + Math.random() * 4500;
      if (!m) return;
      if (this.vuela) this.volando = Math.random() < 0.45;
      this.ruta = this.volando ? [m] : terreno.ruta(this.x, this.y, m[0], m[1], 0).slice(0, 14);
      return;
    }
    const [mx, my] = this.ruta[0];
    const d = Math.hypot(mx - this.x, my - this.y);
    const v = (this.vel * (this.volando ? 2.2 : 1) * dt) / 1000;
    this.mira(mx, my);
    this.accion = this.volando ? 'vuelo' : 'camina';
    if (d <= v) {
      this.x = mx;
      this.y = my;
      this.ruta.shift();
      if (!this.ruta.length) this.volando = false;
    } else {
      this.x += ((mx - this.x) / d) * v;
      this.y += ((my - this.y) / d) * v;
    }
    this.dibujar(false);
  }

  private destino(libre: () => [number, number] | null): [number, number] | null {
    for (let k = 0; k < 6; k++) {
      const l = libre();
      if (!l) return null;
      const q = this.base;
      const d = q ? Math.hypot(l[0] - q.x, l[1] - q.y) : Math.hypot(l[0] - this.x, l[1] - this.y);
      if (d < (q?.r ?? 9)) return [l[0] + (Math.random() - 0.5) * 0.4, l[1] + (Math.random() - 0.5) * 0.4];
    }
    return null;
  }
}
