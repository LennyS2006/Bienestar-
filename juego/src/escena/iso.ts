import type Phaser from 'phaser';
/** Proyección isométrica 2:1. Una casilla mide 128 × 64 píxeles del mundo. */
export const MEDIO_ANCHO = 64;
export const MEDIO_ALTO = 32;

export const aPantallaX = (x: number, y: number) => (x + y) * MEDIO_ANCHO;
export const aPantallaY = (x: number, y: number) => (x - y) * MEDIO_ALTO;
export const aCasillaX = (sx: number, sy: number) => (sx / MEDIO_ANCHO + sy / MEDIO_ALTO) / 2;
export const aCasillaY = (sx: number, sy: number) => (sx / MEDIO_ANCHO - sy / MEDIO_ALTO) / 2;

/** Filas de las hojas de animación. */
export const SO = 0, SE = 1, NE = 2, NO = 3;

/**
 * Hacia dónde mira un dibujo que se mueve (dx, dy) en la pantalla.
 * Si el movimiento es casi recto conserva el lado anterior, para que no parpadee.
 */
export function rumbo(dx: number, dy: number, antes: number): number {
  const l = Math.hypot(dx, dy);
  if (l < 1e-4) return antes;
  let derecha = antes === SE || antes === NE;
  let abajo = antes === SO || antes === SE;
  if (Math.abs(dx) > 0.2 * l) derecha = dx > 0;
  if (Math.abs(dy) > 0.12 * l) abajo = dy > 0;
  return abajo ? (derecha ? SE : SO) : derecha ? NE : NO;
}
/** Un punto de la aldea en la pantalla, con el orden en que se dibuja. */
export const enPantalla = (x: number, y: number) => ({ sx: aPantallaX(x, y), sy: aPantallaY(x, y), prof: x - y });

/**
 * Cuánto acerca la cámara, medido en la pantalla y no en el lienzo: así los globos, la lluvia y las hojas
 * se ven del mismo tamaño aunque el juego baje la resolución. Con dos píxeles por punto da lo mismo que el zoom.
 */
export const acerca = (e: Phaser.Scene): number => e.cameras.main.zoom * e.scale.zoom * 2;
