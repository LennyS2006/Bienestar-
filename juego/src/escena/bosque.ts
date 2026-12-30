import type Phaser from 'phaser';
import { REGIONES } from '../datos/misiones';
import { PLAYA, type Recorrido } from '../nucleo/recorrido';
import { azar, entre } from '../nucleo/util';
import { ponPieza } from './hojas';
import { aPantallaX, aPantallaY } from './iso';

interface Planta { t: string; sx: number; sy: number; k: number; tinte: number }
/** lado de cada trozo de bosque, en píxeles del mundo */
const TROZO = 460;
/** una casilla hacia arriba en la pantalla, y cuántos píxeles son */
const ARRIBA = [-Math.SQRT1_2, Math.SQRT1_2], ALTO = 32 * Math.SQRT2;

const mezcla = (a: number, b: number, k: number) => [16, 8, 0].reduce((s, c) => s | (Math.round(((a >> c) & 255) * (1 - k) + ((b >> c) & 255) * k) << c), 0);

/** El bosque cerrado de una misión. Solo existen los árboles que entran en la pantalla. */
export class Bosque {
  private readonly trozos = new Map<string, Planta[]>();
  private readonly vivos = new Map<string, Phaser.GameObjects.Image[]>();

  constructor(private readonly e: Phaser.Scene, q: Recorrido, region: number, liviano: boolean) {
    const reg = REGIONES[region], r = azar(q.lado * 31 + q.senda.length * 7 + region), paso = liviano ? 1.45 : 1.1, elige = <T>(l: T[]): T => l[Math.floor(r() * l.length)];
    for (let fila = 0, y = 0.3; y < q.lado; y += paso * 0.87, fila++) for (let x = (fila % 2) * paso * 0.5; x < q.lado; x += paso) {
      const a = x + (r() - 0.5) * 0.66 * paso, b = y + (r() - 0.5) * 0.66 * paso, d = q.cuanto(a, b), c = q.costa(a, b), v = r();
      const guarda = (t: string, k: number, tinte: number) => {
        const sx = aPantallaX(a, b), sy = aPantallaY(a, b), lugar = `${Math.floor(sx / TROZO)},${Math.floor(sy / TROZO)}`;
        if (!this.trozos.has(lugar)) this.trozos.set(lugar, []);
        this.trozos.get(lugar)!.push({ t, sx, sy, k, tinte });
      };
      if (c < PLAYA + 0.15) { if (c > 0.5 && d > 0.4 && v < 0.07) guarda(elige(reg.brotes), 0.5 + r() * 0.3, 0xffffff); continue; }
      if (d > -0.4 && d < 0.15 && v < 0.2) guarda(elige(reg.brotes), 0.4 + r() * 0.35, 0xffffff);
      if (d < 0.3) continue;
      // cuánto lugar hay hasta el próximo claro o camino que quedaría tapado por la copa
      let libre = 9;
      for (let k = 0.5; k <= 3.3 && libre > 8; k += 0.4) if (q.cuanto(a + ARRIBA[0] * k, b + ARRIBA[1] * k) < 0.05) libre = k;
      const cabe = (libre * ALTO + 18) / 150, bajo = cabe < 0.56 || r() < 0.06, [t, color] = elige(bajo ? reg.bajos : reg.bosque);
      // en lo hondo hay menos luz
      guarda(t, bajo ? 0.66 + r() * 0.3 : Math.min(cabe, 0.86 + r() * 0.44), mezcla(color ?? 0xffffff, reg.hondo, entre((Math.min(d, c - PLAYA + 1) - 0.8) / 4, 0, 1) * 0.42 + r() * 0.08));
    }
  }

  /** Deja puestos los árboles de un rectángulo del mundo y quita los demás. */
  ver(x0: number, y0: number, x1: number, y1: number): void {
    const a0 = Math.floor((x0 - 130) / TROZO), a1 = Math.floor((x1 + 130) / TROZO), b0 = Math.floor((y0 - 40) / TROZO), b1 = Math.floor((y1 + 210) / TROZO);
    for (const [c, l] of this.vivos) {
      const [a, b] = c.split(',').map(Number);
      if (a < a0 || a > a1 || b < b0 || b > b1) { for (const i of l) i.destroy(); this.vivos.delete(c); }
    }
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const c = `${a},${b}`, l = this.trozos.get(c);
      if (!l || this.vivos.has(c)) continue;
      this.vivos.set(c, l.map((p) => {
        const i = this.e.add.image(p.sx, p.sy, 'mundo', p.t).setDepth(p.sy / 32);
        ponPieza(i, p.t);
        return i.setScale(p.k).setTint(p.tinte);
      }));
    }
  }

  destruir(): void {
    for (const l of this.vivos.values()) for (const i of l) i.destroy();
    this.vivos.clear();
  }
}
