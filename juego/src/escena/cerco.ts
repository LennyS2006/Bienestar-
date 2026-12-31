import type Phaser from 'phaser';
import type { EdificioId } from '../datos/duelo';
import { MEDIO_ALTO, MEDIO_ANCHO } from './iso';

/** Los lados de un tramo, en el orden en que suman para su dibujo: 1, 2, 4 y 8. */
const LADOS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Con quién se junta un tramo: la suma de los lados donde hay otro pegado. */
export const juntaDe = (x: number, y: number, hay: (x: number, y: number) => boolean): number => LADOS.reduce((n, [a, b], i) => n + (hay(x + a, y + b) ? 1 << i : 0), 0);

/** El dibujo que le toca a un tramo de muro o a una puerta, según con quién se junta. */
export function tramoDe(t: EdificioId, x: number, y: number, junta: number, abierta = false): string {
  if (t === 'puerta_m' || t === 'puerta_p') {
    const deX = (junta & 1) + ((junta >> 2) & 1), deY = ((junta >> 1) & 1) + ((junta >> 3) & 1);
    return `${t}_${deY > deX ? 'y' : 'x'}${abierta ? '_a' : ''}`;
  }
  // en los tramos derechos, un poste cada tanto
  return `${t}_${junta}${(junta === 5 || junta === 10) && (x + y) % 4 === 0 ? 'p' : ''}`;
}

const W = 144, H = 88, OX = 56, OY = 44, ALTO = 0.86;

/** Las dieciséis sombras posibles: cada una llega justo hasta el borde de su casilla, así en un muro largo no se notan los cortes. */
export function sombrasDeMuro(escena: Phaser.Scene): void {
  if (escena.textures.exists('sombra_muro')) return;
  const tela = escena.textures.createCanvas('sombra_muro', W * 8, H * 2)!, g = tela.context;
  g.fillStyle = '#fff';
  for (let m = 0; m < 16; m++) {
    const x0 = (m % 8) * W, y0 = Math.floor(m / 8) * H, k = m === 5 || m === 10 ? 0.15 : 0.2;
    const caja = (ax: number, ay: number, bx: number, by: number) => {
      g.beginPath();
      [[ax, ay], [bx, ay], [bx, by], [ax, by]].forEach(([x, y], i) => { const sx = x0 + OX + (x + y) * MEDIO_ANCHO, sy = y0 + OY + (x - y) * MEDIO_ALTO; if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy); });
      g.closePath();
      g.fill();
    };
    const pinta = (a: number, menos: number) => {
      g.globalAlpha = a;
      const aY = 0.15 + 0.51 * ALTO - menos, aX = 0.15 + 0.33 * ALTO - menos;
      if (m & 1) caja(0, 0, 0.5, aY);
      if (m & 4) caja(-0.5, 0, 0, aY);
      if (m & 2) caja(0, 0, aX, 0.5);
      if (m & 8) caja(0, -0.5, aX, 0);
      if (m !== 5 && m !== 10) caja(-k + 0.05, -k + 0.05, k + 0.1, aY - 0.06);
    };
    // dos pasadas: el borde queda un poco más claro que el centro
    pinta(0.55, 0);
    pinta(1, 0.07);
    tela.add(String(m), 0, x0, y0, W, H);
  }
  tela.refresh();
}
export const ponSombra = (s: Phaser.GameObjects.Image, junta: number): void => { s.setTexture('sombra_muro', String(junta)).setOrigin(OX / W, OY / H); };
