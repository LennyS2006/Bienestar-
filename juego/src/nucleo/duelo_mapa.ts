import { NODOS, type NodoId } from '../datos/duelo';
import { azar } from './util';

/** casillas de cada lado de la isla del duelo */
export const LADO_D = 46;
/** Dónde queda el medio de cada Gran Tinaja: una es el reflejo de la otra. */
export const CENTROS_D: [number, number][] = [[10, 10], [LADO_D - 10, LADO_D - 10]];

/** Algo que se puede juntar. Ocupa una casilla. */
export interface NodoMapa { t: NodoId; x: number; y: number; queda: number; /** qué dibujo le toca */ dib: number }

type P = [number, number];

/** Distancia de un punto a un segmento. */
function aTramo(x: number, y: number, a: P, b: P): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, k = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  const u = x - a[0] - dx * k, v = y - a[1] - dy * k;
  return Math.sqrt(u * u + v * v);
}

/**
 * La isla de un duelo. Las dos mitades son iguales, giradas: nadie sale con ventaja.
 * Con la misma semilla da siempre el mismo lugar, en cualquier teléfono: por eso acá no se usan senos ni potencias.
 */
export class MapaDuelo {
  readonly lado = LADO_D;
  readonly nodos: NodoMapa[] = [];
  /** 1 donde hay tierra firme */
  readonly firme = new Uint8Array(LADO_D * LADO_D);
  readonly sendas: P[][] = [];

  constructor(readonly semilla: number) {
    const L = LADO_D, r = azar(semilla), entero = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) if (this.costa(x + 0.5, y + 0.5) >= 1.9) this.firme[y * L + x] = 1;

    // los caminos: uno por el medio y uno por cada costado
    const espejo = ([x, y]: P): P => [L - x, L - y], [A, B] = CENTROS_D, m = L / 2, o = entero(-4, 4), q: P = [15.5 + o, 15.5 - o + entero(-1, 1)];
    this.sendas.push([[A[0], A[1]], q, [m, m], espejo(q), [B[0], B[1]]]);
    const lejos: P = [entero(12, 15), entero(30, 33)], antes: P = [entero(8, 11), entero(19, 22)], despues: P = [entero(22, 25), entero(35, 38)], costado: P[] = [[A[0], A[1]], antes, lejos, despues, [B[0], B[1]]];
    this.sendas.push(costado, costado.map(espejo).reverse());

    const tomado = new Uint8Array(L * L);
    const libre = (x: number, y: number) => x >= 0 && y >= 0 && x < L && y < L && this.firme[y * L + x] === 1 && !tomado[y * L + x];
    const pon = (t: NodoId, x: number, y: number, k = 1): boolean => {
      const u = L - 1 - x, v = L - 1 - y;
      if (!libre(x, y) || !libre(u, v) || (u === x && v === y)) return false;
      const dib = entero(0, 997), queda = Math.round(NODOS[t].cuanto * k);
      this.nodos.push({ t, x, y, queda, dib }, { t, x: u, y: v, queda, dib });
      tomado[y * L + x] = tomado[v * L + u] = 1;
      return true;
    };
    // hacia qué lado de la aldea quedan los frutales y hacia cuál el oro
    const gira = r() < 0.5, en = (dx: number, dy: number): P => (gira ? [A[0] + dy, A[1] + dx] : [A[0] + dx, A[1] + dy]);
    /** Un grupo apretado alrededor de un punto. */
    const grupo = (t: NodoId, [cx, cy]: P, n: number, k = 1) => {
      const orden: [number, number, number][] = [];
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) orden.push([x * x + y * y + r() * 2.2, cx + x, cy + y]);
      orden.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
      let van = 0;
      for (const [, x, y] of orden) if (van < n && this.aSenda(x + 0.5, y + 0.5) > 0.9 && pon(t, x, y, k)) van++;
    };
    grupo('frutal', en(-6, 3 + entero(-1, 1)), 6);
    grupo('oro', en(1 + entero(-1, 1), -7), 3);
    grupo('piedra', en(7, -3 + entero(-1, 1)), 3);
    grupo('frutal', en(3 + entero(-1, 1), 11), 4);
    // el premio del medio: quien lo cuida, manda
    const lado = entero(0, 1);
    grupo('oro', lado ? [m + 3, m - 4] : [m - 4, m + 3], 3, 1.5);
    grupo('piedra', lado ? [m + 6, m - 2] : [m - 2, m + 6], 2, 1.25);
    grupo('frutal', lado ? [m - 3, m - 11] : [m - 11, m - 3], 3);

    // el monte: manchas que crecen desde un punto, sin tapar caminos ni aldeas
    const deja = (x: number, y: number, aldea: number) => {
      const u = x + 0.5, v = y + 0.5, d = Math.min(...CENTROS_D.map(([a, b]) => (u - a) * (u - a) + (v - b) * (v - b)));
      if (d < aldea * aldea || this.aSenda(u, v) < 1.7 || (u - m) * (u - m) + (v - m) * (v - m) < 16) return false;
      // un pasillo alrededor de las otras cosas, para que siempre se pueda llegar
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const n = this.nodos.find((q2) => q2.x === x + a && q2.y === y + b); if (n && n.t !== 'arbol') return false; }
      return true;
    };
    const mancha = ([cx, cy]: P, n: number, aldea: number) => {
      const cola: P[] = [[Math.round(cx), Math.round(cy)]];
      let van = 0;
      for (let i = 0; i < 400 && van < n && cola.length; i++) {
        const k = Math.floor(r() * Math.min(cola.length, 7)), [x, y] = cola.splice(k, 1)[0];
        if (!libre(x, y) || !deja(x, y, aldea) || !pon('arbol', x, y)) continue;
        van++;
        for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) cola.push([x + a, y + b]);
      }
    };
    mancha(en(-7, -5), 13, 6.6);
    mancha(en(9, 3), 12, 7.6);
    mancha(en(-3, 10), 12, 7.6);
    mancha(en(9, -7), 14, 7.6);
    for (let i = 0; i < 26; i++) mancha([entero(3, L - 4), entero(3, L - 4)], entero(6, 16), 10.5);
  }

  /** Distancia a la costa: negativa en el mar. */
  costa(x: number, y: number): number {
    const px = Math.min(x, LADO_D - x), py = Math.min(y, LADO_D - y), R = 9, a = R - px, b = R - py;
    return a > 0 && b > 0 ? R - Math.sqrt(a * a + b * b) : Math.min(px, py);
  }

  /** Distancia al medio del camino más cercano. */
  aSenda(x: number, y: number): number {
    let d = Infinity;
    for (const l of this.sendas) for (let i = 0; i + 1 < l.length; i++) d = Math.min(d, aTramo(x, y, l[i], l[i + 1]));
    return d;
  }
}
