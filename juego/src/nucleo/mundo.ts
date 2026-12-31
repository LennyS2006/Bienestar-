import { TERRENOS } from '../datos/edificios';
import type { Estado, Pieza } from './tipos';
import { azar } from './util';

export const LADO = 48;
export const PARCELA = 8;
/** parcelas por lado, y en total */
export const FILAS = LADO / PARCELA;
export const PARCELAS = FILAS * FILAS;
/** todas abiertas. Son más de 32, así que no sirven las operaciones de bits */
export const TODAS = 2 ** PARCELAS - 1;
export const VERSION = 2;
export const MITAD = LADO / 2;
export const CENTRO = { x: MITAD - 2, y: MITAD - 2 };
/** la primera isla medía 32 casillas de lado; quedó en el medio de la de ahora, corrida esto */
export const LADO_VIEJO = 32;
export const CORRE = (LADO - LADO_VIEJO) / 2;

export const enMapa = (x: number, y: number) => x >= 0 && y >= 0 && x < LADO && y < LADO;
export const casilla = (x: number, y: number) => y * LADO + x;
export const parcelaDe = (x: number, y: number) => Math.floor(y / PARCELA) * FILAS + Math.floor(x / PARCELA);
export const centroParcela = (i: number) => ({ x: (i % FILAS) * PARCELA + PARCELA / 2, y: Math.floor(i / FILAS) * PARCELA + PARCELA / 2 });
export const tieneParcela = (todas: number, i: number) => Math.floor(todas / 2 ** i) % 2 === 1;
export const sumaParcela = (todas: number, i: number) => (tieneParcela(todas, i) ? todas : todas + 2 ** i);
const L = (id: string) => TERRENOS[id].letra;

/** Cuánto se metió uno en el mar; negativo si está en tierra. La costa del este es una bahía. */
export const mar = (x: number, y: number) => x + y - 67.5 - Math.max(0, Math.abs(x - y) - 9) ** 2 * 0.09;
/** Tierra suelta en la bahía y agua en medio de la tierra: [x, y, radio]. */
const ISLOTES = [[36, 43.5, 2.7], [43.5, 36, 2.7], [43, 43, 3.1]], LAGUNAS = [[4, 20.4, 2.3], [30, 4, 2.1], [4.4, 34, 1.9]];
const RUINAS = [[12, 28], [35, 20], [2, 12], [14, 2], [2, 41], [19, 43], [41, 2], [43, 18], [35, 43], [43, 35], [42, 42]];
const borde = (l: number[][], x: number, y: number) => Math.min(...l.map(([a, b, r]) => Math.hypot(x + 0.5 - a, y + 0.5 - b) - r)) + Math.sin(x * 2.1 + y * 1.7) * 0.3;

/** Las cuatro puntas de la isla son distintas: bosque al oeste, mar al este, nieve al norte y tierra seca al sur. */
export type Zona = 'pradera' | 'bosque' | 'playa' | 'nieve' | 'seco';
export function zonaDe(x: number, y: number): Zona {
  if (mar(x, y) > -5.5) return 'playa';
  if (y - x > 18) return 'nieve';
  if (x - y > 18) return 'seco';
  return x + y < 31 ? 'bosque' : 'pradera';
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
      // las mismas cuentas que en la primera isla, para que la tierra nueva empalme con la de antes
      const a = x - CORRE, b = y - CORRE;
      const m = mar(x, y) + Math.sin(a * 1.3) * 0.8 + Math.cos(b * 1.1) * 0.8;
      const frio = b - a + Math.sin(a * 0.9 + b) * 1.2;
      const calor = a - b + Math.cos(b * 0.8 + a) * 1.2;
      const v = r();
      let t = v < 0.68 ? 'pasto_1' : v < 0.93 ? 'pasto_2' : 'pasto_3';
      if (m > 3.5) t = 'agua_honda';
      else if (m > 0) t = 'agua';
      else if (m > -3) t = 'arena';
      else if (frio > 19) t = 'nieve';
      else if (calor > 19) t = 'seco';
      const islote = borde(ISLOTES, x, y), laguna = borde(LAGUNAS, x, y);
      if (m > 0 && islote < 1.8) t = islote < -1.4 ? 'pasto_1' : islote < 0 ? 'arena' : 'agua';
      if (laguna < 0) t = 'agua';
      else if (laguna < 0.9 && t === 'seco') t = laguna < 0.5 ? 'pasto_2' : 'arena';
      s.push(L(t));
    }
  }
  return s;
}

