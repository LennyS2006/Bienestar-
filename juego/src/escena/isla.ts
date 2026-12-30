import Phaser from 'phaser';
import { CLARO, enClaro } from '../nucleo/campamento';
import type { Juego } from '../nucleo/juego';
import { LADO, casilla, enMapa, mar, zonaDe } from '../nucleo/mundo';
import type { Campamento, Pieza } from '../nucleo/tipos';
import { azar } from '../nucleo/util';
import { DIBUJOS, ponPieza } from './hojas';
import { aPantallaX, aPantallaY } from './iso';
import { Piso } from './piso';

export const NIEBLA = 0x9aabb0;
/** plantas y rocas de la franja que sobresale de la rejilla */
const RIBERA: Record<string, string[]> = { pasto_2: ['pino', 'roble', 'arbusto', 'roca_a', 'cipres', 'roca_b'], arena: ['palmera', 'juncos', 'roca_a'], nieve: ['pino_nevado', 'pino_nevado', 'roca_b'], seco: ['cactus', 'arbol_seco', 'roca_a'] };

/** Con qué dibujo se ve una pieza según su nivel y sus vecinas. */
export function dibujoDe(j: Juego, p: Pieza): string {
  const nivel = (d: string) => { for (let n = p.n; n > 1; n--) if (DIBUJOS[`${d}_${n}`]) return `${d}_${n}`; return d; };
  if (p.t === 'centro') return nivel('centro') === 'centro' ? 'centro_1' : nivel('centro');
  if (p.t === 'muralla' || p.t === 'cerca') {
    const une = (dx: number, dy: number) => { const q = j.piezaEn(p.x + dx, p.y + dy); return q !== undefined && (q.t === p.t || (p.t === 'muralla' && q.t.startsWith('torre'))); };
    const ex = une(1, 0) || une(-1, 0), ey = une(0, 1) || une(0, -1);
    if (p.t === 'cerca') return ey && !ex ? 'cerca_y' : 'cerca_x';
    return nivel(ex && !ey ? 'muralla_x' : ey && !ex ? 'muralla_y' : 'muralla_torre');
  }
  return nivel(p.t);
}

/** El suelo de una aldea con su mar, su costa irregular y lo que crece en la franja de afuera. */
export class Isla {
  readonly piso: Piso;
  readonly ribera: { img: Phaser.GameObjects.Image; dibujo: string }[] = [];
  /** casillas sin niebla por un campamento; en `true`, además con el suelo pisado */
  private pisadas = new Map<number, boolean>();

  /** `abierta`: mirando la aldea de otra persona no hay niebla. */
  constructor(e: Phaser.Scene, private readonly j: Juego, abierta: boolean, liviano: boolean) {
    this.piso = new Piso(e, {
      x0: 0, y0: 0, w: LADO, h: LADO, mar: true,
      tipo: (x, y) => (this.pisadas.get(casilla(x, y)) ? 'tierra' : j.suelo(x, y)),
      niebla: (x, y) => (abierta || j.abierta(x, y) || this.pisadas.has(casilla(x, y)) ? 0 : 1),
      orilla: (x, y) => this.orilla(x, y),
    }, { tinte: NIEBLA, liviano });
    // lo que crece en esa franja solo se mira
    const r = azar(j.e.semilla + 5);
    for (let y = -3; y < LADO + 3; y++) for (let x = -3; x < LADO + 3; x++) {
      const v = r(), q = r(), t = enMapa(x, y) ? null : this.orilla(x, y);
      if (!t || v > (t === 'arena' ? 0.14 : 0.36) || !this.orilla(x + 1, y) || !this.orilla(x, y - 1)) continue;
      const l = RIBERA[t], id = l[Math.floor(q * l.length)], i = e.add.image(aPantallaX(x + 0.5, y + 0.5), aPantallaY(x + 0.5, y + 0.5), 'mundo', id).setDepth(x - y);
      ponPieza(i, id);
      this.ribera.push({ img: i, dibujo: id });
      if (!abierta && !j.abierta(Phaser.Math.Clamp(x, 0, LADO - 1), Phaser.Math.Clamp(y, 0, LADO - 1))) i.setTint(NIEBLA);
    }
  }

  /** El claro de un campamento y el caminito que hicieron. Con null, la tierra vuelve a verse como antes. */
  acampar(c: Campamento | null): void {
    const viejas = this.pisadas, m = this.pisadas = new Map<number, boolean>();
    if (c) {
      for (let y = c.y - 6; y < c.y + 6; y++) for (let x = c.x - 6; x < c.x + 6; x++) {
        if (enMapa(x, y) && Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) < CLARO + 1 && !this.j.suelo(x, y).startsWith('agua')) m.set(casilla(x, y), enClaro(c, x, y));
      }
      for (const q of c.senda) m.set(q, true);
    }
    for (const q of new Set([...viejas.keys(), ...m.keys()])) this.piso.cambia(q % LADO, Math.floor(q / LADO));
  }

  /** La isla sobresale un poco de la rejilla, con una costa irregular. */
  orilla(x: number, y: number): string | null {
    const { j } = this;
    const cx = Phaser.Math.Clamp(x, 0, LADO - 1), cy = Phaser.Math.Clamp(y, 0, LADO - 1), fuera = Math.hypot(x - cx, y - cy);
    if (fuera === 0) return j.suelo(cx, cy).startsWith('agua') ? null : j.suelo(cx, cy);
    // donde el borde ya es mar, o falta poco, no sobresale nada
    const m = mar(cx, cy);
    if (m > -2.5 || j.suelo(cx, cy).startsWith('agua')) return null;
    const a = (cx - cy) * 0.62 + (cx + cy) * 0.35 + (j.e.semilla % 97);
    if (fuera > 1.7 + Math.sin(a) * 0.9 + Math.sin(a * 2.1 + 1.3) * 0.7) return null;
    const z = zonaDe(cx, cy);
    return z === 'nieve' ? 'nieve' : z === 'seco' ? 'seco' : m > -4.5 ? 'arena' : 'pasto_2';
  }
}
