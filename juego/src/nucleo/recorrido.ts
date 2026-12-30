import { REGIONES, type Mision } from '../datos/misiones';
import { Terreno } from './terreno';
import { azar, entre } from './util';

type P = [number, number];
export interface Claro { x: number; y: number; r: number }
/** Algo que está parado en el campo. `r` es el lugar que ocupa. */
export interface Puesto { t: string; x: number; y: number; r: number }

/** Lo que hay en la aldea de los Resecos según la región. */
const CASAS: string[][] = [
  ['r_choza', 'r_almacen'],
  ['r_choza', 'r_almacen', 'r_choza'],
  ['r_choza', 'r_almacen', 'r_nido', 'r_choza'],
  ['r_choza', 'r_almacen', 'r_nido', 'r_choza'],
  ['r_choza', 'r_almacen', 'r_nido', 'r_choza', 'r_choza'],
  ['r_choza', 'r_almacen', 'r_nido', 'r_choza', 'r_choza'],
];
/** ancho de la playa, y del borde de la isla al primer claro */
export const PLAYA = 1.3;
const BORDE = 7.2;

/** Curva suave que pasa por todos los puntos, con uno cada media casilla. */
function curva(p: P[]): P[] {
  const l: P[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2));
    for (let k = 0; k < n; k++) {
      const t = k / n, q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      l.push([q(0), q(1)]);
    }
  }
  l.push(p[p.length - 1]);
  return l;
}

/** Lo que dista un punto de una línea hecha de puntos juntos. */
function aLinea(l: P[], x: number, y: number): number {
  let d = Infinity;
  for (const [a, b] of l) { const q = (x - a) ** 2 + (y - b) ** 2; if (q < d) d = q; }
  return Math.sqrt(d);
}

/** Gira un punto alrededor del origen. */
export const girar = (x: number, y: number, a: number): P => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/**
 * La isla de una misión: un bosque cerrado con caminos que se bifurcan y se vuelven a juntar.
 * Se desembarca en la punta de abajo; en la de arriba está la aldea de los Resecos, y en algunos claros hay guardias.
 * La misma misión tiene siempre la misma isla.
 */
export class Recorrido {
  /** casillas de cada lado de la isla */
  readonly lado: number;
  /** media anchura del camino principal */
  readonly medio: number;
  /** el camino principal, de la playa a la aldea */
  readonly senda: P[];
  /** atajos que se separan y vuelven, y un desvío que termina en la carreta */
  readonly ramales: P[][] = [];
  /** el primero es la entrada y el último, la aldea; en los del medio hay guardias */
  readonly claros: Claro[] = [];
  readonly casas: Puesto[] = [];
  /** fogatas, tótems y rocas: solo estorban */
  readonly estorbos: Puesto[] = [];
  /** una carreta perdida, donde termina el desvío */
  readonly carreta: P;
  /** hacia dónde se sale de la playa y hacia dónde se entra a la aldea, en radianes */
  readonly salida: number;
  readonly rumbo: number;
  private readonly fase: number;
  /** para cada media casilla, cuánto falta para salir del bosque; negativo en los caminos y los claros */
  private readonly mapa: Float32Array;

