import { Juego, xpPara } from '../nucleo/juego';
import { CORRE, LADO, TODAS, casilla as lugar, estadoInicial } from '../nucleo/mundo';
import type { Pieza } from '../nucleo/tipos';
import { azar } from '../nucleo/util';
import { TERRENOS } from './edificios';

/** Las posiciones de este archivo se cuentan desde la esquina de la primera isla, que ahora está en el medio. */
const casilla = (x: number, y: number) => lugar(x + CORRE, y + CORRE);

/** La aldea de Nana Greda: siempre se puede visitar, haya nube o no. También sirve de muestra de hasta dónde se llega. */
export function aldeaDeNana(): Juego {
  const e = estadoInicial(0, 7);
  const suelo = [...e.suelo];
  const ocupada = new Set<number>();
  const piezas: Pieza[] = [];
  let id = 1;
  const pinta = (t: string, x0: number, y0: number, x1 = x0, y1 = y0) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) suelo[casilla(x, y)] = TERRENOS[t].letra; };
  const pon = (t: string, x: number, y: number, n = 1, w = 1, h = w) => {
    piezas.push({ id: id++, t, x: x + CORRE, y: y + CORRE, n, desde: 0 });
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) ocupada.add(casilla(i, j));
  };
  /** pone varios, salteando los lugares ocupados */
  const fila = (t: string, l: [number, number][]) => { for (const [x, y] of l) if (!ocupada.has(casilla(x, y))) pon(t, x, y); };

  pinta('pasto_1', 5, 5, 26, 26);
  pinta('losa', 12, 12, 19, 19);
  pinta('camino', 15, 4, 16, 27);
  pinta('camino', 4, 15, 28, 16);
  pinta('losa', 14, 14, 17, 17);
  pinta('camino', 7, 21, 14, 21);
  pinta('camino', 17, 23, 25, 23);
  pinta('agua', 25, 25, 31, 31);
  pinta('arena', 24, 24, 24, 30);
  pinta('arena', 25, 24, 31, 24);
  pinta('arena', 25, 25, 25, 26);

  pon('centro', 14, 14, 5, 4);
  // cuesta arriba, la magia
  pon('horno', 7, 8, 5, 4);
  pon('nidal', 5, 12, 5, 3);
  pon('santuario', 12, 9, 4, 2);
  pon('observatorio', 12, 5, 1, 2);
  pon('glorieta', 8, 12, 1, 2);
  fila('totem', [[6, 9], [11, 13]]);
  fila('fogata', [[12, 7], [11, 7]]);
  // las huertas y su molino
  pon('huerta', 18, 8, 5, 3);
  pon('huerta', 22, 8, 4, 3);
  pon('huerta', 22, 12, 4, 3);
  pon('molino', 20, 12, 5, 2);
  pon('granero', 18, 5, 5, 2);
  pon('granero', 21, 5, 4, 2);
  fila('molinillo', [[21, 8], [25, 10]]);
  pon('espantapajaros', 21, 10);
  pon('carreta', 24, 6);
  pon('pozo', 21, 14);
  // casas y mercado, camino al mar
  pon('fuente', 20, 18, 1, 2);
  pon('mercado', 17, 20, 5, 3);
  pon('casona', 21, 20, 5, 3);
  pon('casa', 23, 17, 5, 2);
  pon('casa', 26, 18, 4, 2);
  pon('casa', 26, 21, 3, 2);
  pon('casa', 18, 24, 5, 2);
  pon('casa', 21, 24, 3, 2);
  pon('choza', 23, 25, 4);
  pon('embarcadero', 26, 25, 5, 2);
  fila('horno_pan', [[20, 20]]);
  fila('columpio', [[25, 20]]);
  fila('cometa', [[23, 27]]);
  // la gente de armas
  pon('casa_heroes', 10, 17, 5, 3);
  pon('cuartel', 11, 22, 5, 3);
  pon('tiro', 7, 22, 4, 3);
  pon('corral', 7, 17, 4, 3);
  pon('cocina', 5, 17, 5, 2);
  pon('curanderia', 12, 25, 5, 2);
  pon('fragua', 8, 26, 5, 2);
  for (let y = 9; y <= 21; y++) if (y !== 15 && y !== 16 && y !== 12) pon('muralla', 28, y, 5);
  pon('torre_vigia', 28, 8, 5);
  pon('torre_vigia', 28, 12, 5);
  pon('torre_vigia', 28, 22, 5);
  pon('torre_cristal', 26, 10, 5, 2);
  pon('torre_cristal', 26, 13, 4, 2);
  // adornos
  pon('estatua_dragon', 18, 12, 1, 2);
  pon('estanque', 5, 19, 1, 2);
  pon('globo', 5, 24, 1, 2);
  fila('reloj_sol', [[13, 19]]);
  fila('farol', [[14, 7], [17, 10], [14, 11], [8, 14], [12, 14], [19, 14], [25, 14], [14, 20], [17, 23], [19, 17]]);
  fila('estandarte', [[13, 13], [18, 13], [13, 18], [18, 18]]);
  fila('macetas', [[12, 12], [19, 12], [12, 19], [19, 19]]);
  fila('banco', [[22, 19], [20, 17]]);
  pon('estatua', 18, 11);
  fila('arco_flores', [[15, 4], [5, 15]]);
  fila('jacaranda', [[14, 5], [17, 6], [10, 14], [6, 14], [6, 12], [13, 23]]);
  fila('ceibo', [[5, 7], [10, 6], [25, 13], [10, 20], [6, 21]]);
  fila('naranjo', [[25, 9], [25, 11], [17, 13], [24, 11]]);
  fila('palmera', [[24, 27], [25, 23], [28, 24], [24, 29], [30, 24]]);
  const r = azar(12);
  for (let k = 0; k < 60; k++) {
    const x = 5 + Math.floor(r() * 20), y = 5 + Math.floor(r() * 20), c = casilla(x, y);
    if (ocupada.has(c) || !['a', 'b', 'c'].includes(suelo[c])) continue;
    pon(['flores_a', 'flores_b', 'arbusto', 'macetas'][Math.floor(r() * 4)], x, y);
  }
  // el monte que ya estaba, donde quede lugar
  for (const p of e.piezas) {
    const x = p.x - CORRE, y = p.y - CORRE, c = casilla(x, y);
    if (ocupada.has(c) || p.t === 'centro' || p.t === 'huerta' || p.t === 'choza' || p.t === 'ruina' || p.t === 'farol') continue;
    if ((x >= 5 && x <= 28 && y >= 5 && y <= 27) || 'hi'.includes(suelo[c]) || (x > 24 && x < 32 && y > 23 && y < 32)) continue;
    pon(p.t, x, y);
  }
  Object.assign(e, { piezas, siguiente: id, suelo: suelo.join(''), parcelas: TODAS, nombre: [0, 0], xp: xpPara(48), tropas: { lancero: 4, arquera: 3, espadachina: 2, curandera: 1 }, heroes: { yesca: { nivel: 12 }, cantaro: { nivel: 12 }, brisa: { nivel: 11 }, grumo: { nivel: 10 } } });
  e.dragones = ([['arcillon', 'adulto', 9], ['estelaria', 'adulto', 7], ['nenufaria', 'adulto', 7], ['hornalla', 'adulto', 6], ['vaporina', 'cria', 1]] as const).map(([especie, fase, nivel], i) => ({ id: 6000 + i, especie, fase, nivel, comidas: 0, hambre: Number.MAX_SAFE_INTEGER }));
  if (suelo.length !== LADO * LADO) throw new Error('Suelo mal armado');
  return new Juego(e, () => 0);
}