/** Las cuatro parcelas del medio, que están abiertas desde el principio. */
export const PRIMERAS = [0, 1, FILAS, FILAS + 1].map((k) => (FILAS / 2 - 1) * (FILAS + 1) + k);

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
  const C = CENTRO.x, CLARO = MITAD - PARCELA;
  for (let y = C - 1; y <= C + 4; y++) for (let x = C - 1; x <= C + 4; x++) pintar('losa', x, y);
  for (let i = C - 6; i < C - 1; i++) { pintar('camino', i, C + 1); pintar('camino', C + 1, i); }
  for (let i = C - 6; i < C - 1; i++) { libre[casilla(i, C + 1)] = 0; libre[casilla(C + 1, i)] = 0; }

  poner('centro', C, C, 4);
  poner('huerta', C - 4, C + 2, 3, 3, { desde: ahora - 5 * 60000 });
  poner('choza', C - 2, C - 1, 1, 1, { desde: ahora });
  poner('ruina', C + 6, C - 4, 2);
  poner('farol', C, C - 2);
  poner('farol', C - 2, C);
  // un claro en el monte, con lugar para los primeros edificios
  for (let y = C - 2; y <= C + 7; y++) for (let x = C - 5; x <= C + 8; x++) libre[casilla(x, y)] = 0;
  const sueltos: [string, number][] = [['roble', 9], ['pino', 4], ['arbusto', 4], ['bayas', 2], ['lena', 3], ['tocon', 1], ['roca_a', 5], ['roca_b', 2], ['veta_oro', 1], ['veta_cristal', 1], ['flores_a', 3], ['flores_b', 3]];
  for (const [t, n] of sueltos) {
    for (let k = 0, intentos = 0; k < n && intentos < 400; intentos++) {
      const x = CLARO + Math.floor(r() * 16), y = CLARO + Math.floor(r() * 16);
      if (!libre[casilla(x, y)]) continue;
      poner(t, x, y);
      k++;
    }
  }
  const seca = (x: number, y: number) => libre[casilla(x, y)] === 1 && !'hi'.includes(suelo[casilla(x, y)]);
  for (const [x, y] of RUINAS) if (seca(x, y) && seca(x + 1, y) && seca(x, y + 1) && seca(x + 1, y + 1)) poner('ruina', x, y, 2);
  // el resto de la isla es monte
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      if (!seca(x, y) || (x >= CLARO && x < CLARO + 16 && y >= CLARO && y < CLARO + 16)) continue;
      const zona = zonaDe(x, y);
      if (r() < DENSIDAD[zona]) { const p = PLANTAS[zona]; poner(p[Math.floor(r() * p.length)], x, y); }
    }
  }

  return {
    version: VERSION, semilla, creado: ahora, revision: 0, nombre: [Math.floor(r() * 24), Math.floor(r() * 24)],
    xp: 0, rec: { oro: 150, madera: 120, barro: 100, piedra: 0, comida: 30 }, brasa: 15,
    piezas, suelo: suelo.join(''), parcelas: PRIMERAS.reduce(sumaParcela, 0), siguiente: id, albaniles: 2,
    tropas: {}, niveles: {}, huevos: {}, dragones: [], estrellas: {}, hondura: 0, defensas: 0, proximaGrieta: 0, bote: 0,
    cuenta: {}, encargos: [], regaloDia: '', racha: 0, amigos: [], visitas: {},
    heroes: {}, lider: '', cria: null, vuelos: [], asaltos: {}, laureles: 0, logros: {}, dia: null, desafios: {}, campamento: null, proximoCampamento: 0, ruleta: 0,
  };
}

/** Pasa una partida de la primera isla a la de ahora: lo que había queda en el medio, y alrededor aparece tierra nueva. */
export function agrandar(e: Estado): Estado {
  const nueva = estadoInicial(Number(e.creado) || 0, Number(e.semilla) >>> 0), suelo = [...nueva.suelo], V = LADO_VIEJO;
  for (let y = 0; y < V; y++) for (let x = 0; x < V; x++) suelo[casilla(x + CORRE, y + CORRE)] = e.suelo[y * V + x];
  const piezas = e.piezas.filter((p) => p.x >= 0 && p.y >= 0 && p.x < V && p.y < V).map((p) => ({ ...p, x: p.x + CORRE, y: p.y + CORRE }));
  let id = Math.max(Number(e.siguiente) || 1, ...e.piezas.map((p) => (Number(p.id) || 0) + 1), ...(e.dragones ?? []).map((d) => (Number(d?.id) || 0) + 1));
  const viejo = (x: number, y: number) => x >= CORRE && y >= CORRE && x < CORRE + V && y < CORRE + V;
  for (const p of nueva.piezas) { const m = p.t === 'ruina' ? 1 : 0; if (!viejo(p.x, p.y) && !viejo(p.x + m, p.y + m)) piezas.push({ ...p, id: id++ }); }
  let parcelas = 0;
  for (let i = 0; i < 16; i++) if ((Number(e.parcelas) >> i) & 1) parcelas = sumaParcela(parcelas, (Math.floor(i / 4) + 1) * FILAS + (i % 4) + 1);
  return Object.assign(e, { version: VERSION, suelo: suelo.join(''), piezas, parcelas, siguiente: id });
}
