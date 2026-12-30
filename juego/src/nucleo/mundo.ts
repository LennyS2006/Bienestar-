import { TERRENOS } from '../datos/edificios';
import type { Estado, Pieza } from './tipos';
import { azar } from './util';

export const LADO = 32;
export const PARCELA = 8;
export const VERSION = 1;
export const CENTRO = { x: 14, y: 14 };

export const enMapa = (x: number, y: number) => x >= 0 && y >= 0 && x < LADO && y < LADO;
export const casilla = (x: number, y: number) => y * LADO + x;
export const parcelaDe = (x: number, y: number) => Math.floor(y / PARCELA) * 4 + Math.floor(x / PARCELA);
const L = (id: string) => TERRENOS[id].letra;

/** Las cuatro puntas de la isla son distintas: bosque al oeste, mar al este, nieve al norte y tierra seca al sur. */
export type Zona = 'pradera' | 'bosque' | 'playa' | 'nieve' | 'seco';
export function zonaDe(x: number, y: number): Zona {
  if (x + y > 46) return 'playa';
  if (y - x > 18) return 'nieve';
  if (x - y > 18) return 'seco';
  return x + y < 15 ? 'bosque' : 'pradera';
}

const PLANTAS: Record<Zona, string[]> = {
  pradera: ['roble', 'roble', 'pino', 'arbusto', 'bayas', 'otono', 'abedul', 'roca_a', 'lena', 'tocon'],
  bosque: ['pino', 'pino', 'roble', 'cipres', 'hongo', 'sauce', 'tocon', 'roca_b', 'ceibo', 'jacaranda'],
  playa: ['palmera', 'palmera', 'juncos', 'roca_a', 'arbusto'],
  nieve: ['pino_nevado', 'pino_nevado', 'pino_nevado', 'roca_b', 'roca_a', 'veta_cristal'],
  seco: ['arbol_seco', 'arbol_seco', 'cactus', 'cactus', 'roca_b', 'veta_oro'],
};
const DENSIDAD: Record<Zona, number> = { pradera: 0.16, bosque: 0.34, playa: 0.14, nieve: 0.24, seco: 0.17 };

function sueloInicial(r: () => number): string[] {
  const s: string[] = [];
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      const mar = x + y + Math.sin(x * 1.3) * 0.8 + Math.cos(y * 1.1) * 0.8;
      const frio = y - x + Math.sin(x * 0.9 + y) * 1.2;
      const calor = x - y + Math.cos(y * 0.8 + x) * 1.2;
      const v = r();
      let t = v < 0.68 ? 'pasto_1' : v < 0.93 ? 'pasto_2' : 'pasto_3';
      if (mar > 55) t = 'agua_honda';
      else if (mar > 51.5) t = 'agua';
      else if (mar > 48.5) t = 'arena';
      else if (frio > 19) t = 'nieve';
      else if (calor > 19) t = 'seco';
      s.push(L(t));
    }
  }
  return s;
}

export function estadoInicial(ahora: number, semilla = (ahora ^ (ahora / 4096)) >>> 0): Estado {
  const r = azar(semilla);
  const suelo = sueloInicial(r);
  const piezas: Pieza[] = [];
  let id = 1;
  const libre = new Uint8Array(LADO * LADO).fill(1);
  const poner = (t: string, x: number, y: number, w = 1, h = w, extra: Partial<Pieza> = {}) => {
    piezas.push({ id: id++, t, x, y, n: 1, ...extra });
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) libre[casilla(i, j)] = 0;
  };
  const pintar = (t: string, x: number, y: number) => { suelo[casilla(x, y)] = L(t); };

  // la plaza y dos caminos
  for (let y = 13; y <= 18; y++) for (let x = 13; x <= 18; x++) pintar('losa', x, y);
  for (let i = 8; i < 13; i++) { pintar('camino', i, 15); pintar('camino', 15, i); }
  for (let i = 8; i < 13; i++) { libre[casilla(i, 15)] = 0; libre[casilla(15, i)] = 0; }

  poner('centro', CENTRO.x, CENTRO.y, 4);
  poner('huerta', 10, 16, 3, 3, { desde: ahora - 5 * 60000 });
  poner('choza', 12, 13, 1, 1, { desde: ahora });
  poner('ruina', 20, 10, 2);
  poner('farol', 14, 12);
  poner('farol', 12, 14);
  // un claro en el monte, con lugar para los primeros edificios
  for (let y = 12; y <= 21; y++) for (let x = 9; x <= 22; x++) libre[casilla(x, y)] = 0;
  const sueltos: [string, number][] = [['roble', 9], ['pino', 4], ['arbusto', 4], ['bayas', 2], ['lena', 3], ['tocon', 1], ['roca_a', 5], ['roca_b', 2], ['veta_oro', 1], ['veta_cristal', 1], ['flores_a', 3], ['flores_b', 3]];
  for (const [t, n] of sueltos) {
    for (let k = 0, intentos = 0; k < n && intentos < 400; intentos++) {
      const x = 8 + Math.floor(r() * 16), y = 8 + Math.floor(r() * 16);
      if (!libre[casilla(x, y)]) continue;
      poner(t, x, y);
      k++;
    }
  }
  // el resto de la isla es monte
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      if (!libre[casilla(x, y)] || (x >= 8 && x < 24 && y >= 8 && y < 24)) continue;
      if (suelo[casilla(x, y)] === L('agua') || suelo[casilla(x, y)] === L('agua_honda')) continue;
      const zona = zonaDe(x, y);
      if (r() < DENSIDAD[zona]) { const p = PLANTAS[zona]; poner(p[Math.floor(r() * p.length)], x, y); }
    }
  }
  for (const [x, y] of [[4, 20], [27, 12]] as const) {
    if (libre[casilla(x, y)] && libre[casilla(x + 1, y)] && libre[casilla(x, y + 1)] && libre[casilla(x + 1, y + 1)]) poner('ruina', x, y, 2);
  }

  return {
    version: VERSION, semilla, creado: ahora, revision: 0, nombre: [Math.floor(r() * 24), Math.floor(r() * 24)],
    xp: 0, rec: { oro: 150, madera: 120, barro: 100, piedra: 0, comida: 30 }, brasa: 15,
    piezas, suelo: suelo.join(''), parcelas: (1 << 5) | (1 << 6) | (1 << 9) | (1 << 10), siguiente: id, albaniles: 2,
    tropas: {}, niveles: {}, huevos: {}, dragones: [], estrellas: {}, hondura: 0, defensas: 0, proximaGrieta: 0, bote: 0,
    cuenta: {}, encargos: [], regaloDia: '', racha: 0, amigos: [], visitas: {},
    heroes: {}, lider: '', cria: null, vuelos: [], asaltos: {}, laureles: 0, logros: {}, dia: null, desafios: {},
  };
}