  constructor(m: Mision) {
    let semilla = 11;
    for (const c of m.id) semilla = (semilla * 31 + c.charCodeAt(0)) >>> 0;
    const r = azar(semilla), n = m.enemigos.reduce((s, [, k]) => s + k, 0) < 6 ? 2 : 3, paso = n === 2 ? 10.6 : 10, L = Math.round(BORDE * 2 + n * paso);
    const mezclar = <T>(l: T[]): T[] => { for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
    this.lado = L;
    this.fase = r() * 40;
    this.medio = m.id === 'cumbre-2' ? 1.2 : 1.85;

    // cruces en cuadrícula: el (0, 0) es la entrada y el (n, n), la aldea
    const corre = (k: number) => (k === 0 ? r() : k === n ? -r() : r() * 2 - 1) * 0.9;
    const cruces: P[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_q, j): P => [L - BORDE - i * paso - corre(i), BORDE + j * paso + corre(j)]));
    cruces[0][0] = [L - BORDE, BORDE];
    cruces[n][n] = [BORDE + 2.4, L - BORDE - 2.4];
    const de = ([i, j]: P) => cruces[i][j];
    // la misma cantidad de pasos para cada lado, en un orden que doble varias veces
    let pasos: boolean[];
    do pasos = mezclar(Array.from({ length: n * 2 }, (_, i) => i < n)); while (pasos.filter((q, i) => i > 0 && q !== pasos[i - 1]).length < n);
    const via: P[] = [[0, 0]];
    for (const q of pasos) { const [i, j] = via[via.length - 1]; via.push(q ? [i, j + 1] : [i + 1, j]); }
    const serpentea = (l: P[]): P[] => curva(l.flatMap((a, k): P[] => {
      const b = l[k + 1];
      if (!b) return [a];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]), c = (r() < 0.5 ? -1 : 1) * (0.5 + r());
      return [a, [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / d) * c, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / d) * c]];
    }));
    this.senda = serpentea([[L - 2.7, 2.7], ...via.map(de)]);
    this.claros = [0, ...(n === 2 ? [2] : [2, 4]), n * 2].map((k) => { const [x, y] = de(via[k]); return { x, y, r: k === 0 ? 4.1 : k === n * 2 ? 5.8 : 3.4 }; });

    // en algunas esquinas también se puede doblar por el otro lado, y queda un monte en el medio
    const usados = new Set(via.map(String));
    for (const k of mezclar(pasos.map((_, i) => i).filter((i) => i > 0 && i < n * 2 - 1 && pasos[i] !== pasos[i - 1])).slice(0, n - 1)) {
      const a = via[k - 1], b: P = pasos[k - 1] ? [a[0] + 1, a[1]] : [a[0], a[1] + 1];
      usados.add(String(b));
      this.ramales.push(serpentea([de(a), de(b), de(via[k + 1])]));
    }
    // y un desvío sin salida, por la mitad del viaje
    const puntas: { a: P; b: P; v: number }[] = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) if (usados.has(`${i},${j}`) && i + j < n * 2) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b: P = [i + di, j + dj];
      if (b.some((q) => q < 0 || q > n) || usados.has(String(b)) || b[0] + b[1] === n * 2 - 1) continue;
      puntas.push({ a: [i, j], b, v: Math.abs(i + j - n) + r() });
    }
    const fin = puntas.sort((a, b) => a.v - b.v)[0];
    this.carreta = de(fin.b);
    this.ramales.push(serpentea([de(fin.a), this.carreta]));

    const hacia = (i: number, k: number) => { const s = this.senda, a = s[entre(i, 0, s.length - 1)], b = s[entre(k, 0, s.length - 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const e = this.entrada, aldea = this.aldea, i0 = this.cerca(e.x, e.y), i1 = this.senda.length - 1;
    this.salida = hacia(i0, i0 + 8);
    this.rumbo = hacia(i1 - 13, i1);
    const enAldea = (t: string, x: number, y: number, radio: number, l: Puesto[]) => { const [u, v] = girar(x, y, this.rumbo); l.push({ t, x: aldea.x + u, y: aldea.y + v, r: radio }); };
    const casas = CASAS[m.region];
    casas.forEach((t, i) => { const a = ((i + 0.5) / casas.length - 0.5) * 3.9 + (r() - 0.5) * 0.24; enAldea(t, Math.cos(a) * 4.35, Math.sin(a) * 4.35, 1.05, this.casas); });
    if (m.region > 1) enAldea('r_torre', -2.6, (r() < 0.5 ? 1 : -1) * 3.7, 0.95, this.casas);
    for (const c of this.claros.slice(1, -1)) this.estorbos.push({ t: 'fogata', x: c.x, y: c.y, r: 0.4 });
    enAldea('fogata', 1.6, 0, 0.45, this.estorbos);
    for (const y of [2.7, -2.7]) enAldea('r_totem', -5, y, 0.4, this.estorbos);

    this.mapa = new Float32Array((L * 2 + 1) ** 2);
    for (let j = 0; j <= L * 2; j++) for (let i = 0; i <= L * 2; i++) this.mapa[j * (L * 2 + 1) + i] = this.lejos(i / 2, j / 2);

    // rocas y troncos sueltos en los claros, sin tapar los caminos
    const sueltos = REGIONES[m.region].estorbos;
    for (let k = 0, i = 0; k < m.estorbos / 2 && i < 200; i++) {
      const c = this.claros[1 + Math.floor(r() * (this.claros.length - 1))], a = r() * 6.28, d = c.r * (0.45 + r() * 0.45), x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
      if (this.aCamino(x, y) < 1.3 || [...this.casas, ...this.estorbos].some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 1.1)) continue;
      this.estorbos.push({ t: sueltos[Math.floor(r() * sueltos.length)], x, y, r: 0.42 });
      k++;
    }
  }

  get entrada(): Claro { return this.claros[0]; }
  get aldea(): Claro { return this.claros[this.claros.length - 1]; }

  /** Distancia al medio del camino más cercano. */
  aCamino(x: number, y: number): number { return Math.min(aLinea(this.senda, x, y), ...this.ramales.map((l) => aLinea(l, x, y))); }

  private lejos(x: number, y: number): number {
    let d = aLinea(this.senda, x, y) - this.medio;
    this.ramales.forEach((l, i) => { d = Math.min(d, aLinea(l, x, y) - (i < this.ramales.length - 1 ? this.medio * 0.85 : 1.35)); });
    for (const c of this.claros) d = Math.min(d, Math.hypot(x - c.x, y - c.y) - c.r);
    d = Math.min(d, Math.hypot(x - this.carreta[0], y - this.carreta[1]) - 2.2);
    return d + Math.sin(x * 1.7 + this.fase) * Math.sin(y * 1.5 - this.fase) * 0.28;
  }

  /** Cuánto se metió uno en el bosque; negativo si está en un camino o en un claro. */
  cuanto(x: number, y: number): number {
    const W = this.lado * 2 + 1, u = entre(x * 2, 0, W - 1.01), v = entre(y * 2, 0, W - 1.01), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, m = this.mapa, k = j * W + i;
    return (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + W] * (1 - a) + m[k + W + 1] * a) * b;
  }

  /** Distancia a la costa; negativa en el mar. */
  costa(x: number, y: number): number {
    const px = Math.min(x, this.lado - x), py = Math.min(y, this.lado - y), R = 6, a = (x - y) * 0.42 + (x + y) * 0.27 + this.fase;
    return (px < R && py < R ? R - Math.hypot(R - px, R - py) : Math.min(px, py)) - 0.9 - Math.sin(a) * 0.55 - Math.sin(a * 2.1 + 1.3) * 0.4;
  }

  terreno(): Terreno {
    const n = this.lado * 2, t = new Terreno(n, n, 0.5);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / 2 + 0.25, y = j / 2 + 0.25; if (this.cuanto(x, y) > 0 || this.costa(x, y) < 0.9) t.celdas[j * n + i] = 1; }
    for (const e of this.estorbos) t.circulo(e.x, e.y, e.r + 0.12);
    return t;
  }

  /** Punto del camino principal más cercano, como posición en la lista. */
  cerca(x: number, y: number): number {
    let mejor = 0, d = Infinity;
    this.senda.forEach(([a, b], i) => { const q = Math.hypot(a - x, b - y); if (q < d) { d = q; mejor = i; } });
    return mejor;
  }
}

const hechos = new Map<string, Recorrido>();
export function recorridoDe(m: Mision): Recorrido {
  let q = hechos.get(m.id);
  if (!q) {
    if (hechos.size > 12) hechos.clear();
    hechos.set(m.id, q = new Recorrido(m));
  }
  return q;
}
