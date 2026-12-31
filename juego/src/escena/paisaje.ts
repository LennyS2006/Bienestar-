import type { MapaId } from '../datos/duelo';
import type { MapaDuelo } from '../nucleo/duelo_mapa';

/** dibujo, tamaño y tinte */
type Arbol = [string, number, number];
const B = 0xffffff;

/** Cómo se ve un mapa: es solo adorno, no cambia ninguna regla. */
export interface Paisaje {
  suelo: [string, string];
  /** por cuánto se multiplica el color del pasto */
  hierba?: [number, number, number];
  arboles: Arbol[];
  /** matas y piedras sueltas, de más a menos común */
  matas: string[];
  /** colores para el mapa chiquito: suelo, sendero, playa y árboles */
  plano: [number, number, number, number];
}

const VERDE: Paisaje = { suelo: ['pasto_1', 'pasto_2'], arboles: [['roble', 0.78, B], ['ceibo', 0.76, B], ['abedul', 0.74, B], ['pino', 0.8, B], ['roble', 0.7, 0xe2f0c8], ['sauce', 0.7, B], ['roble', 0.84, 0xd4e8c0]], matas: ['flores_a', 'flores_b', 'arbusto', 'roca_a'], plano: [0x7eb254, 0xc9a06a, 0xf0dcaa, 0x4a7f38] };
const OTONO: Paisaje = { suelo: ['pasto_1', 'pasto_2'], hierba: [1.42, 0.9, 0.86], arboles: [['otono', 0.8, B], ['abedul', 0.76, 0xffe6a8], ['otono', 0.7, 0xffd8b0], ['roble', 0.76, 0xffc890], ['pino', 0.78, B], ['otono', 0.86, 0xffe8c0]], matas: ['arbusto', 'flores_b', 'tocon', 'roca_a'], plano: [0xadab4a, 0xb98a58, 0xf0dcaa, 0xb4682a] };
const NIEVE: Paisaje = { suelo: ['nieve', 'nieve'], arboles: [['pino_nevado', 0.82, B], ['pino_nevado', 0.72, B], ['abedul', 0.74, 0xe8f0ff], ['pino_nevado', 0.88, 0xf0f4ff], ['pino', 0.78, 0xe0ecf4], ['arbol_seco', 0.7, 0xf0f4ff]], matas: ['roca_a', 'tocon', 'arbusto', 'roca_a'], plano: [0xdfe9f0, 0xa98868, 0xf0dcaa, 0x4f7a78] };
const SECO: Paisaje = { suelo: ['pasto_1', 'arena'], hierba: [1.62, 0.98, 1.3], arboles: [['ceibo', 0.76, 0xfff0d0], ['arbol_seco', 0.74, B], ['roble', 0.72, 0xf4e0a0], ['cactus', 0.8, B], ['cipres', 0.76, B], ['ceibo', 0.82, B]], matas: ['roca_a', 'cactus', 'arbusto', 'juncos'], plano: [0xcdbd66, 0xb98a58, 0xf0dcaa, 0x74843c] };
const CALIDO: Paisaje = { suelo: ['pasto_1', 'pasto_3'], arboles: [['palmera', 0.8, B], ['jacaranda', 0.74, B], ['palmera', 0.72, 0xf0ffd8], ['roble', 0.74, B], ['palmera', 0.88, B], ['ceibo', 0.74, B]], matas: ['flores_b', 'flores_a', 'arbusto', 'roca_a'], plano: [0x86bd58, 0xd0a870, 0xf6e4b4, 0x4a8f48] };

const DE: Record<MapaId, Paisaje[]> = {
  pradera: [VERDE, OTONO, SECO, NIEVE], bosque: [VERDE, OTONO, NIEVE], isla: [CALIDO, VERDE, SECO], lago: [VERDE, NIEVE, OTONO], rio: [VERDE, SECO, OTONO], islas: [CALIDO, VERDE, NIEVE],
};

/** Depende de la semilla: los dos teléfonos ven el mismo lugar. */
export const paisajeDe = (id: MapaId, semilla: number): Paisaje => { const l = DE[id]; return l[(Math.imul(semilla ^ 0x5bd1e995, 0x9e3779b1) >>> 11) % l.length]; };

/** Qué suelo va en cada casilla. */
export function sueloDe(m: MapaDuelo, p: Paisaje, semilla: number): (x: number, y: number) => string {
  const n = semilla % 97, L = m.lado;
  return (x, y) => {
    if (m.agua[y * L + x]) return 'agua_honda';
    const u = x + 0.5, v = y + 0.5;
    if (m.costa(u, v) < 1.35) return 'arena';
    if (m.aSenda(u, v) < 0.86) return 'tierra';
    return Math.sin(x * 0.42 + n) + Math.cos(y * 0.47 - x * 0.18 + n * 0.3) + Math.sin((x + y) * 0.21 + n * 1.7) * 0.6 > 1 ? p.suelo[1] : p.suelo[0];
  };
}
